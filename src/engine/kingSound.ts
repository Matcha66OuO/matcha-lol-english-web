import { duckMusic } from "./music";
import { feel, playSound, soundOutput } from "./sfx";
import { loadSamples, playSample, vary, type Take } from "./samples";

// The blows of 魔王對決. Every boss with its own style has three sounds of its
// own: hitting you, being hit, going down.
const OWN: Record<string, readonly [string, string, string] | undefined> = {
  mummy: ["printer", "stamp", "shredder"], hydra: ["crash", "glitch", "powerOff"], ghost: ["chalk", "eraser", "bell"], shade: ["inkCut", "drip", "sliced"],
  fox: ["omikuji", "tuft", "vanish"], gargoyle: ["redPen", "chisel", "stone"], kraken: ["wave", "plop", "sink"], lava: ["paint", "squish", "sold"], storm: ["smashGlass", "crack", "shatter"],
  slime: ["snore", "boing", "alarm"], worm: ["dictionary", "paperTear", "bookShut"], vampire: ["contract", "voided", "ash"], ink: ["spill", "scribble", "drained"] };
const COMMON = ["hit1", "hit2", "hit3", "heavy1", "heavy2", "seal", "slash", "maul", "smash", "roar", "topple"];
/** Every file a fight with this boss can need. */
export const kingSamples = (id: string) => [...COMMON, ...OWN[id] ?? []];
export const loadKingSounds = (id: string) => loadSamples(kingSamples(id));

function play(name: string, take?: Take) {
  const output = soundOutput();
  return !!output && playSample(output, name, take);
}
let last = 0;
const pick = (name: string, count: number) => `${name}${(last = (last + 1 + Math.floor(Math.random() * (count - 1))) % count) + 1}`;

/** The player lands one. A streak hits harder; the finishing cut lands at .62 seconds, with its damage number. */
export function soundKingHit(id: string, { burst, broke, combo }: { burst: boolean; broke: boolean; combo: number }) {
  const own = OWN[id];
  feel(burst ? [0, 600, 30] : 12);
  if (burst) duckMusic(1100);
  if (burst) { play("seal", { gain: .75 }); play("slash"); }
  else {
    const strong = combo > 3;
    play(pick(strong ? "heavy" : "hit", strong ? 2 : 3), { gain: own ? .55 : 1, rate: vary() });
    if (own) play(own[1], { rate: vary(.03) });
  }
  // The combo's rising note stays on top of the blow, so a streak can be heard climbing.
  void playSound(broke ? "blast" : "hit", broke ? 1 : combo);
}
/** The boss lands one; in its last rage it hits harder. */
export function soundKingStrike(id: string, raging: boolean) {
  const own = OWN[id];
  feel([0, 200, 45]);
  duckMusic(700);
  const heard = play(raging ? "smash" : "maul", { gain: own ? .6 : 1, rate: vary(.03) });
  if (own) play(own[0]);
  if (!heard) void playSound("wrong");
}
export const soundKingRage = () => { feel([0, 40, 60, 90]); duckMusic(1300); play("roar"); };
export function soundKingFall(id: string) {
  const own = OWN[id];
  feel(own ? [0, 350, 60] : [0, 930, 60]);
  duckMusic(1700);
  play(own?.[2] ?? "topple");
}
