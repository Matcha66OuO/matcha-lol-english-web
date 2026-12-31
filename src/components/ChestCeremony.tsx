import { HexChest } from "./HexChest";
import { useEffect, useRef, useState } from "react";
import { CHEST_COST, COLLECTIBLES, wornBadge, type Collectible } from "../engine/duel";
import { SETS, setOwned } from "../engine/sets";
import { playSound } from "../engine/sfx";
import type { Progress } from "../types";
import { AvatarSkin } from "./AvatarSkin";
import { BadgeArt } from "./BadgeArt";
import { Action } from "./ui";

const kindLabel: Record<Collectible["kind"], string> = {
  avatar: "頭像造型", frame: "特效框", title: "稱號", badge: "徽章",
  cardSkin: "題卡皮膚", theme: "背景主題", victory: "勝利特效", soundPack: "音效包",
};

function Preview({ item, progress }: { item: Collectible; progress: Progress }) {
  const { id, kind, name } = item;
  const gear = progress.equipped;
  switch (kind) {
    case "avatar": case "frame":
      return <AvatarSkin id={kind === "avatar" ? id : gear?.avatar} frame={kind === "frame" ? id : gear?.frame} size={112}/>;
    case "soundPack":
      return <button disabled={!progress.sound} onClick={() => void playSound("correct", 1, id)}>
        {progress.sound ? "♫ 點擊試聽" : "♫ 音效已關閉"}</button>;
    case "victory":
      return <div className={`victory-${id}`}>VICTORY<div className="victory-fx"><i/><i/><i/><i/><i/><i/></div></div>;
    case "theme": case "cardSkin":
      return <div className="swatch" data-theme={id} data-card-skin={id}>
        <div className={kind === "cardSkin" ? "question-card" : ""}>✦ MATCHA ✦</div></div>;
    case "badge": return <BadgeArt id={id} size={112}/>;
    case "title": return <div><AvatarSkin id={gear?.avatar} frame={gear?.frame} size={64}/><p>〈{name}〉</p></div>;
  }
}

// The bought chest, and the free daily and weekly ones, which may hold coins
// with or without a collectible.
export function ChestCeremony({ item, coins = 0, title, progress, guaranteed = false, duplicate = false, onClose, onEquip, again, closeLabel = "返回收藏" }: {
  item?: Collectible; coins?: number; title?: string; progress: Progress; guaranteed?: boolean; duplicate?: boolean; onClose: () => void;
  onEquip?: () => void; again?: () => void; closeLabel?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, reveal] = useState(false);
  const [ready, enable] = useState(false);

  const rarity = item?.rarity ?? "稀有";
  // The save already holds the prize, so a finished set shows as complete.
  const set = item && SETS.find(entry => (entry.items as readonly string[]).includes(item.id));
  const owned = set ? setOwned(progress, set) : 0;
  const equipped = !!item && (item.kind === "badge" ? wornBadge(progress.equipped) === item.id : progress.equipped?.[item.kind] === item.id);
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    const charge = setTimeout(() => reveal(true), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1500);
    return () => { clearTimeout(charge); node?.close(); };
  }, []);
  useEffect(() => {
    if (!open) return;
    // A second tap on the bursting chest must never buy another one.
    const unlock = setTimeout(() => enable(true), 1450);
    return () => clearTimeout(unlock);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    void playSound("burst");
    const flip = setTimeout(() => void playSound("flip"), 320);
    const sparkle = setTimeout(() => {
      void playSound("spark", ["普通","稀有","史詩","傳說"].indexOf(rarity));
    }, 850);
    dialog.current?.focus({ preventScroll: true });
    return () => { clearTimeout(flip); clearTimeout(sparkle); };
  }, [open, rarity]);
  return <dialog className="chest-stage" ref={dialog} aria-label="寶箱獎勵" data-rarity={open ? rarity : "稀有"}
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <button className="charging" data-open={open} disabled={open} aria-hidden={open} onClick={() => reveal(true)}>
      <HexChest kind={!title ? "shop" : title === "每日寶箱" ? "daily" : "weekly"}/>
      <span className="embers" aria-hidden="true">{Array.from({length:18}, (_,i) =>
        <i key={i} style={{left: (i * 37 % 96) + "%", animationDelay: -(i * .21) + "s"}}/>)}</span>
      <span>{title ? `${title} · ` : ""}點擊開啟寶箱</span>
    </button>
    {open && <div className="drop">
      <div className="rays" aria-hidden="true">{Array.from({length:24},(_,i) =>
        <i key={i} style={{rotate: i * 15 + "deg", animationDelay: i % 5 * .07 + "s"}}/>)}</div>
      <div className="prize-camera"><div className="prize-flip">
        <div className="prize-back" aria-hidden="true">
          <svg viewBox="0 0 160 180" width="160" fill="none" stroke="currentColor" strokeLinejoin="round">
            <path d="M80 6 152 48V132L80 174 8 132V48Z" strokeWidth="3"/>
            <path d="M80 15 144 52V128L80 165 16 128V52Z M80 6V36M80 144V174M8 48 34 63M126 117 152 132M8 132 34 117M126 63 152 48"/>
            <path d="M80 36 126 63V117L80 144 34 117V63Z" strokeWidth="4" fill="#071728"/>
            <path d="M80 47 114 90 80 133 46 90Z" fill="currentColor" fillOpacity=".26"/>
            <path d="M80 57 88 82 107 90 88 98 80 123 72 98 53 90 72 82Z" fill="currentColor"/>
            <path d="M80 76 87 90 80 104 73 90Z" fill="#fff"/>
          </svg>
        </div>
        {!item ? <article className="prize"><b>{title}</b><div className="gift-coins"><i aria-hidden="true"/>+{coins}</div><h2>金幣入袋</h2></article>
        : <article className="prize">
        {duplicate ? <span className="reward">重複收藏 · 🪙 {CHEST_COST} 全額退回</span> : <b>NEW!</b>}<small>{guaranteed && "保底觸發 · "}{item.rarity} · {kindLabel[item.kind]}</small>
        <Preview item={item} progress={progress}/><h2>{item.name}</h2>
        {coins > 0 && <span className="reward">🪙 +{coins}</span>}
        {set && !duplicate && <span className="set-done">{owned === set.items.length
          ? `集滿「${set.name}」，解鎖${COLLECTIBLES.find(entry => entry.id === set.frame)?.name}！` : `「${set.name}」套組 ${owned}/${set.items.length}`}</span>}
        </article>}
      </div></div>
      {item && onEquip && <Action className="action-primary" disabled={equipped} onClick={onEquip}>{equipped ? item.kind === "theme" ? `已套用背景：${item.name} ✓` : "已裝備 ✓" : "立即裝備"}</Action>}
      {again && <Action disabled={!ready} onClick={again}>再開一箱 · 🪙 {CHEST_COST}</Action>}
      <Action className={item ? undefined : "action-primary"} onClick={onClose}>{closeLabel}</Action>
    </div>}
  </dialog>;
}
