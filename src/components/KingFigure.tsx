import type { ReactNode } from "react";
import { INK, KING_BY_ID } from "../engine/kingList";
import { KingArt } from "./KingArt";

// Painted bosses. Each one is a folder of the same file names, so a new boss
// needs no code: body (smug), sweat and rage (the face only), scene, thumb and
// the seal in three states. A boss without a folder keeps its drawn version.
const FILES = import.meta.glob<string>("../assets/kings/*/*.webp", { eager: true, query: "?url", import: "default" });
type Piece = "scene" | "body" | "sweat" | "rage" | "thumb" | "seal-intact" | "seal-cracked" | "seal-shattered";
export const painted = (id: string, piece: Piece): string | undefined => FILES[`../assets/kings/${id}/${piece}.webp`];
export const CAT_SLASH = FILES["../assets/kings/common/slash.webp"];
export const CAT_FACE = { calm: FILES["../assets/kings/common/cat-calm.webp"], sad: FILES["../assets/kings/common/cat-sad.webp"] };

export type KingMood = "smug" | "sweat" | "rage";
/** The boss at full size. All three faces are loaded at once, so changing one never blinks. */
export function KingFigure({ id, mood = "smug", down = false }: { id: string; mood?: KingMood; down?: boolean }) {
  const body = painted(id, "body");
  if (!body) return <KingArt id={id} size={400} mood={down ? "down" : mood === "smug" ? undefined : "hurt"}/>;
  return <span className="king-figure" data-mood={mood} role="img" aria-label={KING_BY_ID.get(id)?.name}>
    <img src={body} alt="" draggable={false}/>
    {(["sweat", "rage"] as const).map(face => <img key={face} className="king-face" data-on={mood === face || undefined} src={painted(id, face)} alt="" draggable={false}/>)}
  </span>;
}

/** Small picture for lists and buttons. */
export function KingThumb({ id, size, hidden = false }: { id: string; size: number; hidden?: boolean }): ReactNode {
  const src = painted(id, "thumb");
  return src ? <img className="boss-art" src={src} width={size} height={size} data-hidden={hidden || undefined} alt={hidden && id === INK.id ? "還沒現身的終極魔王" : KING_BY_ID.get(id)?.name}/>
    : <KingArt still hidden={hidden} id={id} size={size}/>;
}

/** The wax seal: it cracks with each right answer in a row and bursts on the third. */
export function WaxSeal({ id, stage }: { id: string; stage: 0 | 1 | 2 | 3 }) {
  const piece = stage === 3 ? "seal-shattered" : stage ? "seal-cracked" : "seal-intact";
  return <img key={stage} className="king-seal" data-stage={stage} src={painted(id, piece) ?? painted("vampire", piece)} alt={stage === 3 ? "蠟封碎了" : `蠟封，再連對 ${3 - stage} 題就碎`} draggable={false}/>;
}
