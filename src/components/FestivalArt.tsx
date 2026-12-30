import type { ReactNode } from "react";

// Festival pictures (V2.46). Until the finished pictures arrive each reward is
// an emoji stand-in. To swap one in, put the file in src/assets and set `image`:
// avatars are a full square (import with ?inline or shared cards come out blank), frames a transparent ring around the avatar.
type Picture = { image?: string; emoji: string };
const PICTURES: Record<string, Picture> = {
  "avatar-festival-spring": { emoji: "🦁" },
  "frame-festival-spring": { emoji: "🏮" },
};

export const FESTIVAL_SKINS: Record<string, { bg: string; face: string; accent: string; kind: string }> = {
  "avatar-festival-spring": { bg: "#7a1020", face: "#fff0c0", accent: "#ffce57", kind: "festival-spring" },
};
export const FESTIVAL_STAGES: Record<string, [string, string, string, string]> = {
  "festival-spring": ["#5a0f1c", "#ff8a3c", "M0 100V80Q25 70 50 80T100 80V100Z", "M8 20H24M76 20H92"],
};
export const FESTIVAL_RIMS: Record<string, [string, string, string]> = {
  "frame-festival-spring": ["#e2342f", "#ffe08a", "M50 0 58 8 50 16 42 8Z"],
};

export function festivalAvatar(kind: string): ReactNode {
  const art = PICTURES[`avatar-${kind}`];
  if (!art) return undefined;
  return art.image ? <image href={art.image} x="0" y="0" width="100" height="100"/>
    : <text x="50" y="72" fontSize="60" textAnchor="middle" stroke="none">{art.emoji}</text>;
}

export function festivalFrame(frame: string): { behind: ReactNode; front: ReactNode } | undefined {
  const art = PICTURES[frame];
  if (!art) return undefined;
  return { behind: null, front: art.image ? <image href={art.image} x="-14" y="-14" width="128" height="128"/>
    : <>{[[2, 8], [98, 8], [2, 106], [98, 106]].map(([x, y]) => <text key={`${x}${y}`} x={x} y={y} fontSize="22" textAnchor="middle" stroke="none">{art.emoji}</text>)}</> };
}
