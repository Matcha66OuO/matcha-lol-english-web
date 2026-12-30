import { memo, type ReactNode } from "react";
import type { GrowthWear } from "../types";
import { FORMS, type Slot } from "../engine/cat";
import { OutfitArt, PAINTED_ROOMS } from "./PaintedCat";
import "./cat.css";

// Matcha, drawn flat so the same shapes work at 40px, full screen and inside
// the exported card. Nothing here uses an id, so copies never clash.
const ink = "#141a30", gold = "#f4c04e", goldLight = "#fff0b8", goldDeep = "#b47a22", jade = "#3fae6a", jadeLight = "#a6efb4", jadeDeep = "#1f6b45";

type Coat = { base: string; shade: string; mark: string; markDeep: string; ear: string; iris: string; blush: string; dark?: boolean; stars?: boolean; patch?: string };
const COATS: Record<string, Coat> = {
  plain: { base: "#fffaea", shade: "#ecdcb9", mark: "#4fb865", markDeep: "#2c8a49", ear: "#ffc4c0", iris: "#35a05a", blush: "#ff9f9a" },
  "fur-hojicha": { base: "#e2ab72", shade: "#c28549", mark: "#8a5128", markDeep: "#66391a", ear: "#ffd6b0", iris: "#7a3f12", blush: "#f0744e" },
  "fur-sesame": { base: "#5a6078", shade: "#434860", mark: "#2f3349", markDeep: "#222538", ear: "#ff9fae", iris: "#f2b431", blush: "#ff7d92", dark: true },
  "fur-berry": { base: "#ffe6ed", shade: "#f7bccd", mark: "#ff7fa3", markDeep: "#dd4f7c", ear: "#ffb3c6", iris: "#e0487c", blush: "#ff7f9f" },
  "fur-night": { base: "#4a48a6", shade: "#34327f", mark: "#8c7bff", markDeep: "#6552dd", ear: "#c9a8ff", iris: "#ffd65c", blush: "#c176ff", dark: true, stars: true },
  "fur-ember": { base: "#3a3340", shade: "#29232e", mark: "#ff6a3d", markDeep: "#c93a1c", ear: "#ff9a6b", iris: "#ff5a2b", blush: "#ff6a4d", dark: true },
  "fur-aurora": { base: "#d6fff3", shade: "#8fe3da", mark: "#8f6bf5", markDeep: "#5f3fd0", ear: "#ffc1f0", iris: "#7a45e8", blush: "#ff9fe0", stars: true },
  "fur-calico": { base: "#fffaf0", shade: "#ecdcc6", mark: "#f0923e", markDeep: "#c96a1e", ear: "#ffc4b4", iris: "#c98a1c", blush: "#ff9f8a", patch: "#4a3a3c" },
  "fur-neon": { base: "#23264f", shade: "#171936", mark: "#2ff0ff", markDeep: "#ff3fc0", ear: "#ff5fce", iris: "#ff4fd0", blush: "#ff5fce", dark: true },
};

const solid = (d: string, fill: string, key?: string) => <path key={key} d={d} fill={fill} />;
const line = (d: string, stroke = ink, width = 3) => <path d={d} fill="none" stroke={stroke} strokeWidth={width} />;
// A thick line with an outline: arms, tails, scarves.
const limb = (d: string, fill: string, width: number) => <>{line(d, ink, width + 6)}{line(d, fill, width)}</>;
const spark = (x: number, y: number, size: number, fill = goldLight) =>
  <path stroke="none" fill={fill} transform={`translate(${x} ${y}) scale(${size})`} d="M0-9 2-2 9 0 2 2 0 9-2 2-9 0-2-2Z" />;
const leaf = (x: number, y: number, turn: number, size = 1, fill = jade) => <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
  {solid("M0 0C-13-8-14-24 0-36 14-24 13-8 0 0Z", fill)}{line("M0-3V-26", jadeDeep, 2)}</g>;

const HATS: Record<string, ReactNode> = {
  leaf: <g transform="translate(0 -44)">
    {solid("M0 2C-10-22-38-26-40-10-40 4-18 10 0 2Z", jade)}{solid("M0 2C10-22 38-26 40-10 40 4 18 10 0 2Z", jade)}
    {line("M-6-2C-16-10-24-13-32-11M6-2C16-10 24-13 32-11", jadeDeep, 2.4)}
    {solid("M-8-6Q0-13 8-6 11 4 0 8-11 4-8-6Z", jadeLight)}</g>,
  circlet: <g>{line("M-47-24Q0-54 47-24", ink, 12)}{line("M-47-24Q0-54 47-24", gold, 6)}
    {solid("M-15-41-9-58 0-48 9-58 15-41 0-33Z", gold)}{solid("M0-51 7-42 0-33-7-42Z", jadeLight)}</g>,
  crown: <g transform="translate(0 -40)">
    {solid("M-32 2-40-30-20-16 0-42 20-16 40-30 32 2Q0 12-32 2Z", gold)}{solid("M-32 2Q0 12 32 2L33-6Q0 4-33-6Z", goldDeep)}
    {solid("M0-26 8-14 0-3-8-14Z", jadeLight)}{solid("M-22-13-17-6-22 0-27-6ZM22-13 27-6 22 0 17-6Z", "#ff6b7d")}
    <circle cy="-44" r="5" fill={goldLight} /><circle cx="-41" cy="-31" r="4" fill={goldLight} /><circle cx="41" cy="-31" r="4" fill={goldLight} /></g>,
  "hat-headset": <g>{line("M-59 2C-62-66 62-66 59 2", ink, 15)}{line("M-59 2C-62-66 62-66 59 2", "#38406b", 8)}{line("M-40-39Q0-60 40-39", "#6cf0ff", 3)}
    {[-1, 1].map(side => <g key={side}><rect x={side * 60 - 11} y="-14" width="22" height="34" rx="10" fill="#38406b" />
      <rect x={side * 61 - 4} y="-6" width="8" height="18" rx="4" fill="#6cf0ff" strokeWidth="2" /></g>)}
    {line("M-58 20Q-52 37-32 35", ink, 7)}{line("M-58 20Q-52 37-32 35", "#38406b", 3)}<circle cx="-30" cy="34" r="6" fill="#ff5f7d" /></g>,
  "hat-scholar": <g transform="translate(0 -44) rotate(-5)">{solid("M-28-6V14Q0 25 28 14V-6Z", "#272c4d")}{solid("M0-34 56-14 0 6-56-14Z", "#3b4274")}
    {line("M0-14 42-8V12", ink, 6)}{line("M0-14 42-8V12", gold, 3)}{solid("M37 10H47L49 27H35Z", gold)}<circle cy="-14" r="4" fill={gold} /></g>,
  "hat-shades": <g>{line("M-56-4H56", ink, 7)}{solid("M-48-10H-5L-9 13Q-26 24-41 12Z", "#1c2140")}{solid("M48-10H5L9 13Q26 24 41 12Z", "#1c2140")}
    {line("M-39-3-28 9M-31-3-24 5M15-3 26 9M23-3 30 5", "#7fe9ff", 3)}</g>,
  "hat-horns": <g>{[-1, 1].map(side => <g key={side} transform={side < 0 ? "scale(-1 1)" : undefined}>
    {solid("M12-46C18-60 26-66 36-66 52-66 58-80 54-96 74-84 76-52 52-42 40-36 24-36 12-46Z", "#d9293a")}{line("M44-46Q62-56 62-76", "#ff8f7a", 4)}</g>)}
    {solid("M-14-40 0-56 14-40 0-28Z", gold)}</g>,
  "hat-halo": <g className="cat-float"><ellipse cy="-72" rx="33" ry="9" fill="none" stroke={ink} strokeWidth="12" /><ellipse cy="-72" rx="33" ry="9" fill="none" stroke="#ffe27a" strokeWidth="6.5" />
    <path d="M-28-75Q-12-81 6-80" fill="none" stroke="#fffbe0" strokeWidth="2.6" /></g>,
};

const NECKS: Record<string, ReactNode> = {
  "neck-bell": <>{limb("M68 128Q100 146 132 128", "#e34b57", 7)}<circle cx="100" cy="144" r="11" fill={gold} />{line("M90 143H110M100 147V153", goldDeep, 2.6)}
    <circle cx="96" cy="139" r="2.6" fill={goldLight} stroke="none" /></>,
  "neck-scarf": <>{solid("M112 132 136 140 132 178 114 172Z", "#d23c4c")}{line("M116 164 132 169", "#fff0d8", 4)}{limb("M66 127Q100 150 134 127", "#ec5262", 14)}{line("M80 136 86 128M98 141 101 131M116 138 113 129", "#ffb7b0", 3)}</>,
  "neck-tie": <>{solid("M78 128 100 142 122 128 128 140 104 150H96L72 140Z", "#f8fbff")}{solid("M93 140H107L104 150H96Z", "#2d59b8")}{solid("M96 150H104L111 178 100 188 89 178Z", "#3b72e0")}{line("M93 166 105 158M92 177 108 166", "#bcd4ff", 3)}</>,
  "neck-spikes": <>{limb("M66 127Q100 150 134 127", "#2a2240", 12)}{[[74, 134, 24], [87, 141, 12], [113, 141, -12], [126, 134, -24]].map(([x, y, r]) =>
    <g key={x} transform={`translate(${x} ${y}) rotate(${r})`}>{solid("M-5 2 0 17 5 2Z", "#dfe8f7")}</g>)}{solid("M100 136 109 147 100 160 91 147Z", "#ff3f55")}</>,
  "neck-medal": <>{line("M74 126 100 158 126 126", ink, 13)}{line("M74 126 100 158", "#3b72e0", 7)}{line("M126 126 100 158", "#e34b57", 7)}
    <circle cx="100" cy="164" r="17" fill={gold} /><circle cx="100" cy="164" r="11" fill={goldLight} strokeWidth="2" />{spark(100, 164, .95, goldDeep)}</>,
};

export type CatMood = "calm" | "happy" | "asleep" | "sad";
function Head({ coat, mood, hat, plain }: { coat: Coat; mood: CatMood; hat?: string; plain: "leaf" | "circlet" | "crown" }) {
  const covers = hat === "hat-scholar" || hat === "hat-halo";
  const sad = mood === "sad", face = coat.dark ? "#fffbe9" : ink;
  return <g>
    {hat === "hat-halo" && HATS[hat]}
    {[1, -1].map(side => <g key={side} transform={side < 0 ? "scale(-1 1)" : undefined}>
      <g transform={sad ? "rotate(24 42 -30)" : undefined}>{solid("M58-8C60-34 60-54 55-66 53-71 48-71 44-68L13-43Z", side < 0 ? coat.patch ?? coat.mark : coat.mark)}
        <path d="M50-20Q53-42 49-55L28-39Z" fill={coat.ear} stroke="none" /></g></g>)}
    {solid("M0-47C38-47 63-27 63 4 63 35 36 47 0 47-36 47-63 35-63 4-63-27-38-47 0-47Z", coat.base)}
    <g stroke="none">
      {coat.patch && <><path d="M-20-45.500C-40-41-57-30-61.500-10-60 8-46 16-32 13-15 10-12-6-14-20-15-31-17-39-20-45.500Z" fill={coat.patch} /><path d="M26-43C42-38 55-27 60-12 50-8 38-14 32-24 28-31 26-37 26-43Z" fill={coat.mark} /></>}
      <path d="M-61 10C-58 35-33 45.5 0 45.5S58 35 61 10C50 31 27 38 0 38S-50 31-61 10Z" fill={coat.shade} />
      <path d="M-9-45.5C-8-34-4-27 0-24 4-27 8-34 9-45.5ZM-28-42C-25-33-21-29-16-27-15-32-15-39-17-44.5ZM28-42C25-33 21-29 16-27 15-32 15-39 17-44.5Z" fill={coat.mark} />
      <path d="M-60-8C-51-7-46-4-43 0-48 2-54 3-61 2ZM60-8C51-7 46-4 43 0 48 2 54 3 61 2Z" fill={coat.mark} />
      {coat.stars && <>{spark(-38, -22, .6, "#fff")}{spark(40, -20, .45, "#fff")}{spark(-46, 24, .45, "#fff")}{spark(47, 22, .6, "#fff")}</>}
      <ellipse cx="-41" cy="21" rx="9" ry="5.5" fill={coat.blush} opacity=".62" /><ellipse cx="41" cy="21" rx="9" ry="5.5" fill={coat.blush} opacity=".62" />
    </g>
    {mood === "calm" || sad ? <g className="cat-blink" stroke="none">{[-25, 25].map(x => <g key={x} transform={`translate(${x} 4)`}>
      {coat.dark && <ellipse rx="14" ry="16" fill="#fffbe9" />}
      <ellipse rx="11.5" ry="13.5" fill={ink} /><path d="M-9.5 3A10 11 0 0 0 9.5 3Q0 9-9.5 3Z" fill={coat.iris} /><path d="M-9.5 3A10 11 0 0 0 9.5 3Q0-2-9.5 3Z" fill={coat.iris} opacity=".75" />
      <circle cx="-3.5" cy="-5" r="4.5" fill="#fff" /><circle cx="4.5" cy="5" r={sad ? 3.4 : 2.2} fill="#fff" /></g>)}</g>
      : mood === "happy" ? line("M-37 7Q-25-9-13 7M13 7Q25-9 37 7", face, 5)
      : line("M-36 4Q-25 13-14 4M14 4Q25 13 36 4", face, 4.5)}
    <path d="M-5 14H5L0 20Z" fill="#ff8c94" strokeWidth="2" />
    {mood === "happy" ? <path d="M-10 23Q0 26 10 23 9 36 0 36-9 36-10 23Z" fill="#e2485c" strokeWidth="2.6" /> : line(sad ? "M-9 31Q0 21 9 31" : "M-11 22Q-6 30 0 22 6 30 11 22", face, 2.8)}
    {sad && <>{line("M-38-9Q-28-20-15-19M38-9Q28-20 15-19", face, 4)}{solid("M41 13Q52 27 42 32 31 27 41 13Z", "#8fdcff")}</>}
    {line("M-54 13-73 9M-54 21-72 24M54 13 73 9M54 21 72 24", coat.dark ? "#c9cbe6" : "#7d7466", 2.2)}
    {!covers && HATS[plain]}
    {hat && hat !== "hat-halo" && HATS[hat]}
  </g>;
}

const cup = (x: number, y: number, size = 1) => <g transform={`translate(${x} ${y}) scale(${size})`}>
  {solid("M-19-9H19Q18 14 6 16H-6Q-18 14-19-9Z", "#fdfaf0")}<ellipse cy="-9" rx="19" ry="6" fill="#8ed155" />
  <g className="cat-steam">{line("M-5-20Q-11-27-4-33T-5-45M7-20Q1-27 8-33", "#fff", 3)}</g></g>;
// A bamboo tea whisk: the apprentice's tool, and later the shape of a sword.
const whisk = (turn: number, x: number, y: number, size = 1) => <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
  {solid("M-6 2H6V24H-6Z", "#c99a55")}{solid("M-6 2Q-17-14-13-32H13Q17-14 6 2Z", "#f2d9a0")}{line("M-6-2-8-30M0-2V-31M6-2 8-30", "#a87436", 2)}{line("M-7 2H7", "#3f8a4e", 5)}</g>;
const blade = (turn: number, x: number, y: number, royal = false) => <g transform={`translate(${x} ${y}) rotate(${turn})`}>
  {solid("M-5 4H5V30H-5Z", royal ? goldDeep : "#8a5a2c")}<circle cy="32" r="6" fill={gold} />
  {solid("M0-84C17-60 17-28 7-2H-7C-17-28-17-60 0-84Z", royal ? "#c8fff0" : jadeLight)}
  <path d="M0-78C12-58 12-28 5-4H0Z" fill={royal ? "#6fe0cf" : jade} stroke="none" />{line("M0-70V-6M0-46 8-54M0-32-8-41M0-20 8-28", royal ? "#fff" : jadeDeep, 2)}
  {solid("M-20-4H20L14 7H-14Z", gold)}</g>;

const foot = (x: number, fill: string) => <ellipse cx={x} cy="194" rx="16" ry="9" fill={fill} />;
const TORSO = "M71 122C61 148 60 176 68 194H132C140 176 139 148 129 122Z";

type Layers = { back?: ReactNode; body: ReactNode; front?: ReactNode; plain: "leaf" | "circlet" | "crown" };
function figure(form: number, coat: Coat): Layers {
  const { base, shade } = coat;
  const tail = <g className="cat-tail">{limb("M126 184C168 192 178 158 164 138", base, 13)}{line("M167 150Q168 142 164 138", coat.mark, 13)}</g>;
  if (form === 0) return { plain: "leaf",
    back: <g className="cat-tail">{limb("M146 172C176 172 178 146 170 130", base, 11)}{line("M171 140Q172 134 170 130", coat.mark, 11)}</g>,
    body: solid("M58 140H142V170H58Z", base),
    front: <>{solid("M32 152H168C166 186 148 200 126 202H74C52 200 34 186 32 152Z", "#2f7f59")}
      <path d="M36 164C40 186 56 197 76 199H124C144 197 160 186 164 164 148 178 52 178 36 164Z" fill="#1f5f45" stroke="none" />
      {solid("M29 146H171Q175 146 174 151 173 157 168 157H32Q27 157 26 151 25 146 29 146Z", "#54b07c")}
      {line("M58 180Q66 172 74 180T90 180M112 181Q120 173 128 181T144 181", jadeLight, 3)}
      {[74, 126].map(x => <g key={x}><path d={`M${x - 13} 158V148Q${x - 13} 137 ${x} 137T${x + 13} 148V158Q${x} 166 ${x - 13} 158Z`} fill={base} />{line(`M${x - 4} 160V154M${x + 4} 160V154`, ink, 2.2)}</g>)}</> };
  if (form === 1) return { plain: "leaf", back: tail,
    body: <>{foot(82, base)}{foot(118, base)}{solid(TORSO, base)}<path d="M126 128C134 150 135 172 130 191H116Q128 160 122 126Z" fill={shade} stroke="none" />
      {solid("M75 134H125L131 184Q100 196 69 184Z", jade)}{line("M75 136 86 120M125 136 114 120", jadeDeep, 5)}{solid("M84 158H116V174Q100 182 84 174Z", "#2f8f52")}{leaf(100, 176, 0, .42, jadeLight)}</>,
    front: <>{whisk(-24, 47, 128, 1.05)}{limb("M72 138Q56 152 50 146", base, 13)}{limb("M128 138Q146 152 139 160", base, 13)}{cup(150, 160, .9)}</> };
  if (form === 2) return { plain: "leaf",
    back: <>{tail}{solid("M66 118C38 144 26 180 34 200Q50 192 62 199 80 190 100 198 120 190 138 199 150 192 166 200C174 180 162 144 134 118Z", "#23624a")}<path d="M40 192C40 170 50 146 66 126L74 194Q56 188 40 192Z" fill="#184838" stroke="none" /></>,
    body: <>{foot(82, "#7a4a28")}{foot(118, "#7a4a28")}{solid(TORSO, "#b67a42")}<path d="M124 128C133 150 134 172 130 191H114Q127 160 121 126Z" fill="#8d5829" stroke="none" />
      {solid("M66 164H134L135 176H65Z", "#4c2f1c")}<rect x="91" y="161" width="18" height="18" rx="3" fill={gold} />{line("M74 132 126 164", ink, 11)}{line("M74 132 126 164", "#e8c78a", 6)}</>,
    front: <>{blade(-28, 45, 148)}{limb("M72 138Q54 146 47 154", base, 13)}{limb("M128 138Q142 150 134 166", base, 13)}
      {solid("M64 122Q100 154 136 122L140 136Q100 168 60 136Z", "#2f8060")}<circle cx="100" cy="149" r="9" fill={gold} />{leaf(100, 156, 0, .34, jadeLight)}</> };
  if (form === 3) return { plain: "circlet",
    back: <>{tail}{solid("M70 120C46 146 40 178 46 198Q74 188 100 196 126 188 154 198C160 178 154 146 130 120Z", "#2c4a8f")}</>,
    body: <>{foot(82, "#b8c9d8")}{foot(118, "#b8c9d8")}{solid(TORSO, "#d5e4ee")}<path d="M122 126C132 148 134 172 130 191H113Q126 160 119 126Z" fill="#93a9bf" stroke="none" />
      {solid("M66 172H134L138 192 118 186 100 196 82 186 62 192Z", "#7fb7a0")}{line("M66 173H134", gold, 5)}{solid("M78 132H122L116 160 100 170 84 160Z", jade)}{solid("M100 138 109 150 100 163 91 150Z", jadeLight)}</>,
    front: <>{blade(-24, 42, 146, true)}{limb("M70 140Q54 150 45 154", base, 13)}
      {solid("M54 128Q62 114 82 122L78 142Q62 146 52 140Z", "#e7f1f7")}{solid("M146 128Q138 114 118 122L122 142Q138 146 148 140Z", "#e7f1f7")}{line("M54 138Q64 144 78 140M146 138Q136 144 122 140", gold, 4)}
      {solid("M124 142Q146 144 168 136 172 176 146 196 122 180 124 142Z", "#2f8f63")}<path d="M146 143Q158 142 166 139 168 172 146 191Z" fill="#1f6b4a" stroke="none" />{line("M124 142Q146 144 168 136 172 176 146 196 122 180 124 142Z", gold, 3)}{leaf(146, 184, 0, .95, jadeLight)}</> };
  return { plain: "crown",
    back: <><g className="cat-aura" stroke="none">{Array.from({ length: 16 }, (_, i) => <path key={i} transform={`rotate(${i * 22.5} 100 98)`} d="M93 40 100-8 107 40Z" fill={i % 2 ? gold : "#fff3bd"} opacity={i % 2 ? .5 : .75} />)}</g>
      {solid("M66 118C32 142 12 178 16 200Q40 206 60 198 80 206 100 199 120 206 140 198 160 206 184 200C188 178 168 142 134 118Z", "#a32343")}<path d="M22 196C24 172 42 146 66 126L72 194Q46 200 22 196ZM178 196C176 172 158 146 134 126L128 194Q154 200 178 196Z" fill="#7a1734" stroke="none" />
      {line("M17 199Q40 206 60 198 80 206 100 199 120 206 140 198 160 206 183 199", "#fff6e4", 7)}</>,
    body: <>{foot(82, base)}{foot(118, base)}{solid(TORSO, base)}<path d="M126 128C134 150 135 172 130 191H116Q128 160 122 126Z" fill={shade} stroke="none" />
      {solid("M78 140H122L126 192H74Z", "#2f8f63")}{line("M100 142V190", gold, 4)}{line("M75 186H125", gold, 5)}{[156, 172].map(y => <circle key={y} cx="100" cy={y} r="3.6" fill={goldLight} strokeWidth="1.6" />)}</>,
    front: <><g transform="translate(-25 0)">{line("M40 196 46 98", ink, 11)}{line("M40 196 46 98", gold, 5.5)}{leaf(38, 96, -52, .7)}{leaf(56, 97, 52, .7)}{solid("M47 58 61 78 47 100 33 78Z", jadeLight)}<path d="M47 58 61 78 47 100Z" fill="#48c99a" stroke="none" /></g>
      {limb("M70 140Q40 158 20 150", base, 13)}{limb("M130 140Q148 154 138 168", base, 13)}
      {solid("M58 120Q100 152 142 120 156 130 146 146 100 178 54 146 44 130 58 120Z", "#fffaf0")}{[[64, 138], [80, 149], [120, 149], [136, 138]].map(([x, y]) => <path key={x} d={`M${x} ${y - 4}Q${x + 5} ${y + 2} ${x} ${y + 5} ${x - 5} ${y + 2} ${x} ${y - 4}Z`} fill={ink} stroke="none" />)}
      {solid("M100 144 111 157 100 172 89 157Z", "#ff5f7d")}{line("M100 144 111 157 100 172 89 157Z", gold, 3)}
      {spark(40, 22, .9)}{spark(174, 74, 1.1)}{spark(166, 26, .7)}{spark(180, 130, .6)}</> };
}

// How big the head is drawn, standing and curled up. The whole cat then grows by
// form, so a smaller head does not leave a smaller cat; wide forms grow less.
const HEAD = .74, NAP_HEAD = .76;
const GROW = [1.12, 1.18, 1.1, 1.1, 1.08];

// Asleep, a cat that can stand curls up with its clothes as a blanket.
const BLANKETS = [["#3fae6a", "#2f8f52"], ["#23624a", "#184838"], ["#2c4a8f", "#1f3670"], ["#a32343", "#7a1734"]];
function Curled({ form, coat, wear }: { form: number; coat: Coat; wear: GrowthWear }) {
  const [cloth, fold] = BLANKETS[form - 1], king = form === 4, size = NAP_HEAD;
  return <>
    {solid("M26 176C28 146 66 133 112 133 158 133 184 150 184 174 184 194 168 203 144 203H56C36 203 25 194 26 176Z", coat.base)}
    {solid("M100 134C146 128 186 146 185 174 184 188 176 197 162 201 148 196 134 197 120 202 126 176 118 152 100 134Z", cloth)}
    <path d="M174 148C188 164 187 188 163 200 154 197 146 196 138 197 164 190 176 172 174 148Z" fill={fold} stroke="none" />
    {king ? <>{line("M104 134C146 129 184 146 184 172", ink, 13)}{line("M104 134C146 129 184 146 184 172", "#fff6e4", 7)}{[[124, 132], [148, 136], [170, 147], [182, 163]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.7" fill={ink} stroke="none" />)}</>
      : form === 1 ? leaf(150, 172, 0, .7, jadeLight) : <><circle cx="150" cy="158" r="8" fill={gold} />{leaf(150, 164, 0, .3, jadeLight)}</>}
    {limb("M176 180C182 206 136 206 96 196", coat.base, 13)}{line("M110 199Q102 198 96 196", coat.mark, 13)}
    {wear.neck && <g transform={`translate(${68 + 47 * size} ${168 - 6 * size}) rotate(-52) scale(${size}) translate(-100 -138)`}>{NECKS[wear.neck]}</g>}
    <g className="cat-head"><g transform={`translate(68 ${201 - 47 * size}) rotate(-8) scale(${size})`}><Head coat={coat} mood="asleep" hat={wear.hat} plain={form === 3 ? "circlet" : king ? "crown" : "leaf"} /></g></g>
    <g className="cat-float">{[[132, 100, 9], [145, 85, 12], [162, 67, 16]].map(([x, y, size]) => <g key={x}>{line(`M${x} ${y}h${size}l${-size} ${size}h${size}`, ink, 7)}{line(`M${x} ${y}h${size}l${-size} ${size}h${size}`, "#d9f1ff", 3.4)}</g>)}</g></>;
}

export function CatArt({ form, wear = {}, mood = "calm" }: { form: number; wear?: GrowthWear; mood?: CatMood }) {
  const coat = COATS[wear.fur ?? ""] ?? COATS.plain;
  const pen = { stroke: ink, strokeWidth: 3, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  if (mood === "asleep" && form > 0) return <g {...pen}><Curled form={form} coat={coat} wear={wear} /></g>;
  const { back, body, front, plain } = figure(form, coat);
  const grow = GROW[form], at = `translate(100 ${(form === 0 ? 148 : 126) - 46 * HEAD}) scale(${HEAD})`;
  return <g {...pen} strokeWidth={3 / grow} transform={`translate(100 203) scale(${grow}) translate(-100 -203)`}>
    {back}{body}
    {form === 0 && <g className="cat-head"><g transform={at}><Head coat={coat} mood={mood} hat={wear.hat} plain={plain} /></g></g>}
    {front}
    {wear.neck && <g transform={form === 0 ? "translate(20 40) scale(.8)" : undefined}>{NECKS[wear.neck]}</g>}
    {form > 0 && <g className="cat-head"><g transform={at}><Head coat={coat} mood={mood} hat={wear.hat} plain={plain} /></g></g>}
  </g>;
}

export const MatchaCat = memo(function MatchaCat({ form, wear, mood, size = 120, still = false }: {
  form: number; wear?: GrowthWear; mood?: CatMood; size?: number; still?: boolean;
}) {
  return <svg className="matcha-cat" data-still={still || undefined} width={size} height={size * 1.12} viewBox="0 -16 200 224" role="img" aria-label={`Matcha，${FORMS[form].name}`}>
    <CatArt form={form} wear={wear} mood={mood} /></svg>;
});

// Rooms. The floor sits at y=170 of 240, so a cat placed at the bottom stands on it.
const ROOMS: Record<string, ReactNode> = {
  "scene-cafe": <><rect width="360" height="240" fill="#5b3a2c" /><path d="M0 0H360V24H0Z" fill="#3d251d" />
    <path d="M24 44H128V138H24Z" fill="#ffd98f" /><path d="M24 104Q60 84 128 108V138H24Z" fill="#7fae62" /><path d="M24 44H128V138H24ZM76 44V138M24 90H128" fill="none" stroke="#3d251d" strokeWidth="6" />
    <path d="M232 62H344V70H232ZM232 112H344V120H232Z" fill="#8a5a3c" /><path d="M240 40H258V62H240ZM264 46H278V62H264ZM312 38H332V62H312Z" fill="#4f8f5f" /><path d="M286 44H302V62H286ZM246 92H270V112H246Z" fill="#e8d3a4" /><path d="M280 88H296V112H280ZM304 94H334V112H304Z" fill="#c2694a" />
    <g fill="#ffe7a6"><circle cx="180" cy="52" r="13" /><circle cx="180" cy="52" r="34" opacity=".18" /><circle cx="180" cy="52" r="60" opacity=".1" /></g><path d="M180 24V40" stroke="#3d251d" strokeWidth="4" />
    <path d="M0 170H360V240H0Z" fill="#a4683f" /><path d="M0 170H360V177H0Z" fill="#7a482b" /><path d="M0 204H360M60 177V204M150 177V204M250 177V204M330 177V204M20 204V240M110 204V240M205 204V240M295 204V240" stroke="#8b5533" strokeWidth="2.5" /></>,
  "scene-bamboo": <><rect width="360" height="240" fill="#bfe6cf" /><circle cx="266" cy="58" r="34" fill="#fffbe0" /><path d="M0 128Q80 86 170 120T360 104V240H0Z" fill="#8cc9a4" />
    <g fill="#5aa874">{[34, 72, 300, 338].map(x => <path key={x} d={`M${x - 6} 0H${x + 6}V176H${x - 6}Z`} />)}</g><g fill="#2f7f55">{[12, 54, 320, 352].map(x => <path key={x} d={`M${x - 8} 0H${x + 8}V180H${x - 8}Z`} />)}</g>
    <path d="M4 46H20M4 98H20M4 146H20M46 30H62M46 82H62M46 132H62M312 38H328M312 90H328M312 140H328M344 60H360M344 114H360" stroke="#1f5f3f" strokeWidth="3" />
    <path d="M62 34Q92 26 104 46 78 50 62 34ZM62 84Q86 70 104 82 84 96 62 84ZM312 42Q286 28 266 44 292 56 312 42ZM312 94Q290 84 274 98 296 108 312 94Z" fill="#3f9a63" />
    <path d="M0 170Q180 156 360 170V240H0Z" fill="#4c9a5f" /><path d="M120 240Q150 196 172 166H196Q220 196 248 240Z" fill="#d9cfa8" /><path d="M0 150Q90 138 180 150T360 148V168Q270 160 180 168T0 166Z" fill="#fff" opacity=".35" /></>,
  "scene-stage": <><rect width="360" height="240" fill="#141038" /><path d="M84 28H276V120H84Z" fill="#2b2f86" stroke="#6cf0ff" strokeWidth="4" /><path d="M180 44 204 62 214 48 208 84H152L146 48 156 62Z" fill="#ffd45e" /><path d="M104 104H256" stroke="#ff5fd0" strokeWidth="5" strokeDasharray="26 10" />
    <path d="M10 0 130 176H60ZM350 0 230 176H300Z" fill="#7cf3ff" opacity=".2" /><path d="M96 0 178 176H120ZM264 0 182 176H240Z" fill="#ff8be0" opacity=".16" />
    <path d="M0 132H54V176H0ZM306 132H360V176H306Z" fill="#241d5c" /><path d="M8 142H46V166H8ZM314 142H352V166H314Z" fill="#6a5cff" />
    <path d="M0 170H360V240H0Z" fill="#2a1f66" /><ellipse cx="180" cy="206" rx="142" ry="24" fill="#463aa6" /><ellipse cx="180" cy="203" rx="142" ry="24" fill="none" stroke="#6cf0ff" strokeWidth="4" /></>,
  "scene-lair": <><rect width="360" height="240" fill="#2a1230" /><path d="M0 0H360V60Q180 110 0 60Z" fill="#5a1b3c" /><circle cx="180" cy="66" r="42" fill="#ff7a4d" /><circle cx="180" cy="66" r="62" fill="#ff7a4d" opacity=".2" />
    <path d="M0 170V84L22 60 44 84V120H70V76L90 50 110 76V170ZM250 170V76L270 50 290 76V120H316V84L338 60 360 84V170Z" fill="#170a20" /><path d="M16 100H28V122H16ZM84 92H96V114H84ZM264 92H276V114H264ZM332 100H344V122H332Z" fill="#ffb347" />
    <path d="M0 170H360V240H0Z" fill="#3a1c44" /><path d="M0 196Q60 184 120 198T240 196 360 198V212Q300 202 240 210T120 212 0 210Z" fill="#ff6a2b" /><path d="M0 201Q60 190 120 203T240 201 360 203" fill="none" stroke="#ffd36b" strokeWidth="3" /><path d="M146 170 154 146H206L214 170Z" fill="#5b2fb0" /></>,
  "scene-beach": <><rect width="360" height="240" fill="#8fe0f5" /><circle cx="292" cy="44" r="24" fill="#fff3b0" /><circle cx="292" cy="44" r="38" fill="#fff3b0" opacity=".3" />
    <path d="M22 50Q24 38 38 40 46 28 60 36 74 32 76 46 88 48 84 56H26Q18 54 22 50ZM196 34Q200 24 212 27 220 18 232 25 244 23 245 34 252 38 248 42H200Q192 40 196 34Z" fill="#fff" opacity=".9" />
    <path d="M0 96H360V176H0Z" fill="#2fa9cf" /><path d="M0 96H360V104H0Z" fill="#7fdcee" /><path d="M18 118H64M96 130H150M210 114H262M286 134H342M40 142H84M176 146H226" stroke="#bff3fb" strokeWidth="3" strokeLinecap="round" />
    <path d="M118 96 132 64 146 96ZM134 96V60" fill="#fff" stroke="#1b5f7c" strokeWidth="2" /><path d="M108 96H156L148 106H116Z" fill="#e8604c" />
    <path d="M0 158Q46 148 92 160T184 160 276 160 360 156V176H0Z" fill="#f4fdff" /><path d="M0 164Q46 154 92 166T184 166 276 166 360 162V240H0Z" fill="#f6dfa4" /><path d="M0 214Q90 200 180 212T360 208V240H0Z" fill="#e8c885" />
    <path d="M40 200Q48 130 30 70L42 66Q62 130 56 200Z" fill="#a9733f" /><path d="M36 92 48 88M40 112 52 109M43 134 55 132M44 156 57 155" stroke="#7a4d26" strokeWidth="3" />
    <path d="M36 68Q8 46-14 62 8 60 36 72ZM36 68Q14 26-10 24 16 38 34 70ZM36 68Q44 26 76 22 54 38 42 70ZM38 68Q72 46 98 68 68 60 38 74ZM36 68Q58 78 66 106 50 88 34 74ZM36 70Q12 78 2 104 20 88 38 76Z" fill="#2f9d5c" /><circle cx="33" cy="76" r="6" fill="#8a5527" /><circle cx="43" cy="78" r="6" fill="#74441d" />
    <path d="M300 96V196" stroke="#f7f3e4" strokeWidth="6" /><path d="M240 104Q250 62 300 60 350 62 360 104 346 94 330 104 316 94 300 104 284 94 270 104 254 94 240 104Z" fill="#ff6f61" /><path d="M270 104Q276 68 300 60 324 68 330 104 316 94 300 104 284 94 270 104Z" fill="#fff6e6" />
    <path d="M270 190H346L336 200H280Z" fill="#4ec3c0" /><path d="M118 224Q124 214 132 222 142 220 138 230H120Q112 230 118 224Z" fill="#ff9f80" /><path d="M226 218 230 226 238 227 232 232 234 240 226 236 219 240 221 232 215 227 223 226Z" fill="#ff8a5c" /></>,
  "scene-market": <><rect width="360" height="240" fill="#231345" /><path d="M0 60Q90 30 180 62T360 52V150H0Z" fill="#5a2470" opacity=".7" />
    <path d="M0 150V84H26V66H54V96H76V58H108V104H134V80H160V104H198V70H226V96H252V54H286V88H306V72H332V92H360V150Z" fill="#160b30" />
    <path d="M8 96H14V102H8ZM34 78H40V84H34ZM34 92H40V98H34ZM84 70H90V76H84ZM94 84H100V90H94ZM142 92H148V98H142ZM206 82H212V88H206ZM260 66H266V72H260ZM270 82H276V88H270ZM314 84H320V90H314Z" fill="#ffd97a" />
    <path d="M-4 14Q90 54 180 28T364 18" fill="none" stroke="#0d0620" strokeWidth="3" />
    {[[24, 26], [72, 37], [122, 37], [172, 31], [222, 24], [272, 19], [324, 19]].map(([x, y], i) => <g key={x}><circle cx={x} cy={y + 15} r="24" fill="#ff8a3c" opacity=".16" /><path d={`M${x - 5} ${y}H${x + 5}V${y + 4}H${x - 5}ZM${x - 4} ${y + 26}H${x + 4}V${y + 31}H${x - 4}Z`} fill="#ffcf5a" /><ellipse cx={x} cy={y + 15} rx="13" ry="12" fill={i % 2 ? "#ffab3d" : "#f0402f"} /><path d={`M${x - 5} ${y + 4}Q${x - 9} ${y + 15} ${x - 5} ${y + 26}M${x + 5} ${y + 4}Q${x + 9} ${y + 15} ${x + 5} ${y + 26}`} fill="none" stroke="#ffe39a" strokeWidth="1.6" /></g>)}
    {[[0, "#ef4b3f", 118], [242, "#2fae7e", 118]].map(([x, tone, width]) => <g key={x as number} transform={`translate(${x} 0)`}>
      <path d={`M6 100H${(width as number) - 6}V176H6Z`} fill="#ffcf7a" /><path d={`M6 100H${(width as number) - 6}V112H6Z`} fill="#c8803a" opacity=".5" />
      {[0, 1, 2, 3, 4, 5].map(i => <path key={i} d={`M${i * 19.600} 82H${(i + 1) * 19.600}V104Q${i * 19.600 + 9.800} 114 ${i * 19.600} 104Z`} fill={i % 2 ? "#fff6e2" : tone as string} />)}
      <path d={`M0 142H${width}V178H0Z`} fill="#7a3f26" /><path d={`M0 142H${width}V149H0Z`} fill="#a55c36" /></g>)}
    <path d="M16 142V130H40V142ZM22 130V118M28 130V114M34 130V118" fill="#e8edf5" stroke="#b8552c" strokeWidth="3" /><circle cx="22" cy="118" r="4" fill="#ff7a4a" /><circle cx="28" cy="114" r="4" fill="#ffcf5a" /><circle cx="34" cy="118" r="4" fill="#ff7a4a" />
    <path d="M60 142 64 124H78L82 142ZM88 142 91 128H102L105 142Z" fill="#fff6e2" /><path d="M71 124 75 112M96 128 99 118" stroke="#ff5a7a" strokeWidth="3" />
    <path d="M256 142Q256 128 272 128T288 142ZM298 142V126H318V142ZM326 142V122H342V142Z" fill="#ffdf9a" /><path d="M262 132Q272 122 282 132M302 126Q308 116 314 126M330 122H338V116H330Z" fill="#d9632e" />
    <path d="M0 172H360V240H0Z" fill="#3a2650" /><path d="M0 172H360V178H0Z" fill="#5b3d74" /><ellipse cx="180" cy="210" rx="150" ry="22" fill="#ffae57" opacity=".18" /><path d="M0 206H360M50 178V206M130 178V206M228 178V206M308 178V206M90 206V240M180 206V240M270 206V240" stroke="#2c1b40" strokeWidth="2.5" /></>,
  "scene-stars": <><rect width="360" height="240" fill="#141b4d" /><path d="M0 60Q120 10 210 70T360 40V110Q260 140 170 100T0 124Z" fill="#6b4ec2" opacity=".55" /><path d="M0 84Q120 40 210 92T360 70V92Q260 116 170 84T0 106Z" fill="#ff9ddc" opacity=".35" />
    <path d="M292 26A28 28 0 1 0 316 66 23 23 0 0 1 292 26Z" fill="#fff0b0" /><g fill="#fff">{Array.from({ length: 34 }, (_, i) => <circle key={i} cx={(i * 97) % 356} cy={(i * i * 7 + 13 * i) % 150} r={i % 4 ? 1.3 : 2.3} />)}</g>
    <path d="M0 150H40V128H70V150H110V138H132V170H0ZM228 170V140H254V152H290V122H322V150H360V170Z" fill="#0d1236" /><path d="M10 156H18V162H10ZM50 138H58V146H50ZM118 146H124V154H118ZM298 132H306V140H298ZM336 156H344V162H336Z" fill="#ffd97a" />
    <path d="M0 170H360V240H0Z" fill="#33407f" /><path d="M0 170H360V178H0Z" fill="#5464ad" /><path d="M0 206H360M40 178V206M130 178V206M220 178V206M310 178V206M84 206V240M176 206V240M266 206V240" stroke="#28336b" strokeWidth="3" /></>,
};
// A piece of gear on its own, for lists and rewards.
export function GearArt({ id, slot, size }: { id: string; slot: Slot; size: number }) {
  if (slot === "outfit") return <OutfitArt id={id} size={size}/>;
  if (slot === "scene") return <span className="gear-room" style={{ width: size * 1.3, height: size }}><CatRoom scene={id}/></span>;
  const pen = { stroke: ink, strokeWidth: 3, strokeLinejoin: "round", strokeLinecap: "round" } as const, coat = COATS[id];
  return <svg className="gear-art" width={size} height={size} viewBox={slot === "hat" ? "-78 -96 156 156" : slot === "neck" ? "54 108 92 92" : "0 0 100 100"} aria-hidden="true"><g {...pen}>
    {slot === "hat" ? HATS[id] : slot === "neck" ? NECKS[id] : coat && <>
      <circle cx="50" cy="50" r="38" fill={coat.base}/>
      <g stroke="none"><path d="M13 58A38 38 0 0 0 87 58Q50 84 13 58Z" fill={coat.shade}/><path d="M42 13Q43 40 50 46 57 40 58 13ZM24 23Q28 38 36 42 37 30 35 16ZM76 23Q72 38 64 42 63 30 65 16Z" fill={coat.mark}/>
        {coat.patch && <path d="M13 44Q30 40 34 62 26 76 20 73 12 60 13 44Z" fill={coat.patch}/>}{coat.stars && <>{spark(30, 56, .7, "#fff")}{spark(68, 62, .9, "#fff")}</>}</g>
      <circle cx="50" cy="50" r="38" fill="none"/></>}
  </g></svg>;
}
export function CatRoom({ scene, children, className = "", big = false }: { scene?: string; children?: ReactNode; className?: string; big?: boolean }) {
  const drawn = ROOMS[scene ?? ""], picture = PAINTED_ROOMS[scene ?? ""] ?? PAINTED_ROOMS.plain;
  return <span className={`cat-room ${className}`}>{drawn ? <svg viewBox="0 0 360 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">{drawn}</svg>
    : <img src={big ? picture.full : picture.small} alt="" draggable={false}/>}{children}</span>;
}
