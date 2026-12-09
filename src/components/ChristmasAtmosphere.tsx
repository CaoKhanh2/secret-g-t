import React, { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  buildLights,
  buildLightsWirePath,
  startSnow,
  type SnowController,
} from '../utils/christmasEffects.ts';

// ============================================================================
// CONTEXT FOR COORDINATION (00:00:00 SNOW BOOST & LIGHTS CELEBRATION)
// ============================================================================
interface ChristmasAtmosphereContextValue {
  lightsCelebrating: boolean;
  triggerZeroCelebration: () => void;
}

const ChristmasAtmosphereContext = createContext<ChristmasAtmosphereContextValue>({
  lightsCelebrating: false,
  triggerZeroCelebration: () => undefined,
});

export function useChristmasAtmosphere(): ChristmasAtmosphereContextValue {
  return useContext(ChristmasAtmosphereContext);
}

// ============================================================================
// LAYER 1: 52 TWINKLING NIGHT STARS (UPPER HALF, 1–2px, 2–5s STAGGERED)
// ============================================================================
const NIGHT_STARS = Array.from({ length: 52 }, (_, i) => {
  // Deterministic golden-angle pseudo-random spread across upper half (2%–49%)
  const left = ((i * 37.618 + 11.3) % 97) + 1.5;
  const top = ((i * 23.147 + 4.7) % 47) + 2;
  const size = i % 3 === 0 ? 2 : 1.3;
  const duration = (2.1 + ((i * 1.37) % 2.9)).toFixed(2);
  const delay = (-((i * 0.73) % 4.8)).toFixed(2);
  return {
    id: i,
    left: `${left.toFixed(2)}%`,
    top: `${top.toFixed(2)}%`,
    size,
    duration: `${duration}s`,
    delay: `${delay}s`,
  };
});

// ============================================================================
// LAYER 2: 12 WARM CHRISTMAS TREE BOKEH ORBS (40–140px, blur 18–30px, 20–40s)
// Half are marked desktopOnly so <400px screens smoothly render half the bokeh.
// ============================================================================
const BOKEH_ORBS = [
  { left: '6%', top: '12%', size: 124, blur: 24, opacity: 0.28, color: '#FFB547', dur: '26s', delay: '-4s', drift: 'a', desktopOnly: false },
  { left: '84%', top: '16%', size: 108, blur: 22, opacity: 0.24, color: '#FF5A5A', dur: '31s', delay: '-11s', drift: 'b', desktopOnly: false },
  { left: '14%', top: '70%', size: 136, blur: 28, opacity: 0.22, color: '#7BE495', dur: '34s', delay: '-7s', drift: 'c', desktopOnly: false },
  { left: '78%', top: '74%', size: 118, blur: 26, opacity: 0.28, color: '#FFE9A8', dur: '28s', delay: '-15s', drift: 'a', desktopOnly: false },
  { left: '48%', top: '8%', size: 84, blur: 20, opacity: 0.22, color: '#FFE9A8', dur: '22s', delay: '-2s', drift: 'b', desktopOnly: false },
  { left: '68%', top: '44%', size: 96, blur: 22, opacity: 0.24, color: '#FFB547', dur: '36s', delay: '-19s', drift: 'c', desktopOnly: false },
  // Second half: rendered on >=400px viewports
  { left: '24%', top: '38%', size: 78, blur: 19, opacity: 0.2, color: '#FF5A5A', dur: '29s', delay: '-9s', drift: 'a', desktopOnly: true },
  { left: '91%', top: '52%', size: 140, blur: 30, opacity: 0.18, color: '#7BE495', dur: '39s', delay: '-21s', drift: 'b', desktopOnly: true },
  { left: '34%', top: '82%', size: 68, blur: 18, opacity: 0.25, color: '#FFB547', dur: '24s', delay: '-13s', drift: 'c', desktopOnly: true },
  { left: '60%', top: '24%', size: 54, blur: 18, opacity: 0.3, color: '#FFE9A8', dur: '21s', delay: '-6s', drift: 'a', desktopOnly: true },
  { left: '4%', top: '46%', size: 92, blur: 24, opacity: 0.22, color: '#FF5A5A', dur: '33s', delay: '-17s', drift: 'b', desktopOnly: true },
  { left: '42%', top: '58%', size: 46, blur: 18, opacity: 0.32, color: '#7BE495', dur: '25s', delay: '-3s', drift: 'c', desktopOnly: true },
];

// ============================================================================
// GLOBAL 6-LAYER CHRISTMAS NIGHT ATMOSPHERE PROVIDER & BACKDROP
// Layer 1 (z-0): Night Sky + 52 Stars + Breathing Warm Glow Behind Card
// Layer 2 (z-1): 12 Slow-Drifting Bokeh Orbs
// Layer 3 (z-2): Fullscreen Snowfall Canvas Behind Cards
// Layer 4 (z-5): Content Cards (rendered by children inside <main>)
// Layer 5 (z-6): Foreground Big Blurred Snow Canvas (pointer-events: none)
// Layer 6 (z-7): Frosted Window Edge Vignette (opacity <= 0.12, pointer-events: none)
// ============================================================================
interface ChristmasAtmosphereProviderProps {
  active: boolean;
  children: React.ReactNode;
}

export const ChristmasAtmosphereProvider: React.FC<ChristmasAtmosphereProviderProps> = ({
  active,
  children,
}) => {
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgSnowRef = useRef<SnowController | null>(null);
  const fgSnowRef = useRef<SnowController | null>(null);
  const celebrateTimerRef = useRef<number | null>(null);
  const [lightsCelebrating, setLightsCelebrating] = useState(false);

  useEffect(() => {
    if (!active) return;
    const bgCanvas = bgCanvasRef.current;
    const fgCanvas = fgCanvasRef.current;
    if (!bgCanvas || !fgCanvas) return;

    const bgCtrl = startSnow(bgCanvas);
    const fgCtrl = startSnow(fgCanvas, {
      max: 20,
      density: 60000,
      minR: 3,
      maxR: 6,
      speed: 0.6,
    });

    bgSnowRef.current = bgCtrl;
    fgSnowRef.current = fgCtrl;

    return () => {
      bgCtrl.destroy();
      fgCtrl.destroy();
      bgSnowRef.current = null;
      fgSnowRef.current = null;
    };
  }, [active]);

  useEffect(() => {
    return () => {
      if (celebrateTimerRef.current !== null) {
        window.clearTimeout(celebrateTimerRef.current);
      }
    };
  }, []);

  const triggerZeroCelebration = useCallback(() => {
    if (celebrateTimerRef.current !== null) {
      window.clearTimeout(celebrateTimerRef.current);
    }

    bgSnowRef.current?.setBoost(3);
    fgSnowRef.current?.setBoost(3);
    setLightsCelebrating(true);

    celebrateTimerRef.current = window.setTimeout(() => {
      bgSnowRef.current?.setBoost(1);
      fgSnowRef.current?.setBoost(1);
      setLightsCelebrating(false);
      celebrateTimerRef.current = null;
    }, 5000);
  }, []);

  const contextValue = useMemo(
    () => ({ lightsCelebrating, triggerZeroCelebration }),
    [lightsCelebrating, triggerZeroCelebration]
  );

  return (
    <ChristmasAtmosphereContext.Provider value={contextValue}>
      {active && (
        <>
          {/* LAYER 1 (z-0): Night Sky Gradient + 52 Upper-Half Twinkling Stars + Large Warm Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
            style={{
              background: 'linear-gradient(180deg, #050B18 0%, #0A1A2B 52%, #0B2A24 100%)',
            }}
          >
            {NIGHT_STARS.map((star) => (
              <span
                key={star.id}
                className="noel-sky-star absolute rounded-full bg-[#FFF7E0]"
                style={{
                  left: star.left,
                  top: star.top,
                  width: `${star.size}px`,
                  height: `${star.size}px`,
                  animationDuration: star.duration,
                  animationDelay: star.delay,
                }}
              />
            ))}

            {/* Large Warm Ambient Glow Behind Card (~120% card width, 6s breathing cycle) */}
            <div
              className="noel-card-aura absolute left-1/2 top-1/2 w-[min(120vw,640px)] h-[min(120vw,640px)] rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,190,110,0.18) 0%, rgba(255,190,110,0.06) 46%, transparent 72%)',
              }}
            />
          </div>

          {/* LAYER 2 (z-1): 12 Soft Out-of-Focus Christmas Bokeh Lights */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[1] overflow-hidden"
          >
            {BOKEH_ORBS.map((orb, idx) => (
              <span
                key={idx}
                className={`noel-bokeh noel-bokeh-${orb.drift} ${
                  orb.desktopOnly ? 'noel-bokeh-desktop-only' : ''
                } absolute rounded-full`}
                style={
                  {
                    left: orb.left,
                    top: orb.top,
                    width: `${orb.size}px`,
                    height: `${orb.size}px`,
                    backgroundColor: orb.color,
                    filter: `blur(${orb.blur}px)`,
                    '--bo': orb.opacity,
                    animationDuration: orb.dur,
                    animationDelay: orb.delay,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>

          {/* LAYER 3 (z-2): Fullscreen Snowfall Canvas Behind Cards */}
          <canvas
            ref={bgCanvasRef}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[2]"
          />

          {/* LAYER 5 (z-6): Foreground Sparse Big Blurred Snow Flakes */}
          <canvas
            ref={fgCanvasRef}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[6] blur-[1.3px]"
          />

          {/* LAYER 6 (z-7): Subtle Frosted-Window Vignette Around All 4 Edges (opacity <= 0.12) */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[7]"
            style={{
              background:
                'radial-gradient(ellipse 76% 74% at 50% 50%, transparent 56%, rgba(205,232,255,0.045) 82%, rgba(220,242,255,0.115) 100%)',
            }}
          />
        </>
      )}

      {children}
    </ChristmasAtmosphereContext.Provider>
  );
};

// ============================================================================
// LAYER 4 CARD ORNAMENT A: SOFT UNEVEN SVG SNOW DRIFT CAP (8–14px THICK)
// ============================================================================
export const CardSnowCap: React.FC<{ subtle?: boolean }> = ({ subtle = false }) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `snow-drift-${uid}`;
  const shadowId = `snow-shadow-${uid}`;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 22"
      preserveAspectRatio="none"
      className={`pointer-events-none absolute inset-x-0 top-0 w-full z-20 ${
        subtle ? 'h-[10px] opacity-75' : 'h-[16px] opacity-92'
      }`}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
          <stop offset="68%" stopColor="#F3F8FF" stopOpacity="0.86" />
          <stop offset="100%" stopColor="#DCEBFF" stopOpacity="0.58" />
        </linearGradient>
        <filter id={shadowId} x="-5%" y="-10%" width="110%" height="180%">
          <feDropShadow dx="0" dy="2" stdDeviation="2.2" floodColor="#040C17" floodOpacity="0.32" />
        </filter>
      </defs>
      <path
        d="M0 0 H400 V9 C382 14, 366 15, 348 11 C328 7, 314 16, 290 14 C268 12, 256 8, 232 13 C208 18, 192 9, 168 11 C146 13, 130 16, 108 12 C86 8, 68 15, 44 13 C24 11, 12 13, 0 8 Z"
        fill={`url(#${gradId})`}
        filter={`url(#${shadowId})`}
      />
    </svg>
  );
};

// ============================================================================
// LAYER 4 CARD ORNAMENT B: DRAPED CHRISTMAS STRING LIGHTS + #1E3A2F SVG WIRE
// Uses the exact buildLights(container, count, loops) helper & sag formula.
// ============================================================================
interface CardStringLightsProps {
  count?: number;
  loops?: number;
}

export const CardStringLights: React.FC<CardStringLightsProps> = ({
  count = 16,
  loops = 3,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { lightsCelebrating } = useChristmasAtmosphere();
  const wirePath = useMemo(() => buildLightsWirePath(loops), [loops]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.innerHTML = '';
    buildLights(el, count, loops);
    return () => {
      el.innerHTML = '';
    };
  }, [count, loops]);

  return (
    <div
      aria-hidden="true"
      className={`lights z-20 ${lightsCelebrating ? 'lights--celebrate' : ''}`}
    >
      {/* Sagging dark-pine SVG wire matching exact sag(p) = |sin(p*PI*loops)| * 12 */}
      <svg
        viewBox="0 0 1000 26"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
      >
        <path
          d={wirePath}
          fill="none"
          stroke="#1E3A2F"
          strokeWidth="1.2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {/* Hanging bulbs populated by buildLights */}
      <div ref={containerRef} className="pointer-events-none absolute inset-0" />
    </div>
  );
};

// ============================================================================
// INTERACTIVE EFFECT: 26 FOUR-POINT SPARKLE STARS BURSTING FROM STAR LOGO (900ms)
// ============================================================================
const BURST_PARTICLES = Array.from({ length: 26 }, (_, i) => {
  const angle = (i / 26) * Math.PI * 2 + (i % 2 === 0 ? 0.09 : -0.07);
  const distance = 44 + ((i * 23) % 72);
  const size = 7 + (i % 4) * 3;
  const palette = ['#FFFFFF', '#FFF8E7', '#FFE9A8', '#FFD98A'];
  return {
    id: i,
    tx: Math.cos(angle) * distance,
    ty: Math.sin(angle) * distance,
    size,
    color: palette[i % palette.length],
    rotate: (i % 2 === 0 ? 1 : -1) * (45 + (i % 3) * 30),
    delay: (i % 5) * 0.018,
  };
});

interface StarSparkleBurstProps {
  burstId: number;
}

export const StarSparkleBurst: React.FC<StarSparkleBurstProps> = ({ burstId }) => {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  if (burstId === 0 || reducedMotion) return null;

  return (
    <div
      key={burstId}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-visible"
    >
      {BURST_PARTICLES.map((p) => (
        <motion.svg
          key={p.id}
          viewBox="0 0 24 24"
          initial={{ opacity: 1, x: 0, y: 0, scale: 0.25, rotate: 0 }}
          animate={{
            opacity: [1, 0.95, 0],
            x: p.tx,
            y: p.ty,
            scale: [0.25, 1.15, 0.55],
            rotate: p.rotate,
          }}
          transition={{
            duration: 0.9,
            delay: p.delay,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="absolute overflow-visible"
          style={{
            width: p.size,
            height: p.size,
            filter: `drop-shadow(0 0 6px ${p.color})`,
          }}
        >
          <path
            d="M12 1 L14.4 9.6 L23 12 L14.4 14.4 L12 23 L9.6 14.4 L1 12 L9.6 9.6 Z"
            fill={p.color}
          />
        </motion.svg>
      ))}
    </div>
  );
};
