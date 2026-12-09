import React from 'react';
import { motion } from 'motion/react';
import { CardSnowCap, CardStringLights, StarSparkleBurst } from './ChristmasAtmosphere.tsx';
import { StarLogo } from './StarLogo.tsx';
import { Snowflake, Sparkles, TreePine } from 'lucide-react';

export const MIDNIGHT_NOEL_THEME = {
  id: 'midnight' as const,
  label: 'Đêm Giáng Sinh',
  pageBg: 'bg-gradient-to-b from-[#071320] via-[#0D2136] to-[#081524]',
  cardBg: 'bg-[#10273E]/90 backdrop-blur-md',
  cardBorder: 'border-[#254B70]',
  headingText: 'text-[#FEF3C7]',
  bodyText: 'text-slate-100',
  mutedText: 'text-slate-300',
  inputBg: 'bg-[#091A2B]',
  inputBorder: 'border-[#2B5278]',
  inputText: 'text-white',
  primaryBtn: 'bg-[#DC2626] hover:bg-[#B91C1C] text-white shadow-lg shadow-red-950/40',
  accentSurface: 'bg-[#0D2E27]',
  accentBorder: 'border-[#1E5C4E]',
  accentText: 'text-[#A7F3D0]',
  ornamentRed: '#EF4444',
  ornamentGreen: '#10B981',
  ornamentGold: '#FBBF24',
};

const SNOWFLAKES = [
  { left: '3%', size: 11, duration: '12s', delay: '0s', fast: false },
  { left: '9%', size: 17, duration: '16s', delay: '-5s', fast: false },
  { left: '16%', size: 9, duration: '9.5s', delay: '-2s', fast: true },
  { left: '23%', size: 14, duration: '14s', delay: '-7s', fast: false },
  { left: '31%', size: 11, duration: '10.5s', delay: '-1s', fast: true },
  { left: '39%', size: 18, duration: '17s', delay: '-9s', fast: false },
  { left: '47%', size: 10, duration: '11s', delay: '-4s', fast: true },
  { left: '54%', size: 15, duration: '13.5s', delay: '-6s', fast: false },
  { left: '62%', size: 12, duration: '9s', delay: '-3s', fast: true },
  { left: '70%', size: 16, duration: '15s', delay: '-8s', fast: false },
  { left: '78%', size: 10, duration: '10s', delay: '-2.5s', fast: true },
  { left: '85%', size: 14, duration: '13s', delay: '-6.5s', fast: false },
  { left: '91%', size: 11, duration: '11.5s', delay: '-4.5s', fast: true },
  { left: '96%', size: 15, duration: '14.5s', delay: '-1.5s', fast: false },
];

const STARS = [
  { top: '7%', left: '8%', size: 3, delay: '0s' },
  { top: '12%', left: '19%', size: 2, delay: '0.8s' },
  { top: '6%', left: '34%', size: 4, delay: '1.4s' },
  { top: '14%', left: '48%', size: 2, delay: '0.3s' },
  { top: '9%', left: '61%', size: 3, delay: '1.9s' },
  { top: '5%', left: '74%', size: 4, delay: '0.6s' },
  { top: '15%', left: '88%', size: 2, delay: '1.2s' },
  { top: '19%', left: '93%', size: 3, delay: '2.1s' },
  { top: '22%', left: '5%', size: 2, delay: '1.7s' },
  { top: '24%', left: '79%', size: 3, delay: '0.4s' },
];

const FAIRY_BULBS = [
  { color: '#FBBF24', delay: '0s' },
  { color: '#EF4444', delay: '0.4s' },
  { color: '#10B981', delay: '0.8s' },
  { color: '#FBBF24', delay: '1.2s' },
  { color: '#EF4444', delay: '1.6s' },
  { color: '#38BDF8', delay: '2.0s' },
  { color: '#10B981', delay: '0.3s' },
  { color: '#FBBF24', delay: '0.7s' },
  { color: '#EF4444', delay: '1.1s' },
  { color: '#10B981', delay: '1.5s' },
  { color: '#FBBF24', delay: '1.9s' },
  { color: '#EF4444', delay: '0.2s' },
];

/**
 * Full-screen Christmas Night Backdrop: twinkling stars + 2-layer animated snowfall.
 */
export const SnowfallBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0"
    >
      {/* Subtle Moon / Aurora Glow */}
      <div
        className="absolute -top-24 left-1/2 -translate-x-1/2 w-[540px] h-[280px] rounded-full opacity-20 blur-3xl"
        style={{ background: 'radial-gradient(circle, #FBBF24 0%, #10B981 45%, transparent 75%)' }}
      />

      {/* Twinkling Night Stars */}
      {STARS.map((star, idx) => (
        <span
          key={`star-${idx}`}
          className="absolute rounded-full bg-amber-200 animate-twinkle"
          style={{
            top: star.top,
            left: star.left,
            width: `${star.size}px`,
            height: `${star.size}px`,
            animationDelay: star.delay,
          }}
        />
      ))}

      {/* Two-speed Falling Snowflakes */}
      {SNOWFLAKES.map((flake, idx) => (
        <span
          key={`snow-${idx}`}
          className={`absolute top-0 select-none text-sky-100/55 ${
            flake.fast ? 'animate-snowfall-fast' : 'animate-snowfall-slow'
          }`}
          style={{
            left: flake.left,
            animationDuration: flake.duration,
            animationDelay: flake.delay,
            fontSize: `${flake.size}px`,
          }}
        >
          ❄
        </span>
      ))}
    </div>
  );
};

const ADMIN_SNOW_FLAKES: Array<{
  left: string;
  size: number;
  duration: string;
  delay: string;
  anim: 'slow' | 'fast' | 'drift';
  glyph: '❄' | '❅' | '✻';
  tone: string;
}> = [
  { left: '2%', size: 15, duration: '11.5s', delay: '-1.5s', anim: 'drift', glyph: '❄', tone: 'text-sky-500/45' },
  { left: '6%', size: 11, duration: '8.5s', delay: '-4.2s', anim: 'fast', glyph: '✻', tone: 'text-sky-600/40' },
  { left: '11%', size: 19, duration: '14s', delay: '-6.8s', anim: 'slow', glyph: '❅', tone: 'text-sky-500/40' },
  { left: '16%', size: 12, duration: '9.2s', delay: '-2.1s', anim: 'fast', glyph: '❄', tone: 'text-rose-400/35' },
  { left: '21%', size: 17, duration: '12.5s', delay: '-8.4s', anim: 'drift', glyph: '❄', tone: 'text-sky-600/45' },
  { left: '27%', size: 10, duration: '8s', delay: '-0.7s', anim: 'fast', glyph: '✻', tone: 'text-amber-500/40' },
  { left: '32%', size: 21, duration: '15s', delay: '-5.3s', anim: 'drift', glyph: '❅', tone: 'text-sky-500/40' },
  { left: '38%', size: 13, duration: '9.8s', delay: '-3.6s', anim: 'slow', glyph: '❄', tone: 'text-cyan-600/40' },
  { left: '44%', size: 16, duration: '11s', delay: '-7.1s', anim: 'drift', glyph: '✻', tone: 'text-sky-600/45' },
  { left: '49%', size: 11, duration: '8.4s', delay: '-1.9s', anim: 'fast', glyph: '❄', tone: 'text-sky-500/45' },
  { left: '55%', size: 18, duration: '13.5s', delay: '-9.2s', anim: 'slow', glyph: '❅', tone: 'text-sky-600/40' },
  { left: '61%', size: 12, duration: '9s', delay: '-4.8s', anim: 'fast', glyph: '✻', tone: 'text-rose-400/35' },
  { left: '66%', size: 20, duration: '14.5s', delay: '-2.6s', anim: 'drift', glyph: '❄', tone: 'text-sky-500/45' },
  { left: '72%', size: 14, duration: '10.2s', delay: '-6.1s', anim: 'slow', glyph: '❅', tone: 'text-cyan-600/40' },
  { left: '77%', size: 11, duration: '8.2s', delay: '-3.3s', anim: 'fast', glyph: '❄', tone: 'text-amber-500/40' },
  { left: '83%', size: 17, duration: '12.8s', delay: '-7.7s', anim: 'drift', glyph: '✻', tone: 'text-sky-600/45' },
  { left: '88%', size: 13, duration: '9.5s', delay: '-0.9s', anim: 'fast', glyph: '❄', tone: 'text-sky-500/45' },
  { left: '93%', size: 19, duration: '13.8s', delay: '-5.5s', anim: 'drift', glyph: '❅', tone: 'text-sky-600/40' },
  { left: '97%', size: 12, duration: '8.8s', delay: '-2.9s', anim: 'slow', glyph: '✻', tone: 'text-rose-400/35' },
];

const ADMIN_FROST_ORBS = [
  { left: '4%', size: 7, duration: '10.5s', delay: '-3s', anim: 'slow' as const },
  { left: '13%', size: 5, duration: '7.8s', delay: '-1.2s', anim: 'fast' as const },
  { left: '24%', size: 8, duration: '12s', delay: '-6.4s', anim: 'drift' as const },
  { left: '35%', size: 6, duration: '8.6s', delay: '-4.5s', anim: 'fast' as const },
  { left: '46%', size: 9, duration: '13.2s', delay: '-2.2s', anim: 'drift' as const },
  { left: '58%', size: 5, duration: '7.5s', delay: '-5.8s', anim: 'fast' as const },
  { left: '69%', size: 8, duration: '11.8s', delay: '-0.8s', anim: 'slow' as const },
  { left: '79%', size: 6, duration: '9.1s', delay: '-4.1s', anim: 'drift' as const },
  { left: '90%', size: 8, duration: '12.4s', delay: '-7.3s', anim: 'slow' as const },
  { left: '95%', size: 5, duration: '8.1s', delay: '-1.8s', anim: 'fast' as const },
];

/**
 * Lively multi-layered snowfall backdrop for the light warm-cream Admin dashboard.
 */
export const AdminSnowfallBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0"
    >
      {/* Subtle festive warm Noel sky aura along top corners */}
      <div
        className="absolute -top-28 -left-24 w-[440px] h-[280px] rounded-full opacity-35 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(254,205,211,0.75) 0%, rgba(253,230,138,0.35) 48%, transparent 75%)' }}
      />
      <div
        className="absolute -top-24 -right-24 w-[420px] h-[260px] rounded-full opacity-35 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(186,230,253,0.75) 0%, rgba(167,243,208,0.35) 50%, transparent 75%)' }}
      />

      {/* Layer 1: Soft glowing frost orbs */}
      {ADMIN_FROST_ORBS.map((orb, idx) => (
        <span
          key={`admin-orb-${idx}`}
          className={`absolute top-0 rounded-full bg-white/90 border border-sky-200/80 shadow-[0_0_8px_rgba(56,189,248,0.35)] ${
            orb.anim === 'fast'
              ? 'animate-snowfall-fast'
              : orb.anim === 'drift'
                ? 'animate-snowfall-drift'
                : 'animate-snowfall-slow'
          }`}
          style={{
            left: orb.left,
            width: `${orb.size}px`,
            height: `${orb.size}px`,
            animationDuration: orb.duration,
            animationDelay: orb.delay,
          }}
        />
      ))}

      {/* Layer 2 & 3: Lively multi-speed swirling snowflakes */}
      {ADMIN_SNOW_FLAKES.map((flake, idx) => (
        <span
          key={`admin-snow-${idx}`}
          className={`absolute top-0 select-none ${flake.tone} ${
            flake.anim === 'fast'
              ? 'animate-snowfall-fast'
              : flake.anim === 'drift'
                ? 'animate-snowfall-drift'
                : 'animate-snowfall-slow'
          }`}
          style={{
            left: flake.left,
            animationDuration: flake.duration,
            animationDelay: flake.delay,
            fontSize: `${flake.size}px`,
            textShadow: '0 1px 4px rgba(255, 255, 255, 0.95)',
          }}
        >
          {flake.glyph}
        </span>
      ))}
    </div>
  );
};

/**
 * Animated Christmas String Lights along top edge.
 */
export const ChristmasFairyLights: React.FC = () => (
  <div
    aria-hidden="true"
    className="relative z-10 w-full flex items-center justify-around px-4 pt-2 pb-1 overflow-hidden pointer-events-none"
  >
    <div className="absolute top-2 left-0 right-0 h-px bg-slate-700/70" />
    {FAIRY_BULBS.map((bulb, idx) => (
      <div key={idx} className="relative flex flex-col items-center">
        <span className="w-px h-2 bg-slate-600" />
        <span
          className="w-2.5 h-3.5 rounded-full animate-bulb"
          style={{
            backgroundColor: bulb.color,
            boxShadow: `0 0 10px ${bulb.color}`,
            animationDelay: bulb.delay,
          }}
        />
      </div>
    ))}
  </div>
);

export const NoelGarlandDivider: React.FC = () => (
  <div aria-hidden="true" className="flex items-center justify-center gap-3 my-3">
    <span className="h-px flex-1 bg-slate-700/70" />
    <TreePine className="w-4 h-4 shrink-0 animate-sway text-emerald-400" />
    <Sparkles className="w-3.5 h-3.5 shrink-0 animate-twinkle text-amber-400" />
    <Snowflake className="w-4 h-4 shrink-0 text-red-400" />
    <span className="h-px flex-1 bg-slate-700/70" />
  </div>
);

/**
 * Festive radial particle burst when gift opens or card reveals.
 */
export const FestiveBurst: React.FC = () => {
  const particles = Array.from({ length: 16 }, (_, idx) => {
    const angle = (idx / 16) * Math.PI * 2;
    const distance = 90 + (idx % 3) * 35;
    const colors = ['#FBBF24', '#EF4444', '#10B981', '#38BDF8'];
    return {
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance,
      color: colors[idx % colors.length],
      size: 6 + (idx % 3) * 3,
      delay: (idx % 4) * 0.04,
    };
  });

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden z-20"
    >
      {particles.map((p, idx) => (
        <motion.span
          key={idx}
          initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
          animate={{ x: p.x, y: p.y, scale: [0, 1.3, 0.4], opacity: [1, 1, 0] }}
          transition={{ duration: 0.9, delay: p.delay, ease: [0.16, 1, 0.3, 1] }}
          className="absolute rounded-full"
          style={{
            width: `${p.size}px`,
            height: `${p.size}px`,
            backgroundColor: p.color,
            boxShadow: `0 0 8px ${p.color}`,
          }}
        />
      ))}
    </div>
  );
};

const HERO_BOKEH = [
  { left: '12%', top: '26%', size: 32, delay: 0, duration: 5.2 },
  { left: '24%', top: '18%', size: 20, delay: 0.8, duration: 4.4 },
  { left: '76%', top: '20%', size: 28, delay: 0.4, duration: 5.8 },
  { left: '86%', top: '34%', size: 38, delay: 1.2, duration: 6.1 },
  { left: '18%', top: '52%', size: 22, delay: 1.5, duration: 4.9 },
  { left: '80%', top: '54%', size: 24, delay: 0.6, duration: 5.4 },
];

const HERO_CONFETTI = [
  { left: '27%', top: '24%', rotate: -25, delay: 0 },
  { left: '72%', top: '22%', rotate: 30, delay: 0.7 },
  { left: '16%', top: '68%', rotate: 40, delay: 1.2 },
  { left: '85%', top: '66%', rotate: -35, delay: 0.4 },
];



const GoldSnowflakeGlyph: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg aria-hidden="true" viewBox="0 0 32 32" className={className} fill="none">
    <g stroke="#E7C66E" strokeWidth="1.35" strokeLinecap="round">
      <line x1="16" y1="3" x2="16" y2="29" />
      <line x1="4.7" y1="9.5" x2="27.3" y2="22.5" />
      <line x1="27.3" y1="9.5" x2="4.7" y2="22.5" />
      <polyline points="13,6.5 16,9.5 19,6.5" />
      <polyline points="13,25.5 16,22.5 19,25.5" />
      <polyline points="6.5,13 10,12.5 9.5,9" />
      <polyline points="22.5,23 22,19.5 25.5,19" />
      <polyline points="22.5,9 22,12.5 25.5,13" />
      <polyline points="6.5,19 10,19.5 9.5,23" />
    </g>
  </svg>
);

const FourPointFlare: React.FC<{ className?: string; delay?: string }> = ({
  className = 'w-4 h-4',
  delay = '0s',
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    className={`animate-flare ${className}`}
    style={{ animationDelay: delay }}
    fill="none"
  >
    <path
      d="M12 1L14.1 9.9L23 12L14.1 14.1L12 23L9.9 14.1L1 12L9.9 9.9L12 1Z"
      fill="url(#hero-flare-grad)"
    />
    <defs>
      <radialGradient id="hero-flare-grad" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#FFFBEB" />
        <stop offset="55%" stopColor="#FCD34D" />
        <stop offset="100%" stopColor="#D97706" stopOpacity="0.2" />
      </radialGradient>
    </defs>
  </svg>
);

/**
 * Frosted Glass Christmas Tree & Gift Boxes Hero Banner (Zero Gold Borders)
 */
export const ChristmasHeroHeader: React.FC<{ title: string; burstId?: number }> = ({
  title,
  burstId = 0,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: -14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
      className="relative mb-3.5 sm:mb-5 rounded-[24px] overflow-hidden border border-white/[0.08] bg-[radial-gradient(ellipse_at_50%_32%,rgba(12,57,59,0.74)_0%,rgba(7,31,38,0.84)_55%,rgba(4,18,24,0.9)_100%)] backdrop-blur-xl shadow-[0_24px_60px_-14px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.1)] px-3.5 sm:px-4 pt-9 pb-4 sm:pt-10 sm:pb-5 text-center"
    >
      {/* Layer 4 Top Snow Drift Cap & Draped Christmas String Lights */}
      <CardSnowCap />
      <CardStringLights />

      {/* Warm Animated Golden Bokeh Orbs */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {HERO_BOKEH.map((orb, idx) => (
          <motion.span
            key={idx}
            animate={{
              y: [0, -8, 0],
              opacity: [0.14, 0.34, 0.14],
              scale: [0.95, 1.12, 0.95],
            }}
            transition={{
              duration: orb.duration,
              delay: orb.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className="absolute rounded-full bg-amber-300/35 blur-md"
            style={{
              left: orb.left,
              top: orb.top,
              width: `${orb.size}px`,
              height: `${orb.size}px`,
            }}
          />
        ))}

        {/* Floating Soft Confetti Accents */}
        {HERO_CONFETTI.map((conf, idx) => (
          <motion.span
            key={`conf-${idx}`}
            animate={{
              y: [0, -6, 2, 0],
              rotate: [conf.rotate, conf.rotate + 22, conf.rotate],
              opacity: [0.45, 0.9, 0.45],
            }}
            transition={{
              duration: 4.2,
              delay: conf.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className="absolute w-2.5 h-1 rounded-[1px] bg-gradient-to-r from-[#FFE9A8] to-[#FFB547]"
            style={{ left: conf.left, top: conf.top }}
          />
        ))}
      </div>

      {/* Subtle Diagonal Warm Sheen Sweep Across Stage */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-amber-200/[0.06] to-transparent animate-gold-sheen"
      />

      {/* Animated Centerpiece Scene: Metallic Gold Tree + StarLogo Topper + 6 Staggered Gift Boxes */}
      <div className="relative z-10 max-w-[260px] sm:max-w-[360px] mx-auto pt-2">
        {/* Ambient Sparkle Accents */}
        <FourPointFlare className="w-5 h-5 absolute top-8 left-4 sm:left-6" delay="0s" />
        <FourPointFlare className="w-4 h-4 absolute top-5 right-6 sm:right-8" delay="0.9s" />
        <FourPointFlare className="w-3.5 h-3.5 absolute bottom-8 left-1" delay="1.4s" />
        <GoldSnowflakeGlyph className="w-5 h-5 absolute top-2 left-14 opacity-80 animate-spin-slow" />
        <GoldSnowflakeGlyph className="w-4 h-4 absolute bottom-2 right-2 opacity-75 animate-spin-slow" />

        {/* Glowing StarLogo Tree Topper (same glow & 400ms flare as StarLogo + 4-point burst) */}
        <div className="absolute left-1/2 -translate-x-1/2 -top-1 sm:top-0 z-20 flex items-center justify-center">
          <StarSparkleBurst burstId={burstId} />
          <StarLogo size={36} />
        </div>

        <svg
          viewBox="0 0 360 156"
          className="w-full h-auto drop-shadow-[0_12px_20px_rgba(0,0,0,0.55)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="gold-tree-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFF7CC" />
              <stop offset="35%" stopColor="#F5CA5C" />
              <stop offset="72%" stopColor="#C88D22" />
              <stop offset="100%" stopColor="#7C500B" />
            </linearGradient>
            <linearGradient id="gold-box-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="50%" stopColor="#D4A034" />
              <stop offset="100%" stopColor="#8C6014" />
            </linearGradient>
            <linearGradient id="red-box-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#E12D39" />
              <stop offset="55%" stopColor="#B91C1C" />
              <stop offset="100%" stopColor="#6D1014" />
            </linearGradient>
            <linearGradient id="emerald-box-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#168A62" />
              <stop offset="55%" stopColor="#0D5C43" />
              <stop offset="100%" stopColor="#053325" />
            </linearGradient>
            <linearGradient id="ribbon-gold" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FFF3B0" />
              <stop offset="50%" stopColor="#EAB308" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <radialGradient id="floor-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FCD34D" stopOpacity="0.28" />
              <stop offset="55%" stopColor="#10B981" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#041218" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Polished Stage Reflection */}
          <ellipse cx="180" cy="142" rx="145" ry="12" fill="url(#floor-glow)" />

          {/* Back Left: Tall Gold Gift Box (3s staggered bounce) */}
          <g className="banner-gift-bob" style={{ animationDelay: '0s' }}>
            <rect x="82" y="76" width="44" height="44" rx="3" fill="url(#gold-box-grad)" stroke="#FDE68A" strokeOpacity="0.4" strokeWidth="0.8" />
            <rect x="79" y="72" width="50" height="9" rx="2" fill="#E8BE5A" />
            <rect x="100" y="72" width="8" height="48" fill="#FFF1B8" opacity="0.85" />
            <path d="M104 72 C95 62, 87 68, 95 72 Z M104 72 C113 62, 121 68, 113 72 Z" fill="url(#ribbon-gold)" />
          </g>

          {/* Back Right: Tall Crimson Gift Box (3s staggered bounce) */}
          <g className="banner-gift-bob" style={{ animationDelay: '-0.5s' }}>
            <rect x="228" y="68" width="50" height="52" rx="3" fill="url(#red-box-grad)" stroke="#FCA5A5" strokeOpacity="0.25" strokeWidth="0.8" />
            <rect x="225" y="64" width="56" height="10" rx="2" fill="#CF242E" />
            <rect x="249" y="64" width="8" height="56" fill="url(#ribbon-gold)" />
            <path d="M253 64 C242 52, 232 60, 243 64 Z M253 64 C264 52, 274 60, 263 64 Z" fill="url(#ribbon-gold)" />
          </g>

          {/* Center: Sculpted Metallic Gold Christmas Tree */}
          <g>
            {/* Tree Trunk */}
            <rect x="174" y="122" width="12" height="14" rx="2" fill="#8C5E12" />
            {/* Tier 4 (Bottom) */}
            <path d="M180 68 L138 124 Q180 130 222 124 Z" fill="url(#gold-tree-grad)" />
            {/* Tier 3 */}
            <path d="M180 50 L144 98 Q180 104 216 98 Z" fill="url(#gold-tree-grad)" />
            {/* Tier 2 */}
            <path d="M180 34 L152 74 Q180 79 208 74 Z" fill="url(#gold-tree-grad)" />
            {/* Tier 1 (Top) */}
            <path d="M180 20 L161 52 Q180 56 199 52 Z" fill="url(#gold-tree-grad)" />

            {/* Wrapping Gold Spiral Garland */}
            <path
              d="M167 45 Q182 52 195 49 M157 68 Q182 78 206 72 M147 93 Q182 106 216 97 M141 116 Q182 129 220 119"
              fill="none"
              stroke="#FFFBEB"
              strokeOpacity="0.65"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </g>

          {/* Front Left Outer: Crimson Red Gift Box (3s staggered bounce) */}
          <g className="banner-gift-bob" style={{ animationDelay: '-1.0s' }}>
            <rect x="46" y="106" width="46" height="34" rx="3" fill="url(#red-box-grad)" stroke="#FCA5A5" strokeOpacity="0.25" strokeWidth="0.8" />
            <rect x="43" y="101" width="52" height="8" rx="2" fill="#DC2626" />
            <rect x="65" y="101" width="8" height="39" fill="#991B1B" />
            <rect x="66.5" y="101" width="5" height="39" fill="#F87171" opacity="0.55" />
            <path d="M69 101 C60 91, 52 98, 61 101 Z M69 101 C78 91, 86 98, 77 101 Z" fill="#EF4444" />
          </g>

          {/* Front Left Inner: Champagne Gold Gift Box (3s staggered bounce) */}
          <g className="banner-gift-bob" style={{ animationDelay: '-1.5s' }}>
            <rect x="108" y="98" width="44" height="42" rx="3" fill="url(#gold-box-grad)" stroke="#FEF3C7" strokeOpacity="0.4" strokeWidth="0.8" />
            <rect x="105" y="93" width="50" height="8" rx="2" fill="#F3CA62" />
            <rect x="126" y="93" width="8" height="47" fill="#FFFBEB" opacity="0.8" />
            <path d="M130 93 C121 83, 113 90, 122 93 Z M130 93 C139 83, 147 90, 138 93 Z" fill="url(#ribbon-gold)" />
          </g>

          {/* Front Right Inner: Crimson Red Gift Box (3s staggered bounce) */}
          <g className="banner-gift-bob" style={{ animationDelay: '-2.0s' }}>
            <rect x="206" y="100" width="42" height="40" rx="3" fill="url(#red-box-grad)" stroke="#FCA5A5" strokeOpacity="0.25" strokeWidth="0.8" />
            <rect x="203" y="95" width="48" height="8" rx="2" fill="#DC2626" />
            <rect x="223" y="95" width="8" height="45" fill="url(#ribbon-gold)" />
            <path d="M227 95 C218 85, 210 92, 219 95 Z M227 95 C236 85, 244 92, 235 95 Z" fill="url(#ribbon-gold)" />
          </g>

          {/* Front Right Outer: Emerald Green Gift Box (3s staggered bounce) */}
          <g className="banner-gift-bob" style={{ animationDelay: '-2.5s' }}>
            <rect x="266" y="98" width="44" height="42" rx="3" fill="url(#emerald-box-grad)" stroke="#6EE7B7" strokeOpacity="0.3" strokeWidth="0.8" />
            <rect x="263" y="93" width="50" height="8" rx="2" fill="#15805B" />
            <rect x="284" y="93" width="8" height="47" fill="url(#ribbon-gold)" />
            <path d="M288 93 C279 83, 271 90, 280 93 Z M288 93 C297 83, 305 90, 296 93 Z" fill="url(#ribbon-gold)" />
          </g>
        </svg>
      </div>

      {/* Warm Cream-Gold Typography & Subtitle */}
      <div className="relative z-10 mt-1 space-y-1.5">
        <h1 className="font-festive-serif text-2xl sm:text-4xl font-extrabold uppercase tracking-[0.06em] bg-gradient-to-b from-[#FFF7C8] via-[#FFE9A8] to-[#D4A64A] bg-clip-text text-transparent drop-shadow-[0_3px_10px_rgba(0,0,0,0.65)] leading-tight">
          {title}
        </h1>

        <div className="flex items-center justify-center gap-2 text-xs sm:text-sm font-festive-serif tracking-wide text-[#FFE9A8]/90">
          <FourPointFlare className="w-3 h-3 shrink-0" delay="0.3s" />
          <span>Tiệc Tri Ân &amp; Trao Quà Bí Mật</span>
          <FourPointFlare className="w-3 h-3 shrink-0" delay="1.1s" />
        </div>
      </div>
    </motion.div>
  );
};

const UNBOX_SPARKS = Array.from({ length: 22 }, (_, idx) => {
  const angle = -Math.PI * 0.92 + (idx / 21) * Math.PI * 0.84;
  const radius = 85 + (idx % 4) * 32;
  const palette = ['#FFFBEB', '#FBBF24', '#F59E0B', '#EF4444', '#34D399', '#38BDF8'];
  return {
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius - 24,
    color: palette[idx % palette.length],
    size: 5 + (idx % 3) * 3,
    isStar: idx % 2 === 0,
    delay: 0.38 + (idx % 5) * 0.025,
  };
});

/**
 * 1.5-Second High-Impact ("WOW") 3D Gift Box Unboxing & Rising Noel Card Ceremony.
 * Phase 1 (0.00s - 0.42s): Intense charge-up vibration & warm aura compression.
 * Phase 2 (0.42s - 0.95s): Ribbon snaps open, 3D lid blasts off with shockwave & volumetric rays.
 * Phase 3 (0.95s - 1.50s): Star-crested Noel greeting card levitates out of the blazing core.
 */
export const GiftBoxUnboxingStage: React.FC = () => {
  return (
    <motion.div
      key="step-animating-unbox"
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.08, filter: 'brightness(1.35)' }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="relative overflow-hidden rounded-[24px] border border-white/[0.08] bg-[radial-gradient(ellipse_at_center,rgba(18,64,55,0.85)_0%,rgba(11,42,36,0.9)_58%,rgba(6,24,20,0.95)_100%)] backdrop-blur-xl px-5 pt-10 pb-7 sm:pt-11 sm:pb-8 text-center shadow-[0_24px_60px_-12px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.1)]"
    >
      <CardSnowCap />
      <CardStringLights />

      {/* 3D Unboxing Theatre Stage */}
      <div className="relative h-60 sm:h-64 w-full flex items-center justify-center overflow-visible">
        {/* 1. Ambient Charging & Erupting Core Glow */}
        <motion.div
          initial={{ scale: 0.5, opacity: 0.25 }}
          animate={{
            scale: [0.55, 0.75, 2.2, 2.6],
            opacity: [0.25, 0.55, 0.95, 0.7],
          }}
          transition={{
            duration: 1.45,
            times: [0, 0.28, 0.55, 1],
            ease: 'easeOut',
          }}
          className="pointer-events-none absolute w-36 h-36 rounded-full blur-2xl"
          style={{
            background:
              'radial-gradient(circle, rgba(254,240,138,0.95) 0%, rgba(245,158,11,0.55) 45%, rgba(16,185,129,0) 75%)',
          }}
        />

        {/* 2. Volumetric Rotating Golden God-Rays (Erupts when lid pops at 0.4s) */}
        <motion.div
          initial={{ scale: 0, opacity: 0, rotate: 0 }}
          animate={{
            scale: [0, 0.2, 1.55, 1.85],
            opacity: [0, 0, 0.9, 0.35],
            rotate: [0, 10, 65, 110],
          }}
          transition={{
            duration: 1.45,
            times: [0, 0.26, 0.55, 1],
            ease: 'easeOut',
          }}
          className="pointer-events-none absolute w-56 h-56 flex items-center justify-center"
        >
          <svg viewBox="0 0 200 200" className="w-full h-full">
            <defs>
              <radialGradient id="godray-grad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFFBEB" stopOpacity="0.95" />
                <stop offset="45%" stopColor="#FCD34D" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
              </radialGradient>
            </defs>
            {Array.from({ length: 12 }).map((_, i) => (
              <polygon
                key={i}
                points="100,100 91,8 109,8"
                fill="url(#godray-grad)"
                transform={`rotate(${i * 30} 100 100)`}
              />
            ))}
          </svg>
        </motion.div>

        {/* 3. Dual Expanding Golden Shockwave Rings at Climax */}
        <motion.div
          initial={{ scale: 0.2, opacity: 0 }}
          animate={{
            scale: [0.2, 0.3, 2.3],
            opacity: [0, 0.95, 0],
          }}
          transition={{
            duration: 1.1,
            delay: 0.36,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="pointer-events-none absolute w-28 h-28 rounded-full border-2 border-[#FEF08A] shadow-[0_0_25px_#FBBF24]"
        />
        <motion.div
          initial={{ scale: 0.2, opacity: 0 }}
          animate={{
            scale: [0.2, 0.4, 2.8],
            opacity: [0, 0.75, 0],
          }}
          transition={{
            duration: 1.2,
            delay: 0.44,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="pointer-events-none absolute w-28 h-28 rounded-full border border-[#D4AF37]"
        />

        {/* 4. 22 Radial Celebration Sparks, Stars & Ornaments */}
        {UNBOX_SPARKS.map((sp, idx) => (
          <motion.span
            key={idx}
            initial={{ x: 0, y: 16, scale: 0, opacity: 0 }}
            animate={{
              x: sp.x,
              y: sp.y,
              scale: [0, 1.45, 0.85],
              opacity: [0, 1, 0],
              rotate: [0, 180],
            }}
            transition={{
              duration: 0.95,
              delay: sp.delay,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="pointer-events-none absolute flex items-center justify-center"
            style={{
              width: `${sp.size * 2}px`,
              height: `${sp.size * 2}px`,
              color: sp.color,
            }}
          >
            {sp.isStar ? (
              <span
                className="block w-full h-full rounded-xs rotate-45"
                style={{
                  backgroundColor: sp.color,
                  boxShadow: `0 0 10px ${sp.color}`,
                }}
              />
            ) : (
              <span
                className="block w-full h-full rounded-full"
                style={{
                  backgroundColor: sp.color,
                  boxShadow: `0 0 10px ${sp.color}`,
                }}
              />
            )}
          </motion.span>
        ))}

        {/* 5. RISING LUXURY WAX-SEALED NOEL GREETING CARD (Emerges out of the open box!) */}
        <motion.div
          initial={{ y: 42, scale: 0.28, opacity: 0, rotateX: 35 }}
          animate={{
            y: [42, 34, -36, -46],
            scale: [0.28, 0.34, 1.06, 1.14],
            opacity: [0, 0, 1, 1],
            rotateX: [35, 25, -6, 0],
          }}
          transition={{
            duration: 1.45,
            times: [0, 0.32, 0.72, 1],
            ease: [0.16, 1, 0.3, 1],
          }}
          className="relative z-20 w-48 sm:w-52 rounded-2xl border border-white/[0.12] bg-[radial-gradient(ellipse_at_top,#124037_0%,#0B2A24_70%,#061814_100%)] px-3.5 py-3 shadow-[0_0_35px_rgba(245,199,107,0.45)]"
        >
          {/* Shimmering light beam across the rising card */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
            <div className="w-1/2 h-full bg-gradient-to-r from-transparent via-amber-100/30 to-transparent animate-gold-sheen" />
          </div>

          <div className="relative flex flex-col items-center gap-1">
            <StarLogo size={46} />
            <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#F5C76B]">
              Secret Santa 2026
            </div>
            <div className="font-festive-serif text-xs sm:text-sm font-bold text-[#FFF6E0]">
              Thiệp Giáng Sinh Bí Mật
            </div>
            <div className="w-20 h-1 rounded-full bg-gradient-to-r from-transparent via-[#F5C76B] to-transparent mt-0.5" />
          </div>
        </motion.div>

        {/* 6. 3D SCULPTED GIFT BOX BASE (Shakes 0-0.42s, recoils & glows open at 0.42s+) */}
        <motion.div
          initial={{ y: 28, scaleX: 1, scaleY: 1, rotate: 0 }}
          animate={{
            rotate: [0, -7, 8, -11, 11, -6, 3, 0, 0],
            scaleX: [1, 1.06, 0.94, 1.09, 0.93, 1.07, 0.97, 1, 0.96],
            scaleY: [1, 0.94, 1.06, 0.9, 1.08, 0.92, 1.03, 1, 0.94],
            y: [28, 28, 26, 29, 25, 34, 42, 48, 56],
            opacity: [1, 1, 1, 1, 1, 1, 0.95, 0.75, 0.4],
          }}
          transition={{
            duration: 1.45,
            times: [0, 0.08, 0.16, 0.24, 0.3, 0.38, 0.55, 0.78, 1],
            ease: 'easeInOut',
          }}
          className="absolute z-10 w-36 h-28 sm:w-40 sm:h-32 pointer-events-none"
        >
          <svg viewBox="0 0 180 135" className="w-full h-full overflow-visible">
            <defs>
              <linearGradient id="unbox-crimson-body" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#EF4444" />
                <stop offset="48%" stopColor="#B91C1C" />
                <stop offset="100%" stopColor="#5F090D" />
              </linearGradient>
              <linearGradient id="unbox-gold-ribbon" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="50%" stopColor="#EAB308" />
                <stop offset="100%" stopColor="#A16207" />
              </linearGradient>
              <radialGradient id="unbox-interior-fire" cx="50%" cy="20%" r="70%">
                <stop offset="0%" stopColor="#FFFBEB" />
                <stop offset="50%" stopColor="#FBBF24" />
                <stop offset="100%" stopColor="#B45309" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Floor Shadow */}
            <ellipse cx="90" cy="126" rx="72" ry="9" fill="rgba(0,0,0,0.6)" />

            {/* Blazing Golden Light Inside Open Box */}
            <ellipse cx="90" cy="24" rx="58" ry="18" fill="url(#unbox-interior-fire)" />

            {/* 3D Box Lower Body */}
            <rect
              x="24"
              y="24"
              width="132"
              height="96"
              rx="8"
              fill="url(#unbox-crimson-body)"
              stroke="#FDE68A"
              strokeOpacity="0.6"
              strokeWidth="1.5"
            />
            {/* Subtle 3D Side Shading */}
            <rect
              x="24"
              y="24"
              width="22"
              height="96"
              rx="6"
              fill="#FFFFFF"
              opacity="0.1"
            />
            <rect
              x="132"
              y="24"
              width="24"
              height="96"
              rx="6"
              fill="#000000"
              opacity="0.24"
            />

            {/* Vertical Metallic Gold Ribbon on Box Body */}
            <rect
              x="76"
              y="24"
              width="28"
              height="96"
              fill="url(#unbox-gold-ribbon)"
              stroke="#FFFBEB"
              strokeWidth="0.8"
            />
            {/* Horizontal Gold Trim Accent */}
            <rect
              x="24"
              y="66"
              width="132"
              height="14"
              fill="url(#unbox-gold-ribbon)"
              opacity="0.9"
            />
          </svg>
        </motion.div>

        {/* 7. 3D GIFT BOX LID & GOLDEN BOW (Blasts off & flips dramatically at 0.36s!) */}
        <motion.div
          initial={{ y: -14, x: 0, rotate: 0, scale: 1, opacity: 1 }}
          animate={{
            rotate: [0, -7, 8, -12, 12, -24, -46, -65],
            y: [-14, -14, -16, -12, -18, -96, -145, -175],
            x: [0, -3, 3, -4, 4, -26, -54, -75],
            scale: [1, 1.05, 0.96, 1.08, 1.12, 1.16, 1.05, 0.85],
            opacity: [1, 1, 1, 1, 1, 1, 0.65, 0],
          }}
          transition={{
            duration: 1.35,
            times: [0, 0.08, 0.16, 0.24, 0.3, 0.52, 0.78, 1],
            ease: [0.16, 1, 0.3, 1],
          }}
          className="absolute z-30 w-40 h-20 sm:w-44 sm:h-22 pointer-events-none"
        >
          <svg viewBox="0 0 190 85" className="w-full h-full overflow-visible">
            <defs>
              <linearGradient id="unbox-lid-red" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F87171" />
                <stop offset="45%" stopColor="#DC2626" />
                <stop offset="100%" stopColor="#7F1D1D" />
              </linearGradient>
              <linearGradient id="unbox-bow-gold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFBEB" />
                <stop offset="45%" stopColor="#FACC15" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>
            </defs>

            {/* Sculpted Double-Loop Gold Ribbon Bow on Top of Lid */}
            <path
              d="M95 36 C72 6, 42 16, 56 36 C66 44, 84 40, 95 36 Z"
              fill="url(#unbox-bow-gold)"
              stroke="#FFFBEB"
              strokeWidth="1"
            />
            <path
              d="M95 36 C118 6, 148 16, 134 36 C124 44, 106 40, 95 36 Z"
              fill="url(#unbox-bow-gold)"
              stroke="#FFFBEB"
              strokeWidth="1"
            />
            {/* Unfurling Ribbon Tails */}
            <path
              d="M88 36 Q65 18 35 12"
              stroke="#FDE047"
              strokeWidth="4.5"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M102 36 Q125 18 155 12"
              stroke="#FDE047"
              strokeWidth="4.5"
              strokeLinecap="round"
              fill="none"
            />
            {/* Center Ribbon Knot */}
            <ellipse
              cx="95"
              cy="34"
              rx="10"
              ry="7"
              fill="url(#unbox-bow-gold)"
              stroke="#FFFBEB"
              strokeWidth="1"
            />

            {/* 3D Box Lid Rim */}
            <rect
              x="16"
              y="36"
              width="158"
              height="28"
              rx="6"
              fill="url(#unbox-lid-red)"
              stroke="#FEF08A"
              strokeWidth="1.5"
            />
            {/* Center Gold Ribbon Strap on Lid */}
            <rect
              x="80"
              y="36"
              width="30"
              height="28"
              fill="url(#unbox-bow-gold)"
            />
          </svg>
        </motion.div>
      </div>

      {/* Caption & Shimmering Progress Indicator */}
      <div className="relative z-20 mt-1 space-y-1.5">
        <motion.h2
          initial={{ opacity: 0.7, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="font-festive-serif text-xl sm:text-2xl font-bold bg-gradient-to-b from-[#FFFBEB] via-[#FDE68A] to-[#D4AF37] bg-clip-text text-transparent"
        >
          Hộp Quà Bí Mật Đang Mở Tung...
        </motion.h2>
        <p className="text-xs text-[#FDE68A]/85">
          Dải ruy-băng vàng đã mở · Đang niêm phong thiệp Giáng Sinh của bạn
        </p>
      </div>
    </motion.div>
  );
};

