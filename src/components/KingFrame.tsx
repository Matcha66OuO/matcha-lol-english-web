import { delay, ink, Sparkles, type BossFrame } from "./bossFrameKit";

/* ---------- 墨水魔導師: a golden nib writes the frame, and the ink keeps running ---------- */
const DROPS: [x: number, length: number][] = [[8, 9], [21, 15], [34, 7], [63, 12], [76, 17], [90, 8]];
export function InkFrame(): BossFrame {
  return { glow: "#5b6cffbb", behind: <>
    <path className="fx-twinkle" d="M50-16C94-18 118 14 115 52 114 92 88 116 50 115 10 116-14 90-15 50-16 12 8-16 50-16Z" fill="#2b36a8" opacity=".7"/>
    {[-1, 1].map(side => <g key={side} transform={side < 0 ? "translate(100 0) scale(-1 1)" : undefined}><g className="fx-sway" style={delay(side + 1)}>
      <path d="M90 104C122 96 122 66 108 54 98 46 90 58 100 64" fill="none" stroke={ink} strokeWidth="12" strokeLinecap="round"/>
      <path d="M90 104C122 96 122 66 108 54 98 46 90 58 100 64" fill="none" stroke="#3d4ce0" strokeWidth="7.4" strokeLinecap="round"/>
      <path d="M100 96C116 88 116 70 106 60" fill="none" stroke="#9aa6ff" strokeWidth="2" strokeLinecap="round"/></g></g>)}
  </>, front: <>
    <rect x="1" y="1" width="98" height="98" rx="15" fill="none" stroke={ink} strokeWidth="8"/><rect x="1" y="1" width="98" height="98" rx="15" fill="none" stroke="#ffc83d" strokeWidth="4.4"/>
    <rect x="1" y="1" width="98" height="98" rx="15" fill="none" stroke="#fff6c9" strokeWidth="1.6" strokeDasharray="44 60" className="fx-twinkle"/>
    <path d={`M-4 92Q-4 103 10 103${DROPS.map(([x, length]) => `H${x - 4}V${102 + length}Q${x} ${108 + length} ${x + 4} ${102 + length}V103`).join("")}H92Q104 103 104 92 97 99 84 98H16Q3 99-4 92Z`} fill="#2734b0" stroke={ink} strokeWidth="1.8" strokeLinejoin="round"/>
    {DROPS.map(([x, length]) => <path key={x} d={`M${x - 1} 104V${100 + length}`} stroke="#8f9bff" strokeWidth="1.8" strokeLinecap="round"/>)}
    <g transform="translate(50 2)">
      <path d="M-30 4C-22-8-12-6-8 0H8C12-6 22-8 30 4 20 1 12 5 8 8H-8C-12 5-20 1-30 4Z" fill="#ffc83d" stroke={ink} strokeWidth="1.8" strokeLinejoin="round"/>
      <path d="M-9 8C-13-4-6-12 0-23 6-12 13-4 9 8Z" fill="#fff0b8" stroke={ink} strokeWidth="1.9" strokeLinejoin="round"/><path d="M0-20V-5" stroke={ink} strokeWidth="1.6"/><circle cy="-3" r="2.5" fill={ink}/>
      <path d="M1 7C8 4 8-5 4-12 6-4 3 3-6 7Z" fill="#e9a72c"/>
    </g>
    {([[3, 26, "A", -12], [97, 30, "b", 14], [2, 70, "c", 8]] as const).map(([x, y, text, turn], i) => <g key={text} className="fx-twinkle" style={delay(i * .8)}><text x={x} y={y} transform={`rotate(${turn} ${x} ${y})`} textAnchor="middle" fontSize="15" fontWeight="800" fontFamily="Georgia,serif" fill="#e6e9ff" stroke={ink} strokeWidth="3.4" paintOrder="stroke">{text}</text></g>)}
    <Sparkles at={[[-10, 6], [110, 12], [112, 100]]} color="#fff6c9"/>
  </> };
}
