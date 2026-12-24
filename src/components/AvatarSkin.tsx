// Original avatar skins drawn as inline SVG (no third-party artwork).
// Each skin is a round mascot with its own palette and accessory so the
// equipped avatar is recognisable in the duel bar and on the showcase card.
const SKINS: Record<string, { bg: string; face: string; accent: string; kind: string }> = {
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
  "avatar-comet": { bg: "#1e1b4b", face: "#e0e7ff", accent: "#facc15", kind: "comet" },
};

import { memo } from "react";

const EARED_KINDS = new Set(["cat", "fox", "mooncat", "bat", "dragon", "tiger"]);

// Memoised and gradient-free: the collection grid mounts dozens of these
// at once, and a unique radial gradient + drop-shadow per avatar made
// phone scrolling repaint every mascot. A flat disc + accent halo keeps
// the same silhouette at a fraction of the paint cost.
// Self-contained SVG paint survives serialization for the PNG share card.
const rims: Record<string, [string,string,number,string]> = {
  "frame-blackgold": ["#d5a344","#fff0ae",4,"M40 6 50 1 60 6 50 12Z"],
  "frame-silver": ["#9caecb","#ffffff",2,"M27 10 47 3 50 8 53 3 73 10 54 9 50 14 46 9Z"],
  "frame-cyan": ["#00cec8","#acffff",6,"M39 7 45 2H55L61 7 55 10H45Z"],
  "frame-violet": ["#9962ff","#f6dcff",8,"M44 8 50 0 56 8 50 15Z"],
  "frame-amber": ["#ff8a18","#ffed86",10,"M43 8 46 3H54L57 8 50 12Z"],
  "frame-emerald": ["#13c38d","#aaffce",4,"M37 8 46 2H54L63 8 54 11 50 16 46 11Z"],
  "frame-crimson": ["#f33a59","#ffcebd",3,"M33 12 41 1 47 8 50 0 53 8 59 1 67 12 50 14Z"],
  "frame-pearl": ["#eeacd6","#fffafa",12,"M45 7a5 5 0 1 0 10 0a5 5 0 1 0-10 0"],
  "frame-star": ["#808aff","#ffe594",5,"M50 0 53 5 60 6 55 10 56 16 50 12 44 16 45 10 40 6 47 5Z"],
};

export const AvatarSkin = memo(function AvatarSkin({ id, size = 56, label, locked = false, frame, inline }: { inline?: boolean; id?: string; size?: number; label?: string; locked?: boolean; frame?: string }) {
  const skin = SKINS[id ?? ""] ?? SKINS["avatar-matcha"];
  const ears = EARED_KINDS.has(skin.kind);
  const [tone, light, count, gem] = rims[frame ?? ""] ?? rims["frame-blackgold"];
  const art = (
    <svg className="avatar-skin" data-locked={locked || undefined} width={size} height={size} viewBox="0 0 100 100" role="img"
      aria-label={label ?? "玩家頭像造型"}>
      <circle cx="50" cy="50" r="45" fill="#080f1e" stroke={tone} strokeWidth="9" opacity=".38"/>
      <circle cx="50" cy="50" r="44" fill="#080f1e" stroke={tone} strokeWidth="5"/>
      <circle cx="50" cy="50" r="46" fill="none" stroke={light} strokeWidth="1.7" strokeDasharray="24 5"/>
      <g transform="translate(10 10) scale(.8)">
      <circle cx="50" cy="50" r="48" fill={skin.bg} stroke={skin.accent} strokeWidth="3" />
      <ellipse cx="50" cy="34" rx="34" ry="24" fill={skin.accent} opacity=".28" />
      {ears && <><path d="M24 34 L30 12 L44 26 Z" fill={skin.accent} /><path d="M76 34 L70 12 L56 26 Z" fill={skin.accent} /></>}
      {skin.kind === "panda" && <><circle cx="28" cy="26" r="11" fill="#111827" /><circle cx="72" cy="26" r="11" fill="#111827" /></>}
      {skin.kind === "lion" && <circle cx="50" cy="52" r="34" fill="none" stroke={skin.accent} strokeWidth="9" strokeDasharray="7 6" />}
      {skin.kind === "wizard" && <path d="M50 4 L72 40 L28 40 Z" fill={skin.accent} />}
      {skin.kind === "knight" && <path d="M26 42 a24 24 0 0 1 48 0 l0 8 -48 0 Z" fill={skin.accent} />}
      {skin.kind === "phoenix" && <path d="M50 6 q8 14 -2 22 q14 -4 16 -16 q10 16 -2 28 l-24 0 q-12 -12 -2 -28 q2 12 16 16 q-10 -8 -2 -22Z" fill={skin.accent} />}
      {skin.kind === "robot"
        ? <rect x="27" y="30" width="46" height="42" rx="10" fill={skin.face} />
        : <ellipse cx="50" cy="56" rx="27" ry="25" fill={skin.face} />}
      {skin.kind === "robot" && <><line x1="50" y1="30" x2="50" y2="16" stroke={skin.accent} strokeWidth="4" /><circle cx="50" cy="13" r="5" fill={skin.accent} /></>}
      <circle cx="40" cy="54" r="4" fill="#111827" /><circle cx="60" cy="54" r="4" fill="#111827" />
      {skin.kind === "owl" && <><circle cx="40" cy="54" r="9" fill="none" stroke={skin.accent} strokeWidth="3" /><circle cx="60" cy="54" r="9" fill="none" stroke={skin.accent} strokeWidth="3" /></>}
      <path d="M42 68 q8 7 16 0" fill="none" stroke="#111827" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="32" cy="65" r="5" fill={skin.accent} opacity=".55" /><circle cx="68" cy="65" r="5" fill={skin.accent} opacity=".55" />
      {skin.kind === "mooncat" && <path d="M78 18 a10 10 0 1 0 8 14 a12 12 0 1 1 -8 -14Z" fill={skin.accent} />}
      {skin.kind === "dragon" && <path d="M50 78 l6 10 l-12 0Z" fill={skin.accent} />}
      {skin.kind === "frog" && <><circle cx="34" cy="34" r="10" fill={skin.face} stroke={skin.accent} strokeWidth="3" /><circle cx="66" cy="34" r="10" fill={skin.face} stroke={skin.accent} strokeWidth="3" /></>}
      {skin.kind === "penguin" && <path d="M50 62 l-7 8 h14 Z" fill="#f59e0b" />}
      {skin.kind === "tiger" && <path d="M38 36 v10 M50 32 v12 M62 36 v10" stroke={skin.accent} strokeWidth="4" strokeLinecap="round" />}
      {skin.kind === "whale" && <path d="M50 24 q-4 -12 -14 -14 M50 24 q4 -12 14 -14" fill="none" stroke={skin.accent} strokeWidth="4" strokeLinecap="round" />}
      {skin.kind === "unicorn" && <><path d="M50 2 L57 26 L43 26 Z" fill={skin.accent} /><path d="M18 30 q14 -12 24 -2 M82 30 q-14 -12 -24 -2" fill="none" stroke={skin.accent} strokeWidth="4" strokeLinecap="round" /></>}
      {skin.kind === "deer" && <path d="M34 30 L26 10 M30 20 L20 16 M66 30 L74 10 M70 20 L80 16" stroke={skin.accent} strokeWidth="4" strokeLinecap="round" />}
      {skin.kind === "bee" && <><ellipse cx="24" cy="38" rx="13" ry="8" fill="#e0f2fe" opacity=".85" transform="rotate(-28 24 38)" /><ellipse cx="76" cy="38" rx="13" ry="8" fill="#e0f2fe" opacity=".85" transform="rotate(28 76 38)" /><path d="M35 78 h30 M38 86 h24" stroke={skin.accent} strokeWidth="5" strokeLinecap="round" /></>}
      {skin.kind === "koala" && <><circle cx="25" cy="38" r="13" fill={skin.accent} /><circle cx="75" cy="38" r="13" fill={skin.accent} /><ellipse cx="50" cy="61" rx="7" ry="9" fill="#334155" /></>}
      {skin.kind === "raccoon" && <path d="M28 48 q22 -12 44 0 l-5 14 q-17 -8 -34 0 Z" fill="#3f3f46" opacity=".9" />}
      {skin.kind === "octopus" && <path d="M30 78 q5 10 10 0 q5 10 10 0 q5 10 10 0 q5 10 10 0" fill="none" stroke={skin.accent} strokeWidth="6" strokeLinecap="round" />}
      {skin.kind === "shark" && <><path d="M50 18 L66 38 L34 38 Z" fill={skin.accent} /><path d="M38 74 l6 7 l6 -7 l6 7 l6 -7" fill="none" stroke="#f8fafc" strokeWidth="3" strokeLinejoin="round" /></>}
      {skin.kind === "butterfly" && <><ellipse cx="24" cy="42" rx="16" ry="11" fill={skin.accent} opacity=".75" transform="rotate(-30 24 42)" /><ellipse cx="76" cy="42" rx="16" ry="11" fill={skin.accent} opacity=".75" transform="rotate(30 76 42)" /><path d="M44 32 q-8 -14 -18 -16 M56 32 q8 -14 18 -16" fill="none" stroke={skin.accent} strokeWidth="3" strokeLinecap="round" /></>}
      {skin.kind === "astronaut" && <><circle cx="50" cy="54" r="34" fill="none" stroke="#e2e8f0" strokeWidth="6" /><path d="M28 34 q18 -14 38 -6" fill="none" stroke={skin.accent} strokeWidth="4" strokeLinecap="round" /><circle cx="78" cy="24" r="4" fill={skin.accent} /></>}
      {skin.kind === "duck" && <ellipse cx="50" cy="68" rx="13" ry="7" fill="#f59e0b" />}
      {skin.kind === "sheep" && <path d="M28 38 a10 10 0 0 1 8-14 a12 12 0 0 1 14-6 a12 12 0 0 1 14 6 a10 10 0 0 1 8 14" fill="none" stroke={skin.accent} strokeWidth="7" strokeLinecap="round" />}
      {skin.kind === "mouse" && <><circle cx="28" cy="30" r="12" fill={skin.accent} /><circle cx="72" cy="30" r="12" fill={skin.accent} /><path d="M18 72 q-12 8 -6 16 M82 72 q12 8 6 16" fill="none" stroke={skin.accent} strokeWidth="3" strokeLinecap="round" /></>}
      {skin.kind === "seal" && <path d="M24 78 q13-10 26 0 q13 10 26 0" fill="none" stroke={skin.accent} strokeWidth="6" strokeLinecap="round" />}
      {skin.kind === "hedgehog" && <path d="M24 52 L12 44 M28 38 L18 26 M40 30 L34 16 M60 30 L66 16 M72 38 L82 26 M76 52 L88 44" stroke={skin.accent} strokeWidth="5" strokeLinecap="round" />}
      {skin.kind === "squirrel" && <path d="M78 82 q18-24 2-48 q16 8 10 28 q-4 16-12 20Z" fill={skin.accent} opacity=".85" />}
      {skin.kind === "eagle" && <path d="M50 60 L62 70 L50 82 L38 70Z" fill="#f59e0b" />}
      {skin.kind === "comet" && <><path d="M76 16 L58 34 M84 26 L64 38 M68 10 L54 28" stroke={skin.accent} strokeWidth="4" strokeLinecap="round" /><circle cx="82" cy="18" r="6" fill={skin.accent} /></>}
      </g>
      {Array.from({length:count}, (_,i) => <g key={i} transform={`rotate(${i*360/count} 50 50)`}>
        <path d={gem} fill={tone} stroke="#111628" strokeWidth="1.3"/>
        <path d="M46 7 50 3 54 7 50 10Z" fill={light}/>
      </g>)}
    </svg>
  );
  return inline ? art : <span className="avatar-frame" data-frame={frame ?? "frame-blackgold"} style={{ width: size, height: size }}>{art}</span>;
});
