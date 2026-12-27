import { memo, type ReactNode } from "react";
import { BOSS_BY_ID } from "../engine/bosses";
import "./boss.css";

// The twelve bosses, drawn flat like Matcha: no ids, so copies never clash.
// Each stands in a 200 by 200 box with its feet near y=190.
const ink = "#141a30", gold = "#ffc83d", white = "#fffaf0", shadow = "#00000038";
const solid = (d: string, fill: string) => <path d={d} fill={fill}/>;
const plain = (d: string, fill: string, opacity = 1) => <path d={d} fill={fill} stroke="none" opacity={opacity}/>;
const line = (d: string, stroke = ink, width = 4) => <path d={d} fill="none" stroke={stroke} strokeWidth={width}/>;
const limb = (d: string, fill: string, width: number) => <>{line(d, ink, width + 7)}{line(d, fill, width)}</>;
const both = (draw: ReactNode) => <>{draw}<g transform="translate(200 0) scale(-1 1)">{draw}</g></>;
const ball = (x: number, y: number, r: number, fill: string) => <circle cx={x} cy={y} r={r} fill={fill}/>;
const glow = (x: number, y: number, r: number, fill: string) => <circle key={x} cx={x} cy={y} r={r} fill={fill} stroke="none"/>;
const spark = (x: number, y: number, s: number, fill: string) => <path stroke="none" fill={fill} transform={`translate(${x} ${y}) scale(${s})`} d="M0-9 2-2 9 0 2 2 0 9-2 2-9 0-2-2Z"/>;
// Angry brows over round eyes: the left one, mirrored by `both`.
const eye = (x: number, y: number, r: number, iris: string, sclera = white) => <>{ball(x, y, r, sclera)}{glow(x + r * .2, y + r * .1, r * .52, iris)}{glow(x + r * .2, y + r * .1, r * .26, ink)}{glow(x - r * .15, y - r * .3, r * .2, "#fff")}</>;

const ART: Record<string, ReactNode> = {
  overtime: <>
    <g className="boss-back">{[0, 1, 2, 3, 4, 5, 6].map(i => <g key={i} transform={`translate(${30 + (i % 3) * 3} ${186 - i * 11})`}><rect x="-26" y="-5" width="52" height="11" rx="2" fill={i % 3 === 2 ? "#ffd84f" : i % 2 ? white : "#e6dcc4"}/></g>)}
      {[0, 1, 2, 3].map(i => <g key={i} transform={`translate(${172 - (i % 2) * 4} ${186 - i * 11})`}><rect x="-24" y="-5" width="48" height="11" rx="2" fill={i % 2 ? "#ff9f7a" : white}/></g>)}</g>
    {solid("M52 192C50 150 58 128 76 120H124C142 128 150 150 148 192Z", "#33406f")}{solid("M82 118 100 146 118 118Z", white)}{solid("M94 128H106L110 164 100 176 90 164Z", "#e8433f")}{line("M76 124 92 160M124 124 108 160", "#222c52", 6)}
    {limb("M58 138Q38 148 44 164", "#33406f", 15)}{limb("M142 138Q164 140 160 120", "#33406f", 15)}
    <g className="boss-head">
      {both(solid("M62 50C50 40 44 26 48 8 58 14 74 24 80 38Z", "#ffb347"))}{both(plain("M48 8 50 22 60 17Z", ink))}
      {solid("M100 28C142 28 156 56 154 82 152 110 130 126 100 126S48 110 46 82C44 56 58 28 100 28Z", "#b28bd9")}{plain("M50 92C56 114 76 122 100 122S144 114 150 92C142 108 124 114 100 114S58 108 50 92Z", "#8a62b8")}
      {solid("M56 48 64 26 74 38 84 18 96 34 108 16 116 36 130 22 134 40 146 48Q100 30 56 48Z", "#2b2547")}
      {both(<>{plain("M58 84Q74 104 92 86Q88 104 72 102 60 100 58 84Z", "#6d4a99")}{eye(75, 76, 13, "#ff4b3d", "#ffe9d6")}{line("M60 66 88 70", ink, 6)}{line("M62 76Q75 68 88 76", "#6d4a99", 3)}</>)}
      {solid("M78 104Q100 94 122 104 116 116 100 116T78 104Z", "#541f3c")}{plain("M86 102 91 110 96 101ZM104 101 109 110 114 102Z", white)}
    </g>
    <g transform="translate(160 104)">{line("M-6-22Q-14-32-5-40T-7-56M7-22Q0-32 8-40T5-54", white, 4)}{line("M14-6C28-8 28 14 13 10", ink, 9)}{line("M14-6C28-8 28 14 13 10", "#e5533d", 4)}{solid("M-16-14H16L13 18H-13Z", "#e5533d")}<ellipse cy="-14" rx="16" ry="5" fill="#5b2f18"/></g>
  </>,
  storm: <>
    <g className="boss-back">{both(<>{solid("M48 118C18 104 4 74 6 34 20 50 32 54 44 52 40 34 44 22 54 10 62 40 74 60 88 76Z", "#30219c")}{line("M50 108Q22 84 14 52M62 92Q48 68 54 30", "#7a63ff", 4)}</>)}
      {both(<path className="fx-bolt" d="M18 120 2 150 14 150 4 180 34 140 20 141Z" fill="#ffe44d"/>)}</g>
    {solid("M60 194C54 160 62 130 78 116H122C138 130 146 160 140 194Z", "#6a45f2")}{solid("M80 194C76 164 82 138 92 122H108C118 138 124 164 120 194Z", "#7ff0ff")}{line("M81 146H119M79 162H121M80 178H120", "#34a9d8", 4)}
    <g className="boss-head">
      {both(<>{solid("M70 44C56 32 50 16 34 6 32 28 38 48 58 64Z", gold)}{solid("M84 34C80 20 82 8 74-4 64 10 62 26 70 44Z", "#fff0b0")}{solid("M52 72 26 66 42 82 24 92 46 96 36 112 58 104Z", "#30219c")}</>)}
      {solid("M100 28C132 28 148 50 146 76 144 92 134 98 130 112 126 132 114 140 100 140S74 132 70 112C66 98 56 92 54 76 52 50 68 28 100 28Z", "#6a45f2")}
      {plain("M100 30 112 58 100 92 88 58Z", "#8f78ff")}{both(<>{solid("M60 68 92 80 86 92Q68 92 60 68Z", "#eaffff")}{glow(79, 83, 5, "#12b8ff")}{line("M56 62 94 78", ink, 7)}{glow(90, 114, 3.4, ink)}</>)}
      {solid("M74 118Q100 106 126 118 120 138 100 138T74 118Z", "#241a63")}{plain("M80 116 85 128 91 113ZM109 113 115 128 120 116Z", white)}
      {both(line("M72 116Q46 122 40 146 38 158 46 164", "#7ff0ff", 5))}
    </g>
  </>,
  delay: <>
    <g className="boss-back">{both(<>{solid("M48 116C22 100 4 104-4 116 8 118 14 124 16 132 28 128 42 132 56 140Z", "#e9f6ff")}{line("M12 116 44 126", "#5ec8ff", 4)}</>)}</g>
    {solid("M22 192C16 178 30 168 52 168H150C172 168 182 176 186 192Z", "#ffcf8f")}{plain("M26 190C40 182 160 182 184 190V192H22Z", "#d99a55")}
    {solid("M58 66C96 48 142 76 142 122 142 156 116 176 84 174 48 172 26 146 28 116 29 92 40 74 58 66Z", "#2f78c9")}{line("M84 118C76 112 66 118 68 130 71 146 94 148 104 132 114 112 98 88 74 92 50 96 42 124 52 144", "#bfe6ff", 8)}
    {[[52, 82], [70, 74], [90, 74]].map(([x, y]) => <rect key={x} x={x} y={y} width="11" height="12" rx="4" fill="#fff2b8"/>)}
    <g className="boss-head">
      {solid("M134 184C126 158 124 126 130 100H176C182 128 180 160 172 186Z", "#ffcf8f")}{plain("M160 104C172 128 172 160 164 186H172C180 160 182 128 176 100Z", "#e6ab66")}
      {limb("M138 76 134 52", "#ffcf8f", 7)}{limb("M166 76 172 52", "#ffcf8f", 7)}
      {solid("M153 66C178 66 188 82 187 100 186 120 172 130 153 130S121 120 120 100C119 82 128 66 153 66Z", "#ffdba8")}
      {eye(139, 96, 10, "#2f78c9")}{eye(167, 96, 10, "#2f78c9")}{plain("M127 94Q139 82 151 94V84H127ZM155 94Q167 82 179 94V84H155Z", "#ffdba8")}{line("M127 94Q139 88 151 94M155 94Q167 88 179 94", ink, 3.5)}
      {line("M141 116Q153 110 165 116", ink, 4)}{plain("M136 112 150 108 153 111 156 108 170 112 162 116 153 113 144 116Z", "#8a5a34")}
      {solid("M118 64Q153 48 188 64L184 76Q153 64 122 76Z", "#141c46")}{solid("M120 62C116 42 130 30 153 30S190 42 186 62Q153 48 120 62Z", "#24367a")}{solid("M153 36 157 44 166 45 159 51 161 59 153 55 145 59 147 51 140 45 149 44Z", gold)}
    </g>
    <g transform="translate(66 158) rotate(-6)"><rect x="-40" y="-13" width="80" height="26" rx="4" fill="#0b0d12"/><text y="6.5" textAnchor="middle" fontSize="19" fontWeight="800" fill="#ffb21f" stroke="none" fontFamily="ui-monospace,monospace">DELAY</text></g>
  </>,
  lava: <>
    <g className="boss-back">{plain("M10 192 38 128 66 168 100 110 138 168 164 124 192 192Z", "#7a1d12", .55)}</g>
    {solid("M68 192 60 160 90 150 98 192ZM132 192 140 160 110 150 102 192Z", "#4a3a44")}
    {solid("M46 104 74 84H126L154 104 146 154 118 172H82L54 154Z", "#5d4853")}{line("M100 90 92 112 108 128 96 150 104 168M62 108 80 116 92 112M140 112 122 122 108 128M66 146 84 140 96 150", "#ff7a1f", 6)}{line("M100 90 92 112 108 128 96 150 104 168", "#ffe07a", 2.4)}
    {both(<>{solid("M54 92 22 88 8 112 24 132 52 126Z", "#6d5661")}{line("M26 96 34 112 24 124", "#ff7a1f", 5)}{solid("M14 128 6 150 14 176 42 178 50 154 40 130Z", "#4a3a44")}{line("M18 152 30 158 28 172M40 146 30 158", "#ff7a1f", 5)}</>)}
    <g className="boss-head">
      {solid("M66 40 84 20 118 18 136 42 138 76 120 94H82L62 76Z", "#77606b")}{plain("M66 40 84 20 118 18 104 34 78 46Z", "#927984")}
      {solid("M58 50 48 24 72 32ZM142 50 152 24 128 30Z", "#5d4853")}
      {both(<>{plain("M70 50 96 60 92 70H74Z", "#ffe07a")}{line("M66 46 98 60", ink, 6)}</>)}{solid("M78 78 88 82 94 76 102 82 110 76 122 80 116 90H84Z", "#ff9a2f")}{line("M100 20 96 36 104 46", "#ff7a1f", 5)}
      <g className="boss-float">{plain("M100-6C112 6 116 14 108 24 102 18 98 20 92 24 84 14 92 6 100-6Z", "#ff7a1f")}{plain("M100 6C106 12 107 18 100 23 93 18 95 12 100 6Z", "#ffe07a")}</g>
    </g>
  </>,
  meeting: <>
    <g className="boss-spin"><g fill="none"><ellipse cx="100" cy="102" rx="92" ry="92" stroke="#3b1f78" strokeWidth="14" strokeDasharray="150 40"/><ellipse cx="100" cy="102" rx="78" ry="78" stroke="#c77dff" strokeWidth="9" strokeDasharray="110 54"/><ellipse cx="100" cy="102" rx="66" ry="66" stroke="#ff9de6" strokeWidth="5" strokeDasharray="70 34"/></g>
      {[[22, 46, "#ffe44d", 20], [176, 62, "#8ff0a8", -14], [160, 168, "#ff9f9f", 26], [34, 160, "#9fd8ff", -20]].map(([x, y, c, r]) => <g key={x} transform={`translate(${x} ${y}) rotate(${r})`}><rect x="-13" y="-13" width="26" height="26" rx="2" fill={String(c)}/>{line("M-7-5H7M-7 2H3", ink, 2.6)}</g>)}</g>
    <g className="boss-head">
      {ball(100, 102, 56, "#1b0f3d")}{plain("M56 82C64 58 90 48 112 52 88 54 70 68 60 92Z", "#4a2c91")}
      {both(<>{solid("M60 88Q76 74 92 92 88 108 74 108T60 88Z", "#fff6d8")}{glow(78, 95, 6.5, "#c23bff")}{glow(78, 95, 3, ink)}{line("M56 82Q76 72 94 90", "#c77dff", 5)}</>)}
      {solid("M66 118Q100 108 134 118 132 148 100 150T66 118Z", "#c23bff")}{plain("M78 126Q100 120 122 126 118 142 100 144T78 126Z", "#3b0f5e")}{plain("M92 134Q100 128 108 134 107 142 100 143T92 134Z", "#1b0f3d")}
      {solid("M82 160 100 168 118 160 118 178 100 171 82 178Z", "#ff5b8a")}
    </g>
    <g className="boss-float" transform="translate(148 36)">{solid("M-30-22H34Q40-22 40-16V8Q40 14 34 14H-6L-18 26-16 14H-30Q-36 14-36 8V-16Q-36-22-30-22Z", white)}<text x="2" y="3" textAnchor="middle" fontSize="19" fontWeight="800" fill={ink} stroke="none">五分鐘</text></g>
  </>,
  kraken: <>
    <g className="boss-back">{both(<>{limb("M62 138C24 128 14 92 34 72 46 62 56 76 46 84", "#0f8f94", 17)}{line("M52 128C32 118 26 98 36 82", "#a8fff0", 4)}</>)}</g>
    {both(<>{limb("M78 148C64 176 36 184 20 168 12 158 22 148 30 156", "#17b5b0", 18)}{limb("M94 152C92 178 78 192 60 190", "#1fd6c4", 16)}{[[62, 171], [48, 175], [34, 172]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="3.6" fill="#ffd9f2" stroke="none"/>)}</>)}
    <g className="boss-head">
      {solid("M100 22C148 22 162 60 156 94 152 116 162 130 150 148 130 162 70 162 50 148 38 130 48 116 44 94 38 60 52 22 100 22Z", "#1fd6c4")}{plain("M52 104C60 130 80 140 100 140S140 130 148 104C152 126 158 134 148 146 130 158 70 158 52 146 42 134 48 126 52 104Z", "#0f8f94")}
      {[[74, 40, 7], [90, 32, 4], [124, 44, 8], [138, 62, 5], [62, 58, 5]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#8ff7e6" stroke="none"/>)}
      {both(<>{ball(76, 90, 17, "#ffe95c")}{plain("M76 76 81 90 76 104 71 90Z", ink)}{line("M54 72 94 82", ink, 7)}</>)}
      {solid("M82 118 100 110 118 118 108 136H92Z", "#ff8b3d")}{line("M84 119Q100 126 116 119", ink, 3.4)}
      {solid("M66 26 62-2 82 14 100-10 118 14 138-2 134 26Q100 10 66 26Z", gold)}{ball(100, 8, 5, "#ff4d6d")}
    </g>
  </>,
  seen: <>
    <g className="boss-back boss-float">{solid("M8 34H60Q68 34 68 42V60Q68 68 60 68H30L18 80 20 68H8Q0 68 0 60V42Q0 34 8 34Z", "#8fe88a")}{[18, 34, 50].map(x => glow(x, 51, 4.4, ink))}
      {solid("M150 14H190Q198 14 198 22V38Q198 46 190 46H182L184 57 172 46H150Q142 46 142 38V22Q142 14 150 14Z", white)}<text x="170" y="37" textAnchor="middle" fontSize="19" fontWeight="800" fill="#6b7894" stroke="none">已讀</text></g>
    <g className="boss-head">
      {solid("M100 40C142 40 158 70 158 106V184C150 196 142 176 132 184 122 196 114 180 100 190 86 180 78 196 68 184 58 176 50 196 42 184V106C42 70 58 40 100 40Z", "#eefbea")}{plain("M140 66C150 80 152 96 152 110V182C146 188 142 178 134 180 138 140 144 96 140 66Z", "#b9dcb6")}
      {both(<>{solid("M60 94H92V102Q88 116 76 116T60 102Z", white)}{glow(72, 104, 6.5, ink)}{line("M56 94H94", ink, 6)}</>)}{plain("M66 122Q76 126 86 122M114 122Q124 126 134 122", "none")}
      {line("M88 138Q104 142 114 132", ink, 5)}{both(<ellipse cx="64" cy="126" rx="8" ry="4.6" fill="#ffb3b3" stroke="none"/>)}
    </g>
    {limb("M150 138Q166 142 158 158", "#eefbea", 14)}
    <g transform="translate(144 158) rotate(14)"><rect x="-17" y="-28" width="34" height="56" rx="6" fill="#26304f"/><rect x="-12" y="-21" width="24" height="40" rx="2" fill="#7be07a" stroke="none"/>{line("M-6-11H6M-6-3H2", white, 3.4)}{line("M-5 11 0 16 8 6", "#1f7a3a", 3.4)}</g>
  </>,
  mecha: <>
    <g className="boss-back">{both(<>{solid("M54 82 30 60 34 24 50 40 66 72Z", "#2b2f66")}{line("M38 36 42 58 58 76", "#46f3ff", 4)}{solid("M8 58H34V100H8Z", "#3b3f86")}{ball(21, 58, 8, "#ff3fd0")}{line("M12 78H30M12 88H30", "#46f3ff", 3.4)}</>)}</g>
    {both(<>{solid("M78 154 60 158 54 194H88L94 160Z", "#3b3f86")}{line("M62 178H86", "#ff3fd0", 5)}{solid("M44 96 20 104 14 136 26 164 46 158 48 130Z", "#5a5fc0")}{line("M26 122 38 126", "#46f3ff", 5)}</>)}
    {solid("M50 90 78 78H122L150 90 142 138 118 160H82L58 138Z", "#5a5fc0")}{solid("M72 96 100 86 128 96 120 130 100 144 80 130Z", "#2b2f66")}
    <g className="boss-pulse">{ball(100, 114, 14, "#ff3fd0")}{glow(100, 114, 7, "#ffe1fa")}</g>
    <g className="boss-head">
      {solid("M66 34 84 16H116L134 34 136 62 118 80H82L64 62Z", "#e6e9ff")}{plain("M116 16 134 34 136 62 118 80 108 62 114 34Z", "#a9afe0")}{both(solid("M66 34 44 14 54 46 64 56Z", "#ff3fd0"))}
      {solid("M68 42 100 50 132 42 128 58 100 64 72 58Z", "#141a30")}<g className="boss-scan">{plain("M72 46 90 51V58L75 55ZM128 46 110 51V58L125 55Z", "#46f3ff")}</g>{solid("M100 2 110 18 100 34 90 18Z", gold)}{line("M88 71H112", ink, 4)}
    </g>
  </>,
  hydra: <>
    <g className="boss-back"><rect x="14" y="104" width="172" height="88" rx="6" fill={white}/>{plain("M17 107H183V122H17Z", "#2f9a52")}{line("M17 140H183M17 158H183M17 175H183M52 122V190M100 122V190M148 122V190", "#b9cdbd", 2.6)}</g>
    {[["M56 180V120C56 96 34 92 34 70", 20], ["M146 180V126C146 104 168 98 166 78", 20], ["M100 178V92C100 80 102 70 100 58", 24]].map(([d, w]) => <g key={String(d)}>{limb(String(d), "#4ccf6a", Number(w))}</g>)}
    {solid("M40 150H72V191H40ZM130 138H162V191H130Z", "#2f86d6")}{solid("M82 124H118V191H82Z", "#ff9a4d")}
    {([[34, 54, .78, -8], [166, 62, .78, 8], [100, 36, 1.08, 0]] as const).map(([x, y, s, r], i) => <g key={x} transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}><g className="boss-head" style={{ animationDelay: `${-i * .9}s` }}>
      {solid("M0-32C24-32 34-14 32 4 30 20 16 32 0 32S-30 20-32 4C-34-14-24-32 0-32Z", "#4ccf6a")}{plain("M-28 10C-20 24-10 27 0 27S20 24 28 10C26 24 14 31 0 31S-26 24-28 10Z", "#2f9a52")}
      {line("M-12-6H12", ink, 4)}{[-15, 15].map(ex => <g key={ex}><circle cx={ex} cy="-5" r="12" fill="#f3ffe9"/><path d={`M${ex}-13 ${ex + 3}-5 ${ex} 3 ${ex - 3}-5Z`} fill={ink} stroke="none"/></g>)}{line("M-28-21-6-14M28-21 6-14", ink, 5)}
      {line("M-15 15Q0 22 15 15", ink, 4)}{plain("M-11 16-8 24-4 18ZM11 16 8 24 4 18Z", white)}{line("M0 21V32L-5 39M0 32 5 39", "#ff4d5e", 3.4)}</g></g>)}
  </>,
  shade: <>
    <g className="boss-back">{ball(100, 88, 82, "#ffe9b8")}{plain("M50 60A14 14 0 1 0 51 60ZM140 118A18 18 0 1 0 141 118ZM128 32A9 9 0 1 0 129 32Z", "#e8c988")}
      {both(<g transform="rotate(38 100 110)">{solid("M95-6 100-20 105-6V118H95Z", "#dfe8f7")}{plain("M100-14 105-6V118H100Z", "#9fb0cc")}{solid("M86 118H114V126H86Z", gold)}{solid("M95 126H105V152H95Z", "#7a1f3a")}</g>)}</g>
    {solid("M100 74C146 80 168 130 176 192 160 184 148 194 136 186 124 196 112 186 100 194 88 186 76 196 64 186 52 194 40 184 24 192 32 130 54 80 100 74Z", "#231d3f")}{plain("M100 90C92 122 84 156 86 188L64 184C52 190 42 182 30 188 38 138 62 96 100 90Z", "#3a2f66")}
    {limb("M62 120 104 152", "#ff4d6d", 9)}{ball(108, 152, 9, gold)}
    <g className="boss-head">
      <g className="boss-sway">{solid("M136 58C158 52 170 64 192 54 184 76 164 82 138 72Z", "#ff4d6d")}</g>
      {solid("M100 18C136 18 150 42 148 70 146 96 126 110 100 110S54 96 52 70C50 42 64 18 100 18Z", "#231d3f")}{solid("M56 58Q100 44 144 58L140 82Q100 92 60 82Z", "#f6d3b3")}{solid("M54 48Q100 30 146 48V60Q100 44 54 60Z", "#ff4d6d")}
      {solid("M86 36H114L110 54H90Z", "#dfe8f7")}{spark(100, 45, .7, "#5a6a8c")}{both(<>{solid("M66 66 92 72 88 80Q72 80 66 66Z", white)}{glow(81, 75, 3.8, "#d6203f")}{line("M64 62 94 71", ink, 5)}</>)}{plain("M60 82Q100 92 140 82L136 96Q120 108 100 108T64 96Z", "#3a2f66")}
    </g>
  </>,
  alarm: <>
    {both(<>{limb("M70 168 56 190", "#ffb21f", 11)}<g className="boss-ring">{solid("M34 58C30 34 52 16 76 24L46 70Q36 68 34 58Z", gold)}{line("M42 52C42 40 52 32 62 32", "#fff3c0", 5)}{line("M52 30 44 18", ink, 9)}</g></>)}
    {limb("M36 122 12 108", "#ff5a4f", 11)}{limb("M164 122 188 108", "#ff5a4f", 11)}{ball(12, 106, 9, white)}{ball(188, 106, 9, white)}
    <g className="boss-ring">{limb("M100 40V20", "#8a93ad", 7)}{solid("M84 8H116V24H84Z", "#5a6484")}</g>
    <g className="boss-shake">
      {ball(100, 112, 68, "#ff5a4f")}{plain("M44 134A60 60 0 0 0 156 134 66 66 0 0 1 100 168 66 66 0 0 1 44 134Z", "#c93a38")}{ball(100, 112, 53, "#fff6e2")}
      {Array.from({ length: 12 }, (_, i) => <path key={i} transform={`rotate(${i * 30} 100 112)`} d={i % 3 ? "M100 64V69" : "M100 63V73"} fill="none" strokeWidth={i % 3 ? 3 : 5}/>)}
      {both(<>{eye(80, 104, 12, "#ff5a4f", "#fff")}{line("M62 86 92 94", ink, 7)}</>)}{line("M100 112 100 82", "#24305c", 5)}{line("M100 112 118 100", "#24305c", 5)}{ball(100, 112, 5, gold)}
      {solid("M76 128Q100 118 124 128 122 150 100 152T76 128Z", "#7a1626")}{plain("M82 126Q100 119 118 126L116 133Q100 128 84 133Z", white)}{plain("M88 144Q100 134 112 144 108 150 100 150T88 144Z", "#ff8b9a")}
    </g>
    {line("M22 34 10 24M30 20 24 6M178 34 190 24M170 20 176 6", "#ffe44d", 6)}
  </>,
  chrono: <>
    <g className="boss-spin">{Array.from({ length: 12 }, (_, i) => <path key={i} transform={`rotate(${i * 30} 100 102)`} d="M90 20 93 2H107L110 20Z" fill="#c98a1e"/>)}<circle cx="100" cy="102" r="80" fill="#2a2150" stroke={ink}/><circle cx="100" cy="102" r="74" fill="none" stroke={gold} strokeWidth="8"/>
      {Array.from({ length: 12 }, (_, i) => <path key={i} transform={`rotate(${i * 30} 100 102)`} d="M100 38V48" fill="none" stroke="#ffe9a8" strokeWidth={i % 3 ? 3 : 6}/>)}</g>
    {solid("M100 92C140 96 160 140 166 194H34C40 140 60 96 100 92Z", "#5b2fb0")}{plain("M100 98C84 128 78 164 80 192H42C48 144 66 104 100 98Z", "#7b4bd8")}{solid("M84 116 100 108 116 116 112 194H88Z", "#1f1840")}{line("M100 122V188", gold, 4)}{ball(100, 138, 7, gold)}{ball(100, 162, 7, gold)}
    {both(solid("M42 116C46 98 64 92 80 98L74 122Q58 128 42 124Z", gold))}
    <g className="boss-head">
      {solid("M62 38 58 4 80 24 100-4 120 24 142 4 138 38Z", gold)}{ball(100, 18, 6, "#46f3ff")}{solid("M64 36H136L140 66Q138 92 100 104 62 92 60 66Z", "#1f1840")}{line("M64 38H136", gold, 6)}
      {both(<>{plain("M70 56 94 64 90 74Q74 74 70 56Z", "#46f3ff")}{glow(84, 67, 3, white)}</>)}{line("M84 86Q100 92 116 86", "#8f7bd0", 4)}
    </g>
    {limb("M52 122Q34 134 32 150", "#5b2fb0", 13)}
    <g transform="translate(30 134)">{line("M0-4V58", ink, 10)}{line("M0-4V58", "#c98a1e", 5)}{solid("M-18-48H18V-40Q18-30 4-22 18-14 18-4V4H-18V-4Q-18-14-4-22-18-30-18-40Z", "#d8f4ff")}{plain("M-12-34H12Q8-27 0-23-8-27-12-34ZM-14 1Q-10-9 0-11 10-9 14 1Z", "#ffc83d")}{line("M-20-48H20M-20 4H20", gold, 6)}</g>
  </>,
};

export const BossArt = memo(function BossArt({ id, size = 120, mood, still = false }: { id: string; size?: number; mood?: "hurt" | "down"; still?: boolean }) {
  return <svg className="boss-art" data-mood={mood} data-still={still || undefined} width={size} height={size} viewBox="-6 -14 212 214" role="img" aria-label={BOSS_BY_ID.get(id)?.name}>
    <ellipse cx="100" cy="193" rx="72" ry="8" fill={shadow}/>
    <g stroke={ink} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">{ART[id]}</g></svg>;
});
