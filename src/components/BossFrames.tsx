import { delay, ink, serpent, Sparkles, TIER_METAL, type BossFrame, type FrameTier, type Point } from "./bossFrameKit";
import { Alarm, Chrono, Hydra, Kraken, Lava, Mecha, Meeting, Seen, Shade } from "./BossFramesMore";

/* ---------- 加班魔王: paper piles, falling reports and a mug that never empties ---------- */
const PILE = [0, 3, -2, 2, -3, 1, 4, -1, 2, -2, 3, 0];
function Pile({ x, count, gold }: { x: number; count: number; gold: boolean }) {
  return <>{PILE.slice(0, count).map((shift, i) => <g key={i} transform={`translate(${x + shift} ${104 - i * 5.2}) rotate(${shift * .9})`}>
    <rect x="-14" y="-4" width="28" height="5.6" rx="1" fill={i % 4 === 2 ? "#ffd84f" : i % 4 === 3 && gold ? "#ffc83d" : i % 2 ? "#fffdf3" : "#e8dfc8"} stroke={ink} strokeWidth="1.3"/>
    <path d={i % 3 ? "M-11-1.2H4" : "M-11-1.2H-3M8-1.2H11"} stroke={i % 4 === 2 ? "#c43f3f" : "#8b97ad"} strokeWidth="1.2"/></g>)}</>;
}
function Overtime(tier: FrameTier): BossFrame {
  const [metal, shine] = TIER_METAL[tier];
  const sheets: [number, number, number][] = [[-8, 12, -16], [108, 34, 14], [16, -8, 24], [64, -11, -12], ...(tier > 1 ? [[106, 4, 30], [38, -10, -30]] as [number, number, number][] : [])];
  return { glow: "#ffce7a99", behind: <>
    {tier > 1 && <><path d="M88 100C120 74 122 18 96-8" fill="none" stroke={ink} strokeWidth="6" strokeLinecap="round"/>
      <path d="M88 100C120 74 122 18 96-8" fill="none" stroke={metal} strokeWidth="3.4" strokeLinecap="round"/></>}
  </>, front: <>
    {sheets.map(([x, y, turn], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`}><g className="bf-fall" style={delay(i * 1.3)}>
      <path d="M-7-9H3L8-4V9H-7Z" fill={tier === 3 && i % 3 === 1 ? shine : "#fffdf3"} stroke={ink} strokeWidth="1.4" strokeLinejoin="round"/>
      <path d="M3-9V-4H8M-4-3H0M-4 1H5M-4 5H3" fill="none" stroke="#7d8aa3" strokeWidth="1.3"/></g></g>)}
    <Pile x={-2} count={tier === 1 ? 8 : 11} gold={tier === 3}/>
    <Pile x={99} count={4} gold={tier === 3}/>
    <g transform="translate(97 73)">
      {[-5, 1, 7].map((x, i) => <path key={x} className="bf-steam" style={delay(i * .8)} d={`M${x}-12C${x - 5}-18 ${x + 5}-23 ${x}-30S${x + 3}-40 ${x}-44`} fill="none" stroke="#fffaf0" strokeWidth="3.2" strokeLinecap="round"/>)}
      <path d="M10-4C20-6 20 9 9 7" fill="none" stroke={ink} strokeWidth="6.4"/><path d="M10-4C20-6 20 9 9 7" fill="none" stroke="#e5533d" strokeWidth="3.4"/>
      <path d="M-13-10H12L10 12H-11Z" fill="#e5533d" stroke={ink} strokeWidth="1.8" strokeLinejoin="round"/>
      <ellipse cx="-.5" cy="-10" rx="12.5" ry="3.6" fill="#5b2f18" stroke={ink} strokeWidth="1.6"/>
      <path d="M-7-1-3 1M6-1 2 1M-6 7Q-.5 2 5 7" fill="none" stroke="#fff4d8" strokeWidth="1.9" strokeLinecap="round"/>
    </g>
    {tier > 1 && <g transform="translate(92 -8) rotate(-28)">
      <path className="fx-twinkle" d="M-10 5-20 40H18L9 5Z" fill="#fff0a0" opacity=".34"/>
      <path d="M-11 6Q-10-8 0-9 10-8 11 6Z" fill={metal} stroke={ink} strokeWidth="1.8"/><ellipse cy="6" rx="10" ry="2.8" fill="#fff6bd" stroke={ink} strokeWidth="1.2"/></g>}
    {tier === 3 && <Sparkles at={[[-12, 40], [112, 50], [50, 106]]} color={shine}/>}
  </> };
}

/* ---------- 誤點機長: a departure board that scrolls, and a plane that circles ---------- */
const PLANE = "M15 0C15-2.4 11-3.2 7-3.2L1-3.2-6-14H-10L-6-3.2-11-3-15-8H-18L-16 0-18 8H-15L-11 3-6 3.2-10 14H-6L1 3.2 7 3.2C11 3.2 15 2.4 15 0Z";
const NOTICE = "DELAYED 誤點 ✈ GATE 99 ✈ ";
function Delay(tier: FrameTier, uid: string): BossFrame {
  const [metal, shine, dark] = TIER_METAL[tier];
  const cloud = "M-16 8C-24 7-24-3-15-4-13-13-1-14 3-7 11-11 19-4 15 2 20 8 13 9 13 9Z";
  return { glow: "#6fd0ff99", behind: <>
    {[[-6, 30, 1], [108, 58, .9], ...(tier > 1 ? [[104, 14, .7]] : [])].map(([x, y, s], i) => <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
      <path className="fx-sway" style={delay(i)} d={cloud} fill={i % 2 ? "#d8f1ff" : "#ffffff"} stroke={ink} strokeWidth="1.5"/></g>)}
  </>, front: <>
    <circle cx="50" cy="50" r="60" fill="none" stroke="#c9f1ff" strokeWidth="2.2" strokeDasharray="6 7" strokeLinecap="round" opacity=".85"/>
    <g className="bf-circle">{(tier === 3 ? [0, 180] : [0]).map(turn => <g key={turn} transform={`rotate(${turn + 28} 50 50)`}>
      {tier > 1 && <path d="M43-10A60 60 0 0 0 2 14L5 17A56 56 0 0 1 43-5Z" fill={shine} opacity=".85"/>}
      <g transform="translate(52 -10) scale(1.15)"><path d={PLANE} fill={turn ? shine : "#ffffff"} stroke={ink} strokeWidth="1.7" strokeLinejoin="round"/>
        <path d="M-15-7-17-1M-8-12-4-4M-8 12-4 4" stroke={tier === 3 ? "#e9a21c" : "#ff5b45"} strokeWidth="2.4"/><path d="M8-1.6H11" stroke="#2f86d6" strokeWidth="2"/></g></g>)}</g>
    {[14, 30, 46, 62, 78].map((x, i) => <circle key={x} className="bf-blink" style={{ animationDelay: `${i * .22 - 3}s` }} cx={x} cy="3" r="2.7" fill="#ffe14a" stroke={ink} strokeWidth="1"/>)}
    <g>
      <clipPath id={`${uid}board`}><rect x="-9" y="84" width="118" height="19" rx="2"/></clipPath>
      <rect x="-13" y="80" width="126" height="27" rx="4.5" fill={dark} stroke={ink} strokeWidth="1.8"/>
      <rect x="-11.4" y="81.6" width="122.8" height="23.8" rx="3.6" fill="none" stroke={metal} strokeWidth="2.4"/>
      <rect x="-9" y="84" width="118" height="19" rx="2" fill="#0b0d12"/>
      <g clipPath={`url(#${uid}board)`}><g className="bf-board" fill="#ffb21f" fontSize="15.5" fontWeight="800" fontFamily="ui-monospace,Menlo,monospace">
        <text x="-6" y="99" textLength="230">{NOTICE}</text><text x="224" y="99" textLength="230">{NOTICE}</text></g></g>
      <path d="M-9 90H109M-9 96.5H109" stroke="#0b0d12" strokeWidth=".7" opacity=".6"/>
    </g>
    {tier === 3 && <Sparkles at={[[-13, 74], [113, 78], [50, 111]]} color={shine}/>}
  </> };
}

/* ---------- 雷霆龍王: a dragon wound around the picture, with lightning behind it ---------- */
// From the tail, bottom right, clockwise to the neck, top right.
const COIL: Point[] = Array.from({ length: 81 }, (_, i) => {
  const t = i / 80, side = 100, r = 16, reach = 3.5;
  const run = side - 2 * r, arc = Math.PI * r / 2, long = 8 + 3 * run + 2 * arc - 6;
  let d = t * long;
  const wave = Math.sin(t * Math.PI * 7) * 2.6 + reach;
  const legs: [number, (d: number) => [number, number, number, number]][] = [
    [run + 8, d => [side - r + 8 - d, side, 0, 1]],
    [arc, d => { const a = Math.PI / 2 + d / r; return [r + r * Math.cos(a), side - r + r * Math.sin(a), Math.cos(a), Math.sin(a)]; }],
    [run, d => [0, side - r - d, -1, 0]],
    [arc, d => { const a = Math.PI + d / r; return [r + r * Math.cos(a), r + r * Math.sin(a), Math.cos(a), Math.sin(a)]; }],
    [run, d => [r + d, 0, 0, -1]],
  ];
  for (const [size, place] of legs) {
    if (d <= size || place === legs[4][1]) { const [x, y, nx, ny] = place(d); return [x + nx * wave, y + ny * wave]; }
    d -= size;
  }
  return [0, 0];
});
const DRAGON = serpent(COIL, t => 1 + 5.8 * Math.min(1, t * 1.5), 8.5);
const BOLTS = ["M-4 8-17 26-8 27-20 48-3 24-11 23Z", "M103 30 117 50 108 51 119 74 100 46 109 45Z", "M20 103 10 118 20 116 14 128 32 110 23 111Z", "M46-3 36-18 47-15 45-28 60-9 50-10Z", "M104 84 116 98 108 99 114 112 98 94 105 93Z"];
function Storm(tier: FrameTier): BossFrame {
  const [metal, shine] = TIER_METAL[tier];
  const [body, belly, deep] = tier === 3 ? ["#f3a51d", "#fff3b0", "#8f3fe0"] : ["#6a45f2", "#7ff0ff", "#30219c"];
  return { glow: "#8b7bffaa", behind: <>
    {BOLTS.slice(0, tier === 1 ? 3 : 5).map((d, i) => <path key={i} className="fx-bolt" style={delay(i * .5)} d={d} fill={i % 2 ? "#8ff4ff" : "#ffe44d"} stroke={ink} strokeWidth="1.4" strokeLinejoin="round"/>)}
  </>, front: <>
    <path d={DRAGON.spikes} fill={metal} stroke={ink} strokeWidth="1.2" strokeLinejoin="round"/>
    <path d={DRAGON.body} fill={body} stroke={ink} strokeWidth="1.8" strokeLinejoin="round"/>
    <path d={DRAGON.bands} fill="none" stroke={belly} strokeWidth="2" strokeLinecap="round"/>
    {[["translate(1 66)", 0], ["translate(46 100) rotate(-90)", 1]].map(([place, i]) => <g key={i} transform={String(place)}>
      <path d="M-5-7C6-9 9-4 11-1L18-4 14 1 20 3 13 5 15 11 8 7C3 9-3 8-6 5Z" fill={body} stroke={ink} strokeWidth="1.6" strokeLinejoin="round"/>
      <path d="M18-4 14 1M20 3 13 5M15 11 10 7" stroke={shine} strokeWidth="1.8" strokeLinecap="round"/></g>)}
    <g className="bf-nod"><g transform="translate(80 -2) rotate(20) scale(1.12)">
      <path d="M2-7C-4-18-13-21-22-20-15-15-11-9-6-3Z" fill={metal} stroke={ink} strokeWidth="1.6" strokeLinejoin="round"/>
      <path d="M8-9C6-19 0-25-9-28-5-20-2-13 1-6Z" fill={shine} stroke={ink} strokeWidth="1.6" strokeLinejoin="round"/>
      <path d="M-7-3-15 4-7 4-13 12-3 9-4 17 5 9Z" fill={deep} stroke={ink} strokeWidth="1.5" strokeLinejoin="round"/>
      <path d="M9 5 23 6 19 11 10 14 0 10Z" fill={deep} stroke={ink} strokeWidth="1.6" strokeLinejoin="round"/>
      <path d="M-7-2C-3-11 7-13 14-9L26-5C31-3 31 3 27 4L12 6 5 10-5 8Z" fill={body} stroke={ink} strokeWidth="1.8" strokeLinejoin="round"/>
      <path d="M13 5.8 14.5 10 17 5.4M21 5 22.6 8.6 25 4.4" fill="#fff" stroke={ink} strokeWidth=".9"/>
      <path d="M5-6 15-3 8 1Z" fill="#eaffff" stroke={ink} strokeWidth="1"/><path className="fx-twinkle" d="M8-4.6 13-2.8 9-.4Z" fill="#12b8ff"/>
      <circle cx="26" cy="-1.4" r="1.2" fill={ink}/>
      <path className="fx-sway" d="M27 2C35 5 35 13 29 18M24 4C28 11 25 17 19 21" fill="none" stroke={shine} strokeWidth="1.9" strokeLinecap="round"/>
    </g></g>
    {tier > 1 && <g transform="translate(101 62)"><circle className="fx-twinkle" r="12" fill="#8ff4ff" opacity=".5"/>
      <circle r="8" fill="#e9ffff" stroke={ink} strokeWidth="1.6"/><path d="M1.5-6-4 1H0L-1.5 6 4-1H0Z" fill="#ffc21c" stroke={ink} strokeWidth=".8"/></g>}
    {tier === 3 && <Sparkles at={[[-15, 86], [14, -15], [112, 24]]} color="#fff6c9"/>}
  </> };
}

const FRAMES: Record<string, (tier: FrameTier, uid: string) => BossFrame> = {
  "frame-boss-overtime": Overtime, "frame-boss-delay": Delay, "frame-boss-storm": Storm,
  "frame-boss-lava": Lava, "frame-boss-meeting": Meeting, "frame-boss-kraken": Kraken, "frame-boss-seen": Seen, "frame-boss-mecha": Mecha,
  "frame-boss-hydra": Hydra, "frame-boss-shade": Shade, "frame-boss-alarm": Alarm, "frame-boss-chrono": Chrono,
};

// The seal says the boss fell in its very first week. Reruns never give it.
export const FirstSeal = () => <g transform="translate(2 97) rotate(-8)">
  <path d="M-10-10H10V10H-10Z" fill="#d9293a" stroke="#fff1d6" strokeWidth="1.8" strokeLinejoin="round"/>
  <path d="M-10-10H10V10H-10Z" fill="none" stroke={ink} strokeWidth=".6"/>
  <text y="5.4" textAnchor="middle" fontSize="15" fontWeight="900" fill="#fff1d6" fontFamily="system-ui,sans-serif">首</text></g>;

export function bossFrame(id: string | undefined, tier: FrameTier, uid: string): BossFrame | null {
  return id && Object.hasOwn(FRAMES, id) ? FRAMES[id](tier, uid) : null;
}
