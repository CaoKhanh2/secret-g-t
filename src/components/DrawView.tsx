import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Clock,
  Gift,
  IdCard,
  Lock,
  ShieldAlert,
  User,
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
  CardSnowCap,
  CardStringLights,
  useChristmasAtmosphere,
} from './ChristmasAtmosphere.tsx';
import {
  ChristmasHeroHeader,
  GiftBoxUnboxingStage,
} from './NoelDecorations.tsx';
import {
  NoelDoorOpeningOverlay,
  NoelHouseScene,
} from './NoelHouseExperience.tsx';
import { SecretSantaResultCard } from './SecretSantaResultCard.tsx';

interface DrawViewProps {
  eventStatus: PublicEventStatusResponse | null;
  serverNowMs: number;
  initialCode: string;
  onRefreshStatus: () => void;
}

type DrawStep = 'INPUT_IDENTITY' | 'CONFIRM_IDENTITY' | 'ANIMATING' | 'RESULT';

const DEVICE_TOKEN_STORAGE_KEY = 'ss_device_token_v1';

function getOrCreateDeviceToken(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_TOKEN_STORAGE_KEY);
    if (existing && existing.length >= 16) {
      return existing;
    }
    const bytes = new Uint8Array(24);
    window.crypto.getRandomValues(bytes);
    const token = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    window.localStorage.setItem(DEVICE_TOKEN_STORAGE_KEY, token);
    return token;
  } catch {
    return '';
  }
}

export const DrawView: React.FC<DrawViewProps> = ({
  eventStatus,
  serverNowMs,
  initialCode,
  onRefreshStatus,
}) => {
  const { triggerZeroCelebration } = useChristmasAtmosphere();
  const [deviceToken] = useState<string>(() => getOrCreateDeviceToken());
  const [checkingDeviceLock, setCheckingDeviceLock] = useState<boolean>(!initialCode);
  const [participantName, setParticipantName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [directCode, setDirectCode] = useState(initialCode.toUpperCase());
  const [step, setStep] = useState<DrawStep>('INPUT_IDENTITY');
  const [verifiedInfo, setVerifiedInfo] = useState<DrawVerifyResponse | null>(null);
  const [aliasInput, setAliasInput] = useState('');
  const [drawResult, setDrawResult] = useState<DrawExecuteResponse | null>(null);
  const [hiddenResult, setHiddenResult] = useState(false);
  const [showBurst, setShowBurst] = useState(false);
  const [unlockBurstId, setUnlockBurstId] = useState(0);
  const [enteringHouse, setEnteringHouse] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const openCountdown = getCountdownBreakdown(eventStatus?.openAt ?? null, serverNowMs);
  const revealCountdown = getCountdownBreakdown(eventStatus?.revealAt ?? null, serverNowMs);
  const prevOpenExpiredRef = useRef<boolean>(openCountdown.expired);

  // Celebrate when WAITING countdown reaches 00:00:00
  useEffect(() => {
    if (eventStatus?.status === 'WAITING') {
      if (openCountdown.expired && !prevOpenExpiredRef.current) {
        triggerZeroCelebration();
      }
      prevOpenExpiredRef.current = openCountdown.expired;
    } else {
      prevOpenExpiredRef.current = true;
    }
  }, [eventStatus?.status, openCountdown.expired, triggerZeroCelebration]);

  useEffect(() => {
    if (initialCode) {
      setCheckingDeviceLock(false);
      const normalized = initialCode.trim().toUpperCase();
      setDirectCode(normalized);
      handleVerifyIdentity({ code: normalized });
      return;
    }

    if (!deviceToken) {
      setCheckingDeviceLock(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/draw/device-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceToken }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          locked?: boolean;
          result?: DrawExecuteResponse;
        };
        if (!cancelled && data.locked && data.result) {
          setDrawResult(data.result);
          setStep('RESULT');
        }
      } catch {
        // Ignore network error during initial lock check
      } finally {
        if (!cancelled) {
          setCheckingDeviceLock(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode, deviceToken]);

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

    // Emit 26 four-point cream/pale-gold sparkle stars from the StarLogo
    const burstStart = Date.now();
    if (!override?.code) {
      setUnlockBurstId((n) => n + 1);
    }

    setLoading(true);
    try {
      const res = await fetch('/api/draw/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          payloadCode
            ? { code: payloadCode, deviceToken }
            : { name: cleanName, employeeId: cleanEmpId, deviceToken }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Họ tên hoặc Mã nhân viên không đúng với danh sách.');
        return;
      }

      if (!override?.code) {
        const elapsed = Date.now() - burstStart;
        if (elapsed < 360) {
          await new Promise((resolve) => window.setTimeout(resolve, 360 - elapsed));
        }
      }

      const verified = data as DrawVerifyResponse;
      setVerifiedInfo(verified);
      setParticipantName(verified.participantName);
      setEmployeeId(verified.employeeId);
      setAliasInput(verified.alias || '');
      onRefreshStatus();

      if (verified.canDrawNow) {
        // Brief pause so user catches the 4-point star burst before 3D door walk-through
        playFestiveChime('door');
        setEnteringHouse(true);
        setStep('CONFIRM_IDENTITY');
        window.setTimeout(() => {
          setEnteringHouse(false);
        }, 1950);
      } else {
        setEnteringHouse(false);
        setStep('CONFIRM_IDENTITY');
      }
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
    setStep('ANIMATING');
    playFestiveChime('drumroll');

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
          deviceToken,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error || 'Không thể thực hiện bốc thăm.');
      }

      const data = body as DrawExecuteResponse;
      const elapsed = Date.now() - startTime;
      const waitRemaining = Math.max(0, 1500 - elapsed);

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
    setEnteringHouse(false);
    setVerifiedInfo(null);
    setDrawResult(null);
    setDirectCode('');
    setAliasInput('');
    setErrorMsg(null);
  };

  if (!eventStatus || checkingDeviceLock) {
    return (
      <div className="max-w-md mx-auto py-12 px-4 text-center">
        <div className="h-44 rounded-[24px] border border-white/[0.08] bg-[#0B2A24]/75 backdrop-blur-xl animate-pulse flex items-center justify-center text-sm text-[#FFF6E0]/75">
          Đang tải...
        </div>
      </div>
    );
  }

  const status = eventStatus.status;
  const isInsideNoelHouse = step === 'CONFIRM_IDENTITY' && Boolean(verifiedInfo?.canDrawNow);

  return (
    <div className="relative z-10 w-full flex-1 flex flex-col">
      {/* Cinematic 3D Double Door Opening & Camera Glide into the Noel House */}
      <AnimatePresence>
        {enteringHouse && (
          <NoelDoorOpeningOverlay
            participantName={verifiedInfo?.participantName}
            drawnCount={eventStatus.drawnCount}
          />
        )}
      </AnimatePresence>

      {/* Warm Hearth Ambient Glow When Inside the Noel House */}
      {isInsideNoelHouse && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 opacity-55"
          style={{
            background:
              'radial-gradient(ellipse at 50% 25%, rgba(180,83,9,0.2) 0%, rgba(127,29,29,0.1) 42%, transparent 72%)',
          }}
        />
      )}

      <div
        className={`${
          isInsideNoelHouse ? 'max-w-2xl' : 'max-w-lg'
        } w-full mx-auto px-4 py-4 sm:py-6 flex-1 flex flex-col justify-center relative z-10 transition-[max-width] duration-300`}
      >
        {/* Frosted Christmas Tree & Gift Boxes Banner (Shown outside before entering house) */}
        {step === 'INPUT_IDENTITY' && (
          <ChristmasHeroHeader title={eventStatus.title} burstId={unlockBurstId} />
        )}

        {/* STATE: SETUP */}
        {status === 'SETUP' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3 }}
            className="relative overflow-hidden rounded-[24px] border border-white/[0.08] bg-[#06151B]/86 backdrop-blur-xl px-6 py-6 text-center shadow-[0_14px_36px_-14px_rgba(0,0,0,0.68)]"
          >
            <Clock className="w-10 h-10 mx-auto mb-3 text-[#FFE9A8] animate-pulse" />
            <h2 className="text-lg font-bold mb-1 text-[#FFF6E0]">
              Đang chuẩn bị danh sách Giáng Sinh
            </h2>
            <p className="text-sm text-[#FFF6E0]/75">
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
            className="relative overflow-hidden rounded-[24px] border border-white/[0.08] bg-[#06151B]/86 backdrop-blur-xl px-6 py-6 text-center shadow-[0_14px_36px_-14px_rgba(0,0,0,0.68)] space-y-5"
          >
            <motion.div
              animate={{ rotate: [-5, 5, -5] }}
              transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
            >
              <Lock className="w-10 h-10 mx-auto text-[#FF5A5A]" />
            </motion.div>
            <div>
              <h2 className="text-lg font-bold text-[#FFF6E0]">Chưa đến giờ mở bốc thăm</h2>
              <div className="mt-3 text-4xl font-extrabold font-mono tabular-nums text-[#FFE9A8]">
                {openCountdown.formatted}
              </div>
            </div>
            <button
              disabled
              className="w-full py-3 px-5 rounded-xl bg-white/[0.06] border border-white/[0.08] text-[#FFF6E0]/55 font-bold text-sm cursor-not-allowed"
            >
              Đang chờ mở cổng
            </button>
          </motion.div>
        )}

        {/* STATES: DRAWING / CLOSED / REVEALED */}
        {status !== 'SETUP' && status !== 'WAITING' && (
          <div className="space-y-4">
            <AnimatePresence mode="wait">
              {/* STEP 1: CLEAN DARK FROSTED ACTION FORM (NO SNOW, NO LIGHTS, NO GLOWING STAR) */}
              {step === 'INPUT_IDENTITY' && (
                <motion.div
                  key="step-input"
                  initial={{ opacity: 0, y: 14, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -12, scale: 0.98 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="relative overflow-hidden rounded-[24px] border border-white/[0.08] bg-[#06151B]/86 backdrop-blur-xl px-5 pt-6 pb-6 sm:px-6 sm:pt-6 sm:pb-6 shadow-[0_14px_36px_-14px_rgba(0,0,0,0.68)]"
                >
                  {/* Clean Title with Static 15px Star Icon (No Glow, No Halo) */}
                  <div className="relative z-10 flex items-center justify-center gap-1.5 mb-5 text-center">
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 100 100"
                      xmlns="http://www.w3.org/2000/svg"
                      aria-hidden="true"
                      className="shrink-0"
                    >
                      <polygon
                        fill="#FFE9A8"
                        points="50,6 61.2,35.6 93,36.8 67.8,56.2 76.5,87 50,69.2 23.5,87 32.2,56.2 7,36.8 38.8,35.6"
                      />
                    </svg>
                    <span className="text-[11px] font-festive-serif font-bold uppercase tracking-[0.18em] text-[#FFE9A8]">
                      Phiếu Bốc Thăm Bí Mật
                    </span>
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
                        className="block text-xs font-semibold text-[#FFF6E0]/90 mb-1.5 tracking-wide"
                      >
                        Họ và tên
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-[#FFE9A8]/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="participant-name-input"
                          type="text"
                          value={participantName}
                          onChange={(e) => setParticipantName(e.target.value)}
                          autoComplete="off"
                          className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl border border-white/[0.1] hover:border-white/[0.2] bg-black/28 backdrop-blur-md text-base font-medium text-[#FFF6E0] placeholder:text-[#FFF6E0]/45 placeholder:font-normal focus:outline-none focus:border-white/30 focus:ring-2 focus:ring-[#FFE9A8]/20 transition-all"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="employee-id-input"
                        className="block text-xs font-semibold text-[#FFF6E0]/90 mb-1.5 tracking-wide"
                      >
                        Mã nhân viên
                      </label>
                      <div className="relative">
                        <IdCard className="w-4 h-4 text-[#FFE9A8]/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="employee-id-input"
                          type="text"
                          value={employeeId}
                          onChange={(e) => setEmployeeId(e.target.value.replace(/\s+/g, ''))}
                          autoComplete="off"
                          className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl border border-white/[0.1] hover:border-white/[0.2] bg-black/28 backdrop-blur-md text-base font-medium tracking-wide text-[#FFF6E0] placeholder:text-[#FFF6E0]/45 placeholder:font-normal placeholder:tracking-normal focus:outline-none focus:border-white/30 focus:ring-2 focus:ring-[#FFE9A8]/20 transition-all"
                        />
                      </div>
                    </div>

                    {errorMsg && (
                      <motion.div
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: [0, -6, 6, -4, 4, 0] }}
                        transition={{ duration: 0.35 }}
                        className="p-3 rounded-xl bg-red-950/75 border border-red-400/25 text-red-100 text-xs font-medium flex items-start gap-2"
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
                      className="relative overflow-hidden w-full py-3.5 px-6 rounded-xl font-bold text-base text-[#FFF6E0] border border-white/[0.12] bg-gradient-to-r from-[#8E1B22] via-[#B91C1C] to-[#8E1B22] shadow-[0_10px_26px_-6px_rgba(185,28,28,0.65)] flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      {!loading && participantName.trim() && employeeId.trim() && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-amber-100/20 to-transparent animate-gold-sheen"
                        />
                      )}
                      <Gift className="w-4 h-4 text-[#FFE9A8]" />
                      <span>{loading ? 'Đang đối chiếu...' : 'Mở khóa bốc thăm'}</span>
                    </motion.button>
                  </form>
                </motion.div>
              )}

              {/* STEP 2: INSIDE THE COZY NOEL HOUSE — CHRISTMAS TREE + DYNAMIC GIFT BOXES + DRAW TICKET */}
              {step === 'CONFIRM_IDENTITY' && verifiedInfo && (
                <motion.div
                  key="step-confirm"
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, y: -12, scale: 0.97 }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-4"
                >
                  {/* Cozy 3D Christmas House Interior (only when participant can draw and after 3D door walk-through completes) */}
                  {!enteringHouse && verifiedInfo.canDrawNow && (
                    <NoelHouseScene
                      drawnCount={eventStatus.drawnCount}
                      totalParticipants={eventStatus.totalParticipants}
                      title={eventStatus.title}
                    />
                  )}

                  {!verifiedInfo.canDrawNow ? (
                    <div className="relative overflow-hidden rounded-[24px] border border-white/[0.08] bg-[radial-gradient(ellipse_at_top,rgba(18,64,55,0.82)_0%,rgba(11,42,36,0.88)_60%,rgba(7,27,23,0.92)_100%)] backdrop-blur-xl px-5 pt-10 pb-6 sm:px-6 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.1)] space-y-4">
                      <CardSnowCap />
                      <CardStringLights />
                      <div className="relative z-10 text-center space-y-2">
                        <div className="inline-flex w-11 h-11 rounded-2xl border border-white/[0.08] bg-black/25 text-[#FFE9A8] items-center justify-center">
                          <Lock className="w-5 h-5" />
                        </div>
                        <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#FFE9A8]">
                          {verifiedInfo.status === 'REVEALED'
                            ? 'Đã qua giờ công bố kết quả'
                            : 'Sự kiện đã đóng'}
                        </div>
                        <h2 className="font-festive-serif text-xl font-bold text-[#FFF6E0]">
                          Không thể mở lượt bốc mới
                        </h2>
                      </div>

                      <div className="relative z-10 p-4 rounded-xl bg-red-950/70 border border-red-400/20 text-center space-y-3">
                        <p className="text-xs font-semibold text-red-100 leading-relaxed">
                          {verifiedInfo.status === 'REVEALED'
                            ? 'Đã qua giờ công bố kết quả. Vui lòng liên hệ Ban Tổ Chức.'
                            : 'Hệ thống đã đóng lượt bốc mới.'}
                        </p>
                        <button
                          type="button"
                          onClick={resetToIdentityInput}
                          className="px-4 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/15 border border-white/10 rounded-lg cursor-pointer transition-colors"
                        >
                          Quay lại
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="relative overflow-hidden rounded-[24px] border border-white/[0.08] bg-[radial-gradient(ellipse_at_top,rgba(18,64,55,0.82)_0%,rgba(11,42,36,0.88)_60%,rgba(7,27,23,0.92)_100%)] backdrop-blur-xl px-4 pt-9 pb-4 sm:px-5 sm:pt-9 sm:pb-4 shadow-[0_20px_50px_-14px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.1)] space-y-3">
                      <CardSnowCap />
                      <CardStringLights />
                      <div className="relative z-10 space-y-1.5">
                        <label
                          htmlFor="secret-alias-input"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FFF6E0]/90"
                        >
                          <Wand2 className="w-3.5 h-3.5 text-[#FFE9A8]" />
                          <span>Biệt danh ẩn danh khi trao quà (tuỳ chọn)</span>
                        </label>

                        <input
                          id="secret-alias-input"
                          type="text"
                          maxLength={40}
                          value={aliasInput}
                          onChange={(e) => setAliasInput(e.target.value)}
                          placeholder="Bỏ trống nếu không cần"
                          className="w-full px-3.5 py-2 rounded-xl border border-white/[0.1] hover:border-white/[0.2] bg-black/25 text-sm font-medium text-[#FFF6E0] placeholder:text-[#FFF6E0]/45 focus:outline-none focus:border-white/30 focus:ring-2 focus:ring-[#FFE9A8]/20 transition-all"
                        />
                      </div>

                      {errorMsg && (
                        <div className="relative z-10 p-2.5 rounded-xl bg-red-950/75 border border-red-400/25 text-red-100 text-xs font-medium">
                          {errorMsg}
                        </div>
                      )}

                      <div className="relative z-10 flex flex-col sm:flex-row items-center gap-2.5">
                        <motion.button
                          whileHover={{ scale: 1.012 }}
                          whileTap={{ scale: 0.985 }}
                          type="button"
                          onClick={handleExecuteDraw}
                          disabled={loading}
                          className="relative overflow-hidden w-full sm:flex-1 py-2.5 px-5 rounded-xl font-bold text-sm sm:text-base text-[#FFF6E0] border border-white/[0.12] bg-gradient-to-r from-[#8E1B22] via-[#B91C1C] to-[#8E1B22] shadow-[0_8px_22px_-4px_rgba(153,27,27,0.65)] flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          {!loading && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-amber-200/20 to-transparent animate-gold-sheen"
                            />
                          )}
                          <Gift className="w-4 h-4 text-[#FFE9A8]" />
                          <span>
                            {verifiedInfo.alreadyDrawn ? 'Xem lại kết quả của tôi' : 'Mở hộp quà Giáng Sinh'}
                          </span>
                        </motion.button>

                        <button
                          type="button"
                          onClick={resetToIdentityInput}
                          className="text-xs text-[#FFF6E0]/75 hover:text-[#FFE9A8] underline underline-offset-2 shrink-0 cursor-pointer transition-colors py-1"
                        >
                          Nhập lại thông tin khác
                        </button>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}

              {/* STEP 3: 1.5-SECOND 3D GIFT BOX UNBOXING & RISING CARD CEREMONY */}
              {step === 'ANIMATING' && <GiftBoxUnboxingStage />}

              {/* STEP 4: GLASSMORPHISM FLIPPABLE 3D SECRET SANTA CARD WITH GLOWING CRYSTAL STAR */}
              {step === 'RESULT' && drawResult && (
                <SecretSantaResultCard
                  drawResult={drawResult}
                  hiddenResult={hiddenResult}
                  onToggleFlip={() => {
                    playFestiveChime('tick');
                    setHiddenResult((prev) => !prev);
                  }}
                  showBurst={showBurst}
                  status={status}
                  revealAt={eventStatus.revealAt}
                  revealCountdown={revealCountdown}
                />
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
};
