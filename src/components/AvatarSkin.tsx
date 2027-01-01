import { createContext, memo, useContext, useId, type ReactNode } from "react";
import { frameTier } from "../engine/boss";
import type { Progress } from "../types";
import { COLLECTIBLES } from "../engine/duel";
import { CatArt } from "./MatchaCat";
import { SCENES } from "./AvatarScenes";
import { bossFrame } from "./BossFrames";
import { KING_BY_ID } from "../engine/kingList";
import { SHOP_POSES, SHOP_RIMS, SHOP_SKINS, SHOP_STAGES, shopFrame, shopSkin } from "./ShopSkins";
import { TIER_METAL, type FrameTier } from "./bossFrameKit";

// A file named after the item's id is all a painted avatar needs. Each loads
// when it is first shown; the shared card packs its own copy (Showcase).
const PAINTED = Object.fromEntries(Object.entries(import.meta.glob<string>("../art/avatar/*.webp", { eager: true, query: "?url", import: "default" }))
  .map(([file, url]) => [file.slice(file.lastIndexOf("/") + 1, -5), url]));
const SKINS: Record<string, { bg: string; face: string; accent: string; kind: string }> = {
  ...SHOP_SKINS,
  "avatar-rank-challenger": { bg: "#521591", face: "#fff5ce", accent: "#ffab16", kind: "challenger" },
  "avatar-rank-grandmaster": { bg: "#490f28", face: "#ffd08a", accent: "#f82834", kind: "grandmaster" },
  "avatar-rank-master": { bg: "#37115f", face: "#ffeeff", accent: "#a650ec", kind: "master" },
  "avatar-rank-diamond": { bg: "#282478", face: "#eafaff", accent: "#54c8ff", kind: "diamond" },
  "avatar-rank-emerald": { bg: "#073e39", face: "#ecffbb", accent: "#2bb45d", kind: "emerald" },
  "avatar-rank-platinum": { bg: "#142763", face: "#cffffc", accent: "#23dbcd", kind: "platinum" },
  "avatar-rank-gold": { bg: "#842b18", face: "#fff4bf", accent: "#ef8c18", kind: "gold" },
  "avatar-rank-silver": { bg: "#293657", face: "#f3fcff", accent: "#7cc8fa", kind: "silver" },
  "avatar-rank-bronze": { bg: "#582619", face: "#ffe3ae", accent: "#da7338", kind: "bronze" },
  "avatar-matcha": { bg: "#14532d", face: "#bbf7d0", accent: "#22c55e", kind: "cat" },
  "avatar-fox": { bg: "#7c2d12", face: "#ffedd5", accent: "#f97316", kind: "fox" },
  "avatar-owl": { bg: "#1e3a5f", face: "#dbeafe", accent: "#38bdf8", kind: "owl" },
  "avatar-robot": { bg: "#334155", face: "#e2e8f0", accent: "#22d3ee", kind: "robot" },
  "avatar-panda": { bg: "#111827", face: "#f9fafb", accent: "#f59e0b", kind: "panda" },
  "avatar-bat": { bg: "#3b0764", face: "#ede9fe", accent: "#a78bfa", kind: "bat" },
  "avatar-knight": { bg: "#3f3f46", face: "#fef3c7", accent: "#eab308", kind: "knight" },
  "avatar-wizard": { bg: "#312e81", face: "#e0e7ff", accent: "#818cf8", kind: "wizard" },
  "avatar-lion": { bg: "#713f12", face: "#fef9c3", accent: "#facc15", kind: "lion" },
  "avatar-dragon": { bg: "#450a0a", face: "#fee2e2", accent: "#ef4444", kind: "dragon" },
  "avatar-mooncat": { bg: "#0f172a", face: "#e0f2fe", accent: "#fde68a", kind: "mooncat" },
  "avatar-phoenix": { bg: "#7f1d1d", face: "#ffedd5", accent: "#fb923c", kind: "phoenix" },
  "avatar-frog": { bg: "#052e16", face: "#dcfce7", accent: "#4ade80", kind: "frog" },
  "avatar-penguin": { bg: "#0c4a6e", face: "#f0f9ff", accent: "#38bdf8", kind: "penguin" },
  "avatar-tiger": { bg: "#431407", face: "#ffedd5", accent: "#fb923c", kind: "tiger" },
  "avatar-whale": { bg: "#172554", face: "#dbeafe", accent: "#60a5fa", kind: "whale" },
  "avatar-aurora": { bg: "#082f2e", face: "#ecfeff", accent: "#2dd4bf", kind: "unicorn" },
  "avatar-deer": { bg: "#451a03", face: "#ffedd5", accent: "#d97706", kind: "deer" },
  "avatar-bee": { bg: "#422006", face: "#fef9c3", accent: "#eab308", kind: "bee" },
  "avatar-koala": { bg: "#334155", face: "#e2e8f0", accent: "#94a3b8", kind: "koala" },
  "avatar-raccoon": { bg: "#27272a", face: "#f4f4f5", accent: "#a1a1aa", kind: "raccoon" },
  "avatar-octopus": { bg: "#581c87", face: "#f3e8ff", accent: "#c084fc", kind: "octopus" },
  "avatar-shark": { bg: "#082f49", face: "#e0f2fe", accent: "#38bdf8", kind: "shark" },
  "avatar-butterfly": { bg: "#500724", face: "#fce7f3", accent: "#f472b6", kind: "butterfly" },
  "avatar-astronaut": { bg: "#111827", face: "#f8fafc", accent: "#facc15", kind: "astronaut" },
  "avatar-duck": { bg: "#713f12", face: "#fef9c3", accent: "#f59e0b", kind: "duck" },
  "avatar-sheep": { bg: "#334155", face: "#f8fafc", accent: "#cbd5e1", kind: "sheep" },
  "avatar-mouse": { bg: "#3f3f46", face: "#f4f4f5", accent: "#f9a8d4", kind: "mouse" },
  "avatar-seal": { bg: "#164e63", face: "#ecfeff", accent: "#22d3ee", kind: "seal" },
  "avatar-hedgehog": { bg: "#451a03", face: "#ffedd5", accent: "#b45309", kind: "hedgehog" },
  "avatar-squirrel": { bg: "#7c2d12", face: "#ffedd5", accent: "#ea580c", kind: "squirrel" },
  "avatar-eagle": { bg: "#422006", face: "#fef3c7", accent: "#eab308", kind: "eagle" },
  "avatar-cat-10": { bg: "#5b3412", face: "#fff3d0", accent: "#e29a3f", kind: "cat-1" },
  "avatar-cat-25": { bg: "#0c3b33", face: "#e2ffd8", accent: "#48c27a", kind: "cat-2" },
  "avatar-cat-50": { bg: "#1c2f66", face: "#eaf4ff", accent: "#6fa8f0", kind: "cat-3" },
  "avatar-cat-100": { bg: "#5a1030", face: "#fff0c0", accent: "#ffb12e", kind: "cat-4" },
  "avatar-beaver": { bg: "#43210f", face: "#ffe6c2", accent: "#b8703a", kind: "beaver" },
  "avatar-cheetah": { bg: "#5a2c06", face: "#fff3cd", accent: "#ffb52e", kind: "cheetah" },
  "avatar-otter": { bg: "#38261c", face: "#fbe9d2", accent: "#a5714b", kind: "otter" },
  "avatar-giraffe": { bg: "#6b3a0c", face: "#fff1c4", accent: "#f0b23c", kind: "giraffe" },
  "avatar-hound": { bg: "#1b1526", face: "#ffd9a8", accent: "#6d5a86", kind: "hound" },
  "avatar-comet": { bg: "#1e1b4b", face: "#e0e7ff", accent: "#facc15", kind: "comet" },
};

const rims: Record<string, [string,string,string]> = {
  ...SHOP_RIMS,
  "frame-mastery": ["#1cd6cc","#fff3ad","M30 10 35 2 44 7 50 0 56 7 65 2 70 10 50 15Z"],
  "frame-blackgold": ["#d5a344","#fff0ae","M40 6 50 1 60 6 50 12Z"],
  "frame-silver": ["#9caecb","#ffffff","M27 10 47 3 50 8 53 3 73 10 54 9 50 14 46 9Z"],
  "frame-cyan": ["#00cec8","#acffff","M39 7 45 2H55L61 7 55 10H45Z"],
  "frame-violet": ["#9962ff","#f6dcff","M44 8 50 0 56 8 50 15Z"],
  "frame-amber": ["#ff8a18","#ffed86","M43 8 46 3H54L57 8 50 12Z"],
  "frame-emerald": ["#13c38d","#aaffce","M37 8 46 2H54L63 8 54 11 50 16 46 11Z"],
  "frame-crimson": ["#f33a59","#ffcebd","M33 12 41 1 47 8 50 0 53 8 59 1 67 12 50 14Z"],
  "frame-pearl": ["#eeacd6","#fffafa","M45 7a5 5 0 1 0 10 0a5 5 0 1 0-10 0"],
  "frame-star": ["#808aff","#ffe594","M50 0 53 5 60 6 55 10 56 16 50 12 44 16 45 10 40 6 47 5Z"],
  "frame-rank-gold": ["#ffb930","#fff4bd","M40 6 50 1 60 6 50 12Z"],
  "frame-rank-platinum": ["#27d3cf","#dcffff","M39 7 45 2H55L61 7 55 10H45Z"],
  "frame-rank-emerald": ["#25c06c","#d5ffb8","M37 8 46 2H54L63 8 54 11 50 16 46 11Z"],
  "frame-rank-diamond": ["#6fb4ff","#ffffff","M27 10 47 3 50 8 53 3 73 10 54 9 50 14 46 9Z"],
  "frame-rank-master": ["#a45cf5","#ffd9ff","M44 8 50 0 56 8 50 15Z"],
  "frame-rank-grandmaster": ["#ff3b30","#ffd391","M33 12 41 1 47 8 50 0 53 8 59 1 67 12 50 14Z"],
  "frame-rank-challenger": ["#ffc94a","#ffffff","M30 10 35 2 44 7 50 0 56 7 65 2 70 10 50 15Z"],
  "frame-sakura": ["#ff9ec7","#fff0f6","M45 7a5 5 0 1 0 10 0a5 5 0 1 0-10 0"],
  "frame-neon": ["#ff2fd0","#5ff6ff","M39 7 45 2H55L61 7 55 10H45Z"],
  "frame-thunder": ["#ffd93b","#ffffff","M44 8 50 0 56 8 50 15Z"],
  "frame-ghost": ["#2f9dff","#cffbff","M33 12 41 1 47 8 50 0 53 8 59 1 67 12 50 14Z"],
  "frame-halo": ["#4ff0c0","#ffd6ff","M37 8 46 2H54L63 8 54 11 50 16 46 11Z"],
  "frame-comet": ["#6f7dff","#fff2b0","M50 0 53 5 60 6 55 10 56 16 50 12 44 16 45 10 40 6 47 5Z"],
  "frame-set-office": ["#f0a94e","#fffbe8","M40 6 50 1 60 6 50 12Z"],
  "frame-set-forest": ["#5fae3f","#f3ffb0","M37 8 46 2H54L63 8 54 11 50 16 46 11Z"],
  "frame-set-ocean": ["#1e9be0","#d6f8ff","M45 7a5 5 0 1 0 10 0a5 5 0 1 0-10 0"],
  "frame-set-night": ["#7d84e8","#fff0b8","M44 8 50 0 56 8 50 15Z"],
  "frame-reader": ["#3fae86","#fff6dc","M50 12C44 6 36 5 28 8V13C36 10 44 11 50 17 56 11 64 10 72 13V8C64 5 56 6 50 12Z"],
  "frame-cat-leaf": ["#4fae4a","#dff7a0","M50 0C40 4 38 11 50 16 62 11 60 4 50 0Z"],
  "frame-cat-paw": ["#ff9f8f","#fff3e2","M43 5 47 1 53 1 57 5 55 13H45Z"],
  "frame-cat-king": ["#f2b433","#fff6cf","M36 12 34 0 43 6 50-2 57 6 66 0 64 12 50 16Z"],
  "frame-dummy": ["#b87a3e","#ffe3ae","M38 4H62V13H38Z"],
  "frame-spark": ["#ff5d38","#ffe75e","M50-1 54 6 62 5 57 10 61 16 50 13 39 16 43 10 38 5 46 6Z"],
  "frame-countdown": ["#3fb6dd","#f2fcff","M44 7a6 6 0 1 0 12 0a6 6 0 1 0-12 0"],
  "frame-hex": ["#8f8bff","#fff3bf","M50 0 57 4V12L50 16 43 12V4Z"],
  "frame-summit": ["#e9b44a","#fff6d0","M50-2 55 6 64 5 58 12 60 18 50 14 40 18 42 12 36 5 45 6Z"],
  "frame-set-aurora": ["#38e0b8","#ffe3ff","M30 10 35 2 44 7 50 0 56 7 65 2 70 10 50 15Z"],
};

const ink = "#10172e", gold = "#ffce57", white = "#fff7de", ice = "#69f8ff", pink = "#ff7996";
function eye(x:number,y:number,r=3) {
  return <g stroke="none"><circle cx={x} cy={y} r={r} fill={ink}/><circle cx={x-.7} cy={y-1} r={r*.36} fill="white"/></g>;
}
function star(x:number,y:number,s=1) {
  return <path transform={`translate(${x} ${y}) scale(${s})`} fill={gold} stroke="none" d="M0-9 2-2 8 0 2 2 0 9-2 2-8 0-2-2Z"/>;
}
function illustration(kind:string, enamel:string, light:string) {
  // Draw in a 100-unit portrait. Local colours are baked into the share SVG.
  const shape = (d:string, fill=enamel) => <path d={d} fill={fill}/>;
  const line = (d:string, stroke=ink, width=2) => <path d={d} fill="none" stroke={stroke} strokeWidth={width}/>;
  const disc = (x:number,y:number,r:number,fill:string) => <circle cx={x} cy={y} r={r} fill={fill}/>;
  switch(kind) {
    case "bronze": return <>
      {shape("M12 94Q18 66 48 66T88 94","#633524")}
      {[27,73].map(x=><g key={x}>{disc(x,34,12,enamel)}{disc(x,34,6,"#733a29")}</g>)}
      {shape("M21 51Q21 28 50 28T79 51Q85 77 50 77T21 51Z",enamel)}
      {shape("M21 44Q21 19 45 19H55Q79 19 79 44Z","#743c28")}
      {line("M22 38H78",gold,5)}
      {[37,63].map(x=><g key={x}>{disc(x,35,12,gold)}{disc(x,35,9,"#236079")}{line(`M${x-5} 35l6-6`,ice,3)}{eye(x,54,4)}</g>)}
      {disc(50,64,10,light)}{shape("M44 60Q50 57 56 60L50 66Z",ink)}
      {line("M22 73Q50 90 78 73","#df4532",7)}
    </>
    case "silver": return <>
      {disc(72,27,17,white)}
      {shape("M14 96Q20 61 61 66L90 88 64 84 72 96Z","#315cad")}
      {shape("M30 43Q8 4 29 12Q40 16 44 39L55 36Q66 2 82 15Q89 25 69 43C95 88 5 88 30 43Z",light)}
      {line("M26 20 36 37M74 20 63 36",pink,5)}
      {eye(37,54,4)}{eye(62,54,4)}{line("M44 62Q50 68 55 61")}
      {shape("M52 33Q42 43 59 42Q46 54 42 40Z",gold)}
      {shape("M17 68Q56 85 89 57L76 76 88 83 56 79 37 89Z",enamel)}{star(48,79)}
    </>
    case "gold": return <>
      {disc(50,38,29,gold)}
      {shape("M42 70 9 34 16 62 9 58 23 82 49 93 77 81 91 54 83 61 90 31 54 69Z",enamel)}
      {shape("M24 61 30 30 19 19 42 24 57 13 54 23Q81 25 77 58L84 63 53 86 22 69 34 66Z",light)}
      {shape("M25 35 51 45 81 30 71 53 56 60 38 56Z","#6f3222")}
      {eye(39,48,5)}{eye(64,46,5)}
      {shape("M41 57Q56 45 65 59L51 74 52 63Z",gold)}
      {line("M32 31 51 38 70 28",gold,4)}{star(51,32)}
    </>
    case "platinum": return <>
      {[23,36,50,64,77].map((x,i)=><g key={x}>
        {line(`M${x} 48q-15 15 0 23t-4 ${i%2?12:19}`,ink,8)}
        {line(`M${x} 48q-15 15 0 23t-4 ${i%2?12:19}`,i%2?pink:ice,5)}
      </g>)}
      {shape("M15 51C15 6 81 0 85 50Q85 63 69 57Q51 72 35 57Q14 65 15 51Z",enamel)}
      {line("M26 37Q29 26 43 24",white,4)}
      {eye(38,46,4)}{eye(62,46,4)}{line("M45 51Q50 56 55 51")}
      {shape("M43 17 50 10 57 17 50 29Z",pink)}{star(77,25)}{disc(15,68,3,ice)}{disc(82,74,5,light)}
    </>
    case "emerald": return <>
      {shape("M8 86Q32 62 14 39Q40 42 50 72Q70 35 91 41L70 73 91 80 47 94Z",enamel)}
      {shape("M21 51C9 16 44 20 49 37C61 13 87 25 78 51Q95 77 48 78T21 51Z","#86df58")}
      {[33,66].map(x=><g key={x}>{disc(x,42,12,white)}{eye(x,42,8)}</g>)}
      {shape("M24 59Q47 68 76 56Q54 87 24 59Z",light)}
      {shape("M50 34Q20 30 22 12Q43 12 50 34Q55 13 76 16Q74 31 50 34Z",enamel)}
      {disc(50,27,7,gold)}{star(50,27,.5)}{line("M30 83 49 88 69 80",gold,3)}
    </>
    case "diamond": return <>
      {shape("M32 86 8 61 24 65 11 21 41 39 50 10 59 39 89 21 76 65 92 61 68 86 50 94Z",enamel)}
      {shape("M23 46 25 16 43 34 59 32 76 16 77 45 85 59 73 58 79 71 50 85 20 68 27 60 14 58Z",light)}
      {shape("M24 40 47 49 50 64 32 56ZM76 40 53 49 50 64 68 56Z","#314a93")}
      {line("M33 47 42 51M67 47 58 51",ice,4)}
      {shape("M40 64 50 56 60 64 50 75Z",ink)}
      {shape("M40 32 50 19 60 32 50 48Z",ice)}{line("M50 23V40",white)}
      {star(18,68)}{star(84,37,.7)}
    </>
    case "master": return <>
      {disc(50,46,34,"#532594")}
      <ellipse cx="50" cy="44" rx="45" ry="14" transform="rotate(-32 50 44)" fill="none" stroke={gold} strokeWidth="3"/>
      {shape("M11 91 30 65 19 58Q26 23 50 12Q77 25 81 58L70 65 89 91 51 84Z",enamel)}
      {shape("M29 55Q32 38 50 31Q68 40 71 56L50 75Z",ink)}
      {line("M36 51 44 55M64 51 56 55",ice,4)}
      {line("M22 67 50 84 78 67M26 43 50 24 74 43",gold,3)}
      {shape("M42 25 50 9 58 25 50 39Z",pink)}
      {disc(50,79,8,gold)}{disc(50,79,5,"#7734b0")}{star(16,30)}{star(78,18,.8)}{star(50,79,.6)}
    </>
    case "grandmaster": return <>
      {shape("M13 90Q4 70 21 45L19 62 48 11 72 53 87 31Q82 58 91 68L84 92Z",gold)}
      {shape("M17 85 26 40Q50 4 74 40L83 85 50 93Z",enamel)}
      {shape("M50 35Q25 34 13 11Q13 43 36 48L50 54 64 48Q87 43 87 11Q75 34 50 35Z",gold)}
      {shape("M20 46 50 54 80 46 69 75 50 87 31 75Z","#40152c")}
      {line("M32 55 43 59M68 55 57 59","#ff9c38",4)}
      {shape("M32 65 44 72 56 72 68 65 63 79 50 83 37 79Z",enamel)}
      {shape("M39 77 34 63 46 76ZM61 77 66 63 54 76Z",white)}
      {shape("M41 32 50 13 59 32 50 49Z","#f33432")}{star(50,32)}
    </>
    case "challenger": return <>
      {disc(50,47,36,gold)}{disc(50,47,32,"#523291")}
      {[0,1].map(i=><g key={i} transform={i?"translate(100) scale(-1 1)":undefined}>
        {shape("M33 83Q6 74 8 32L25 49 14 19 42 48Z",white)}
        {line("M14 49 26 61M15 61 29 73",gold,3)}
      </g>)}
      {shape("M50 16 66 27 81 26 76 43 85 58 74 60 80 76 64 75 50 93 36 75 20 76 26 60 15 58 24 43 19 26 34 27Z",enamel)}
      {shape("M29 38 50 29 71 38 68 62 50 78 32 62Z",light)}
      {shape("M28 43 46 49 42 58 33 54ZM72 43 54 49 58 58 67 54Z","#46206d")}
      {line("M35 49 42 52M65 49 58 52",ice,3)}
      {disc(44,64,8,white)}{disc(56,64,8,white)}{shape("M43 58H57L50 65Z",ink)}
      {shape("M33 36 24 13 41 24 50 7 59 24 76 13 67 36 50 43Z",gold)}
      {shape("M43 29 50 16 57 29 50 40Z","#8c43ef")}{star(50,28,.7)}{star(19,40)}{star(81,40)}
      {shape("M40 79 50 73 60 79 50 91Z",ice)}{star(50,81,.7)}
    </>

    case "cat": return <>
      {line("M12 68H88M18 75H82","#ae7742",6)}
      {shape("M22 49 23 20 40 30Q51 26 57 29L73 18 72 47Q75 64 48 65T22 49Z",white)}
      {shape("M24 24 41 31 32 43 24 39M72 21 56 31 63 37 71 34")}
      {eye(36,46)}{eye(57,45)}{line("M42 51Q45 55 47 51Q50 55 53 51M19 48 29 50M21 55 29 54")}
      {shape("M27 58 36 60 40 68H54L58 60 65 58 70 84H22Z")}
      {shape("M52 63H78Q77 81 65 81T52 63",white)}{line("M78 65Q90 66 77 74",white,3)}
      <ellipse cx="65" cy="63" rx="13" ry="4" fill="#89ce4b"/>{line("M65 56C58 49 74 48 67 39M74 54Q80 48 76 46",white,2.5)}
      {shape("M42 28Q25 13 46 16L50 27Q54 10 65 15Q63 27 42 28")}
    </>;
    case "fox": return <>
      {shape("M14 23 43 34 68 13 69 40 85 51 72 56 82 60 48 80 22 62 30 58 17 49 27 45Z")}
      {shape("M21 32 36 38 30 44M59 34 65 22 65 37",ink)}
      {shape("M25 58 48 62 74 52 63 69 48 79Z",white)}
      {shape("M21 47 74 35 78 49 58 59 49 54 41 61 25 59Z",ink)}
      {line("M26 51 72 41 65 49M35 54 43 51",ice,3)}{shape("M43 64 55 62 50 69Z",ink)}
      {disc(24,49,6,"#e252cb")}{line("M24 45V53",ice)}
    </>;
    case "owl": return <>
      {line("M17 44H83M50 12V79",gold)}
      {shape("M19 21 42 29H57L80 20 75 43Q89 66 71 76H27Q12 62 24 42Z")}
      {disc(37,44,13,white)}{disc(63,44,13,white)}{eye(39,44,6)}{eye(61,44,6)}
      {line("M74 48Q83 60 76 68",gold)}<circle cx="63" cy="44" r="14" fill="none" stroke={gold} strokeWidth="3"/>
      {shape("M44 52 50 49 56 52 50 61Z",gold)}
      {shape("M21 60Q38 57 50 67Q64 58 79 60L75 79 50 86 25 79Z","#553599")}
      {line("M50 68V84M33 68 37 75 41 69M59 75 66 66 69 72",gold)}
    </>;
    case "robot": return <>
      {Array.from({length:10},(_,i)=><path key={i} transform={`rotate(${i*36} 50 50)`} d="M43 22V10H57V22L65 26 61 33H39L35 26Z" fill="#92abc0"/>)}
      {disc(50,50,30,ink)}{shape("M50 19 78 35V65L50 81 22 65V35Z")}
      {shape("M50 28 70 40V60L50 72 30 60V40Z",ink)}
      {shape("M34 42H66V59H34Z",ice)}{line("M34 42 50 53 66 42")}
      {disc(50,24,3,gold)}{disc(50,76,3,gold)}
    </>;
    case "panda": return <>
      {disc(29,31,12,ink)}{disc(68,29,12,ink)}
      {shape("M18 51Q22 22 50 25T80 52Q80 72 50 71T18 51",light)}
      {shape("M26 48Q35 30 43 44Q40 58 30 56ZM56 44Q65 29 73 48L68 56Q57 57 56 44",ink)}
      {disc(36,46,3,white)}{disc(63,46,3,white)}{shape("M44 55H54L49 60Z",ink)}
      {shape("M26 61 50 72 75 60 82 83H17Z",ink)}{shape("M43 67H57L52 74 57 85H43L48 74Z")}
      {line("M21 40Q12 63 38 60",gold,3)}{disc(38,60,3,gold)}
    </>;
    case "bat": return <>
      {disc(52,43,28,"#fbadcc")}{shape("M37 47Q19 22 8 43L16 66Q22 55 30 70Q35 61 47 79L52 87 59 73Q69 58 74 70Q78 56 87 63L92 36Q74 25 63 46L66 23 53 35H45L31 25Z","#372159")}
      {line("M12 42 30 50 30 65M88 39 72 48 74 64M30 50 43 62M72 48 59 63",light)}
      {shape("M38 46 48 50 43 54ZM62 46 52 50 57 54Z",gold)}
      {line("M32 48C27 18 70 18 68 48",ice,3)}{disc(33,50,5,enamel)}{disc(67,50,5,enamel)}
      {shape("M44 59H56L53 65 50 61 47 65Z",white)}
    </>;
    case "knight": return <>
      {shape("M12 73Q29 41 48 49L82 70 72 87 40 75Z","#bc2548")}
      {shape("M35 31Q37 1 62 15L77 28Q55 17 51 34Z","#ed4368")}
      {shape("M21 43 32 26 52 23 67 37 63 63 43 74 26 63Z",light)}
      {shape("M20 41 47 46 69 36 67 48 45 58 22 51Z",ink)}{line("M30 47 42 50",ice,3)}
      {line("M33 55 35 63M40 57 42 66M47 58V66")}
      {shape("M68 62 79 23 85 35 76 64Z",white)}{line("M61 59 83 66M71 65 68 76",gold,5)}
      {shape("M18 60 34 55 50 63 46 78 33 87 20 77Z")}{star(33,70,1.2)}
    </>;
    case "wizard": return <>
      {star(26,27)}{star(74,43,.7)}{shape("M22 83 34 54 60 49 78 80 55 75 49 87Z")}
      {shape("M29 45H66L57 65 46 69 34 61Z",ink)}{line("M40 53 42 56M54 52 53 55",gold,4)}
      {shape("M15 50 30 39Q44 7 69 16L57 23 64 35 78 40Q62 49 15 50Z")}
      {line("M31 39 64 34",gold,4)}{star(48,32)}
      {line("M65 80 79 35",gold,4)}{shape("M79 17 86 30 78 39 70 29Z",ice)}
      {shape("M23 64 39 69 51 64 47 78 36 82 24 76Z",white)}{line("M38 70 36 80")}
    </>;
    case "mooncat": return <>
      {shape("M65 15A36 36 0 1 0 85 62Q55 77 38 53T65 15Z",gold)}
      {line("M48 71C85 89 89 50 72 57Q66 62 74 64",light,6)}
      {shape("M40 68Q36 55 48 49L43 41 45 24 56 33 69 29 67 45 58 52Q68 68 58 72Z","#27305c")}
      {line("M46 42 51 44M58 41 62 39",ice,3)}{star(68,19)}{star(27,53,.6)}{star(54,56,.5)}
    </>;
    case "phoenix": return <>
      {shape("M52 80Q26 74 13 31L29 45 21 16 46 47 50 34 65 24 58 39 54 49 79 15 70 44 90 29Q77 69 57 69L67 84 49 73 38 86Z","#ef4933")}
      {shape("M50 69 22 41 39 50 32 31 49 54 53 34 65 33 56 40 54 56 72 34 65 51 80 41 59 64 52 83Z",gold)}
      {shape("M44 53 52 60 61 52 53 73Z",white)}{star(47,23,.8)}{eye(55,36,1.5)}
    </>;
    case "lion": return <>
      {shape("M50 11 62 22 74 19 76 33 88 45 80 55 83 70 67 70 58 85 48 79 35 88 29 72 14 66 21 51 12 39 26 32 26 19 38 24Z","#bd5922")}
      {shape("M26 35 41 31H60L74 35 66 60 50 75 33 60Z")}
      {shape("M32 33 27 17 42 24 50 12 58 24 73 17 68 33Z",gold)}{disc(50,26,4,"#ec3960")}
      {line("M32 42 43 47M67 42 56 47",ink,4)}{shape("M38 59 49 49 62 59 55 67H45Z",white)}{shape("M44 54H56L50 60Z",ink)}
    </>;
    case "dragon": return <>
      {shape("M55 56Q69 22 86 29L79 42 88 58 74 55 69 71Z","#aa2044")}{line("M60 58 79 36 74 54",gold)}
      {shape("M33 40 29 17 44 31 61 12 57 36Z",gold)}
      {shape("M16 51 30 42Q39 22 60 32L73 25 64 41 74 44 60 51Q49 74 79 67Q68 90 42 81Q24 75 37 61L19 61Z")}
      {shape("M43 59Q35 76 60 79Q47 70 52 52Z",gold)}{line("M41 66 51 64M43 72 53 70")}
      {shape("M34 43 51 37Q46 52 34 43",gold)}{eye(42,43,2.6)}{eye(23,53,2)}
      {shape("M31 58 36 58 33 65Z",white)}{star(68,18,.7)}
    </>;
    case "frog": return <>
      {shape("M9 63Q47 45 89 65L58 70 79 78Q29 94 9 63","#389558")}
      {shape("M33 66Q7 82 15 55L24 42H72L86 59Q91 80 66 67L51 77Z")}
      {disc(32,37,14,enamel)}{disc(66,37,14,enamel)}{disc(32,36,9,white)}{disc(66,36,9,white)}{eye(34,35,5)}{eye(64,35,5)}
      {shape("M24 49Q50 59 75 48Q54 84 24 49",light)}{disc(55,68,14,gold)}{disc(55,68,10,white)}{line("M55 61V68L61 71")}
    </>;
    case "penguin": return <>
      {line("M15 56 43 25 57 44 72 31 87 53",ice,4)}
      {shape("M34 71 21 82 47 80 68 84 61 70Z",gold)}
      {shape("M26 47Q26 16 46 17Q64 15 66 46L81 59 65 57Q72 83 42 77L25 69 13 70Z",ink)}
      {shape("M31 42Q30 27 44 35Q58 22 61 40L59 55Q70 77 43 74Q23 72 31 42",light)}
      {eye(38,41)}{eye(53,39)}{shape("M39 46 53 44 47 51Z",gold)}{line("M26 53 57 56 70 50","#f45046",6)}
      {line("M65 65V58H76V66",gold)}{shape("M57 63H82V79H57Z")}{line("M63 64V78M76 64V78",white)}
    </>;
    case "tiger": return <>
      {disc(48,45,32,"#e75621")}{shape("M15 35 21 19 36 27 55 24 66 16 73 32 68 45 78 55 61 64 48 78 27 67 14 55 22 47Z")}
      {shape("M30 28 40 44 40 27 49 40 54 25 47 26 47 34 42 26ZM16 41 31 48 21 50M68 37 57 47 69 44",ink)}
      {shape("M25 54 39 50 46 54 56 47 67 52 49 70 36 67Z",white)}{eye(34,47)}{eye(54,44)}
      {shape("M39 54 50 52 46 59Z",ink)}{line("M59 80 81 32",gold,4)}
      {shape("M62 58 82 49 84 68 64 77Z","#224477")}{line("M67 70 71 63 75 65 80 56",ice)}
    </>;
    case "whale": return <>
      {disc(37,33,17,"#ffad86")}{line("M9 58H91M18 72H80",ice,3)}
      {shape("M14 51Q23 34 49 46Q78 67 74 40Q62 39 63 25L76 32 87 22Q90 36 81 41Q86 73 48 77Q8 78 14 51")}
      {shape("M15 62Q47 76 74 59Q63 80 34 76Q19 73 15 62",light)}
      {eye(30,55,4)}{shape("M40 60Q49 59 62 72Q47 74 40 60")}{line("M37 40Q33 21 23 31M40 40Q43 15 53 26",ice,3)}
    </>;
    case "unicorn": return <>
      {shape("M54 26Q82 21 84 54L73 51 86 68 68 64 73 80 43 69Z","#be7ffa")}
      {shape("M42 37 19 15 34 43Z",gold)}
      {shape("M17 57 40 29 54 31 64 15 64 39Q76 49 60 81L33 72 48 52 29 67 19 64Z",light)}
      {shape("M35 32Q61 19 73 40L54 34 41 42Z")}{eye(39,45,4)}{eye(24,58,2)}
      {line("M45 61 64 68",gold,4)}{star(58,65)}{star(73,27,.7)}
    </>;
    case "deer": return <>
      {line("M38 41 25 27 28 18M27 29 16 24M59 39 71 26 69 16M70 29 82 22",gold,5)}
      {shape("M35 43Q19 45 16 34L32 35Q50 26 66 36L84 32Q80 46 66 45L58 63 67 81 33 79 41 63Z")}
      {shape("M36 56 49 48 61 56Q58 76 42 68Z",light)}{eye(38,47,4)}{eye(60,47,4)}{eye(49,59,5)}
      {line("M34 72 64 69",pink,6)}{disc(49,76,5,gold)}{star(50,37,.6)}
    </>;
    case "bee": return <>
      {shape("M46 47Q8 22 31 17Q48 11 50 44Q58 7 75 24Q84 41 46 47",light)}
      {line("M20 66 14 78 30 74",gold,4)}{shape("M18 63Q25 32 59 42L69 61Q42 87 18 63")}
      {line("M28 47 39 71M42 43 53 67",ink,8)}{line("M58 41 56 23M68 39 79 25")}
      {disc(65,49,17,gold)}{eye(63,46)}{eye(75,44)}{line("M66 54Q71 57 74 52")}
      {disc(64,69,12,white)}{line("M64 62V69H71")}{star(21,37,.6)}
    </>;
    case "koala": return <>
      {line("M67 84 76 17","#ae7655",10)}{shape("M73 36Q47 31 57 17Q74 21 73 36M75 45Q77 30 89 32Q88 46 75 45","#99da74")}
      {disc(27,37,16,enamel)}{disc(27,37,10,pink)}{disc(62,28,14,enamel)}{disc(62,28,8,pink)}
      {shape("M24 53Q25 26 48 28Q74 29 67 57L76 65Q68 85 41 80L32 67Z")}
      {eye(36,48)}{eye(58,42)}{shape("M43 55Q39 43 49 46L55 55Q50 63 43 55",ink)}
      {line("M43 68Q51 77 74 54",light,8)}{line("M23 43Q16 65 41 61",ice,3)}{disc(41,61,3,ink)}
    </>;
    case "raccoon": return <>
      {line("M60 72C97 73 80 20 68 45",light,14)}{line("M71 49 83 46M72 60 84 63M66 65 69 77",ink,6)}
      {shape("M18 51 23 20 39 29 61 21 69 48 60 68 29 69Z")}
      {shape("M17 42 31 36 43 43 56 34 70 41 57 55 42 50 28 57Z",ink)}{disc(31,45,3,white)}{disc(55,43,3,white)}
      {shape("M32 56 43 46 54 54 46 63Z",white)}{eye(43,54)}
      {shape("M22 63 38 59 44 63 64 59 68 78 29 83Z",gold)}{line("M32 70 57 66M34 75 49 73")}
    </>;
    case "octopus": return <>
      {disc(25,23,5,ice)}{disc(73,32,3,ice)}
      {line("M37 48Q20 73 14 47M31 57Q11 78 32 72M43 57Q28 88 43 79M53 59Q47 92 59 79M61 55Q71 84 81 67M63 49Q89 62 84 37",enamel,8)}
      {shape("M27 44Q24 17 48 17Q77 16 70 49Q65 66 48 64Q29 65 27 44")}
      {disc(39,44,8,white)}{disc(58,44,8,white)}{eye(41,45,4)}{eye(56,45,4)}{disc(49,55,4,ink)}
      {shape("M9 38H25V49H9Z",white)}{line("M9 38 17 44 25 38")}{line("M80 41 85 28",gold,4)}{star(51,27,.7)}
    </>;
    case "shark": return <>
      {line("M19 34 78 17M12 51 85 31M24 78 82 57",ice)}
      {shape("M12 52 37 36 39 15 56 33Q71 28 88 48L68 51 78 64 53 62 35 81 34 63 16 73 22 56Z")}
      {shape("M20 54 63 46 76 57 58 70Z",light)}
      {shape("M25 54 63 48 58 61 44 62Z",ink)}{shape("M34 53 40 59 44 51 49 58 54 50 58 56 62 48",white)}
      {eye(45,42,4)}{line("M39 37 49 40M65 38 62 44M71 40 68 45")}
      {shape("M51 65 61 63 59 70 69 79 59 82Z","#f54060")}
    </>;
    case "butterfly": return <>
      {[1,-1].map(dir=><g key={dir} transform={dir===1 ? undefined : "translate(100) scale(-1 1)"}>
        {shape("M48 48Q27 13 12 25Q7 50 32 54Q9 66 30 81L36 72 39 83Q53 75 48 48")}
        {shape("M45 48 20 32Q22 49 45 48M45 55Q24 62 34 72Z",light)}
        {line("M45 51 20 44M48 40 38 23",gold)}{disc(25,37,4,pink)}{disc(37,63,4,"#9f48cb")}
      </g>)}
      {shape("M47 38Q50 32 53 38L50 74Z",gold)}{star(50,23,.8)}{star(78,60,.6)}
    </>;
    case "astronaut": return <>
      {disc(26,29,13,"#bb7af0")}{line("M10 39 42 20",gold,3)}{star(72,24)}
      <g transform="rotate(23 50 50)">
        {shape("M23 40H59V69H23Z","#4e74c8")}{shape("M33 49 16 55 19 66 35 60 30 79 43 82 49 69 55 81 67 75 61 55 76 47 71 37 55 46Z",light)}
        {disc(46,35,22,light)}{shape("M29 34Q29 18 56 22Q70 23 62 42Q37 55 29 34","#213573")}
        {line("M35 31Q37 25 49 26",ice,3)}{shape("M40 54H57V65H40Z","#658ca8")}{disc(45,59,2,pink)}{disc(52,59,2,ice)}
      </g>{star(77,65,.7)}
    </>;
    case "duck": return <>
      {line("M14 65Q38 74 85 63M25 76H74",ice,4)}
      {shape("M15 43 37 52Q26 18 56 20Q76 20 73 40L65 50Q86 70 50 74Q24 75 15 43",gold)}
      {shape("M63 40 87 39Q83 54 63 47Z","#ff792e")}{eye(59,33,4)}
      {shape("M40 24 43 15 64 14 68 23Z",ink)}{line("M39 24 76 23",ink,4)}
      {shape("M32 47 59 51 54 76 26 70Z",white)}{line("M35 54 53 57M34 59 47 61M33 65 50 68")}
      {shape("M24 50Q48 60 30 64Q20 62 24 50")}
    </>;
    case "sheep": return <>
      {line("M12 65 86 67M28 79H73","#81d29a",5)}
      {line("M30 60V75M45 65V77M60 58V71",ink,7)}
      {shape("M19 53Q7 41 24 34Q22 19 39 26Q47 12 60 27Q79 22 77 40Q89 59 65 61Q58 75 43 65Q22 73 19 53",light)}
      {shape("M43 44 34 35 53 37 70 32 84 38 72 44Q75 64 56 62Q44 62 43 44","#42506f")}
      {disc(53,47,3,white)}{disc(66,44,3,white)}{line("M57 54 62 53",pink)}
      {shape("M17 49H40V69H17Z",white)}{line("M18 54H39",pink,5)}{line("M23 61 27 65 34 58")}
    </>;
    case "mouse": return <>
      {line("M14 44H33M20 36H43M14 53H26",ice,3)}
      {line("M42 66C11 83 8 53 24 63",pink,4)}
      {shape("M28 62Q32 32 57 37L86 55 62 67 31 71Z",light)}
      {disc(45,37,17,enamel)}{disc(45,37,11,pink)}{eye(66,48,4)}{disc(83,55,4,pink)}
      {line("M68 56 81 64M68 58 74 69")}{shape("M46 47 32 61H42L35 79 60 55H48L54 47Z",gold)}
    </>;
    case "seal": return <>
      {shape("M11 62 27 50 65 54 90 67 65 81 32 79Z",ice)}
      {shape("M17 35 31 49Q47 59 47 36Q47 19 65 20Q86 23 80 45Q78 71 49 70Q24 70 21 51L12 54 18 44Z",light)}
      {shape("M42 56Q46 80 62 72L56 57Z")}{eye(57,35)}{eye(73,34)}{eye(65,41,4)}
      {line("M53 43 42 41M54 47 43 49M75 42 86 40M74 46 84 50")}
      {shape("M22 57 46 53 51 74 27 78Z",white)}{line("M28 61 42 59M29 66 42 64M32 72 36 69 41 71")}{disc(46,72,4,pink)}
    </>;
    case "hedgehog": return <>
      {shape("M14 65 19 54 10 49 24 43 15 33 31 34 30 19 44 26 52 13 57 28 72 22 68 37 83 40 72 60 61 74 30 75Z")}
      {line("M27 53 34 58M35 39 41 44M47 31 51 39M25 64 35 66",gold,3)}
      {shape("M32 68Q48 33 61 44L83 57 68 69 52 75Z",light)}{eye(61,53,4)}{eye(82,57,4)}
      {shape("M22 32 42 23 49 42 30 50Z",gold)}{line("M28 35 40 30M31 40 41 36")}{disc(33,27,4,pink)}
    </>;
    case "squirrel": return <>
      {shape("M50 76Q10 80 14 42Q16 21 36 21Q57 22 48 45Q37 59 29 42Q45 51 38 35Q17 36 34 56L52 60Z")}
      {shape("M45 72Q36 57 55 47L51 21 61 31 72 19 73 36 85 47 66 53 71 75Z")}
      {shape("M48 70 57 50 75 49 63 59 68 72Z",light)}{eye(67,40,4)}{eye(83,47)}
      {shape("M53 61H78Q79 75 66 80Q53 74 53 61","#a75a27")}{line("M52 61 78 60M65 60 68 55",gold,5)}{line("M48 75H31",white,5)}
    </>;
    case "eagle": return <>
      {line("M12 68 36 54 53 64 86 28M74 28H86V40",ice,3)}
      {shape("M46 40 13 22 22 42 11 39 31 56 20 55 44 72 35 83 62 75 55 60 82 47 73 44 88 31 65 37Z","#a65924")}
      {shape("M31 48Q35 22 57 28L72 35 58 50 60 65 48 57 39 64 41 51Z",white)}
      {shape("M55 40Q80 34 75 53L67 47 57 51Z",gold)}{eye(53,37,3)}{line("M43 32 55 36M22 35 31 44M31 50 38 55")}
    </>;
    case "beaver": return <>
      {shape("M62 82Q97 82 92 45Q86 27 73 37Q62 52 60 76Z","#6d3f25")}{line("M66 70 90 52M65 58 86 40M72 80 74 38M83 76 84 34","#3f2214",2)}
      {disc(26,28,9,enamel)}{disc(66,27,9,enamel)}{disc(26,28,4,"#6d3f25")}{disc(66,27,4,"#6d3f25")}
      {shape("M17 52Q17 22 46 22T75 52Q78 76 46 77T17 52Z")}
      {shape("M18 40Q46 27 74 39L75 48Q46 37 17 49Z","#e5473b")}{shape("M18 42 4 34 9 44 3 53 18 49Z","#c42f35")}{star(46,38,.85)}
      {eye(34,54,4.5)}{eye(58,54,4.5)}
      {shape("M29 65Q30 57 46 58T63 65Q60 76 46 75T29 65Z",light)}{shape("M39 57H53Q54 64 46 65T39 57Z",ink)}
      {shape("M39 71H53V84H39Z",white)}{line("M46 71V84")}
      {shape("M10 84H82V96H10Z","#cf8f4e")}{line("M18 88H42M52 92H74","#8a5327",2)}<ellipse cx="82" cy="90" rx="4" ry="6" fill="#ffdca6"/>
    </>;
    case "cheetah": return <>
      {line("M2 40H18M0 54H14M4 68H20",white,4)}
      {disc(29,25,10,enamel)}{disc(69,25,10,enamel)}{disc(29,26,5,ink)}{disc(69,26,5,ink)}
      {shape("M20 50Q20 21 49 21T78 50Q79 70 63 78L49 84 35 78Q19 70 20 50Z")}
      {[[40,30],[49,26],[58,30],[33,37],[65,37],[49,35],[26,48],[72,48],[27,59],[71,59]].map(([x,y])=><g key={x+"-"+y}>{disc(x,y,2.6,"#5b3010")}</g>)}
      {shape("M29 45 44 50 41 57 32 55ZM69 45 54 50 57 57 66 55Z","#fffbe2")}{eye(38,51.5,3)}{eye(60,51.5,3)}
      {line("M41 57Q36 66 41 74M57 57Q62 66 57 74",ink,3.4)}
      {shape("M37 67Q49 56 61 67Q59 78 49 79T37 67Z",light)}{shape("M43 60H55L49 67Z",ink)}{line("M49 67V72Q44 75 42 72M49 72Q54 75 56 72")}
      {shape("M80 40 64 70 75 68 66 94 93 60 81 62 90 41Z","#ffe75e")}
    </>;
    case "otter": return <>
      {disc(27,30,7,enamel)}{disc(68,30,7,enamel)}
      {shape("M18 49Q18 20 47 20T77 49Q78 71 47 72T18 49Z")}
      {shape("M27 56Q28 47 47 50T68 56Q68 70 47 70T27 56Z",light)}
      {disc(35,44,9,white)}{disc(60,44,9,white)}{eye(36,45,4)}{eye(59,45,4)}
      <g fill="none" stroke="#e5473b" strokeWidth="3"><circle cx="35" cy="44" r="10"/><circle cx="60" cy="44" r="10"/><path d="M45 43Q47.5 40 50 43"/></g>
      {shape("M41 52H54Q54 59 47.5 60T41 52Z",ink)}{line("M47.5 60V64Q42 67 39 64M47.5 64Q53 67 56 64M24 58 8 55M24 63 9 66M71 58 87 55M71 63 86 66")}
      {shape("M47 76Q28 66 9 72V93Q28 88 47 96Q67 88 86 93V72Q67 66 47 76Z","#2f7d6b")}
      {shape("M47 74Q30 66 14 70V88Q30 84 47 91Q65 84 81 88V70Q65 66 47 74Z",white)}{line("M47 74V91")}
      {line("M20 75Q30 73 41 78M20 81Q30 79 41 84M75 75Q65 73 54 78M75 81Q65 79 54 84","#8a7a5c",2)}
      {disc(12,82,6,enamel)}{disc(83,82,6,enamel)}
    </>;
    case "giraffe": return <>
      {shape("M37 50 32 98H71L62 50Z")}{shape("M36 66 44 62 47 70 39 74ZM54 58 61 60 62 68 55 67ZM51 74 62 76 60 86 50 83ZM35 80 43 80 42 90 34 90Z","#a5561d")}
      {line("M39 24 35 9M58 24 62 9","#a5561d",5)}{disc(35,8,4.5,"#5b3010")}{disc(62,8,4.5,"#5b3010")}
      {shape("M29 32 9 24Q9 39 30 41ZM68 32 88 24Q88 39 67 41Z")}
      {shape("M28 32Q31 19 48.5 19T69 32L65 53Q64 67 48.5 67T32 53Z")}
      {shape("M31 53Q33 45 48.5 46T66 53Q66 69 48.5 69T31 53Z",light)}{shape("M43 23 54 23 51 33 45 32Z","#a5561d")}
      {eye(38,38,4.5)}{eye(59,38,4.5)}{disc(43,54,1.8,ink)}{disc(54,54,1.8,ink)}{line("M41 61Q48.5 66 56 61")}
      {shape("M30 73H70V85H30Z","#24477e")}{disc(50,79,13,gold)}{disc(50,79,9.5,white)}{line("M50 72V79L56 82",ink,2.6)}{disc(50,79,1.8,"#e5473b")}
    </>;
    case "hound": return <>
      {shape("M30 34 16 4 45 24ZM66 34 80 4 51 24Z")}{shape("M30 29 22 13 39 25ZM66 29 74 13 57 25Z","#e07a8c")}
      {shape("M22 46Q24 22 48 22T74 46L68 64 56 82H40L28 64Z")}
      {shape("M48 24 55 46 60 70 48 80 36 70 41 46Z",light)}
      {shape("M27 42 43 47 41 53 31 51ZM69 42 53 47 55 53 65 51Z","#fff27a")}{line("M35 45V52M61 45V52",ink,3)}
      {line("M25 38 43 44M71 38 53 44",ink,3.4)}{line("M62 33 71 58","#ff8f8f",2.4)}
      {shape("M39 60H57Q58 69 48 70T39 60Z",ink)}{line("M48 70V75Q42 79 37 74M48 75Q54 79 59 74")}{shape("M41 76 44 83 46 77ZM55 76 52 83 50 77Z",white)}
      {shape("M22 82Q48 95 74 82L78 94Q48 106 18 94Z","#b62a3c")}{shape("M25 86 28 76 33 89ZM39 91 43 80 48 92ZM55 92 60 80 64 89ZM68 88 73 76 75 85Z","#dce7f2")}
      {star(48,95,.9)}
    </>;
    case "comet": return <>
      {line("M26 59 76 14M32 77 90 29M44 83 87 52","#b792ff",5)}
      {shape("M17 62Q17 41 38 36L81 19 61 46 84 41 53 74Q24 88 17 62",gold)}
      {shape("M20 62 18 39 34 45 48 31 54 47 68 50 58 60 58 72 39 76 28 71Z",light)}
      {shape("M21 47 30 49 23 54ZM42 44 47 37 50 47Z",pink)}{eye(31,60,4)}{eye(46,54,4)}
      {line("M37 64 41 65 43 61")}{star(70,35)}{star(65,69,.8)}{star(27,26,.7)}
    </>;
    default: return shopSkin(kind, enamel, light);
  }
}

// Each stage has its own horizon, backlit silhouette and fine light strokes.
type Stage = [sky:string, glow:string, silhouette:string, lights:string]
const stages: Record<string, Stage> = {
  ...SHOP_STAGES,
  challenger: ["#130c42","#c57bff","M0 56L50 79 100 49V100H0Z","M7 74L21 82M80 79L96 68"],
  grandmaster: ["#35092c","#ff6631","M0 30L20 72 100 54V100H0Z","M7 74L21 82M80 79L96 68"],
  master: ["#170c42","#e660db","M0 70L28 80 100 56V100H0Z","M7 74L21 82M80 79L96 68"],
  diamond: ["#201358","#618bff","M0 23L20 71 73 64 100 29V100H0Z","M7 74L21 82M80 79L96 68"],
  emerald: ["#0a324d","#8bf394","M0 0L18 34 0 29ZM100 14L85 42 100 38Z","M7 74L21 82M80 79L96 68"],
  platinum: ["#012741","#009aa7","M0 65L21 80 89 73 100 50V100H0Z","M7 74L21 82M80 79L96 68"],
  gold: ["#8c2436","#ffc541","M0 44Q28 81 100 48V100H0Z","M7 74L21 82M80 79L96 68"],
  silver: ["#141f54","#94cbff","M0 42L25 67 65 43 100 67V100H0Z","M7 74L21 82M80 79L96 68"],
  bronze: ["#362036","#ffba57","M0 64H10V34H18V61H28V45H40V80H100V100H0Z","M7 74L21 82M80 79L96 68"],
  cat:["#653235","#ffcf76","M0 0H100V9H0ZM0 17H28V56H0M74 0H100V60H74ZM0 72H100V100H0","M0 32H26M5 29V21H13V29M17 29V24H22V29M83 5V21M76 27L83 19 91 27ZM0 74H100M0 88H100"],
  fox:["#391875","#ff5498","M0 72V29H12V45H20V36H32V59H68V37H75V14H87V43H95V23H100V100H0","M3 35H9M3 41H9M79 20V36M84 20V36M90 50V63M0 70H100M0 77H100M0 89H100M50 65L0 96M50 65L25 100M50 65L86 100M50 65L100 84"],
  owl:["#211843","#ca89ed","M0 100V0H100V100H78V41A28 28 0 0 0 22 41V100Z","M17 94V41A33 33 0 0 1 83 41V94M0 29H16M0 51H16M84 29H100M84 51H100M6 17V26M11 14V26M89 36V48M94 33V48M0 77H100"],
  robot:["#14264b","#27dbdb","M0 0H28L15 23V62L38 100H0M100 0H72L85 23V62L62 100H100","M5 1V35L18 48M95 1V35L82 48M10 8V25M90 8V25M32 0V14L48 30M67 0V15L53 30M1 80H13L31 98M99 80H87L69 98"],
  panda:["#225277","#ffbd89","M0 64V32H15V48H22V28H32V65H70V38H78V21H89V44H100V100H0","M0 14H100M19 0V69M81 0V69M0 69H100M5 40H11M5 46H11M85 28V36M0 83H100"],
  bat:["#371562","#fa629b","M0 81V47L9 53 16 74 26 65 38 84 67 70 82 75 93 42 100 39V100H0","M5 18V33M11 12V28M17 18V24M83 18V24M89 12V28M95 18V33M0 86L20 80 31 91 42 86 66 91 87 80 100 85"],
  knight:["#473454","#ffa977","M0 86V21H8V29H14V21H22V72H69V39H82V14H89V22H96V14H100V100H0","M1 36H21M9 44V53M87 34H99M91 41V50M0 82H100M0 91H100"],
  wizard:["#20134e","#787afa","M0 100V0H100V100H90V49Q90 24 50 7Q10 24 10 49V100Z","M4 63Q0 24 50 4Q100 24 96 63M0 82H100M12 26L31 13 48 21 74 11 90 26M14 57L8 65 14 73 20 65Z"],
  mooncat:["#101949","#836bea","M0 100V50L17 71 27 56 44 83 70 62 75 70 91 39 100 57V100","M9 22L24 10 41 17M76 9L89 19 83 32M0 89Q38 77 100 89"],
  phoenix:["#821341","#ffba37","M0 100V62L22 80 8 46 44 84 71 71 98 41 85 78 100 69V100","M0 13L47 67 28 0M66 0L54 68 98 10M1 75L28 91M98 66L82 87"],
  lion:["#70203b","#ffc65c","M0 0H100V12H0M7 16H20V85H7M80 16H93V85H80M0 84H100V100H0","M0 15H24M76 15H100M13 22V78M87 22V78M0 83H100M0 92H100"],
  dragon:["#4b102a","#ff7330","M0 0H100V23L88 12 79 38 75 7 59 12 38 6 21 28 17 12 0 44M0 100V63L20 79 38 73 67 85 100 46V100","M0 77L25 86 9 91 44 98M100 60L79 84 93 80 70 99M8 40L16 31M86 39L92 23"],
  frog:["#145558","#88dc78","M0 100V67Q36 54 100 66V100M0 66Q12 33 5 12Q19 28 12 64M88 65Q82 37 100 22L94 64","M0 71H22M70 75H100M8 88H40M59 92H87M9 37L5 20M92 47L96 34"],
  penguin:["#3566af","#97f7f8","M0 67L14 26 29 49 50 25 64 49 82 16 100 69V100H0","M0 65H100M5 74H20M74 88H98M13 91H51M7 43L14 26 20 36M74 32L82 16 91 42"],
  tiger:["#96213b","#ffb455","M0 0H100V13H0M5 13H21V62L13 53 5 62M79 13H95V62L87 53 79 62M0 77H100V100H0","M0 14H100M13 21L18 32 13 43 8 32ZM87 21L92 32 87 43 82 32ZM0 79H100M0 92H100"],
  whale:["#61427f","#ff9973","M0 60H100V100H0M78 59L82 16H91L95 59M0 59V42H9V35H18V59","M74 28H98M83 21H90M0 67Q12 61 24 67T48 67T72 67T96 67M0 83Q12 77 24 83T48 83T72 83T96 83"],
  unicorn:["#24367a","#59efd5","M0 100V70L21 44 36 58 68 39 76 57 92 33 100 48V100","M0 38Q21 0 42 16T100 2M0 47Q21 9 42 25T100 11M0 78L20 59M78 68L94 44"],
  deer:["#193455","#76c4bd","M0 100V65L15 41 7 44 19 21 30 45 24 42 34 68 72 64 85 30 98 55 93 54 100 66V100","M0 78Q27 68 54 82T100 76M0 89Q31 79 55 91T100 86"],
  bee:["#994523","#ffdd68","M0 100V61L18 51 36 61V82L54 92 72 82V61L90 51 100 57V100","M0 18L18 8 36 18V39L18 49 0 39M73 17L90 7 100 13M73 17V38L90 48 100 42M0 61L18 51 36 61V82L18 92 0 82M72 61L90 51 100 57V82L90 92 72 82Z"],
  koala:["#25584c","#cee08b","M0 100L15 0H24L17 42 46 13 17 54 10 100M96 100L78 0H91L100 55V100","M11 69Q-2 43 14 52T11 69M84 22Q58 2 74 7T84 22M0 87L100 68"],
  raccoon:["#513752","#f6aa74","M0 0H100V100H78V16H25V100H0","M0 20H24M0 42H24M0 64H24M76 20H100M76 42H100M76 64H100M8 29H16M8 51H16M84 29H92M84 51H92M0 86H100"],
  octopus:["#127d99","#8adccc","M0 100V56Q23 87 8 30Q34 58 20 80L70 86Q99 62 84 36Q108 54 90 86L100 75V100","M0 15Q16 5 34 13T69 13T100 13M9 0L30 58M31 0L41 43M88 0L70 45"],
  shark:["#195977","#48cfe5","M0 100V67L27 83 63 74 87 53 100 57V100","M0 19Q20 11 40 19T80 19T120 19M0 26L37 2M50 0L0 42M98 4L47 48M4 91L55 78"],
  butterfly:["#8d2865","#ffc7ba","M0 0H15L28 24 61 16 32 30 0 25M100 100H79L69 80 34 86 76 72 100 80","M5 4L19 20 44 15M99 94L78 77 51 84M76 20Q65 3 86 12Q101 18 76 20"],
  astronaut:["#181842","#714ed6","M0 100V85Q51 54 100 73V100","M0 85Q51 54 100 73M0 90Q51 59 100 78M56 9L77 17 92 8M84 39L99 31"],
  duck:["#247787","#ffe28b","M0 68Q27 57 100 64V100H0M0 62L11 21 18 61M84 62L92 32 100 62","M0 69H100M0 78H25M66 88H100M8 93H39M12 50L9 33M90 48L93 39"],
  sheep:["#506894","#ffcf9b","M0 72Q24 47 57 70Q81 50 100 55V100H0","M0 78L100 64M0 85L100 71M12 65V93M88 53V84M3 25Q10 12 20 21T39 24"],
  mouse:["#44316e","#fe739e","M0 100V72L100 50V100","M0 79L100 57M0 90L100 68M10 77L16 87M30 73L36 83M70 64L76 74M90 59L96 69M3 32L31 26M61 21L97 12"],
  seal:["#377fbc","#caf8ff","M0 67L9 27 23 36 32 62 74 61 82 27 96 19 100 65V100H0","M0 65H100M5 45L9 27 23 36M81 32L96 19M0 84H29M67 90H100"],
  hedgehog:["#814535","#ffc361","M0 73L100 60V100H0M0 0H100V10H0","M5 19L28 14 32 33 9 38ZM75 16L93 22 87 41 69 35ZM0 79L100 66M0 91L100 78"],
  squirrel:["#74312e","#eda349","M0 0H100V13H0M0 64H100V100H0M0 13H12V66H0M88 13H100V66H88","M0 35H100M0 66H100M6 73H29V94H6ZM71 73H94V94H71ZM6 73L29 94M71 73L94 94"],
  eagle:["#3a4977","#ffa460","M0 100V45H11V74H19V55H32V80H65V61H76V33H86V53H94V23H100V100","M0 65L22 36 40 46 74 19 81 25 99 9M84 10L99 9 96 22M0 88H100"],
  "cat-1":["#7a3f22","#ffd27a","M0 0H100V9H0ZM0 17H24V56H0M78 0H100V60H78Z","M0 32H22M83 5V21M76 27L83 19 91 27"],
  "cat-2":["#0e4a4a","#a8f08a","M0 100V60L14 20 26 58 34 34 46 70 62 40 72 62 86 18 100 60V100Z","M0 78Q27 68 54 82T100 76"],
  "cat-3":["#1b2a6e","#86b8ff","M0 100V30H9V40H17V30H26V60H74V30H83V40H91V30H100V100Z","M4 50H22M4 62H22M78 50H96M78 62H96"],
  "cat-4":["#6a1440","#ffc03d","M0 0H18Q24 40 8 100H0ZM100 0H82Q76 40 92 100H100Z","M8 0Q14 44 3 96M92 0Q86 44 97 96"],
  beaver:["#1f5a4a","#ffc36b","M0 100V58L10 34 20 58 26 46 34 64H66L74 46 80 58 90 34 100 58V100Z","M0 71H22M72 71H100M4 80H18M80 82H96M10 34V22M90 34V22"],
  cheetah:["#8a2c1d","#ffc94a","M0 100V70L30 62 60 68 100 56V100ZM74 56V38H70L80 26 90 38H86V54Z","M0 20H34M58 12H100M0 34H18M70 24H100M0 88H30M66 86H100"],
  otter:["#1c5f86","#9be8e0","M0 62Q12 54 25 62T50 62T75 62T100 62V100H0Z","M0 68Q12 60 25 68T50 68T75 68T100 68M0 14H26V34H0M8 14V34M17 14V34M74 10H100V30H74M83 10V30M92 10V30"],
  giraffe:["#2c5d8f","#ffd47a","M0 100V80Q30 70 100 78V100ZM8 80V50Q-4 50 0 40Q10 30 24 40Q28 50 14 50V80Z","M72 14A13 13 0 1 0 98 14M85 14V4M85 14L93 19M0 86H100"],
  hound:["#2a1240","#ff5f7e","M0 100V46L14 60 20 40 30 66H70L80 40 86 60 100 46V100Z","M4 20 18 30M96 20 82 30M10 8 22 20M90 8 78 20M0 82H20M80 82H100"],
  comet:["#31215c","#ac57fb","M0 100V78L100 26V44L30 100","M0 46L72 0M0 62L95 0M26 100L100 52M62 100L100 75"],
}

function atmosphere(kind:string) {
  switch(kind) {
    case "octopus": case "shark": return <g fill="none" stroke="#cdffff" opacity=".75">
      <circle cx="14" cy="24" r="5"/><circle cx="21" cy="15" r="2"/>
      <circle cx="83" cy="36" r="4"/><circle cx="90" cy="24" r="2"/>
      <path d="M10 0H27L52 99ZM37 0H51L58 67Z" fill={ice} opacity=".28"/>
    </g>
    case "wizard": case "mooncat": case "astronaut": case "comet":
      return <>{star(14,18,.55)}{star(87,21,.45)}{star(12,71,.4)}{star(73,10,.35)}
        <ellipse cx="47" cy="46" rx="58" ry="26" transform="rotate(-37 47 46)" fill="none" stroke={white} opacity=".45"/>
      </>
    case "dragon": case "phoenix": return <path fill={gold} d="M6 68Q3 52 14 42L10 61 20 54 14 72ZM90 86L88 69 98 53 96 78ZM26 23L21 11 28 17ZM72 30L76 16 78 24Z"/>
    case "butterfly": case "bee": case "frog":
      return [ [13,16],[87,73],[18,85],[72,11] ].map(([x,y])=><g key={x} transform={`translate(${x} ${y})`}>
        {[0,72,144,216,288].map(a=><ellipse key={a} cy="-4" rx="3" ry="5" transform={`rotate(${a})`} fill="#ffcede"/>)}
        <circle r="2.5" fill={gold}/>
      </g>)
    case "fox": case "deer": case "penguin": case "eagle": case "unicorn":
      return <circle cx={kind==="deer"?73:33} cy="26" r="17" fill={white} opacity=".66"/>
    default: return <path d="M8 0H25L59 100H55ZM32 0H39L61 86Z" fill={white} opacity=".12"/>
  }
}

// Position the original facial features independently of the larger poses.
const poses: Record<string,string> = {
  ...SHOP_POSES,
  giraffe:"translate(2 9) scale(.96)", fox:"translate(1 -3) scale(.85) rotate(-7 50 50)", lion:"translate(11 1) scale(.78)",
  panda:"translate(8 -5) scale(.84)", robot:"translate(17 19) scale(.66)",
  dragon:"translate(-3 0) scale(.9)", bat:"translate(-7 -5) scale(1.13) rotate(-10 50 50)",
  tiger:"translate(1 -4) scale(.88)", deer:"translate(5 -5) scale(.88)",
  mouse:"translate(12 -5) scale(.92) rotate(-9 50 50)", unicorn:"translate(-3 -3) scale(.94)",
  knight:"translate(1 0) scale(.94)", wizard:"translate(1 -2) scale(.96)",
}

function costume(kind:string, paint:string) {
  const p = (d:string, fill=paint) => <path d={d} fill={fill}/>
  const trim = (d:string, stroke=gold, width=2) => <path d={d} stroke={stroke} strokeWidth={width} fill="none"/>
  switch(kind){
    case "hedgehog": return <>
      {p("M20 92L27 63 61 57 73 85 61 90 43 85 32 94Z","#743c25")}
      {p("M31 70Q42 95 67 81L65 73Z",white)}
      {trim("M24 83L33 90M61 86L70 83",gold,4)}
    </>
    case "comet": return <>
      {trim("M48 65Q94 58 87 29T70 23",white,6)}
      {p("M29 65L57 45 73 58 63 71 43 76 31 88 17 84Z","#7e60ec")}
      {p("M23 76Q8 78 14 87T34 82Z",white)}
      {p("M53 67Q64 65 60 77T46 80Z",white)}
    </>
    case "fox": return <>
      {p("M56 85Q95 78 78 32Q109 51 89 82L67 99Z")}
      {p("M78 32Q99 45 96 64L86 56 83 65Z",white)}
      {p("M5 98L18 72 36 59 57 54 74 66 89 99Z","#242553")}
      {p("M12 98L24 74 45 90 67 64 76 99Z","#454698")}
      {trim("M7 94L22 76 44 93 68 69 83 96",ice,3)}
      {p("M16 55L44 67 74 51 62 74 43 83 24 70Z","#fd427b")}
      {trim("M27 69L42 76 58 70",white)}
    </>
    case "robot": return <>
      {p("M23 49L32 22 46 15H58L73 25 79 54 68 84 51 94 29 81Z","#344c70")}
      {p("M31 26L33 10 49 16 67 9 69 28 53 37Z")}
      {p("M37 19L50 23 63 17 58 26 48 29 39 26Z",ink)}
      {trim("M41 23L49 26 58 22",ice)}
      {[1,-1].map(dir=><g key={dir} transform={dir<0?"translate(100) scale(-1 1)":undefined}>
        {p("M9 28L28 21 31 42 18 65 4 55Z")}
        {p("M6 60L21 53 28 75 18 90 5 82Z","#6181a1")}
        {trim("M8 47L16 52 23 36M11 69L18 66",ice,3)}
        {p("M27 100L31 76 47 83 44 100Z")}
      </g>)}
    </>
    case "panda": return <>
      {p("M12 88Q10 61 32 51H67Q88 55 89 88Z","#273658")}
      {p("M24 59L42 78 51 89 72 57 66 82 37 89Z","#57769d")}
      {p("M0 80H100V100H0Z","#a3543b")}
      {p("M13 65H63L71 90H22Z","#839db7")}
      {trim("M15 67H61L68 87",white)}
      {star(41,78,.8)}
      {p("M74 70H90L88 85H76Z",white)}{trim("M76 75H89","#df6746",4)}
    </>
    case "lion": return <>
      {p("M5 100L17 60 44 48 82 61 96 100Z","#8b2542")}
      {p("M20 100L29 57 50 72 73 57 81 100Z","#284270")}
      {[1,-1].map(dir=><g key={dir} transform={dir<0?"translate(100) scale(-1 1)":undefined}>
        {p("M3 82L10 63 26 56 36 69 26 87Z")}
        {trim("M7 77L24 81 32 68",white)}
        {trim("M26 86L50 97",gold,4)}
      </g>)}
      {p("M37 74L50 68 63 74 50 90Z",gold)}{p("M43 76L50 72 57 76 50 84Z","#d72650")}
    </>
    case "dragon": return <>
      {p("M43 62Q76 41 98 11L88 42 96 59 78 54 74 74Z","#841540")}
      {trim("M57 60L91 24 78 54","#ff9260",3)}
      {p("M38 61Q46 87 75 74L94 62Q90 91 60 93L33 85 16 93 25 75Z")}
      {p("M45 68Q62 89 84 75Q66 99 40 82Z",gold)}
      {p("M55 75Q82 60 76 88L81 95 59 94 66 82 55 85Z")}
      {trim("M63 93L66 89M70 93L72 89",white)}
    </>
    case "knight": return <>
      {p("M0 96L12 55 38 51 76 54 100 86V100Z","#a51c43")}
      {p("M23 97L28 61 59 51 83 72 73 99Z","#46547a")}
      {p("M43 71L61 61 69 76 54 96 29 84Z")}
      {trim("M35 80L53 88 65 74",white,3)}
      {p("M65 58L77 59 86 73 73 82 63 76Z","#7c90ad")}
    </>
    case "wizard": return <>
      {p("M4 100Q30 80 24 44L53 62 86 45 73 69 98 96 65 89 62 100Z","#462b89")}
      {p("M12 99L29 59 51 68 72 55 87 100Z")}
      {trim("M16 95L31 67 47 97 69 66 82 96",gold,3)}
      {star(68,86,.7)}
    </>
    case "bat": return <>
      {p("M32 64Q34 90 15 91L35 98 52 80 75 94 67 60Z","#7134a9")}
      {p("M37 68L44 92 49 85 56 93 62 66Z","#b170ef")}
      {trim("M37 69L49 83 61 68",ice)}
    </>
    case "tiger": return <>
      {p("M5 100L12 67 34 56 67 58 81 88 93 99Z","#203359")}
      {p("M17 65L36 59 52 65 68 57 48 94Z",white)}
      {p("M36 68L48 64 44 72 52 88 46 96 38 81 41 73Z","#f94e45")}
      {trim("M16 72L27 74 21 80 40 98M64 72L60 83 48 97","#5880b8")}
      {p("M59 78Q75 64 80 75T68 89L58 88Z")}
    </>
    case "unicorn": return <>
      {p("M42 72Q53 49 89 62L101 88 81 96 60 87 49 104 27 97 19 79 8 84 13 70Z","#e6ffff")}
      {p("M52 62Q77 60 95 19L89 43 98 38Q90 68 64 76Z")}
      {trim("M67 68Q79 63 90 48M34 79L43 90 55 77","#8565dd",3)}
      {p("M9 79L19 77 17 88 7 90Z",gold)}
    </>
    case "deer": return <>
      {p("M22 100Q18 72 39 56L60 55Q102 55 93 100Z")}
      {p("M31 70Q41 98 58 96L64 69Z",white)}
      {p("M54 62Q73 64 94 47L89 62 97 69 60 73Z","#e8395b")}
      {trim("M72 76L75 78M81 84L84 86M70 90L72 91",white,4)}
    </>
    case "mouse": return <>
      {p("M6 78Q27 72 38 50L62 52 61 75 87 79 81 91 49 82 27 96 12 91 31 81Z","#803d98")}
      {p("M22 72L37 45 66 47 55 77 34 85Z","#39b9d2")}
      {p("M49 64L75 60Q87 65 76 72L53 77Z")}
      {trim("M10 91L24 94M80 88L86 80",ice,4)}
    </>
  }
}

// Effects drawn around the picture. They only move with transforms and
// opacity, and stand still when the system asks for reduced motion.
const STAR = "M0-6 1.6-1.6 6 0 1.6 1.6 0 6-1.6 1.6-6 0-1.6-1.6Z";
const FLAME = "M0 0C-7-5-6-12-1-19 0-13 5-13 5-6 5-3 3 0 0 0Z";
const LEAF = "M0 0C1-7 7-10 13-9 12-3 7 2 0 0Z";
const PETAL = "M0 0C-5-4-4-9 0-11 4-9 5-4 0 0Z";
const delay = (seconds: number) => ({ animationDelay: `${-seconds}s` });

function Stars({ tone, light, count = 3 }: { tone: string; light: string; count?: number }) {
  return <g className="fx-orbit">{Array.from({ length: count }, (_, i) => <g key={i} transform={`rotate(${i * 360 / count} 50 50)`}>
    <path d="M50-6A56 56 0 0 0 15 6" fill="none" stroke={tone} strokeWidth="2.4" strokeLinecap="round" opacity=".7"/>
    <path transform="translate(50 -6) scale(1.25)" d={STAR} fill={light}/></g>)}</g>;
}
function Flames({ tone, light }: { tone: string; light: string }) {
  return <>{[[4,20,-10],[1,48,-16],[3,78,-20],[96,20,10],[99,48,16],[97,78,20],[16,1,-6],[34,-1,-3],[66,-1,3],[84,1,6]].map(([x, y, turn], i) =>
    <g key={i} transform={`translate(${x} ${y + 6}) rotate(${turn}) scale(${i % 2 ? 1 : .8})`}><g className="fx-flame" style={delay(i * .23)}>
      <path d={FLAME} fill={tone}/><path transform="scale(.5)" d={FLAME} fill={light}/></g></g>)}</>;
}
function Wings({ tone, light }: { tone: string; light: string }) {
  return <>{[1, -1].map(side => <g key={side} transform={side < 0 ? "translate(100 0) scale(-1 1)" : undefined}><g className="fx-wing">
    <path d="M6 70C-8 66-15 52-17 26-11 32-8 33-4 32-8 24-8 17-6 8 0 20 4 28 8 34Z" fill={tone} stroke={ink} strokeWidth="1.4"/>
    <path d="M6 62C-4 58-9 48-11 38M7 52C1 48-2 40-3 32M8 42C5 38 2 30 0 24" fill="none" stroke={light} strokeWidth="2"/></g></g>)}</>;
}
function Dots({ tone, light, rise }: { tone: string; light: string; rise: boolean }) {
  return <>{[[6,88,3],[24,99,2],[92,92,3.6],[76,100,2.2],[2,58,2.4],[98,52,2]].map(([x, y, r], i) =>
    <g key={i} className={rise ? "fx-rise" : "fx-twinkle"} style={delay(i * .7)}>
      <circle cx={x} cy={y} r={r + 1} fill={rise ? "none" : tone} stroke={rise ? light : "none"} strokeWidth="1.4" opacity={rise ? 1 : .55}/>
      <circle cx={x - (rise ? r / 3 : 0)} cy={y - (rise ? r / 3 : 0)} r={rise ? r / 3 : r * .7} fill={light}/></g>)}</>;
}
function Drift({ shape, tone, light }: { shape: string; tone: string; light: string }) {
  return <>{[[8,6,20],[30,-3,70],[95,10,140],[72,-2,200],[2,46,260],[99,58,320],[90,96,30],[14,97,110]].map(([x, y, turn], i) =>
    <g key={i} transform={`translate(${x} ${y})`}><g className="fx-drift" style={delay(i * .8)}>
      <path transform={`rotate(${turn}) scale(${i % 2 ? .8 : 1})`} d={shape} fill={i % 3 ? tone : light} stroke={ink} strokeWidth=".6"/></g></g>)}</>;
}
const PAGE = "M-7-8H4L8-4V8H-7ZM4-8V-4H8M-4-2H4M-4 1.5H4M-4 5H1";
// An open book under the picture, its pages turning.
function OpenBook({ tone, light }: { tone: string; light: string }) {
  return <g transform="translate(50 97)" stroke={ink} strokeLinejoin="round">
    <path d="M0 11C-12 4-26 4-40 8V-8C-26-12-12-11 0-4 12-11 26-12 40-8V8C26 4 12 4 0 11Z" fill={tone} strokeWidth="1.8"/>
    <path d="M0 7C-11 0-23 0-36 3V-12C-23-15-11-14 0-7 11-14 23-15 36-12V3C23 0 11 0 0 7Z" fill={light} strokeWidth="1.5"/>
    <path d="M0-7V7M-29-8C-22-9-14-8-7-5M-29-3C-22-4-14-3-7 0M29-8C22-9 14-8 7-5M29-3C22-4 14-3 7 0" fill="none" stroke="#8a7a5c" strokeWidth="1.3"/>
    <g className="fx-sway"><path d="M0-7C6-18 16-22 27-21 22-13 14-7 0 5Z" fill="#fffdf3" strokeWidth="1.3"/></g></g>;
}
function Vine({ tone, light }: { tone: string; light: string }) {
  return <>{[[4,4,0],[96,4,90],[96,96,180],[4,96,270]].map(([x, y, turn], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`}>
    <path d="M0 34C-5 20-3 4 6-2 14-5 24-3 34 0" fill="none" stroke={tone} strokeWidth="3" strokeLinecap="round"/>
    <g className="fx-sway" style={delay(i * .6)}>{[[-3,26,200],[-3,14,230],[2,3,280],[14,-3,330],[26,-2,350]].map(([a, b, r], j) =>
      <path key={j} transform={`translate(${a} ${b}) rotate(${r}) scale(.85)`} d={LEAF} fill={j % 2 ? light : tone} stroke={ink} strokeWidth=".8"/>)}</g></g>)}</>;
}
function Ice({ tone, light }: { tone: string; light: string }) {
  return <>{[0, 90, 180, 270].map((turn, i) => <g key={turn} transform={`rotate(${turn} 50 50)`}>
    <path d="M2 30-5 16 2 10-6-6 10 2 16-5 30 2 16 8 8 16Z" fill={tone} stroke={ink} strokeWidth="1"/>
    <path d="M-6-6 8 16M2 10 16 8" stroke={light} strokeWidth="1.5"/>
    <g className="fx-twinkle" style={delay(i * .8)}><path transform="translate(4 -1) scale(1.05)" d={STAR} fill={light}/></g></g>)}</>;
}
function Bolts({ tone, light }: { tone: string; light: string }) {
  return <>{["M6-4-4 16 4 16-6 38", "M94-4 104 16 96 16 106 38", "M-3 62 7 74 0 78 10 102", "M103 62 93 74 100 78 90 102"].map((path, i) =>
    <g key={i} className="fx-bolt" style={delay(i * .55)}><path d={path} fill="none" stroke={tone} strokeWidth="5" strokeLinejoin="round"/>
      <path d={path} fill="none" stroke={light} strokeWidth="2" strokeLinejoin="round"/></g>)}</>;
}
function Rays({ tone, light }: { tone: string; light: string }) {
  return <g className="fx-orbit">{Array.from({ length: 20 }, (_, i) =>
    <path key={i} transform={`rotate(${i * 18} 50 50)`} d="M46 0 50-18 54 0Z" fill={i % 2 ? tone : light} opacity={i % 2 ? 1 : .8}/>)}
    <circle cx="50" cy="50" r="54" fill="none" stroke={tone} strokeWidth="3"/></g>;
}
function Halo({ tone, light }: { tone: string; light: string }) {
  return <g className="fx-orbit"><circle cx="50" cy="50" r="59" fill="none" stroke={tone} strokeWidth="7" strokeDasharray="100 22 40 24" opacity=".85"/>
    <circle cx="50" cy="50" r="55" fill="none" stroke={light} strokeWidth="3" strokeDasharray="60 36 22 55"/></g>;
}
function Waves({ tone, light }: { tone: string; light: string }) {
  return <g className="fx-sway"><path d="M-6 84Q6 74 18 84T42 84 66 84 90 84 106 82V94Q100 105 88 104H12Q-2 104-6 94Z" fill={tone} opacity=".88"/>
    <path d="M-6 88Q6 79 18 88T42 88 66 88 90 88 106 87" fill="none" stroke={light} strokeWidth="2.6"/>
    <path d="M-4 18Q-9 8 2 0T26-4M104 18Q109 8 98 0T74-4" fill="none" stroke={tone} strokeWidth="4" strokeLinecap="round"/></g>;
}
function LeafWind({ tone, light }: { tone: string; light: string }) {
  return <g className="fx-orbit"><path d="M50-9A59 59 0 0 1 109 50M50 109A59 59 0 0 1-9 50" fill="none" stroke={light} strokeWidth="2.6" strokeLinecap="round" opacity=".7"/>
    {Array.from({ length: 12 }, (_, i) => <g key={i} transform={`rotate(${i * 30} 50 50) translate(50 ${i % 2 ? -7 : -11}) rotate(8) scale(${i % 2 ? 1.25 : 1.75})`}>
      <path d={LEAF} fill={i % 3 ? tone : light} stroke={ink} strokeWidth=".9"/><path d="M1-1 10-7" stroke={i % 3 ? light : tone} strokeWidth="1"/></g>)}</g>;
}
function Paws({ tone, light }: { tone: string; light: string }) {
  return <>{[[-3,88,0],[4,62,0],[-3,36,0],[6,8,30],[30,-3,90],[56,4,90],[82,-3,90],[102,18,180],[96,44,180],[103,70,180]].map(([x, y, turn], i) =>
    <g key={i} transform={`translate(${x} ${y}) rotate(${turn}) scale(1.15)`}><g className="fx-twinkle" style={delay(-i * .28)} fill={tone} stroke={ink} strokeWidth=".9">
      <path d="M0-1C4-1 6 3 5 5.5 4 8-4 8-5 5.5-6 3-4-1 0-1Z"/>
      <ellipse cx="-6" cy="-1.5" rx="2" ry="2.7"/><ellipse cx="-2.3" cy="-5" rx="2" ry="2.8"/><ellipse cx="2.3" cy="-5" rx="2" ry="2.8"/><ellipse cx="6" cy="-1.5" rx="2" ry="2.7"/>
      <ellipse cy="3" rx="2.4" ry="1.6" fill={light} stroke="none"/></g></g>)}</>;
}
// Ears, a tail and a crown: the frame itself turns into the cat.
function KingTail({ tone, light }: { tone: string; light: string }) {
  return <><Rays tone={tone} light={light}/>
    <g className="fx-sway"><path d="M92 92C118 96 122 72 110 60 104 52 110 44 117 46" fill="none" stroke={ink} strokeWidth="12" strokeLinecap="round"/>
      <path d="M92 92C118 96 122 72 110 60 104 52 110 44 117 46" fill="none" stroke="#fffaea" strokeWidth="8.4" strokeLinecap="round"/>
      <path d="M108 54Q108 45 117 46" fill="none" stroke="#4fb865" strokeWidth="8.4" strokeLinecap="round"/></g>
    {[1, -1].map(side => <g key={side} transform={side < 0 ? "translate(100 0) scale(-1 1)" : undefined}>
      <path d="M0 26C-6 4-5-12 1-22 13-20 30-10 38 6Z" fill="#4fb865" stroke={ink} strokeWidth="2" strokeLinejoin="round"/>
      <path d="M6 12C2 2 2-7 5-13 13-10 21-5 27 4Z" fill="#ffc4c0"/></g>)}</>;
}
// The rewards of each mode (V2.33).
// Two training posts with pegs, bound with rope.
function Posts({ tone, light }: { tone: string; light: string }) {
  return <>{[1, -1].map(side => <g key={side} transform={side < 0 ? "translate(100 0) scale(-1 1)" : undefined} stroke={ink} strokeLinejoin="round">
    <g className="fx-sway">{[[18, -12], [46, 10], [72, -8]].map(([y, turn]) => <g key={y} transform={`translate(-4 ${y}) rotate(${turn})`}>
      <path d="M0-4H-17Q-20 0-17 4H0Z" fill={light} strokeWidth="1.4"/><path d="M-6-4V4" stroke="#8a5327" strokeWidth="1.4"/></g>)}</g>
    <path d="M-8-9H7V108H-8Z" fill={tone} strokeWidth="1.8"/><path d="M-4-4V30M2 12V52M-4 60V100M2 78V102" stroke="#8a5327" strokeWidth="1.3"/>
    <ellipse cx="-.5" cy="-9" rx="7.5" ry="3.2" fill={light} strokeWidth="1.5"/>
    {[2, 88].map(y => <path key={y} d={`M-9 ${y}H8V${y + 9}H-9ZM-9 ${y + 3}H8M-9 ${y + 6}H8`} fill="#d8473a" strokeWidth="1.1"/>)}</g>)}
    <path d="M7 98H93" stroke={ink} strokeWidth="9"/><path d="M7 98H93" stroke={tone} strokeWidth="6"/><path d="M14 97H42M56 99H86" stroke={light} strokeWidth="1.2"/>
    {[[-14, 32], [114, 60], [112, 4], [-12, 88]].map(([x, y], i) => <g key={x} className="fx-twinkle" style={delay(i * .6)}><path transform={`translate(${x} ${y})`} d={STAR} fill={gold}/></g>)}</>;
}
// Comic-book impact lines, with a hit going off in each corner.
function Impact({ tone, light }: { tone: string; light: string }) {
  return <>{Array.from({ length: 24 }, (_, i) => <path key={i} transform={`rotate(${i * 15} 50 50)`} fill={i % 2 ? light : tone} stroke={ink} strokeWidth=".8"
    d={i % 3 ? "M46 2 50-12 54 2Z" : "M45 2 50-19 55 2Z"}/>)}</>;
}
function Hits({ tone, light }: { tone: string; light: string }) {
  return <>{[[2, 4, 1.15], [99, 12, .85], [97, 97, 1.15], [3, 92, .85]].map(([x, y, size], i) => <g key={i} transform={`translate(${x} ${y}) scale(${size})`}>
    <g className="fx-flame" style={delay(i * .4)}><path d="M0-14 3-5 12-9 7-1 15 4 5 5 6 14 0 7-7 13-5 4-15 3-7-2-11-10-3-5Z" fill={tone} stroke={ink} strokeWidth="1.2"/>
      <path transform="scale(.5)" d="M0-14 3-5 12-9 7-1 15 4 5 5 6 14 0 7-7 13-5 4-15 3-7-2-11-10-3-5Z" fill={light}/></g></g>)}</>;
}
// A stopwatch: the ticks stay put, the hand goes round.
function Stopwatch({ tone, light }: { tone: string; light: string }) {
  return <><g stroke={ink} strokeWidth="1.5"><path d="M44-14H56V-7H44Z" fill={tone}/><path d="M40-20H60V-13H40Z" fill={light}/><path d="M88-8 97 1 91 7 82-2Z" fill={tone}/></g>
    <circle cx="50" cy="50" r="62" fill={ink}/><circle cx="50" cy="50" r="60" fill="none" stroke={tone} strokeWidth="4"/>
    {Array.from({ length: 24 }, (_, i) => <path key={i} transform={`rotate(${i * 15} 50 50)`} d={i % 6 ? "M50-7V-2" : "M50-7V3"} stroke={light} strokeWidth={i % 6 ? 1.8 : 3.4}/>)}
    <g className="fx-orbit"><path d="M50-10A60 60 0 0 1 106 29" fill="none" stroke="#ff6a4d" strokeWidth="4.5" strokeLinecap="round"/><circle cx="50" cy="-10" r="4.5" fill="#ff6a4d" stroke={ink} strokeWidth="1.4"/></g></>;
}
const MODE_GEMS = ["#ffcf55", "#ff9a4a", "#5fd4ff", "#6fdc8c", "#ff7fb4", "#c08bff"];
// One gem for each of the six modes, on a turning hexagram.
function Hexagram({ tone, light }: { tone: string; light: string }) {
  return <g className="fx-orbit" fill="none" strokeLinejoin="round"><path d="M50-17 108 83.5H-8ZM50 117-8 16.5H108Z" stroke={ink} strokeWidth="7"/>
    <path d="M50-17 108 83.5H-8ZM50 117-8 16.5H108Z" stroke={tone} strokeWidth="4.2"/><path d="M50-17 108 83.5H-8ZM50 117-8 16.5H108Z" stroke={light} strokeWidth="1.3"/></g>;
}
function ModeGems() {
  return <>{MODE_GEMS.map((fill, i) => { const turn = i * 60 - 60; return <g key={fill} transform={`rotate(${turn} 50 50) translate(50 -7) rotate(${-turn})`}>
    <path d="M0-9.5 8.2-4.700V4.700L0 9.5-8.2 4.700V-4.700Z" fill={fill} stroke={ink} strokeWidth="1.8"/><path d="M0-6 5-3 0 0-5-3Z" fill="#fff" opacity=".75"/>
    <g className="fx-twinkle" style={delay(i * .37)}><path transform="translate(4 -5) scale(.7)" d={STAR} fill="#fff"/></g></g>; })}</>;
}
// The hardest goals (V2.35): snowy peaks over the picture and six sockets, one
// gem lit for each mode. The sun comes up behind them when all six are.
function Peaks({ tone, light, full }: { tone: string; light: string; full: boolean }) {
  return <>{full && <g className="fx-orbit"><circle cx="50" cy="50" r="68" fill={tone} opacity=".4"/>
    {Array.from({ length: 20 }, (_, i) => <path key={i} transform={`rotate(${i * 18} 50 50)`} d={i % 2 ? "M43-10 50-26 57-10Z" : "M42-10 50-36 58-10Z"} fill={i % 2 ? light : tone} stroke={ink} strokeWidth="1"/>)}</g>}<g stroke={ink} strokeWidth="1.8" strokeLinejoin="round">
    <path d="M-12 22 12-13 26 6 36-6 50-30 64-6 74 6 88-13 112 22Z" fill="#4a68a8"/>
    <path d="M50-30 64-6 57-8 53-2 48-9 43-3 36-6ZM12-13 21-1 15-2 11 3 6-1 3 0ZM88-13 97 0 92-2 88 3 83-2 79-1Z" fill="#f7fbff" strokeWidth="1.3"/>
    <path d="M50-25V-9M12-9V1M88-9V1" fill="none" stroke="#b9cdf0" strokeWidth="1.3"/></g></>;
}
const SOCKETS = [[-3, 26], [103, 26], [-5, 55], [105, 55], [-3, 84], [103, 84]];
function SummitGems({ tone, light, gems }: { tone: string; light: string; gems: string }) {
  return <><g stroke={ink} strokeLinejoin="round">
    {[1, -1].map(side => <path key={side} transform={side < 0 ? "translate(100 0) scale(-1 1)" : undefined} d="M3 10-7 20V92L4 103H22L16 96H7L2 90V24L8 16Z" fill={tone} strokeWidth="1.8"/>)}
    <path d="M22 97H78L72 107H28Z" fill={tone} strokeWidth="1.8"/><path d="M30 100H70" stroke={light} strokeWidth="1.8"/></g>
    {MODE_GEMS.map((fill, i) => { const lit = gems[i] === "1", [x, y] = SOCKETS[i]; return <g key={fill} transform={`translate(${x} ${y})`}>
      <path d="M0-12 9.5-6V6L0 12-9.5 6V-6Z" fill={light} stroke={ink} strokeWidth="1.8"/>
      <path d="M0-8.5 6.5-4.2V4.2L0 8.5-6.5 4.2V-4.2Z" fill={lit ? fill : "#26324c"} stroke={ink} strokeWidth="1.3"/>
      {lit && <><path d="M0-6 4-3 0 0-4-3Z" fill="#fff" opacity=".8"/><g className="fx-twinkle" style={delay(i * .37)}><path transform="translate(4 -6) scale(.85)" d={STAR} fill="#fff"/></g></>}</g>; })}</>;
}
const CROWN = <path d="M32 3 28-15 40-7 50-20 60-7 72-15 68 3Z" fill={gold} stroke={ink} strokeWidth="1.8" strokeLinejoin="round"/>;

const layers = (behind: ReactNode, front: ReactNode) => ({ behind, front });
function effects(frame: string, tone: string, light: string, gems = "") {
  const color = { tone, light };
  switch (frame) {
    case "frame-rank-gold": return layers(<Rays {...color}/>, null);
    case "frame-rank-platinum": return layers(null, <Waves {...color}/>);
    case "frame-rank-emerald": return layers(null, <Vine {...color}/>);
    case "frame-rank-diamond": return layers(null, <Ice {...color}/>);
    case "frame-rank-master": return layers(<Halo {...color}/>, <Stars {...color}/>);
    case "frame-rank-grandmaster": return layers(<Flames {...color}/>, <Dots {...color} rise={false}/>);
    case "frame-rank-challenger": return layers(<><Rays tone="#7a4bd8" light={tone}/><Wings {...color}/></>, CROWN);
    case "frame-sakura": return layers(null, <Drift shape={PETAL} {...color}/>);
    case "frame-neon": return layers(null, <g className="fx-bolt" fill="none"><rect x="-3" y="-3" width="106" height="106" rx="19" stroke={light} strokeWidth="2.4" strokeDasharray="42 12"/>
      <rect x="-6.5" y="-6.5" width="113" height="113" rx="22" stroke={tone} strokeWidth="2" strokeDasharray="20 16"/></g>);
    case "frame-thunder": return layers(null, <Bolts {...color}/>);
    case "frame-ghost": return layers(<Flames {...color}/>, null);
    case "frame-halo": return layers(<Halo {...color}/>, <Dots {...color} rise={false}/>);
    case "frame-comet": return layers(null, <Stars {...color} count={2}/>);
    case "frame-set-office": return layers(null, <Drift shape="M-5-6H3L6-3V6H-5Z" {...color}/>);
    case "frame-set-forest": return layers(null, <><Vine tone={tone} light="#8fd45c"/><Dots tone="#d8ff5e" light={light} rise={false}/></>);
    case "frame-set-ocean": return layers(null, <><Waves {...color}/><Dots {...color} rise/></>);
    case "frame-set-night": return layers(<Halo {...color}/>, <><path d="M6-9A15 15 0 1 0 20 9 12 12 0 0 1 6-9Z" fill={light} stroke={ink} strokeWidth="1.2"/><Dots {...color} rise={false}/></>);
    case "frame-set-aurora": return layers(<><Halo {...color}/><Wings {...color}/></>, <Dots {...color} rise={false}/>);
    case "frame-dummy": return layers(null, <Posts {...color}/>);
    case "frame-spark": return layers(<Impact {...color}/>, <Hits {...color}/>);
    case "frame-countdown": return layers(<Stopwatch {...color}/>, null);
    case "frame-summit": return layers(<Peaks {...color} full={!!gems && !gems.includes("0")}/>, <SummitGems {...color} gems={gems}/>);
    case "frame-hex": return layers(<Hexagram {...color}/>, <ModeGems/>);
    case "frame-reader": return layers(<Halo tone={tone} light={light}/>, <><Drift shape={PAGE} tone="#ffe7a8" light={light}/><OpenBook tone={tone} light={light}/></>);
    case "frame-cat-leaf": return layers(<LeafWind {...color}/>, null);
    case "frame-cat-paw": return layers(null, <Paws {...color}/>);
    case "frame-cat-king": return layers(<KingTail {...color}/>, <g transform="translate(22 3) scale(.56)">{CROWN}</g>);
    default: return shopFrame(frame) ?? layers(null, null);
  }
}

// Whether a frame draws outside the picture, so a layout can keep room for it.
export function frameSpills(frame = "") {
  const { behind, front } = effects(frame, "", "");
  return frame.startsWith("frame-boss-") || frame === "frame-king-ink" || !!behind || !!front;
}

// The player's boss wins, which set the grade of every boss frame on screen.
export const TrophyContext = createContext<Progress["trophies"]>(undefined);

// Which gems of 登峰寶石框 the player has lit.
export const SummitContext = createContext("");

type Props = { inline?: boolean; id?: string; size?: number; label?: string; locked?: boolean; frame?: string; tier?: FrameTier };
export const AvatarSkin = memo(function AvatarSkin({ id, size = 56, label, locked = false, frame, inline, tier: shown }: Props) {
  const won = frameTier(useContext(TrophyContext), frame);
  const tier = frame === "frame-king-ink" ? 3 : shown ?? won;
  const gems = useContext(SummitContext);
  const uid = useId();
  const king = KING_BY_ID.get(id?.startsWith("avatar-king-") ? id.slice(12) : "");
  // A special edition shares the colours of the avatar it is made from.
  const base = SKINS[(id ?? "").replace(/-sp$/, "")];
  const skin = king ? { ...SKINS["avatar-hound"], bg: king.deep, face: white, accent: king.color } : base ?? SKINS["avatar-matcha"];
  const item = COLLECTIBLES.find(c => c.id === id);
  const rarity = item?.rarity ?? "普通";
  const legendary = rarity === "傳說", epic = rarity === "史詩";
  const metal = legendary ? gold : epic ? "#be83ff" : rarity === "稀有" ? "#419cff" : "#abbccb";
  const boss = bossFrame(frame, tier, uid);
  const [tone, light, gem] = rims[frame ?? ""] ?? rims["frame-blackgold"];
  const { behind, front } = boss ?? effects(frame ?? "", tone, light, gems);
  const stage = stages[skin.kind];
  const [sky, glow, silhouette, lights] = king ? [king.deep, king.color, stage[2], stage[3]] : stage;
  const cat = Number(/^cat-(\d)$/.exec(skin.kind)?.[1] ?? 0);
  const picture = PAINTED[king || base ? id! : "avatar-matcha"];
  const scene = picture ? SCENES[id ?? ""] : undefined;
  const fill = (name:string) => `url(#${uid}${name})`;
  const art = <svg className="avatar-skin" data-rarity={rarity} data-locked={locked || undefined} width={size} height={size} viewBox="0 0 100 100" overflow={behind || front ? "visible" : undefined} role="img" aria-label={label ?? item?.name ?? "抹茶貓"}>
    <defs>
      <clipPath id={uid+"crop"}><rect x="2" y="2" width="96" height="96" rx="14"/></clipPath>
      <linearGradient id={uid+"sky"} x2=".2" y2="1"><stop stopColor={sky}/><stop offset=".59" stopColor={glow}/><stop offset="1" stopColor={skin.bg}/></linearGradient>
      <radialGradient id={uid+"shade"} cx=".42" cy=".32" r=".76"><stop stopColor="#fff6bb" stopOpacity=".13"/><stop offset=".56" stopColor={sky} stopOpacity="0"/><stop offset="1" stopColor="#090621" stopOpacity=".62"/></radialGradient>
      <linearGradient id={uid+"paint"} x2=".35" y2="1"><stop stopColor={skin.face}/><stop offset=".57" stopColor={skin.accent}/><stop offset="1" stopColor={skin.bg}/></linearGradient>
      <linearGradient id={uid+"rim"} x2=".65" y2="1">
        <stop stopColor={metal}/><stop offset=".2" stopColor={legendary ? ice : white}/><stop offset=".39" stopColor={legendary?"#889aff":metal}/>
        <stop offset=".59" stopColor={legendary?"#fc73dc":epic?"#6826aa":rarity==="稀有"?"#164cb7":"#49586b"}/>
        <stop offset=".8" stopColor={legendary?gold:metal}/><stop offset="1" stopColor={legendary?ice:white}/>
      </linearGradient>
    </defs>
    {behind && <g className="frame-fx">{behind}</g>}
    <g clipPath={fill("crop")}>
      {scene ? <>{scene.back}<image href={picture} x={scene.place[0]} y={scene.place[1]} width={scene.place[2]} height={scene.place[2]}/>{scene.front}</> : <>
      <rect width="100" height="100" fill={fill("sky")}/>
      {!king && atmosphere(skin.kind)}
      <path d={silhouette} fill={ink} opacity=".68"/>
      <path d={lights} stroke={skin.kind==="fox"?ice:white} strokeWidth="1.35" opacity=".62" fill="none"/>
      <g fill={white} opacity=".76">
        {Array.from({length:16},(_,i)=><circle key={i} cx={(i*43+sky.charCodeAt(2))%96} cy={(i*i*3+17*i+9)%97} r={i%3===0?1.25:.65}/>)}
      </g>
      {picture ? <image href={picture} x="2" y="4" width="96" height="96"/> : <g stroke={ink} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        {cat ? <g transform="translate(-7 5) scale(.57)"><CatArt form={cat}/></g> : <>
          {costume(skin.kind,fill("paint"))}
          <g transform={poses[skin.kind] ?? "translate(-4 -3) scale(1.08)"}>
            {illustration(skin.kind,fill("paint"),skin.face)}
          </g>
        </>}
      </g>}
      <rect width="100" height="100" fill={fill("shade")}/></>}
    </g>
    <g fill="none" stroke={fill("rim")}>
      <rect x="2.5" y="2.5" width="95" height="95" rx="14" stroke={ink} strokeWidth="5"/>
      <rect x="3.8" y="3.8" width="92.4" height="92.4" rx="13" strokeWidth="3.6" className={legendary?"prismatic":undefined}/>
      {epic && [0,90,180,270].map(angle=><path key={angle} transform={`rotate(${angle} 50 50)`} d="M7 28V17L17 7H28L21 11 16 8 8 16 11 21Z" stroke="#efbcff" fill="#7332b2" strokeWidth="1.2"/>)}
      {rarity==="稀有" && <path d="M6 26V16L16 6H26M74 94H84L94 84V74" stroke={ice} strokeWidth="1.4"/>}
      <rect x="1.45" y="1.45" width="97.1" height="97.1" rx="15" stroke={tone} strokeWidth="1.65"/>
      <path d="M4 17Q4 4 17 4H35M65 96H83Q96 96 96 83" stroke={light} strokeWidth="1.3"/>
    </g>
    {boss ? <g fill="none"><rect x="1" y="1" width="98" height="98" rx="15" stroke={ink} strokeWidth="6.4"/>
      <rect x="1" y="1" width="98" height="98" rx="15" stroke={TIER_METAL[tier][0]} strokeWidth="4"/>
      <path d="M1 34V16Q1 1 16 1H40M60 99H84Q99 99 99 84V66" stroke={TIER_METAL[tier][1]} strokeWidth="2"/></g>
    : <g transform="translate(18 100) scale(.64 -.64)">
      <path d={gem} fill={tone} stroke={ink} strokeWidth="1.6"/>
      <path d="M47 6 50 3 53 6 50 9Z" fill={light}/>
    </g>}
    {front && <g className="frame-fx">{front}</g>}
  </svg>;
  return inline ? art : <span className="avatar-frame" data-frame={frame ?? "frame-blackgold"} style={{ width: size, height: size, ...(boss && { "--rim-glow": boss.glow }) }}>{art}</span>;
});
