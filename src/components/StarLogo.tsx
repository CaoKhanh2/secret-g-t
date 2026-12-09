import React, { useCallback, useEffect, useId, useRef, useState } from 'react';

interface StarLogoProps {
  /** Pixel size (width & height). Recommended: 72-88px on front, 96-110px on back. */
  size?: number;
  className?: string;
  interactive?: boolean;
}

/**
 * Pure-SVG glowing 5-point Christmas star logo with unique per-instance
 * gradient/filter IDs (via useId) and a 400ms bright flare on hover/touch.
 */
export const StarLogo: React.FC<StarLogoProps> = ({
  size = 80,
  className = '',
  interactive = true,
}) => {
  const uid = useId().replace(/:/g, '');
  const fillId = `slFill-${uid}`;
  const haloId = `slHalo-${uid}`;
  const glowId = `slGlow-${uid}`;

  const [flaring, setFlaring] = useState(false);
  const timerRef = useRef<number | null>(null);

  const triggerFlare = useCallback(() => {
    if (!interactive) return;
    setFlaring(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setFlaring(false);
      timerRef.current = null;
    }, 400);
  }, [interactive]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  return (
    <svg
      className={`star-logo shrink-0 select-none ${
        flaring ? 'star-logo--flare' : ''
      } ${interactive ? 'pointer-events-auto cursor-pointer' : ''} ${className}`}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      onMouseEnter={triggerFlare}
      onPointerDown={triggerFlare}
    >
      <defs>
        <radialGradient id={fillId} cx="50%" cy="48%" r="55%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor="#FFF6E0" />
          <stop offset="100%" stopColor="#FFD98A" />
        </radialGradient>
        <radialGradient id={haloId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFE7B0" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#FFE7B0" stopOpacity="0" />
        </radialGradient>
        <filter id={glowId} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <circle className="sl-halo" cx="50" cy="50" r="50" fill={`url(#${haloId})`} />
      <g filter={`url(#${glowId})`}>
        <polygon
          fill={`url(#${fillId})`}
          points="50,4 61.2,34.6 93.8,35.8 68.1,55.9 77,87.2 50,69 23,87.2 31.9,55.9 6.2,35.8 38.8,34.6"
        />
        <g stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="0.8">
          <line x1="50" y1="50" x2="50" y2="4" />
          <line x1="50" y1="50" x2="93.8" y2="35.8" />
          <line x1="50" y1="50" x2="77" y2="87.2" />
          <line x1="50" y1="50" x2="23" y2="87.2" />
          <line x1="50" y1="50" x2="6.2" y2="35.8" />
        </g>
        <g stroke="#E8B860" strokeOpacity="0.35" strokeWidth="0.6">
          <line x1="50" y1="50" x2="61.2" y2="34.6" />
          <line x1="50" y1="50" x2="68.1" y2="55.9" />
          <line x1="50" y1="50" x2="50" y2="69" />
          <line x1="50" y1="50" x2="31.9" y2="55.9" />
          <line x1="50" y1="50" x2="38.8" y2="34.6" />
        </g>
        <circle cx="50" cy="50" r="5" fill="#FFFFFF" />
      </g>
    </svg>
  );
};
