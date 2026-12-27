import { memo, useId, type ReactNode } from "react";
import { COLLECTIBLES } from "../engine/duel";
import { BossArt } from "./BossArt";
import "./badge.css";

// Badges say what a player has done, so they are round medals. The winged
// crest belongs to the rank and never appears here.
const ink = "#141a30", white = "#fffaf0", gold = "#ffc83d";
const shape = (d: string, fill: string) => <path d={d} fill={fill}/>;
const line = (d: string, stroke = ink, width = 4) => <path d={d} fill="none" stroke={stroke} strokeWidth={width}/>;
const star = (x: number, y: number, s: number, fill: string) =>
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M0-10 3-3.4 10-3 4.6 1.8 6.4 9 0 5-6.4 9-4.6 1.8-10-3-3-3.4Z" fill={fill}/>;

// [field colour, glyph] in a 100 by 100 box centred on 50,46.
const ART: Record<string, [string, ReactNode]> = {
  "badge-first": ["#1f6f5c", <>
    {line("M34 34H24Q22 50 38 52M66 34H76Q78 50 62 52", ink, 10)}{line("M34 34H24Q22 50 38 52M66 34H76Q78 50 62 52", gold, 4.5)}
    {shape("M32 24H68V40Q68 58 55 61V67H64V74H36V67H45V61Q32 58 32 40Z", gold)}{shape("M46 34 52 30H55V52H48V38L45 39Z", ink)}</>],
  "badge-streak": ["#7a2417", <>
    {shape("M52 16C56 30 74 36 74 55 74 69 63 77 50 77S26 69 26 55C26 45 32 40 34 31 40 35 42 39 43 43 49 37 53 28 52 16Z", "#ff7a2b")}
    {shape("M51 42C54 50 62 53 62 62 62 69 57 73 50 73S38 69 38 61C38 55 42 53 44 48 47 50 48 52 49 54 51 50 52 46 51 42Z", "#ffe07a")}</>],
  "badge-gold": ["#5d3d10", <>
    {shape("M50 16 76 25V45Q76 66 50 78 24 66 24 45V25Z", gold)}{shape("M50 25 67 31V45Q67 59 50 68 33 59 33 45V31Z", "#a5641a")}{star(50, 46, 1.5, white)}</>],
  "badge-perfect": ["#4a1f7d", <>
    {shape("M22 32 36 45 50 21 64 45 78 32 72 66H28Z", gold)}{shape("M28 66H72V75H28Z", "#e59a1e")}
    <circle cx="22" cy="30" r="5" fill={white}/><circle cx="50" cy="19" r="5" fill={white}/><circle cx="78" cy="30" r="5" fill={white}/>{shape("M50 45 57 54 50 63 43 54Z", "#ff5f93")}</>],
  "badge-reader": ["#17465f", <>
    {shape("M20 30Q36 24 50 33V74Q36 65 20 71Z", white)}{shape("M80 30Q64 24 50 33V74Q64 65 80 71Z", "#cfeaf5")}
    {line("M27 39Q36 37 43 41M27 49Q36 47 43 51M27 59Q36 57 43 61", "#4f94ad", 3)}{line("M73 39Q64 37 57 41M73 49Q64 47 57 51M73 59Q64 57 57 61", "#4f94ad", 3)}{shape("M60 18H70V37L65 32 60 37Z", "#ff6b57")}</>],
  "badge-1000": ["#23336f", <>
    {shape("M72 14 78 20 45 58 36 49Z", "#dff3ff")}{shape("M28 14 22 20 55 58 64 49Z", "#a9cdf0")}
    {shape("M29 48 48 67 43 72 24 53Z", gold)}{shape("M71 48 52 67 57 72 76 53Z", gold)}{line("M32 64 22 74M68 64 78 74", ink, 11)}{line("M32 64 22 74M68 64 78 74", "#c4513b", 5)}</>],
  "badge-listening": ["#155a63", <>
    {line("M26 54V46C26 14 74 14 74 46V54", ink, 12)}{line("M26 54V46C26 14 74 14 74 46V54", white, 5.5)}
    {shape("M20 48H36V74H28Q20 74 20 66Z", "#35d6c4")}{shape("M80 48H64V74H72Q80 74 80 66Z", "#35d6c4")}{line("M44 58V66M50 52V72M56 58V66", "#ffe07a", 4)}</>],
  "badge-reading": ["#2b4a86", <>
    {shape("M26 18H58L68 28V72H26Z", white)}{line("M34 30H52M34 39H46M34 48H42", "#8aa3c8", 4)}
    {line("M66 64 78 77", ink, 13)}{line("M66 64 78 77", gold, 6)}<circle cx="57" cy="54" r="14" fill="#8fe6ff"/>{line("M49 53Q50 46 57 46", white, 3)}</>],
  "badge-grammar": ["#6b2a3d", <>
    {line("M58 30Q64 16 76 24", ink, 8)}{line("M58 30Q64 16 76 24", "#e8d3a8", 3.5)}{star(77, 24, 1.05, gold)}
    <circle cx="46" cy="53" r="24" fill="#39466e"/>{shape("M50 24 65 32 61 40 46 32Z", "#8796c0")}{line("M32 46Q36 38 43 37", "#b8c7ea", 4)}{line("M38 55 44 61 56 49", "#7dffb0", 5)}</>],
  "badge-vocab": ["#5a3a12", <>
    {shape("M22 40Q22 22 50 22T78 40V46H22Z", "#c9803a")}{shape("M22 46H78V74H22Z", "#a8602a")}{line("M22 46H78M36 25V74M64 25V74", gold, 4)}{shape("M43 40H57V56H43Z", gold)}
    <circle cx="50" cy="47" r="2.6" fill={ink}/>{line("M50 48V52", ink, 3)}</>],
};
const METAL: Record<string, [string, string]> = {
  "普通": ["#c3d0dc", "#5f6f82"], "稀有": ["#7cc4ff", "#1f5fb8"], "史詩": ["#dcb0ff", "#7a35bd"], "傳說": ["#ffe48a", "#e2742f"],
};
const names = new Map(COLLECTIBLES.filter(item => item.kind === "badge").map(item => [item.id, item]));
export const badgeName = (id?: string) => names.get(id ?? "")?.name;

export const BadgeArt = memo(function BadgeArt({ id, size = 24, locked = false, ...place }: {
  id: string; size?: number; locked?: boolean; x?: number; y?: number;
}) {
  const uid = useId();
  const item = names.get(id);
  if (!item) return null;
  const [light, deep] = METAL[item.rarity] ?? METAL["普通"];
  const boss = id.startsWith("badge-boss-") ? id.slice(11) : "";
  const [field, glyph] = ART[id] ?? ["#4a2030", star(50, 46, 3, gold)];
  return <svg className="badge-art" data-locked={locked || undefined} {...place} width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={item.name}>
    <defs><clipPath id={uid + "c"}><circle cx="50" cy="46" r="37"/></clipPath>
      <linearGradient id={uid + "m"} x2=".5" y2="1"><stop stopColor="#fff"/><stop offset=".3" stopColor={light}/><stop offset="1" stopColor={deep}/></linearGradient></defs>
    <path d="M27 72 20 99 35 92 44 99 50 80ZM73 72 80 99 65 92 56 99 50 80Z" fill={deep} stroke={ink} strokeWidth="3" strokeLinejoin="round"/>
    <circle cx="50" cy="46" r="45" fill={`url(#${uid}m)`} stroke={ink} strokeWidth="2.5"/>
    <circle cx="50" cy="46" r="37" fill={field} stroke={ink} strokeWidth="2.5"/>
    <g clipPath={`url(#${uid}c)`} strokeLinejoin="round" strokeLinecap="round" stroke={ink} strokeWidth="3">
      <path d="M8 46A42 42 0 0 1 92 46Q50 30 8 46Z" fill="#fff" opacity=".13" stroke="none"/>
      {boss ? <g transform="translate(9 9)"><BossArt id={boss} size={82} still/></g> : <g transform="translate(7.5 6.5) scale(.85)">{glyph}</g>}
    </g>
  </svg>;
});
