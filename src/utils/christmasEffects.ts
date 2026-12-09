export interface StartSnowOptions {
  max?: number;
  density?: number;
  minR?: number;
  maxR?: number;
  speed?: number;
}

export interface SnowController {
  setBoost: (v: number) => void;
  destroy: () => void;
}

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  sw: number;
  a: number;
}

/**
 * Full-screen 2D canvas snowfall engine.
 * Preserves the exact physics & setBoost API while supporting <400px mobile
 * half-density scaling, 3x celebration snowfall density, and clean teardown.
 */
export function startSnow(
  canvas: HTMLCanvasElement,
  opts: StartSnowOptions = {}
): SnowController {
  const { max = 160, density = 9000, minR = 0.8, maxR = 3.4, speed = 1 } = opts;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { setBoost: () => undefined, destroy: () => undefined };
  }

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = window.innerWidth;
  let h = window.innerHeight;
  let flakes: Flake[] = [];
  let baseCount = 0;
  let t = 0;
  let boost = 1;
  let rafId = 0;
  let destroyed = false;

  const make = (init: boolean): Flake => {
    const z = Math.random();
    return {
      x: Math.random() * w,
      y: init ? Math.random() * h : -10,
      r: minR + z * (maxR - minR),
      vy: (0.3 + z * 1.1) * speed,
      sw: Math.random() * Math.PI * 2,
      a: 0.35 + z * 0.6,
    };
  };

  function computeCount(multiplier: number): number {
    const mobileScale = w < 400 ? 0.5 : 1;
    const effectiveMax = Math.max(4, Math.round(max * mobileScale));
    const effectiveDensity = density / mobileScale;
    const base = Math.round(Math.min(effectiveMax, (w * h) / effectiveDensity));
    baseCount = base;
    return Math.round(base * multiplier);
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = computeCount(boost > 1 ? boost : 1);
    flakes = Array.from({ length: n }, () => make(true));
    if (reduce) {
      ctx!.clearRect(0, 0, w, h);
    }
  }

  function frame() {
    if (destroyed) return;
    t += 0.004;
    const wind = Math.sin(t) * 0.5;
    ctx!.clearRect(0, 0, w, h);
    for (const f of flakes) {
      f.sw += 0.012;
      f.y += f.vy * boost;
      f.x += wind * f.r * 0.4 + Math.sin(f.sw) * 0.35;
      if (f.y > h + 10) Object.assign(f, make(false));
      if (f.x > w + 10) f.x = -10;
      if (f.x < -10) f.x = w + 10;
      ctx!.beginPath();
      ctx!.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx!.fillStyle = `rgba(255,255,255,${f.a})`;
      ctx!.fill();
    }
    rafId = window.requestAnimationFrame(frame);
  }

  window.addEventListener('resize', resize);
  resize();
  if (!reduce) {
    rafId = window.requestAnimationFrame(frame);
  }

  return {
    setBoost: (v: number) => {
      boost = v;
      if (reduce) return;
      const target = Math.max(baseCount, Math.round(baseCount * v));
      if (target > flakes.length) {
        const extra = target - flakes.length;
        for (let i = 0; i < extra; i++) {
          const f = make(false);
          f.y = -10 - Math.random() * h * 0.55;
          flakes.push(f);
        }
      } else if (target < flakes.length) {
        flakes.length = target;
      }
    },
    destroy: () => {
      destroyed = true;
      window.removeEventListener('resize', resize);
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      ctx!.clearRect(0, 0, w, h);
    },
  };
}

/**
 * Populate hanging Christmas bulbs along a sagging catenary-like wave.
 */
export function buildLights(container: HTMLElement, count = 16, loops = 3): void {
  const colors = ['#FFB547', '#FF5A5A', '#7BE495', '#FFE9A8'];
  for (let i = 0; i < count; i++) {
    const p = i / (count - 1);
    const sag = Math.abs(Math.sin(p * Math.PI * loops)) * 12;
    const b = document.createElement('span');
    b.className = 'bulb';
    b.style.left = p * 100 + '%';
    b.style.top = sag + 'px';
    b.style.setProperty('--c', colors[i % colors.length]);
    b.style.animationDelay = (Math.random() * 2).toFixed(2) + 's';
    container.appendChild(b);
  }
}

/**
 * Generates an SVG wire path matching the exact sag formula used by buildLights:
 * sag(p) = |sin(p * PI * loops)| * 12, drawn in a viewBox of `0 0 1000 26`.
 */
export function buildLightsWirePath(loops = 3, samples = 96): string {
  const points: string[] = [];
  for (let i = 0; i <= samples; i++) {
    const p = i / samples;
    const x = +(p * 1000).toFixed(2);
    const y = +(Math.abs(Math.sin(p * Math.PI * loops)) * 12 + 1).toFixed(2);
    points.push(`${i === 0 ? 'M' : 'L'}${x} ${y}`);
  }
  return points.join(' ');
}
