import { useEffect, useRef, useState } from "react";
import jump from "../art/cat/jump.webp";
import sad from "../art/cat/sad.webp";
import sleep from "../art/cat/sleep.webp";
import stand from "../art/cat/stand.webp";
import stretch from "../art/cat/stretch.webp";
import tea from "../art/cat/tea.webp";
import wave from "../art/cat/wave.webp";
import dressStand from "../art/cat/outfits/dress-stand.webp";
import dressJump from "../art/cat/outfits/dress-jump.webp";
import dressSleep from "../art/cat/outfits/dress-sleep.webp";
import dressSmall from "../art/cat/outfits/dress-small.webp";
import armorStand from "../art/cat/outfits/armor-stand.webp";
import armorJump from "../art/cat/outfits/armor-jump.webp";
import armorSleep from "../art/cat/outfits/armor-sleep.webp";
import armorSmall from "../art/cat/outfits/armor-small.webp";
import plainSmall from "../art/cat/outfits/plain-small.webp";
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
const POSES = { stand, wave, tea, stretch, jump, sad, sleep };
export type Pose = keyof typeof POSES;
// An outfit is painted in three poses on the same canvas; the rest borrow one.
type Look = Record<"stand" | "jump" | "sleep" | "small", string>;
const OUTFITS: Record<string, Look> = {
  "outfit-pink-dress": { stand: dressStand, jump: dressJump, sleep: dressSleep, small: dressSmall },
  "outfit-silver-armor": { stand: armorStand, jump: armorJump, sleep: armorSleep, small: armorSmall },
};
const look = (outfit?: string): Record<Pose, string> => {
  const worn = OUTFITS[outfit ?? ""];
  return worn ? { ...worn, wave: worn.jump, tea: worn.stand, stretch: worn.stand, sad: worn.stand } : POSES;
};
export const OutfitArt = ({ id, size }: { id?: string; size: number }) =>
  <img className="outfit-art" src={OUTFITS[id ?? ""]?.small ?? plainSmall} style={{ height: size }} alt="" draggable={false}/>;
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
export function PaintedCat({ pose, name, outfit, turn = 0 }: { pose: Pose; name: string; outfit?: string; turn?: number }) {
  const poses = look(outfit);
  const [beat, tick] = useState(0);
  const wanted = pose === "stand" && beat % 2 ? IDLE[(beat >> 1) % IDLE.length] : pose;
  const hops = wanted === "jump", picture = poses[hops ? "stand" : wanted], air = poses.jump;
  const [shown, show] = useState({ pose, picture, hop: 0 });
  const hopped = useRef(0);
  useEffect(() => {
    if (pose !== "stand" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => tick(old => old + 1), 4500);
    return () => window.clearInterval(timer);
  }, [pose]);
  // The old pose stays until the next one can be painted, so nothing flashes.
  useEffect(() => {
    let live = true;
    // Tapping again in mid-air lets the jump finish.
    if (hops && performance.now() - hopped.current < HOP) return;
    const ready = (src: string) => { const next = new Image(); next.src = src; return next.decode().catch(() => {}); };
    void Promise.all((hops ? [picture, air] : [picture]).map(ready)).then(() => {
      if (!live) return;
      if (hops) hopped.current = performance.now();
      show(old => ({ pose: wanted, picture, hop: hops ? turn + 1 : old.hop }));
    });
    return () => { live = false; };
  }, [wanted, picture, air, hops, turn]);
  // The other poses wait until the page itself is on screen.
  useEffect(() => {
    const timer = window.setTimeout(() => { for (const src of Object.values(look(outfit))) new Image().src = src; }, 1500);
    return () => window.clearTimeout(timer);
  }, [outfit]);
  return <span key={shown.hop} className="painted-cat" data-hop={shown.pose === "jump" || undefined}>
    <span className="painted-ground"><img key={shown.picture} data-pose={shown.pose} src={shown.picture} width={768} height={900} alt={`Matcha，${name}`} draggable={false}/></span>
    {shown.pose === "jump" && <img className="painted-air" src={air} alt="" draggable={false}/>}</span>;
}
// Outside its room: one pose at a time, cut close around the cat. The three
// that a quick answer can ask for are all in place, so none arrives late.
const QUICK: Pose[] = ["stand", "jump", "sad"];
export function PaintedFigure({ pose, size, name, outfit }: { pose: Pose; size: number; name: string; outfit?: string }) {
  const poses = look(outfit);
  return <span className="painted-figure" style={{ width: size * .94, height: size * 1.4 }} role="img" aria-label={`Matcha，${name}`}>
    {QUICK.map(id => <img key={id} src={poses[id]} alt="" hidden={id !== pose} draggable={false}/>)}</span>;
}
