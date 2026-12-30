import type { ReactNode } from "react";
import { INK, KING_BY_ID } from "../engine/kingList";
import { BOSS_BY_ID } from "../engine/bosses";
import { BossArt } from "./BossArt";
import { KingArt } from "./KingArt";

// Painted bosses. Each one is a folder of the same file names: body (smug), sweat
// and rage, scene, thumb and the seal in three states. A boss with a line in FACE
// only swaps its face; without one, sweat and rage are pictures of the whole boss.
// A mood that has not been painted yet keeps the last one that has.
const FILES = import.meta.glob<string>("../assets/kings/*/*.webp", { eager: true, query: "?url", import: "default" });
type Piece = "scene" | "body" | "sweat" | "rage" | "thumb" | "seal-intact" | "seal-cracked" | "seal-shattered";
export const painted = (id: string, piece: Piece): string | undefined => FILES[`../assets/kings/${id}/${piece}.webp`];
export const CAT_SLASH = FILES["../assets/kings/common/slash.webp"];
export const CAT_FACE = { calm: FILES["../assets/kings/common/cat-calm.webp"], sad: FILES["../assets/kings/common/cat-sad.webp"] };

// Where the changing part of the face sits in the body picture, in percent:
// left, top, width, height. Written by scripts/king-art.py's `box`, out of 1254.
const FACE: Record<string, [number, number, number, number]> = { vampire: [488, 112, 376, 312], ink: [524, 204, 240, 192], worm: [296, 48, 656, 496] };
export type KingMood = "smug" | "sweat" | "rage";
/** The boss at full size. All pictures are loaded at once, so changing one never blinks. */
export function KingFigure({ id, mood = "smug", down = false }: { id: string; mood?: KingMood; down?: boolean }) {
  const body = painted(id, "body"), face = FACE[id];
  if (!body) return <KingArt id={id} size={400} mood={down ? "down" : mood === "smug" ? undefined : "hurt"}/>;
  const [left, top, width, height] = (face ?? [0, 0, 1254, 1254]).map(side => `${side / 12.54}%`);
  return <span className="king-figure" data-mood={mood} data-whole={(!face && mood !== "smug" && !!painted(id, mood)) || undefined} role="img" aria-label={KING_BY_ID.get(id)?.name}>
    <img src={body} alt="" draggable={false}/>
    {(["sweat", "rage"] as const).filter(piece => painted(id, piece)).map(piece => <img key={piece} className="king-face" style={{ left, top, width, height }} data-on={mood === piece || undefined} src={painted(id, piece)} alt="" draggable={false}/>)}
  </span>;
}

/** Small picture for lists and buttons. */
export function KingThumb({ id, size, hidden = false }: { id: string; size: number; hidden?: boolean }): ReactNode {
  const src = painted(id, "thumb");
  return src ? <img className="boss-art" src={src} width={size} height={size} data-hidden={hidden || undefined} alt={hidden && id === INK.id ? "還沒現身的月王" : KING_BY_ID.get(id)?.name}/>
    // The five that used to be monthly bosses have a drawing of their own.
    : BOSS_BY_ID.has(id) ? <span className="boss-art" data-hidden={hidden || undefined}><BossArt still id={id} size={size}/></span> : <KingArt still hidden={hidden} id={id} size={size}/>;
}

/** The wax seal: it cracks with each right answer in a row and bursts on the third. */
export function WaxSeal({ id, stage }: { id: string; stage: 0 | 1 | 2 | 3 }) {
  const piece = stage === 3 ? "seal-shattered" : stage ? "seal-cracked" : "seal-intact";
  return <img key={stage} className="king-seal" data-stage={stage} src={painted(id, piece) ?? painted("vampire", piece)} alt={stage === 3 ? "蠟封碎了" : `蠟封，再連對 ${3 - stage} 題就碎`} draggable={false}/>;
}
