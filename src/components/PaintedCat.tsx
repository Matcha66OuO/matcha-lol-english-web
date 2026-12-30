import { useEffect, useState } from "react";
import jump from "../art/cat/jump.webp";
import sad from "../art/cat/sad.webp";
import sleep from "../art/cat/sleep.webp";
import stand from "../art/cat/stand.webp";
import stretch from "../art/cat/stretch.webp";
import tea from "../art/cat/tea.webp";
import wave from "../art/cat/wave.webp";
import attic from "../art/cat/room-star.webp";
import atticSmall from "../art/cat/room-star-small.webp";
import music from "../art/cat/room-sea.webp";
import musicSmall from "../art/cat/room-sea-small.webp";
import house from "../art/cat/room-tea.webp";
import houseSmall from "../art/cat/room-tea-small.webp";

// The painted Matcha and rooms, drawn by Codex. Every pose shares one canvas
// with the feet on the same spot, so swapping the picture never moves the cat.
const POSES = { stand, wave, tea, stretch, jump, sad, sleep };
export type Pose = keyof typeof POSES;
export const PAINTED_ROOMS: Record<string, { full: string; small: string }> = {
  plain: { full: house, small: houseSmall }, "scene-attic": { full: attic, small: atticSmall }, "scene-music": { full: music, small: musicSmall },
};

// Standing around, it finds something to do every few seconds.
const IDLE: Pose[] = ["tea", "stretch", "wave"];
export function PaintedCat({ pose, name }: { pose: Pose; name: string }) {
  const [beat, tick] = useState(0);
  const [shown, show] = useState(pose);
  const wanted = pose === "stand" && beat % 2 ? IDLE[(beat >> 1) % IDLE.length] : pose;
  useEffect(() => {
    if (pose !== "stand" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => tick(old => old + 1), 4500);
    return () => window.clearInterval(timer);
  }, [pose]);
  // The old pose stays until the next one can be painted, so nothing flashes.
  useEffect(() => {
    let live = true;
    const next = new Image();
    const done = () => { if (live) show(wanted); };
    next.src = POSES[wanted];
    next.decode().then(done, done);
    return () => { live = false; };
  }, [wanted]);
  // The other poses wait until the page itself is on screen.
  useEffect(() => {
    const timer = window.setTimeout(() => { for (const src of Object.values(POSES)) new Image().src = src; }, 1500);
    return () => window.clearTimeout(timer);
  }, []);
  return <span className="painted-cat"><img key={shown} data-pose={shown} src={POSES[shown]} width={768} height={900} alt={`Matcha，${name}`} draggable={false}/></span>;
}
// Outside its room: one pose at a time, cut close around the cat. The three
// that a quick answer can ask for are all in place, so none arrives late.
const QUICK: Pose[] = ["stand", "jump", "sad"];
export function PaintedFigure({ pose, size, name }: { pose: Pose; size: number; name: string }) {
  return <span className="painted-figure" style={{ width: size * .94, height: size * 1.4 }} role="img" aria-label={`Matcha，${name}`}>
    {QUICK.map(id => <img key={id} src={POSES[id]} alt="" hidden={id !== pose} draggable={false}/>)}</span>;
}
export const PaintedFace = () => <span className="painted-face"><img src={stand} alt="" loading="lazy"/></span>;
