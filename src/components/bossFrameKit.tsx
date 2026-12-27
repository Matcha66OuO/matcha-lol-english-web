import type { CSSProperties, ReactNode } from "react";

// Limited frames dropped by the weekly bosses. Each one has its own outline,
// motion and palette, so it can be told apart at the size of the home avatar.
// The picture sits in 0..100; effects may spill about 18 units over each side.
export type FrameTier = 1 | 2 | 3;
export type BossFrame = { behind: ReactNode; front: ReactNode; glow: string };

export const ink = "#10172e";
// 銅、銀、金: beaten once, twice, three times.
export const TIER_METAL: Record<FrameTier, readonly [tone: string, light: string, dark: string]> = {
  1: ["#cf8350", "#ffd2a6", "#7a4020"], 2: ["#c6d4e8", "#ffffff", "#66789a"], 3: ["#ffc83d", "#fff6c9", "#a5681a"],
};
export const delay = (seconds: number): CSSProperties => ({ animationDelay: `${-seconds}s` });
const STAR = "M0-6 1.6-1.6 6 0 1.6 1.6 0 6-1.6 1.6-6 0-1.6-1.6Z";

export function Sparkles({ at, color, size = 1 }: { at: readonly (readonly [number, number])[]; color: string; size?: number }) {
  return <>{at.map(([x, y], i) => <g key={i} transform={`translate(${x} ${y}) scale(${size * (i % 2 ? .75 : 1.1)})`}>
    <path className="fx-twinkle" style={delay(i * .7)} d={STAR} fill={color} stroke={ink} strokeWidth=".7"/></g>)}</>;
}

// A tapering body along a line of points, with spikes on its outer side.
export type Point = readonly [x: number, y: number];
export function serpent(line: Point[], width: (t: number) => number, spike = 0) {
  const last = line.length - 1;
  const left: string[] = [], right: string[] = [], spikes: string[] = [], bands: string[] = [];
  const at = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  line.forEach(([x, y], i) => {
    const [ax, ay] = line[Math.max(0, i - 1)], [bx, by] = line[Math.min(last, i + 1)];
    const long = Math.hypot(bx - ax, by - ay) || 1, dx = (bx - ax) / long, dy = (by - ay) / long, w = width(i / last);
    left.push(at(x + dy * w, y - dx * w));
    right.unshift(at(x - dy * w, y + dx * w));
    if (i % 4 === 2 && w > 1.6) {
      bands.push(`M${at(x + dy * w * .1, y - dx * w * .1)}Q${at(x - dy * w * .6 + dx * 1.8, y + dx * w * .6 + dy * 1.8)} ${at(x - dy * w, y + dx * w)}`);
      if (spike) spikes.push(`M${at(x + dy * w * .5 - dx * 4.6, y - dx * w * .5 - dy * 4.6)}L${at(x + dy * (w + spike * w / 6) - dx * 4, y - dx * (w + spike * w / 6) - dy * 4)} ${at(x + dy * w * .5 + dx * 4, y - dx * w * .5 + dy * 4)}Z`);
    }
  });
  return { body: `M${left.join("L")}L${right.join("L")}Z`, spikes: spikes.join(""), bands: bands.join("") };
}
