import fieldPicture from "../art/brawl/field.webp";
import catPicture from "../art/brawl/cat-base.webp";
import armPicture from "../art/brawl/cat-arm.webp";

// The fight above the word in 單字亂鬥 (V2.52): one canvas where every right
// answer sends a stationery monster flying. It only draws. Nothing here decides
// a score, holds up an answer or covers the word and its options.
const MOBS = import.meta.glob<string>("../art/brawl/*-{walk,hit}.webp", { eager: true, import: "default" });
const KINDS = ["mail", "pencil", "tape", "scissors", "stapler", "book"] as const;
type Kind = typeof KINDS[number];
type Colors = readonly [string, string];
type Mob = { kind: Kind; x: number; step: number; bite: number };
type Flying = { kind: Kind; x: number; y: number; vx: number; vy: number; spin: number; angle: number; age: number; near: boolean; bounced: boolean };
type Effect = { age: number; life: number; wait: number; x: number; y: number } & (
  | { kind: "spark"; vx: number; vy: number; size: number; color: string }
  | { kind: "cut"; size: number; turn: number; flip: number; colors: Colors }
  | { kind: "star"; size: number; color: string }
  | { kind: "ring"; size: number; color: string }
  | { kind: "bolt"; bend: number; colors: Colors }
  | { kind: "points"; text: string; size: number; color: string });

/** 0 to 3: how big the blows are at this combo. */
export const blowTier = (combo: number) => combo >= 20 ? 3 : combo >= 10 ? 2 : combo >= 5 ? 1 : 0;
export const FEVER = 10;
const COLORS: readonly Colors[] = [["#ffffff", "#8ff5c0"], ["#eafff2", "#41e58d"], ["#fff6c9", "#ffb52e"], ["#ffe3f6", "#ff4fa3"]];
const GOLD = "#ffe08a", WAITING = 4, MOST_EFFECTS = 90, MOST_FLYING = 10;
// The cat is drawn from two pictures cut from one painting; these are its measures.
const FOOT = [505, 731], BASE = [207, 200, 478, 530], ARM = [614, 355, 190, 244], PIVOT = [655, 545], CAT_SCALE = .235;
const MOB_SCALE = .4;

const pictures = new Map<string, HTMLImageElement>();
/** Fetches the pictures while the player is still on the opening screen. */
export function loadArena() {
  if (pictures.size) return;
  const all = { field: fieldPicture, cat: catPicture, arm: armPicture,
    ...Object.fromEntries(Object.entries(MOBS).map(([path, url]) => [path.slice(path.lastIndexOf("/") + 1, -5), url])) };
  for (const [name, url] of Object.entries(all)) {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    pictures.set(name, image);
  }
}
const picture = (name: string) => {
  const image = pictures.get(name);
  return image?.complete && image.naturalWidth ? image : undefined;
};

export class BrawlArena {
  hurry = false;
  kills = 0;
  readonly queue: Mob[] = [];
  flying: Flying[] = [];
  effects: Effect[] = [];
  private readonly canvas: HTMLCanvasElement;
  private readonly calm: boolean;
  private readonly random: () => number;
  private width = 0; private height = 0; private ground = 0; private sharp = 2;
  private time = 0; private stop = 0; private shake = 0; private flash = 0; private red = 0;
  private dash = 0; private swing = 0; private hurt = 0; private high = false;
  private fever = false;
  private slow = 0; private frames = 0;

  /** `calm` leaves out shaking, flashes and speed lines for people who asked their phone for less motion. */
  constructor(canvas: HTMLCanvasElement, calm = false, random: () => number = Math.random) {
    this.canvas = canvas;
    this.calm = calm;
    this.random = random;
    this.resize();
    for (let i = 0; i < WAITING; i++) this.queue.push(this.mob(this.width + 60 + i * 70));
  }

  resize() {
    const box = this.canvas.getBoundingClientRect();
    this.width = box.width;
    this.height = box.height;
    this.ground = box.height - 30;
    const sharp = Math.min(this.sharp, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(box.width * sharp);
    this.canvas.height = Math.round(box.height * sharp);
  }

  private pick<T>(list: readonly T[]) { return list[Math.floor(this.random() * list.length)]; }
  private mob(x: number): Mob { return { kind: this.pick(KINDS), x, step: this.random() * 6, bite: 0 }; }
  private add(effect: Effect) { if (this.effects.length < MOST_EFFECTS) this.effects.push(effect); }
  private sparks(x: number, y: number, count: number, colors: readonly string[], speed: number) {
    for (let i = 0; i < count; i++) {
      const angle = this.random() * Math.PI * 2, v = speed * (.35 + this.random() * .8);
      this.add({ kind: "spark", age: 0, wait: 0, life: .28 + this.random() * .3, x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 90, size: 2 + this.random() * 3.5, color: this.pick(colors) });
    }
  }
  private launch({ kind, x }: Mob, speed: number) {
    const angle = -.35 - this.random() * .75;
    this.kills++;
    this.flying.push({ kind, x, y: 0, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, angle: 0, age: 0,
      spin: (this.random() < .5 ? -1 : 1) * (9 + this.random() * 10), near: this.random() < .3, bounced: false });
    if (this.flying.length > MOST_FLYING) this.flying.shift();
  }

  /** A right answer. `burst` is the combo when it is one worth clearing the screen for. */
  hit(combo: number, points: number, burst = 0) {
    const tier = blowTier(combo), colors = COLORS[tier];
    const front = this.queue.splice(0, burst ? WAITING : Math.max(1, tier));
    const x = Math.min(this.width - 60, Math.max(front[0].x, this.width * .56)), y = this.ground - 42;
    front[0].x = x;
    front.forEach((mob, i) => this.launch(mob, 640 + tier * 110 + i * 60));
    while (this.queue.length < WAITING) this.queue.push(this.mob(Math.max(this.width + 30, ...this.queue.map(mob => mob.x + 62))));
    this.dash = this.swing = 1;
    this.high = !this.high;
    this.fever = combo >= FEVER;
    const turn = this.high ? 1 : -1, at = { age: 0, wait: 0 };
    this.add({ kind: "cut", ...at, life: .2, x: x - 12, y, size: 62 + tier * 17 + (burst ? 40 : 0), turn: turn * -.52, flip: turn, colors });
    if (tier) this.add({ kind: "cut", ...at, wait: .045, life: .24, x: x - 4, y: y - 4, size: 50 + tier * 16, turn: turn * .65, flip: -turn, colors });
    this.add({ kind: "star", ...at, life: .13, x, y, size: 40 + tier * 11, color: colors[0] });
    this.sparks(x, y, 8 + tier * 5 + (burst ? 22 : 0), [...colors, GOLD], 400 + tier * 90);
    if (tier === 3) for (let i = 0; i < 3; i++) this.add({ kind: "bolt", ...at, wait: i * .035, life: .2, x: this.width * (.52 + i * .17), y: 0, bend: this.random() * 40, colors });
    if (burst) for (const [size, life, wait] of [[260, .5, 0], [170, .4, .06]]) this.add({ kind: "ring", age: 0, wait, life, x, y, size, color: colors[1] });
    this.add({ kind: "points", ...at, life: .6, x: x + 4, y: y - 52, text: `+${points}`, size: 23 + tier * 4, color: tier > 1 ? "#ffe28a" : "#ffffff" });
    this.stop = burst ? .11 : .035 + tier * .008;
    this.shake = burst ? 15 : 4 + tier * 2.2;
    this.flash = burst ? .8 : tier > 1 ? .2 : .1;
  }

  /** A wrong answer: the first monster in line hits back. */
  miss() {
    this.fever = false;
    this.queue[0].bite = this.hurt = this.red = 1;
    this.shake = 12;
    this.add({ kind: "star", age: 0, wait: 0, life: .16, x: 104, y: this.ground - 48, size: 36, color: "#ffffff" });
    this.sparks(104, this.ground - 48, 10, ["#ff8a7a", "#ffd0c8"], 420);
  }

  /** Time is up: one last blow clears everything that is left. */
  finale() {
    const x = this.width * .62, y = this.ground - 48, colors = COLORS[3];
    this.queue.splice(0).forEach((mob, i) => this.launch(mob, 760 + i * 70));
    this.dash = this.swing = 1;
    this.add({ kind: "cut", age: 0, wait: 0, life: .4, x, y, size: 150, turn: -.4, flip: 1, colors });
    this.add({ kind: "ring", age: 0, wait: 0, life: .7, x, y, size: 320, color: colors[1] });
    this.sparks(x, y, 40, [...colors, GOLD], 620);
    this.stop = .14;
    this.shake = 18;
    this.flash = 1;
    this.hurry = false;
  }

  /** Draws the next frame, `seconds` after the last one. */
  tick(seconds: number) {
    this.watchSpeed(seconds);
    const dt = Math.min(.05, seconds);
    this.time += dt;
    // The moment of impact holds still, which is what makes it feel heavy.
    if (this.stop > 0) this.stop -= dt;
    else this.move(dt);
    this.draw();
  }

  // A phone that cannot keep up gets fewer pixels to fill.
  private watchSpeed(seconds: number) {
    this.frames++;
    // Battery savers draw 30 frames a second on purpose, so that alone never costs more than one step.
    if (seconds > (this.sharp > 1.5 ? .026 : .04)) this.slow++;
    if (this.frames < 60) return;
    if (this.slow > 24 && this.sharp > 1) { this.sharp = this.sharp > 1.5 ? 1.5 : 1; this.resize(); }
    this.frames = this.slow = 0;
  }

  private move(dt: number) {
    const fade = (value: number, seconds: number) => Math.max(0, value - dt / seconds);
    this.dash = fade(this.dash, .24);
    this.swing = fade(this.swing, .2);
    this.hurt = fade(this.hurt, .55);
    this.flash = fade(this.flash, .2);
    this.red = fade(this.red, .5);
    this.shake *= Math.exp(-dt * 13);
    this.queue.forEach((mob, i) => {
      mob.x += (this.width * .7 + i * 62 - mob.x) * Math.min(1, dt * (this.fever ? 17 : 12));
      mob.step += dt * 11;
      mob.bite = fade(mob.bite, .4);
    });
    for (const one of this.flying) {
      one.age += dt;
      one.x += one.vx * dt;
      one.y += one.vy * dt;
      one.vy += 820 * dt;
      one.angle += one.spin * dt;
      if (one.x > this.width - 26 && !one.bounced) {
        one.bounced = true;
        one.vx *= -.45;
        one.spin *= -1.3;
        this.sparks(this.width - 10, this.ground + one.y - 40, 4, ["#ffffff", GOLD], 260);
      }
    }
    this.flying = this.flying.filter(one => one.y < 170 && one.age < 1.3);
    for (const effect of this.effects) {
      if (effect.wait > 0) { effect.wait -= dt; continue; }
      effect.age += dt;
      if (effect.kind !== "spark") continue;
      effect.x += effect.vx * dt;
      effect.y += effect.vy * dt;
      effect.vy += 700 * dt;
      effect.vx *= 1 - dt * 2;
    }
    this.effects = this.effects.filter(effect => effect.age < effect.life);
  }

  private draw() {
    const g = this.canvas.getContext("2d");
    if (!g || !this.width) return;
    const { width, height, ground, time } = this, scale = this.canvas.width / width;
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.clearRect(0, 0, width, height);
    if (this.shake > .3 && !this.calm) g.translate(Math.sin(time * 97) * this.shake * .7, Math.cos(time * 83) * this.shake * .5);
    this.drawField(g);
    for (const mob of [...this.queue].reverse()) {
      const hop = Math.abs(Math.sin(mob.step)) * 7, bite = Math.sin(mob.bite * Math.PI), x = mob.x - bite * 110;
      this.shadow(g, x, 28);
      this.drawMob(g, `${mob.kind}-walk`, x, ground - hop - bite * 18, Math.sin(mob.step) * .07 - bite * .3, 1 + bite * .15);
    }
    this.drawCat(g);
    for (const one of this.flying) this.drawMob(g, `${one.kind}-hit`, one.x, ground + one.y, one.angle, 1 + one.age * (one.near ? 1.1 : -.15));
    for (const effect of this.effects) if (effect.wait <= 0) this.drawEffect(g, effect);
    g.setTransform(scale, 0, 0, scale, 0, 0);
    if (this.flash > 0 && !this.calm) {
      g.globalAlpha = this.flash * .5;
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, width, height);
    }
    const edge = Math.max(this.red * .7, this.hurry ? this.calm ? .3 : .28 + .16 * Math.sin(time * 14) : 0);
    if (edge > 0) {
      const glow = g.createRadialGradient(width / 2, height / 2, height * .35, width / 2, height / 2, width * .72);
      glow.addColorStop(0, "#ff2a1a00");
      glow.addColorStop(1, "#ff2a1a");
      g.globalAlpha = edge;
      g.fillStyle = glow;
      g.fillRect(0, 0, width, height);
    }
    g.globalAlpha = 1;
  }

  private shadow(g: CanvasRenderingContext2D, x: number, size: number) {
    g.fillStyle = "#00000066";
    g.beginPath();
    g.ellipse(x, this.ground + 4, size, size / 5, 0, 0, Math.PI * 2);
    g.fill();
  }

  private drawField(g: CanvasRenderingContext2D) {
    const { width, height, ground, time, fever } = this, field = picture("field");
    if (field) {
      const wide = (height + 30) * field.width / field.height;
      const from = this.calm ? 0 : time * (this.hurry ? 70 : fever ? 34 : 6) % wide;
      for (let x = -from - 20; x < width + 20; x += wide) g.drawImage(field, x, -24, wide + 1, height - 10);
    }
    g.fillStyle = fever ? "#2a0c3ea8" : "#06182099";
    g.fillRect(-30, -30, width + 60, height + 60);
    if ((fever || this.hurry) && !this.calm) {
      g.fillStyle = this.hurry ? "#ff9d6c55" : "#ffd97850";
      for (let i = 0; i < 16; i++) {
        const angle = i / 16 * Math.PI * 2 + Math.floor(time * 20) * 1.7, thin = .018 + i * 7 % 5 * .004;
        g.beginPath();
        for (const [turn, far] of [[0, 120], [-thin, 520], [thin, 520]]) g.lineTo(width * .56 + Math.cos(angle + turn) * far, ground - 46 + Math.sin(angle + turn) * far);
        g.fill();
      }
    }
    for (const [color, y, w, h] of [[fever ? "#5b2a7a" : "#1d4b46", 38, .75, 46], ["#ffffff18", 34, .68, 38]] as const) {
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(width / 2, ground + y, width * w, h, 0, 0, Math.PI * 2);
      g.fill();
    }
  }

  private drawMob(g: CanvasRenderingContext2D, name: string, x: number, y: number, angle: number, size: number) {
    const image = picture(name);
    if (!image) return;
    const w = image.width * MOB_SCALE * size, h = image.height * MOB_SCALE * size;
    g.save();
    g.translate(x, y - h / 2);
    g.rotate(angle);
    g.drawImage(image, -w / 2, -h / 2, w, h);
    g.restore();
  }

  private drawCat(g: CanvasRenderingContext2D) {
    const base = picture("cat"), arm = picture("arm");
    if (!base || !arm) return;
    const { time, ground, swing } = this;
    const dash = this.dash && Math.sin(Math.min(1, (1 - this.dash) * 3.2 + .35) * Math.PI / 2) * Math.min(1, this.dash * 1.7);
    const hurt = Math.sin(this.hurt * Math.PI), x = 88 + dash * this.width * .27 - hurt * 34, y = ground - Math.abs(Math.sin(time * 4)) * 2 - dash * 8;
    this.shadow(g, x, 34);
    if (this.fever) {
      const glow = g.createRadialGradient(x, y - 52, 10, x, y - 52, 92);
      glow.addColorStop(0, "#ffe28acc");
      glow.addColorStop(.6, "#ffb52e55");
      glow.addColorStop(1, "#ffb52e00");
      g.fillStyle = glow;
      g.fillRect(x - 95, y - 150, 190, 190);
    }
    g.save();
    // Blinks when hit. Safari has no canvas filters, so it fades instead.
    if (hurt > .05) g.globalAlpha = this.calm || Math.floor(time * 18) % 2 ? .6 : 1;
    g.translate(x, y);
    g.rotate(dash * .12 - hurt * .35);
    g.scale(CAT_SCALE * (1 + dash * .08), CAT_SCALE * (1 - dash * .04));
    g.drawImage(base, BASE[0] - FOOT[0], BASE[1] - FOOT[1], BASE[2], BASE[3]);
    g.translate(PIVOT[0] - FOOT[0], PIVOT[1] - FOOT[1]);
    g.rotate(swing > 0 ? this.high ? -1.25 + (1 - swing) * 2.7 : 1.1 - (1 - swing) * 2.3 : Math.sin(time * 3.4) * .06);
    g.drawImage(arm, ARM[0] - PIVOT[0], ARM[1] - PIVOT[1], ARM[2], ARM[3]);
    g.restore();
  }

  private drawEffect(g: CanvasRenderingContext2D, effect: Effect) {
    const done = effect.age / effect.life, left = 1 - done, { x, y } = effect;
    g.save();
    g.globalAlpha = Math.min(1, left * 1.6);
    switch (effect.kind) {
      case "spark":
        g.fillStyle = effect.color;
        g.beginPath();
        g.arc(x, y, effect.size * left, 0, Math.PI * 2);
        g.fill();
        break;
      case "cut": {
        const r = effect.size * (.75 + done * .45), from = -1.5 + done * .5, to = -1.5 + Math.min(1, done * 3.4) * 3;
        g.translate(x, y);
        g.rotate(effect.turn);
        g.scale(1, effect.flip);
        g.globalCompositeOperation = "lighter";
        for (const [color, share] of [[effect.colors[1], 1], [effect.colors[0], .5]] as const) {
          const thick = .42 * left * share;
          g.fillStyle = color;
          g.beginPath();
          g.arc(0, 0, r, from, to);
          g.arc(-r * thick * 1.1, 0, r * (1 - thick * .35), to, from, true);
          g.closePath();
          g.fill();
        }
        break;
      }
      case "star":
        g.fillStyle = effect.color;
        g.beginPath();
        for (let i = 0; i < 16; i++) {
          const r = (i % 2 ? .38 : 1) * effect.size * (.6 + done * .7), angle = .3 + i * Math.PI / 8;
          g.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
        }
        g.fill();
        break;
      case "ring":
        g.strokeStyle = effect.color;
        g.lineWidth = 16 * left;
        g.beginPath();
        g.arc(x, y, effect.size * (1 - left ** 3), 0, Math.PI * 2);
        g.stroke();
        break;
      case "bolt":
        g.globalCompositeOperation = "lighter";
        g.lineJoin = "round";
        for (const [color, thick] of [[effect.colors[1], 11], [effect.colors[0], 4]] as const) {
          g.strokeStyle = color;
          g.lineWidth = thick * left;
          g.beginPath();
          g.moveTo(x + 20, -10);
          for (let i = 1; i < 6; i++) g.lineTo(x + Math.sin(i * 9 + effect.bend) * 15, (this.ground + 4) * i / 5);
          g.stroke();
        }
        break;
      case "points": {
        const size = 1 + Math.max(0, .12 - effect.age) * 5;
        g.globalAlpha = Math.min(1, left * 2.4);
        g.translate(x, y - done * 44);
        g.scale(size, size);
        g.font = `900 ${effect.size}px Rajdhani, "Noto Sans TC", sans-serif`;
        g.textAlign = "center";
        g.lineJoin = "round";
        g.lineWidth = 6;
        g.strokeStyle = "#0a1428";
        g.strokeText(effect.text, 0, 0);
        g.fillStyle = effect.color;
        g.fillText(effect.text, 0, 0);
      }
    }
    g.restore();
  }
}
