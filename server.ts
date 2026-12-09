import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  formatGiftNumber,
  generateId,
  generateSecretSantaPairings,
  generateUniqueCode,
  normalizeNameForMatch,
  runPairingUnitTests,
} from './src/shared/pairing.ts';
import type {
  AdminFullPairingRow,
  AdminOverviewResponse,
  AuditAction,
  AuditLogEntry,
  DrawExecuteResponse,
  DrawVerifyResponse,
  EventConfig,
  EventStatus,
  ParticipantRecord,
  PublicEventStatusResponse,
  RevealItem,
  RevealResponse,
} from './src/shared/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'secret-santa-store.json');

export const SAMPLE_DEMO_NAMES = [
  'Nguyễn Minh Anh - NV001',
  'Trần Hoàng Nam - NV002',
  'Lê Thu Hà - NV003',
  'Phạm Quốc Bảo - NV004',
  'Đặng Khánh Linh - NV005',
  'Vũ Đức Huy - NV006',
  'Bùi Ngọc Trâm - NV007',
  'Hoàng Gia Kiệt - NV008',
];

interface PersistentStore {
  adminPasswordSalt: string | null;
  adminPasswordHash: string | null;
  draftNames: string[];
  config: EventConfig;
  participants: ParticipantRecord[];
  auditLogs: AuditLogEntry[];
}

// In-memory active admin Bearer tokens (token -> expiry epoch ms)
const activeAdminSessions = new Map<string, number>();
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

// Rate limiting for code entry: IP -> array of failed timestamp ms
const failedCodeAttempts = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_FAILED_ATTEMPTS = 5;

// Async Mutex for atomic server transactions
let storeMutexPromise: Promise<void> = Promise.resolve();

function withStoreLock<T>(fn: () => Promise<T> | T): Promise<T> {
  const next = storeMutexPromise.then(() => fn());
  storeMutexPromise = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function createInitialDemoStore(): PersistentStore {
  const now = Date.now();
  const openAt = new Date(now - 60 * 1000).toISOString(); // Opened 1 min ago so user can draw right away
  const deadlineAt = new Date(now + 15 * 60 * 1000).toISOString(); // 15 mins from now
  const revealAt = new Date(now + 30 * 60 * 1000).toISOString(); // 30 mins from now

  const participants = generateSecretSantaPairings(SAMPLE_DEMO_NAMES);

  return {
    adminPasswordSalt: null,
    adminPasswordHash: null,
    draftNames: [...SAMPLE_DEMO_NAMES],
    config: {
      title: 'Tiệc Tất Niên & Trao Quà Bí Mật 2026',
      openAt,
      deadlineAt,
      revealAt,
      budget: '200.000đ – 300.000đ',
      handoverInfo: 'Nộp quà tại bàn Ban Tổ Chức trước 17:00 ngày diễn ra sự kiện (ghi rõ SỐ QUÀ bên ngoài hộp, không ghi tên người tặng).',
      notes: 'Gói quà kín đáo, kèm một tấm thiệp chúc mừng ẩn danh thật dễ thương nhé!',
      locked: true,
      forcedClosed: false,
      forcedClosedAt: null,
      forcedRevealed: false,
      forcedRevealedAt: null,
      demoMode: true,
    },
    participants,
    auditLogs: [
      {
        id: generateId(),
        timestamp: new Date(now).toISOString(),
        action: 'DEMO_INITIALIZED',
        actor: 'SYSTEM',
        details: `Khởi tạo sẵn dữ liệu mẫu gồm ${participants.length} người tham gia (kèm Mã nhân viên NV001..NV008) ở chế độ Demo.`,
      },
    ],
  };
}

function loadStoreFromDisk(): PersistentStore {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      const initial = createInitialDemoStore();
      saveStoreToDisk(initial);
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as PersistentStore;
    let migrated = false;
    if (Array.isArray(parsed.participants)) {
      parsed.participants.forEach((p, idx) => {
        if (!p.employeeId) {
          p.employeeId = `NV${String(idx + 1).padStart(3, '0')}`;
          migrated = true;
        }
      });
    }
    if (migrated) {
      parsed.draftNames = parsed.participants.map((p) => `${p.name} - ${p.employeeId}`);
      saveStoreToDisk(parsed);
    }
    return parsed;
  } catch {
    const fallback = createInitialDemoStore();
    saveStoreToDisk(fallback);
    return fallback;
  }
}

function saveStoreToDisk(store: PersistentStore): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

let store: PersistentStore = loadStoreFromDisk();

function appendAuditLog(action: AuditAction, actor: string, details: string): void {
  store.auditLogs.unshift({
    id: generateId(),
    timestamp: new Date().toISOString(),
    action,
    actor,
    details,
  });
  if (store.auditLogs.length > 500) {
    store.auditLogs.length = 500;
  }
}

/**
 * Computes the deterministic system status from server clock (Asia/Ho_Chi_Minh epoch).
 * THIẾT LẬP (SETUP) -> CHỜ MỞ (WAITING) -> ĐANG BỐC (DRAWING) -> ĐÃ ĐÓNG (CLOSED) -> CÔNG BỐ (REVEALED)
 */
function computeEventStatus(s: PersistentStore, nowMs = Date.now()): EventStatus {
  const { config, participants } = s;
  if (!config.locked || participants.length < 3) {
    return 'SETUP';
  }

  const revealMs = config.revealAt ? Date.parse(config.revealAt) : null;
  if (config.forcedRevealed || (revealMs !== null && !Number.isNaN(revealMs) && nowMs >= revealMs)) {
    return 'REVEALED';
  }

  const allDrawn = participants.length > 0 && participants.every((p) => p.drawn);
  if (config.forcedClosed || allDrawn) {
    return 'CLOSED';
  }

  const openMs = config.openAt ? Date.parse(config.openAt) : null;
  if (openMs !== null && !Number.isNaN(openMs) && nowMs < openMs) {
    return 'WAITING';
  }

  return 'DRAWING';
}

function isDeadlinePassedWithPending(s: PersistentStore, nowMs = Date.now()): boolean {
  const { config, participants } = s;
  if (!config.locked || participants.length === 0) return false;
  const allDrawn = participants.every((p) => p.drawn);
  if (allDrawn || config.forcedClosed || config.forcedRevealed) return false;
  const deadlineMs = config.deadlineAt ? Date.parse(config.deadlineAt) : null;
  if (deadlineMs === null || Number.isNaN(deadlineMs)) return false;
  return nowMs >= deadlineMs;
}

// --- Admin Password Verification Helpers ---
function getEnvAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim();
}

function isAdminPasswordConfigured(): boolean {
  return getEnvAdminPassword().length > 0 || Boolean(store.adminPasswordHash && store.adminPasswordSalt);
}

function hashPasswordWithSalt(password: string, saltHex: string): string {
  return crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64).toString('hex');
}

function verifyAdminPassword(candidate: string): boolean {
  if (!candidate || typeof candidate !== 'string') return false;
  const envPass = getEnvAdminPassword();
  if (envPass.length > 0) {
    const a = Buffer.from(candidate);
    const b = Buffer.from(envPass);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }
  if (store.adminPasswordSalt && store.adminPasswordHash) {
    const hashed = hashPasswordWithSalt(candidate, store.adminPasswordSalt);
    const a = Buffer.from(hashed, 'hex');
    const b = Buffer.from(store.adminPasswordHash, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }
  return false;
}

function createAdminSessionToken(): string {
  const token = crypto.randomBytes(32).toString('hex');
  activeAdminSessions.set(token, Date.now() + SESSION_TTL_MS);
  return token;
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Yêu cầu đăng nhập quyền Admin.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const expiry = activeAdminSessions.get(token);
  if (!expiry || Date.now() > expiry) {
    activeAdminSessions.delete(token);
    res.status(401).json({ error: 'Phiên đăng nhập Admin đã hết hạn. Vui lòng đăng nhập lại.' });
    return;
  }
  next();
}

// --- Client IP & Rate Limiter for Code Verification ---
function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown-ip';
}

function checkCodeRateLimit(ip: string, nowMs = Date.now()): {
  allowed: boolean;
  remainingAttempts: number;
  retryAfterSeconds: number;
} {
  const history = (failedCodeAttempts.get(ip) || []).filter(
    (ts) => nowMs - ts < RATE_LIMIT_WINDOW_MS
  );
  failedCodeAttempts.set(ip, history);

  if (history.length >= MAX_FAILED_ATTEMPTS) {
    const oldest = history[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (nowMs - oldest)) / 1000));
    return {
      allowed: false,
      remainingAttempts: 0,
      retryAfterSeconds,
    };
  }

  return {
    allowed: true,
    remainingAttempts: MAX_FAILED_ATTEMPTS - history.length,
    retryAfterSeconds: 0,
  };
}

function recordFailedCodeAttempt(ip: string, nowMs = Date.now()): void {
  const history = (failedCodeAttempts.get(ip) || []).filter(
    (ts) => nowMs - ts < RATE_LIMIT_WINDOW_MS
  );
  history.push(nowMs);
  failedCodeAttempts.set(ip, history);
}

function maskCode(code: string): string {
  if (code.length <= 2) return '***';
  return `${code.slice(0, 2)}***${code.slice(-1)}`;
}

function normalizeEmpIdToken(raw: string): string {
  return raw.normalize('NFC').trim().toUpperCase().replace(/\s+/g, '');
}

function stripVhPrefix(empId: string): string {
  return empId.replace(/^VH/i, '');
}

function employeeIdsMatch(storedId: string, inputId: string): boolean {
  const storedNorm = normalizeEmpIdToken(storedId);
  const inputNorm = normalizeEmpIdToken(inputId);
  if (!storedNorm || !inputNorm) return false;
  if (storedNorm === inputNorm) return true;
  const storedNoVh = stripVhPrefix(storedNorm);
  const inputNoVh = stripVhPrefix(inputNorm);
  return storedNoVh.length > 0 && storedNoVh === inputNoVh;
}

function findParticipantByIdentity(
  participants: ParticipantRecord[],
  body: { name?: unknown; employeeId?: unknown; code?: unknown }
): ParticipantRecord | undefined {
  const rawName = typeof body?.name === 'string' ? body.name.trim() : '';
  const rawEmployeeId = typeof body?.employeeId === 'string' ? normalizeEmpIdToken(body.employeeId) : '';
  const rawCode = typeof body?.code === 'string' ? normalizeEmpIdToken(body.code) : '';

  // Primary mode: Shared group link where user enters Name + Employee ID (case-insensitive, NFC, optional VH prefix)
  if (rawName && rawEmployeeId) {
    const normInputName = normalizeNameForMatch(rawName);
    const normWithEmpSuffix = normalizeNameForMatch(`${rawName} (${rawEmployeeId})`);
    return participants.find((p) => {
      if (!employeeIdsMatch(p.employeeId, rawEmployeeId)) return false;
      const pNameNorm = normalizeNameForMatch(p.name);
      return (
        pNameNorm === normInputName ||
        pNameNorm === normWithEmpSuffix ||
        pNameNorm === normalizeNameForMatch(`${rawName} (${stripVhPrefix(p.employeeId)})`)
      );
    });
  }

  // Fallback mode: Direct link / QR code / test button (?code=XXXXXX or ?code=NV001)
  if (rawCode) {
    return participants.find(
      (p) => p.code.toUpperCase() === rawCode || employeeIdsMatch(p.employeeId, rawCode)
    );
  }

  return undefined;
}

const FESTIVE_ALIAS_NOUNS = [
  'Ông Già Noel',
  'Tuần Lộc',
  'Người Tuyết',
  'Yêu Tinh',
  'Chim Cánh Cụt',
  'Gấu Bắc Cực',
  'Cú Tuyết',
  'Sóc Nhỏ',
  'Thiên Thần',
  'Hộp Quà',
  'Chuông Vàng',
  'Sao Băng',
  'Bánh Gừng',
  'Kẹo Gậy',
  'Cây Thông',
  'Bông Tuyết',
  'Ánh Nến',
  'Cổ Xe Tuyết',
  ' Tất Đỏ',
  'Vòng Nguyệt Quế',
];

const FESTIVE_ALIAS_ADJECTIVES = [
  'Bí Ẩn',
  'Mũi Đỏ',
  'Ấm Áp',
  'Vui Vẻ',
  'Lấp Lánh',
  'Ngọt Ngào',
  'May Mắn',
  'Tốt Bụng',
  'Đáng Yêu',
  'Rực Rỡ',
  'Thông Thái',
  'Nhanh Nhẹn',
  'Khăn Len',
  'Bạc Hà',
  'Mật Ong',
  'Đêm Đông',
  'Phương Bắc',
  'Diệu Kỳ',
  'Hạnh Phúc',
  'An Lành',
];

const FULL_FESTIVE_ALIAS_POOL: string[] = (() => {
  const pool: string[] = [];
  // Interleave combinations so consecutive items have different nouns AND different adjectives
  const nLen = FESTIVE_ALIAS_NOUNS.length;
  const aLen = FESTIVE_ALIAS_ADJECTIVES.length;
  for (let offset = 0; offset < aLen; offset++) {
    for (let i = 0; i < nLen; i++) {
      const noun = FESTIVE_ALIAS_NOUNS[i].trim();
      const adj = FESTIVE_ALIAS_ADJECTIVES[(i * 3 + offset) % aLen].trim();
      const candidate = `${noun} ${adj}`;
      if (!pool.includes(candidate)) {
        pool.push(candidate);
      }
    }
  }
  return pool;
})();

function getUniqueAliasSuggestionsForParticipant(
  target: ParticipantRecord,
  participants: ParticipantRecord[],
  count = 4
): string[] {
  const takenSet = new Set(
    participants
      .filter((p) => p.id !== target.id && p.alias && p.alias.trim().length > 0)
      .map((p) => normalizeNameForMatch(p.alias!))
  );

  // Also reserve the primary 4-slot block of every OTHER participant so no two people see the same suggestions
  const reservedByOthers = new Set<string>();
  const poolSize = FULL_FESTIVE_ALIAS_POOL.length;

  for (const p of participants) {
    if (p.id === target.id) continue;
    const baseIdx = (p.orderIndex * count) % poolSize;
    for (let k = 0; k < count; k++) {
      const alias = FULL_FESTIVE_ALIAS_POOL[(baseIdx + k) % poolSize];
      reservedByOthers.add(normalizeNameForMatch(alias));
    }
  }

  const suggestions: string[] = [];
  const startIdx = (target.orderIndex * count) % poolSize;

  for (let step = 0; step < poolSize && suggestions.length < count; step++) {
    const candidate = FULL_FESTIVE_ALIAS_POOL[(startIdx + step) % poolSize];
    const norm = normalizeNameForMatch(candidate);
    if (!takenSet.has(norm) && (!reservedByOthers.has(norm) || step >= count)) {
      if (!suggestions.includes(candidate)) {
        suggestions.push(candidate);
      }
    }
  }

  return suggestions;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // ============================================================================
  // 1. PUBLIC EVENT STATUS ENDPOINT (Synced to Server Clock Asia/Ho_Chi_Minh)
  // ============================================================================
  app.get('/api/status', (_req: Request, res: Response) => {
    const nowMs = Date.now();
    const status = computeEventStatus(store, nowMs);
    const drawnCount = store.participants.filter((p) => p.drawn).length;

    const payload: PublicEventStatusResponse = {
      serverTime: nowMs,
      timezone: 'Asia/Ho_Chi_Minh',
      status,
      title: store.config.title,
      openAt: store.config.openAt,
      deadlineAt: store.config.deadlineAt,
      revealAt: store.config.revealAt,
      budget: store.config.budget,
      handoverInfo: store.config.handoverInfo,
      notes: store.config.notes,
      totalParticipants: store.participants.length,
      drawnCount,
      deadlinePassedWithPending: isDeadlinePassedWithPending(store, nowMs),
      demoMode: store.config.demoMode,
    };

    res.json(payload);
  });

  // ============================================================================
  // 2. PARTICIPANT DRAW ENDPOINTS (Rate-Limited + Atomic Server Transaction + Device Lock)
  // Supports 1 Shared Link (Họ và tên + Mã nhân viên) as well as backup code
  // ============================================================================
  app.post('/api/draw/device-session', async (req: Request, res: Response) => {
    const rawDeviceToken =
      typeof req.body?.deviceToken === 'string' ? req.body.deviceToken.trim().slice(0, 128) : '';
    if (!rawDeviceToken) {
      res.json({ locked: false });
      return;
    }

    await withStoreLock(() => {
      const nowMs = Date.now();
      const status = computeEventStatus(store, nowMs);
      if (status === 'SETUP') {
        res.json({ locked: false });
        return;
      }

      const participant = store.participants.find(
        (p) => p.drawn && p.drawnAt && p.lockedDeviceToken === rawDeviceToken
      );
      if (!participant) {
        res.json({ locked: false });
        return;
      }

      const receiver = store.participants.find((p) => p.id === participant.receiverId);
      if (!receiver) {
        res.json({ locked: false });
        return;
      }

      const payload: DrawExecuteResponse = {
        serverTime: nowMs,
        status,
        giverName: participant.name,
        giverEmployeeId: participant.employeeId,
        giverAlias: participant.alias || null,
        receiverName: receiver.name,
        giftNumber: participant.giftNumber,
        giftNumberFormatted: formatGiftNumber(participant.giftNumber, store.participants.length),
        drawnAt: participant.drawnAt || new Date(nowMs).toISOString(),
        isFirstDraw: false,
        budget: store.config.budget,
        handoverInfo: store.config.handoverInfo,
        notes: store.config.notes,
      };

      res.json({ locked: true, result: payload });
    });
  });

  app.post('/api/draw/verify', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const nowMs = Date.now();
    const rate = checkCodeRateLimit(ip, nowMs);

    if (!rate.allowed) {
      res.status(429).json({
        error: `Bạn đã nhập sai thông tin quá ${MAX_FAILED_ATTEMPTS} lần. Vui lòng thử lại sau ${Math.ceil(rate.retryAfterSeconds / 60)} phút.`,
      });
      return;
    }

    const hasNameAndEmp =
      typeof req.body?.name === 'string' &&
      req.body.name.trim().length > 0 &&
      typeof req.body?.employeeId === 'string' &&
      req.body.employeeId.trim().length > 0;
    const hasCode = typeof req.body?.code === 'string' && req.body.code.trim().length > 0;
    const rawDeviceToken =
      typeof req.body?.deviceToken === 'string' ? req.body.deviceToken.trim().slice(0, 128) : '';

    if (!hasNameAndEmp && !hasCode) {
      res.status(400).json({
        error: 'Vui lòng điền đầy đủ Họ và tên kèm Mã nhân viên của bạn.',
      });
      return;
    }

    await withStoreLock(() => {
      const status = computeEventStatus(store, nowMs);
      if (status === 'SETUP') {
        res.status(400).json({ error: 'Sự kiện đang được Ban Tổ Chức thiết lập, chưa mở bốc thăm.' });
        return;
      }

      const participant = findParticipantByIdentity(store.participants, req.body || {});
      if (!participant) {
        recordFailedCodeAttempt(ip, nowMs);
        res.status(404).json({
          error: 'Họ và tên hoặc Mã nhân viên không khớp với danh sách Ban Tổ Chức. Vui lòng kiểm tra lại.',
        });
        return;
      }

      const rawCode = typeof req.body?.code === 'string' ? normalizeEmpIdToken(req.body.code) : '';
      const usedPersonalBackupCode = Boolean(rawCode && participant.code.toUpperCase() === rawCode);

      // 1-Device-1-Participant protection: A device that already drew cannot look up someone else
      if (rawDeviceToken && !usedPersonalBackupCode) {
        const boundOnThisDevice = store.participants.find(
          (p) => p.drawn && p.lockedDeviceToken === rawDeviceToken
        );
        if (boundOnThisDevice && boundOnThisDevice.id !== participant.id) {
          res.status(403).json({
            error: 'Thiết bị này đã hoàn tất bốc thăm và đã khóa kết quả, không thể đăng nhập thông tin của người khác.',
          });
          return;
        }
      }

      // 1-Participant-1-Device protection: Once drawn, other devices cannot enter their Name + Employee ID to peek
      if (
        participant.drawn &&
        participant.lockedDeviceToken &&
        participant.lockedDeviceToken !== rawDeviceToken &&
        !usedPersonalBackupCode
      ) {
        res.status(403).json({
          error: 'Lượt bốc của nhân viên này đã hoàn tất và được khóa bảo mật trên thiết bị đã đăng ký.',
        });
        return;
      }

      const canDrawNow = status === 'DRAWING' || participant.drawn;
      const aliasSuggestions = getUniqueAliasSuggestionsForParticipant(
        participant,
        store.participants,
        4
      );
      const response: DrawVerifyResponse = {
        serverTime: nowMs,
        status,
        participantName: participant.name,
        employeeId: participant.employeeId,
        alias: participant.alias || null,
        aliasSuggestions,
        alreadyDrawn: participant.drawn,
        drawnAt: participant.drawnAt,
        canDrawNow,
      };
      res.json(response);
    });
  });

  app.post('/api/draw/execute', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const nowMs = Date.now();
    const rate = checkCodeRateLimit(ip, nowMs);

    if (!rate.allowed) {
      res.status(429).json({
        error: `Bạn đã nhập sai thông tin quá ${MAX_FAILED_ATTEMPTS} lần. Vui lòng thử lại sau ${Math.ceil(rate.retryAfterSeconds / 60)} phút.`,
      });
      return;
    }

    const rawAlias = typeof req.body?.alias === 'string'
      ? req.body.alias.replace(/\s+/g, ' ').trim().slice(0, 40)
      : '';
    const rawDeviceToken =
      typeof req.body?.deviceToken === 'string' ? req.body.deviceToken.trim().slice(0, 128) : '';

    // ATOMIC SERVER TRANSACTION (Serialized via withStoreLock)
    await withStoreLock(() => {
      const txNowMs = Date.now();
      const currentStatus = computeEventStatus(store, txNowMs);

      const participant = findParticipantByIdentity(store.participants, req.body || {});
      if (!participant) {
        recordFailedCodeAttempt(ip, txNowMs);
        res.status(404).json({
          error: 'Thông tin Họ tên và Mã nhân viên không chính xác.',
        });
        return;
      }

      const rawCode = typeof req.body?.code === 'string' ? normalizeEmpIdToken(req.body.code) : '';
      const usedPersonalBackupCode = Boolean(rawCode && participant.code.toUpperCase() === rawCode);

      if (rawDeviceToken && !usedPersonalBackupCode) {
        const boundOnThisDevice = store.participants.find(
          (p) => p.drawn && p.lockedDeviceToken === rawDeviceToken
        );
        if (boundOnThisDevice && boundOnThisDevice.id !== participant.id) {
          res.status(403).json({
            error: 'Thiết bị này đã hoàn tất bốc thăm và đã khóa kết quả, không thể bốc cho người khác.',
          });
          return;
        }
      }

      if (
        participant.drawn &&
        participant.lockedDeviceToken &&
        participant.lockedDeviceToken !== rawDeviceToken &&
        !usedPersonalBackupCode
      ) {
        res.status(403).json({
          error: 'Lượt bốc của nhân viên này đã hoàn tất và được khóa bảo mật trên thiết bị đã đăng ký.',
        });
        return;
      }

      if (rawAlias) {
        const normWantedAlias = normalizeNameForMatch(rawAlias);
        const duplicateAliasOwner = store.participants.find(
          (p) => p.id !== participant.id && p.alias && normalizeNameForMatch(p.alias) === normWantedAlias
        );
        if (duplicateAliasOwner) {
          res.status(400).json({
            error: `Biệt danh "${rawAlias}" đã được một người khác chọn trước đó. Vui lòng chọn hoặc đặt một biệt danh khác nhé!`,
          });
          return;
        }
      }

      const receiver = store.participants.find((p) => p.id === participant.receiverId);
      if (!receiver) {
        res.status(500).json({ error: 'Lỗi dữ liệu ghép cặp trên hệ thống.' });
        return;
      }

      // Case A: Already drawn previously -> NEVER redraw; return identical stored result
      if (participant.drawn && participant.drawnAt) {
        if (rawAlias) {
          participant.alias = rawAlias;
        }
        if (rawDeviceToken && (!participant.lockedDeviceToken || usedPersonalBackupCode)) {
          participant.lockedDeviceToken = rawDeviceToken;
        }
        appendAuditLog(
          'DRAW_REPEAT_VIEW',
          `${participant.name} (${participant.employeeId})`,
          `${participant.name} (${participant.employeeId}) đã vào lại link chung để xem lại kết quả bốc thăm của mình.`
        );
        saveStoreToDisk(store);

        const payload: DrawExecuteResponse = {
          serverTime: txNowMs,
          status: computeEventStatus(store, txNowMs),
          giverName: participant.name,
          giverEmployeeId: participant.employeeId,
          giverAlias: participant.alias || null,
          receiverName: receiver.name,
          giftNumber: participant.giftNumber,
          giftNumberFormatted: formatGiftNumber(participant.giftNumber, store.participants.length),
          drawnAt: participant.drawnAt,
          isFirstDraw: false,
          budget: store.config.budget,
          handoverInfo: store.config.handoverInfo,
          notes: store.config.notes,
        };
        res.json(payload);
        return;
      }

      // Case B: Not yet drawn -> Check if system allows new draws
      if (currentStatus === 'SETUP' || currentStatus === 'WAITING') {
        res.status(403).json({
          error: 'Chưa đến thời điểm mở bốc thăm. Vui lòng chờ đồng hồ đếm ngược kết thúc.',
        });
        return;
      }

      if (currentStatus === 'CLOSED' || currentStatus === 'REVEALED') {
        res.status(403).json({
          error: 'Hệ thống bốc thăm đã đóng. Bạn không thể thực hiện lượt bốc mới.',
        });
        return;
      }

      // Mark as drawn atomically and lock to this deviceToken
      const isoNow = new Date(txNowMs).toISOString();
      const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'].slice(0, 250) : 'Unknown Device';

      participant.drawn = true;
      participant.drawnAt = isoNow;
      participant.userAgent = ua;
      if (rawAlias) {
        participant.alias = rawAlias;
      }
      if (rawDeviceToken) {
        participant.lockedDeviceToken = rawDeviceToken;
      }

      const drawnCount = store.participants.filter((p) => p.drawn).length;
      const totalCount = store.participants.length;

      appendAuditLog(
        'DRAW_SUCCESS',
        `${participant.name} (${participant.employeeId})`,
        `${participant.name} (Mã NV: ${participant.employeeId}) đã bốc thăm thành công (${drawnCount}/${totalCount}). Thiết bị: ${ua}`
      );

      // Requirement 3.3 & 6: When the last person finishes drawing, automatically transition to CLOSED
      if (drawnCount === totalCount && !store.config.forcedClosed) {
        store.config.forcedClosed = true;
        store.config.forcedClosedAt = isoNow;
        appendAuditLog(
          'AUTO_CLOSE',
          'SYSTEM',
          `Tất cả ${totalCount}/${totalCount} người tham gia đã bốc xong. Hệ thống tự động chuyển sang trạng thái ĐÃ ĐÓNG.`
        );
      }

      saveStoreToDisk(store);

      const updatedStatus = computeEventStatus(store, txNowMs);
      const payload: DrawExecuteResponse = {
        serverTime: txNowMs,
        status: updatedStatus,
        giverName: participant.name,
        giverEmployeeId: participant.employeeId,
        giverAlias: participant.alias || null,
        receiverName: receiver.name,
        giftNumber: participant.giftNumber,
        giftNumberFormatted: formatGiftNumber(participant.giftNumber, totalCount),
        drawnAt: isoNow,
        isFirstDraw: true,
        budget: store.config.budget,
        handoverInfo: store.config.handoverInfo,
        notes: store.config.notes,
      };

      res.json(payload);
    });
  });

  // ============================================================================
  // 3. PUBLIC REVEAL ENDPOINT (/api/reveal)
  // STRICT SECURITY:
  // - Before reveal time: returns empty items []
  // - After reveal time: returns ONLY (orderIndex, receiverName, giftNumber, giftNumberFormatted)
  //   sorted by original Admin input orderIndex. NEVER contains giverId or giverName.
  // ============================================================================
  app.get('/api/reveal', (_req: Request, res: Response) => {
    const nowMs = Date.now();
    const status = computeEventStatus(store, nowMs);
    const isRevealed = status === 'REVEALED';

    if (!isRevealed) {
      const unrevealedPayload: RevealResponse = {
        serverTime: nowMs,
        status,
        title: store.config.title,
        revealAt: store.config.revealAt,
        isRevealed: false,
        totalParticipants: store.participants.length,
        items: [],
      };
      res.json(unrevealedPayload);
      return;
    }

    // Build map receiverId -> { giftNumber, giverAlias } from the pairing records (NEVER expose giverName or giverId)
    const giftInfoByReceiverId = new Map<string, { giftNumber: number; giverAlias: string | null }>();
    for (const giverRecord of store.participants) {
      giftInfoByReceiverId.set(giverRecord.receiverId, {
        giftNumber: giverRecord.giftNumber,
        giverAlias: giverRecord.alias || null,
      });
    }

    const total = store.participants.length;
    // Sort strictly by original Admin orderIndex (0..N-1)
    const sortedParticipants = [...store.participants].sort((a, b) => a.orderIndex - b.orderIndex);

    const items: RevealItem[] = sortedParticipants.map((receiverRecord) => {
      const info = giftInfoByReceiverId.get(receiverRecord.id);
      const giftNum = info?.giftNumber ?? 0;
      return {
        orderIndex: receiverRecord.orderIndex,
        receiverName: receiverRecord.name,
        giftNumber: giftNum,
        giftNumberFormatted: formatGiftNumber(giftNum, total),
        giverAlias: info?.giverAlias || null,
      };
    });

    const revealedPayload: RevealResponse = {
      serverTime: nowMs,
      status,
      title: store.config.title,
      revealAt: store.config.revealAt,
      isRevealed: true,
      totalParticipants: total,
      items,
    };

    res.json(revealedPayload);
  });

  // ============================================================================
  // 4. ADMIN AUTHENTICATION & BOOTSTRAP ROUTES
  // ============================================================================
  app.get('/api/admin/auth-status', (_req: Request, res: Response) => {
    res.json({
      passwordConfigured: isAdminPasswordConfigured(),
      usingEnvPassword: getEnvAdminPassword().length > 0,
    });
  });

  app.post('/api/admin/claim-password', async (req: Request, res: Response) => {
    await withStoreLock(() => {
      if (isAdminPasswordConfigured()) {
        res.status(400).json({
          error: 'Mật khẩu Admin đã được thiết lập trước đó. Vui lòng đăng nhập bằng mật khẩu đã cài.',
        });
        return;
      }

      const rawPassword = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
      if (rawPassword.length < 4) {
        res.status(400).json({ error: 'Mật khẩu Admin phải có ít nhất 4 ký tự.' });
        return;
      }

      const salt = crypto.randomBytes(16).toString('hex');
      const hash = hashPasswordWithSalt(rawPassword, salt);
      store.adminPasswordSalt = salt;
      store.adminPasswordHash = hash;

      appendAuditLog(
        'ADMIN_SETUP_PASSWORD',
        'ADMIN',
        'Thiết lập mật khẩu quản trị viên (Admin) lần đầu thành công.'
      );
      saveStoreToDisk(store);

      const token = createAdminSessionToken();
      res.json({ token });
    });
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    if (!isAdminPasswordConfigured()) {
      res.status(400).json({
        error: 'Chưa thiết lập mật khẩu Admin. Vui lòng tạo mật khẩu Admin trước.',
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (!verifyAdminPassword(password)) {
      res.status(401).json({ error: 'Mật khẩu Admin không chính xác.' });
      return;
    }

    const token = createAdminSessionToken();
    res.json({ token });
  });

  // ============================================================================
  // 5. PROTECTED ADMIN DASHBOARD ROUTES
  // ============================================================================
  app.get('/api/admin/overview', requireAdminAuth, (_req: Request, res: Response) => {
    const nowMs = Date.now();
    const status = computeEventStatus(store, nowMs);
    const sorted = [...store.participants].sort((a, b) => a.orderIndex - b.orderIndex);
    const total = sorted.length;
    const byId = new Map(sorted.map((p) => [p.id, p]));
    const drawnCount = sorted.filter((p) => p.drawn).length;

    const payload: AdminOverviewResponse & { draftNames: string[] } = {
      serverTime: nowMs,
      status,
      config: store.config,
      draftNames: store.draftNames,
      totalParticipants: total,
      drawnCount,
      pendingCount: total - drawnCount,
      deadlinePassedWithPending: isDeadlinePassedWithPending(store, nowMs),
      participants: sorted.map((p) => {
        const receiver = byId.get(p.receiverId);
        return {
          id: p.id,
          orderIndex: p.orderIndex,
          name: p.name,
          employeeId: p.employeeId,
          code: p.code,
          drawn: p.drawn,
          drawnAt: p.drawnAt,
          alias: p.alias || null,
          receiverName: receiver ? receiver.name : 'Không xác định',
          receiverEmployeeId: receiver ? receiver.employeeId : '',
          giftNumber: p.giftNumber,
          giftNumberFormatted: formatGiftNumber(p.giftNumber, total),
        };
      }),
      auditLogs: store.auditLogs,
    };

    res.json(payload);
  });

  // Lock participant list & generate pairings + gift numbers + employeeIds
  app.post('/api/admin/lock-and-create', requireAdminAuth, async (req: Request, res: Response) => {
    await withStoreLock(() => {
      if (store.config.locked && store.participants.length > 0) {
        res.status(400).json({
          error: 'Danh sách đã được khoá. Muốn thay đổi phải dùng chức năng "Huỷ toàn bộ & tạo lại".',
        });
        return;
      }

      const rawNames: string[] = Array.isArray(req.body?.names) ? req.body.names : [];
      const title = typeof req.body?.title === 'string' && req.body.title.trim()
        ? req.body.title.trim()
        : 'Bốc Thăm Tặng Quà Bí Mật';
      const openAt = req.body?.openAt || new Date().toISOString();
      const deadlineAt = req.body?.deadlineAt || new Date(Date.now() + 60 * 60 * 1000).toISOString();
      const revealAt = req.body?.revealAt || new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
      const budget = typeof req.body?.budget === 'string' ? req.body.budget.trim() : '';
      const handoverInfo = typeof req.body?.handoverInfo === 'string' ? req.body.handoverInfo.trim() : '';
      const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : '';
      const demoMode = Boolean(req.body?.demoMode);

      const openMs = Date.parse(openAt);
      const deadlineMs = Date.parse(deadlineAt);
      const revealMs = Date.parse(revealAt);
      if (Number.isNaN(openMs) || Number.isNaN(deadlineMs) || Number.isNaN(revealMs)) {
        res.status(400).json({ error: 'Thời gian lịch trình không hợp lệ.' });
        return;
      }
      if (revealMs <= Date.now()) {
        res.status(400).json({
          error: 'Thời điểm công bố kết quả phải nằm trong tương lai (sau thời điểm hiện tại), nếu không hệ thống sẽ đóng lượt bốc ngay.',
        });
        return;
      }
      if (revealMs <= openMs || revealMs < deadlineMs) {
        res.status(400).json({
          error: 'Thời điểm công bố kết quả phải sau thời điểm mở và không sớm hơn hạn chót bốc thăm.',
        });
        return;
      }

      try {
        const pairings = generateSecretSantaPairings(rawNames);
        store.draftNames = pairings.map((p) => `${p.name} - ${p.employeeId}`);
        store.participants = pairings;
        store.config = {
          title,
          openAt,
          deadlineAt,
          revealAt,
          budget,
          handoverInfo,
          notes,
          locked: true,
          forcedClosed: false,
          forcedClosedAt: null,
          forcedRevealed: false,
          forcedRevealedAt: null,
          demoMode,
        };

        appendAuditLog(
          'CREATE_PAIRINGS',
          'ADMIN',
          `Đã khoá danh sách và tạo kết quả ghép cặp vòng đơn + số quà cho ${pairings.length} người tham gia.`
        );
        saveStoreToDisk(store);
        res.json({ ok: true, count: pairings.length });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Không thể tạo kết quả ghép cặp.',
        });
      }
    });
  });

  // Update schedule / extend deadlines / update notes without unlocking participant list
  app.post('/api/admin/update-schedule', requireAdminAuth, async (req: Request, res: Response) => {
    await withStoreLock(() => {
      const { openAt, deadlineAt, revealAt, budget, handoverInfo, notes, title } = req.body || {};

      const nextOpenAt = openAt !== undefined ? openAt : store.config.openAt;
      const nextDeadlineAt = deadlineAt !== undefined ? deadlineAt : store.config.deadlineAt;
      let nextRevealAt = revealAt !== undefined ? revealAt : store.config.revealAt;

      const openMs = nextOpenAt ? Date.parse(nextOpenAt) : null;
      const deadlineMs = nextDeadlineAt ? Date.parse(nextDeadlineAt) : null;
      let revealMs = nextRevealAt ? Date.parse(nextRevealAt) : null;

      // If caller only extended deadlineAt without sending revealAt, auto-shift revealAt so it stays >= deadlineAt
      if (revealAt === undefined && deadlineMs !== null && !Number.isNaN(deadlineMs) && (revealMs === null || revealMs < deadlineMs)) {
        revealMs = deadlineMs + 15 * 60 * 1000;
        nextRevealAt = new Date(revealMs).toISOString();
      }

      if (
        revealMs !== null &&
        !Number.isNaN(revealMs) &&
        ((openMs !== null && !Number.isNaN(openMs) && revealMs <= openMs) ||
          (deadlineMs !== null && !Number.isNaN(deadlineMs) && revealMs < deadlineMs))
      ) {
        res.status(400).json({
          error: 'Thời điểm công bố kết quả phải sau thời điểm mở và không sớm hơn hạn chót bốc thăm.',
        });
        return;
      }

      if (typeof title === 'string' && title.trim()) store.config.title = title.trim();
      if (openAt !== undefined) store.config.openAt = nextOpenAt;
      if (deadlineAt !== undefined) store.config.deadlineAt = nextDeadlineAt;
      if (nextRevealAt !== undefined) store.config.revealAt = nextRevealAt;
      if (typeof budget === 'string') store.config.budget = budget.trim();
      if (typeof handoverInfo === 'string') store.config.handoverInfo = handoverInfo.trim();
      if (typeof notes === 'string') store.config.notes = notes.trim();

      appendAuditLog(
        'EXTEND_DEADLINE',
        'ADMIN',
        `Cập nhật/gia hạn thời gian sự kiện (Mở: ${store.config.openAt || 'N/A'}, Hạn chót: ${store.config.deadlineAt || 'N/A'}, Công bố: ${store.config.revealAt || 'N/A'}).`
      );
      saveStoreToDisk(store);
      res.json({ ok: true });
    });
  });

  // Quick Demo Preset initializer (8 sample people + configurable quick timers)
  app.post('/api/admin/init-demo', requireAdminAuth, async (req: Request, res: Response) => {
    await withStoreLock(() => {
      const preset = typeof req.body?.preset === 'string' ? req.body.preset : 'drawing_now';
      const now = Date.now();

      let openAt = new Date(now - 30 * 1000).toISOString();
      let deadlineAt = new Date(now + 5 * 60 * 1000).toISOString();
      let revealAt = new Date(now + 10 * 60 * 1000).toISOString();

      if (preset === 'waiting_30s') {
        openAt = new Date(now + 30 * 1000).toISOString();
        deadlineAt = new Date(now + 4 * 60 * 1000).toISOString();
        revealAt = new Date(now + 8 * 60 * 1000).toISOString();
      } else if (preset === 'expired_pending') {
        openAt = new Date(now - 10 * 60 * 1000).toISOString();
        deadlineAt = new Date(now - 10 * 1000).toISOString();
        revealAt = new Date(now + 10 * 60 * 1000).toISOString();
      }

      const participants = generateSecretSantaPairings(SAMPLE_DEMO_NAMES);
      store.draftNames = [...SAMPLE_DEMO_NAMES];
      store.participants = participants;
      store.config = {
        title: 'Tiệc Tất Niên & Trao Quà Bí Mật (Bản Demo 8 Người)',
        openAt,
        deadlineAt,
        revealAt,
        budget: '200.000đ – 300.000đ',
        handoverInfo: 'Nộp quà tại bàn Ban Tổ Chức trước 17:00 (ghi rõ SỐ QUÀ bên ngoài gói quà).',
        notes: 'Chế độ Demo giúp kiểm thử nhanh toàn bộ quy trình bốc thăm và trình chiếu.',
        locked: true,
        forcedClosed: false,
        forcedClosedAt: null,
        forcedRevealed: false,
        forcedRevealedAt: null,
        demoMode: true,
      };

      appendAuditLog(
        'DEMO_INITIALIZED',
        'ADMIN',
        `Khởi tạo chế độ Demo với 8 người tham gia mẫu (kịch bản: ${preset}).`
      );
      saveStoreToDisk(store);
      res.json({ ok: true });
    });
  });

  // Regenerate personal code for a participant who forgot/lost their code (old code invalidated, pairing preserved)
  app.post('/api/admin/regenerate-code', requireAdminAuth, async (req: Request, res: Response) => {
    await withStoreLock(() => {
      const participantId = typeof req.body?.participantId === 'string' ? req.body.participantId : '';
      const target = store.participants.find((p) => p.id === participantId);
      if (!target) {
        res.status(404).json({ error: 'Không tìm thấy người tham gia.' });
        return;
      }

      const oldCodeMasked = maskCode(target.code);
      const existingCodes = new Set(store.participants.map((p) => p.code));
      const newCode = generateUniqueCode(existingCodes);
      target.code = newCode;
      target.lockedDeviceToken = null;

      appendAuditLog(
        'REGENERATE_CODE',
        'ADMIN',
        `Cấp lại mã mới cho "${target.name}" (mã cũ ${oldCodeMasked} đã bị vô hiệu hoá, mở khoá thiết bị cũ và giữ nguyên kết quả ghép cặp).`
      );
      saveStoreToDisk(store);
      res.json({ ok: true, newCode, participantName: target.name });
    });
  });

  // Close drawing early / Force close (with warning when pending drawers exist)
  app.post('/api/admin/force-close', requireAdminAuth, async (req: Request, res: Response) => {
    await withStoreLock(() => {
      if (!store.config.locked) {
        res.status(400).json({ error: 'Sự kiện chưa được khoá danh sách.' });
        return;
      }
      const pending = store.participants.filter((p) => !p.drawn).length;
      const nowIso = new Date().toISOString();
      store.config.forcedClosed = true;
      store.config.forcedClosedAt = nowIso;

      appendAuditLog(
        pending > 0 ? 'FORCE_CLOSE' : 'CLOSE_EARLY',
        'ADMIN',
        pending > 0
          ? `Admin đóng cưỡng bức lượt bốc khi còn ${pending} người chưa bốc (cảnh báo thiếu quà đã được xác nhận).`
          : 'Admin chuyển trạng thái sang ĐÃ ĐÓNG.'
      );
      saveStoreToDisk(store);
      res.json({ ok: true });
    });
  });

  // Reveal immediately ("Công bố ngay")
  app.post('/api/admin/reveal-now', requireAdminAuth, async (_req: Request, res: Response) => {
    await withStoreLock(() => {
      if (!store.config.locked) {
        res.status(400).json({ error: 'Sự kiện chưa có kết quả để công bố.' });
        return;
      }
      const nowIso = new Date().toISOString();
      store.config.forcedClosed = true;
      if (!store.config.forcedClosedAt) store.config.forcedClosedAt = nowIso;
      store.config.forcedRevealed = true;
      store.config.forcedRevealedAt = nowIso;

      appendAuditLog(
        'REVEAL_NOW',
        'ADMIN',
        'Admin kích hoạt "Công bố ngay" để mở màn hình trình chiếu kết quả ẩn danh (/reveal).'
      );
      saveStoreToDisk(store);
      res.json({ ok: true });
    });
  });

  // Reshuffle pairings & gift numbers while keeping current participant list and schedule
  app.post('/api/admin/reshuffle', requireAdminAuth, async (_req: Request, res: Response) => {
    await withStoreLock(() => {
      if (!store.config.locked || store.participants.length < 3) {
        res.status(400).json({
          error: 'Chưa có danh sách đã khoá (tối thiểu 3 người) để xáo trộn lại.',
        });
        return;
      }

      const previousDrawnCount = store.participants.filter((p) => p.drawn).length;
      if (previousDrawnCount > 0) {
        res.status(403).json({
          error: `Đã có ${previousDrawnCount} người thực hiện bốc thăm nên không được phép xáo trộn lại nội dung.`,
        });
        return;
      }

      const preservedLines = [...store.participants]
        .sort((a, b) => a.orderIndex - b.orderIndex)
        .map((p) => `${p.name} - ${p.employeeId}`);

      try {
        const freshPairings = generateSecretSantaPairings(preservedLines);
        store.draftNames = [...preservedLines];
        store.participants = freshPairings;
        store.config.locked = true;

        appendAuditLog(
          'RESHUFFLE_PAIRINGS',
          'ADMIN',
          `Admin đã xáo trộn ngẫu nhiên lại vòng ghép cặp & số quà mới cho ${freshPairings.length} người tham gia trước khi có lượt bốc nào.`
        );
        saveStoreToDisk(store);
        res.json({
          ok: true,
          count: freshPairings.length,
          previousDrawnCount: 0,
        });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Không thể xáo trộn lại danh sách.',
        });
      }
    });
  });

  // Cancel all & Reset to SETUP (Requires double confirmation in UI)
  app.post('/api/admin/reset-all', requireAdminAuth, async (_req: Request, res: Response) => {
    await withStoreLock(() => {
      const previousCount = store.participants.length;
      const preservedNames =
        store.participants.length > 0
          ? [...store.participants]
              .sort((a, b) => a.orderIndex - b.orderIndex)
              .map((p) => `${p.name} - ${p.employeeId}`)
          : store.draftNames;

      store.draftNames = preservedNames;
      store.participants = [];
      store.config.locked = false;
      store.config.forcedClosed = false;
      store.config.forcedClosedAt = null;
      store.config.forcedRevealed = false;
      store.config.forcedRevealedAt = null;

      appendAuditLog(
        'RESET_ALL',
        'ADMIN',
        `Huỷ toàn bộ kết quả cũ (${previousCount} người tham gia và vòng ghép cặp đã bị vô hiệu hoá) và quay về trạng thái THIẾT LẬP.`
      );
      saveStoreToDisk(store);
      res.json({ ok: true, draftNames: store.draftNames });
    });
  });

  // Re-authenticated endpoint: View or Export FULL pairings (giver -> receiver -> giftNumber)
  app.post('/api/admin/full-pairings', requireAdminAuth, async (req: Request, res: Response) => {
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    const purpose = req.body?.purpose === 'EXPORT_CSV' ? 'EXPORT_FULL_CSV' : 'VIEW_FULL_PAIRINGS';

    if (!verifyAdminPassword(password)) {
      res.status(401).json({
        error: 'Mật khẩu xác thực lại không đúng. Không thể mở bảng ghép cặp đầy đủ.',
      });
      return;
    }

    await withStoreLock(() => {
      const total = store.participants.length;
      const byId = new Map(store.participants.map((p) => [p.id, p]));
      const sorted = [...store.participants].sort((a, b) => a.orderIndex - b.orderIndex);

      const rows: AdminFullPairingRow[] = sorted.map((giver) => {
        const receiver = byId.get(giver.receiverId);
        return {
          orderIndex: giver.orderIndex,
          giverId: giver.id,
          giverName: giver.name,
          receiverId: giver.receiverId,
          receiverName: receiver ? receiver.name : 'Không xác định',
          giftNumber: giver.giftNumber,
          giftNumberFormatted: formatGiftNumber(giver.giftNumber, total),
          drawn: giver.drawn,
          drawnAt: giver.drawnAt,
        };
      });

      appendAuditLog(
        purpose,
        'ADMIN',
        purpose === 'EXPORT_FULL_CSV'
          ? 'Admin đã nhập lại mật khẩu và xuất file CSV bảng ghép cặp đầy đủ (Người tặng -> Người nhận -> Số quà).'
          : 'Admin đã nhập lại mật khẩu và mở xem bảng ghép cặp đầy đủ trên màn hình quản trị.'
      );
      saveStoreToDisk(store);

      res.json({ rows });
    });
  });

  // Log non-sensitive CSV exports (Reveal table or Code distribution table)
  app.post('/api/admin/log-export', requireAdminAuth, async (req: Request, res: Response) => {
    await withStoreLock(() => {
      const type = req.body?.type === 'REVEAL' ? 'EXPORT_REVEAL_CSV' : 'EXPORT_CODES_CSV';
      appendAuditLog(
        type,
        'ADMIN',
        type === 'EXPORT_REVEAL_CSV'
          ? 'Admin đã xuất CSV bảng công bố (Người nhận, Số quà).'
          : 'Admin đã xuất CSV bảng phân phát mã cá nhân.'
      );
      saveStoreToDisk(store);
      res.json({ ok: true });
    });
  });

  // Run 10,000-iteration unit test suite on demand
  app.post('/api/admin/run-tests', requireAdminAuth, (req: Request, res: Response) => {
    const requestedIterations = Number(req.body?.iterations) || 10000;
    const iterations = Math.min(Math.max(requestedIterations, 100), 10000);
    const summary = runPairingUnitTests(iterations);
    res.json(summary);
  });

  // ============================================================================
  // 6. VITE DEV MIDDLEWARE OR PRODUCTION STATIC ASSETS
  // ============================================================================
  const distPath = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' || (!process.env.VITE_DEV && fs.existsSync(path.join(distPath, 'index.html')) && process.argv[1]?.endsWith('server.ts') && process.env.npm_lifecycle_event === 'start');

  if (isProd && fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Secret Santa Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
