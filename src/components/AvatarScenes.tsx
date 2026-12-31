import type { ReactNode } from "react";

// The special editions (V2.49.1) each have a pose and a drawing style of their own,
// so each brings its own backdrop in that style and its own place in the frame.
// place: x, y and size of the square picture, in the 100-unit frame.
type Scene = { place: [number, number, number]; back: ReactNode; front?: ReactNode };

const rays = (x: number, y: number, count: number, fill: string, wide = .5) => <path fill={fill} d={Array.from({ length: count }, (_, i) => {
  const at = (turn: number) => { const a = (i + turn) * 2 * Math.PI / count; return `${(x + 150 * Math.cos(a)).toFixed(1)} ${(y + 150 * Math.sin(a)).toFixed(1)}`; };
  return `M${x} ${y}L${at(0)} ${at(wide)}Z`;
}).join("")}/>;
const dots = (fill: string, from: number, step: number, grow: number) => <g fill={fill}>{Array.from({ length: Math.ceil((104 - from) / step) }, (_, row) =>
  Array.from({ length: Math.ceil(104 / step) }, (_, col) => <circle key={`${row}-${col}`} cx={col * step + (row % 2) * step / 2} cy={from + row * step} r={Math.min(step * .48, .4 + row * grow)}/>))}</g>;
const star = (x: number, y: number, r: number, fill: string) => <path key={`${x}-${y}`} fill={fill} d={`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`}/>;
const wave = (y: number, high: number, long: number, shift = 0) => `M${shift - long} ${y}` + `q${long / 4} ${-high} ${long / 2} 0t${long / 2} 0`.repeat(Math.ceil(100 / long) + 2) + "V104H-40Z";

export const SCENES: Record<string, Scene> = {
  // Travel poster: big flat planet and sun rays.
  "avatar-astronaut-sp": { place: [-6, -13, 114], back: <>
    <rect width="100" height="100" fill="#17616a"/>{rays(20, 104, 18, "#1f7a7c")}
    <circle cx="78" cy="25" r="17" fill="#f7d488"/><path d="M53 33Q78 36 102 14" stroke="#e8803c" strokeWidth="4" fill="none"/>
    <path d="M0 104V84Q50 62 100 88V104Z" fill="#0e3f4c"/>
    {[[12, 14, 3], [40, 8, 2], [92, 58, 3], [8, 56, 2]].map(([x, y, r]) => star(x, y, r, "#fbeec4"))}</> },
  // Stained glass: pale panes held by lead.
  "avatar-aurora-sp": { place: [-9, -5, 116], back: <>
    <rect width="100" height="100" fill="#ffe7a3"/>
    <g stroke="#3a3340" strokeWidth="1.5"><path d="M0 0H42L30 34 0 46Z" fill="#ffd0dc"/><path d="M42 0H100V30L62 40Z" fill="#ffc46b"/><path d="M100 30V72L66 60 62 40Z" fill="#ff9f8e"/>
      <path d="M0 46 30 34 34 72 0 84Z" fill="#c9f0dc"/><path d="M0 84 34 72 60 100H0Z" fill="#9fdcea"/><path d="M66 60 100 72V100H60Z" fill="#ffdf7e"/><circle cx="50" cy="40" r="25" fill="#fff6d2"/></g></> },
  // Silhouette and neon: hanging from the top of the frame, in front of a huge moon.
  "avatar-bat-sp": { place: [-8, -17, 116], back: <>
    <rect width="100" height="100" fill="#ff4f8b"/><rect y="52" width="100" height="50" fill="#ff7a5c"/><circle cx="50" cy="56" r="37" fill="#ffe36b"/><circle cx="50" cy="56" r="42" fill="none" stroke="#ffe36b" strokeWidth="1.4" opacity=".7"/>
    <g fill="#2b0626"><path d="M0 104V84L10 74 18 86 27 78 36 104ZM100 104V80L90 72 82 86 74 80 66 104Z"/><path d="M8 34Q12 29 15 33 18 29 23 34 18 33 15.5 37 12 33 8 34ZM80 22Q84 17 87 21 90 17 95 22 90 21 87.5 25 84 21 80 22Z"/></g></> },
  // Comic panel: speed lines and dots.
  "avatar-comet-sp": { place: [-54, -37, 158], back: <>
    <rect width="100" height="100" fill="#20c4e8"/>{rays(-12, -8, 44, "#6fe3f7", .4)}{dots("#0a7fc0", 58, 5.5, .32)}</> },
  // Ink wash on rice paper, with a red sun.
  "avatar-dragon-sp": { place: [-4, -6, 112], back: <>
    <rect width="100" height="100" fill="#f4e8cd"/><circle cx="46" cy="55" r="22" fill="#e0452f" opacity=".45"/>
    <path d="M0 88Q14 64 26 78 38 54 54 80 68 66 78 82 90 70 100 84V104H0Z" fill="#6f7672" opacity=".42"/><path d="M0 96Q22 80 44 92T100 90V104H0Z" fill="#3f4745" opacity=".5"/>
    <path d="M6 22H34M12 26H26M66 70H96M74 74H90" stroke="#8d8f86" strokeWidth="1.6" opacity=".45"/></> },
  // Illuminated manuscript: blue ground, gold lattice.
  "avatar-knight-sp": { place: [-5, -2, 109], back: <>
    <rect width="100" height="100" fill="#234a92"/><path d={Array.from({ length: 14 }, (_, i) => `M${i * 17 - 110} 100L${i * 17 - 10} 0M${i * 17 - 110} 0L${i * 17 - 10} 100`).join("")} stroke="#d9a93c" strokeWidth=".8" opacity=".7"/>
    <g fill="#f0c65a">{Array.from({ length: 36 }, (_, i) => <circle key={i} cx={(i % 6) * 17 + 7.5} cy={Math.floor(i / 6) * 17 + 7} r="1.5"/>)}</g>
    <path d="M0 104V88Q50 80 100 88V104Z" fill="#8f2f2a"/><path d="M0 88Q50 80 100 88" stroke="#f0c65a" strokeWidth="1.6" fill="none"/></> },
  // Layered paper: each sheet a little lighter.
  "avatar-phoenix-sp": { place: [-14, -17, 128], back: <>
    <rect width="100" height="100" fill="#0f3a55"/>
    {[["#1b6275", 40], ["#3b9a9c", 46], ["#f7cf7a", 52]].map(([fill, r]) => <path key={r} fill={String(fill)} fillRule="evenodd" d={`M-4-4H104V104H-4ZM${50 - Number(r)} 44a${r} ${r} 0 1 0 ${Number(r) * 2} 0a${r} ${r} 0 1 0 ${-Number(r) * 2} 0Z`}/>)}
    <path d="M0 104V82Q16 68 34 82T70 80T102 76V104Z" fill="#3b9a9c"/><path d="M0 104V92Q20 80 44 91T102 88V104Z" fill="#f7cf7a"/></> },
  // Black and white, with one red.
  "avatar-shark-sp": { place: [-12, -13, 116], back: <>
    <rect width="100" height="100" fill="#f6f2e9"/><circle cx="58" cy="42" r="31" fill="#e5262f"/></>,
    front: <><path d={wave(69, 2.5, 26, 4)} fill="#111318"/><path d="M8 75Q18 71 28 75T48 75M52 82Q62 78 72 82T92 82M14 90Q24 86 34 90T54 90" stroke="#f6f2e9" strokeWidth="1.6" fill="none"/></> },
  // Woodblock print: banded sky and big waves.
  "avatar-whale-sp": { place: [-3, -7, 106], back: <>
    <rect width="100" height="100" fill="#f7e6c2"/><rect width="100" height="20" fill="#e98a6a"/><rect y="20" width="100" height="9" fill="#f2b48c"/><circle cx="24" cy="32" r="14" fill="#d9442f"/></>,
    front: <><path d={wave(82, 9, 34)} fill="#2f6f97"/><path d={wave(82, 9, 34)} fill="none" stroke="#fdf6e3" strokeWidth="2.2"/><path d={wave(92, 7, 28, 10)} fill="#173f66"/><path d={wave(92, 7, 28, 10)} fill="none" stroke="#fdf6e3" strokeWidth="1.6"/></> },
  // Watercolour: soft washes that overlap.
  "avatar-wizard-sp": { place: [-20, -8, 138], back: <>
    <rect width="100" height="100" fill="#fdf0c4"/><g opacity=".55"><circle cx="18" cy="24" r="30" fill="#ffd27a"/><circle cx="84" cy="30" r="34" fill="#a9e0d6"/><circle cx="20" cy="84" r="34" fill="#9fd3ea"/><circle cx="82" cy="88" r="30" fill="#ffc0a8"/></g>
    {[[10, 12, 4], [88, 12, 3], [90, 52, 4], [8, 62, 3]].map(([x, y, r]) => star(x, y, r, "#e79a2c"))}</> },
};
