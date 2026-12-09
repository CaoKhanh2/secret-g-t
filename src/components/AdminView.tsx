import React, { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FlaskConical,
  KeyRound,
  Lock,
  LogOut,
  Play,
  QrCode,
  Search,
  Settings2,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Trash2,
  Tv,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  normalizeNameForMatch,
  parseParticipantLines,
  stripVietnameseDiacritics,
} from '../shared/pairing.ts';
import type {
  AdminFullPairingRow,
  AdminOverviewResponse,
  AdminParticipantOverview,
  PairingTestSummary,
  RevealResponse,
} from '../shared/types.ts';
import {
  formatVNDateTime,
  getCountdownBreakdown,
  isoToVNDatetimeLocal,
  STATUS_LABELS,
  vnDatetimeLocalToISO,
} from '../utils/time.ts';
import { downloadUtf8Csv } from '../utils/soundAndCsv.ts';
import { ChristmasFairyLights } from './NoelDecorations.tsx';

interface AdminViewProps {
  adminToken: string | null;
  onSetAdminToken: (token: string | null) => void;
  serverNowMs: number;
  onSyncServerTime: (serverTime: number) => void;
  onNavigate: (path: string) => void;
}

export const AdminView: React.FC<AdminViewProps> = ({
  adminToken,
  onSetAdminToken,
  serverNowMs,
  onSyncServerTime,
  onNavigate,
}) => {
  // Auth state
  const [authChecked, setAuthChecked] = useState(false);
  const [passwordConfigured, setPasswordConfigured] = useState(true);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Dashboard state
  const [overview, setOverview] = useState<(AdminOverviewResponse & { draftNames?: string[] }) | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Form states for SETUP / Schedule
  const [namesText, setNamesText] = useState('');
  const [titleInput, setTitleInput] = useState('Tiệc Tất Niên & Trao Quà Bí Mật 2026');
  const [openAtLocal, setOpenAtLocal] = useState('');
  const [deadlineAtLocal, setDeadlineAtLocal] = useState('');
  const [revealAtLocal, setRevealAtLocal] = useState('');
  const [budgetInput, setBudgetInput] = useState('');
  const [handoverInput, setHandoverInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [formInitialized, setFormInitialized] = useState(false);

  // Navigation tab & Participant filter / search / copy feedback
  const [adminTab, setAdminTab] = useState<'OVERVIEW' | 'SETUP' | 'SECURITY' | 'DEMO_TEST'>('OVERVIEW');
  const [participantFilter, setParticipantFilter] = useState<'ALL' | 'DRAWN' | 'PENDING'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showDashboardPairings, setShowDashboardPairings] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Modals: QR Code, Double-Confirm Reset, Force-Close Warning, Re-Auth for Full Pairings
  const [qrModalData, setQrModalData] = useState<{
    name: string;
    code: string;
    link: string;
    dataUrl: string;
  } | null>(null);

  const [resetStep, setResetStep] = useState<0 | 1 | 2>(0);
  const [showForceCloseModal, setShowForceCloseModal] = useState(false);
  const [showReshuffleModal, setShowReshuffleModal] = useState(false);
  const [reshuffling, setReshuffling] = useState(false);

  // Re-authentication state for viewing / exporting full pairings
  const [reAuthModal, setReAuthModal] = useState<'VIEW' | 'EXPORT_CSV' | null>(null);
  const [reAuthPassword, setReAuthPassword] = useState('');
  const [reAuthError, setReAuthError] = useState<string | null>(null);
  const [fullPairings, setFullPairings] = useState<AdminFullPairingRow[] | null>(null);

  // 10,000-Iteration Unit Test Runner state
  const [testRunning, setTestRunning] = useState(false);
  const [testResult, setTestResult] = useState<PairingTestSummary | null>(null);

  // Check if admin password is already configured on server
  useEffect(() => {
    fetch('/api/admin/auth-status')
      .then((r) => r.json())
      .then((data) => {
        setPasswordConfigured(Boolean(data.passwordConfigured));
        setAuthChecked(true);
      })
      .catch(() => {
        setAuthChecked(true);
      });
  }, []);

  const fetchOverview = useCallback(async () => {
    if (!adminToken) return;
    setLoadingOverview(true);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        onSetAdminToken(null);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as AdminOverviewResponse & { draftNames?: string[] };
      setOverview(data);
      onSyncServerTime(data.serverTime);

      if (!formInitialized) {
        setTitleInput(data.config.title || 'Bốc Thăm Tặng Quà Bí Mật');
        setOpenAtLocal(isoToVNDatetimeLocal(data.config.openAt));
        setDeadlineAtLocal(isoToVNDatetimeLocal(data.config.deadlineAt));
        setRevealAtLocal(isoToVNDatetimeLocal(data.config.revealAt));
        setBudgetInput(data.config.budget || '');
        setHandoverInput(data.config.handoverInfo || '');
        setNotesInput(data.config.notes || '');
        if (data.participants.length > 0) {
          setNamesText(data.participants.map((p) => `${p.name} - ${p.employeeId}`).join('\n'));
        } else if (data.draftNames && data.draftNames.length > 0) {
          setNamesText(data.draftNames.join('\n'));
        }
        setFormInitialized(true);
      }
    } finally {
      setLoadingOverview(false);
    }
  }, [adminToken, formInitialized, onSetAdminToken, onSyncServerTime]);

  useEffect(() => {
    if (adminToken) {
      fetchOverview();
      const interval = setInterval(fetchOverview, 4000);
      return () => clearInterval(interval);
    }
  }, [adminToken, fetchOverview]);

  const syncFormFromConfig = (data: AdminOverviewResponse & { draftNames?: string[] }) => {
    setTitleInput(data.config.title || 'Bốc Thăm Tặng Quà Bí Mật');
    setOpenAtLocal(isoToVNDatetimeLocal(data.config.openAt));
    setDeadlineAtLocal(isoToVNDatetimeLocal(data.config.deadlineAt));
    setRevealAtLocal(isoToVNDatetimeLocal(data.config.revealAt));
    setBudgetInput(data.config.budget || '');
    setHandoverInput(data.config.handoverInfo || '');
    setNotesInput(data.config.notes || '');
    if (data.participants.length > 0) {
      setNamesText(data.participants.map((p) => `${p.name} - ${p.employeeId}`).join('\n'));
    } else if (data.draftNames && data.draftNames.length > 0) {
      setNamesText(data.draftNames.join('\n'));
    }
  };

  // --- Auth Handlers ---
  const handleClaimOrLogin = async (e: React.FormEvent, customPass?: string) => {
    e.preventDefault();
    const user = loginUsername.trim();
    const pwd = (customPass ?? loginPassword).trim();
    setAuthError(null);
    if (!user) {
      setAuthError('Vui lòng nhập tên đăng nhập.');
      return;
    }
    if (!pwd) {
      setAuthError('Vui lòng nhập mật khẩu.');
      return;
    }

    setAuthLoading(true);
    try {
      const endpoint = passwordConfigured ? '/api/admin/login' : '/api/admin/claim-password';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: user, password: pwd }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Xác thực không thành công.');
        return;
      }
      setPasswordConfigured(true);
      onSetAdminToken(data.token);
      setLoginPassword('');
    } catch {
      setAuthError('Lỗi kết nối tới máy chủ.');
    } finally {
      setAuthLoading(false);
    }
  };

  // --- CSV File Import for Participant List (Auto-detects Name vs Employee ID order) ---
  const handleImportCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = String(evt.target?.result || '');
      const rawLines = text
        .split(/\r?\n/)
        .map((line) => line.replace(/^\uFEFF/, '').trim())
        .filter((line) => {
          if (!line) return false;
          const lower = line.toLowerCase();
          return (
            !lower.startsWith('tên,') &&
            !lower.startsWith('họ tên') &&
            !lower.startsWith('họ và tên') &&
            !lower.startsWith('name,') &&
            !lower.startsWith('stt,') &&
            !lower.startsWith('mã nv') &&
            !lower.startsWith('ma nv') &&
            !lower.startsWith('mã nhân viên') &&
            !lower.startsWith('employee')
          );
        });

      const parsed = parseParticipantLines(rawLines);
      if (parsed.entries.length > 0) {
        setNamesText(parsed.entries.map((entry) => `${entry.name} - ${entry.employeeId}`).join('\n'));
        setActionMessage({
          type: 'success',
          text: `Đã đọc ${parsed.entries.length} nhân viên (tự nhận diện Họ tên & Mã nhân viên) từ file CSV.`,
        });
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  // --- Lock List & Create Pairings ---
  const handleLockAndCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setActionMessage(null);

    const rawLines = namesText.split(/\r?\n/);
    const { entries, duplicatesRenamed, duplicateEmployeeIds } = parseParticipantLines(rawLines);

    if (entries.length < 3) {
      setActionMessage({
        type: 'error',
        text: 'Danh sách phải có tối thiểu 3 người tham gia.',
      });
      return;
    }

    if (duplicateEmployeeIds.length > 0) {
      setActionMessage({
        type: 'error',
        text: `Mã nhân viên bị trùng lặp (${duplicateEmployeeIds.join(', ')}). Mỗi người phải có 1 Mã nhân viên riêng.`,
      });
      return;
    }

    const openIso = vnDatetimeLocalToISO(openAtLocal);
    const deadlineIso = vnDatetimeLocalToISO(deadlineAtLocal);
    const revealIso = vnDatetimeLocalToISO(revealAtLocal);
    const openMs = openIso ? Date.parse(openIso) : NaN;
    const deadlineMs = deadlineIso ? Date.parse(deadlineIso) : NaN;
    const revealMs = revealIso ? Date.parse(revealIso) : NaN;

    if (Number.isNaN(openMs) || Number.isNaN(deadlineMs) || Number.isNaN(revealMs)) {
      setActionMessage({ type: 'error', text: 'Vui lòng nhập đầy đủ thời gian hợp lệ.' });
      return;
    }
    if (revealMs <= serverNowMs) {
      setActionMessage({
        type: 'error',
        text: 'Thời điểm công bố kết quả phải ở tương lai (sau thời điểm hiện tại), nếu không hệ thống sẽ công bố ngay và khoá lượt bốc.',
      });
      return;
    }
    if (revealMs <= openMs || revealMs < deadlineMs) {
      setActionMessage({
        type: 'error',
        text: 'Thời điểm công bố kết quả phải sau thời điểm mở và không sớm hơn hạn chót bốc thăm.',
      });
      return;
    }

    const res = await fetch('/api/admin/lock-and-create', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        names: rawLines,
        title: titleInput,
        openAt: openIso,
        deadlineAt: deadlineIso,
        revealAt: revealIso,
        budget: budgetInput,
        handoverInfo: handoverInput,
        notes: notesInput,
        demoMode: false,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      setActionMessage({ type: 'error', text: data.error || 'Không thể tạo kết quả.' });
      return;
    }

    setFullPairings(null);
    setActionMessage({
      type: 'success',
      text: `Đã khoá danh sách & tạo vòng ghép cặp + số quà cho ${data.count} nhân viên${
        duplicatesRenamed > 0 ? ` (đã tự động phân biệt ${duplicatesRenamed} tên trùng)` : ''
      }. Bây giờ bạn chỉ cần gửi 1 Link Chung (/draw) lên nhóm!`,
    });
    await fetchOverview();
  };

  // --- Update / Extend Schedule ---
  const handleUpdateSchedule = async () => {
    if (!adminToken) return;
    setActionMessage(null);

    const openIso = vnDatetimeLocalToISO(openAtLocal);
    const deadlineIso = vnDatetimeLocalToISO(deadlineAtLocal);
    const revealIso = vnDatetimeLocalToISO(revealAtLocal);
    const openMs = openIso ? Date.parse(openIso) : NaN;
    const deadlineMs = deadlineIso ? Date.parse(deadlineIso) : NaN;
    const revealMs = revealIso ? Date.parse(revealIso) : NaN;

    if (Number.isNaN(openMs) || Number.isNaN(deadlineMs) || Number.isNaN(revealMs)) {
      setActionMessage({ type: 'error', text: 'Thời gian lịch trình không hợp lệ.' });
      return;
    }
    if (revealMs <= openMs || revealMs < deadlineMs) {
      setActionMessage({
        type: 'error',
        text: 'Thời điểm công bố kết quả phải sau thời điểm mở và không sớm hơn hạn chót bốc thăm.',
      });
      return;
    }

    const res = await fetch('/api/admin/update-schedule', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        title: titleInput,
        openAt: openIso,
        deadlineAt: deadlineIso,
        revealAt: revealIso,
        budget: budgetInput,
        handoverInfo: handoverInput,
        notes: notesInput,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setActionMessage({
        type: 'success',
        text: 'Đã lưu cập nhật thời gian & thông tin sự kiện.',
      });
      await fetchOverview();
    } else {
      setActionMessage({
        type: 'error',
        text: data.error || 'Không thể lưu cập nhật lịch trình.',
      });
    }
  };

  const handleQuickExtendDeadline = async (minutesToAdd: number) => {
    if (!adminToken || !overview) return;
    const baseMs = overview.config.deadlineAt
      ? Math.max(Date.parse(overview.config.deadlineAt), serverNowMs)
      : serverNowMs;
    const newDeadlineMs = baseMs + minutesToAdd * 60 * 1000;
    const newDeadlineIso = new Date(newDeadlineMs).toISOString();

    const currentRevealMs = overview.config.revealAt ? Date.parse(overview.config.revealAt) : null;
    const bumpedRevealIso =
      currentRevealMs === null || Number.isNaN(currentRevealMs) || currentRevealMs < newDeadlineMs
        ? new Date(newDeadlineMs + 15 * 60 * 1000).toISOString()
        : undefined;

    const res = await fetch('/api/admin/update-schedule', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        deadlineAt: newDeadlineIso,
        ...(bumpedRevealIso ? { revealAt: bumpedRevealIso } : {}),
      }),
    });

    if (res.ok) {
      setDeadlineAtLocal(isoToVNDatetimeLocal(newDeadlineIso));
      if (bumpedRevealIso) {
        setRevealAtLocal(isoToVNDatetimeLocal(bumpedRevealIso));
      }
      setActionMessage({
        type: 'success',
        text: `Đã gia hạn thêm ${minutesToAdd} phút cho hạn chót bốc thăm.`,
      });
      await fetchOverview();
    }
  };

  // --- Demo Presets (8 sample people) ---
  const handleInitDemo = async (preset: 'drawing_now' | 'waiting_30s' | 'expired_pending') => {
    if (!adminToken) return;
    const res = await fetch('/api/admin/init-demo', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ preset }),
    });
    if (res.ok) {
      setFullPairings(null);
      setFormInitialized(false);
      setActionMessage({
        type: 'success',
        text: 'Đã nạp 8 nhân viên mẫu (NV001..NV008) và kích hoạt kịch bản Demo thành công!',
      });
      await fetchOverview();
    }
  };

  // --- Regenerate Code for Participant ---
  const handleRegenerateCode = async (p: AdminParticipantOverview) => {
    if (!adminToken) return;
    const res = await fetch('/api/admin/regenerate-code', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ participantId: p.id }),
    });
    const data = await res.json();
    if (res.ok) {
      setActionMessage({
        type: 'success',
        text: `Đã cấp mã dự phòng mới (${data.newCode}) cho ${p.name} (${p.employeeId}). Kết quả ghép cặp vẫn giữ nguyên.`,
      });
      await fetchOverview();
    }
  };

  // --- Force Close / Close Early ---
  const handleForceClose = async () => {
    if (!adminToken) return;
    const res = await fetch('/api/admin/force-close', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      setShowForceCloseModal(false);
      setActionMessage({
        type: 'success',
        text: 'Đã chuyển trạng thái sự kiện sang ĐÃ ĐÓNG.',
      });
      await fetchOverview();
    }
  };

  // --- Reveal Immediately ---
  const handleRevealNow = async () => {
    if (!adminToken) return;
    const res = await fetch('/api/admin/reveal-now', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      setActionMessage({
        type: 'success',
        text: 'Đã bật chế độ CÔNG BỐ! Màn hình /reveal hiện đã có thể trình chiếu kết quả.',
      });
      await fetchOverview();
    }
  };

  // --- Reshuffle Pairings (Only allowed before anyone draws) ---
  const handleReshufflePairings = async () => {
    if (!adminToken || reshuffling || (overview && overview.drawnCount > 0)) return;
    setReshuffling(true);
    try {
      const res = await fetch('/api/admin/reshuffle', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMessage({
          type: 'error',
          text: data.error || 'Không thể xáo trộn lại kết quả.',
        });
        setShowReshuffleModal(false);
        await fetchOverview();
        return;
      }
      setShowReshuffleModal(false);
      setFullPairings(null);
      setActionMessage({
        type: 'success',
        text: `Đã xáo trộn ngẫu nhiên lại vòng ghép cặp & số quà mới cho ${data.count} người tham gia.`,
      });
      await fetchOverview();
    } catch {
      setActionMessage({
        type: 'error',
        text: 'Lỗi kết nối khi xáo trộn lại danh sách.',
      });
    } finally {
      setReshuffling(false);
    }
  };

  // --- Double-Confirmed Reset All ---
  const handleConfirmResetAll = async () => {
    if (!adminToken) return;
    const res = await fetch('/api/admin/reset-all', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const data = await res.json();
    if (res.ok) {
      setResetStep(0);
      setFullPairings(null);
      if (Array.isArray(data.draftNames)) {
        setNamesText(data.draftNames.join('\n'));
      }
      setActionMessage({
        type: 'success',
        text: 'Đã huỷ toàn bộ kết quả cũ. Bạn có thể chỉnh sửa danh sách Họ tên - Mã nhân viên và tạo lại từ đầu.',
      });
      await fetchOverview();
    }
  };

  // --- QR Code Generator (Supports Shared Group QR or Individual QR) ---
  const handleOpenSharedGroupQr = async () => {
    const sharedLink = `${window.location.origin}/draw`;
    try {
      const dataUrl = await QRCode.toDataURL(sharedLink, {
        width: 280,
        margin: 2,
        color: {
          dark: '#1C1917',
          light: '#FFFBF5',
        },
      });
      setQrModalData({
        name: 'Cả Nhóm (Link Bốc Thăm Chung)',
        code: 'Họ tên + Mã NV',
        link: sharedLink,
        dataUrl,
      });
    } catch {
      // Fallback
    }
  };

  const handleOpenQrModal = async (p: AdminParticipantOverview) => {
    const link = `${window.location.origin}/draw?code=${p.code}`;
    try {
      const dataUrl = await QRCode.toDataURL(link, {
        width: 280,
        margin: 2,
        color: {
          dark: '#1C1917',
          light: '#FFFBF5',
        },
      });
      setQrModalData({
        name: `${p.name} (${p.employeeId})`,
        code: p.employeeId,
        link,
        dataUrl,
      });
    } catch {
      // Fallback if QR generation fails
    }
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  // --- CSV Exports ---
  const handleExportCodesCsv = async () => {
    if (!overview || !adminToken) return;
    await fetch('/api/admin/log-export', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ type: 'CODES' }),
    });

    const sharedGroupLink = `${window.location.origin}/draw`;
    const rows = overview.participants.map((p) => [
      p.orderIndex + 1,
      p.name,
      p.employeeId,
      sharedGroupLink,
      p.drawn ? 'Đã bốc' : 'Chưa bốc',
      p.drawnAt ? formatVNDateTime(p.drawnAt) : '',
    ]);

    downloadUtf8Csv(
      'danh-sach-nhan-vien-boc-tham.csv',
      ['STT', 'Họ và tên', 'Mã nhân viên', 'Link bốc thăm chung', 'Trạng thái', 'Thời gian bốc'],
      rows
    );
    await fetchOverview();
  };

  const handleExportRevealCsv = async () => {
    if (!adminToken) return;
    const res = await fetch('/api/reveal');
    const data = (await res.json()) as RevealResponse;

    if (!data.isRevealed || data.items.length === 0) {
      setActionMessage({
        type: 'error',
        text: 'Bảng công bố chỉ xuất được khi đã đến giờ công bố hoặc sau khi bấm "Công bố ngay".',
      });
      return;
    }

    await fetch('/api/admin/log-export', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ type: 'REVEAL' }),
    });

    const rows = data.items.map((item) => [
      item.orderIndex + 1,
      item.receiverName,
      `QUÀ SỐ ${item.giftNumberFormatted}`,
    ]);

    downloadUtf8Csv(
      'bang-cong-bo-nhan-qua.csv',
      ['STT danh sách gốc', 'Tên người nhận quà', 'Số quà'],
      rows
    );
    await fetchOverview();
  };

  // --- Re-Authenticated Full Pairings View / CSV Export ---
  const handleReAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !reAuthModal) return;
    setReAuthError(null);

    const res = await fetch('/api/admin/full-pairings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        password: reAuthPassword,
        purpose: reAuthModal === 'EXPORT_CSV' ? 'EXPORT_CSV' : 'VIEW',
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      setReAuthError(data.error || 'Mật khẩu không chính xác.');
      return;
    }

    const rows = data.rows as AdminFullPairingRow[];
    if (reAuthModal === 'VIEW') {
      setFullPairings(rows);
    } else if (reAuthModal === 'EXPORT_CSV') {
      const csvRows = rows.map((r) => [
        r.orderIndex + 1,
        r.giverName,
        r.receiverName,
        `QUÀ SỐ ${r.giftNumberFormatted}`,
        r.drawn ? 'Đã bốc' : 'Chưa bốc',
        r.drawnAt ? formatVNDateTime(r.drawnAt) : '',
      ]);
      downloadUtf8Csv(
        'bang-ghep-cap-day-du-mat.csv',
        ['STT', 'Người tặng quà', 'Người nhận quà', 'Số quà', 'Trạng thái bốc', 'Thời gian bốc'],
        csvRows
      );
    }

    setReAuthPassword('');
    setReAuthModal(null);
    await fetchOverview();
  };

  // --- Run 10,000-Iteration Pairing Unit Test ---
  const handleRunUnitTests = async () => {
    if (!adminToken) return;
    setTestRunning(true);
    try {
      const res = await fetch('/api/admin/run-tests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ iterations: 10000 }),
      });
      if (res.ok) {
        const summary = (await res.json()) as PairingTestSummary;
        setTestResult(summary);
      }
    } finally {
      setTestRunning(false);
    }
  };

  // ============================================================================
  // RENDER 1: LOGIN OR FIRST-RUN ADMIN PASSWORD SETUP
  // ============================================================================
  if (!authChecked) {
    return (
      <div className="max-w-md mx-auto py-16 px-4 text-center text-amber-100/80 text-sm">
        Đang kiểm tra trạng thái bảo mật Admin...
      </div>
    );
  }

  if (!adminToken) {
    return (
      <div className="relative flex-1 flex flex-col">
        <ChristmasFairyLights />

        <div className="relative flex-1 flex items-center justify-center px-4 py-8">
          {/* Soft Noel Crimson & Gold Ambient Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[380px] h-[380px] rounded-full opacity-35 blur-3xl bg-[radial-gradient(circle,rgba(220,38,38,0.55)_0%,rgba(212,175,55,0.28)_45%,transparent_72%)]"
          />

          <div className="relative overflow-hidden w-full max-w-sm rounded-2xl border border-[#D4AF37]/55 bg-[radial-gradient(ellipse_at_top,#881313_0%,#4C0505_62%,#260202_100%)] p-6 sm:p-7 shadow-[0_20px_50px_-12px_rgba(69,10,10,0.65)]">
          {/* Noel Gold Inset Frame & Corner Diamonds */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-2 rounded-xl border border-[#D4AF37]/25"
          />
          <span aria-hidden="true" className="pointer-events-none absolute top-1.5 left-1.5 w-1.5 h-1.5 rotate-45 bg-[#D4AF37]/80" />
          <span aria-hidden="true" className="pointer-events-none absolute top-1.5 right-1.5 w-1.5 h-1.5 rotate-45 bg-[#D4AF37]/80" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 left-1.5 w-1.5 h-1.5 rotate-45 bg-[#D4AF37]/80" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 right-1.5 w-1.5 h-1.5 rotate-45 bg-[#D4AF37]/80" />

          <div className="relative z-10 text-center mb-6">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#B91C1C] to-[#7F1D1D] border border-[#FDE68A]/55 text-[#FDE68A] flex items-center justify-center mx-auto mb-3 shadow-[0_6px_18px_rgba(0,0,0,0.35)]">
              <KeyRound className="w-5 h-5" />
            </div>
            <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#FDE68A]/90 mb-0.5">
              <Sparkles className="w-3 h-3 text-[#FBBF24]" />
              <span>Noel Secret Santa</span>
              <Sparkles className="w-3 h-3 text-[#FBBF24]" />
            </div>
            <h1 className="font-festive-serif text-xl sm:text-2xl font-bold text-[#FFFBEB]">
              Đăng nhập Quản trị
            </h1>
            <p className="text-xs text-[#FDE68A]/80 mt-1">
              {passwordConfigured
                ? 'Dành cho Ban Tổ Chức sự kiện'
                : 'Tạo mật khẩu quản trị (tối thiểu 4 ký tự)'}
            </p>
          </div>

          <form onSubmit={(e) => handleClaimOrLogin(e)} className="relative z-10 space-y-3.5">
            <div>
              <label
                htmlFor="admin-username-input"
                className="block text-xs font-semibold text-[#FDE68A] mb-1.5"
              >
                Tên đăng nhập
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#D4AF37]/85 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-username-input"
                  type="text"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  placeholder="Nhập tên đăng nhập"
                  autoComplete="username"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D4AF37]/35 hover:border-[#D4AF37]/60 bg-[#230303]/85 text-[#FFFBEB] placeholder:text-red-200/45 text-sm font-medium focus:outline-none focus:border-[#FBBF24] focus:ring-2 focus:ring-[#FBBF24]/25 transition-all"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password-input"
                className="block text-xs font-semibold text-[#FDE68A] mb-1.5"
              >
                Mật khẩu
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#D4AF37]/85 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-password-input"
                  type={showLoginPassword ? 'text' : 'password'}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Nhập mật khẩu"
                  autoComplete="current-password"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#D4AF37]/35 hover:border-[#D4AF37]/60 bg-[#230303]/85 text-[#FFFBEB] placeholder:text-red-200/45 text-sm font-medium focus:outline-none focus:border-[#FBBF24] focus:ring-2 focus:ring-[#FBBF24]/25 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((prev) => !prev)}
                  tabIndex={-1}
                  aria-label={showLoginPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#FDE68A]/70 hover:text-[#FFFBEB] cursor-pointer"
                >
                  {showLoginPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {authError && (
              <div className="p-2.5 rounded-xl bg-red-950/90 border border-red-500/60 text-red-100 text-xs font-medium text-center">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading || !loginUsername.trim() || !loginPassword.trim()}
              className="w-full mt-1 py-2.5 px-5 rounded-xl border border-[#FDE68A]/60 bg-gradient-to-r from-[#B91C1C] via-[#DC2626] to-[#B91C1C] hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed text-[#FFFBEB] font-bold text-sm shadow-[0_8px_22px_-4px_rgba(0,0,0,0.55)] transition-all cursor-pointer"
            >
              {authLoading ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </button>
          </form>
        </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // RENDER 2: AUTHENTICATED ADMIN CONSOLE
  // ============================================================================
  if (!overview) {
    return (
      <div className="max-w-6xl mx-auto py-12 px-4 text-center text-stone-500">
        {loadingOverview ? 'Đang tải dữ liệu bảng điều khiển...' : 'Không tải được dữ liệu.'}
      </div>
    );
  }

  const status = overview.status;
  const openCountdown = getCountdownBreakdown(overview.config.openAt, serverNowMs);
  const deadlineCountdown = getCountdownBreakdown(overview.config.deadlineAt, serverNowMs);
  const revealCountdown = getCountdownBreakdown(overview.config.revealAt, serverNowMs);

  const parsedDraft = parseParticipantLines(namesText.split(/\r?\n/));
  const normalizedSearch = normalizeNameForMatch(searchQuery);
  const noDiacriticsSearch = stripVietnameseDiacritics(normalizedSearch);
  const filteredParticipants = overview.participants.filter((p) => {
    if (participantFilter === 'DRAWN' && !p.drawn) return false;
    if (participantFilter === 'PENDING' && p.drawn) return false;
    if (normalizedSearch) {
      const nameNorm = normalizeNameForMatch(p.name);
      const empNorm = normalizeNameForMatch(p.employeeId);
      const receiverNorm = showDashboardPairings ? normalizeNameForMatch(p.receiverName || '') : '';
      const receiverEmpNorm = showDashboardPairings
        ? normalizeNameForMatch(p.receiverEmployeeId || '')
        : '';
      const giftNorm = showDashboardPairings
        ? normalizeNameForMatch(`quà số ${p.giftNumberFormatted || ''}`)
        : '';
      const matchesExactCaseInsensitive =
        nameNorm.includes(normalizedSearch) ||
        empNorm.includes(normalizedSearch) ||
        receiverNorm.includes(normalizedSearch) ||
        receiverEmpNorm.includes(normalizedSearch) ||
        giftNorm.includes(normalizedSearch);
      const matchesWithoutAccents =
        stripVietnameseDiacritics(nameNorm).includes(noDiacriticsSearch) ||
        stripVietnameseDiacritics(empNorm).includes(noDiacriticsSearch) ||
        stripVietnameseDiacritics(receiverNorm).includes(noDiacriticsSearch) ||
        stripVietnameseDiacritics(receiverEmpNorm).includes(noDiacriticsSearch) ||
        stripVietnameseDiacritics(giftNorm).includes(noDiacriticsSearch);
      return matchesExactCaseInsensitive || matchesWithoutAccents;
    }
    return true;
  });

  const progressPercent =
    overview.totalParticipants > 0
      ? Math.round((overview.drawnCount / overview.totalParticipants) * 100)
      : 0;
  const sharedGroupUrl = `${window.location.origin}/draw`;

  const navTabs = [
    {
      id: 'OVERVIEW' as const,
      label: 'Tổng quan & Tiến độ',
      icon: Users,
      badge: `${overview.drawnCount}/${overview.totalParticipants}`,
    },
    {
      id: 'SETUP' as const,
      label: 'Danh sách & Lịch trình',
      icon: Settings2,
      badge: overview.config.locked ? 'Đã khoá' : 'Đang mở',
    },
    {
      id: 'SECURITY' as const,
      label: 'Bảo mật & Xuất CSV',
      icon: ShieldCheck,
      badge: `${overview.auditLogs.length}`,
    },
    {
      id: 'DEMO_TEST' as const,
      label: 'Demo & Kiểm thử',
      icon: FlaskConical,
      badge: null,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* ======================================================================== */}
      {/* TOP BAR: EVENT IDENTITY + DIRECT SCREEN LAUNCHERS                        */}
      {/* ======================================================================== */}
      <header className="bg-white border border-stone-200 rounded-2xl p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
            <span className="font-bold tracking-wider uppercase text-rose-700">
              Quản Trị Sự Kiện
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-stone-100 font-semibold text-stone-700">
              {STATUS_LABELS[status].label}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {formatVNDateTime(new Date(serverNowMs).toISOString())}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-stone-900 tracking-tight">
            {overview.config.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('/draw')}
            className="px-3.5 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5 text-rose-600" />
            <span>Trang Bốc Thăm</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('/reveal')}
            className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Tv className="w-3.5 h-3.5 text-amber-400" />
            <span>Màn Trình Chiếu</span>
          </button>

          <button
            type="button"
            onClick={() => onSetAdminToken(null)}
            className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-600 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </header>

      {/* FEEDBACK TOAST / DEADLINE ALERT */}
      {actionMessage && (
        <div
          className={`px-4 py-3 rounded-xl border text-sm font-medium flex items-center justify-between gap-3 ${
            actionMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <span>{actionMessage.text}</span>
          <button
            type="button"
            onClick={() => setActionMessage(null)}
            className="text-xs font-semibold underline opacity-75 hover:opacity-100 shrink-0 cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {overview.deadlinePassedWithPending && (
        <div className="p-4 sm:p-5 rounded-2xl bg-rose-50 border-2 border-rose-300 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-rose-950">
                Đã hết hạn chót bốc thăm nhưng còn {overview.pendingCount} người chưa bốc!
              </h3>
              <p className="text-xs text-rose-800 mt-0.5 leading-relaxed">
                Hệ thống không tự đóng khi còn người chưa bốc để tránh thiếu quà. Bạn có thể gia hạn thêm giờ hoặc đóng cưỡng bức.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleQuickExtendDeadline(15)}
              className="px-3 py-2 rounded-xl bg-white hover:bg-stone-50 border border-rose-300 text-rose-900 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              +15 phút
            </button>
            <button
              type="button"
              onClick={() => handleQuickExtendDeadline(60)}
              className="px-3 py-2 rounded-xl bg-white hover:bg-stone-50 border border-rose-300 text-rose-900 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              +1 giờ
            </button>
            <button
              type="button"
              onClick={() => setShowForceCloseModal(true)}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              Đóng cưỡng bức
            </button>
          </div>
        </div>
      )}

      {status === 'REVEALED' && overview.pendingCount > 0 && !overview.config.forcedRevealed && (
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 border-2 border-amber-300 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-amber-950">
                Đã qua giờ công bố kết quả trong khi vẫn còn {overview.pendingCount} người chưa bốc!
              </h3>
              <p className="text-xs text-amber-900 mt-0.5 leading-relaxed">
                Khi qua Thời điểm công bố ({formatVNDateTime(overview.config.revealAt)}), người chơi sẽ không thể bốc mới. Hãy dời Thời điểm công bố sang tương lai nếu mọi người vẫn cần bốc.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAdminTab('SETUP')}
            className="px-3.5 py-2 rounded-xl bg-amber-900 hover:bg-amber-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
          >
            Sửa giờ công bố
          </button>
        </div>
      )}

      {/* ======================================================================== */}
      {/* KPI OVERVIEW STRIP (4 COMPACT METRIC CARDS)                              */}
      {/* ======================================================================== */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-2xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            Trạng thái
          </div>
          <div className={`text-lg sm:text-xl font-extrabold mt-1 ${STATUS_LABELS[status].badgeTone}`}>
            {STATUS_LABELS[status].label}
          </div>
          <div className="text-xs text-stone-500 mt-0.5 line-clamp-1">
            {STATUS_LABELS[status].shortDesc}
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            <span>Tiến độ bốc</span>
            <span className="font-mono font-bold text-emerald-700">{progressPercent}%</span>
          </div>
          <div className="text-lg sm:text-xl font-extrabold font-mono tabular-nums text-stone-900 mt-1">
            {overview.drawnCount} / {overview.totalParticipants} người
          </div>
          <div className="w-full h-1.5 rounded-full bg-stone-100 mt-2 overflow-hidden">
            <div
              className="h-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-2xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            {status === 'WAITING' ? 'Mở cổng sau' : 'Hạn chót bốc'}
          </div>
          <div className="text-lg sm:text-xl font-extrabold font-mono tabular-nums text-rose-600 mt-1">
            {status === 'WAITING'
              ? openCountdown.formatted
              : deadlineCountdown.expired
                ? 'Đã hết giờ'
                : deadlineCountdown.formatted}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5 font-mono tabular-nums truncate">
            {formatVNDateTime(overview.config.deadlineAt)}
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-2xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            Giờ công bố
          </div>
          <div className="text-lg sm:text-xl font-extrabold font-mono tabular-nums text-amber-600 mt-1">
            {status === 'REVEALED'
              ? 'Đã công bố'
              : revealCountdown.expired
                ? '00:00:00'
                : revealCountdown.formatted}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5 font-mono tabular-nums truncate">
            {formatVNDateTime(overview.config.revealAt)}
          </div>
        </div>
      </div>

      {/* ======================================================================== */}
      {/* STRUCTURED SECTION TABS                                                  */}
      {/* ======================================================================== */}
      <nav
        aria-label="Phân mục quản lý"
        className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white border border-stone-200 rounded-2xl shadow-2xs"
      >
        {navTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = adminTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setAdminTab(tab.id)}
              className={`flex-1 min-w-[155px] px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-stone-900 text-white shadow-xs'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-amber-400' : 'text-stone-400'}`} />
              <span>{tab.label}</span>
              {tab.badge && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
                    isActive ? 'bg-white/15 text-amber-300' : 'bg-stone-100 text-stone-600'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* ======================================================================== */}
      {/* SECTION 1: TỔNG QUAN & TIẾN ĐỘ NGƯỜI THAM GIA                            */}
      {/* ======================================================================== */}
      {adminTab === 'OVERVIEW' && (
        <div className="space-y-6">
          {/* Row 1: Shared Link + Lifecycle Actions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Shared Group Link Card (7 cols) */}
            <div className="lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-5 shadow-2xs flex flex-col justify-between gap-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-rose-700 mb-1">
                  Link Bốc Thăm Chung Gửi Lên Nhóm
                </div>
                <div className="px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 font-mono text-xs sm:text-sm font-bold text-stone-900 truncate">
                  {sharedGroupUrl}
                </div>
                <p className="text-xs text-stone-500 mt-2">
                  Gửi duy nhất đường dẫn này lên nhóm. Nhân viên tự nhập <strong>Họ tên + Mã nhân viên</strong> để bốc đúng 1 lần.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyText('shared-group-link', sharedGroupUrl)}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {copiedId === 'shared-group-link' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Đã copy link nhóm!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Link Nhóm</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleOpenSharedGroupQr}
                  className="px-3.5 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <QrCode className="w-3.5 h-3.5 text-rose-600" />
                  <span>Xem mã QR Chung</span>
                </button>
              </div>
            </div>

            {/* Quick Lifecycle Controls Card (5 cols) */}
            <div className="lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-5 shadow-2xs flex flex-col justify-between gap-4">
              <div>
                <h2 className="text-sm font-bold text-stone-900">Điều khiển trạng thái sự kiện</h2>
                <p className="text-xs text-stone-500 mt-1">
                  Chuyển bước nhanh, công bố kết quả lên màn chiếu hoặc tạo lại danh sách mới.
                </p>
              </div>

              {overview.config.locked ? (
                <div className="flex flex-wrap items-center gap-2">
                  {status !== 'CLOSED' && status !== 'REVEALED' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (overview.pendingCount > 0) {
                          setShowForceCloseModal(true);
                        } else {
                          handleForceClose();
                        }
                      }}
                      className="px-3.5 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Lock className="w-3.5 h-3.5 text-rose-600" />
                      <span>{overview.pendingCount > 0 ? 'Đóng cưỡng bức' : 'Đóng sớm'}</span>
                    </button>
                  )}

                  {status !== 'REVEALED' && (
                    <button
                      type="button"
                      onClick={handleRevealNow}
                      className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Tv className="w-3.5 h-3.5" />
                      <span>Công bố ngay</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={overview.drawnCount > 0}
                    title={
                      overview.drawnCount > 0
                        ? 'Đã có người bốc thăm, không được phép xáo trộn lại'
                        : 'Xáo trộn ngẫu nhiên lại vòng ghép cặp & số quà mới'
                    }
                    onClick={() => setShowReshuffleModal(true)}
                    className="px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 disabled:bg-stone-100 disabled:border-stone-200 disabled:text-stone-400 disabled:cursor-not-allowed text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>{overview.drawnCount > 0 ? 'Đã khoá xáo trộn' : 'Xáo trộn lại'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setResetStep(1)}
                    className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Huỷ & tạo lại danh sách</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setAdminTab('SETUP')}
                  className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                >
                  Đi tới thiết lập & khoá danh sách
                </button>
              )}
            </div>
          </div>

          {/* Row 2: Participant Progress Table */}
          <div className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-stone-900">
                  Danh sách ghép cặp (Ai tặng ai) &amp; Tiến độ bốc thăm
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Xem trực tiếp người tặng quà, người nhận quà, số quà và trạng thái bốc của từng nhân viên.
                </p>
              </div>

              {overview.participants.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setShowDashboardPairings((prev) => !prev)}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                      showDashboardPairings
                        ? 'bg-stone-900 border-stone-900 text-white hover:bg-stone-800'
                        : 'bg-white border-stone-300 text-stone-800 hover:bg-stone-50'
                    }`}
                  >
                    {showDashboardPairings ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                        <span>Ẩn ai tặng ai</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5 text-rose-600" />
                        <span>Xem ai tặng ai</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleExportCodesCsv}
                    className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Xuất CSV tiến độ</span>
                  </button>
                </div>
              )}
            </div>

            {/* Filter + Search Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-xl self-start">
                {(
                  [
                    { id: 'ALL', label: `Tất cả (${overview.totalParticipants})` },
                    { id: 'DRAWN', label: `Đã bốc (${overview.drawnCount})` },
                    { id: 'PENDING', label: `Chưa bốc (${overview.pendingCount})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setParticipantFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      participantFilter === tab.id
                        ? 'bg-white text-stone-900 shadow-2xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    showDashboardPairings
                      ? 'Tìm người tặng, người nhận, mã NV hoặc số quà...'
                      : 'Tìm theo tên hoặc mã NV...'
                  }
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 bg-stone-50 focus:bg-white text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-500/30"
                />
              </div>
            </div>

            {overview.participants.length === 0 ? (
              <div className="py-12 text-center text-stone-500 text-sm border border-dashed border-stone-200 rounded-xl space-y-2">
                <p>Chưa có danh sách đã khoá.</p>
                <button
                  type="button"
                  onClick={() => setAdminTab('SETUP')}
                  className="text-xs font-bold text-rose-700 underline cursor-pointer"
                >
                  Chuyển sang mục Danh sách & Lịch trình để tạo mới
                </button>
              </div>
            ) : filteredParticipants.length === 0 ? (
              <div className="py-10 text-center text-stone-500 text-xs border border-dashed border-stone-200 rounded-xl">
                Không tìm thấy nhân viên nào khớp với bộ lọc hiện tại.
              </div>
            ) : (
              <div className="overflow-x-auto border border-stone-200 rounded-xl">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-stone-50 border-b border-stone-200 text-xs font-semibold text-stone-600">
                      <th className="py-2.5 px-3 w-12">#</th>
                      <th className="py-2.5 px-3">Người tặng quà</th>
                      <th className="py-2.5 px-3">Mã NV</th>
                      {showDashboardPairings && (
                        <>
                          <th className="py-2.5 px-3">Tặng quà cho (Người nhận)</th>
                          <th className="py-2.5 px-3">Số quà</th>
                        </>
                      )}
                      <th className="py-2.5 px-3">Trạng thái</th>
                      <th className="py-2.5 px-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {filteredParticipants.map((p) => {
                      const copyInfo = `Link bốc thăm: ${sharedGroupUrl} | Họ tên: ${p.name} | Mã NV: ${p.employeeId}`;
                      return (
                        <tr key={p.id} className="hover:bg-stone-50/80 transition-colors">
                          <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-stone-400">
                            {p.orderIndex + 1}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-stone-900">{p.name}</div>
                            {p.alias && (
                              <div className="text-[11px] text-stone-500">
                                Biệt danh: {p.alias}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-mono font-bold tracking-wider text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md text-xs">
                              {p.employeeId}
                            </span>
                          </td>
                          {showDashboardPairings && (
                            <>
                              <td className="py-2.5 px-3">
                                <div className="flex items-center gap-1.5">
                                  <ArrowRight className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                                  <span className="font-bold text-rose-700">{p.receiverName}</span>
                                  {p.receiverEmployeeId && (
                                    <span className="text-[11px] font-mono text-stone-400">
                                      · {p.receiverEmployeeId}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 font-mono font-bold tabular-nums text-xs text-amber-800 whitespace-nowrap">
                                QUÀ SỐ {p.giftNumberFormatted}
                              </td>
                            </>
                          )}
                          <td className="py-2.5 px-3 text-xs">
                            {p.drawn ? (
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-semibold">
                                  Đã bốc
                                </span>
                                <span className="text-[11px] font-mono tabular-nums text-stone-400">
                                  {formatVNDateTime(p.drawnAt)}
                                </span>
                              </div>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 font-medium">
                                Chưa bốc
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleCopyText(`info-${p.id}`, copyInfo)}
                                title="Copy thông tin Họ tên + Mã NV kèm link chung"
                                className="px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 text-stone-700 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                {copiedId === `info-${p.id}` ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>Đã copy</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>Copy TT</span>
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => handleOpenQrModal(p)}
                                title="Hiển thị mã QR"
                                className="p-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 text-stone-700 cursor-pointer"
                              >
                                <QrCode className="w-4 h-4" />
                              </button>

                              <button
                                type="button"
                                onClick={() => onNavigate(`/draw?code=${p.employeeId}`)}
                                title="Mở thử màn bốc thăm với nhân viên này"
                                className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
                              >
                                Mở thử
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================================== */}
      {/* SECTION 2: THIẾT LẬP DANH SÁCH & LỊCH TRÌNH SỰ KIỆN                      */}
      {/* ======================================================================== */}
      {adminTab === 'SETUP' && (
        <form onSubmit={handleLockAndCreate} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Card (6 cols): Danh sách người tham gia */}
          <div className="lg:col-span-6 bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-stone-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-stone-900">
                  Danh sách người tham gia ({parsedDraft.entries.length} người)
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Nhập mỗi người 1 dòng theo mẫu <code className="font-mono bg-stone-100 px-1 rounded">Họ và tên - Mã NV</code> hoặc tải file CSV.
                </p>
              </div>
              {overview.config.locked && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold shrink-0">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Đã khoá</span>
                </span>
              )}
            </div>

            {overview.config.locked && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-amber-950 leading-relaxed">
                  Danh sách hiện đang khoá để bảo vệ kết quả đã ghép cặp. Để thêm, xoá hoặc thay danh sách mới, hãy huỷ toàn bộ lượt hiện tại.
                </p>
                <button
                  type="button"
                  onClick={() => setResetStep(1)}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Huỷ để sửa danh sách</span>
                </button>
              </div>
            )}

            {!overview.config.locked && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-stone-500">Tối thiểu 3 người, mã NV duy nhất</span>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-semibold text-rose-700 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import CSV (Tên, Mã NV)</span>
                  <input
                    type="file"
                    accept=".csv,.txt"
                    onChange={handleImportCsvFile}
                    className="hidden"
                  />
                </label>
              </div>
            )}

            <textarea
              rows={11}
              disabled={overview.config.locked}
              value={namesText}
              onChange={(e) => setNamesText(e.target.value)}
              placeholder={'Nguyễn Minh Anh - NV001\nTrần Hoàng Nam - NV002\nLê Thu Hà - NV003...'}
              className="w-full px-3.5 py-3 rounded-xl border border-stone-300 bg-[#FFFBF5] disabled:bg-stone-100 disabled:text-stone-500 text-sm text-stone-900 font-medium leading-relaxed"
            />

            {!overview.config.locked && parsedDraft.duplicateEmployeeIds.length > 0 && (
              <p className="text-xs text-rose-700 font-semibold">
                Cảnh báo: Mã nhân viên bị trùng ({parsedDraft.duplicateEmployeeIds.join(', ')}). Mỗi người cần một mã riêng.
              </p>
            )}

            {!overview.config.locked && parsedDraft.duplicatesRenamed > 0 && (
              <p className="text-xs text-amber-800">
                Phát hiện trùng họ tên: Hệ thống sẽ tự động gắn Mã nhân viên vào sau tên trùng ({parsedDraft.duplicatesRenamed} người).
              </p>
            )}

            {!overview.config.locked && parsedDraft.entries.length > 0 && (
              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                    Xem trước nhận diện ({parsedDraft.entries.length} người)
                  </span>
                  <div className="flex items-center gap-3">
                    {parsedDraft.entries.some((entry) => /^VH/i.test(entry.employeeId)) && (
                      <button
                        type="button"
                        onClick={() =>
                          setNamesText(
                            parsedDraft.entries
                              .map((entry) => `${entry.name} - ${entry.employeeId.replace(/^VH/i, '')}`)
                              .join('\n')
                          )
                        }
                        className="text-[11px] font-semibold text-amber-700 hover:underline cursor-pointer"
                      >
                        Bỏ đầu VH
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setNamesText(
                          parsedDraft.entries.map((entry) => `${entry.name} - ${entry.employeeId}`).join('\n')
                        )
                      }
                      className="text-[11px] font-semibold text-rose-700 hover:underline cursor-pointer"
                    >
                      Chuẩn hoá dòng (Tên - Mã NV)
                    </button>
                  </div>
                </div>
                <div className="space-y-1 text-xs">
                  {parsedDraft.entries.slice(0, 4).map((entry, idx) => (
                    <div key={`${entry.employeeId}-${idx}`} className="flex items-center justify-between gap-2 py-0.5">
                      <span className="font-semibold text-stone-800 truncate">
                        {idx + 1}. {entry.name}
                      </span>
                      <span className="font-mono font-bold text-[11px] text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md shrink-0">
                        {entry.employeeId}
                      </span>
                    </div>
                  ))}
                  {parsedDraft.entries.length > 4 && (
                    <div className="text-[11px] text-stone-400">
                      ... và {parsedDraft.entries.length - 4} người khác
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Card (6 cols): Thời gian & Quy định quà tặng */}
          <div className="lg:col-span-6 bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-stone-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-stone-900">
                  Lịch trình & Thông tin sự kiện
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Có thể cập nhật thời gian, ngân sách và ghi chú bất cứ lúc nào ngay cả khi đã khoá danh sách.
                </p>
              </div>
              <CalendarClock className="w-5 h-5 text-stone-400 shrink-0" />
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Tên sự kiện (hiển thị trên màn bốc & trình chiếu)
                </label>
                <input
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-[#FFFBF5] text-sm text-stone-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Thời điểm mở bốc thăm
                  </label>
                  <input
                    type="datetime-local"
                    value={openAtLocal}
                    onChange={(e) => setOpenAtLocal(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-[#FFFBF5] text-xs font-mono tabular-nums text-stone-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Hạn chót bốc thăm
                  </label>
                  <input
                    type="datetime-local"
                    value={deadlineAtLocal}
                    onChange={(e) => setDeadlineAtLocal(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-[#FFFBF5] text-xs font-mono tabular-nums text-stone-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Thời điểm công bố kết quả (Asia/Ho_Chi_Minh)
                </label>
                <input
                  type="datetime-local"
                  value={revealAtLocal}
                  onChange={(e) => setRevealAtLocal(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-[#FFFBF5] text-xs font-mono tabular-nums text-stone-900"
                />
                {revealAtLocal && deadlineAtLocal && revealAtLocal < deadlineAtLocal && (
                  <p className="mt-1 text-[11px] font-semibold text-rose-700">
                    Lưu ý: Giờ công bố phải bằng hoặc sau Hạn chót bốc thăm, nếu không hệ thống sẽ tự đóng bốc thăm sớm.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Ngân sách quà (tuỳ chọn)
                </label>
                <input
                  type="text"
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                  placeholder="VD: 200.000đ – 300.000đ"
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-[#FFFBF5] text-sm text-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Hạn & địa điểm nộp quà (tuỳ chọn)
                </label>
                <input
                  type="text"
                  value={handoverInput}
                  onChange={(e) => setHandoverInput(e.target.value)}
                  placeholder="VD: Bàn lễ tân tầng 5 trước 17:00 thứ Sáu"
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-[#FFFBF5] text-sm text-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Ghi chú thêm (tuỳ chọn)
                </label>
                <textarea
                  rows={2}
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  placeholder="Lời nhắn gửi cho người tham gia..."
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-[#FFFBF5] text-sm text-stone-900"
                />
              </div>
            </div>

            {!overview.config.locked ? (
              <button
                type="submit"
                disabled={parsedDraft.entries.length < 3 || parsedDraft.duplicateEmployeeIds.length > 0}
                className="w-full py-3.5 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-stone-200 disabled:text-stone-500 text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>Khoá danh sách & Tạo kết quả ({parsedDraft.entries.length} người)</span>
              </button>
            ) : (
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleUpdateSchedule}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-semibold text-xs transition-colors cursor-pointer"
                >
                  Lưu thay đổi lịch trình / ghi chú
                </button>
                <button
                  type="button"
                  onClick={() => syncFormFromConfig(overview)}
                  className="py-2.5 px-3.5 rounded-xl border border-stone-300 text-stone-600 hover:text-stone-900 text-xs font-semibold cursor-pointer"
                >
                  Khôi phục
                </button>
              </div>
            )}
          </div>
        </form>
      )}

      {/* ======================================================================== */}
      {/* SECTION 3: BẢO MẬT & XUẤT DỮ LIỆU                                        */}
      {/* ======================================================================== */}
      {adminTab === 'SECURITY' && (
        <div className="space-y-6">
          <div className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-stone-900">
                  Xuất dữ liệu CSV & Bảng ghép cặp đầy đủ (Bảo mật 2 lớp)
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Bảng ghép cặp đầy đủ bị ẩn mặc định để giữ tính bất ngờ. Cần nhập lại mật khẩu Admin khi xem hoặc tải xuống.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportRevealCsv}
                  className="px-3.5 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                  <span>Xuất CSV Công Bố (Ẩn danh)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setReAuthPassword('');
                    setReAuthError(null);
                    setReAuthModal('EXPORT_CSV');
                  }}
                  className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  <span>Xuất CSV Đầy Đủ</span>
                </button>

                {fullPairings ? (
                  <button
                    type="button"
                    onClick={() => setFullPairings(null)}
                    className="px-3.5 py-2 rounded-xl bg-stone-900 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <EyeOff className="w-4 h-4" />
                    <span>Ẩn bảng ghép cặp</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setReAuthPassword('');
                      setReAuthError(null);
                      setReAuthModal('VIEW');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Eye className="w-4 h-4 text-amber-400" />
                    <span>Xem bảng ghép cặp đầy đủ</span>
                  </button>
                )}
              </div>
            </div>

            {fullPairings && (
              <div className="overflow-x-auto border border-rose-200 rounded-xl">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-rose-50/70 border-b border-rose-200 text-xs font-semibold text-rose-950">
                      <th className="py-2.5 px-3 w-12">STT</th>
                      <th className="py-2.5 px-3">Người tặng quà</th>
                      <th className="py-2.5 px-3">Người nhận quà</th>
                      <th className="py-2.5 px-3">Số quà</th>
                      <th className="py-2.5 px-3">Trạng thái bốc</th>
                      <th className="py-2.5 px-3">Thời gian bốc</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {fullPairings.map((row) => (
                      <tr key={row.giverId} className="hover:bg-stone-50">
                        <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-stone-500">
                          {row.orderIndex + 1}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-stone-900">{row.giverName}</td>
                        <td className="py-2.5 px-3 font-bold text-rose-700">{row.receiverName}</td>
                        <td className="py-2.5 px-3 font-mono font-bold tabular-nums text-amber-800">
                          QUÀ SỐ {row.giftNumberFormatted}
                        </td>
                        <td className="py-2.5 px-3 text-xs">
                          {row.drawn ? (
                            <span className="text-emerald-700 font-semibold">Đã bốc</span>
                          ) : (
                            <span className="text-amber-700">Chưa bốc</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-stone-500">
                          {row.drawnAt ? formatVNDateTime(row.drawnAt) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-stone-900">
                  Nhật ký hoạt động bảo mật (Audit Log)
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Ghi nhận tự động mọi lượt tạo vòng ghép, bốc thăm, xem bảng đầy đủ, đóng và công bố.
                </p>
              </div>
              <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0" />
            </div>

            <div className="max-h-96 overflow-y-auto border border-stone-200 rounded-xl divide-y divide-stone-100">
              {overview.auditLogs.length === 0 ? (
                <div className="p-6 text-center text-xs text-stone-500">
                  Chưa có nhật ký hoạt động.
                </div>
              ) : (
                overview.auditLogs.map((log) => (
                  <div key={log.id} className="p-3.5 hover:bg-stone-50 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-stone-500">
                      <span className="px-2 py-0.5 rounded-md bg-stone-100 font-mono font-bold text-stone-800">
                        {log.action}
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatVNDateTime(log.timestamp)} · Thực hiện: {log.actor}
                      </span>
                    </div>
                    <div className="text-stone-700">{log.details}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================== */}
      {/* SECTION 4: DEMO & KIỂM THỬ THUẬT TOÁN                                   */}
      {/* ======================================================================== */}
      {adminTab === 'DEMO_TEST' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Demo Presets Card (5 cols) */}
          <div className="lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="border-b border-stone-100 pb-3">
              <h2 className="text-base font-bold text-stone-900">
                Kịch bản Demo nhanh (8 nhân viên mẫu)
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Khởi tạo lại nhanh danh sách mẫu (NV001..NV008) theo từng trạng thái để kiểm thử giao diện.
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => handleInitDemo('drawing_now')}
                className="w-full p-3.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-left transition-colors cursor-pointer"
              >
                <div className="text-xs font-bold text-amber-950">1. Mở bốc thăm ngay</div>
                <div className="text-[11px] text-amber-800 mt-0.5">
                  Đặt cổng bốc đang mở với 8 nhân viên mẫu chưa ai bốc.
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleInitDemo('waiting_30s')}
                className="w-full p-3.5 rounded-xl bg-stone-50 hover:bg-stone-100 border border-stone-200 text-left transition-colors cursor-pointer"
              >
                <div className="text-xs font-bold text-stone-900">2. Chế độ đếm ngược (30 giây)</div>
                <div className="text-[11px] text-stone-600 mt-0.5">
                  Kiểm tra màn hình chờ mở khoá cổng bốc thăm.
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleInitDemo('expired_pending')}
                className="w-full p-3.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-left transition-colors cursor-pointer"
              >
                <div className="text-xs font-bold text-rose-950">3. Giả lập quá hạn chót</div>
                <div className="text-[11px] text-rose-800 mt-0.5">
                  Kiểm tra cảnh báo an toàn khi hết hạn mà vẫn còn người chưa bốc.
                </div>
              </button>
            </div>
          </div>

          {/* 10,000-Iteration Algorithm Unit Tests (7 cols) */}
          <div className="lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-stone-900">
                  Kiểm thử thuật toán ghép cặp (10.000 lần CSPRNG)
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Chạy 10.000 vòng kiểm chứng ngẫu nhiên với N = 3..200 để bảo đảm không tự tặng, không lặp cặp.
                </p>
              </div>
              <FlaskConical className="w-5 h-5 text-rose-600 shrink-0" />
            </div>

            <button
              type="button"
              onClick={handleRunUnitTests}
              disabled={testRunning}
              className="w-full py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-stone-300 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>
                {testRunning
                  ? 'Đang chạy 10.000 lượt kiểm thử (N = 3..200)...'
                  : 'Chạy 10.000 lần Unit Test (N = 3..200)'}
              </span>
            </button>

            {testResult && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5 text-xs">
                <div className="flex items-center justify-between font-bold text-emerald-950">
                  <span>
                    Kết quả: {testResult.passed ? 'ĐẠT 100% TIÊU CHÍ NGHIỆM THU' : 'THẤT BẠI'}
                  </span>
                  <span className="font-mono tabular-nums">{testResult.durationMs}ms</span>
                </div>
                <div className="text-emerald-900 space-y-1">
                  <div>
                    • Số lần chạy:{' '}
                    <strong className="font-mono tabular-nums">
                      {testResult.iterations.toLocaleString('vi-VN')}
                    </strong>{' '}
                    lần (N = {testResult.minN}..{testResult.maxN})
                  </div>
                  <div>
                    • Không ai tự tặng mình:{' '}
                    <strong>{testResult.checks.noSelfGifting ? 'Đạt (0 lỗi)' : 'Lỗi'}</strong>
                  </div>
                  <div>
                    • Mỗi người tặng đúng 1 & nhận đúng 1:{' '}
                    <strong>{testResult.checks.exactOneGiveOneReceive ? 'Đạt (0 lỗi)' : 'Lỗi'}</strong>
                  </div>
                  <div>
                    • Vòng đơn khép kín (không có cặp tặng qua lại):{' '}
                    <strong>
                      {testResult.checks.singleHamiltonianCycleNoTwoLoops ? 'Đạt (0 lỗi)' : 'Lỗi'}
                    </strong>
                  </div>
                  <div>
                    • Số quà là hoán vị đầy đủ của 1..N:{' '}
                    <strong>
                      {testResult.checks.giftNumberPermutationValid ? 'Đạt (0 lỗi)' : 'Lỗi'}
                    </strong>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================================ */}
      {/* MODAL 1: QR CODE VIEWER FOR PARTICIPANT                                      */}
      {/* ============================================================================ */}
      {qrModalData && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 text-center space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <h3 className="text-base font-bold text-stone-900">
                Mã QR bốc thăm: {qrModalData.name}
              </h3>
              <button
                type="button"
                onClick={() => setQrModalData(null)}
                className="p-1 text-stone-400 hover:text-stone-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <img
              src={qrModalData.dataUrl}
              alt={`QR Code cho ${qrModalData.name}`}
              referrerPolicy="no-referrer"
              className="w-56 h-56 mx-auto rounded-xl border border-stone-200 p-2 bg-[#FFFBF5]"
            />

            <div>
              <div className="text-xs text-stone-500">Mã cá nhân 6 ký tự</div>
              <div className="text-2xl font-mono font-extrabold tracking-widest text-rose-600">
                {qrModalData.code}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleCopyText('qr-modal-link', qrModalData.link)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                {copiedId === 'qr-modal-link' ? 'Đã copy link!' : 'Copy link riêng'}
              </button>
              <button
                type="button"
                onClick={() => setQrModalData(null)}
                className="py-2.5 px-4 rounded-xl border border-stone-300 text-stone-700 text-xs font-semibold cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================================ */}
      {/* MODAL 2: DOUBLE-CONFIRMATION FOR "HUỶ TOÀN BỘ & TẠO LẠI" (Requirement 3.1)   */}
      {/* ============================================================================ */}
      {resetStep > 0 && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-3 text-rose-700">
              <AlertTriangle className="w-7 h-7 shrink-0" />
              <h3 className="text-lg font-extrabold">
                {resetStep === 1
                  ? 'Xác nhận lần 1: Huỷ toàn bộ kết quả?'
                  : 'Xác nhận lần 2 (Cuối cùng): Chắc chắn xoá?'}
              </h3>
            </div>

            <p className="text-sm text-stone-700 leading-relaxed">
              {resetStep === 1
                ? 'Cảnh báo quan trọng: Thao tác này sẽ huỷ bỏ toàn bộ vòng ghép cặp, số quà và làm MẤT HIỆU LỰC tất cả các mã cá nhân / link QR đã gửi cho người tham gia.'
                : `Bạn đang chuẩn bị xoá kết quả của ${overview.totalParticipants} người tham gia (${overview.drawnCount} người đã bốc). Thao tác này không thể hoàn tác. Bạn có chắc chắn muốn huỷ toàn bộ?`}
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setResetStep(0)}
                className="px-4 py-2.5 rounded-xl border border-stone-300 text-stone-700 text-xs font-semibold cursor-pointer"
              >
                Giữ nguyên, không huỷ
              </button>

              {resetStep === 1 ? (
                <button
                  type="button"
                  onClick={() => setResetStep(2)}
                  className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Tôi hiểu, sang bước xác nhận 2
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleConfirmResetAll}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                >
                  Xác nhận lần 2: Huỷ toàn bộ & tạo lại
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================================ */}
      {/* MODAL 3: FORCE CLOSE WARNING WHEN PENDING DRAWERS EXIST (Requirement 3.3)   */}
      {/* ============================================================================ */}
      {showForceCloseModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-3 text-rose-700">
              <AlertTriangle className="w-7 h-7 shrink-0" />
              <h3 className="text-lg font-extrabold">
                Cảnh báo Đóng cưỡng bức lượt bốc thăm
              </h3>
            </div>

            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 leading-relaxed space-y-1.5">
              <p>
                Hiện tại vẫn còn <strong>{overview.pendingCount} người chưa bốc thăm</strong>.
              </p>
              <p>
                <strong>Hệ quả:</strong> Nếu bạn đóng cưỡng bức ngay bây giờ, những người chưa bốc sẽ không biết mình tặng cho ai, dẫn đến <strong>{overview.pendingCount} người nhận tương ứng sẽ KHÔNG CÓ QUÀ</strong> trong buổi công bố!
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForceCloseModal(false)}
                className="px-4 py-2.5 rounded-xl border border-stone-300 text-stone-700 text-xs font-semibold cursor-pointer"
              >
                Huỷ (Để gia hạn thêm giờ)
              </button>
              <button
                type="button"
                onClick={handleForceClose}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Tôi chấp nhận & Đóng cưỡng bức
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================================ */}
      {/* MODAL 4: RE-ENTER PASSWORD TO VIEW OR EXPORT FULL PAIRINGS (Requirement 4)  */}
      {/* ============================================================================ */}
      {reAuthModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <h3 className="text-base font-extrabold text-stone-900">
                Xác thực lại mật khẩu Admin
              </h3>
              <button
                type="button"
                onClick={() => setReAuthModal(null)}
                className="p-1 text-stone-400 hover:text-stone-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-stone-600 leading-relaxed">
              Để bảo vệ tính bí mật của danh sách <strong>Người tặng → Người nhận → Số quà</strong>, bạn cần nhập lại mật khẩu Admin. Lượt truy cập này sẽ được ghi nhận vào Nhật ký hoạt động (Audit Log).
            </p>

            <form onSubmit={handleReAuthSubmit} className="space-y-4">
              <input
                type="password"
                value={reAuthPassword}
                onChange={(e) => setReAuthPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu Admin..."
                autoFocus
                className="w-full px-4 py-2.5 rounded-xl border border-stone-300 bg-[#FFFBF5] text-sm text-stone-900"
              />

              {reAuthError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                  {reAuthError}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReAuthModal(null)}
                  className="px-4 py-2 rounded-xl border border-stone-300 text-stone-700 text-xs font-semibold cursor-pointer"
                >
                  Huỷ
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                >
                  {reAuthModal === 'EXPORT_CSV' ? 'Xác nhận & Tải CSV' : 'Xác nhận & Mở bảng'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================================ */}
      {/* MODAL 5: RESHUFFLE PAIRINGS CONFIRMATION                                     */}
      {/* ============================================================================ */}
      {showReshuffleModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-3 text-sky-800">
              <Shuffle className="w-6 h-6 shrink-0" />
              <h3 className="text-lg font-extrabold">
                Xáo trộn lại kết quả bốc thăm?
              </h3>
            </div>

            <div className="text-sm text-stone-700 leading-relaxed space-y-2">
              {overview.drawnCount > 0 ? (
                <p className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
                  Đã có <strong>{overview.drawnCount} người thực hiện bốc thăm</strong>. Để đảm bảo công bằng, không thể xáo trộn nội dung sau khi đã có người bốc.
                </p>
              ) : (
                <p>
                  Hệ thống sẽ giữ nguyên danh sách <strong>{overview.totalParticipants} người</strong> và lịch trình hiện tại, đồng thời tạo vòng ghép cặp &amp; số quà ngẫu nhiên mới (chỉ thực hiện được khi chưa có ai bốc thăm).
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={reshuffling}
                onClick={() => setShowReshuffleModal(false)}
                className="px-4 py-2.5 rounded-xl border border-stone-300 text-stone-700 text-xs font-semibold cursor-pointer"
              >
                Huỷ
              </button>
              <button
                type="button"
                disabled={reshuffling || overview.drawnCount > 0}
                onClick={handleReshufflePairings}
                className="px-4 py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 disabled:bg-stone-200 disabled:text-stone-400 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>{reshuffling ? 'Đang xáo trộn...' : 'Xác nhận xáo trộn mới'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
