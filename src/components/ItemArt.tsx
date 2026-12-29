import type { Collectible } from "../engine/duel";
import type { Equipped } from "../types";
import { AvatarSkin } from "./AvatarSkin";
import { BadgeArt } from "./BadgeArt";

export const KIND_LABEL: Record<Collectible["kind"], string> = {
  avatar: "頭像", frame: "特效框", title: "稱號", badge: "徽章",
  cardSkin: "題卡", theme: "背景", victory: "勝利特效", soundPack: "音效",
};

/** What a collectible looks like, at any size. A frame is shown on the player's own avatar. */
export function ItemArt({ item, size, gear, locked = false }: { item: Collectible; size: number; gear?: Partial<Equipped>; locked?: boolean }) {
  switch (item.kind) {
    case "avatar": return <AvatarSkin id={item.id} size={size} label={item.name}/>;
    case "frame": return <AvatarSkin id={gear?.avatar} frame={item.id} size={Math.round(size * .74)} label={item.name}/>;
    case "badge": return <BadgeArt id={item.id} size={size} locked={locked}/>;
    case "theme": case "cardSkin": return <span className="swatch item-swatch" style={{ width: size, height: size }} data-theme={item.kind === "theme" ? item.id : undefined}
      data-card-skin={item.kind === "cardSkin" ? item.id : undefined} aria-hidden="true">{item.kind === "cardSkin" && <span className="question-card">Aa</span>}</span>;
    case "title": return <span className="item-title" style={{ width: size, height: size * .5, fontSize: Math.max(11, size * .24) }} aria-hidden="true">稱號</span>;
    default: return <span className="item-glyph" style={{ width: size, height: size }} aria-hidden="true">{item.kind === "soundPack" ? "♫" : "✦"}</span>;
  }
}
