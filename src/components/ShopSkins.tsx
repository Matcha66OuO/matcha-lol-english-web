import type { ReactNode } from "react";

// Art of the first shop season (V2.43), in the same 100-unit portrait and
// flat enamel look as AvatarSkin. Original characters, drawn for this game.
const ink = "#10172e", gold = "#ffce57", white = "#fff7de", ice = "#69f8ff", pink = "#ff7996";
const p = (d: string, fill: string) => <path d={d} fill={fill}/>;
const l = (d: string, stroke = ink, width = 2) => <path d={d} fill="none" stroke={stroke} strokeWidth={width}/>;
const c = (x: number, y: number, r: number, fill: string) => <circle cx={x} cy={y} r={r} fill={fill}/>;
const eye = (x: number, y: number, r = 4.5) => <g stroke="none">{c(x, y, r, ink)}{c(x - r * .28, y - r * .36, r * .38, "#fff")}{c(x + r * .34, y + r * .38, r * .18, "#fff")}</g>;
const blush = (x: number, y: number) => <ellipse cx={x} cy={y} rx="5" ry="3" fill={pink} stroke="none" opacity=".75"/>;
const mirror = (node: ReactNode) => [1, -1].map(side => <g key={side} transform={side < 0 ? "translate(100 0) scale(-1 1)" : undefined}>{node}</g>);

export const SHOP_SKINS: Record<string, { bg: string; face: string; accent: string; kind: string }> = {
  "avatar-shiba": { bg: "#7a3f12", face: "#ffd9a0", accent: "#f0a04b", kind: "shiba" },
  "avatar-chick": { bg: "#a4660a", face: "#fff6b8", accent: "#ffd43c", kind: "chick" },
  "avatar-sloth": { bg: "#4a3423", face: "#e9d2b0", accent: "#a8815a", kind: "sloth" },
  "avatar-capybara": { bg: "#5b3518", face: "#e2b27c", accent: "#b57c47", kind: "capybara" },
  "avatar-dino": { bg: "#14583a", face: "#d2f8a0", accent: "#4fc46a", kind: "dino" },
  "avatar-flamingo": { bg: "#a3245f", face: "#ffd3e2", accent: "#ff7fae", kind: "flamingo" },
  "avatar-wolf": { bg: "#5673a8", face: "#ffffff", accent: "#c4dcf6", kind: "wolf" },
  "avatar-ninetails": { bg: "#b98ae0", face: "#ffffff", accent: "#ffe6f4", kind: "ninetails" },
};

export const SHOP_STAGES: Record<string, [string, string, string, string]> = {
  shiba: ["#1f6f78", "#ffd98a", "M0 100V34H16V46H22V26H36V60H66V30H80V44H86V22H100V100Z", "M3 40H12M3 46H12M25 32H33M83 28H96M69 36H77M0 72H100"],
  chick: ["#c85a2a", "#ffe08a", "M0 0H100V12H0ZM0 74H100V100H0Z", "M0 14H100M8 14 14 24 20 14M32 14 38 24 44 14M56 14 62 24 68 14M80 14 86 24 92 14M0 76H100"],
  sloth: ["#1b2350", "#6a7fd8", "M0 100V18H22V100ZM78 100V8H100V100ZM0 0H100V10H0Z", "M4 26H9M13 26H18M4 36H9M13 46H18M82 18H87M91 18H96M82 30H87M91 42H96M4 58H9"],
  capybara: ["#24506e", "#f7c9a0", "M0 62Q14 34 30 58 46 22 66 56 82 34 100 60V100H0Z", "M8 40Q2 30 9 22T8 6M90 42Q96 32 89 24T91 8M50 18Q44 10 51 2"],
  dino: ["#3b1b66", "#ff8a5c", "M0 100V40H12V28H30V40H34V60H70V36H76V24H92V36H100V100Z", "M0 44H32M4 50V56M12 50V56M20 50V56M72 40H100M78 46V52M86 46V52M94 46V52"],
  flamingo: ["#1f8fa0", "#ffe3a4", "M0 70Q30 62 100 68V100H0ZM0 0Q22 12 6 40 12 20 0 14Z", "M0 76H100M10 84H34M64 88H92M70 20A12 12 0 1 0 94 20A12 12 0 1 0 70 20"],
  wolf: ["#0e2247", "#7fb8ff", "M0 100V56L16 30 30 58 46 40 60 60 80 22 100 54V100Z", "M10 40 16 30 22 40M73 34 80 22 88 34M6 14 10 10M30 8 34 12M60 6 64 10M92 12 96 8"],
  ninetails: ["#2a0f55", "#ff7ac4", "M0 100V78Q30 66 100 80V100ZM8 78V30H2V24H98V30H92V78H86V30H14V78Z", "M2 24H98M8 38H92M0 84H100"],
};

export const SHOP_POSES: Record<string, string> = {
  shiba: "translate(-1 0) scale(1)", chick: "translate(0 1)", sloth: "translate(0 0)", capybara: "translate(0 0)",
  dino: "translate(0 0)", flamingo: "translate(0 0)", wolf: "translate(0 1)", ninetails: "translate(0 1)",
};

export function shopSkin(kind: string, enamel: string, light: string): ReactNode {
  switch (kind) {
    case "shiba": return <>
      {p("M16 100Q20 74 46 74T78 100Z", "#c8443a")}
      {mirror(<g key="ear">{p("M17 42 18 11Q34 14 44 28Z", enamel)}{p("M22 34 23 18Q31 21 37 28Z", "#ffb8a0")}</g>)}
      {p("M12 53Q12 25 50 24T88 53Q87 82 50 83T12 53Z", enamel)}
      {p("M15 58Q28 47 39 57 50 48 61 57 72 47 85 58Q83 82 50 82T15 58Z", light)}
      {c(35, 39, 4, light)}{c(65, 39, 4, light)}
      {eye(34, 51, 5)}{l("M61 52Q66 46 71 52", ink, 3)}{blush(25, 62)}{blush(76, 61)}
      {p("M43 57H57Q57 64 50 65T43 57Z", ink)}{l("M50 65V69Q44 74 39 70M50 69Q55 73 60 70")}
      {l("M58 71 73 62", "#e8473f", 6)}{l("M58 71 73 62", "#ff9c8c", 2)}
      {p("M61 64H93L89 98H65Z", "#d59a63")}{p("M62 70H92L91.3 76Q77 80 62.7 76Z", "#f3d3a4")}
      {p("M58 59H96V66H58Z", white)}
      <g stroke="none">{[[69, 92], [76, 94], [83, 92], [72, 86], [80, 87], [86, 86]].map(([x, y]) => <g key={x}>{c(x, y, 3.3, "#3a2018")}{c(x - 1, y - 1, .9, "#c79a7c")}</g>)}</g>
      {p("M54 90Q52 80 61 78 68 79 67 86 63 92 54 90Z", light)}
    </>;
    case "chick": return <>
      {p("M14 66Q12 30 50 30T86 66Q86 96 50 97T14 66Z", enamel)}
      {p("M30 76Q50 66 70 76 72 96 50 97T30 76Z", light)}
      {p("M20 44Q18 16 50 14T80 44L72 37 65 46 57 37 50 46 42 37 35 46 28 37Z", "#fffdf4")}{l("M35 24Q42 19 50 19", "#d9d2bd", 2.4)}
      {eye(36, 57, 5.4)}{eye(64, 57, 5.4)}{blush(26, 66)}{blush(74, 66)}
      {p("M41 62Q50 56 59 62L50 72Z", "#ff8a2b")}{l("M42 63Q50 66 58 63", "#a84a0c", 1.6)}
      {p("M16 62Q4 66 5 78 14 82 24 74Z", enamel)}
      {l("M84 98 84 66", "#8a5a3c", 5)}{p("M71 46H97V68H71Z", "#8fa6c0")}{l("M78 50V64M84 50V64M90 50V64", "#54687f", 2.4)}
      {p("M69 42Q72 32 82 36 92 28 96 38 104 46 94 51 84 58 76 52 66 52 69 42Z", "#fffdf4")}{c(84, 43, 5.6, "#ffb52e")}
      {p("M86 72Q95 70 94 80 86 88 77 80Z", enamel)}
    </>;
    case "sloth": return <>
      {l("M-4 17Q40 7 104 19", "#6b4429", 9)}{l("M4 15Q40 7 96 17", "#a8754a", 2.4)}
      {p("M18 100Q16 70 50 70T84 100Z", enamel)}
      {p("M20 78Q9 48 15 17L27 14Q27 42 35 66Z", enamel)}{l("M14 21V11M20 19V9M26 19V9", white, 3.4)}
      {p("M20 50Q20 25 51 25T82 50Q82 78 51 78T20 50Z", enamel)}
      {p("M26 52Q26 33 51 34T76 52Q76 74 51 74T26 52Z", light)}
      {p("M28 48Q36 41 45 49 40 58 25 61 24 54 28 48ZM74 48Q66 41 57 49 62 58 77 61 78 54 74 48Z", "#6b4a30")}
      {eye(37, 52, 4.6)}{eye(65, 52, 4.6)}{l("M31 49Q37 45 43 50M59 50Q65 45 71 49", "#6b4a30", 4)}
      {p("M44 58H58Q58 65 51 66T44 58Z", ink)}{l("M43 69Q51 74 60 68")}
      {l("M34 28Q42 18 50 27", "#6b4a30", 3)}
      {p("M50 78H78V100H50Z", white)}{l("M78 83Q90 83 88 91 86 97 78 95", white, 4)}{l("M56 85H72M56 91H67", "#d9694a", 2.6)}
      {l("M74 74Q70 69 75 64M83 75Q79 69 84 63", white, 2.6)}
      {p("M40 84Q50 80 56 87 54 95 42 94Z", enamel)}{p("M83 26H96L85 38H97", "none")}{l("M83 27H94L84 38H95M91 45H98L92 52H99", ice, 2.8)}
    </>;
    case "capybara": return <>
      {mirror(<g key="ear">{p("M24 36Q18 24 26 22 35 22 35 32Z", enamel)}{p("M27 33Q25 27 28 26 32 27 32 31Z", "#7a4a26")}</g>)}
      {p("M27 38Q30 26 50 26T73 38L80 52Q88 62 87 78L84 96H16L13 78Q12 62 20 52Z", enamel)}
      <path d="M18 62Q34 50 50 50T82 62Q86 72 84 88H16Q14 72 18 62Z" fill={light} stroke="none" opacity=".8"/>
      {l("M24 47Q31 52 38 48M62 48Q69 52 76 47", ink, 3.8)}{blush(22, 60)}{blush(78, 60)}
      {p("M36 57Q50 51 64 57 66 65 58 68H42Q34 65 36 57Z", "#5a331a")}{l("M42 60 44 64M58 60 56 64", "#1d0f08", 3)}
      {l("M50 68V72M50 72Q44 77 38 74M50 72Q56 77 62 74")}
      {p("M31 21Q50 15 69 21L71 31Q50 25 29 31Z", "#fffdf4")}{l("M31 26Q50 20 70 26", "#5fb6e8", 3)}
      {c(50, 13, 8, "#ffad33")}{l("M50 6 52 3", "#3f8f45", 3)}{p("M52 5Q58 0 62 4 58 8 52 5Z", "#5fbf5a")}{l("M45 12Q46 9 49 8", "#fff0b8", 2)}
      {p("M-4 83Q8 75 20 83T44 83 68 83 92 83 106 82V104H-4Z", "#5cc6d6")}{l("M-2 89Q10 82 21 89T45 89 69 89 93 89 104 88", "#d9fbff", 2.6)}
      {c(13, 82, 7.5, "#ffad33")}{c(88, 85, 6.5, "#ffc04a")}
    </>;
    case "dino": return <>
      {p("M62 28 70 14 76 30 88 24 86 42 98 44 88 58Z", "#ff8f3c")}
      {p("M24 100Q24 68 54 66T90 100Z", enamel)}{p("M38 100Q38 78 56 77T74 100Z", light)}
      {p("M10 50Q8 34 26 30 34 18 56 19 84 20 86 48 86 72 58 74L28 74Q10 70 10 50Z", enamel)}
      {p("M11 55Q28 63 52 58 56 74 40 74L27 73Q12 70 11 55Z", light)}
      {l("M12 56Q28 64 54 57", ink, 2.6)}{p("M20 59 24 66 28 61ZM34 61 38 67 42 60Z", "#fff")}
      {eye(48, 39, 6.4)}{l("M40 31Q48 26 56 31", ink, 2.6)}{c(18, 42, 1.8, ink)}{c(26, 39, 1.8, ink)}{blush(60, 53)}
      <g stroke="none" fill="#2c8f50" opacity=".6"><circle cx="70" cy="36" r="4"/><circle cx="77" cy="48" r="3"/><circle cx="66" cy="28" r="2.4"/></g>
      {p("M7 82 4 66Q6 56 17 58 26 51 36 57 47 56 48 66L46 84Z", "#e08f2e")}
      <g stroke="none" fill="#ffd27a"><circle cx="12" cy="66" r="2.4"/><circle cx="22" cy="61" r="2"/><circle cx="31" cy="65" r="2.6"/><circle cx="41" cy="62" r="2"/><circle cx="19" cy="71" r="2.2"/><circle cx="40" cy="72" r="2.2"/><circle cx="29" cy="74" r="1.6"/></g>
      <g stroke="none" fill="#a4541a"><circle cx="16" cy="63" r="1.2"/><circle cx="26" cy="69" r="1.3"/><circle cx="36" cy="69" r="1.2"/><circle cx="12" cy="74" r="1.2"/></g>
      {p("M5 78 14 82 22 77 31 82 40 77 48 81 46 102H9Z", "#fffdf4")}{p("M20 87H36V97H20Z", "#e2453c")}
      {p("M46 84Q56 80 58 88 54 95 44 93Z", enamel)}
    </>;
    case "flamingo": return <>
      {p("M34 100Q30 74 58 70 88 68 98 88L100 100Z", enamel)}{p("M62 80Q80 76 96 92 80 92 68 96Z", light)}
      {l("M56 82Q84 66 70 48 60 36 52 34", ink, 19)}{l("M56 84Q84 66 70 48 60 36 52 34", "#ff8fb8", 15)}{l("M75 62Q77 54 70 47", "#ffd3e2", 3.4)}
      {p("M30 34Q28 14 50 14T70 36Q68 52 48 52T30 34Z", enamel)}
      {p("M56 16Q60 4 70 6 66 12 68 18 60 22 56 16ZM48 14Q48 2 58 1 56 8 60 13Z", "#ff5f98")}
      {p("M33 32Q14 32 13 50 14 58 20 60 26 50 38 46Z", white)}{p("M13 50Q14 58 20 60 25 53 28 50 20 50 13 50Z", ink)}
      {eye(48, 31, 5.4)}{l("M52 24 58 21M54 28 60 27", ink, 2)}{blush(55, 41)}
      {l("M58 60Q42 66 34 74M76 62Q72 70 66 76", "#7a3f2a", 3)}
      {p("M18 74H29L33 68H45L49 74H64V98H18Z", "#33405e")}{p("M18 80H64V85H18Z", "#c9d6e6")}
      {c(40, 86, 10, "#dbe6f2")}{c(40, 86, 7, "#1b2a4a")}{c(37.5, 83.5, 2.2, ice)}{c(57, 77.5, 2, "#ff5d4a")}
      {l("M8 66 12 70M4 78H10M8 90 13 87", gold, 3)}
    </>;
    case "wolf": return <>
      {p("M6 100 12 66 2 66 18 50 82 50 98 66 88 66 94 100Z", enamel)}{p("M22 100 30 74 50 92 70 74 78 100Z", "#7fa3d6")}
      {mirror(<g key="ear">{p("M18 46 14 4 42 27Z", enamel)}{p("M22 35 21 15 35 27Z", "#8fa8dc")}</g>)}
      {p("M50 20 68 27 84 42 80 56 90 62 74 68 62 82 50 89 38 82 26 68 10 62 20 56 16 42 32 27Z", enamel)}
      {p("M50 22 59 40 56 58 50 62 44 58 41 40Z", "#8db2e6")}
      {p("M24 45 43 52 40 59 28 56ZM76 45 57 52 60 59 72 56Z", "#0f1f44")}{l("M30 51 39 55M70 51 61 55", ice, 4)}{c(36, 54, 1.6, "#fff")}{c(64, 54, 1.6, "#fff")}
      {l("M20 40 41 47M80 40 59 47", "#5a78b0", 3)}
      {p("M36 66Q50 56 64 66L58 80 50 85 42 80Z", "#fff")}{p("M43 63H57L50 71Z", ink)}{l("M50 71V76L43 79M50 76 57 79")}
      {l("M66 40 74 64", "#e2607a", 2.6)}
      {p("M50 88 57 95 50 104 43 95Z", ice)}{l("M26 84 43 94M74 84 57 94", gold, 3)}
      {p("M8 24 12 15 16 24 12 33ZM88 14 91 7 94 14 91 21ZM90 38 93 33 96 38 93 43Z", ice)}
    </>;
    case "ninetails": return <>
      {[-76, -57, -38, -19, 0, 19, 38, 57, 76].map((turn, i) => <g key={turn} transform={`rotate(${turn} 50 80)`}>
        {p("M50 84C32 58 35 26 50-2 65 26 68 58 50 84Z", i % 2 ? "#ffe4f1" : "#fff8fd")}{p("M50-2C41 11 38 21 38 31 44 25 47 30 50 24 53 30 56 25 62 31 62 21 59 11 50-2Z", i % 2 ? "#8f7bff" : "#ff6fb5")}</g>)}
      <g transform="translate(11 22) scale(.78)">
      {p("M24 100Q26 78 50 78T76 100Z", "#fff8fd")}
      {mirror(<g key="ear">{p("M23 54 18 22Q34 26 43 41Z", enamel)}{p("M27 46 24 30Q32 34 37 42Z", "#ff6fb5")}</g>)}
      {p("M50 36Q74 36 79 56L88 64 74 70Q64 86 50 88 36 86 26 70L12 64 21 56Q26 36 50 36Z", enamel)}
      {p("M50 40 55 50 50 57 45 50Z", "#e8398a")}
      {l("M30 61Q37 54 44 63M70 61Q63 54 56 63", ink, 3.8)}{l("M29 60 23 56M71 60 77 56", "#e8398a", 3.4)}
      {l("M19 66 31 68M20 71 32 72M81 66 69 68M80 71 68 72", "#e8398a", 2)}
      {p("M45 71H55L50 76Z", ink)}{l("M50 76Q45 81 41 78M50 76Q55 81 59 78")}
      {l("M31 88Q50 98 69 88", "#d8323c", 6)}{c(50, 94, 6, gold)}{l("M46 94H54M50 95V99", "#8a5a12", 1.6)}
      </g>
      {[[10, 38], [90, 38], [8, 84], [92, 84]].map(([x, y]) => <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>{p("M0 8C-7 4-6-4 0-11 1-6 7-4 6 2 5 6 3 8 0 8Z", "#7f8bff")}{p("M0 6C-3 4-3 0 0-4 3 0 3 4 0 6Z", "#dff4ff")}</g>)}
    </>;
  }
  return null;
}

// --- Frames. Movement classes are the shared ones in arena.css. ---
const wait = (seconds: number) => ({ animationDelay: `${-seconds}s` });
const HEART = "M-6-6H-2V-4H2V-6H6V-4H8V2H6V4H4V6H2V8H-2V6H-4V4H-6V2H-8V-4H-6Z";
const SPARK = "M0-6 1.6-1.6 6 0 1.6 1.6 0 6-1.6 1.6-6 0-1.6-1.6Z";

function Boba() {
  return <><g stroke={ink} strokeLinejoin="round">
    <path d="M76 6 88-25 97-22 86 8Z" fill="#ff6a5c" strokeWidth="1.8"/><path d="M80 0 89-22" stroke="#ffc2b4" strokeWidth="2"/>
    <path d="M-9-2Q-9-9-2-9H102Q109-9 109-2V7H-9Z" fill="#fff4e0" strokeWidth="1.8"/><path d="M-3-4H70" stroke="#fff" strokeWidth="2"/>
    <path d="M-8 86Q4 79 15 86T38 86 62 86 85 86 108 85V96Q106 108 94 108H6Q-6 108-8 96Z" fill="#c98a52" strokeWidth="1.8"/></g>
    <path d="M-7 89.500Q5 82.5 16 89.500T39 89.5 62 89.5 85 89.5 107 88.5" fill="none" stroke="#f6d7a8" strokeWidth="3.4"/>
    {[[2, 97], [15, 100], [29, 98], [43, 101], [57, 98], [71, 101], [85, 98], [98, 96]].map(([x, y], i) => <g key={x} className="fx-sway" style={wait(i * .47)}>
      <circle cx={x} cy={y} r="6" fill="#35201a" stroke={ink} strokeWidth="1.2"/><circle cx={x - 2} cy={y - 2} r="1.7" fill="#d3a888"/></g>)}</>;
}
function PixelHearts() {
  return <><g className="fx-bolt"><path d="M8-6H92V-3H97V3H103V8H106V92H103V97H97V103H92V106H8V103H3V97H-3V92H-6V8H-3V3H3V-3H8Z" fill="none" stroke="#ff4f86" strokeWidth="3.4"/>
    <path d="M16-10H84M16 110H84M-10 16V84M110 16V84" stroke="#7cf0ff" strokeWidth="3.4" strokeDasharray="6 6"/></g>
    {[[2, 2, 1.45], [98, 2, 1.45], [2, 98, 1.45], [98, 98, 1.45], [50, -8, 1.1], [-8, 50, 1.1], [108, 50, 1.1]].map(([x, y, size], i) => <g key={i} transform={`translate(${x} ${y}) scale(${size})`}>
      <g className="fx-flame" style={wait(i * .31)}><path d={HEART} fill="#ff4f86" stroke={ink} strokeWidth="1.6"/><path d="M-6-4H-2V-2H-4V0H-6Z" fill="#ffd8e4"/><path d="M4 0H6V2H4V4H2V2H4Z" fill="#c4235c"/></g></g>)}</>;
}
function Fireworks() {
  const bursts: [number, number, number, string, string][] = [[1, 2, 1.12, "#ff6f91", "#ffe08a"], [98, -2, 1.3, "#ffd34d", "#fff6cf"], [104, 62, .95, "#5ff0ff", "#e8ffff"], [-5, 66, 1, "#b58bff", "#f2e4ff"], [84, 105, .9, "#7dff9d", "#f0ffe0"], [22, 107, .8, "#ff9d4a", "#fff0c4"]];
  return <>{bursts.map(([x, y, size, tone, light], i) => <g key={i} transform={`translate(${x} ${y}) scale(${size})`}><g className="fx-twinkle" style={wait(i * .74)}>
    <circle r="22" fill={tone} opacity=".18"/>
    {Array.from({ length: 12 }, (_, j) => <g key={j} transform={`rotate(${j * 30})`}><path d={j % 2 ? "M0-7V-15" : "M0-6V-21"} stroke={j % 2 ? light : tone} strokeWidth="2.6" strokeLinecap="round"/>
      <circle cy={j % 2 ? -19 : -25} r={j % 2 ? 1.3 : 1.9} fill={light}/></g>)}<circle r="3.4" fill={light}/></g></g>)}</>;
}
const COIL = "M20 106C48 112 84 112 104 98 114 78 108 60 104 44 101 28 110 14 100 0 84-14 60-6 40-8";
function DragonBody() {
  return <><path d={COIL} fill="none" stroke={ink} strokeWidth="19" strokeLinecap="round"/><path d={COIL} fill="none" stroke="#f0a828" strokeWidth="15.6" strokeLinecap="round"/>
    <path d={COIL} fill="none" stroke="#ffe08a" strokeWidth="6" strokeDasharray="4 3.4"/>
    <path d="M22 106C6 108-8 96-9 80-10 64-2 54-8 40" fill="none" stroke={ink} strokeWidth="13" strokeLinecap="round"/>
    <path d="M22 106C6 108-8 96-9 80-10 64-2 54-8 40" fill="none" stroke="#f0a828" strokeWidth="9.6" strokeLinecap="round"/>
    <path d="M-8 44C-18 38-19 28-14 20-12 26-9 26-8 18-3 24-1 32-4 42Z" fill="#ff5a36" stroke={ink} strokeWidth="1.6" strokeLinejoin="round"/>
    <g fill="#ff5a36" stroke={ink} strokeWidth="1.4" strokeLinejoin="round"><path d="M108 88 121 84 113 76ZM112 66 124 60 112 54ZM108 38 121 30 108 27ZM106 12 117 2 103-3ZM84-14 84-26 74-14ZM62-13 58-24 52-13ZM70 113 66 123 58 114ZM40 113 34 122 29 112Z"/></g></>;
}
function DragonHead() {
  return <g transform="translate(20 -5) scale(1.12)" stroke={ink} strokeWidth="1.6" strokeLinejoin="round">
    <path d="M12-7 26-22 20-6ZM8-9 14-25 15-8Z" fill="#fff0bf"/>
    <path d="M22-10Q34-10 30 0 36 6 26 10 24 18 14 13Z" fill="#ff5a36"/>
    <path d="M24-6Q14-15 2-9L-14-5Q-22-1-18 6L-8 9Q-2 16 10 14 24 12 24-6Z" fill="#f7b733"/>
    <path d="M-17 5Q-6 4 4 8L-2 13-8 9Z" fill="#fff6d6"/><path d="M-14 5-12 10-9 5ZM-6 5-4 10-1 6Z" fill="#fff" strokeWidth="1"/>
    <circle cx="5" cy="-2" r="4.2" fill="#fff"/><circle cx="4" cy="-1.6" r="2.2" fill={ink} stroke="none"/><path d="M0-7 10-6" strokeWidth="2.4"/><circle cx="-14" cy="-1" r="1.3" fill={ink} stroke="none"/>
    <g className="fx-sway" fill="none" strokeLinecap="round"><path d="M-15 1C-26 0-28 8-24 16M-12 7C-20 12-20 20-14 24" stroke={ink} strokeWidth="4"/><path d="M-15 1C-26 0-28 8-24 16M-12 7C-20 12-20 20-14 24" stroke="#ffe08a" strokeWidth="2"/></g></g>;
}
function Clouds() {
  return <>{[[94, 103, .9], [15, 103, 1.15], [106, 24, .7]].map(([x, y, size], i) => <g key={i} transform={`translate(${x} ${y}) scale(${size})`}><g className="fx-sway" style={wait(i)}>
    <path d="M-16 6Q-20-2-11-4-8-13 1-9 10-13 12-4 21-2 16 6Z" fill="#fffaf0" stroke={ink} strokeWidth="1.6"/><path d="M-9 2Q-6-3-2 1M4 1Q8-4 11 1" fill="none" stroke="#e5b54a" strokeWidth="1.6"/></g></g>)}
    <g className="fx-twinkle"><circle cx="-8" cy="22" r="7" fill="#ff7a4a" opacity=".5"/></g>
    {[[112, 48], [60, 118], [-16, 62]].map(([x, y], i) => <g key={x} className="fx-twinkle" style={wait(i * .7)}><path transform={`translate(${x} ${y})`} d={SPARK} fill="#fff3b8"/></g>)}</>;
}

export const SHOP_RIMS: Record<string, [string, string, string]> = {
  "frame-boba": ["#c98a52", "#fff1d4", "M45 7a5 5 0 1 0 10 0a5 5 0 1 0-10 0"],
  "frame-pixel": ["#ff4f86", "#a8f6ff", "M44 4H48V6H52V4H56V10H54V12H52V14H48V12H46V10H44Z"],
  "frame-firework": ["#4a55c8", "#ffe59a", "M50-1 54 6 62 5 57 10 61 16 50 13 39 16 43 10 38 5 46 6Z"],
  "frame-dragon": ["#e7a024", "#fff0b0", "M50 0 57 4V12L50 16 43 12V4Z"],
};
export function shopFrame(frame: string): { behind: ReactNode; front: ReactNode } | undefined {
  switch (frame) {
    case "frame-boba": return { behind: null, front: <Boba/> };
    case "frame-pixel": return { behind: null, front: <PixelHearts/> };
    case "frame-firework": return { behind: null, front: <Fireworks/> };
    case "frame-dragon": return { behind: null, front: <><DragonBody/><Clouds/><DragonHead/></> };
  }
}
