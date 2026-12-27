import { delay, ink, serpent, Sparkles, TIER_METAL, type BossFrame, type FrameTier, type Point } from "./bossFrameKit";

const at = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;
const turned = (angle: number, radius: number, x = 0, y = 0) => at(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);

/* ---------- 熔岩巨像: broken boulders around glowing cracks, dripping lava ---------- */
const ROCK = ["M-12-6-5-12 8-10 13-1 7 10-6 11-13 4Z", "M-11-9 3-12 12-6 11 7 1 12-12 6Z", "M-13-3-6-11 9-12 13 2 5 11-9 9Z"];
const WALL: [number, number, number, number][] = [
  [-3, 98, 1.35, 10], [-5, 74, 1, 80], [-4, 50, 1.15, 160], [-5, 26, .95, 40], [0, 2, 1.4, 200], [26, -5, 1, 20], [50, -6, 1.2, 100], [75, -4, .95, 300],
  [101, 2, 1.3, 60], [105, 27, 1, 140], [104, 51, 1.2, 250], [105, 76, .95, 0], [101, 100, 1.4, 90], [76, 105, 1, 190], [50, 106, 1.15, 30], [25, 105, .95, 120],
];
export function Lava(tier: FrameTier): BossFrame {
  const [metal, shine] = TIER_METAL[tier];
  return { glow: "#ff6a2baa", behind: <>
    {[[8, 1], [30, .8], [52, 1.25], [74, .85], [94, 1.05]].map(([x, s], i) => <g key={x} transform={`translate(${x} 0) scale(${s})`}>
      <path className="fx-flame" style={delay(i * .37)} d="M-11 4C-15-8-6-11-5-22 1-17 0-13 4-11 5-17 3-22 7-27 15-14 15-5 10 4Z" fill="#ff5a1f" stroke={ink} strokeWidth="1.4"/>
      <path className="fx-flame" style={delay(i * .37 + .2)} d="M-5 4C-7-4-1-6 0-14 7-7 7-2 5 4Z" fill="#ffd84f"/></g>)}
  </>, front: <>
    <rect x="-2" y="-2" width="104" height="104" rx="13" fill="none" stroke="#ff4a12" strokeWidth="11"/>
    <rect className="fx-twinkle" x="-2" y="-2" width="104" height="104" rx="13" fill="none" stroke="#ffd23f" strokeWidth="6"/>
    {WALL.map(([x, y, s, turn], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${turn}) scale(${s * .82})`}>
      <path d={ROCK[i % 3]} fill={tier === 3 && i % 4 === 0 ? metal : i % 2 ? "#4a3035" : "#5f4144"} stroke={ink} strokeWidth="2" strokeLinejoin="round"/>
      <path d={i % 2 ? "M-6-6 0-1-3 6M0-1 7 1" : "M-7 1 0-3 4 5M0-3 3-9"} fill="none" stroke="#ff8a2b" strokeWidth="1.8" strokeLinejoin="round"/></g>)}
    {[[14, 1.1], [38, .8], [63, 1.25], [88, .9]].map(([x, s], i) => <g key={x} transform={`translate(${x} 108) scale(${s})`}>
      <path d="M-6-9H6C6-3 3-3 3 4A3 3 0 0 1-3 4C-3-3-6-3-6-9Z" fill="#ff6a1f" stroke={ink} strokeWidth="1.3"/>
      <path className="bf-drip" style={delay(i * .9)} d="M0-4C3 1 4 3 4 5.5A4 4 0 0 1-4 5.5C-4 3-3 1 0-4Z" fill="#ffc43a" stroke={ink} strokeWidth="1.2"/></g>)}
    {tier > 1 && [[-9, 12, -52], [109, 14, 52], [-8, 86, -118], [108, 88, 118]].map(([x, y, turn], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`}>
      <path d="M-8 6-10-6-5-15 0-5 4-22 9-3 8 6Z" fill={metal} stroke={ink} strokeWidth="1.6" strokeLinejoin="round"/><path d="M4-22 4 5M-5-15-4 5" stroke={shine} strokeWidth="1.6"/></g>)}
    {tier === 3 && <><path d="M50-22 60-9 50 5 40-9Z" fill="#ff3d1f" stroke={ink} strokeWidth="1.8"/><path d="M50-22 50 5M40-9H60" stroke="#ffe27a" strokeWidth="1.8"/>
      <Sparkles at={[[-14, 44], [115, 40], [22, -17], [80, -16]]} color={shine}/></>}
  </> };
}

/* ---------- 會議黑洞: sticky notes spiral in, round and round ---------- */
const ARM = (turn: number) => {
  const outer: string[] = [], inner: string[] = [];
  for (let i = 0; i <= 14; i++) {
    const a = turn + i * .13, r = 72 - i * 1.5;
    outer.push(turned(a, r, 50, 50)); inner.unshift(turned(a, r - 1 - i * .85, 50, 50));
  }
  return `M${outer.join("L")}L${inner.join("L")}Z`;
};
const ARMS = [0, 1, 2, 3, 4, 5].map(i => ARM(i * Math.PI / 3));
const NOTES = ["#ffe45c", "#ff8fc0", "#7ce9ff", "#9cf08a", "#ffb35c", "#d9b3ff", "#fffdf3"];
export function Meeting(tier: FrameTier): BossFrame {
  const [metal, shine] = TIER_METAL[tier];
  const count = [5, 6, 7][tier - 1];
  return { glow: "#a94dffaa", behind: <>
    <circle cx="50" cy="50" r="67" fill="#1b0b3a" stroke={ink} strokeWidth="1.5"/>
    <g className="bf-whirl">{ARMS.map((d, i) => <path key={i} d={d} fill={i % 2 ? "#e06bff" : "#7a3cff"} opacity=".95"/>)}</g>
    <circle cx="50" cy="50" r="61" fill="none" stroke={metal} strokeWidth="1.8" strokeDasharray="2 6"/>
  </>, front: <>
    <rect x="1" y="1" width="98" height="98" rx="15" fill="none" stroke="#0b0418" strokeWidth="9"/>
    <rect x="-2.5" y="-2.5" width="105" height="105" rx="18" fill="none" stroke={metal} strokeWidth="2.6"/>
    <rect className="fx-twinkle" x="4" y="4" width="92" height="92" rx="12" fill="none" stroke="#d58bff" strokeWidth="1.8"/>
    {Array.from({ length: count }, (_, i) => <g key={i} transform={`translate(50 50) rotate(${i * 360 / count})`}>
      <g className="bf-suck" style={delay(i * 7 / count)}><g transform="translate(0 -61) rotate(14)">
        <path d="M-9-9H9V4L4 9H-9Z" fill={tier === 3 && i % 3 === 0 ? metal : NOTES[i]} stroke={ink} strokeWidth="1.7" strokeLinejoin="round"/>
        <path d="M9 4H4V9Z" fill={ink} opacity=".5"/><path d={i % 2 ? "M-5-4H5M-5 0H2M-5 4H-1" : "M-5-1-2 3 4-5"} fill="none" stroke={ink} strokeWidth="1.7" strokeLinecap="round"/></g></g></g>)}
    {tier > 1 && <g transform="translate(50 105)"><path d="M-27-8H27V8H-27Z" fill="#fffdf3" stroke={ink} strokeWidth="1.8" strokeLinejoin="round"/>
      <path d="M-27-8H27V-5H-27Z" fill={metal}/><text y="5.4" textAnchor="middle" fontSize="10" fontWeight="900" fill="#5b1fa8" fontFamily="system-ui,sans-serif">再五分鐘</text></g>}
    {tier === 3 && <Sparkles at={[[-10, -8], [110, -6], [112, 104]]} color={shine}/>}
  </> };
}

/* ---------- 深淵海妖: tentacles climb the picture out of the waves ---------- */
const curl = (points: Point[]) => {
  const line: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) for (let k = 0; k < 7; k++) {
    const [p0, p1, p2, p3] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]], t = k / 7;
    const mix = (j: 0 | 1) => .5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t * t * t);
    line.push([mix(0), mix(1)]);
  }
  return [...line, points[points.length - 1]];
};
const arm = (points: Point[], thick: number) => {
  const line = curl(points);
  return { ...serpent(line, t => thick * (1 - t * .82)), suckers: line.filter((_, i) => i % 5 === 2 && i < line.length - 8) };
};
const LONG = arm([[14, 111], [-6, 98], [-10, 72], [0, 50], [-9, 28], [0, 6], [20, -7], [33, 0], [29, 11], [20, 7]], 9);
const SHORT = arm([[30, 111], [20, 101], [30, 88], [42, 92], [39, 101]], 6);
function Tentacle({ shape, color, wait }: { shape: ReturnType<typeof arm>; color: string; wait: number }) {
  return <g className="bf-tentacle" style={delay(wait)}><path d={shape.body} fill={color} stroke={ink} strokeWidth="2" strokeLinejoin="round"/>
    {shape.suckers.map(([x, y], i) => <circle key={i} cx={x + 1.5} cy={y} r={3 - i * .22} fill="#ffc1d8" stroke={ink} strokeWidth=".9"/>)}</g>;
}
export function Kraken(tier: FrameTier): BossFrame {
  const [metal, shine] = TIER_METAL[tier];
  const skin = tier === 3 ? "#7a3fe0" : "#12a99c";
  return { glow: "#1fd6c4aa", behind: <>
    <path className="fx-sway" d="M-20 112C-24 84-12 66-18 44 0 60 100 60 118 44 112 66 124 84 120 112Z" fill="#0f5f8f" stroke={ink} strokeWidth="1.5"/>
    {tier > 1 && <g transform="translate(50 -6)"><path d="M0 10V-18M-13-14C-13-3 13-3 13-14" fill="none" stroke={ink} strokeWidth="7" strokeLinecap="round"/>
      <path d="M0 10V-18M-13-14C-13-3 13-3 13-14" fill="none" stroke={metal} strokeWidth="4" strokeLinecap="round"/><path d="M0-26 5-16H-5ZM-13-22-9-12H-17ZM13-22 17-12H9Z" fill={shine} stroke={ink} strokeWidth="1.2"/></g>}
  </>, front: <>
    <Tentacle shape={LONG} color={skin} wait={0}/>
    <g transform="translate(100 6) scale(-1 .94)"><Tentacle shape={LONG} color={skin} wait={1.7}/></g>
    <g transform="translate(-2 0)"><Tentacle shape={SHORT} color={skin} wait={.8}/></g>
    <g transform="translate(102 0) scale(-1 1)"><Tentacle shape={SHORT} color={skin} wait={2.4}/></g>
    <path className="bf-tide" d="M-20 101Q-12 93-4 101T12 101 28 101 44 101 60 101 76 101 92 101 108 101 120 101V114Q50 124-20 114Z" fill="#2fc4f0" stroke={ink} strokeWidth="1.7" strokeLinejoin="round"/>
    <path className="bf-tide" style={delay(1.2)} d="M-17 109Q-10 103-3 109T11 109 25 109 39 109 53 109 67 109 81 109 95 109 109 109" fill="none" stroke="#dffbff" strokeWidth="2.4" strokeLinecap="round"/>
    {[[-12, 90, 3.4], [112, 82, 4.2], [104, 96, 2.6], [-6, 98, 2.4]].map(([x, y, r], i) => <circle key={i} className="bf-bubble" style={delay(i * 1.1)} cx={x} cy={y} r={r} fill="#dffbff" fillOpacity=".55" stroke="#dffbff" strokeWidth="1.3"/>)}
    {tier === 3 && <><circle cx="50" cy="108" r="9" fill="#fff6e6" stroke={ink} strokeWidth="1.8"/><circle cx="47" cy="105" r="3" fill="#fff"/><path d="M38 110C40 120 60 120 62 110L56 114 50 118 44 114Z" fill={metal} stroke={ink} strokeWidth="1.4"/>
      <Sparkles at={[[50, 96], [-16, 20], [116, 24]]} color={shine}/></>}
  </> };
}

/* ---------- 已讀不回怪: a phone that keeps receiving, and only ever types … ---------- */
function Bubble({ x, y, w, mine, wait, color, text }: { x: number; y: number; w: number; mine?: boolean; wait: number; color: string; text?: string }) {
  return <g transform={`translate(${x} ${y})`}><g className="bf-pop" style={delay(wait)}>
    <path d={mine ? `M${-w}-8H${w}Q${w + 4}-8 ${w + 4}-4V4Q${w + 4} 8 ${w} 8L${w + 5} 15 ${w - 8} 8H${-w}Q${-w - 4} 8 ${-w - 4} 4V-4Q${-w - 4}-8 ${-w}-8Z`
      : `M${-w}-8H${w}Q${w + 4}-8 ${w + 4}-4V4Q${w + 4} 8 ${w} 8H${-w + 8}L${-w - 5} 15 ${-w} 8Q${-w - 4} 8 ${-w - 4} 4V-4Q${-w - 4}-8 ${-w}-8Z`}
    fill={color} stroke={ink} strokeWidth="1.8" strokeLinejoin="round"/>
    {text ? <text y="4" textAnchor="middle" fontSize="11" fontWeight="900" fill={ink} fontFamily="system-ui,sans-serif">{text}</text>
      : [-6, 0, 6].map((dot, i) => <circle key={dot} className="bf-blink" style={{ animationDelay: `${i * .3 - 3}s` }} cx={dot} r="2.3" fill={ink}/>)}</g></g>;
}
export function Seen(tier: FrameTier): BossFrame {
  const [metal, shine] = TIER_METAL[tier];
  return { glow: "#7be07aaa", behind: <>
    <rect x="-8" y="-13" width="116" height="126" rx="20" fill="#252d44" stroke={ink} strokeWidth="2"/>
    <rect x="-6" y="-11" width="112" height="122" rx="18" fill="none" stroke={metal} strokeWidth="3"/>
    <path d="M110 18V34M110 42V54" stroke={ink} strokeWidth="5" strokeLinecap="round"/><path d="M110 18V34M110 42V54" stroke={metal} strokeWidth="2.6" strokeLinecap="round"/>
    <path d="M36-6H64" stroke={ink} strokeWidth="5" strokeLinecap="round"/><circle cx="72" cy="-6" r="2.4" fill="#66d9ff"/>
  </>, front: <>
    <rect x="-3" y="98" width="106" height="13" rx="6.5" fill="#f2f6ff" stroke={ink} strokeWidth="1.6"/>
    <text x="46" y="108" fontSize="9" fontWeight="800" fill="#7a879e" textAnchor="middle" fontFamily="system-ui,sans-serif">對方正在輸入</text><circle cx="95" cy="104.5" r="5" fill="#3ccf5e" stroke={ink} strokeWidth="1.2"/>
    <path d="M93 102 98 104.5 93 107Z" fill="#fff"/>
    <Bubble x={-3} y={24} w={12} wait={0} color="#ffffff"/>
    <Bubble x={102} y={46} w={12} mine wait={1.4} color="#7ff08a"/>
    <Bubble x={-2} y={69} w={12} wait={2.7} color={tier === 3 ? metal : "#ffffff"}/>
    {tier > 1 && <Bubble x={101} y={81} w={9} mine wait={3.6} color={tier === 3 ? "#7ff08a" : "#d9ffd2"} text="已讀"/>}
    <g transform="translate(101 1)"><g className="bf-nudge"><circle r={tier > 1 ? 12 : 10} fill="#ff3b4e" stroke={ink} strokeWidth="1.8"/>
      <text y="4" textAnchor="middle" fontSize={tier > 1 ? 10 : 12} fontWeight="900" fill="#fff" fontFamily="system-ui,sans-serif">{["9", "99", "99+"][tier - 1]}</text></g></g>
    {tier === 3 && <Sparkles at={[[-13, -10], [-14, 92], [115, 104]]} color={shine}/>}
  </> };
}

/* ---------- 霓虹機甲: armour opens and shuts around a hunting crosshair ---------- */
export function Mecha(tier: FrameTier): BossFrame {
  const [metal, shine, dark] = TIER_METAL[tier];
  return { glow: "#ff3fd0aa", behind: <>
    {tier > 1 && [1, -1].map(side => <g key={side} transform={side < 0 ? "translate(100 0) scale(-1 1)" : undefined}>
      {[[0, 1], [18, .85], [35, .65]].map(([y, s]) => <path key={y} transform={`translate(0 ${26 + y}) scale(${s})`} d="M4-6-24-20-17-4-20 2 4 10Z" fill={y === 18 ? "#ff3fd0" : metal} stroke={ink} strokeWidth="1.8" strokeLinejoin="round"/>)}</g>)}
    {[26, 74].map((x, i) => <path key={x} className="fx-flame" style={delay(i * .3)} transform={`translate(${x} 104)`} d="M-8-4H8C8 6 3 9 0 20-3 9-8 6-8-4Z" fill="#38e8ff" stroke={ink} strokeWidth="1.4"/>)}
  </>, front: <>
    <path d="M8 1H92M8 99H92M1 8V92M99 8V92" stroke="#ff3fd0" strokeWidth="3.4"/><path className="bf-blink" d="M34 1H66M34 99H66M1 34V66M99 34V66" stroke="#fff" strokeWidth="1.8"/>
    {[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([sx, sy], i) => <g key={i} transform={`translate(${sx > 0 ? 0 : 100} ${sy > 0 ? 0 : 100}) scale(${sx} ${sy})`}><g className="bf-plate">
      <path d="M-11 34V2L2-11H37L30 6H15L6 15V28Z" fill={tier === 3 ? metal : "#e8edf8"} stroke={ink} strokeWidth="2" strokeLinejoin="round"/>
      <path d="M-11 34V2L-3-6V25Z" fill={tier === 3 ? dark : "#8f9cc0"} stroke={ink} strokeWidth="1.4" strokeLinejoin="round"/>
      <path d="M6-6H27M2 2 10-6" stroke="#ff3fd0" strokeWidth="2.8"/><circle cx="1" cy="1" r="3.2" fill="#38e8ff" stroke={ink} strokeWidth="1.3"/>
      <path d="M-11 14-18 18-11 26Z" fill={metal} stroke={ink} strokeWidth="1.5" strokeLinejoin="round"/></g></g>)}
    <g className="bf-scan"><circle r="11" fill="none" stroke={ink} strokeWidth="4"/><circle r="11" fill="none" stroke="#38ffe4" strokeWidth="2.2" strokeDasharray="12 5.3"/>
      <path d="M0-16V-7M0 16V7M-16 0H-7M16 0H7" stroke="#38ffe4" strokeWidth="2.2"/><circle r="1.8" fill="#ff3fd0"/></g>
    <g transform="translate(50 -8)"><path d="M-14 8-9-5H9L14 8 0 13Z" fill={metal} stroke={ink} strokeWidth="1.8" strokeLinejoin="round"/>
      <path d="M-8 2H8" stroke={ink} strokeWidth="6" strokeLinecap="round"/><path className="fx-twinkle" d="M-7 2H7" stroke="#ff3fd0" strokeWidth="3.4" strokeLinecap="round"/>
      {tier === 3 && <path d="M-3-5-20-18-9-4ZM3-5 20-18 9-4Z" fill={shine} stroke={ink} strokeWidth="1.5" strokeLinejoin="round"/>}</g>
    {tier === 3 && <Sparkles at={[[-14, 74], [115, 76], [50, 112]]} color={shine}/>}
  </> };
}

/* ---------- 報表九頭蛇: heads keep growing out of the bar chart ---------- */
const NECKS = ([
  [[50, 24], [44, 8], [56, -4], [50, -16]], [[18, 30], [2, 22], [6, 4], [-8, -5]], [[82, 30], [98, 22], [94, 4], [108, -5]],
  [[14, 60], [-6, 62], [-4, 44], [-16, 36]], [[86, 60], [106, 62], [104, 44], [116, 36]],
  [[34, 26], [24, 10], [32, -1], [22, -12]], [[66, 26], [76, 10], [68, -1], [78, -12]],
] as Point[][]).map(points => ({ shape: serpent(curl(points), t => 6 - t * 1.8), end: points[3], left: points[3][0] < 50 }));
export function Hydra(tier: FrameTier): BossFrame {
  const [metal, shine] = TIER_METAL[tier];
  const heads = [3, 5, 7][tier - 1];
  const bars = [16, 25, 20, 34, 28, 44];
  const colors = ["#ff6b6b", "#ffc83d", "#4aa8ff"];
  return { glow: "#4ccf6aaa", behind: <>
    {NECKS.slice(0, heads).map(({ shape, end: [x, y], left }, i) => <g key={i} className="bf-neck" style={delay(i * .55)}>
      <path d={shape.body} fill={i % 2 ? "#37b356" : "#5bdc6f"} stroke={ink} strokeWidth="1.8" strokeLinejoin="round"/><path d={shape.bands} fill="none" stroke="#e6ffb8" strokeWidth="1.7"/>
      <g transform={`translate(${x} ${y}) scale(${left ? -1 : 1} 1)`}>
        <path className="fx-twinkle" d="M12 2 20 1M17 1.5 21-2M17 1.5 21 5" stroke="#ff4057" strokeWidth="1.8" strokeLinecap="round"/>
        <path d="M-8 4C-10-8 0-11 7-7 15-5 16 2 11 5 3 9-5 9-8 4Z" fill={i % 2 ? "#37b356" : "#5bdc6f"} stroke={ink} strokeWidth="1.8" strokeLinejoin="round"/>
        <circle cx="3" cy="-3" r="3.4" fill="#fff" stroke={ink} strokeWidth="1.1"/><circle cx="4.2" cy="-2.6" r="1.6" fill={ink}/><path d="M-1-8 7-5" stroke={ink} strokeWidth="1.8" strokeLinecap="round"/>
        <path d="M2 4H12" stroke={ink} strokeWidth="1.2"/>{tier > 1 && <path d="M-7-7-5-15-1-10 2-16 5-9Z" fill={metal} stroke={ink} strokeWidth="1.2" strokeLinejoin="round"/>}</g></g>)}
  </>, front: <>
    <path d="M-12 106H113" stroke={ink} strokeWidth="6" strokeLinecap="round"/><path d="M-12 106H113" stroke={metal} strokeWidth="3" strokeLinecap="round"/>
    {bars.map((tall, i) => <g key={i} transform={`translate(${[-10, 5, 20, 72, 87, 102][i] + 2} 105)`}><g className="bf-bar" style={delay(i * .4)}>
      <path d={`M-5.5 0V${-tall}H5.5V0Z`} fill={tier === 3 ? i % 2 ? metal : "#ffe9a0" : colors[i % 3]} stroke={ink} strokeWidth="1.7" strokeLinejoin="round"/><path d={`M-2.5-2V${-tall + 3}`} stroke="#fff" strokeOpacity=".6" strokeWidth="1.8"/></g></g>)}
    <path className="bf-trend" d="M-11 82 9 72 30 80 M70 66 90 70 110 47" pathLength="100" fill="none" stroke="#ff3b4e" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/>
    <path d="M102 47 113 43 112 55Z" fill="#ff3b4e" stroke={ink} strokeWidth="1.2" strokeLinejoin="round"/>
    <g transform="translate(50 103)"><path d="M-17-7H17V8H-17Z" fill="#fffdf3" stroke={ink} strokeWidth="1.7" strokeLinejoin="round"/><path d="M-17-2H17M-17 3H17M-6-7V8M6-7V8" stroke="#3aa655" strokeWidth="1.3"/></g>
    {tier === 3 && <Sparkles at={[[-15, 58], [117, 70], [50, 90]]} color={shine}/>}
  </> };
}

/* ---------- 月影刺客: crossed blades behind, throwing stars that never stop ---------- */
const SHURIKEN = "M0-13 3.2-3.2 13 0 3.2 3.2 0 13-3.2 3.2-13 0-3.2-3.2Z";
export function Shade(tier: FrameTier): BossFrame {
  const [metal, shine, dark] = TIER_METAL[tier];
  return { glow: "#ff4d6daa", behind: <>
    <circle cx="50" cy="50" r="67" fill="#2b1440" stroke={ink} strokeWidth="1.6"/>
    <path d="M50-17A67 67 0 1 1-12 76 74 74 0 0 0 50-17Z" fill={tier === 3 ? "#ffd84f" : "#efe4ff"} stroke={ink} strokeWidth="1.6" strokeLinejoin="round"/>
    {[-1, 1].map(side => <g key={side} transform={`translate(50 50) scale(${side} 1) rotate(45)`}>
      <path d="M-7 66V-84C2-97 7-88 7-80V66Z" fill="#dfe8f7" stroke={ink} strokeWidth="2.2" strokeLinejoin="round"/><path d="M2 60V-82" stroke="#ff3355" strokeWidth="3"/>
      <path d="M-14 66H14V73H-14Z" fill={metal} stroke={ink} strokeWidth="2" strokeLinejoin="round"/><path d="M-6 73H6V95H-6Z" fill="#e4264a" stroke={ink} strokeWidth="2" strokeLinejoin="round"/>
      <path d="M-5 77 5 83M5 77-5 83M-5 86 5 92M5 86-5 92" stroke={shine} strokeWidth="1.7"/></g>)}
  </>, front: <>
    <rect x="1" y="1" width="98" height="98" rx="15" fill="none" stroke="#241232" strokeWidth="7"/><rect x="1" y="1" width="98" height="98" rx="15" fill="none" stroke={metal} strokeWidth="2"/>
    <g className="bf-scarf"><path d="M58 103C76 95 86 111 104 101 110 98 116 101 121 95 118 108 110 113 100 112 84 118 74 107 60 113Z" fill="#e4264a" stroke={ink} strokeWidth="1.8" strokeLinejoin="round"/>
      <path d="M62 107C78 101 88 114 104 106" fill="none" stroke="#ff8ba0" strokeWidth="1.8"/></g>
    <path d="M26 99C40 95 52 95 62 101V112C50 107 38 107 26 111Z" fill="#c4163a" stroke={ink} strokeWidth="1.8" strokeLinejoin="round"/>
    {[[-3, 47, 1.25], [103, 42, 1.25], ...(tier > 1 ? [[50, -4, 1.05]] : []), ...(tier > 2 ? [[22, 104, .9]] : [])].map(([x, y, s], i) => <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
      <g className="bf-spin" style={{ animationDirection: i % 2 ? "reverse" : "normal" }}><path d={SHURIKEN} fill={i > 1 ? metal : "#9fb0cc"} stroke={ink} strokeWidth="1.8" strokeLinejoin="round"/>
        <path d="M0-13V-3.2L3.2-3.2ZM13 0H3.2V3.2ZM0 13V3.2H-3.2ZM-13 0H-3.2V-3.2Z" fill={dark} opacity=".6"/><circle r="2.5" fill={ink}/></g></g>)}
    <path className="bf-slash" d="M-14 88Q46 62 114 6 60 74-14 88Z" fill="#fff"/>
    {tier === 3 && <Sparkles at={[[-12, 16], [113, 74], [84, -10]]} color={shine}/>}
  </> };
}

/* ---------- 死線鬧鐘: the picture is the clock, and it will not stop ringing ---------- */
const TICKS = Array.from({ length: 24 }, (_, i) => { const a = i * Math.PI / 12; return `M${turned(a, 63, 50, 52)}L${turned(a, i % 6 ? 59.5 : 57, 50, 52)}`; }).join("");
export function Alarm(tier: FrameTier): BossFrame {
  const [metal, shine] = TIER_METAL[tier];
  const red = tier === 3 ? "#ff9d1c" : "#f04438";
  return { glow: "#ff5a4faa", behind: <>
    {[[16, 108, 28], [84, 108, -28]].map(([x, y, turn]) => <g key={x} transform={`translate(${x} ${y}) rotate(${turn})`}><path d="M-5-10H5L4 13A4 4 0 0 1-4 13Z" fill={metal} stroke={ink} strokeWidth="1.8"/></g>)}
    {[[-4, -6, -42], [104, -6, 42]].map(([x, y, turn], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`}><g className="bf-ring" style={delay(i * .07)}>
      <path d="M-20 13C-22-12-10-18 0-18S22-12 20 13Z" fill={metal} stroke={ink} strokeWidth="2.2" strokeLinejoin="round"/><path d="M-14 7C-14-7-8-12-3-13" fill="none" stroke={shine} strokeWidth="3.2" strokeLinecap="round"/>
      <circle cy="-21" r="4" fill={red} stroke={ink} strokeWidth="1.6"/></g></g>)}
    <circle cx="50" cy="52" r="68" fill={red} stroke={ink} strokeWidth="2.2"/><circle cx="50" cy="52" r="64" fill="#fff8ea" stroke={ink} strokeWidth="1.5"/>
    <path d={TICKS} stroke={ink} strokeWidth="2.5" strokeLinecap="round"/>
  </>, front: <>
    <path d="M50-9V-22" stroke={ink} strokeWidth="6.5"/><path d="M50-9V-22" stroke="#8f9cb8" strokeWidth="3"/><g transform="translate(50 -10)"><g className="bf-hammer"><path d="M-9-19H9V-10H-9Z" fill={metal} stroke={ink} strokeWidth="1.8" strokeLinejoin="round"/></g></g>
    {[["M-24-21-31-28M-27-11-37-13M-14-29-17-38", 0], ["M124-21 131-28M127-11 137-13M114-29 117-38", .3]].map(([d, wait]) => <path key={wait} className="bf-blink" style={delay(Number(wait))} d={String(d)} transform="translate(50 0) scale(.86) translate(-50 6)" stroke="#ffe14a" strokeWidth="4" strokeLinecap="round"/>)}
    <g transform="translate(50 109)"><path d="M-24-9H24V9H-24Z" fill="#141a2e" stroke={ink} strokeWidth="1.8" strokeLinejoin="round"/><path d="M-22-7H22V7H-22Z" fill="none" stroke={metal} strokeWidth="1.8"/>
      <text className="bf-blink" y="5" textAnchor="middle" fontSize="13" fontWeight="900" letterSpacing="1" fill="#ff5a4f" fontFamily="ui-monospace,Menlo,monospace">{tier === 1 ? "23:59" : "00:01"}</text></g>
    {tier > 1 && [[-15, 52], [115, 52]].map(([x, y], i) => <g key={i} transform={`translate(${x} ${y})`}><g className="bf-spin" style={{ animationDuration: "6s" }}><path d="M-9-3-4-3-3-9H3L4-3 9-3V3L4 3 3 9H-3L-4 3-9 3Z" fill={metal} stroke={ink} strokeWidth="1.6" strokeLinejoin="round"/><circle r="2.5" fill={shine} stroke={ink} strokeWidth="1"/></g></g>)}
    {tier === 3 && <Sparkles at={[[4, 106], [96, 106], [-13, 76], [114, 26]]} color={shine}/>}
  </> };
}

/* ---------- 時空領主: gears drive each other while the pendulum swings ---------- */
const gear = (teeth: number, radius: number) => {
  const points: string[] = [], step = Math.PI * 2 / teeth;
  for (let i = 0; i < teeth; i++) for (const [turn, r] of [[-.3, radius * .8], [-.2, radius], [.2, radius], [.3, radius * .8]]) points.push(turned((i + turn) * step, r));
  return `M${points.join("L")}Z`;
};
const COGS: [number, number, number, number, number][] = [[1, 3, 24, 12, 1], [101, 97, 24, 12, 1], [99, 2, 17, 9, -1], [0, 99, 17, 9, -1], [38, -6, 13, 8, -1], [106, 58, 12, 8, -1]];
export function Chrono(tier: FrameTier): BossFrame {
  const [metal, shine, dark] = TIER_METAL[tier];
  const shades = tier === 3 ? [metal, "#8a4be8", "#ffe9a0"] : ["#8a4be8", metal, "#4c3aa8"];
  return { glow: "#ffc83daa", behind: <>
    <circle cx="50" cy="50" r="64" fill="none" stroke="#8a4be8" strokeWidth="2.4" strokeDasharray="1 5" strokeLinecap="round"/>
  </>, front: <>
    <rect x="1" y="1" width="98" height="98" rx="15" fill="none" stroke={ink} strokeWidth="9"/><rect x="1" y="1" width="98" height="98" rx="15" fill="none" stroke={metal} strokeWidth="5.5"/>
    <rect x="1" y="1" width="98" height="98" rx="15" fill="none" stroke={dark} strokeWidth="2" strokeDasharray="1.5 6"/>
    {COGS.slice(0, tier === 1 ? 4 : 6).map(([x, y, r, teeth, way], i) => <g key={i} transform={`translate(${x} ${y})`}><g className="bf-gear" style={{ animationDuration: `${teeth * .9}s`, animationDirection: way < 0 ? "reverse" : "normal" }}>
      <path d={gear(teeth, r)} fill={shades[i % 3]} stroke={ink} strokeWidth="1.8" strokeLinejoin="round"/><circle r={r * .55} fill="#1a1240" stroke={ink} strokeWidth="1.5"/>
      <path d={`M0 ${-r * .6}V${r * .6}M${-r * .6} 0H${r * .6}`} stroke={shades[i % 3]} strokeWidth={r * .16}/><circle r={r * .22} fill={shine} stroke={ink} strokeWidth="1.3"/></g></g>)}
    <g transform="translate(50 92)"><g className="bf-pendulum"><path d="M0 0V19" stroke={ink} strokeWidth="5"/><path d="M0 0V19" stroke={shine} strokeWidth="2.4"/>
      <circle cy="23" r="9" fill={metal} stroke={ink} strokeWidth="1.8"/><circle cy="23" r="5" fill="#8a4be8" stroke={ink} strokeWidth="1.2"/><path d="M0 19V23L3 25" fill="none" stroke="#fff" strokeWidth="1.5"/></g>
      <path d="M-13-6H13L8 5H-8Z" fill={metal} stroke={ink} strokeWidth="1.8" strokeLinejoin="round"/></g>
    {tier > 1 && <g transform="translate(-7 50)"><path d="M-7-14H7V-10C7-4 2-3 2 0S7 4 7 10V14H-7V10C-7 4-2 3-2 0S-7-4-7-10Z" fill="#e9f4ff" stroke={ink} strokeWidth="1.8" strokeLinejoin="round"/>
      <path d="M-5 13C-4 8 4 8 5 13ZM-4-7H4L0-2Z" fill="#ffc83d"/><path className="bf-blink" d="M0-2V9" stroke="#ffc83d" strokeWidth="1.5"/><path d="M-10-15H10M-10 15H10" stroke={ink} strokeWidth="5"/><path d="M-10-15H10M-10 15H10" stroke={metal} strokeWidth="2.6"/></g>}
    {tier === 3 && <Sparkles at={[[68, -12], [114, 32], [22, 112]]} color={shine}/>}
  </> };
}
