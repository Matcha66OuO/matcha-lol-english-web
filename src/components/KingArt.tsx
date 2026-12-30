import { memo, type ReactNode } from "react";
import { INK, KING_BY_ID } from "../engine/kingList";
import { ball, both, eye, glow, gold, ink, limb, line, plain, shadow, solid, spark, white } from "./bossArtKit";
import "./boss.css";

// The weekly bosses, in the same flat style and 200 by 200 box as BossArt. They
// reuse its moving parts: boss-head nods, boss-float drifts, boss-pulse glows.
const letter = (x: number, y: number, text: string, size: number, fill: string, turn = 0) =>
  <text x={x} y={y} transform={turn ? `rotate(${turn} ${x} ${y})` : undefined} textAnchor="middle" fontSize={size} fontWeight="800" fill={fill} stroke={ink} strokeWidth="5" paintOrder="stroke" fontFamily="var(--display,serif)">{text}</text>;
const receipt = (x: number, y: number, turn: number, tall = 52) => <g transform={`translate(${x} ${y}) rotate(${turn})`}>
  {solid(`M-15 0H15V${tall}L10 ${tall - 6} 5 ${tall} 0 ${tall - 6}-5 ${tall}-10 ${tall - 6}-15 ${tall}Z`, white)}{line(`M-9 10H9M-9 18H4M-9 26H7${tall > 44 ? "M-9 34H2" : ""}`, "#9fa8b8", 2.6)}</g>;

const ART: Record<string, ReactNode> = {
  slime: <>
    <g className="boss-back">{solid("M8 176C2 152 22 140 48 142H152C178 140 198 152 192 176 190 194 176 194 164 192H36C24 194 10 194 8 176Z", "#fff2f6")}{plain("M14 178C40 166 160 166 186 178 184 190 174 190 164 189H36C26 190 16 190 14 178Z", "#f3c6d6")}{both(line("M22 156Q32 152 40 156", "#f3a9c2", 4))}</g>
    <g className="boss-head">
      {solid("M100 34C138 38 168 82 170 124 172 160 142 174 100 174S28 160 30 124C32 82 62 38 100 34Z", "#4fe0c8")}
      {plain("M34 132C40 158 66 170 100 170S160 158 166 132C156 152 132 158 100 158S44 152 34 132Z", "#25a99a")}{plain("M50 100C54 78 66 62 80 56 72 70 64 84 62 104 60 114 48 112 50 100Z", "#c9fff2")}{glow(58, 124, 5, "#c9fff2")}
      {both(<>{line("M54 108Q68 120 84 110", ink, 6)}{line("M58 114 53 121M68 118 66 126", ink, 4)}{plain("M46 130Q56 124 66 130 60 138 46 130Z", "#ff9fb8")}</>)}
      {solid("M84 134Q100 126 116 134 118 152 100 154 82 152 84 134Z", "#116a66")}{plain("M92 146Q100 138 108 146 104 152 100 152T92 146Z", "#ff8b9a")}
      <g className="boss-float">{solid("M118 136C132 126 146 138 142 152 138 166 120 164 116 150 114 144 114 140 118 136Z", "#eafffb")}{glow(126, 144, 4, white)}</g>
      {solid("M46 66C54 36 82 18 112 22 140 24 170 44 184 82 168 68 156 64 146 66 128 46 78 46 46 66Z", "#6a55d8")}{plain("M70 44C88 28 126 28 146 46 154 54 162 60 172 68 158 60 152 60 146 62 126 44 96 40 70 44Z", "#8f7bf5")}{spark(96, 34, .9, gold)}{spark(130, 40, .7, gold)}
      {limb("M46 68Q96 40 150 68", white, 11)}{ball(184, 88, 12, white)}
    </g>
    <g className="boss-float">{letter(164, 26, "Z", 26, "#dff6ff", 10)}{letter(186, 4, "z", 18, "#dff6ff", 14)}</g>
  </>,
  worm: <>
    <g className="boss-back">{solid("M100 176C72 158 34 156 8 164V120C36 112 74 116 100 134 126 116 164 112 192 120V164C166 156 128 158 100 176Z", white)}{plain("M100 134C74 116 36 112 8 120V126C36 118 74 122 100 140 126 122 164 118 192 126V120C164 112 126 116 100 134Z", "#e6dcc4")}</g>
    {limb("M100 160C58 156 54 130 78 118 98 108 96 96 92 84", "#7cc642", 38)}{line("M66 122 82 134M60 140 78 144M80 108 98 116", "#4b8d27", 5)}
    {solid("M100 190C74 172 36 170 6 178V136C38 128 76 134 100 152 124 134 162 128 194 136V178C164 170 126 172 100 190Z", "#c8543c")}{solid("M100 182C76 166 40 162 14 168V130C40 124 76 130 100 148 124 130 160 124 186 130V168C160 162 124 166 100 182Z", white)}{line("M100 148V182", ink, 4)}
    {line("M26 142Q54 138 84 152M26 153Q54 149 84 163M116 152Q146 138 174 142M116 163Q146 149 174 153", "#a9b3c4", 3)}
    <g className="boss-head">
      {both(<>{line("M82 26 70 4", ink, 8)}{line("M82 26 70 4", "#4b8d27", 3)}{ball(69, 2, 7, "#ffd84f")}</>)}
      {solid("M100 16C138 16 154 42 152 68 150 94 128 106 100 106S50 94 48 68C46 42 62 16 100 16Z", "#a4e35c")}{plain("M52 74C58 94 76 102 100 102S142 94 148 74C140 88 122 94 100 94S60 88 52 74Z", "#6bb233")}
      {both(<>{ball(76, 60, 22, "#eaf8ff")}{glow(79, 62, 10, "#274b1c")}{glow(75, 57, 4, white)}{line("M56 44Q74 30 92 44", "#c8543c", 6)}{ball(76, 60, 22, "none")}</>)}{line("M96 58Q100 54 104 58", ink, 6)}{line("M54 56 47 52M146 56 153 52", ink, 6)}
      {both(plain("M52 80Q60 76 68 82 62 88 52 80Z", "#ff9fa8"))}{solid("M84 86Q100 80 116 86 114 100 100 101 86 100 84 86Z", "#5a2030")}{plain("M94 84H99V91H94ZM101 84H106V91H101Z", white)}
    </g>
    <g className="boss-float">{letter(22, 76, "A", 32, "#ffd84f", -14)}{letter(178, 66, "Q", 30, "#ff9f7a", 12)}{letter(34, 26, "e", 24, "#8fe3ff", 10)}</g>
  </>,
  mummy: <>
    <g className="boss-back">{receipt(24, 60, 16)}{receipt(174, 44, -18, 60)}{receipt(180, 118, 12, 44)}</g>
    {limb("M64 126Q34 120 22 100", "#f7ead0", 20)}{line("M50 114 44 128M36 106 30 118", "#c9a96a", 4)}{limb("M136 126Q164 132 178 112", "#f7ead0", 20)}{line("M152 118 156 134M166 112 172 124", "#c9a96a", 4)}
    {solid("M62 116Q100 98 138 116L146 192H54Z", "#f7ead0")}{line("M60 132 140 124M58 148 142 154M56 170 144 160M56 184 144 182", "#c9a96a", 5)}{solid("M112 130H140V192L133 186 126 192 119 186 112 192Z", white)}{line("M118 142H134M118 152H130M118 162H134M118 172H128", "#e5533d", 3)}
    <g className="boss-head">
      {solid("M100 14C140 14 154 42 152 70 150 100 130 114 100 114S50 100 48 70C46 42 60 14 100 14Z", "#fbf1dc")}{plain("M52 78C58 100 76 110 100 110S142 100 148 78C140 94 122 100 100 100S60 94 52 78Z", "#dcc493")}
      {line("M58 36Q100 18 140 34M50 50Q92 34 150 48", "#c9a96a", 5)}{solid("M50 56Q100 46 150 56V84Q100 76 50 84Z", "#2c2438")}{line("M52 94Q96 84 148 96M66 106Q100 98 134 106", "#c9a96a", 5)}
      <g className="boss-pulse">{glow(78, 68, 10, "#ffd23d")}{glow(122, 68, 10, "#ffd23d")}</g>{glow(80, 68, 4, "#7a3b00")}{glow(120, 68, 4, "#7a3b00")}{line("M62 54 90 62M138 54 110 62", "#fbf1dc", 7)}
      {receipt(146, 14, 24, 42)}
    </g>
    <g className="boss-float"><g transform="translate(38 28) rotate(-10)"><rect x="-26" y="-13" width="52" height="26" rx="5" fill="#e5533d"/><text y="6" textAnchor="middle" fontSize="16" fontWeight="800" fill={white} stroke="none">$200</text></g></g>
  </>,
  yeti: <>
    <g className="boss-back">{both(solid("M28 192 40 158 52 192Z", "#bfeaff"))}{both(solid("M8 192 18 170 28 192Z", "#8fd4ff"))}</g>
    {solid("M100 54C130 48 158 70 164 104L176 112 168 122 178 136 166 144 170 162 156 166 154 192H46L44 166 30 162 34 144 22 136 32 122 24 112 36 104C42 70 70 48 100 54Z", "#f4fbff")}{plain("M52 188 50 160 38 156 42 142 32 134 40 122 46 150 64 172 100 178 136 172 154 150 160 122 168 134 158 142 162 156 150 160 148 188Z", "#c4dff2")}
    <g className="boss-head">
      {both(solid("M62 34C44 32 36 16 40-2 54 0 70 12 74 28Z", "#ffcf8a"))}{solid("M100 14C116 10 124 20 130 22 142 26 148 38 146 48 156 58 152 74 144 80 140 98 122 104 100 104S60 98 56 80C48 74 44 58 54 48 52 38 58 26 70 22 76 20 84 10 100 14Z", "#f4fbff")}
      {solid("M100 40C122 34 138 46 136 66 134 86 120 94 100 94S66 86 64 66C62 46 78 34 100 40Z", "#6cb8ee")}{plain("M66 70C70 86 82 91 100 91S130 86 134 70C126 80 116 83 100 83S74 80 66 70Z", "#3f87c4")}
      {both(<>{eye(82, 60, 9, "#1d4f86")}{line("M66 44 92 53", ink, 6)}</>)}{solid("M80 76Q100 70 120 76 118 90 100 90 82 90 80 76Z", "#17375c")}{both(plain("M84 76 88 86 93 76Z", white))}
    </g>
    <g><rect x="42" y="112" width="116" height="48" rx="9" fill="#ffffff"/><path d="M46 146H154V150Q154 156 148 156H52Q46 156 46 150Z" fill="#cfd9e6" stroke="none"/><rect x="54" y="140" width="92" height="9" rx="4" fill="#24405e" strokeWidth="3"/>{line("M54 124H100", "#cfd9e6", 4)}<text x="132" y="132" textAnchor="middle" fontSize="19" fontWeight="800" fill="#1c9be8" stroke="none" fontFamily="ui-monospace,monospace">16°</text></g>
    {both(<>{limb("M38 116Q30 138 52 142", "#f4fbff", 20)}{line("M50 136 58 138M48 146 57 147", "#7f9db8", 3)}</>)}
    <g className="boss-pulse">{line("M66 166Q58 176 66 184M100 166Q92 178 100 188M134 166Q142 176 134 184", "#8fe0ff", 6)}</g>
    <g className="boss-float">{spark(20, 44, 1.5, "#dff6ff")}{spark(180, 56, 1.2, "#dff6ff")}{spark(168, 18, .9, "#dff6ff")}</g>
  </>,
  gargoyle: <>
    <g className="boss-back">{both(<>{solid("M62 104C36 96 12 66 4 22 18 34 28 34 34 30 40 44 50 46 56 40 62 58 72 72 84 82Z", "#6d6a94")}{line("M58 98Q34 72 20 40M66 92Q52 68 46 46", "#4a4770", 4)}</>)}</g>
    {solid("M34 168H166L176 192H24Z", "#8d8bab")}{plain("M30 180H170L175 191H25Z", "#605d84")}
    {solid("M100 84C134 84 152 118 150 170H50C48 118 66 84 100 84Z", "#a3a1c4")}{plain("M54 168C52 150 56 128 64 114 66 138 78 156 100 158S134 138 136 114C144 128 148 150 146 168Z", "#7a78a0")}
    {both(<>{solid("M44 170C36 156 44 134 58 132 74 132 80 152 76 170Z", "#b7b5d6")}{line("M50 170V161M60 170V160M69 170V161", ink, 4)}</>)}
    <g className="boss-pulse">{line("M100 104 92 118 106 126 98 144", "#c48bff", 6)}{line("M126 128 134 138 128 148", "#c48bff", 4)}</g>
    <g className="boss-head">
      {both(solid("M62 40C46 34 38 14 44-6 58 2 74 14 80 28Z", "#6d6a94"))}{both(solid("M56 58 28 48 40 70 58 78Z", "#a3a1c4"))}
      {solid("M100 16C132 16 148 36 146 62L138 88 118 104H82L62 88 54 62C52 36 68 16 100 16Z", "#b7b5d6")}{plain("M58 70 66 86 84 100H116L134 86 142 70 132 78 116 88H84L68 78Z", "#7a78a0")}{line("M100 18 96 30 104 38M136 44 128 50", "#605d84", 4)}
      {both(<>{solid("M64 54 92 62 88 74Q72 76 64 54Z", "#2a2247")}{line("M60 48 96 60", ink, 7)}</>)}<g className="boss-pulse">{both(plain("M70 61 88 66 85 71Q75 71 70 61Z", "#e0a6ff"))}</g>
      {line("M78 88H122", ink, 5)}{both(solid("M80 88 85 74 92 88Z", white))}
    </g>
    <g transform="translate(166 130) rotate(24)">{solid("M-6-46H6V34L0 48-6 34Z", "#e8433f")}{plain("M-3 34 0 45 3 34Z", ink)}{solid("M-6-46H6V-36H-6Z", gold)}</g>
  </>,
  vampire: <>
    <g className="boss-back">{both(<>{solid("M100 108C66 100 48 88 42 66 24 92 6 140 10 192L34 180 52 194 72 180 100 192Z", "#241a3a")}{plain("M94 112C68 106 52 96 46 82 34 108 26 142 26 176L36 172 52 186 72 172 94 182Z", "#c4284a")}</>)}</g>
    {solid("M66 192C62 158 72 128 84 114H116C128 128 138 158 134 192Z", "#2f2550")}{solid("M84 114 100 148 116 114Z", white)}{solid("M100 118 88 110V126ZM100 118 112 110V126Z", "#e8433f")}{ball(100, 118, 5, "#ff8b9a")}{ball(100, 160, 3.6, gold)}{ball(100, 176, 3.6, gold)}
    <g className="boss-head">
      {both(solid("M56 64 36 46 42 72 58 82Z", "#e9dcf5"))}{solid("M100 14C136 14 150 40 148 66 146 92 126 108 100 112 74 108 54 92 52 66 50 40 64 14 100 14Z", "#f3eafb")}{plain("M56 74C62 94 78 104 100 108 122 104 138 94 144 74 134 88 118 94 100 94S66 88 56 74Z", "#cdb9e2")}
      {solid("M100 46 86 34 70 44 54 62C46 32 62 4 100 4S154 32 146 62L130 44 114 34Z", "#1c1530")}{line("M74 20Q90 10 104 14", "#5a4a86", 5)}
      {both(<>{plain("M62 60 92 68 88 78Q70 80 62 60Z", white)}{glow(80, 71, 5, "#e0213f")}{glow(80, 71, 2, ink)}{line("M60 56 94 66", ink, 6)}{plain("M60 84Q68 80 76 85 68 90 60 84Z", "#ffb3c4")}</>)}
      {line("M80 90Q100 98 120 90", ink, 5)}{both(plain("M84 92 88 103 93 95Z", white))}
    </g>
    {limb("M126 132Q154 140 160 116", "#2f2550", 15)}
    <g transform="translate(172 104) rotate(9) scale(.86)">{solid("M-24-44H20V34Q20 42 12 42H-16Q-24 42-24 34Z", "#fff6dd")}{solid("M-29-50H25Q31-50 31-43T25-37H-29Q-35-37-35-43T-29-50Z", "#f0dcae")}{line("M-15-26H11M-15-16H11M-15-6H4M-15 4H11", "#b39a68", 3)}{line("M-14 26Q-6 14-2 24T12 20", "#e0213f", 4)}{ball(12, 34, 7, "#e0213f")}</g>
    {limb("M74 132Q46 138 40 154", "#2f2550", 15)}{ball(39, 158, 9, "#f3eafb")}
  </>,
  ghost: <>
    <g className="boss-back"><rect x="6" y="86" width="50" height="68" rx="4" fill={white} transform="rotate(-14 30 120)"/><g transform="rotate(-14 30 120)" stroke="none">{[0, 1, 2, 3, 4].map(row => [0, 1, 2, 3].map(col => <circle key={`${row}-${col}`} cx={15 + col * 11} cy={96 + row * 12} r="3.6" fill={(row * 3 + 1) % 4 === col ? "#28304e" : "#cfd6e6"}/>))}</g></g>
    <g className="boss-float">
      {solid("M100 34C142 34 160 66 158 104L162 176Q152 194 140 178 130 164 120 180 110 196 100 180 90 196 80 180 70 164 60 178 48 194 38 176L42 104C40 66 58 34 100 34Z", "#e3eaff")}{plain("M44 120C52 148 74 156 100 156S148 148 156 120L160 174Q152 188 142 174 130 158 118 176 110 190 100 174 90 190 82 176 70 158 58 174 48 188 40 174Z", "#a9b8f0")}
      {both(<>{plain("M62 84C62 70 88 70 88 86 88 104 62 104 62 84Z", "#28304e")}{glow(77, 88, 6, "#7fe3ff")}{glow(72, 82, 3, white)}{line("M58 68 86 74", ink, 5)}{plain("M56 108Q66 103 74 109 66 115 56 108Z", "#c7a8ff")}</>)}
      {solid("M86 114Q100 106 114 114 118 138 100 140 82 138 86 114Z", "#28304e")}{plain("M92 130Q100 122 108 130 106 137 100 137T92 130Z", "#ff8b9a")}
      {solid("M66 34V52Q100 66 134 52V34Z", "#28304e")}{solid("M100 2 170 28 100 52 30 28Z", "#3a4680")}{plain("M100 7 158 28 100 34 42 28Z", "#5566b4")}{line("M100 28 154 34V58", ink, 7)}{line("M100 28 154 34V58", gold, 3)}{solid("M148 56H160L163 76H145Z", gold)}
      {limb("M150 126Q172 128 176 108", "#e3eaff", 15)}
    </g>
    <g transform="translate(176 92) rotate(20)">{solid("M-6-44H6V20L0 34-6 20Z", "#ffc83d")}{plain("M-3 24 0 32 3 24Z", ink)}{solid("M-6-52H6V-42H-6Z", "#ff8b9a")}{plain("M-6 20H6L4 25H-4Z", "#ffe9c4")}</g>
    <g className="boss-ring" transform="translate(30 50)">{ball(0, 0, 20, white)}{line("M0-11V0L8 5", "#e0213f", 4)}{line("M-9-22 9-22", ink, 6)}</g>
  </>,
  ink: <>
    <g className="boss-back">
      <g className="boss-pulse">{both(<>{line("M58 150C20 148 4 120 14 92 20 76 36 80 34 94", "#0b0e2a", 16)}{line("M58 150C20 148 4 120 14 92 20 76 36 80 34 94", "#2b36a8", 8)}</>)}</g>
      {solid("M8 192C2 180 22 176 34 178 44 166 66 170 72 176 90 166 116 168 128 176 142 166 160 170 166 178 184 176 198 182 192 192Z", "#161b4a")}{plain("M20 189Q60 178 100 185T180 189V192H20Z", "#3644c8")}
      <g className="boss-float"><g transform="translate(22 40) rotate(-16)">{solid("M-16-20H12L18-14V20H-16Z", white)}{line("M-9-9H9M-9 0H10M-9 9H3", "#5b6cff", 3)}</g><g transform="translate(176 150) rotate(14) scale(.8)">{solid("M-16-20H12L18-14V20H-16Z", white)}{line("M-9-9H9M-9 0H10M-9 9H3", "#5b6cff", 3)}</g></g>
    </g>
    {solid("M100 78C138 82 154 122 160 184 148 178 140 192 128 184 118 194 108 184 100 192 92 184 82 194 72 184 60 192 52 178 40 184 46 122 62 82 100 78Z", "#1b2160")}{plain("M100 86C84 114 76 150 78 182L72 180C62 186 56 176 46 178 52 124 68 92 100 86Z", "#3341b8")}{line("M100 118V184", "#f0c65a", 4)}{both(line("M72 112Q86 126 100 118", "#f0c65a", 5))}{ball(100, 118, 9, gold)}{glow(100, 118, 4, "#5b6cff")}
    <g className="boss-head">
      {solid("M100-10C108 8 124 14 136 28 152 46 154 74 144 100 132 92 118 90 100 90S68 92 56 100C46 74 48 46 64 28 78 14 96 10 100-10Z", "#232b80")}{plain("M100-4C104 12 118 20 128 32 142 48 144 72 138 92 134 60 124 42 100 34 104 20 100 8 100-4Z", "#4152dc")}
      {solid("M100 34C124 40 134 60 128 88 118 98 110 100 100 100S82 98 72 88C66 60 76 40 100 34Z", "#070920")}
      <g className="boss-pulse">{both(plain("M74 62 95 70 91 78Q76 78 74 62Z", "#ffe27a"))}{both(glow(86, 73, 2.6, "#070920"))}</g>{line("M88 90Q100 84 112 90", "#5b6cff", 4)}
      {both(plain("M60 98Q54 108 60 114 66 108 60 98Z", "#5b6cff"))}{spark(100, 26, .9, gold)}
    </g>
    {limb("M136 118Q160 126 164 108", "#1b2160", 17)}{limb("M64 118Q40 130 36 146", "#1b2160", 17)}{ball(35, 150, 9, "#c9cffa")}
    <g transform="translate(168 92) rotate(10)">{line("M0-34V96", ink, 14)}{line("M0-34V96", "#2b3596", 7)}{line("M0-10V0M0 60V70", gold, 8)}{solid("M-14-38C-16-58-6-78 0-94 6-78 16-58 14-38Z", "#f0c65a")}{line("M0-88V-58", ink, 3)}{ball(0, -54, 4, ink)}<path className="boss-pulse" d="M0-112Q-9-100 0-95 9-100 0-112Z" fill="#5b6cff"/></g>{ball(164, 108, 9, "#c9cffa")}
    <g className="boss-float">{plain("M34 118Q24 134 34 140 44 134 34 118Z", "#5b6cff")}{glow(20, 132, 4, "#5b6cff")}{glow(50, 134, 3, "#8f9bff")}</g>
  </>,
};

export const KingArt = memo(function KingArt({ id, size = 120, mood, still = false, hidden = false }: { id: string; size?: number; mood?: "hurt" | "down"; still?: boolean; hidden?: boolean }) {
  return <svg className="boss-art" data-mood={mood} data-still={still || hidden || undefined} data-hidden={hidden || undefined} width={size} height={size} viewBox="-6 -20 212 220" role="img"
    aria-label={hidden && id === INK.id ? "還沒現身的終極魔王" : KING_BY_ID.get(id)?.name}>
    <ellipse cx="100" cy="193" rx="76" ry="8" fill={shadow}/>
    <g stroke={ink} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">{ART[id]}</g></svg>;
});

// The same drawing cut to a portrait, for the avatar each seal comes with.
export const KingFace = ({ id }: { id: string }) => <g transform="translate(5 9) scale(.45)" stroke={ink} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">{ART[id]}</g>;
