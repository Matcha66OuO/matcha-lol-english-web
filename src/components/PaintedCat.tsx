import { useEffect, useRef, useState, type CSSProperties } from "react";
import { covers } from "../engine/cat";
import type { GrowthWear } from "../types";
import attic from "../art/cat/room-star.webp";
import atticSmall from "../art/cat/room-star-small.webp";
import music from "../art/cat/room-sea.webp";
import musicSmall from "../art/cat/room-sea-small.webp";
import house from "../art/cat/room-tea.webp";
import houseSmall from "../art/cat/room-tea-small.webp";
import cafe from "../art/cat/room-cafe.webp";
import cafeSmall from "../art/cat/room-cafe-small.webp";
import bamboo from "../art/cat/room-bamboo.webp";
import bambooSmall from "../art/cat/room-bamboo-small.webp";
import stage from "../art/cat/room-stage.webp";
import stageSmall from "../art/cat/room-stage-small.webp";
import stars from "../art/cat/room-stars.webp";
import starsSmall from "../art/cat/room-stars-small.webp";
import lair from "../art/cat/room-lair.webp";
import lairSmall from "../art/cat/room-lair-small.webp";
import beach from "../art/cat/room-beach.webp";
import beachSmall from "../art/cat/room-beach-small.webp";
import market from "../art/cat/room-market.webp";
import marketSmall from "../art/cat/room-market-small.webp";

// The painted Matcha and rooms, drawn by Codex. Every pose shares one canvas
// with the feet on the same spot, so swapping the picture never moves the cat.
const POSE_IDS = ["stand", "wave", "tea", "stretch", "jump", "sad", "sleep"] as const;
export type Pose = typeof POSE_IDS[number];
const files = (found: Record<string, unknown>) => Object.fromEntries(Object.entries(found).map(([path, src]) => [path.split("/").pop()!.replace(".webp", ""), src as string]));
const plain = files(import.meta.glob("../art/cat/*.webp", { eager: true, import: "default" }));
const clothes = files(import.meta.glob("../art/cat/outfits/*.webp", { eager: true, import: "default" }));
const worn = files(import.meta.glob("../art/cat/wear/*.webp", { eager: true, import: "default" }));
// An outfit is painted in three poses on the same canvas; the rest borrow one.
const BORROW: Record<Pose, "stand" | "jump" | "sleep"> = { stand: "stand", tea: "stand", stretch: "stand", sad: "stand", wave: "jump", jump: "jump", sleep: "sleep" };
const DRAWN: Record<string, string> = { "outfit-pink-dress": "dress", "outfit-silver-armor": "armor" };
const drawn = (outfit?: string) => outfit && clothes[`${DRAWN[outfit] ?? outfit.slice(7)}-stand`] ? DRAWN[outfit] ?? outfit.slice(7) : undefined;
export const paintedPose = (outfit: string | undefined, pose: Pose): Pose => {
  const name = drawn(outfit);
  return !name || clothes[`${name}-${pose}`] ? pose : BORROW[pose];
};
export const OutfitArt = ({ id, size }: { id?: string; size: number }) =>
  <img className="outfit-art" src={clothes[`${drawn(id) ?? "plain"}-small`]} style={{ height: size }} alt="" draggable={false}/>;
export const WearArt = ({ id, size }: { id: string; size: number }) =>
  <img className="wear-art" src={worn[`${id}-small`]} style={{ width: size, height: size }} alt="" draggable={false}/>;

// Hats and collars are painted once, on the standing cat. Her head only moves,
// tilts and grows a little between poses, so the same picture follows it:
// across and down (% of the canvas), degrees, scale.
const HEAD: Record<Pose, [number, number, number, number]> = {
  stand: [0, 0, 0, 1], tea: [.35, -.35, .17, .996], wave: [-.27, -.27, -.07, 1.004], stretch: [1.34, -3.9, .18, .969],
  jump: [-.29, -4.79, .25, 1.013], sad: [-.79, .28, -.44, 1.01], sleep: [-32.21, 41.99, -8.73, 1.134],
};
const follow = (pose: Pose): CSSProperties => {
  const [x, y, turn, scale] = HEAD[pose];
  return { transformOrigin: "0 0", transform: `translate(${x}%,${y}%) rotate(${turn}deg) scale(${scale})` };
};
type Wear = Pick<GrowthWear, "outfit" | "hat" | "neck">;
type Layer = { src: string; style?: CSSProperties };
// Every outfit but the bare one is painted with a bow and headset. For another hat, a mask takes
// those off and the bare head goes on top; a collar goes under the chin. The silver
// armour only has a circlet, so its own mask cuts that out and the head shows through.
const keepOf = (outfit: string | undefined, pose: Pose) => worn[`keep-${drawn(outfit)}-${pose}`] ?? worn[`keep-${pose}`];
export function layers({ outfit, hat, neck }: Wear, wanted: Pose): Layer[] {
  const pose = paintedPose(outfit, wanted), name = drawn(outfit);
  const base = name ? clothes[`${name}-${pose}`] : plain[pose];
  const cap = hat && !covers(outfit, "hat") && worn[hat], collar = neck && !covers(outfit, "neck") && pose !== "sleep" && worn[neck];
  if (!cap && !collar) return [{ src: base }];
  const bare = name === "bare", mask = `url("${keepOf(outfit, pose)}") 0 0/100% 100% no-repeat`;
  if (worn[`keep-${name}-${pose}`]) return [{ src: worn[`head-${pose}`] }, { src: base, style: { WebkitMask: mask, mask } }, ...cap ? [{ src: cap, style: follow(pose) }] : []];
  return [
    { src: base, style: bare ? undefined : { WebkitMask: mask, mask } },
    ...collar ? [{ src: collar, style: follow(pose) }] : [],
    ...!bare || collar ? [{ src: worn[`head-${pose}`] }] : [],
    ...cap ? [{ src: cap, style: follow(pose) }] : [],
  ];
}
const masks = (wear: Wear, pose: Pose) => layers(wear, pose).some(layer => layer.style?.mask) ? [keepOf(wear.outfit, paintedPose(wear.outfit, pose))] : [];
const sources = (wear: Wear, pose: Pose) => [...layers(wear, pose).map(layer => layer.src), ...masks(wear, pose)];
function Cat({ wear, pose, name, className = "", hidden }: { wear: Wear; pose: Pose; name: string; className?: string; hidden?: boolean }) {
  const [base, ...over] = layers(wear, pose);
  return <span className={`cat-pose ${className}`} data-pose={pose} hidden={hidden}>
    <img src={base.src} style={base.style} width={768} height={900} alt={name} draggable={false}/>
    {over.map(layer => <img key={layer.src} className="cat-layer" src={layer.src} style={layer.style} alt="" draggable={false}/>)}</span>;
}
export const PAINTED_ROOMS: Record<string, { full: string; small: string }> = {
  plain: { full: house, small: houseSmall }, "scene-attic": { full: attic, small: atticSmall }, "scene-music": { full: music, small: musicSmall },
  "scene-cafe": { full: cafe, small: cafeSmall }, "scene-bamboo": { full: bamboo, small: bambooSmall }, "scene-stage": { full: stage, small: stageSmall }, "scene-stars": { full: stars, small: starsSmall },
  "scene-lair": { full: lair, small: lairSmall }, "scene-beach": { full: beach, small: beachSmall }, "scene-market": { full: market, small: marketSmall },
};

// Standing around, it finds something to do every few seconds.
const IDLE: Pose[] = ["tea", "stretch", "wave"];
// A jump leaves the ground and comes back: crouch, up, land. The standing picture
// does the first and last part, the jumping one only the part in the air (cat.css).
const HOP = 700;
export function PaintedCat({ pose, name, wear = {}, turn = 0 }: { pose: Pose; name: string; wear?: Wear; turn?: number }) {
  const [beat, tick] = useState(0);
  // The cup would be under a collar, so tea waits until the neck is free.
  const asked = pose === "stand" && beat % 2 ? IDLE[(beat >> 1) % IDLE.length] : pose;
  const wanted = asked === "tea" && wear.neck && !covers(wear.outfit, "neck") ? "stand" : asked;
  const hops = wanted === "jump", ground: Pose = hops ? "stand" : wanted;
  const { outfit, hat, neck } = wear;
  const [shown, show] = useState({ pose: wanted, ground, wear, hop: 0 });
  const hopped = useRef(0);
  useEffect(() => {
    if (pose !== "stand" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => tick(old => old + 1), 4500);
    return () => window.clearInterval(timer);
  }, [pose]);
  // The old pose stays until the next one can be painted, so nothing flashes.
  useEffect(() => {
    let live = true;
    const next: Wear = { outfit, hat, neck };
    const ready = (src: string) => { const image = new Image(); image.src = src; return image.decode().catch(() => {}); };
    void Promise.all((hops ? [...sources(next, "stand"), ...sources(next, "jump")] : sources(next, ground)).map(ready)).then(() => {
      if (!live) return;
      // Tapping again in mid-air lets the jump finish.
      const midair = hops && performance.now() - hopped.current < HOP;
      if (hops && !midair) hopped.current = performance.now();
      show(old => ({ pose: wanted, ground, wear: next, hop: hops && !midair ? turn + 1 : old.hop }));
    });
    return () => { live = false; };
  }, [wanted, ground, hops, turn, outfit, hat, neck]);
  // The other poses wait until the page itself is on screen.
  useEffect(() => {
    const timer = window.setTimeout(() => { for (const id of POSE_IDS) for (const src of sources({ outfit, hat, neck }, id)) new Image().src = src; }, 1500);
    return () => window.clearTimeout(timer);
  }, [outfit, hat, neck]);
  return <span key={shown.hop} className="painted-cat" data-hop={shown.pose === "jump" || undefined}>
    <span className="painted-ground"><Cat key={shown.ground + [shown.wear.outfit, shown.wear.hat, shown.wear.neck].join()} wear={shown.wear} pose={shown.ground} name={`Matcha，${name}`}/></span>
    {shown.pose === "jump" && <Cat className="painted-air" wear={shown.wear} pose="jump" name=""/>}</span>;
}
// Outside its room: one pose at a time, cut close around the cat. The three
// that a quick answer can ask for are all in place, so none arrives late.
const QUICK: Pose[] = ["stand", "jump", "sad"];
export function PaintedFigure({ pose, size, name, wear = {} }: { pose: Pose; size: number; name: string; wear?: Wear }) {
  return <span className="painted-figure" style={{ width: size * .94, height: size * 1.4 }} role="img" aria-label={`Matcha，${name}`}>
    {QUICK.map(id => <Cat key={id} wear={wear} pose={id} name="" hidden={id !== pose}/>)}</span>;
}
