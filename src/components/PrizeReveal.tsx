import { useContext, useEffect, useRef, useState } from "react";
import { SLOTS, stored, type Slot } from "../engine/cat";
import { COLLECTIBLES, type Collectible } from "../engine/duel";
import { playSound } from "../engine/sfx";
import type { Good } from "../engine/shop";
import type { Equipped } from "../types";
import { ItemArt, KIND_LABEL } from "./ItemArt";
import { JourneyActions } from "./journeyActions";
import { CatRoom, GearArt } from "./MatchaCat";
import { OutfitArt, PaintedFigure } from "./PaintedCat";
import { Action } from "./ui";
import "./cat.css";

export const kindName = (kind: Good["kind"]) => kind in SLOTS ? `貓咪${SLOTS[kind as Slot].name}` : KIND_LABEL[kind as Collectible["kind"]];

export function GoodArt({ good, size, gear }: { good: Good; size: number; gear?: Partial<Equipped> }) {
  if (good.kind === "scene") return <CatRoom scene={good.id} className="good-room"/>;
  if (good.kind === "outfit") return <OutfitArt id={good.id} size={size * 1.5}/>;
  if (good.kind in SLOTS) return <GearArt id={good.id} slot={good.kind as Slot} size={size}/>;
  return <ItemArt item={COLLECTIBLES.find(item => item.id === good.id)!} size={size} gear={gear}/>;
}

// Something won or bought steps into the light. The save already holds it, so
// closing early loses nothing.
export function PrizeReveal({ good, tag, gear, onEquip, close }: {
  good: Good; tag: string; gear?: Partial<Equipped>; onEquip: (id: string, kind: Collectible["kind"]) => void; close: () => void;
}) {
  const actions = useContext(JourneyActions);
  const dialog = useRef<HTMLDialogElement>(null);
  const [shown, reveal] = useState(false);
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  useEffect(() => {
    void playSound("shake");
    const timer = window.setTimeout(() => { reveal(true); void playSound("prize"); },
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 900);
    return () => window.clearTimeout(timer);
  }, []);
  const cat = good.kind in SLOTS;
  const wear = () => {
    if (cat) actions?.dress(good.kind as Slot, good.id); else onEquip(good.id, good.kind as Collectible["kind"]);
    void playSound("dress");
    close();
  };
  return <dialog ref={dialog} className="cat-ceremony prize-reveal" aria-label={`${tag}：${good.name}`} data-rarity={good.rarity} data-shown={shown || undefined}
    onCancel={event => { event.preventDefault(); close(); }}>
    <div className="cat-rays" aria-hidden="true"/>
    <div className="cat-ceremony-body">
      <p className="cat-ceremony-tag">{shown ? tag : "會是什麼樣子呢…"}</p>
      <div className="cat-ceremony-cat" data-charging={!shown || undefined}>
        {good.kind === "outfit" ? <PaintedFigure wear={{ outfit: good.id }} pose={shown ? "jump" : "stand"} size={190} name={good.name}/>
          : <div className="prize-art"><GoodArt good={good} size={150} gear={gear}/></div>}</div>
      {shown && <>
        <h2 className="prize-name">{good.name}</h2>
        <p className="cat-ceremony-name">{kindName(good.kind)} · {good.rarity}</p>
        <div className="cat-ceremony-actions">
          <Action onClick={close}>先收著</Action>
          {!stored(good.kind) && <Action className="action-primary" onClick={wear}>馬上換上</Action>}
        </div>
      </>}
    </div>
  </dialog>;
}
