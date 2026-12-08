import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Gift,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Play,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { RevealItem, RevealResponse } from '../shared/types.ts';
import { formatGiftNumber } from '../shared/pairing.ts';
import { formatVNDateTime, getCountdownBreakdown } from '../utils/time.ts';
import { playFestiveChime } from '../utils/soundAndCsv.ts';
import { ChristmasFairyLights, FestiveBurst } from './NoelDecorations.tsx';

interface RevealViewProps {
  serverNowMs: number;
  onSyncServerTime: (serverTime: number) => void;
}

type DisplayMode = 'GRID' | 'STEP_BY_STEP';
type ScalePreviewMode = 'ACTUAL' | 'SIM_3' | 'SIM_30' | 'SIM_100';

export const RevealView: React.FC<RevealViewProps> = ({
  serverNowMs,
  onSyncServerTime,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [revealData, setRevealData] = useState<RevealResponse | null>(null);
  const [displayMode, setDisplayMode] = useState<DisplayMode>('GRID');
  const [scalePreview, setScalePreview] = useState<ScalePreviewMode>('ACTUAL');
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [cardFlipped, setCardFlipped] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [wakeLockActive, setWakeLockActive] = useState<boolean>(false);

  const fetchRevealData = useCallback(async () => {
    try {
      const res = await fetch('/api/reveal');
      if (!res.ok) return;
      const data = (await res.json()) as RevealResponse;
      setRevealData(data);
      if (typeof data.serverTime === 'number') {
        onSyncServerTime(data.serverTime);
      }
    } catch {
      // Silent retry on poll
    }
  }, [onSyncServerTime]);

  useEffect(() => {
    fetchRevealData();
    const timer = setInterval(fetchRevealData, 3000);
    return () => clearInterval(timer);
  }, [fetchRevealData]);

  // Wake Lock API to keep projector/mobile screen awake
  useEffect(() => {
    let wakeLockSentinel: WakeLockSentinel | null = null;

    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator && navigator.wakeLock) {
          wakeLockSentinel = await navigator.wakeLock.request('screen');
          setWakeLockActive(true);
          wakeLockSentinel.addEventListener('release', () => {
            setWakeLockActive(false);
          });
        }
      } catch {
        setWakeLockActive(false);
      }
    };

    requestWakeLock();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        requestWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (wakeLockSentinel) {
        wakeLockSentinel.release().catch(() => undefined);
      }
    };
  }, []);

  // Fullscreen state listener
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await (containerRef.current || document.documentElement).requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if fullscreen is blocked by iframe policy
    }
  };

  // Compute displayed items (Actual server items or N=3/30/100 responsive test simulation when revealed)
  const displayedItems: RevealItem[] = React.useMemo(() => {
    if (!revealData || !revealData.isRevealed) return [];
    if (scalePreview === 'ACTUAL') return revealData.items;

    const simCount = scalePreview === 'SIM_3' ? 3 : scalePreview === 'SIM_30' ? 30 : 100;
    return Array.from({ length: simCount }, (_, idx) => {
      const sampleGift = ((idx * 7 + 3) % simCount) + 1;
      return {
        orderIndex: idx,
        receiverName:
          idx < revealData.items.length
            ? revealData.items[idx].receiverName
            : `Người tham gia #${idx + 1}`,
        giftNumber: sampleGift,
        giftNumberFormatted: formatGiftNumber(sampleGift, simCount),
      };
    });
  }, [revealData, scalePreview]);

  const totalN = displayedItems.length;

  // Step-by-step navigation handlers (Space, ArrowRight, ArrowLeft, or Touch/Click)
  const handleStepNext = useCallback(() => {
    if (totalN === 0) return;
    if (!cardFlipped) {
      setCardFlipped(true);
      playFestiveChime('reveal');
      return;
    }
    if (stepIndex < totalN - 1) {
      setCardFlipped(false);
      setStepIndex((prev) => prev + 1);
      playFestiveChime('tick');
    }
  }, [cardFlipped, stepIndex, totalN]);

  const handleStepPrev = useCallback(() => {
    if (totalN === 0) return;
    if (stepIndex > 0) {
      setCardFlipped(true);
      setStepIndex((prev) => prev - 1);
      playFestiveChime('tick');
    }
  }, [stepIndex, totalN]);

  useEffect(() => {
    if (displayMode !== 'STEP_BY_STEP' || !revealData?.isRevealed) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowRight') {
        e.preventDefault();
        handleStepNext();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleStepPrev();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [displayMode, revealData?.isRevealed, handleStepNext, handleStepPrev]);

  // Reset step index when switching modes or scale preview
  useEffect(() => {
    setStepIndex(0);
    setCardFlipped(false);
  }, [scalePreview, displayMode]);

  // Dynamic 16:9 Grid column & typography sizing based on N (supports N = 3, 30, 100+)
  const getGridLayoutConfig = (n: number) => {
    if (n <= 4) {
      return {
        gridClass: 'grid-cols-1 sm:grid-cols-3 gap-6',
        cardPadding: 'p-6 md:p-8',
        indexSize: 'text-sm',
        nameSize: 'text-2xl md:text-3xl font-extrabold',
        giftSize: 'text-3xl md:text-4xl font-extrabold',
      };
    }
    if (n <= 12) {
      return {
        gridClass: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4',
        cardPadding: 'p-4 md:p-5',
        indexSize: 'text-xs',
        nameSize: 'text-lg md:text-xl font-bold',
        giftSize: 'text-xl md:text-2xl font-extrabold',
      };
    }
    if (n <= 36) {
      return {
        gridClass: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-2.5',
        cardPadding: 'px-3 py-2.5',
        indexSize: 'text-[11px]',
        nameSize: 'text-sm md:text-base font-bold',
        giftSize: 'text-base md:text-lg font-extrabold',
      };
    }
    // N = 37..100+ fit cleanly on a single 1920x1080 16:9 screen
    return {
      gridClass: 'grid-cols-2 sm:grid-cols-4 md:grid-cols-8 lg:grid-cols-10 gap-1.5',
      cardPadding: 'px-2 py-1.5',
      indexSize: 'text-[10px]',
      nameSize: 'text-xs font-semibold truncate',
      giftSize: 'text-xs md:text-sm font-extrabold',
    };
  };

  const revealCountdown = getCountdownBreakdown(revealData?.revealAt, serverNowMs);
  const gridCfg = getGridLayoutConfig(totalN);
  const currentStepItem = displayedItems[stepIndex] || null;

  return (
    <div
      ref={containerRef}
      className="relative z-10 min-h-dvh overflow-x-hidden bg-gradient-to-b from-[#071320] via-[#0D2136] to-[#081524] text-slate-50 flex flex-col justify-between px-4 md:px-8 pb-5 selection:bg-amber-400 selection:text-slate-950"
    >
      <ChristmasFairyLights />

      {/* Top Projector Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 py-4 border-b border-slate-800/80">
        <div>
          <h1 className="text-xl md:text-2xl font-extrabold tracking-tight text-amber-300">
            {revealData?.title || 'Đêm Giáng Sinh — Công Bố Quà Bí Mật'}
          </h1>
          <div className="text-xs text-slate-300 mt-0.5 flex items-center gap-2">
            <span>{revealData?.isRevealed ? `${totalN} phần quà Giáng Sinh` : 'Chờ công bố kết quả'}</span>
            {wakeLockActive && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <Sun className="w-3.5 h-3.5" />
                  <span>Giữ sáng màn hình</span>
                </span>
              </>
            )}
          </div>
        </div>

        {/* Mode Switches & Fullscreen Action */}
        <div className="flex flex-wrap items-center gap-2">
          {revealData?.isRevealed && (
            <>
              {/* Display Mode Switcher: Grid vs Step-by-step */}
              <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setDisplayMode('GRID')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    displayMode === 'GRID'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Lưới toàn bộ (16:9)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDisplayMode('STEP_BY_STEP')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    displayMode === 'STEP_BY_STEP'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Lần lượt từng người</span>
                </button>
              </div>

              {/* Scale Testing Simulator for N = 3, 30, 100 */}
              <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl">
                {(
                  [
                    { id: 'ACTUAL', label: `Thực tế (N=${revealData.items.length})` },
                    { id: 'SIM_3', label: 'Test N=3' },
                    { id: 'SIM_30', label: 'Test N=30' },
                    { id: 'SIM_100', label: 'Test N=100' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScalePreview(opt.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      scalePreview === opt.id
                        ? 'bg-slate-700 text-amber-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-4 h-4 text-amber-400" />
                <span>Thoát toàn màn hình</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-4 h-4 text-amber-400" />
                <span>Toàn màn hình</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Projector Viewport */}
      {!revealData ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-slate-400 text-lg">Đang tải dữ liệu trình chiếu...</div>
        </div>
      ) : !revealData.isRevealed ? (
        /* BEFORE REVEAL TIME: FULLSCREEN COUNTDOWN (ZERO RESULT DATA IN PAYLOAD) */
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4"
        >
          <motion.div
            animate={{ rotate: [-5, 5, -5] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            className="w-20 h-20 rounded-3xl bg-[#10273E] border border-[#254B70] text-amber-400 flex items-center justify-center mb-6 shadow-xl"
          >
            <Clock className="w-10 h-10" />
          </motion.div>
          <div className="text-sm font-semibold text-amber-400 tracking-wide mb-2">
            ĐẾM NGƯỢC ĐẾN GIỜ CÔNG BỐ KẾT QUẢ NHẬN QUÀ
          </div>
          <div className="text-6xl sm:text-7xl md:text-8xl font-extrabold font-mono tabular-nums text-white tracking-tight my-4">
            {revealCountdown.formatted}
          </div>
          <p className="text-base md:text-lg text-slate-300 max-w-xl mt-2">
            Thời điểm công bố dự kiến:{' '}
            <strong className="text-amber-300 font-mono tabular-nums">
              {formatVNDateTime(revealData.revealAt)}
            </strong>
          </p>
        </motion.div>
      ) : displayMode === 'GRID' ? (
        /* MODE 1: 16:9 FULL GRID (Staggered entrance animation) */
        <div className="flex-1 flex flex-col justify-center py-4">
          <div className={`grid ${gridCfg.gridClass} w-full max-w-[1800px] mx-auto`}>
            {displayedItems.map((item, idx) => (
              <motion.div
                key={`${scalePreview}-${item.orderIndex}`}
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{
                  duration: 0.3,
                  delay: Math.min(idx * 0.025, 0.7),
                  ease: [0.16, 1, 0.3, 1],
                }}
                whileHover={{ scale: 1.03 }}
                className={`bg-[#10273E]/95 border border-[#254B70] hover:border-amber-400/70 rounded-xl ${gridCfg.cardPadding} flex items-center justify-between gap-2 transition-colors shadow-sm`}
              >
                <div className="min-w-0 flex items-baseline gap-2">
                  <span
                    className={`font-mono tabular-nums text-slate-400 shrink-0 ${gridCfg.indexSize}`}
                  >
                    #{item.orderIndex + 1}
                  </span>
                  <div className="min-w-0">
                    <span
                      className={`block text-white tracking-wide ${gridCfg.nameSize}`}
                      title={item.receiverName}
                    >
                      {item.receiverName}
                    </span>
                    {item.giverAlias && (
                      <span className="block text-[10px] text-amber-200/80 truncate mt-0.5">
                        Từ: {item.giverAlias}
                      </span>
                    )}
                  </div>
                </div>
                <div
                  className={`font-mono tabular-nums text-amber-400 shrink-0 ${gridCfg.giftSize}`}
                >
                  Quà {item.giftNumberFormatted}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      ) : (
        /* MODE 2: STEP-BY-STEP SPOTLIGHT (Touch / Space / Arrow Right) */
        <div className="flex-1 flex flex-col items-center justify-center py-6 px-4">
          {currentStepItem && (
            <div className="w-full max-w-2xl mx-auto text-center space-y-6">
              <div className="text-sm font-mono tabular-nums text-slate-400">
                Người nhận thứ <strong className="text-white">{stepIndex + 1}</strong> / {totalN}
              </div>

              {/* Interactive Card / Gift Box Reveal */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentStepItem.orderIndex}
                  initial={{ opacity: 0, y: 18, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -18, scale: 0.96 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  onClick={handleStepNext}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleStepNext();
                  }}
                  className="relative overflow-hidden bg-[#10273E] border-2 border-[#254B70] hover:border-amber-400 rounded-3xl p-8 md:p-14 cursor-pointer transition-colors select-none shadow-2xl"
                >
                  {cardFlipped && <FestiveBurst />}

                  <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
                    Người nhận quà
                  </div>
                  <div className="text-3xl sm:text-5xl md:text-6xl font-extrabold text-white tracking-tight mb-8 break-words">
                    {currentStepItem.receiverName}
                  </div>

                  <AnimatePresence mode="wait">
                    {!cardFlipped ? (
                      <motion.div
                        key="unflipped"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 1.1 }}
                        className="py-8 px-6 rounded-2xl bg-[#091A2B] border border-amber-400/40 inline-flex flex-col items-center gap-3 animate-gentle-float"
                      >
                        <motion.div
                          animate={{ rotate: [-6, 6, -6] }}
                          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                        >
                          <Gift className="w-14 h-14 text-amber-400" />
                        </motion.div>
                        <div className="text-base md:text-lg font-bold text-amber-300">
                          Chạm vào đây hoặc nhấn phím Space / → để mở Số Quà
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="flipped"
                        initial={{ opacity: 0, scale: 0.72, rotateX: -20 }}
                        animate={{ opacity: 1, scale: 1, rotateX: 0 }}
                        transition={{ type: 'spring', stiffness: 280, damping: 18 }}
                        className="inline-flex flex-col items-center gap-3"
                      >
                        <div className="py-8 px-10 rounded-2xl bg-amber-400 text-slate-950 inline-flex flex-col items-center gap-2 shadow-lg">
                          <div className="text-xs font-bold uppercase tracking-widest flex items-center gap-1">
                            <Sparkles className="w-4 h-4" />
                            <span>Nhận gói quà mang mã số</span>
                          </div>
                          <div className="text-5xl sm:text-6xl md:text-7xl font-extrabold font-mono tabular-nums tracking-tight">
                            QUÀ SỐ {currentStepItem.giftNumberFormatted}
                          </div>
                        </div>
                        {currentStepItem.giverAlias && (
                          <div className="px-4 py-1.5 rounded-xl bg-amber-400/15 border border-amber-400/40 text-sm font-semibold text-amber-200">
                            Gửi từ bí mật: {currentStepItem.giverAlias}
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              </AnimatePresence>

              {/* Step Controls */}
              <div className="flex items-center justify-center gap-4 pt-2">
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={handleStepPrev}
                  disabled={stepIndex === 0}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Người trước (←)</span>
                </motion.button>

                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={handleStepNext}
                  disabled={cardFlipped && stepIndex >= totalN - 1}
                  className="px-6 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <span>
                    {!cardFlipped
                      ? 'Mở hộp quà (Space)'
                      : stepIndex < totalN - 1
                        ? 'Người tiếp theo (→)'
                        : 'Đã công bố hết danh sách'}
                  </span>
                  <ChevronRight className="w-4 h-4" />
                </motion.button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Clean Christmas Footer */}
      <div className="pt-3 border-t border-slate-800/80 text-center text-xs text-slate-400">
        Merry Christmas · Danh sách nhận quà ẩn danh
      </div>
    </div>
  );
};
