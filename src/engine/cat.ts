import type { Progress } from "../types";

// What Matcha the cat can become and wear. Only data lives here: duel.ts reads
// it while loading, so this file must not import another engine module.
// `was` is the level it took before V2.42. Whoever had opened that level keeps
// what it gave, even where the new level is further away.
export const FORMS = [
  { level: 1, was: 1, name: "抹茶幼貓", line: "剛從茶碗裡醒來" },
  { level: 30, was: 10, name: "見習茶師", line: "繫上圍裙，開始認真了" },
  { level: 60, was: 25, name: "茶刃遊俠", line: "帶著茶葉劍出門闖蕩" },
  { level: 120, was: 50, name: "翠玉騎士", line: "一路練出來的盔甲" },
  { level: 200, was: 100, name: "茶園貓王", line: "站上頂點的貓" },
] as const;
export const opened = (item: { level: number; was: number }, claimed: number, kept: number) => item.level <= claimed || item.was <= kept;

export type Slot = "outfit" | "hat" | "neck" | "fur" | "scene";
export const SLOTS: Record<Slot, { name: string; plain: string }> = {
  outfit: { name: "服裝", plain: "抹茶圍裙" },
  hat: { name: "頭飾", plain: "原本的樣子" }, neck: { name: "頸飾", plain: "不戴" },
  fur: { name: "毛色", plain: "抹茶奶油" }, scene: { name: "房間", plain: "晨光茶屋" },
};
// Furs are still earned and kept in the save; they only wait to be painted.
// Hats and collars waited too, from V2.45 until V2.47.3.
export const STORED: Slot[] = ["fur"];
export const stored = (slot: string) => STORED.includes(slot as Slot);
// Only the cat without clothes shows a bare neck, and the wizard's hat, the helmet and the crown come with the outfit.
export const BARE = "outfit-bare";
export const covers = (outfit: string | undefined, slot: Slot) => slot === "neck" ? outfit !== BARE : slot === "hat" && ["outfit-mage", "outfit-knight", "outfit-king"].includes(outfit ?? "");
// The café is still the old flat drawing and clashes with the painted cat. Whoever
// had it on sees the morning tea house until it is painted; the save keeps the choice.
export const roomShown = (scene?: string) => scene === "scene-cafe" ? undefined : scene;
// Matcha keeps the phone's hours: in bed from eleven to seven.
export const bedtime = (at: number) => { const hour = new Date(at).getHours(); return hour >= 23 || hour < 7; };
// Levels give these. None of them is in a chest.
// The ones with `sale` are bought in the daily shop (V2.43), at that rarity.
// The ones with `bosses` come from beating that many different weekly bosses.
// Outfits (V2.47) change how the whole cat looks and never how strong it is.
// `from` says where one comes from; `rank` is the step on the rank ladder.
// `match` is the room it looks best in ("plain" is the tea house): together they get a small effect.
// Whatever the source, an id in the inventory is owned, so a new source only
// has to put it there and no save needs a new field.
export type OutfitSource = "shop" | "rank" | "level";
export const GEAR: { id: string; slot: Slot; level: number; was: number; name: string; bosses?: number; sale?: string; rank?: number; from?: OutfitSource; match?: string }[] = [
  { id: "scene-cafe", slot: "scene", level: 1, was: 1, name: "抹茶咖啡館" },
  { id: "outfit-bare", slot: "outfit", level: 1, was: 1, from: "level", name: "原味抹茶貓" },
  { id: "hat-bow", slot: "hat", level: 1, was: 1, name: "茶綠蝴蝶結" },
  { id: "neck-bandana", slot: "neck", level: 1, was: 1, name: "鈴鐺領巾" },
  { id: "neck-bell", slot: "neck", level: 5, was: 5, name: "金鈴鐺" },
  { id: "outfit-warrior", slot: "outfit", level: 10, was: 10, from: "level", name: "見習劍士" },
  { id: "outfit-mage", slot: "outfit", level: 10, was: 10, from: "level", match: "scene-attic", name: "見習法師" },
  { id: "outfit-archer", slot: "outfit", level: 10, was: 10, from: "level", name: "見習弓箭手" },
  { id: "outfit-thief", slot: "outfit", level: 10, was: 10, from: "level", name: "見習盜賊" },
  { id: "hat-headset", slot: "hat", level: 12, was: 15, name: "電競耳機" },
  { id: "fur-hojicha", slot: "fur", level: 20, was: 20, name: "焙茶色" },
  { id: "scene-attic", slot: "scene", level: 30, was: 30, name: "觀星閣樓" },
  { id: "neck-scarf", slot: "neck", level: 36, was: 35, name: "紅圍巾" },
  { id: "scene-bamboo", slot: "scene", level: 44, was: 40, name: "晨霧竹林" },
  { id: "outfit-ranger", slot: "outfit", level: 60, was: 25, from: "level", name: "茶刃遊俠" },
  { id: "outfit-knight", slot: "outfit", level: 120, was: 50, from: "level", name: "翠玉騎士" },
  { id: "outfit-king", slot: "outfit", level: 200, was: 100, from: "level", name: "茶園貓王" },
  { id: "hat-scholar", slot: "hat", level: 68, was: 45, name: "學士帽" },
  { id: "neck-tie", slot: "neck", level: 76, was: 55, name: "上班族領帶" },
  { id: "fur-sesame", slot: "fur", level: 84, was: 60, name: "黑芝麻色" },
  { id: "hat-shades", slot: "hat", level: 92, was: 65, name: "大佬墨鏡" },
  { id: "scene-stage", slot: "scene", level: 100, was: 75, name: "決賽舞台" },
  { id: "fur-berry", slot: "fur", level: 130, was: 80, name: "草莓牛奶色" },
  { id: "neck-medal", slot: "neck", level: 140, was: 85, name: "冠軍金牌" },
  { id: "scene-stars", slot: "scene", level: 150, was: 90, name: "銀河屋頂" },
  { id: "hat-halo", slot: "hat", level: 160, was: 95, name: "天使光環" },
  { id: "fur-night", slot: "fur", level: 175, was: 150, name: "星夜色" },
  { id: "fur-aurora", slot: "fur", level: 188, was: 200, name: "極光色" },
  { id: "neck-spikes", slot: "neck", level: Infinity, was: Infinity, bosses: 3, name: "魔王項圈" },
  { id: "hat-horns", slot: "hat", level: Infinity, was: Infinity, bosses: 6, name: "魔王角" },
  { id: "scene-lair", slot: "scene", level: Infinity, was: Infinity, bosses: 9, name: "魔王城" },
  { id: "fur-ember", slot: "fur", level: Infinity, was: Infinity, bosses: 12, name: "餘燼黑" },
  { id: "fur-calico", slot: "fur", level: Infinity, was: Infinity, sale: "稀有", name: "三花色" },
  { id: "fur-neon", slot: "fur", level: Infinity, was: Infinity, sale: "史詩", name: "霓虹色" },
  { id: "scene-beach", slot: "scene", level: Infinity, was: Infinity, sale: "稀有", name: "海邊小屋" },
  { id: "scene-music", slot: "scene", level: Infinity, was: Infinity, sale: "史詩", name: "海風琴房" },
  { id: "scene-market", slot: "scene", level: Infinity, was: Infinity, sale: "史詩", name: "夜市小攤" },
  { id: "outfit-pink-dress", slot: "outfit", level: Infinity, was: Infinity, from: "shop", sale: "史詩", match: "scene-music", name: "粉色洋裝" },
  { id: "outfit-silver-armor", slot: "outfit", level: Infinity, was: Infinity, from: "rank", rank: 16, match: "scene-attic", name: "銀白盔甲" },
  { id: "outfit-raincoat", slot: "outfit", level: Infinity, was: Infinity, from: "shop", sale: "稀有", name: "黃色雨衣" },
  { id: "outfit-kimono", slot: "outfit", level: Infinity, was: Infinity, from: "shop", sale: "史詩", match: "plain", name: "水藍和服" },
];

// Worn on the player's own avatar, so they live with the other collectibles.
const catItem = (id: string, kind: "avatar" | "frame", level: number, was: number, name: string, rarity: string) => ({
  id, kind, name, rarity, level, was, limited: true as const, condition: `Matcha 升到 Lv.${level}`,
  test: (p: Progress) => opened({ level, was }, p.growth?.claimed ?? 1, p.growth?.kept ?? 1),
});
export const catItems = [
  catItem("avatar-cat-10", "avatar", 30, 10, "Matcha・見習茶師", "稀有"),
  catItem("avatar-cat-25", "avatar", 60, 25, "Matcha・茶刃遊俠", "史詩"),
  catItem("frame-cat-leaf", "frame", 52, 30, "茶葉旋風框", "史詩"),
  catItem("avatar-cat-50", "avatar", 120, 50, "Matcha・翠玉騎士", "史詩"),
  catItem("frame-cat-paw", "frame", 110, 70, "貓掌印記框", "史詩"),
  catItem("avatar-cat-100", "avatar", 200, 100, "Matcha・茶園貓王", "傳說"),
  catItem("frame-cat-king", "frame", 200, 100, "茶園貓王框", "傳說"),
];
