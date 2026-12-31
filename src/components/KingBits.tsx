import type { CSSProperties } from "react";

// What flies around a boss once it starts to lose: feathers from the slime's
// pillow, slips from the mummy, sparks from the golem. Each in a 24 by 24 box.
type Bit = { d: string; fill: string; line?: string; /** Rises instead of falling. */ up?: true };
const page = "M4 3 18 5 20 21 6 19Z", drop = "M12 2C16 9 19 12 19 16A7 7 0 0 1 5 16C5 12 8 9 12 2Z";
const BITS: Record<string, Bit> = {
  slime: { d: "M20 3C9 3 3 10 4 20L6 21C8 17 9 16 13 15 11 15 10 14 10 14 16 14 20 9 20 3Z", fill: "#fff" },
  worm: { d: page, fill: "#f3d9a4", line: "M8 9 16 10M8.5 13 16 14" },
  mummy: { d: "M7 1 17 2 16 21 13.5 19 11 21.5 8.5 19 6 21Z", fill: "#f1dcae", line: "M9.5 6H14M9.5 10H14M9.5 14H12" },
  yeti: { d: "M12 1 14 9 22 7 16 12 22 17 14 15 12 23 10 15 2 17 8 12 2 7 10 9Z", fill: "#eafaff" },
  hydra: { d: page, fill: "#f6e6c2", line: "M8 15V12M12 15.5V9M15.5 16V7" },
  gargoyle: { d: "M5 4 17 2 22 12 14 22 3 16Z", fill: "#b9aac9", line: "M9 6 13 12 10 17" },
  shade: { d: "M16 1A11.5 11.5 0 1 0 22 18 9 9 0 1 1 16 1Z", fill: "#ff3b4e" },
  vampire: { d: "M12 9 14 6 15 9C18 5 21 5 24 7 21 9 21 13 19 13 17 12 15 14 12 19 9 14 7 12 5 13 3 13 3 9 0 7 3 5 6 5 9 9L10 6Z", fill: "#e03a55" },
  ghost: { d: page, fill: "#efe6cf", line: "M8 9A1.5 1.5 0 1 0 11 9 1.5 1.5 0 1 0 8 9M13.5 10A1.5 1.5 0 1 0 16.5 10 1.5 1.5 0 1 0 13.5 10M8.5 15H16" },
  kraken: { d: "M12 3A9 9 0 1 0 12 21 9 9 0 1 0 12 3ZM8 7A3 3 0 0 1 11 6L9 10Z", fill: "#a9ecff", up: true },
  lava: { d: "M12 2 17 10 21 14 15 22 7 21 3 13 8 10Z", fill: "#ff9a2e", up: true },
  storm: { d: "M14 0 4 13H11L8 24 20 9H13Z", fill: "#ffe83d" },
  ink: { d: drop, fill: "#4f7bff", up: true },
};
// Fixed places, so they never jump when the screen draws again: left, size, seconds, delay.
const SPOTS = [[6, 26, 3.4, 0], [88, 30, 3, .7], [20, 18, 4.2, 1.3], [74, 20, 3.7, 2], [38, 16, 4.6, .4], [95, 18, 4, 2.5], [2, 34, 2.8, 1.7],
  [58, 15, 4.4, 3], [82, 36, 2.6, 1.1], [14, 32, 2.7, 2.2], [47, 22, 3.3, 2.7], [67, 28, 2.9, .2]] as const;

export function KingBits({ id, wild }: { id: string; wild: boolean }) {
  const { d, fill, line, up } = BITS[id];
  return <div className="king-bits" data-up={up} aria-hidden="true">{SPOTS.slice(0, wild ? 12 : 5).map(([left, size, time, delay], i) =>
    <svg key={i} viewBox="-1 -1 26 26" width={size} height={size} style={{ left: `${left}%`, "--time": `${time}s`, "--wait": `${-delay}s`, "--sway": `${i % 2 ? -34 : 34}px` } as CSSProperties}>
      <path d={d} fill={fill} stroke="#1a1020" strokeWidth="1.3" strokeLinejoin="round"/>{line && <path d={line} fill="none" stroke="#6b4a3a" strokeWidth="1.3" strokeLinecap="round"/>}</svg>)}</div>;
}
