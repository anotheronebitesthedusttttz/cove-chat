// Hand-drawn button outline, traced like a pencil.
//
// The first time a button is hovered or focused, two wobbly loops are drawn round it as SVG paths. CSS then reveals
// each along its length (stroke-dashoffset), so the pencil moves at an even pace all the way round, starts at the
// lower left (lower right on right-to-left pages, by mirroring), and overshoots its starting point a little the way
// a real loop does. Without this script the CSS falls back to the static double outline.

const SELECTOR = '.btn, .qs-copy';
const OUT = 6; // how far the outline sits outside the button, px
const NS = 'http://www.w3.org/2000/svg';

type Pt = [number, number];

/** A small, repeatable pseudo-random stream so every button keeps the same wobble between hovers. */
function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 10000) / 10000;
  };
}

/** Point and outward normal at distance `d` along a stadium (pill) of size w x h, clockwise from the top-left. */
function onPill(d: number, w: number, h: number): { p: Pt; n: Pt } {
  const r = h / 2;
  const L = Math.max(0, w - 2 * r);
  const arc = Math.PI * r;
  const per = 2 * L + 2 * arc;
  d = ((d % per) + per) % per;
  if (d < L) return { p: [r + d, 0], n: [0, -1] };
  d -= L;
  if (d < arc) {
    const a = -Math.PI / 2 + d / r;
    return { p: [w - r + r * Math.cos(a), r + r * Math.sin(a)], n: [Math.cos(a), Math.sin(a)] };
  }
  d -= arc;
  if (d < L) return { p: [w - r - d, h], n: [0, 1] };
  d -= L;
  const a = Math.PI / 2 + d / r;
  return { p: [r + r * Math.cos(a), r + r * Math.sin(a)], n: [Math.cos(a), Math.sin(a)] };
}

/** One wobbly loop as a smooth path (Catmull-Rom turned into cubic Beziers). */
function loop(w: number, h: number, seed: number, start: number, spread: number): string {
  const r = rng(seed);
  const per = 2 * Math.max(0, w - h) + Math.PI * h;
  const total = per * 1.07; // a little past the start, like a real pencil loop
  const steps = Math.max(28, Math.round(total / 9));
  const f1 = 2 + Math.floor(r() * 2);
  const f2 = 5 + Math.floor(r() * 3);
  const p1 = r() * Math.PI * 2;
  const p2 = r() * Math.PI * 2;
  const pts: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const { p, n } = onPill(start * per + t * total, w, h);
    // Gentle wobble, plus a slow drift outwards so the end of the loop rides just outside its start.
    const off = 1.1 * Math.sin(f1 * 2 * Math.PI * t + p1) + 0.45 * Math.sin(f2 * 2 * Math.PI * t + p2) + spread * t;
    pts.push([p[0] + n[0] * off, p[1] + n[1] * off]);
  }
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[i];
    const c = pts[i + 1];
    const e = pts[Math.min(pts.length - 1, i + 2)];
    const c1: Pt = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6];
    const c2: Pt = [c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${c[0].toFixed(1)} ${c[1].toFixed(1)}`;
  }
  return d;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function draw(el: HTMLElement): void {
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  if (!w || !h) return;
  const key = `${w}x${h}`;
  if (el.dataset.sk === key) return;
  el.querySelector(':scope > .sk-svg')?.remove();
  const W = w + OUT * 2;
  const H = h + OUT * 2;
  const seed = hash((el.textContent || '') + key);
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'sk-svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('width', String(W));
  svg.setAttribute('height', String(H));
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  // Inline size, so icon rules such as `.btn svg { width: 16px }` never shrink the outline.
  svg.style.width = `${W}px`;
  svg.style.height = `${H}px`;
  svg.style.maxWidth = 'none';
  // Start on the lower-left curve, then a second, lighter pass that starts a touch further round.
  const per = 2 * Math.max(0, W - H) + Math.PI * H;
  const lowerLeft = (2 * Math.max(0, W - H) + (Math.PI * H) / 2 + (Math.PI * H) / 2 * 0.25) / per;
  [
    { cls: 'sk-a', d: loop(W, H, seed, lowerLeft, 1.6) },
    { cls: 'sk-b', d: loop(W, H, seed + 7, lowerLeft + 0.03, -1.2) },
  ].forEach(({ cls, d }) => {
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('class', cls);
    path.setAttribute('d', d);
    path.setAttribute('pathLength', '1');
    svg.appendChild(path);
  });
  el.appendChild(svg);
  el.dataset.sk = key;
  el.classList.add('sk-on');
}

function onEnter(e: Event): void {
  const t = e.target;
  if (!(t instanceof Element)) return;
  const el = t.closest<HTMLElement>(SELECTOR);
  if (el && el.closest('.landing')) draw(el);
}

export function initSketchOutline(): void {
  document.addEventListener('pointerover', onEnter, { passive: true });
  document.addEventListener('focusin', onEnter);
}
