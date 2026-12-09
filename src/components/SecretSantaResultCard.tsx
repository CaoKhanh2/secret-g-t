import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { FileText, Lock, MapPin, RefreshCw, Wallet } from 'lucide-react';
import type { DrawExecuteResponse, EventStatus } from '../shared/types.ts';
import { formatVNDateTime } from '../utils/time.ts';
import {
  CardSnowCap,
  CardStringLights,
  StarSparkleBurst,
  useChristmasAtmosphere,
} from './ChristmasAtmosphere.tsx';
import { FestiveBurst } from './NoelDecorations.tsx';
import { StarLogo } from './StarLogo.tsx';

// ============================================================================
// 2-SIDED FLIPPABLE SECRET SANTA RESULT CARD (GLASSMORPHISM + GLOBAL ATMOSPHERE)
// ============================================================================
interface SecretSantaResultCardProps {
  drawResult: DrawExecuteResponse;
  hiddenResult: boolean;
  onToggleFlip: () => void;
  showBurst: boolean;
  status: EventStatus;
  revealAt: string | null;
  revealCountdown: {
    formatted: string;
    expired: boolean;
  };
}

export const SecretSantaResultCard: React.FC<SecretSantaResultCardProps> = ({
  drawResult,
  hiddenResult,
  onToggleFlip,
  showBurst,
  status,
  revealAt,
  revealCountdown,
}) => {
  const { triggerZeroCelebration } = useChristmasAtmosphere();
  const [reducedMotion, setReducedMotion] = useState(false);
  const [flipSparkleId, setFlipSparkleId] = useState(0);
  const [zeroCelebration, setZeroCelebration] = useState(false);
  const prevExpiredRef = useRef(revealCountdown.expired || status === 'REVEALED');

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Trigger 3x snowfall (5s) & simultaneous 3-flash lights when countdown hits 00:00:00
  const isNowExpired = status === 'REVEALED' || revealCountdown.expired;
  useEffect(() => {
    if (isNowExpired && !prevExpiredRef.current) {
      setZeroCelebration(true);
      triggerZeroCelebration();
      const timer = window.setTimeout(() => setZeroCelebration(false), 5000);
      prevExpiredRef.current = true;
      return () => window.clearTimeout(timer);
    }
    prevExpiredRef.current = isNowExpired;
  }, [isNowExpired, triggerZeroCelebration]);

  const handleFlip = () => {
    setFlipSparkleId((n) => n + 1);
    onToggleFlip();
  };

  return (
    <motion.div
      key="step-result"
      initial={{ opacity: 0, scale: 0.92, y: 18 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 250, damping: 23 }}
      onClick={handleFlip}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleFlip();
        }
      }}
      aria-label={
        hiddenResult
          ? 'Mặt sau phong bì niêm phong đếm ngược giờ công bố. Chạm để lật xem lại thiệp kết quả.'
          : 'Thiệp Giáng Sinh kết quả bốc thăm. Chạm để lật sang mặt sau đếm ngược giờ công bố.'
      }
      className="relative z-10 cursor-pointer select-none [perspective:1200px] group"
    >
      {/* Soft Warm Ambient Halo Directly Behind Card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 rounded-[36px] blur-2xl opacity-70 transition-opacity duration-500"
        style={{
          background: hiddenResult
            ? 'radial-gradient(ellipse at 50% 42%, rgba(255,190,110,0.2) 0%, rgba(120,20,28,0.26) 48%, transparent 76%)'
            : 'radial-gradient(ellipse at 50% 42%, rgba(255,190,110,0.22) 0%, rgba(16,80,66,0.22) 48%, transparent 76%)',
        }}
      />

      {showBurst && !reducedMotion && <FestiveBurst />}

      <AnimatePresence mode="wait" initial={false}>
        {!hiddenResult ? (
          /* ================================================================
             FRONT FACE: DEEP PINE EMERALD GLASSMORPHISM SECRET SANTA CARD
             ================================================================ */
          <motion.div
            key="card-front"
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, rotateY: -90, scale: 0.96 }}
            animate={{ opacity: 1, rotateY: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, rotateY: 90, scale: 0.96 }}
            transition={{ duration: reducedMotion ? 0.16 : 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="relative overflow-hidden rounded-[24px] border border-white/[0.08] bg-[radial-gradient(ellipse_at_top,rgba(18,64,55,0.88)_0%,rgba(11,42,36,0.92)_56%,rgba(7,27,23,0.95)_100%)] backdrop-blur-xl px-4 pt-9 pb-5 sm:px-6 sm:pt-10 sm:pb-6 shadow-[0_28px_72px_-16px_rgba(0,0,0,0.82),0_10px_28px_-10px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.12)] space-y-4"
          >
            {/* Soft Uneven Snow Drift Cap & Draped Christmas String Lights */}
            <CardSnowCap />
            <CardStringLights />

            {/* Header */}
            <div className="relative z-10 flex items-center justify-between gap-2 pt-1 pb-3 border-b border-white/[0.08]">
              <div className="text-xs font-semibold flex items-center gap-2 text-[#FFF6E0] min-w-0">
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
                <span className="truncate">
                  {drawResult.giverAlias
                    ? `Mật danh: ${drawResult.giverAlias}`
                    : 'Thiệp Giáng Sinh Bí Mật'}
                </span>
              </div>

              <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-white/[0.08] bg-white/[0.06] hover:bg-white/[0.1] backdrop-blur-md text-[11px] font-semibold text-[#FFF6E0] shrink-0 transition-colors">
                <RefreshCw className="w-3 h-3 text-[#FFE9A8] group-hover:rotate-180 transition-transform duration-300" />
                <span>Chạm để lật thiệp</span>
              </div>
            </div>

            {/* Glowing Interactive StarLogo (80px) & 4-Point Sparkle Burst */}
            <div className="relative z-10 flex flex-col items-center text-center pt-1">
              <div className="relative flex items-center justify-center mb-1">
                <StarSparkleBurst burstId={flipSparkleId} />
                <div
                  className={`transition-transform duration-700 ${
                    zeroCelebration ? 'scale-115' : ''
                  }`}
                >
                  <StarLogo size={80} />
                </div>
              </div>
              <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#FFE9A8]">
                THIỆP SỨ MỆNH ÔNG GIÀ NOEL
              </div>
            </div>

            {/* Recipient Glass Box & Red Perforated Gift Ticket */}
            <div className="relative z-10 space-y-3.5">
              {/* Recipient Soft Glass Surface (Zero Gold Borders) */}
              <div className="relative overflow-hidden px-4 py-5 sm:p-5 rounded-2xl border border-white/[0.08] bg-black/22 backdrop-blur-md text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_8px_24px_-12px_rgba(0,0,0,0.45)]">
                <div className="text-xs font-medium tracking-wide mb-1.5 text-[#FFF6E0]/80">
                  Người bạn sẽ trao tặng món quà Giáng Sinh
                </div>
                <div className="font-festive-serif text-2xl sm:text-3xl font-extrabold break-words text-[#FFF6E0] drop-shadow-[0_2px_14px_rgba(255,233,168,0.32)]">
                  {drawResult.receiverName}
                </div>
              </div>

              {/* Red Gift Ticket with 2 Classic Semicircular Side Notches */}
              <div className="relative overflow-hidden px-6 py-4 rounded-2xl border border-white/[0.08] bg-gradient-to-br from-[#8E1B22]/95 via-[#74141A]/95 to-[#5A0F14]/95 text-center shadow-[0_14px_32px_-10px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.12)]">
                {/* Left & Right Semicircular Ticket Punch Notches */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#09231E] border border-white/[0.08]"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#09231E] border border-white/[0.08]"
                />
                <div className="relative z-10 text-[11px] font-bold uppercase tracking-[0.14em] text-[#FFE9A8] mb-1">
                  MÃ SỐ THẺ QUÀ CẦN DÁN LÊN HỘP QUÀ
                </div>
                <div className="relative z-10 text-3xl sm:text-4xl font-extrabold font-mono tabular-nums tracking-wider text-[#FFF6E0] drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]">
                  QUÀ SỐ {drawResult.giftNumberFormatted}
                </div>
              </div>
            </div>

            {/* 3-Row Gift Details Soft Glass Panel */}
            {(drawResult.budget || drawResult.handoverInfo || drawResult.notes) && (
              <div className="relative z-10 p-4 rounded-2xl border border-white/[0.08] bg-white/[0.045] backdrop-blur-md space-y-2.5 text-xs text-[#FFF6E0]/90 leading-relaxed">
                {drawResult.budget && (
                  <div className="flex items-start gap-2.5">
                    <Wallet className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#FCA5A5]" />
                    <span>
                      <strong className="text-[#FFF6E0]">Ngân sách:</strong> {drawResult.budget}
                    </span>
                  </div>
                )}
                {drawResult.handoverInfo && (
                  <div className="flex items-start gap-2.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#7BE495]" />
                    <span>
                      <strong className="text-[#FFF6E0]">Nộp quà:</strong> {drawResult.handoverInfo}
                    </span>
                  </div>
                )}
                {drawResult.notes && (
                  <div className="flex items-start gap-2.5">
                    <FileText className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#FFE9A8]" />
                    <span>
                      <strong className="text-[#FFF6E0]">Lời nhắn:</strong> {drawResult.notes}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Clean Responsive Flex Footer (Never Overlaps) */}
            <div className="relative z-10 flex items-center justify-between gap-3 pt-2 border-t border-white/[0.08] text-xs">
              <span className="min-w-0 flex-1 text-left leading-snug text-[#FFF6E0]/75">
                Chạm vào thiệp để úp phong bì &amp; xem giờ công bố
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#FFE9A8] shrink-0 whitespace-nowrap">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>Đã khóa trên thiết bị</span>
              </span>
            </div>
          </motion.div>
        ) : (
          /* ================================================================
             BACK FACE: DEEP MULLED-WINE GLASSMORPHISM SEALED ENVELOPE
             ================================================================ */
          <motion.div
            key="card-back"
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, rotateY: 90, scale: 0.96 }}
            animate={{ opacity: 1, rotateY: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, rotateY: -90, scale: 0.96 }}
            transition={{ duration: reducedMotion ? 0.16 : 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="relative overflow-hidden rounded-[24px] border border-white/[0.08] bg-[radial-gradient(ellipse_at_top,rgba(112,21,28,0.9)_0%,rgba(90,15,20,0.93)_54%,rgba(50,7,10,0.96)_100%)] backdrop-blur-xl px-4 pt-9 pb-5 sm:px-6 sm:pt-10 sm:pb-6 shadow-[0_28px_72px_-16px_rgba(0,0,0,0.84),0_10px_28px_-10px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.12)] space-y-5"
          >
            {/* Soft Uneven Snow Drift Cap & Draped Christmas String Lights */}
            <CardSnowCap />
            <CardStringLights />

            {/* Subtle Dashed Envelope Flap V-Lines (Soft White Translucent, NOT gold) */}
            <svg
              aria-hidden="true"
              viewBox="0 0 400 220"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-x-0 top-14 h-44 w-full opacity-25"
              fill="none"
            >
              <path
                d="M0 4 L200 138 L400 4"
                stroke="#FFF6E0"
                strokeWidth="1.25"
                strokeDasharray="5 5"
              />
            </svg>

            {/* Header */}
            <div className="relative z-10 flex items-center justify-between gap-2 pt-1 pb-3 border-b border-white/[0.08]">
              <div className="text-xs font-semibold flex items-center gap-1.5 text-[#FFF6E0] min-w-0">
                <Lock className="w-3.5 h-3.5 shrink-0 text-[#FFE9A8]" />
                <span className="truncate">Phong Bì Niêm Phong · Đã Ẩn Kết Quả</span>
              </div>

              <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-white/[0.08] bg-white/[0.07] hover:bg-white/[0.12] backdrop-blur-md text-[11px] font-semibold text-[#FFF6E0] shrink-0 transition-colors">
                <RefreshCw className="w-3 h-3 text-[#FFE9A8] group-hover:rotate-180 transition-transform duration-300" />
                <span>Chạm để mở thiệp</span>
              </div>
            </div>

            {/* Frosted Seal Glass Panel with Glowing StarLogo (104px) & Live Countdown */}
            <div className="relative z-10 py-6 px-4 rounded-2xl border border-white/[0.08] bg-black/26 backdrop-blur-md text-center space-y-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_10px_28px_-12px_rgba(0,0,0,0.45)]">
              <div className="relative inline-flex items-center justify-center">
                <StarSparkleBurst burstId={flipSparkleId} />
                <div
                  className={`relative inline-flex items-center justify-center w-28 h-28 rounded-full bg-black/32 backdrop-blur-md border border-white/[0.08] shadow-[inset_0_3px_14px_rgba(0,0,0,0.55),0_10px_28px_rgba(0,0,0,0.42)] transition-transform duration-700 ${
                    zeroCelebration || isNowExpired ? 'scale-110' : ''
                  }`}
                >
                  <StarLogo size={104} />
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#FFE9A8]">
                  {isNowExpired
                    ? 'SỰ KIỆN ĐÃ ĐẾN GIỜ CÔNG BỐ'
                    : 'ĐẾM NGƯỢC ĐẾN GIỜ MỞ NIÊM PHONG CÔNG BỐ'}
                </div>

                <div className="text-3xl sm:text-4xl font-extrabold font-mono tabular-nums tracking-tight text-[#FFF6E0] drop-shadow-[0_2px_14px_rgba(255,233,168,0.3)]">
                  {isNowExpired ? 'ĐÃ CÔNG BỐ' : revealCountdown.formatted}
                </div>

                <div className="text-xs text-[#FFF6E0]/85 pt-1">
                  Thời điểm công bố:{' '}
                  <strong className="font-mono text-[#FFE9A8]">
                    {formatVNDateTime(revealAt)}
                  </strong>
                </div>
              </div>
            </div>

            {/* Clean Responsive Flex Footer */}
            <div className="relative z-10 flex items-center justify-between gap-3 pt-2 border-t border-white/[0.08] text-xs">
              <span className="min-w-0 flex-1 text-left leading-snug text-[#FFF6E0]/78">
                Chạm bất kỳ đâu trên phong bì để lật lại mặt thiệp
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#FFE9A8] shrink-0 whitespace-nowrap">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>Đã khóa trên thiết bị</span>
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
