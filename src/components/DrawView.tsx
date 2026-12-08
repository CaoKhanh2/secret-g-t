import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Clock,
  Eye,
  EyeOff,
  FileText,
  Gift,
  IdCard,
  Lock,
  MapPin,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  User,
  Wallet,
  Wand2,
} from 'lucide-react';
import type {
  DrawExecuteResponse,
  DrawVerifyResponse,
  PublicEventStatusResponse,
} from '../shared/types.ts';
import { getCountdownBreakdown } from '../utils/time.ts';
import { playFestiveChime } from '../utils/soundAndCsv.ts';
import {
  ChristmasFairyLights,
  ChristmasHeroHeader,
  FestiveBurst,
  MIDNIGHT_NOEL_THEME,
} from './NoelDecorations.tsx';

interface DrawViewProps {
  eventStatus: PublicEventStatusResponse | null;
  serverNowMs: number;
  initialCode: string;
  onRefreshStatus: () => void;
}

type DrawStep = 'INPUT_IDENTITY' | 'CONFIRM_IDENTITY' | 'ANIMATING' | 'RESULT';

const FESTIVE_ALIAS_SUGGESTIONS = [
  'Ông Già Noel Bí Ẩn',
  'Tuần Lộc Đỏ',
  'Người Tuyết Ấm Áp',
  'Yêu Tinh Giáng Sinh',
];

export const DrawView: React.FC<DrawViewProps> = ({
  eventStatus,
  serverNowMs,
  initialCode,
  onRefreshStatus,
}) => {
  const theme = MIDNIGHT_NOEL_THEME;
  const [participantName, setParticipantName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [directCode, setDirectCode] = useState(initialCode.toUpperCase());
  const [step, setStep] = useState<DrawStep>('INPUT_IDENTITY');
  const [verifiedInfo, setVerifiedInfo] = useState<DrawVerifyResponse | null>(null);
  const [aliasInput, setAliasInput] = useState('');
  const [drawResult, setDrawResult] = useState<DrawExecuteResponse | null>(null);
  const [hiddenResult, setHiddenResult] = useState(false);
  const [showBurst, setShowBurst] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialCode) {
      const normalized = initialCode.trim().toUpperCase();
      setDirectCode(normalized);
      handleVerifyIdentity({ code: normalized });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode]);

  const handleVerifyIdentity = async (override?: {
    name?: string;
    employeeId?: string;
    code?: string;
  }) => {
    setErrorMsg(null);

    const payloadCode = override?.code?.trim().toUpperCase();
    const cleanName = (override?.name ?? participantName).trim();
    const cleanEmpId = (override?.employeeId ?? employeeId).trim().toUpperCase();

    if (!payloadCode && (!cleanName || !cleanEmpId)) {
      setErrorMsg('Vui lòng điền đầy đủ Họ và tên kèm Mã nhân viên của bạn.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/draw/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          payloadCode
            ? { code: payloadCode }
            : { name: cleanName, employeeId: cleanEmpId }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Họ tên hoặc Mã nhân viên không đúng với danh sách.');
        return;
      }

      const verified = data as DrawVerifyResponse;
      setVerifiedInfo(verified);
      setParticipantName(verified.participantName);
      setEmployeeId(verified.employeeId);
      setAliasInput(verified.alias || '');
      setStep('CONFIRM_IDENTITY');
      onRefreshStatus();
    } catch {
      setErrorMsg('Không thể kết nối tới máy chủ. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const handleExecuteDraw = async () => {
    if (!verifiedInfo) {
      return;
    }

    setErrorMsg(null);
    const isFirstTimeAnimation = !verifiedInfo.alreadyDrawn;
    if (isFirstTimeAnimation) {
      setStep('ANIMATING');
      playFestiveChime('drumroll');
    } else {
      setLoading(true);
    }

    const startTime = Date.now();
    try {
      const res = await fetch('/api/draw/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: verifiedInfo.participantName,
          employeeId: verifiedInfo.employeeId,
          code: directCode || undefined,
          alias: aliasInput.trim(),
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error || 'Không thể thực hiện bốc thăm.');
      }

      const data = body as DrawExecuteResponse;
      const elapsed = Date.now() - startTime;
      const waitRemaining = isFirstTimeAnimation ? Math.max(0, 2300 - elapsed) : 0;

      setTimeout(() => {
        playFestiveChime('reveal');
        setDrawResult(data);
        setHiddenResult(false);
        setShowBurst(true);
        setStep('RESULT');
        setLoading(false);
        onRefreshStatus();
        setTimeout(() => setShowBurst(false), 1200);
      }, waitRemaining);
    } catch (err) {
      setStep('CONFIRM_IDENTITY');
      setLoading(false);
      setErrorMsg(err instanceof Error ? err.message : 'Có lỗi xảy ra khi bốc thăm.');
    }
  };

  const resetToIdentityInput = () => {
    setStep('INPUT_IDENTITY');
    setVerifiedInfo(null);
    setDrawResult(null);
    setDirectCode('');
    setAliasInput('');
    setErrorMsg(null);
  };

  if (!eventStatus) {
    return (
      <div className="max-w-md mx-auto py-12 px-4 text-center">
        <div
          className={`h-44 rounded-2xl border animate-pulse flex items-center justify-center text-sm ${theme.cardBg} ${theme.cardBorder} ${theme.mutedText}`}
        >
          Đang tải...
        </div>
      </div>
    );
  }

  const status = eventStatus.status;
  const openCountdown = getCountdownBreakdown(eventStatus.openAt, serverNowMs);

  return (
    <div className="relative z-10 w-full flex-1 flex flex-col">
      <ChristmasFairyLights />

      <div className="max-w-lg w-full mx-auto px-4 py-3 sm:py-8 flex-1 flex flex-col justify-center">
        {/* Animated Art Deco Emerald & Gold Christmas Hero Header */}
        <ChristmasHeroHeader title={eventStatus.title} />

        {/* STATE: SETUP */}
        {status === 'SETUP' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3 }}
            className={`border rounded-2xl p-6 text-center shadow-lg ${theme.cardBg} ${theme.cardBorder}`}
          >
            <Clock className="w-10 h-10 mx-auto mb-3 text-amber-400 animate-pulse" />
            <h2 className={`text-lg font-bold mb-1 ${theme.headingText}`}>
              Đang chuẩn bị danh sách Giáng Sinh
            </h2>
            <p className={`text-sm ${theme.mutedText}`}>
              Vui lòng quay lại khi Ban Tổ Chức mở cổng bốc thăm.
            </p>
          </motion.div>
        )}

        {/* STATE: WAITING */}
        {status === 'WAITING' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3 }}
            className={`border rounded-2xl p-6 text-center shadow-lg space-y-5 ${theme.cardBg} ${theme.cardBorder}`}
          >
            <motion.div
              animate={{ rotate: [-5, 5, -5] }}
              transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
            >
              <Lock className="w-10 h-10 mx-auto text-red-400" />
            </motion.div>
            <div>
              <h2 className={`text-lg font-bold ${theme.headingText}`}>Chưa đến giờ mở bốc thăm</h2>
              <div className="mt-3 text-4xl font-extrabold font-mono tabular-nums text-amber-300">
                {openCountdown.formatted}
              </div>
            </div>
            <button
              disabled
              className="w-full py-3 px-5 rounded-xl bg-slate-800 text-slate-400 font-bold text-sm cursor-not-allowed"
            >
              Đang chờ mở cổng
            </button>
          </motion.div>
        )}

        {/* STATES: DRAWING / CLOSED / REVEALED */}
        {status !== 'SETUP' && status !== 'WAITING' && (
          <div className="space-y-4">
            <AnimatePresence mode="wait">
              {/* STEP 1: ART DECO EMERALD & GOLD IDENTITY PASS */}
              {step === 'INPUT_IDENTITY' && (
                <motion.div
                  key="step-input"
                  initial={{ opacity: 0, y: 14, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -12, scale: 0.98 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/40 bg-[radial-gradient(ellipse_at_top,#0C3236_0%,#071B24_62%,#041118_100%)] p-5 sm:p-6 shadow-[0_18px_45px_-12px_rgba(0,0,0,0.78)]"
                >
                  {/* Inset Art-Deco Hairline Frame & Golden Corner Diamonds */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-2 rounded-xl border border-[#D4AF37]/20"
                  />
                  <span aria-hidden="true" className="pointer-events-none absolute top-1.5 left-1.5 w-1.5 h-1.5 rotate-45 bg-[#D4AF37]/75" />
                  <span aria-hidden="true" className="pointer-events-none absolute top-1.5 right-1.5 w-1.5 h-1.5 rotate-45 bg-[#D4AF37]/75" />
                  <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 left-1.5 w-1.5 h-1.5 rotate-45 bg-[#D4AF37]/75" />
                  <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 right-1.5 w-1.5 h-1.5 rotate-45 bg-[#D4AF37]/75" />

                  {/* Ornamental Card Header */}
                  <div className="relative z-10 flex items-center justify-center gap-2.5 mb-4">
                    <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#D4AF37]/50" />
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-festive-serif font-bold uppercase tracking-[0.16em] text-[#FDE68A]">
                      <Sparkles className="w-3.5 h-3.5 text-[#FBBF24]" />
                      <span>Phiếu Bốc Thăm Bí Mật</span>
                      <Sparkles className="w-3.5 h-3.5 text-[#FBBF24]" />
                    </span>
                    <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#D4AF37]/50" />
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleVerifyIdentity();
                    }}
                    className="relative z-10 space-y-3.5 sm:space-y-4"
                  >
                    <div>
                      <label
                        htmlFor="participant-name-input"
                        className="block text-xs font-semibold text-[#FDE68A]/90 mb-1.5 tracking-wide"
                      >
                        Họ và tên
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-[#D4AF37]/85 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="participant-name-input"
                          type="text"
                          value={participantName}
                          onChange={(e) => setParticipantName(e.target.value)}
                          placeholder="Nhập đúng họ và tên của bạn"
                          autoComplete="off"
                          className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl border border-[#D4AF37]/30 hover:border-[#D4AF37]/55 bg-[#04131A]/90 text-base font-medium text-[#FFFBEB] placeholder:text-slate-400/65 placeholder:font-normal focus:outline-none focus:border-[#FBBF24] focus:ring-2 focus:ring-[#FBBF24]/25 transition-all"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="employee-id-input"
                        className="block text-xs font-semibold text-[#FDE68A]/90 mb-1.5 tracking-wide"
                      >
                        Mã nhân viên
                      </label>
                      <div className="relative">
                        <IdCard className="w-4 h-4 text-[#D4AF37]/85 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="employee-id-input"
                          type="text"
                          value={employeeId}
                          onChange={(e) => setEmployeeId(e.target.value.replace(/\s+/g, ''))}
                          autoComplete="off"
                          className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl border border-[#D4AF37]/30 hover:border-[#D4AF37]/55 bg-[#04131A]/90 text-base font-medium tracking-wide text-[#FFFBEB] placeholder:text-slate-400/65 placeholder:font-normal placeholder:tracking-normal focus:outline-none focus:border-[#FBBF24] focus:ring-2 focus:ring-[#FBBF24]/25 transition-all"
                        />
                      </div>
                    </div>

                    {errorMsg && (
                      <motion.div
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: [0, -6, 6, -4, 4, 0] }}
                        transition={{ duration: 0.35 }}
                        className="p-3 rounded-xl bg-red-950/80 border border-red-700 text-red-200 text-xs font-medium flex items-start gap-2"
                      >
                        <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                        <span>{errorMsg}</span>
                      </motion.div>
                    )}

                    <motion.button
                      whileHover={{ scale: 1.015 }}
                      whileTap={{ scale: 0.98 }}
                      type="submit"
                      disabled={loading || !participantName.trim() || !employeeId.trim()}
                      className="relative overflow-hidden w-full py-3.5 px-6 rounded-xl font-bold text-base text-[#FFFBEB] border border-[#FDE68A]/45 bg-gradient-to-r from-[#991B1B] via-[#DC2626] to-[#991B1B] shadow-[0_8px_24px_-4px_rgba(185,28,28,0.65)] flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      {!loading && participantName.trim() && employeeId.trim() && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-amber-200/25 to-transparent animate-gold-sheen"
                        />
                      )}
                      <Gift className="w-4 h-4 text-[#FDE68A]" />
                      <span>{loading ? 'Đang đối chiếu...' : 'Mở khóa bốc thăm'}</span>
                    </motion.button>
                  </form>
                </motion.div>
              )}

              {/* STEP 2: ANONYMOUS SECRET SANTA TICKET & OPTIONAL ALIAS */}
              {step === 'CONFIRM_IDENTITY' && verifiedInfo && (
                <motion.div
                  key="step-confirm"
                  initial={{ opacity: 0, y: 14, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -12, scale: 0.97 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/45 bg-[radial-gradient(ellipse_at_top,#0E3A3D_0%,#071B24_62%,#041118_100%)] p-5 sm:p-6 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.85)] space-y-5"
                >
                  {/* Inset Art-Deco Hairline Frame & Golden Corner Diamonds */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-2 rounded-xl border border-[#D4AF37]/25"
                  />
                  <span aria-hidden="true" className="pointer-events-none absolute top-1.5 left-1.5 w-1.5 h-1.5 rotate-45 bg-[#D4AF37]/80" />
                  <span aria-hidden="true" className="pointer-events-none absolute top-1.5 right-1.5 w-1.5 h-1.5 rotate-45 bg-[#D4AF37]/80" />
                  <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 left-1.5 w-1.5 h-1.5 rotate-45 bg-[#D4AF37]/80" />
                  <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 right-1.5 w-1.5 h-1.5 rotate-45 bg-[#D4AF37]/80" />

                  {/* Mysterious Secret Santa Crest (No Full Real Name Exposed) */}
                  <div className="relative z-10 text-center space-y-2.5 pt-1">
                    <div className="relative inline-flex items-center justify-center">
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
                        className="absolute w-16 h-16 rounded-full border border-dashed border-[#D4AF37]/50"
                      />
                      <motion.div
                        initial={{ scale: 0.65, rotate: -8 }}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{ type: 'spring', stiffness: 300, damping: 18 }}
                        className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#B91C1C] to-[#7F1D1D] border border-[#FDE68A]/55 flex items-center justify-center text-[#FDE68A] shadow-[0_8px_20px_rgba(185,28,28,0.5)]"
                      >
                        <Sparkles className="w-6 h-6" />
                      </motion.div>
                    </div>

                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#D4AF37]">
                        Xác thực hợp lệ · Bảo mật danh tính
                      </div>
                      <h2 className="mt-1 font-festive-serif text-xl sm:text-2xl font-bold bg-gradient-to-b from-[#FFFBEB] via-[#FDE68A] to-[#D4AF37] bg-clip-text text-transparent">
                        Vé Trao Quà Bí Mật Đã Sẵn Sàng
                      </h2>
                      <p className="mt-1 text-xs text-slate-300/85">
                        Danh tính thật của bạn được giữ kín tuyệt đối khi trao quà
                      </p>
                    </div>
                  </div>

                  {!verifiedInfo.canDrawNow ? (
                    <div className="relative z-10 p-4 rounded-xl bg-red-950/75 border border-red-700/80 text-center space-y-3">
                      <p className="text-xs font-semibold text-red-200">
                        Hệ thống đã đóng lượt bốc mới.
                      </p>
                      <button
                        type="button"
                        onClick={resetToIdentityInput}
                        className="px-4 py-2 text-xs font-semibold text-white bg-slate-800 border border-slate-600 rounded-lg cursor-pointer"
                      >
                        Quay lại
                      </button>
                    </div>
                  ) : (
                    <div className="relative z-10 space-y-4">
                      {/* Optional Anonymous Nickname / Alias Card */}
                      <div className="p-4 rounded-xl border border-[#D4AF37]/30 bg-[#04131A]/85 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="secret-alias-input"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FDE68A]"
                          >
                            <Wand2 className="w-3.5 h-3.5 text-[#FBBF24]" />
                            <span>Biệt danh ẩn danh khi trao quà (tuỳ chọn)</span>
                          </label>
                        </div>

                        <input
                          id="secret-alias-input"
                          type="text"
                          maxLength={40}
                          value={aliasInput}
                          onChange={(e) => setAliasInput(e.target.value)}
                          placeholder="VD: Ông Già Noel Bí Ẩn (bỏ trống nếu không cần)"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4AF37]/30 hover:border-[#D4AF37]/55 bg-[#071D26] text-sm font-medium text-[#FFFBEB] placeholder:text-slate-400/65 focus:outline-none focus:border-[#FBBF24] focus:ring-2 focus:ring-[#FBBF24]/25 transition-all"
                        />

                        <div className="flex flex-wrap gap-1.5">
                          {FESTIVE_ALIAS_SUGGESTIONS.map((suggestion) => {
                            const selected = aliasInput.trim() === suggestion;
                            return (
                              <button
                                key={suggestion}
                                type="button"
                                onClick={() => setAliasInput(selected ? '' : suggestion)}
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                                  selected
                                    ? 'bg-[#D4AF37]/25 border-[#FBBF24] text-[#FFFBEB]'
                                    : 'bg-[#0A252E] border-[#D4AF37]/25 text-slate-300 hover:border-[#D4AF37]/60 hover:text-[#FDE68A]'
                                }`}
                              >
                                {suggestion}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {errorMsg && (
                        <div className="p-3 rounded-xl bg-red-950/80 border border-red-700 text-red-200 text-xs font-medium">
                          {errorMsg}
                        </div>
                      )}

                      <motion.button
                        whileHover={{ scale: 1.015 }}
                        whileTap={{ scale: 0.98 }}
                        type="button"
                        onClick={handleExecuteDraw}
                        disabled={loading}
                        className="relative overflow-hidden w-full py-3.5 px-6 rounded-xl font-bold text-base text-[#FFFBEB] border border-[#FDE68A]/50 bg-gradient-to-r from-[#991B1B] via-[#DC2626] to-[#991B1B] shadow-[0_8px_26px_-4px_rgba(185,28,28,0.7)] flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        {!loading && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-amber-200/25 to-transparent animate-gold-sheen"
                          />
                        )}
                        <Gift className="w-5 h-5 text-[#FDE68A]" />
                        <span>
                          {verifiedInfo.alreadyDrawn ? 'Xem lại kết quả của tôi' : 'Mở hộp quà Giáng Sinh'}
                        </span>
                      </motion.button>

                      <div className="text-center">
                        <button
                          type="button"
                          onClick={resetToIdentityInput}
                          className="text-xs text-slate-300/80 hover:text-[#FDE68A] underline cursor-pointer transition-colors"
                        >
                          Nhập lại thông tin khác
                        </button>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}

              {/* STEP 3: ANIMATED CHRISTMAS GIFT SHAKING & OPENING */}
              {step === 'ANIMATING' && (
                <motion.div
                  key="step-animating"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.06 }}
                  transition={{ duration: 0.25 }}
                  className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/45 bg-[radial-gradient(ellipse_at_top,#0E3A3D_0%,#071B24_62%,#041118_100%)] p-10 text-center shadow-[0_20px_50px_-12px_rgba(0,0,0,0.85)]"
                >
                  <div className="relative inline-flex items-center justify-center mb-5">
                    {/* Orbiting golden ring */}
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 2.2, repeat: Infinity, ease: 'linear' }}
                      className="absolute w-28 h-28 rounded-full border-2 border-dashed border-[#D4AF37]/70"
                    />
                    <motion.div
                      animate={{
                        rotate: [0, -12, 12, -10, 10, 0],
                        scale: [1, 1.08, 1.04, 1.12, 1],
                      }}
                      transition={{ duration: 0.75, repeat: Infinity, ease: 'easeInOut' }}
                      className="w-20 h-20 rounded-3xl bg-gradient-to-br from-red-500 to-red-700 text-amber-200 flex items-center justify-center shadow-lg shadow-red-950/60 border border-[#FDE68A]/50"
                    >
                      <Gift className="w-10 h-10" />
                    </motion.div>
                  </div>
                  <h2 className="font-festive-serif text-xl font-bold mb-1 text-[#FDE68A]">
                    Đang mở hộp quà bí mật...
                  </h2>
                  <p className="text-xs text-slate-300/85">
                    Ông già Noel đang chọn người nhận dành cho bạn
                  </p>
                </motion.div>
              )}

              {/* STEP 4: CELEBRATORY CHRISTMAS RESULT CARD */}
              {step === 'RESULT' && drawResult && (
                <motion.div
                  key="step-result"
                  initial={{ opacity: 0, scale: 0.92, y: 16 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                  className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/45 bg-[radial-gradient(ellipse_at_top,#0C3236_0%,#071B24_62%,#041118_100%)] p-5 sm:p-6 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.85)] space-y-5"
                >
                  {showBurst && <FestiveBurst />}

                  <div className="relative z-10 flex items-center justify-between gap-2 pb-3 border-b border-[#D4AF37]/25">
                    <div className="text-xs font-semibold flex items-center gap-1.5 text-[#FDE68A] min-w-0">
                      <Sparkles className="w-4 h-4 shrink-0 text-[#FBBF24]" />
                      <span className="truncate">
                        {drawResult.giverAlias
                          ? `Mật danh: ${drawResult.giverAlias}`
                          : 'Phiếu Trao Quà Bí Mật'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setHiddenResult((prev) => !prev)}
                      className="px-3 py-1.5 rounded-lg border border-[#D4AF37]/30 bg-[#04131A]/90 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 text-slate-100 hover:border-[#FBBF24]/60 transition-colors"
                    >
                      {hiddenResult ? (
                        <>
                          <Eye className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Hiện kết quả</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5 text-red-400" />
                          <span>Ẩn kết quả</span>
                        </>
                      )}
                    </button>
                  </div>

                  {hiddenResult ? (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="relative z-10 py-10 px-4 rounded-xl border border-[#D4AF37]/25 bg-[#04131A]/80 text-center space-y-2"
                    >
                      <EyeOff className="w-8 h-8 mx-auto text-slate-400" />
                      <div className="text-sm font-bold text-slate-200">Kết quả đang được ẩn</div>
                    </motion.div>
                  ) : (
                    <div className="relative z-10 space-y-3">
                      <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.08, duration: 0.35 }}
                        className="p-5 rounded-xl border border-[#D4AF37]/30 bg-[#04131A]/85 text-center"
                      >
                        <div className="text-xs font-semibold mb-1 text-slate-300">
                          Người bạn sẽ tặng quà Giáng Sinh
                        </div>
                        <div className="text-2xl sm:text-3xl font-extrabold break-words text-[#FFFBEB]">
                          {drawResult.receiverName}
                        </div>
                      </motion.div>

                      <motion.div
                        initial={{ opacity: 0, scale: 0.88 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.18, type: 'spring', stiffness: 300, damping: 18 }}
                        className={`p-5 rounded-xl border text-center ${theme.accentSurface} ${theme.accentBorder}`}
                      >
                        <div className={`text-xs font-semibold mb-1 ${theme.accentText}`}>
                          Số quà cần dán lên hộp quà
                        </div>
                        <div className="text-3xl sm:text-4xl font-extrabold font-mono tabular-nums text-amber-300">
                          QUÀ SỐ {drawResult.giftNumberFormatted}
                        </div>
                      </motion.div>
                    </div>
                  )}

                  {(drawResult.budget || drawResult.handoverInfo || drawResult.notes) && (
                    <div className="relative z-10 p-4 rounded-xl border border-[#D4AF37]/25 bg-[#04131A]/80 space-y-2 text-xs text-slate-200">
                      {drawResult.budget && (
                        <div className="flex items-start gap-2">
                          <Wallet className="w-3.5 h-3.5 shrink-0 mt-0.5 text-red-400" />
                          <span><strong>Ngân sách:</strong> {drawResult.budget}</span>
                        </div>
                      )}
                      {drawResult.handoverInfo && (
                        <div className="flex items-start gap-2">
                          <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-400" />
                          <span><strong>Nộp quà:</strong> {drawResult.handoverInfo}</span>
                        </div>
                      )}
                      {drawResult.notes && (
                        <div className="flex items-start gap-2">
                          <FileText className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
                          <span><strong>Ghi chú:</strong> {drawResult.notes}</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="relative z-10 flex items-center justify-between gap-2 pt-1 text-xs">
                    <span className="text-slate-300/80">Giữ bí mật, không chia sẻ ảnh chụp màn hình nhé!</span>
                    <button
                      type="button"
                      onClick={resetToIdentityInput}
                      className="font-semibold flex items-center gap-1 shrink-0 cursor-pointer hover:underline text-[#FDE68A]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Thoát</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
};

