import { INK, KING_BY_ID } from "../engine/kingList";

// Painted bosses. Each one is a folder of the same file names: body (smug), sweat
// and rage, scene, thumb and the seal in three states. Sweat and rage only hold the
// face, which FACE puts in place, except for the moods in WHOLE.
const FILES = import.meta.glob<string>("../assets/kings/*/*.webp", { eager: true, query: "?url", import: "default" });
type Piece = "scene" | "body" | "sweat" | "rage" | "thumb" | "seal-intact" | "seal-cracked" | "seal-shattered" | "blow" | "eraser";
export const painted = (id: string, piece: Piece): string | undefined => FILES[`../assets/kings/${id}/${piece}.webp`];
export const CAT_SLASH = FILES["../assets/kings/common/slash.webp"];
export const CAT_FACE = { calm: FILES["../assets/kings/common/cat-calm.webp"], sad: FILES["../assets/kings/common/cat-sad.webp"] };

// Where the changing part of the face sits in the body picture, in percent:
// left, top, width, height. Written by scripts/king-art.py's `box`, out of 1254.
const FACE: Record<string, [number, number, number, number]> = {
  slime: [468, 724, 272, 140], worm: [496, 144, 376, 196], vampire: [488, 112, 376, 312], ink: [524, 204, 240, 192] };
export type KingMood = "smug" | "sweat" | "rage";
/** Moods that are a whole new picture, not a new face: the slime bursts out of its blanket,
 *  and nine others, each in an art style of its own, cower and then fill the screen. */
const ALL: KingMood[] = ["sweat", "rage"];
export const WHOLE: Record<string, KingMood[] | undefined> = { slime: ["rage"], worm: ["rage"], vampire: ["rage"], ink: ["rage"], mummy: ALL, hydra: ALL, shade: ALL, ghost: ALL,
  yeti: ALL, gargoyle: ALL, kraken: ALL, lava: ALL, storm: ALL };
/** The boss at full size. All pictures are loaded at once, so changing one never blinks. */
export function KingFigure({ id, mood = "smug" }: { id: string; mood?: KingMood }) {
  const place = (piece: KingMood) => {
    const [left, top, width, height] = (WHOLE[id]?.includes(piece) ? [0, 0, 1254, 1254] : FACE[id]).map(side => `${side / 12.54}%`);
    return { left, top, width, height };
  };
  return <span className="king-figure" data-mood={mood} data-whole={WHOLE[id]?.includes(mood) || undefined} role="img" aria-label={KING_BY_ID.get(id)?.name}>
    <img src={painted(id, "body")} alt="" draggable={false}/>
    {(["sweat", "rage"] as const).map(piece => <img key={piece} className="king-face" style={place(piece)} data-on={mood === piece || undefined} src={painted(id, piece)} alt="" draggable={false}/>)}
  </span>;
}

/** Small picture for lists and buttons. */
export const KingThumb = ({ id, size, hidden = false }: { id: string; size: number; hidden?: boolean }) =>
  <img className="boss-art" src={painted(id, "thumb")} width={size} height={size} data-hidden={hidden || undefined} alt={hidden && id === INK.id ? "還沒現身的月王" : KING_BY_ID.get(id)?.name}/>;

/** The wax seal: it cracks with each right answer in a row and bursts on the third. */
export function WaxSeal({ id, stage }: { id: string; stage: 0 | 1 | 2 | 3 }) {
  const piece = stage === 3 ? "seal-shattered" : stage ? "seal-cracked" : "seal-intact";
  return <img key={stage} className="king-seal" data-stage={stage} src={painted(id, piece)} alt={stage === 3 ? "蠟封碎了" : `蠟封，再連對 ${3 - stage} 題就碎`} draggable={false}/>;
}
