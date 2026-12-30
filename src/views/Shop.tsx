import { useContext, useEffect, useState, type ReactNode } from "react";
import { Clock3, Sparkles } from "lucide-react";
import { ItemArt, KIND_LABEL } from "../components/ItemArt";
import { JourneyActions } from "../components/journeyActions";
import { CatRoom, GearArt } from "../components/MatchaCat";
import { OutfitArt } from "../components/PaintedCat";
import { Sheet } from "../components/Sheet";
import { SLOTS, stored, type Slot } from "../engine/cat";
import { COLLECTIBLES, type Collectible } from "../engine/duel";
import { growthStatus } from "../engine/growth";
import { goodOf, goodsLeft, openShop, OUTFIT_PRICE, PRICE, priceOf, SHOP_ODDS, WISH_DAYS, wishOf, type Good } from "../engine/shop";
import type { Equipped, Progress } from "../types";
import "./shop.css";

const kindName = (kind: Good["kind"]) => kind in SLOTS ? `貓咪${SLOTS[kind as keyof typeof SLOTS].name}` : KIND_LABEL[kind as Collectible["kind"]];

export function GoodArt({ good, size, gear }: { good: Good; size: number; gear?: Partial<Equipped> }) {
  if (good.kind === "scene") return <CatRoom scene={good.id} className="good-room"/>;
  if (good.kind === "outfit") return <OutfitArt id={good.id} size={size * 1.5}/>;
  if (good.kind in SLOTS) return <GearArt id={good.id} slot={good.kind as Slot} size={size}/>;
  return <ItemArt item={COLLECTIBLES.find(item => item.id === good.id)!} size={size} gear={gear}/>;
}

function untilMidnight(at: number) {
  const night = new Date(at);
  night.setHours(24, 0, 0, 0);
  const minutes = Math.max(1, Math.ceil((night.getTime() - at) / 60000));
  return minutes >= 60 ? `${Math.floor(minutes / 60)} 小時後換新貨` : `${minutes} 分鐘後換新貨`;
}
const dayLabel = (day: number) => { const date = new Date(day * 86400000); return `${date.getUTCMonth() + 1}/${date.getUTCDate()}`; };

function WishPicker({ p, gear, close, onWish }: { p: Progress; gear?: Partial<Equipped>; close: () => void; onWish: (id: string) => void }) {
  const left = goodsLeft(p);
  const kinds = [...new Set(left.map(item => item.kind))];
  const [kind, setKind] = useState(kinds[0]);
  const current = wishOf(p)?.item.id;
  const items = left.filter(item => item.kind === kind).sort((a, b) => Number(b.fresh) - Number(a.fresh) || priceOf(a) - priceOf(b));
  return <Sheet title="許一個願" close={close}>
    <p className="wish-note">選一件想要的，明天起 {WISH_DAYS} 天內一定上架，上架後會留著等你買。改許別的要重新等。</p>
    <div className="collection-filters" role="group" aria-label="許願分類">{kinds.map(id =>
      <button key={id} type="button" className="training-chip" data-active={kind === id || undefined} aria-pressed={kind === id} onClick={() => setKind(id)}>{kindName(id)}</button>)}</div>
    <div className="collection-grid wish-grid">{items.map(item => <article key={item.id} data-rarity={item.rarity} className="collectible loot-card">
      <div className="owned-art"><GoodArt good={item} size={76} gear={gear}/></div>
      <strong>{item.name}</strong><small>{item.rarity} · 🪙 {priceOf(item).toLocaleString("en-US")}</small>
      <button type="button" aria-pressed={current === item.id} onClick={() => { onWish(item.id); close(); }}>{current === item.id ? "許願中" : "許這個願"}</button>
    </article>)}</div>
  </Sheet>;
}

// The shelf, the wish and, passed in as children, the chest.
export function Shop({ p, at, gear, locked, onVisit, onBuy, onWish, onEquip, children }: {
  p: Progress; at: number; gear?: Partial<Equipped>; locked: boolean;
  onVisit: () => void; onBuy: (id: string) => void; onWish: (id: string) => void;
  onEquip: (id: string, kind: Collectible["kind"]) => void; children: ReactNode;
}) {
  const actions = useContext(JourneyActions);
  const [asked, ask] = useState("");
  const [picking, pick] = useState(false);
  const open = openShop(p, at), shop = open.shop!;
  const fresh = open !== p;
  useEffect(() => { if (fresh && !locked) onVisit(); }, [fresh, locked, onVisit]);
  const coins = p.coins ?? 0, left = goodsLeft(p), wish = wishOf(p);
  const wear = growthStatus(p).wear;
  // A coat put on the shelf before V2.45 leaves it, unless it was already bought.
  const shelf = shop.items.filter(id => !stored(goodOf(id)!.kind) || p.inventory?.includes(id));
  const arrived = !!wish && shop.items.includes(wish.item.id);
  return <>
    {shelf.length > 0 && <>
      <h3 className="shop-title shop-today">今日上架<small><Clock3 size={14}/>{untilMidnight(at)}</small></h3>
      <div className="collection-grid shop-shelf">{shelf.map(id => {
        const item = goodOf(id)!, price = priceOf(item);
        const owned = !left.some(entry => entry.id === id), cat = item.kind in SLOTS;
        const on = cat ? wear[item.kind as Slot] === id : gear?.[item.kind as "avatar"] === id;
        return <article key={id} data-rarity={item.rarity} data-owned={owned || undefined} className="collectible loot-card">
          <span className="shop-tag" data-kind={wish?.item.id === id ? "wish" : item.fresh ? "fresh" : undefined}>{wish?.item.id === id ? "許願到貨" : item.fresh ? "新品" : "收藏"}</span>
          <div className="owned-art"><GoodArt good={item} size={92} gear={gear}/></div>
          <strong>{item.name}</strong><small>{kindName(item.kind)} · {item.rarity}</small>
          {owned ? <button type="button" aria-pressed={on} disabled={on || locked || stored(item.kind)}
              onClick={() => cat ? actions?.dress(item.kind as Slot, id) : onEquip(id, item.kind as Collectible["kind"])}>{stored(item.kind) ? "已買到 · 收在衣櫃" : on ? "使用中" : "已買到 · 換上"}</button>
            : <button type="button" className="exchange" disabled={locked || coins < price} data-sure={asked === id || undefined}
              onClick={() => asked === id ? (ask(""), onBuy(id)) : ask(id)}>
              {coins < price ? `🪙 ${price.toLocaleString("en-US")} · 還差 ${(price - coins).toLocaleString("en-US")}` : asked === id ? `確定花 ${price.toLocaleString("en-US")}？` : `🪙 ${price.toLocaleString("en-US")}`}</button>}
        </article>;
      })}</div></>}
    {!left.length ? <p className="panel-note">商城的收藏全部買齊了，等下一批新品。</p>
      : <section className="shop-wish" data-arrived={arrived || undefined}>
        <span className="wish-art" data-empty={!wish || undefined}>{wish ? <GoodArt good={wish.item} size={64} gear={gear}/> : <Sparkles size={28}/>}</span>
        <div><strong>{wish ? arrived ? `「${wish.item.name}」到貨了` : `許願中：${wish.item.name}` : "許一個願"}</strong>
          <small>{wish ? arrived ? "會一直留在架上，直到你買下來。" : `最晚 ${dayLabel(wish.last)} 上架，先存 ${priceOf(wish.item).toLocaleString("en-US")} 金幣。` : `選一件想要的，${WISH_DAYS} 天內一定上架。`}</small></div>
        <button type="button" disabled={locked} onClick={() => pick(true)}>{wish ? "換一個" : "去選"}</button>
      </section>}
    {children}
    <details className="odds-detail"><summary>商城怎麼上架</summary>
      <p className="panel-note">每天凌晨換四件：兩件商城新品，兩件舊收藏，其中一件固定是貓咪服裝或房間，單獨抽。買過的不會再出現。其他三格各是 {Object.entries(SHOP_ODDS).map(([rarity, odds]) => `${rarity} ${odds}%`).join("、")}；某個稀有度買齊了，機率會分給其他的。</p>
      <p className="panel-note">{Object.entries(PRICE).map(([rarity, price]) => `${rarity} ${price.toLocaleString("en-US")}`).join("、")} 金幣；貓咪服裝{Object.entries(OUTFIT_PRICE).map(([rarity, price]) => `${rarity} ${price.toLocaleString("en-US")}`).join("、")} 金幣。徽章、稱號，還有牌位、魔王和各個模式的獎勵都不賣，要自己打。</p>
    </details>
    {picking && <WishPicker p={p} gear={gear} close={() => pick(false)} onWish={onWish}/>}
  </>;
}
