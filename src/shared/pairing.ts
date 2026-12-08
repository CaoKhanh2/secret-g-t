import type { ParticipantRecord, PairingTestSummary } from './types.ts';

/**
 * Unambiguous 6-character code alphabet.
 * Excludes 0, O, 1, I, L to prevent human reading/typing confusion.
 */
export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const CODE_LENGTH = 6;

// Buffered pool of cryptographically secure random uint32 values from crypto.getRandomValues
const RANDOM_POOL_SIZE = 2048;
const randomPool = new Uint32Array(RANDOM_POOL_SIZE);
let randomPoolIndex = RANDOM_POOL_SIZE;

function nextCryptoUint32(): number {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('crypto.getRandomValues is required but unavailable');
  }
  if (randomPoolIndex >= RANDOM_POOL_SIZE) {
    cryptoObj.getRandomValues(randomPool);
    randomPoolIndex = 0;
  }
  return randomPool[randomPoolIndex++];
}

/**
 * Cryptographically secure uniform random integer in [0, maxExclusive - 1].
 * Uses rejection sampling on crypto.getRandomValues to avoid modulo bias.
 */
export function cryptoRandomInt(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
    throw new Error('maxExclusive must be a positive integer');
  }
  if (maxExclusive === 1) return 0;

  const maxUint32 = 0x100000000;
  const limit = maxUint32 - (maxUint32 % maxExclusive);

  while (true) {
    const val = nextCryptoUint32();
    if (val < limit) {
      return val % maxExclusive;
    }
  }
}

/**
 * Fisher-Yates shuffle using crypto.getRandomValues.
 * Returns a new shuffled array without mutating the input.
 */
export function cryptoShuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Generates a unique 6-character unambiguous code using crypto.getRandomValues.
 */
export function generateUniqueCode(existingCodes: Set<string>): string {
  // CODE_ALPHABET has 31 chars; rejection sampling via cryptoRandomInt(31) is unbiased
  for (let attempt = 0; attempt < 500; attempt++) {
    let code = '';
    for (let i = 0; i < CODE_LENGTH; i++) {
      code += CODE_ALPHABET[cryptoRandomInt(CODE_ALPHABET.length)];
    }
    if (!existingCodes.has(code)) {
      existingCodes.add(code);
      return code;
    }
  }
  throw new Error('Không thể tạo mã duy nhất sau nhiều lần thử');
}

/**
 * Generates a random UUID using crypto.getRandomValues.
 */
export function generateId(): string {
  const r0 = nextCryptoUint32().toString(16).padStart(8, '0');
  const r1 = nextCryptoUint32().toString(16).padStart(8, '0');
  const r2 = ((nextCryptoUint32() & 0x0fffffff) | 0x40000000).toString(16).padStart(8, '0');
  const r3 = ((nextCryptoUint32() & 0x3fffffff) | 0x80000000).toString(16).padStart(8, '0');
  return `${r0}-${r1.slice(0, 4)}-${r2.slice(0, 4)}-${r3.slice(0, 4)}-${r1.slice(4)}${r2.slice(4)}${r3.slice(4)}`;
}

/**
 * Formats gift number as 2 digits (01..99) for N < 100 or 3 digits (001..N) for N >= 100.
 */
export function formatGiftNumber(giftNumber: number, totalCount: number): string {
  const width = totalCount >= 100 ? 3 : 2;
  return String(giftNumber).padStart(width, '0');
}

export interface ParsedParticipantInput {
  name: string;
  employeeId: string;
}

function looksLikeEmployeeId(token: string): boolean {
  const trimmed = token.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  // Contains at least one digit with no internal spaces (e.g. VH006108, NV001, EMP-01, 10293)
  if (/\d/.test(trimmed)) return true;
  // Pure ASCII compact code without Vietnamese diacritics (e.g. ABCXYZ)
  return /^[A-Za-z0-9._-]+$/.test(trimmed);
}

function cleanDisplayName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

function cleanEmployeeId(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

/**
 * Parses lines in any common spreadsheet/text format:
 * - "Nguyễn Minh Anh - NV001"
 * - "VH006108 - Ngô Văn Tùng" (Employee ID first!)
 * - "VH006108\tNgô Văn Tùng" (Excel/Google Sheets tab-separated)
 * - "1\tVH006108\tNgô Văn Tùng" (with leading STT column)
 * - "VH006108 Ngô Văn Tùng" (code + space + full name)
 * - Or just "Nguyễn Minh Anh" (auto-generates NV001, NV002...)
 * Also disambiguates duplicate names and ensures unique employeeIds.
 */
export function parseParticipantLines(rawLines: string[]): {
  entries: ParsedParticipantInput[];
  duplicatesRenamed: number;
  duplicateEmployeeIds: string[];
} {
  const cleanedLines = rawLines
    .map((line) => line.replace(/^\uFEFF/, '').trim())
    .filter((line) => line.length > 0);

  const rawEntries: ParsedParticipantInput[] = cleanedLines.map((line, idx) => {
    // Split on tab, comma, semicolon, pipe, or spaced hyphen (" - ") so hyphenated IDs like EMP-01 stay intact
    let parts = line
      .split(/\s*(?:\t|[,;|])\s*|\s+-\s+/)
      .map((s) => s.trim().replace(/^["']|["']$/g, ''))
      .filter(Boolean);

    // Fallback for unspaced hyphen like "Ngô Văn Tùng-NV001" or "VH006108-Ngô Văn Tùng"
    if (parts.length === 1 && line.includes('-')) {
      const hyphenParts = line.split('-').map((s) => s.trim()).filter(Boolean);
      if (hyphenParts.length === 2 && (looksLikeEmployeeId(hyphenParts[0]) !== looksLikeEmployeeId(hyphenParts[1]))) {
        parts = hyphenParts;
      }
    }

    // Fallback for space-separated code + name copied from PDF/Word (e.g. "VH006108 Ngô Văn Tùng")
    if (parts.length === 1) {
      const leadingCodeMatch = line.match(/^([A-Za-z]{1,6}\d{2,}[A-Za-z0-9]*|\d{3,}[A-Za-z0-9]*)\s+(.+)$/);
      if (leadingCodeMatch && !looksLikeEmployeeId(leadingCodeMatch[2])) {
        parts = [leadingCodeMatch[1], leadingCodeMatch[2]];
      } else {
        const trailingCodeMatch = line.match(/^(.+?)\s+([A-Za-z]{1,6}\d{2,}[A-Za-z0-9]*|[A-Za-z]+-\d+|\d{4,})$/);
        if (trailingCodeMatch && !looksLikeEmployeeId(trailingCodeMatch[1])) {
          parts = [trailingCodeMatch[1], trailingCodeMatch[2]];
        }
      }
    }

    // Drop leading STT index column if 3+ columns (e.g. "1 | VH006108 | Ngô Văn Tùng")
    if (parts.length >= 3 && /^\d{1,4}$/.test(parts[0])) {
      parts = parts.slice(1);
    }

    if (parts.length >= 2) {
      const first = parts[0];
      const restJoined = parts.slice(1).join(' ');
      const last = parts[parts.length - 1];
      const prefixJoined = parts.slice(0, parts.length - 1).join(' ');

      const firstIsId = looksLikeEmployeeId(first);
      const lastIsId = looksLikeEmployeeId(last);

      // Case 1: "VH006108 - Ngô Văn Tùng" (ID first, Name second)
      if (firstIsId && !lastIsId) {
        return {
          name: cleanDisplayName(restJoined),
          employeeId: cleanEmployeeId(first),
        };
      }

      // Case 2: "Ngô Văn Tùng - VH006108" (Name first, ID second)
      if (!firstIsId && lastIsId) {
        return {
          name: cleanDisplayName(prefixJoined),
          employeeId: cleanEmployeeId(last),
        };
      }

      // Ambiguous fallback: preserve spaces on whichever side has spaces
      if (!/\s/.test(first) && /\s/.test(restJoined)) {
        return {
          name: cleanDisplayName(restJoined),
          employeeId: cleanEmployeeId(first),
        };
      }

      return {
        name: cleanDisplayName(prefixJoined),
        employeeId: cleanEmployeeId(last),
      };
    }

    const autoEmpId = `NV${String(idx + 1).padStart(3, '0')}`;
    return {
      name: cleanDisplayName(line),
      employeeId: autoEmpId,
    };
  });

  // Disambiguate duplicate names (case-insensitive & NFC-normalized)
  const nameCounts = new Map<string, number>();
  for (const item of rawEntries) {
    const key = normalizeNameForMatch(item.name);
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }

  const seenNames = new Map<string, number>();
  let duplicatesRenamed = 0;

  const entriesWithUniqueNames = rawEntries.map((item) => {
    const key = normalizeNameForMatch(item.name);
    const total = nameCounts.get(key) ?? 1;
    if (total === 1) return item;

    const index = (seenNames.get(key) ?? 0) + 1;
    seenNames.set(key, index);
    duplicatesRenamed++;
    return {
      ...item,
      name: `${item.name} (${item.employeeId || `#${index}`})`,
    };
  });

  // Check duplicate employeeIds (case-insensitive)
  const empCounts = new Map<string, number>();
  const duplicateEmployeeIds: string[] = [];
  for (const item of entriesWithUniqueNames) {
    const empKey = item.employeeId.normalize('NFC').toUpperCase();
    const c = (empCounts.get(empKey) ?? 0) + 1;
    empCounts.set(empKey, c);
    if (c === 2) {
      duplicateEmployeeIds.push(empKey);
    }
  }

  return {
    entries: entriesWithUniqueNames,
    duplicatesRenamed,
    duplicateEmployeeIds,
  };
}

/**
 * Legacy helper kept for backward compatibility.
 */
export function normalizeParticipantNames(rawNames: string[]): {
  names: string[];
  duplicatesRenamed: number;
} {
  const parsed = parseParticipantLines(rawNames);
  return {
    names: parsed.entries.map((e) => e.name),
    duplicatesRenamed: parsed.duplicatesRenamed,
  };
}

/**
 * Compares Vietnamese names cleanly (NFC-normalized, ignoring extra spaces and upper/lower case).
 */
export function normalizeNameForMatch(name: string): string {
  return name
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('vi-VN');
}

/**
 * Strips Vietnamese diacritics for flexible Admin search (case-insensitive).
 */
export function stripVietnameseDiacritics(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

/**
 * Generates Secret Santa pairings:
 * a) Single Hamiltonian cycle via Fisher-Yates (no self-gift, 1 give / 1 receive, no 2-person mutual loop for N >= 3)
 * b) Independent random permutation of gift numbers 1..N
 * c) Preserves each participant's Employee ID (Mã nhân viên) + unique 6-char backup code
 */
export function generateSecretSantaPairings(rawLines: string[]): ParticipantRecord[] {
  const { entries, duplicateEmployeeIds } = parseParticipantLines(rawLines);
  const n = entries.length;

  if (n < 3) {
    throw new Error('Cần tối thiểu 3 người tham gia để bốc thăm bí mật.');
  }

  if (duplicateEmployeeIds.length > 0) {
    throw new Error(
      `Mã nhân viên bị trùng lặp (${duplicateEmployeeIds.join(', ')}). Mỗi người phải có 1 Mã nhân viên duy nhất.`
    );
  }

  // Assign stable IDs & preserve original Admin orderIndex
  const baseList = entries.map((entry, orderIndex) => ({
    id: generateId(),
    orderIndex,
    name: entry.name,
    employeeId: entry.employeeId,
  }));

  // a) Single cycle via Fisher-Yates shuffle using crypto.getRandomValues
  const cycleOrder = cryptoShuffle(baseList);
  const receiverByGiverId = new Map<string, string>();
  for (let i = 0; i < n; i++) {
    const giver = cycleOrder[i];
    const receiver = cycleOrder[(i + 1) % n];
    receiverByGiverId.set(giver.id, receiver.id);
  }

  // b) Independent permutation of gift numbers 1..N
  const giftNumbersBase = Array.from({ length: n }, (_, idx) => idx + 1);
  const shuffledGiftNumbers = cryptoShuffle(giftNumbersBase);

  // c) Unique 6-char personal backup codes
  const usedCodes = new Set<string>();

  // Return in original Admin orderIndex (0..N-1)
  return baseList.map((person, idx) => ({
    id: person.id,
    orderIndex: person.orderIndex,
    name: person.name,
    employeeId: person.employeeId,
    code: generateUniqueCode(usedCodes),
    receiverId: receiverByGiverId.get(person.id)!,
    giftNumber: shuffledGiftNumbers[idx],
    drawn: false,
    drawnAt: null,
    userAgent: null,
  }));
}

/**
 * Validates all mathematical invariants of a generated pairing set.
 */
export function validatePairings(records: ParticipantRecord[]): {
  valid: boolean;
  reason?: string;
} {
  const n = records.length;
  if (n < 3) return { valid: false, reason: 'N < 3' };

  const idSet = new Set(records.map((r) => r.id));
  if (idSet.size !== n) return { valid: false, reason: 'Duplicate participant IDs' };

  const receiverCounts = new Map<string, number>();
  const giverToReceiver = new Map<string, string>();
  const giftNumberSet = new Set<number>();
  const codeSet = new Set<string>();
  const forbiddenRegex = /[0O1IL]/;

  for (const r of records) {
    // 1. No self-gifting
    if (r.id === r.receiverId) {
      return { valid: false, reason: `Self-gifting detected for ${r.name}` };
    }
    if (!idSet.has(r.receiverId)) {
      return { valid: false, reason: `Unknown receiverId ${r.receiverId}` };
    }

    giverToReceiver.set(r.id, r.receiverId);
    receiverCounts.set(r.receiverId, (receiverCounts.get(r.receiverId) ?? 0) + 1);

    // Gift number bounds & uniqueness
    if (!Number.isInteger(r.giftNumber) || r.giftNumber < 1 || r.giftNumber > n) {
      return { valid: false, reason: `Invalid giftNumber ${r.giftNumber}` };
    }
    giftNumberSet.add(r.giftNumber);

    // Code validity
    if (r.code.length !== CODE_LENGTH || forbiddenRegex.test(r.code)) {
      return { valid: false, reason: `Invalid code format ${r.code}` };
    }
    codeSet.add(r.code);
  }

  // 2. Everyone gives 1 and receives 1
  if (giverToReceiver.size !== n || receiverCounts.size !== n) {
    return { valid: false, reason: 'Not a bijection (give/receive mismatch)' };
  }
  for (const count of receiverCounts.values()) {
    if (count !== 1) {
      return { valid: false, reason: `Participant received ${count} gifts` };
    }
  }

  // 3. Single Hamiltonian cycle (guarantees no 2-person mutual loop when N >= 3)
  let current = records[0].id;
  const visited = new Set<string>();
  for (let step = 0; step < n; step++) {
    if (visited.has(current)) {
      return { valid: false, reason: `Sub-cycle detected of length ${step} < ${n}` };
    }
    visited.add(current);
    current = giverToReceiver.get(current)!;
  }
  if (current !== records[0].id || visited.size !== n) {
    return { valid: false, reason: 'Cycle did not return to start after N steps' };
  }

  // 4. Gift numbers form complete permutation of 1..N
  if (giftNumberSet.size !== n) {
    return { valid: false, reason: 'Gift numbers are not a complete permutation of 1..N' };
  }

  // 5. Unique codes
  if (codeSet.size !== n) {
    return { valid: false, reason: 'Duplicate personal codes generated' };
  }

  return { valid: true };
}

/**
 * Runs 10,000 automated test iterations across N in [3, 200].
 */
export function runPairingUnitTests(iterations = 10000): PairingTestSummary {
  const start = Date.now();
  const minN = 3;
  const maxN = 200;
  let failures = 0;
  let sampleError: string | undefined;

  const fixedEdgeCases = [3, 4, 5, 8, 30, 100, 200];

  for (let iter = 0; iter < iterations; iter++) {
    const n =
      iter < fixedEdgeCases.length
        ? fixedEdgeCases[iter]
        : minN + cryptoRandomInt(maxN - minN + 1);

    const names = Array.from({ length: n }, (_, i) => `Người ${i + 1}`);
    const records = generateSecretSantaPairings(names);
    const check = validatePairings(records);
    if (!check.valid) {
      failures++;
      if (!sampleError) {
        sampleError = `Iter #${iter + 1} (N=${n}): ${check.reason}`;
      }
    }
  }

  const durationMs = Date.now() - start;
  const passed = failures === 0;

  return {
    iterations,
    minN,
    maxN,
    passed,
    failures,
    durationMs,
    checks: {
      noSelfGifting: passed,
      exactOneGiveOneReceive: passed,
      singleHamiltonianCycleNoTwoLoops: passed,
      giftNumberPermutationValid: passed,
      uniqueUnambiguousCodes: passed,
    },
    sampleError,
  };
}
