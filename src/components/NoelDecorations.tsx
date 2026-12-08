import React from 'react';
import { motion } from 'motion/react';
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

const ArtDecoCorner: React.FC<{ className: string }> = ({ className }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 44 44"
    className={`w-8 h-8 sm:w-10 sm:h-10 text-[#D4AF37]/80 pointer-events-none ${className}`}
    fill="none"
  >
    <path d="M2 42V14L14 2H42" stroke="currentColor" strokeWidth="1.25" />
    <path d="M7 42V17L17 7H42" stroke="currentColor" strokeWidth="1" opacity="0.75" />
    <path d="M2 22H12V2" stroke="currentColor" strokeWidth="1" opacity="0.65" />
    <polygon points="10,10 13,13 10,16 7,13" fill="currentColor" opacity="0.8" />
  </svg>
);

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
 * Dynamic Art Deco Emerald & Gold Christmas Hero Header
 * Inspired by luxury emerald-navy night framing, metallic gold tree,
 * crimson/gold/emerald gift cluster, bokeh light orbs, and shimmering gold typography.
 */
export const ChristmasHeroHeader: React.FC<{ title: string }> = ({ title }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: -14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
      className="relative mb-3.5 sm:mb-5 rounded-2xl overflow-hidden border border-[#D4AF37]/40 bg-[radial-gradient(ellipse_at_50%_32%,#0C393B_0%,#071F26_55%,#041218_100%)] shadow-[0_18px_50px_-14px_rgba(0,0,0,0.85)] px-3.5 sm:px-4 pt-3 pb-3.5 sm:pt-4 sm:pb-5 text-center"
    >
      {/* Inner Art-Deco Hairline Border & Corner Filigrees */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-2.5 rounded-xl border border-[#D4AF37]/30"
      />
      <ArtDecoCorner className="absolute top-1.5 left-1.5" />
      <ArtDecoCorner className="absolute top-1.5 right-1.5 scale-x-[-1]" />
      <ArtDecoCorner className="absolute bottom-1.5 left-1.5 scale-y-[-1]" />
      <ArtDecoCorner className="absolute bottom-1.5 right-1.5 scale-[-1]" />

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

        {/* Floating Gold Confetti Ribbons */}
        {HERO_CONFETTI.map((conf, idx) => (
          <motion.span
            key={`conf-${idx}`}
            animate={{
              y: [0, -6, 2, 0],
              rotate: [conf.rotate, conf.rotate + 22, conf.rotate],
              opacity: [0.55, 1, 0.55],
            }}
            transition={{
              duration: 4.2,
              delay: conf.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className="absolute w-2.5 h-1 rounded-[1px] bg-gradient-to-r from-[#FDE68A] to-[#B45309]"
            style={{ left: conf.left, top: conf.top }}
          />
        ))}
      </div>

      {/* Subtle Diagonal Gold Sheen Sweep Across Stage */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-amber-200/[0.06] to-transparent animate-gold-sheen"
      />

      {/* Animated Centerpiece Scene: Metallic Gold Tree + 6 Gift Boxes + Snowflakes */}
      <div className="relative z-10 max-w-[260px] sm:max-w-[360px] mx-auto">
        {/* Ambient Sparkle Accents */}
        <FourPointFlare className="w-5 h-5 absolute top-8 left-4 sm:left-6" delay="0s" />
        <FourPointFlare className="w-4 h-4 absolute top-5 right-6 sm:right-8" delay="0.9s" />
        <FourPointFlare className="w-3.5 h-3.5 absolute bottom-8 left-1" delay="1.4s" />
        <GoldSnowflakeGlyph className="w-5 h-5 absolute top-2 left-14 opacity-80 animate-spin-slow" />
        <GoldSnowflakeGlyph className="w-4 h-4 absolute bottom-2 right-2 opacity-75 animate-spin-slow" />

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

          {/* Back Left: Tall Gold Gift Box */}
          <motion.g
            animate={{ y: [0, -2.5, 0] }}
            transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
          >
            <rect x="82" y="76" width="44" height="44" rx="3" fill="url(#gold-box-grad)" stroke="#FDE68A" strokeOpacity="0.45" strokeWidth="0.8" />
            <rect x="79" y="72" width="50" height="9" rx="2" fill="#E8BE5A" />
            <rect x="100" y="72" width="8" height="48" fill="#FFF1B8" opacity="0.85" />
            <path d="M104 72 C95 62, 87 68, 95 72 Z M104 72 C113 62, 121 68, 113 72 Z" fill="url(#ribbon-gold)" />
          </motion.g>

          {/* Back Right: Tall Crimson Gift Box */}
          <motion.g
            animate={{ y: [0, -3, 0] }}
            transition={{ duration: 4.1, delay: 0.4, repeat: Infinity, ease: 'easeInOut' }}
          >
            <rect x="228" y="68" width="50" height="52" rx="3" fill="url(#red-box-grad)" stroke="#FCA5A5" strokeOpacity="0.25" strokeWidth="0.8" />
            <rect x="225" y="64" width="56" height="10" rx="2" fill="#CF242E" />
            <rect x="249" y="64" width="8" height="56" fill="url(#ribbon-gold)" />
            <path d="M253 64 C242 52, 232 60, 243 64 Z M253 64 C264 52, 274 60, 263 64 Z" fill="url(#ribbon-gold)" />
          </motion.g>

          {/* Center: Sculpted Metallic Gold Christmas Tree */}
          <motion.g
            animate={{ scale: [1, 1.018, 1] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '180px 134px' }}
          >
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

            {/* Glowing Topper Star */}
            <motion.g
              animate={{ scale: [0.94, 1.14, 0.94], opacity: [0.88, 1, 0.88] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '180px 14px' }}
            >
              <circle cx="180" cy="14" r="11" fill="#FDE047" opacity="0.22" />
              <polygon
                points="180,3 183,10 190.5,10.5 184.8,15.2 186.6,22.5 180,18.4 173.4,22.5 175.2,15.2 169.5,10.5 177,10"
                fill="#FFFBEB"
                stroke="#F59E0B"
                strokeWidth="0.9"
              />
            </motion.g>
          </motion.g>

          {/* Front Left Outer: Crimson Red Gift Box */}
          <motion.g
            animate={{ y: [0, -2, 0] }}
            transition={{ duration: 3.2, delay: 0.2, repeat: Infinity, ease: 'easeInOut' }}
          >
            <rect x="46" y="106" width="46" height="34" rx="3" fill="url(#red-box-grad)" stroke="#FCA5A5" strokeOpacity="0.25" strokeWidth="0.8" />
            <rect x="43" y="101" width="52" height="8" rx="2" fill="#DC2626" />
            <rect x="65" y="101" width="8" height="39" fill="#991B1B" />
            <rect x="66.5" y="101" width="5" height="39" fill="#F87171" opacity="0.55" />
            <path d="M69 101 C60 91, 52 98, 61 101 Z M69 101 C78 91, 86 98, 77 101 Z" fill="#EF4444" />
          </motion.g>

          {/* Front Left Inner: Champagne Gold Gift Box */}
          <motion.g
            animate={{ y: [0, -2.5, 0] }}
            transition={{ duration: 3.8, delay: 0.6, repeat: Infinity, ease: 'easeInOut' }}
          >
            <rect x="108" y="98" width="44" height="42" rx="3" fill="url(#gold-box-grad)" stroke="#FEF3C7" strokeOpacity="0.45" strokeWidth="0.8" />
            <rect x="105" y="93" width="50" height="8" rx="2" fill="#F3CA62" />
            <rect x="126" y="93" width="8" height="47" fill="#FFFBEB" opacity="0.8" />
            <path d="M130 93 C121 83, 113 90, 122 93 Z M130 93 C139 83, 147 90, 138 93 Z" fill="url(#ribbon-gold)" />
          </motion.g>

          {/* Front Right Inner: Crimson Red Gift Box */}
          <motion.g
            animate={{ y: [0, -2.5, 0] }}
            transition={{ duration: 3.5, delay: 0.8, repeat: Infinity, ease: 'easeInOut' }}
          >
            <rect x="206" y="100" width="42" height="40" rx="3" fill="url(#red-box-grad)" stroke="#FCA5A5" strokeOpacity="0.25" strokeWidth="0.8" />
            <rect x="203" y="95" width="48" height="8" rx="2" fill="#DC2626" />
            <rect x="223" y="95" width="8" height="45" fill="url(#ribbon-gold)" />
            <path d="M227 95 C218 85, 210 92, 219 95 Z M227 95 C236 85, 244 92, 235 95 Z" fill="url(#ribbon-gold)" />
          </motion.g>

          {/* Front Right Outer: Emerald Green Gift Box */}
          <motion.g
            animate={{ y: [0, -2, 0] }}
            transition={{ duration: 3.9, delay: 0.3, repeat: Infinity, ease: 'easeInOut' }}
          >
            <rect x="266" y="98" width="44" height="42" rx="3" fill="url(#emerald-box-grad)" stroke="#6EE7B7" strokeOpacity="0.3" strokeWidth="0.8" />
            <rect x="263" y="93" width="50" height="8" rx="2" fill="#15805B" />
            <rect x="284" y="93" width="8" height="47" fill="url(#ribbon-gold)" />
            <path d="M288 93 C279 83, 271 90, 280 93 Z M288 93 C297 83, 305 90, 296 93 Z" fill="url(#ribbon-gold)" />
          </motion.g>
        </svg>
      </div>

      {/* Metallic Gold Typography & Subtitle */}
      <div className="relative z-10 mt-1 space-y-1.5">
        <h1 className="font-festive-serif text-2xl sm:text-4xl font-extrabold uppercase tracking-[0.06em] bg-gradient-to-b from-[#FFF7C8] via-[#F2C65A] to-[#B67E1E] bg-clip-text text-transparent drop-shadow-[0_3px_10px_rgba(0,0,0,0.65)] leading-tight">
          {title}
        </h1>

        <div className="flex items-center justify-center gap-2 text-xs sm:text-sm font-festive-serif tracking-wide text-[#FDE68A]/90">
          <FourPointFlare className="w-3 h-3 shrink-0" delay="0.3s" />
          <span>Tiệc Tri Ân &amp; Trao Quà Bí Mật</span>
          <FourPointFlare className="w-3 h-3 shrink-0" delay="1.1s" />
        </div>
      </div>
    </motion.div>
  );
};
