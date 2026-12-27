import type { Progress } from "../types";

// What Matcha the cat can become and wear. Only data lives here: duel.ts reads
// it while loading, so this file must not import another engine module.
export const FORMS = [
  { level: 1, name: "抹茶幼貓", line: "剛從茶碗裡醒來" },
  { level: 10, name: "見習茶師", line: "繫上圍裙，開始認真了" },
  { level: 25, name: "茶刃遊俠", line: "帶著茶葉劍出門闖蕩" },
  { level: 50, name: "翠玉騎士", line: "一路練出來的盔甲" },
  { level: 100, name: "喵上王者", line: "站上頂點的貓" },
] as const;

export type Slot = "hat" | "neck" | "fur" | "scene";
export const SLOTS: Record<Slot, { name: string; plain: string }> = {
  hat: { name: "頭飾", plain: "原本的樣子" }, neck: { name: "頸飾", plain: "不戴" },
  fur: { name: "毛色", plain: "抹茶奶油" }, scene: { name: "房間", plain: "抹茶咖啡館" },
};
// Levels give these. None of them is in a chest or for sale.
// The ones with `bosses` come from beating that many different weekly bosses.
export const GEAR: { id: string; slot: Slot; level: number; name: string; bosses?: number }[] = [
  { id: "neck-bell", slot: "neck", level: 5, name: "金鈴鐺" },
  { id: "hat-headset", slot: "hat", level: 15, name: "電競耳機" },
  { id: "fur-hojicha", slot: "fur", level: 20, name: "焙茶色" },
  { id: "neck-scarf", slot: "neck", level: 35, name: "紅圍巾" },
  { id: "scene-bamboo", slot: "scene", level: 40, name: "晨霧竹林" },
  { id: "hat-scholar", slot: "hat", level: 45, name: "學士帽" },
  { id: "neck-tie", slot: "neck", level: 55, name: "上班族領帶" },
  { id: "fur-sesame", slot: "fur", level: 60, name: "黑芝麻色" },
  { id: "hat-shades", slot: "hat", level: 65, name: "大佬墨鏡" },
  { id: "scene-stage", slot: "scene", level: 75, name: "決賽舞台" },
  { id: "fur-berry", slot: "fur", level: 80, name: "草莓牛奶色" },
  { id: "neck-medal", slot: "neck", level: 85, name: "冠軍金牌" },
  { id: "scene-stars", slot: "scene", level: 90, name: "銀河屋頂" },
  { id: "hat-halo", slot: "hat", level: 95, name: "天使光環" },
  { id: "fur-night", slot: "fur", level: 150, name: "星夜色" },
  { id: "fur-aurora", slot: "fur", level: 200, name: "極光色" },
  { id: "neck-spikes", slot: "neck", level: Infinity, bosses: 3, name: "魔王項圈" },
  { id: "hat-horns", slot: "hat", level: Infinity, bosses: 6, name: "魔王角" },
  { id: "scene-lair", slot: "scene", level: Infinity, bosses: 9, name: "魔王城" },
  { id: "fur-ember", slot: "fur", level: Infinity, bosses: 12, name: "餘燼黑" },
];

// Worn on the player's own avatar, so they live with the other collectibles.
const catItem = (id: string, kind: "avatar" | "frame", level: number, name: string, rarity: string) => ({
  id, kind, name, rarity, level, limited: true as const, condition: `Matcha 升到 Lv.${level}`,
  test: (p: Progress) => (p.growth?.claimed ?? 1) >= level,
});
export const catItems = [
  catItem("avatar-cat-10", "avatar", 10, "Matcha・見習茶師", "稀有"),
  catItem("avatar-cat-25", "avatar", 25, "Matcha・茶刃遊俠", "史詩"),
  catItem("frame-cat-leaf", "frame", 30, "茶葉旋風框", "史詩"),
  catItem("avatar-cat-50", "avatar", 50, "Matcha・翠玉騎士", "史詩"),
  catItem("frame-cat-paw", "frame", 70, "貓掌印記框", "史詩"),
  catItem("avatar-cat-100", "avatar", 100, "Matcha・喵上王者", "傳說"),
  catItem("frame-cat-king", "frame", 100, "喵上王者框", "傳說"),
];
