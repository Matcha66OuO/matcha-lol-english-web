import type { Progress } from "../types";

// Collection sets. Every piece comes from a chest or the exchange, so any
// player can finish one; the frame at the end cannot be bought.
export const SETS = [
  { id: "office", name: "辦公室小隊", frame: "frame-set-office", items: ["avatar-panda", "avatar-koala", "avatar-robot", "avatar-raccoon", "avatar-mouse"] },
  { id: "forest", name: "森林夥伴", frame: "frame-set-forest", items: ["avatar-fox", "avatar-deer", "avatar-hedgehog", "avatar-squirrel", "avatar-frog"] },
  { id: "ocean", name: "深海會議", frame: "frame-set-ocean", items: ["avatar-penguin", "avatar-seal", "avatar-octopus", "avatar-whale", "avatar-shark"] },
  { id: "night", name: "深夜自習室", frame: "frame-set-night", items: ["avatar-owl", "avatar-bat", "avatar-wizard", "theme-library", "sound-rain"] },
  { id: "aurora", name: "極光傳說", frame: "frame-set-aurora", items: ["avatar-aurora", "theme-aurora", "victory-aurora"] },
] as const;

export function setOwned(p: Progress, set: typeof SETS[number]) {
  return set.items.filter(id => p.inventory?.includes(id)).length;
}

export function setDone(p: Progress, frame: string) {
  const set = SETS.find(entry => entry.frame === frame);
  return !!set && setOwned(p, set) === set.items.length;
}

// Sets finished between two saves.
export function newSets(before: Progress, after: Progress) {
  return SETS.filter(set => setDone(after, set.frame) && !setDone(before, set.frame));
}
