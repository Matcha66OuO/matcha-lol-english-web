import { memo, type ReactNode } from "react";
import type { GrowthWear } from "../types";
import { FORMS } from "../engine/cat";
import "./cat.css";

// Matcha, drawn flat so the same shapes work at 40px, full screen and inside
// the exported card. Nothing here uses an id, so copies never clash.
// Soft on purpose: thin tinted outlines, tufted edges and pale colours. Gear is
// outlined in warm brown and stays below the face, which should be seen first.
const ink = "#6b5148", gold = "#ffd97c", goldLight = "#fff3c9", goldDeep = "#e0a84a", jade = "#93d191", jadeLight = "#c3ecb9", jadeDeep = "#5b9b68";

type Coat = { base: string; shade: string; chest: string; line: string; mark: string; ear: string; iris: string; glow: string; blush: string; dark?: boolean; stars?: boolean };
const COATS: Record<string, Coat> = {
  plain: { base: "#fffaf1", shade: "#f3e4cf", chest: "#fff", line: "#c9ab8c", mark: "#b4dcae", ear: "#ffd3cf", iris: "#6fbf74", glow: "#b9ec9d", blush: "#ffbdb2" },
  "fur-hojicha": { base: "#eec296", shade: "#d9a473", chest: "#fbe6cc", line: "#a8703f", mark: "#b9794a", ear: "#ffdcc0", iris: "#b06a30", glow: "#f5bd78", blush: "#f79a78" },
  "fur-sesame": { base: "#6d738c", shade: "#575c75", chest: "#8a90a9", line: "#9ba1bb", mark: "#444961", ear: "#f5a9b5", iris: "#f2b431", glow: "#ffe08a", blush: "#ff9fb0", dark: true },
  "fur-berry": { base: "#fff0f3", shade: "#fbd2dc", chest: "#fff", line: "#dd93a8", mark: "#ffa9c0", ear: "#ffc3d1", iris: "#e86a92", glow: "#ffc0d4", blush: "#ff9db4" },
  "fur-night": { base: "#6561c0", shade: "#4b48a0", chest: "#837fd9", line: "#a29eee", mark: "#a799ff", ear: "#d7beff", iris: "#ffd65c", glow: "#fff0a8", blush: "#cf92ff", dark: true, stars: true },
  "fur-ember": { base: "#574d60", shade: "#40384a", chest: "#71667c", line: "#94879e", mark: "#ff8a5c", ear: "#ffb08a", iris: "#ff7a3d", glow: "#ffd08a", blush: "#ff8a70", dark: true },
  "fur-aurora": { base: "#e2fff6", shade: "#aeeae0", chest: "#fff", line: "#7cc4bc", mark: "#b49cf8", ear: "#ffd0f2", iris: "#8a5cf0", glow: "#d9c2ff", blush: "#ffb2e6", stars: true },
};

const solid = (d: string, fill: string, stroke?: string) => <path d={d} fill={fill} stroke={stroke} />;
const flat = (d: string, fill: string) => <path d={d} fill={fill} stroke="none" />;
const line = (d: string, stroke = ink, width = 2) => <path d={d} fill="none" stroke={stroke} strokeWidth={width} />;
// A thick line with an outline: collars, scarves, headbands.
const limb = (d: string, fill: string, width: number, edge = ink) => <>{line(d, edge, width + 4)}{line(d, fill, width)}</>;
const mirror = (part: ReactNode) => <>{part}<g transform="scale(-1 1)">{part}</g></>;
// The same around the middle of the body instead of the middle of the head.
const bothSides = (part: ReactNode) => <>{part}<g transform="translate(200 0) scale(-1 1)">{part}</g></>;
const spark = (x: number, y: number, size: number, fill = goldLight) =>
  <path stroke="none" fill={fill} transform={`translate(${x} ${y}) scale(${size})`} d="M0-9Q1.5-1.5 9 0 1.5 1.5 0 9-1.5 1.5-9 0-1.5-1.5 0-9Z" />;

// An ellipse with fur: `depth` says how far each tuft sticks out at an angle
// (0 is right, 90 is down). Tufts fall downwards on both sides.
function tufted(cx: number, cy: number, rx: number, ry: number, count: number, depth: (angle: number) => number) {
  const at = (angle: number, r: number) => {
    const turn = angle * Math.PI / 180;
    return `${(cx + Math.cos(turn) * rx * r).toFixed(1)} ${(cy + Math.sin(turn) * ry * r).toFixed(1)}`;
  };
  const step = 360 / count;
  let d = `M${at(-90, 1)}`;
  for (let i = 0; i < count; i++) {
    const a = i * step - 90, right = i < count / 2, out = depth((a + step / 2 + 360) % 360);
    const [first, tip, last] = right ? [.35, .72, .88] : [.12, .28, .65];
    d += `Q${at(a + step * first, 1 + out * (right ? .75 : .12))} ${at(a + step * tip, 1 + out)}Q${at(a + step * last, 1 + out * (right ? .12 : .75))} ${at(a + step, 1)}`;
  }
  return d + "Z";
}
const under = (angle: number) => angle > 20 && angle < 160;
const FACE = tufted(0, 0, 66, 52, 20, a => Math.min(Math.abs(a - 22), Math.abs(a - 158)) < 34 ? .1 : a > 40 && a < 140 ? .03 : .018);
const TORSO = tufted(100, 168, 44, 37, 22, a => under(a) ? .015 : .05);
const CURLED = tufted(104, 162, 76, 41, 30, a => under(a) ? .012 : .035);
const RUFF = tufted(100, 151, 56, 23, 26, () => .09);

const blossom = (x: number, y: number, size: number, turn = 0) => <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`} stroke="#6aa86e">
  {solid("M0 0C-12-14-30-14-36-4-28 8-12 8 0 0Z", "#8fce8d")}{solid("M0 0C2-18 16-28 28-24 28-10 14 0 0 0Z", "#a9dc9f")}{line("M-6-1Q-16-6-26-4M5-4Q12-14 20-17", "#6aa86e", 1.6)}
  {[0, 72, 144, 216, 288].map(a => <ellipse key={a} transform={`rotate(${a})`} cy="-6.5" rx="5" ry="6" fill="#fffdf8" stroke="#e8d6c2" strokeWidth="1.2" />)}<circle r="4" fill="#ffd76f" stroke="none" /></g>;
const leaf = (x: number, y: number, size: number) => <g transform={`translate(${x} ${y}) scale(${size})`} stroke={jadeDeep}>
  {solid("M0 0C-13-8-14-24 0-36 14-24 13-8 0 0Z", jadeLight)}{line("M0-3V-27M0-12-6-18M0-17 6-23", jadeDeep, 2)}</g>;

const HATS: Record<string, ReactNode> = {
  leaf: blossom(-34, -42, .82, -12),
  circlet: <g>{line("M-48-26Q0-60 48-26", goldDeep, 8)}{line("M-48-26Q0-60 48-26", gold, 4.5)}
    {solid("M-14-42-9-56 0-48 9-56 14-42 0-33Z", gold)}{solid("M0-51 6-42 0-34-6-42Z", "#8fdcb0")}</g>,
  crown: <g transform="translate(0 -47)" stroke="#c79a45">
    {solid("M-28 3C-30-8-34-18-37-26-30-20-22-16-17-15-10-22-4-30 0-38 4-30 10-22 17-15 22-16 30-20 37-26 34-18 30-8 28 3Q0 12-28 3Z", gold)}{flat("M-27 2Q0 11 27 2L28.500-4Q0 5-28.500-4Z", "#f0b94f")}
    <ellipse cy="-14" rx="5" ry="6.5" fill="#ff9fb0" strokeWidth="1.4" />{[[-37, -27, 3.6], [37, -27, 3.6], [0, -40, 4.2]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill={goldLight} strokeWidth="1.4" />)}</g>,
  "hat-headset": <g>{limb("M-63 2C-66-72 66-72 63 2", "#8d95c9", 7, "#5b628f")}{line("M-42-45Q0-65 42-45", "#c9f3fb", 2.6)}
    {mirror(<><rect x="54" y="-13" width="21" height="33" rx="10" fill="#8d95c9" stroke="#5b628f" /><rect x="62" y="-5" width="7" height="17" rx="3.5" fill="#c9f3fb" stroke="none" /></>)}
    {line("M-63 20Q-58 40-34 40", "#5b628f", 5)}{line("M-63 20Q-58 40-34 40", "#8d95c9", 2.4)}<circle cx="-32" cy="39" r="5" fill="#ff9fb0" stroke="#5b628f" /></g>,
  "hat-scholar": <g transform="translate(0 -46) rotate(-6)" stroke="#454c7a">{solid("M-28-6V12Q0 23 28 12V-6Z", "#5d659b")}{solid("M0-33 55-14 0 5-55-14Z", "#7a83bb")}
    {line("M0-14 41-8V12", goldDeep, 4)}{line("M0-14 41-8V12", gold, 2)}{solid("M37 10H46L48 25H35Z", gold, goldDeep)}<circle cy="-14" r="3.6" fill={gold} stroke={goldDeep} /></g>,
  "hat-shades": <g stroke="#3d3a55">{line("M-62 0H62", "#3d3a55", 4)}{mirror(solid("M50-6H8L10 20Q28 37 47 20Z", "#55517a"))}
    {line("M-41 3-29 16M-32 3-25 11M17 3 29 16M26 3 33 11", "#c9e6ff", 2.6)}</g>,
  "hat-horns": <g stroke="#a8434f">{mirror(<>{solid("M10-46C16-58 24-64 33-64 47-66 53-78 50-92 68-82 70-52 48-43 37-37 22-37 10-46Z", "#f07f88")}{line("M41-47Q56-56 57-73", "#ffc4be", 3)}</>)}
    {solid("M-11-42 0-55 11-42 0-31Z", gold, goldDeep)}</g>,
  "hat-halo": <g className="cat-float">{[[8, goldDeep], [5, "#ffe9a0"]].map(([width, color]) => <ellipse key={color} cy="-78" rx="32" ry="8.5" fill="none" stroke={color as string} strokeWidth={width} />)}
    {line("M-27-81Q-12-86.500 6-85.500", "#fffbe0", 2)}</g>,
};

const NECKS: Record<string, ReactNode> = {
  "neck-bell": <>{limb("M66 130Q100 158 134 130", "#f28d8d", 6, "#b85c62")}<circle cx="100" cy="153" r="10" fill={gold} stroke={goldDeep} />{line("M91 152H109M100 156V161", goldDeep, 2)}
    <circle cx="96.500" cy="148" r="2.200" fill={goldLight} stroke="none" /></>,
  "neck-scarf": <g stroke="#b85c62">{solid("M114 142 137 148 134 184 116 180Z", "#ee8a8c")}{line("M117 172 134 176", "#fff0d8", 3.5)}{limb("M64 132Q100 160 136 132", "#f7a09d", 13, "#b85c62")}{line("M79 144 85 136M97 151 100 141M116 147 113 138", "#ffd9d2", 3)}</g>,
  "neck-tie": <g stroke="#7d8fc0">{solid("M72 132 100 150 128 132 134 145 105 157H95L66 145Z", "#fbfdff")}{solid("M93 148H107L104 158H96Z", "#7f9fe6", "#5672b5")}{solid("M96 158H104L111 183 100 193 89 183Z", "#97b4f2", "#5672b5")}{line("M93 173 105 165M92 183 108 173", "#dfe9ff", 2.6)}</g>,
  "neck-spikes": <g stroke="#5a4f78">{limb("M64 132Q100 160 136 132", "#8478a8", 10, "#5a4f78")}{[[73, 142, 24], [86, 149, 12], [114, 149, -12], [127, 142, -24]].map(([x, y, r]) =>
    <g key={x} transform={`translate(${x} ${y}) rotate(${r})`}>{solid("M-5 2 0 15 5 2Z", "#eef2fb")}</g>)}{solid("M100 145 108 155 100 167 92 155Z", "#ff8f9f", "#b85c62")}</g>,
  "neck-medal": <>{limb("M70 132 100 166", "#97b4f2", 6, "#5672b5")}{limb("M130 132 100 166", "#f7a09d", 6, "#b85c62")}
    <circle cx="100" cy="172" r="15" fill={gold} stroke={goldDeep} /><circle cx="100" cy="172" r="10" fill={goldLight} stroke={goldDeep} strokeWidth="1.4" />{spark(100, 172, .85, goldDeep)}</>,
};

export type CatMood = "calm" | "happy" | "asleep" | "sad";
type Plain = "leaf" | "circlet" | "crown";
function Head({ coat, mood, hat, plain }: { coat: Coat; mood: CatMood; hat?: string; plain: Plain }) {
  const face = coat.dark ? "#fff3dc" : ink;
  const covers = hat === "hat-scholar" || hat === "hat-halo" || (plain === "leaf" && (hat === "hat-headset" || hat === "hat-horns"));
  const open = mood === "calm" || mood === "sad";
  return <g>
    {hat === "hat-halo" && HATS[hat]}
    {mirror(<g transform={mood === "sad" ? "rotate(30 44 -26)" : undefined}>{solid("M20-40C28-57 40-70 50-71 60-64 66-42 62-14Z", coat.mark)}
      {flat("M33-42C37-51 44-58 49-59 54-52 57-39 55-26Z", coat.ear)}{flat("M30-34C36-46 40-50 45-52 43-44 46-42 50-46 48-36 52-32 56-30Z", coat.base)}</g>)}
    {solid(FACE, coat.base)}
    {flat("M-60 16C-50 40-28 47 0 47S50 40 60 16C64 40 40 51 0 51S-64 40-60 16Z", coat.shade)}
    {flat("M0-51C-7-46-7-34 0-22 7-34 7-46 0-51ZM-19-48C-25-40-23-32-15-25-12-33-13-42-19-48ZM19-48C25-40 23-32 15-25 12-33 13-42 19-48Z", coat.mark)}
    {flat("M-22-50Q-10-58-4-50 0-62 6-51 14-57 22-49 10-46 0-47-12-46-22-50Z", coat.base)}
    {coat.stars && <>{spark(-44, -20, .6, "#fff")}{spark(45, -18, .45, "#fff")}{spark(-30, 38, .4, "#fff")}{spark(32, 38, .5, "#fff")}</>}
    {mirror(<ellipse cx="46" cy="26" rx="12" ry="7.5" fill={coat.blush} opacity=".6" stroke="none" />)}
    {open ? <><g className="cat-blink" stroke="none">{[-29, 29].map(x => <g key={x} transform={`translate(${x} 12)`}>
      <ellipse rx="15" ry="16.5" fill={coat.dark ? "#fff3dc" : "#4c3a36"} /><ellipse cy="1.5" rx="13.4" ry="14" fill={coat.iris} />
      <path d="M-12.500 5A13 13.800 0 0 0 12.500 5Q0 12-12.500 5Z" fill={coat.glow} /><ellipse cy="-.5" rx="11.2" ry="13.2" fill="#33272a" />
      <ellipse cx="-5" cy="-7" rx="5.2" ry="5.8" fill="#fff" /><circle cx="5.500" cy="6" r={mood === "sad" ? 4 : 2.6} fill="#fff" /></g>)}</g>
      {mirror(line("M14.500 6C18-7 38-9 43.500 4", face, 2.4))}
      {mood === "sad" && <>{mirror(line("M17-14Q25-19 34-11", face, 2.6))}{solid("M47 26Q55 37 47 41 39 37 47 26Z", "#bfe8fa", "#8cc4de")}</>}</>
      : mirror(mood === "happy" ? line("M16 15Q29-3 42 15", face, 4) : line("M16 11Q29 22 42 11", face, 3.6))}
    {flat("M-4 20.500Q0 18.500 4 20.500 3 25 0 25.500-3 25-4 20.500Z", "#f58f98")}
    {mood === "happy" ? solid("M-9 27Q0 30 9 27 9 40 0 40-9 40-9 27Z", "#f28592", ink) : line(mood === "sad" ? "M-6 31Q-3 27 0 30 3 27 6 31" : "M-8 27Q-4 32 0 27 4 32 8 27", face, 2.4)}
    {mirror(line("M54 18 78 13M54 25 77 27", coat.dark ? "#c9cbe6" : coat.line, 1.6))}
    {!covers && HATS[plain]}
    {hat && hat !== "hat-halo" && HATS[hat]}
  </g>;
}

const paw = (x: number, y: number, fill: string, turn = 0) => <g transform={`translate(${x} ${y}) rotate(${turn})`}><ellipse rx="14" ry="9.5" fill={fill} />{line("M-5 2V7M5 2V7", "currentColor", 1.6)}</g>;
const wave = (fill: string) => <g transform="translate(38 146) rotate(-24)">{solid("M-12-2C-13-13-7-18 0-18S13-13 12-2C12 10 16 20 20 27L0 31C-7 21-12 10-12-2Z", fill)}
  <g fill="#ffb9b3" stroke="none"><ellipse cy="-3" rx="5" ry="4" /><circle cx="-6.500" cy="-9" r="2" /><circle cy="-12" r="2.200" /><circle cx="6.500" cy="-9" r="2" /></g></g>;
const cup = (x: number, y: number) => <g transform={`translate(${x} ${y}) scale(1.2)`} stroke="#b39a7c">
  {solid("M-19-9H19Q18 14 6 16H-6Q-18 14-19-9Z", "#fffdf6")}<ellipse cy="-9" rx="19" ry="6" fill="#aede86" />
  <g className="cat-steam">{line("M-5-19Q-10-24-4-29M7-19Q2-24 8-29", "#fff", 2.4)}</g></g>;
// A bamboo tea whisk: the apprentice's tool, and later the shape of a sword.
const whisk = <g transform="translate(44 178) rotate(-22)" stroke="#a5794a">
  {solid("M-6 2H6V24H-6Z", "#dcb57c")}{solid("M-6 2Q-17-14-13-32H13Q17-14 6 2Z", "#f8e6bd")}{line("M-6-2-8-30M0-2V-31M6-2 8-30", "#c89c62", 1.6)}{line("M-7 2H7", "#7dbb93", 4.5)}</g>;
const blade = <g transform="translate(164 180) rotate(26) scale(.84)" stroke="#6aa86e">
  {solid("M-4 2H4V24H-4Z", "#b98a5c", "#8f683f")}{solid("M0-84C20-60 19-28 7-2H-7C-19-28-20-60 0-84Z", jadeLight)}{flat("M0-77C14-56 14-28 5-4H0Z", jade)}
  {line("M0-70V-8M0-46 8-54M0-30-8-39", "#6aa86e", 1.8)}{solid("M-16-4Q0 2 16-4L12 6Q0 9-12 6Z", gold, "#c79a45")}</g>;
const cape = (fill: string, fold: string, edge: string) => <g stroke={edge}>{solid("M66 130C34 148 22 182 28 203Q48 196 64 202 84 196 100 201 116 196 136 202 152 196 172 203C178 182 166 148 134 130Z", fill)}
  {flat("M34 201C34 178 48 154 66 140L72 199Q50 194 34 201Z", fold)}</g>;
const spots = (at: number[][]) => at.map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="2" ry="3.2" fill="#8a6f66" stroke="none" />);

// Each form is a cat in different clothes. Asleep, the clothes are a blanket.
const CLOTH = [["#8fc7a3", "#6fae88", "#5b9474"], ["#a5d6ae", "#83bd90", "#5b9b68"], ["#7dbb93", "#5fa07b", "#5b9474"], ["#8fa9e0", "#6d88c4", "#5a72a8"], ["#df8092", "#c4637a", "#b25a6e"]] as const;
const PLAIN: Plain[] = ["leaf", "leaf", "leaf", "circlet", "crown"];

type Look = { form: number; coat: Coat; mood: CatMood; hat?: string; neck?: string };
const head = (look: Look, at: string) => <g className="cat-head"><g transform={at}><Head coat={look.coat} mood={look.mood} hat={look.hat} plain={PLAIN[look.form]} /></g></g>;

function InBowl(look: Look) {
  const { coat, mood, neck } = look, [bowl, dark, edge] = CLOTH[0];
  return <>
    <g className="cat-tail">{limb("M146 172C178 172 182 146 172 130", coat.base, 14, coat.line)}{line("M174 141Q175 135 172 130", coat.mark, 14)}</g>
    {solid("M56 132H144V170H56Z", coat.base)}
    {neck ? <>{head(look, `translate(100 ${mood === "asleep" ? 92 : 84})`)}</> : head(look, `translate(100 ${mood === "asleep" ? 100 : 92}) rotate(${mood === "happy" ? -6 : 0})`)}
    <g stroke={edge}>{solid("M32 154H168C166 187 148 201 126 203H74C52 201 34 187 32 154Z", bowl)}{flat("M36 166C40 187 56 198 76 200H124C144 198 160 187 164 166 148 180 52 180 36 166Z", dark)}
      {solid("M29 148H171Q175 148 174 153 173 159 168 159H32Q27 159 26 153 25 148 29 148Z", "#b9e2c4")}{line("M56 183Q64 175 72 183T88 183M112 184Q120 176 128 184T144 184", jadeLight, 2.6)}</g>
    {[74, 126].map(x => <g key={x} color={coat.line}>{solid(`M${x - 14} 159V151Q${x - 14} 140 ${x} 140T${x + 14} 151V159Q${x} 168 ${x - 14} 159Z`, coat.base)}{line(`M${x - 5} 162V156M${x + 5} 162V156`, coat.line, 1.6)}</g>)}
    {neck && <g transform="translate(20 41) scale(.8)">{NECKS[neck]}</g>}</>;
}

function Curled(look: Look) {
  const { form, coat, neck } = look, [cloth, fold, edge] = CLOTH[form];
  return <>{solid(CURLED, coat.base)}
    <g stroke={edge}>{solid("M106 121C150 112 188 136 186 176 185 192 178 200 168 204 152 197 138 198 122 203 128 176 122 146 106 121Z", cloth)}{flat("M172 143C184 160 186 184 168 201 158 197 150 196 142 197 164 190 174 170 172 143Z", fold)}</g>
    {form === 4 && <>{line("M112 122C150 114 187 138 185 176", edge, 12)}{line("M112 122C150 114 187 138 185 176", "#fffdf8", 8.5)}{spots([[136, 121], [160, 132], [178, 152]])}</>}
    {form === 2 && blossom(162, 152, .55)}{form === 3 && leaf(158, 170, .7)}{form === 1 && line("M146 124Q160 156 152 190M168 136Q180 160 170 186", "#c9ecc9", 3)}
    {solid("M176 172C186 196 150 212 104 206 74 204 62 192 72 186 84 180 92 190 112 188 140 186 156 182 164 166Z", coat.base)}
    {flat("M72 186C62 192 74 204 100 206 96 200 102 198 98 194 104 192 98 189 92 188 86 183 80 183 72 186Z", coat.mark)}
    {neck && <g transform="translate(131 158) rotate(-62) scale(.86) translate(-100 -140)">{NECKS[neck]}</g>}
    {head(look, "translate(75 152) rotate(-9)")}
    <g className="cat-float">{[[150, 88, 9], [163, 74, 12], [180, 57, 16]].map(([x, y, size]) => <path key={x} d={`M${x} ${y}h${size}l${-size} ${size}h${size}`} fill="none" stroke="#c9e3ea" strokeWidth="3" />)}</g></>;
}

function Sitting(look: Look) {
  const { form, coat, mood, neck } = look, { base, shade } = coat;
  const [cloth, fold, edge] = CLOTH[form], sad = mood === "sad";
  const feet = <g color={coat.line}>{paw(sad ? 88 : 83, 196, base)}{paw(sad ? 112 : 117, 196, base)}</g>;
  return <>
    {form === 4 && <g stroke="none" fill={gold}><circle cx="100" cy="102" r="104" opacity=".13" /><circle cx="100" cy="102" r="86" opacity=".16" /></g>}
    <g className="cat-tail">{solid("M128 192C158 204 192 192 194 160 196 134 178 116 168 120 158 126 166 140 160 154 154 166 140 168 128 170Z", base)}
      {flat("M168 121C178 117 195 134 193 160 188 154 186 160 180 152 176 158 172 148 163 148 166 138 159 126 168 121Z", coat.mark)}{flat("M134 191C160 200 184 190 191 170 188 196 158 202 134 191Z", shade)}</g>
    {form > 1 && cape(cloth, fold, edge)}
    {solid(TORSO, base)}{flat("M138 158C150 186 134 204 104 204Q132 194 130 158Z", shade)}
    {solid("M66 136C68 154 76 164 82 172 84 166 88 168 91 178 94 172 97 174 100 184 103 174 106 172 109 178 112 168 116 166 118 172 124 164 132 154 134 136Z", coat.chest, shade)}
    {form === 1 && <g stroke={edge}>{whisk}{line("M68 134 82 156M132 134 118 156", edge, 5)}{line("M68 134 82 156M132 134 118 156", cloth, 2.6)}{solid("M79 154H121L133 188Q100 203 67 188Z", cloth)}{line("M70 184Q100 197 130 184", "#e6f7e2", 2.4)}</g>}
    {form === 3 && <g stroke="#8fa3bd">{solid("M68 142Q100 168 132 142L136 172Q120 186 100 192 80 186 64 172Z", "#eef4fa")}{flat("M130 146 135 171Q120 185 101 191 122 176 124 151Z", "#cfdcea")}
      {line("M100 160V190", "#b9c9db", 2)}{bothSides(solid("M46 142Q52 126 74 134L72 154Q58 160 44 154Z", "#f7fafd"))}{bothSides(line("M46 152Q58 157 71 151", gold, 3))}</g>}
    {feet}
    {form === 1 && <>{cup(100, 172)}<g color={coat.line}>{paw(75, 174, base, 50)}{paw(125, 174, base, -50)}</g></>}
    {form === 2 && <><g stroke={edge}>{solid("M62 128Q100 158 138 128L144 146Q100 178 56 146Z", "#92cda5")}</g>{!neck && blossom(100, 160, .62)}{blade}<g color={coat.line}>{paw(157, 180, base)}</g></>}
    {form === 3 && <g stroke="#4f8a66">{solid("M116 152Q140 154 162 145 167 184 140 203 114 188 116 152Z", "#8fcda6")}{flat("M140 151Q152 150 160 147 164 183 140 200Z", "#76b98f")}{line("M116 152Q140 154 162 145 167 184 140 203 114 188 116 152Z", gold, 2.6)}{leaf(140, 191, .9)}</g>}
    {form === 4 && <>{solid(RUFF, "#fffdf8", "#e6d1b6")}{spots([[60, 153], [78, 161], [122, 161], [140, 153]])}{!neck && solid("M100 153 109 163 100 175 91 163Z", "#8fdcb0", goldDeep)}</>}
    {neck && <g>{NECKS[neck]}</g>}
    {head(look, `translate(100 ${sad ? 94 : 88}) rotate(${mood === "happy" ? -6 : 0})`)}
    {mood === "happy" && form !== 1 && wave(base)}
    {form === 4 && <>{spark(22, 50, 1, "#ffe08f")}{spark(182, 40, .8, "#ffe08f")}{spark(186, 96, .6, "#ffe08f")}</>}</>;
}

export function CatArt({ form, wear = {}, mood = "calm" }: { form: number; wear?: GrowthWear; mood?: CatMood }) {
  const coat = COATS[wear.fur ?? ""] ?? COATS.plain;
  const look = { form, coat, mood, hat: wear.hat, neck: wear.neck };
  return <g stroke={coat.line} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
    {form === 0 ? InBowl(look) : mood === "asleep" ? Curled(look) : Sitting(look)}</g>;
}

export const MatchaCat = memo(function MatchaCat({ form, wear, mood, size = 120, still = false }: {
  form: number; wear?: GrowthWear; mood?: CatMood; size?: number; still?: boolean;
}) {
  return <svg className="matcha-cat" data-still={still || undefined} width={size} height={size * 1.12} viewBox="0 -16 200 224" role="img" aria-label={`Matcha，${FORMS[form].name}`}>
    <CatArt form={form} wear={wear} mood={mood} /></svg>;
});

// Rooms. The floor sits at y=170 of 240, so a cat placed at the bottom stands on it.
const ROOMS: Record<string, ReactNode> = {
  plain: <><rect width="360" height="240" fill="#5b3a2c" /><path d="M0 0H360V24H0Z" fill="#3d251d" />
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
  "scene-stars": <><rect width="360" height="240" fill="#141b4d" /><path d="M0 60Q120 10 210 70T360 40V110Q260 140 170 100T0 124Z" fill="#6b4ec2" opacity=".55" /><path d="M0 84Q120 40 210 92T360 70V92Q260 116 170 84T0 106Z" fill="#ff9ddc" opacity=".35" />
    <path d="M292 26A28 28 0 1 0 316 66 23 23 0 0 1 292 26Z" fill="#fff0b0" /><g fill="#fff">{Array.from({ length: 34 }, (_, i) => <circle key={i} cx={(i * 97) % 356} cy={(i * i * 7 + 13 * i) % 150} r={i % 4 ? 1.3 : 2.3} />)}</g>
    <path d="M0 150H40V128H70V150H110V138H132V170H0ZM228 170V140H254V152H290V122H322V150H360V170Z" fill="#0d1236" /><path d="M10 156H18V162H10ZM50 138H58V146H50ZM118 146H124V154H118ZM298 132H306V140H298ZM336 156H344V162H336Z" fill="#ffd97a" />
    <path d="M0 170H360V240H0Z" fill="#33407f" /><path d="M0 170H360V178H0Z" fill="#5464ad" /><path d="M0 206H360M40 178V206M130 178V206M220 178V206M310 178V206M84 206V240M176 206V240M266 206V240" stroke="#28336b" strokeWidth="3" /></>,
};
export function CatRoom({ scene, children, className = "" }: { scene?: string; children?: ReactNode; className?: string }) {
  return <span className={`cat-room ${className}`}><svg viewBox="0 0 360 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">{ROOMS[scene ?? ""] ?? ROOMS.plain}</svg>{children}</span>;
}
