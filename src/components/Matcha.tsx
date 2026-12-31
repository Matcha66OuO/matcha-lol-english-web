import { useContext, useEffect, useRef, useState } from "react";
import { ArrowRight, Lock, Sparkles } from "lucide-react";
import type { Progress } from "../types";
import { localDay } from "../engine/activity";
import { campaign } from "../engine/campaign";
import kitten from "../art/cat/form/kitten.webp";
import wave from "../art/avatar/avatar-cat-10.webp";
import ranger from "../art/cat/form/ranger.webp";
import king from "../art/cat/form/king.webp";
import { BARE, bedtime, covers, FORMS, GEAR, opened, roomShown, SLOTS, stored, type Slot } from "../engine/cat";
import { DAILY_FULL, gearOwned, growthOf, growthStatus, nextTreat, topForm, type LevelReward, XP } from "../engine/growth";
import { RANKS } from "../engine/rankSystem";
import { playSound } from "../engine/sfx";
import { AvatarSkin } from "./AvatarSkin";
import { JourneyActions } from "./journeyActions";
import { CatRoom, GearArt } from "./MatchaCat";
import { OutfitArt, PaintedCat, PaintedFigure, type Pose } from "./PaintedCat";
import { Action, Meter } from "./ui";
import "./cat.css";

const gearName = ({ slot, name }: { slot: Slot; name: string }) => stored(slot) ? `${name}（先收著）` : name;
const treatName = (reward: LevelReward) => reward.form ? `升階「${FORMS[reward.form].name}」`
  : reward.gear[0] ? gearName(reward.gear[0]) : reward.items[0]?.name ?? `第 ${reward.star} 顆覺醒星`;
const Stars = ({ count }: { count: number }) => count > 0 && <span className="cat-stars" role="img" aria-label={`覺醒 ${count} 星`}>
  {count > 5 ? `★×${count}` : "★".repeat(count)}</span>;

// Pleased once the day is done. At night she sleeps, unless someone wakes her.
function today(p: Progress, at: number, woken: boolean) {
  const { day, today } = growthOf(p);
  const practised = day === localDay(at) && today > 0, night = bedtime(at);
  const { step } = campaign(p, at);
  const lost = p.log?.matches.at(-1);
  const sad = practised && !night && step === "battle" && !!lost && lost[3] < 0 && localDay(lost[0]) === localDay(at);
  const pose: Pose = night ? woken ? "stand" : "sleep" : !practised ? "stand" : sad ? "sad" : step === "done" ? "tea" : step === "review" ? "stretch" : "stand";
  const line = night ? woken ? "這麼晚還沒睡呀？" : "呼嚕…摸一下會醒" : sad ? "剛剛好可惜，再來一場？" : !practised ? "今天還沒練習，來一題嗎？" : step === "review" ? "先熱身，我陪你" : step === "battle" ? "換主戰了，上場！" : "今天練得真好，明天見";
  return { pose, line, used: practised ? today : 0 };
}

// Settlement and practice results: the level moves even when the rank does not.
export function MatchaGain({ p, xp }: { p: Progress; xp?: number }) {
  const actions = useContext(JourneyActions);
  const cat = growthStatus(p);
  return <section className="cat-gain">
    <PaintedFigure wear={cat.wear} pose={cat.waiting ? "jump" : "stand"} size={50} name={FORMS[topForm(p)].name}/>
    <div>
      <span><strong>Matcha Lv.{cat.level}</strong>{!!xp && <b>+{xp} 經驗</b>}</span>
      <Meter label="Matcha 經驗值" value={100 * cat.into / cat.need}/>
      <small>還差 {cat.left} 經驗升到 Lv.{cat.level + 1}</small>
    </div>
    {cat.waiting > 0 && actions && <button type="button" className="cat-claim" onClick={() => actions.claimLevels()}><Sparkles size={15}/>升級了！</button>}
  </section>;
}

const pages = ["換裝", "成長路線", "怎麼升級"] as const;
const slots = ["outfit", "scene", "hat", "neck", "fur"] as const;
const earn: [string, string][] = [
  ["每答一題", `+${XP.answer}`], ["答對再加", `+${XP.correct}`], ["打完一場對戰", `+${XP.match}`], ["贏了再加", `+${XP.win}`],
  ["完成今日戰役", `+${XP.campaign}`], ["弱點往前一步", `+${XP.step}`], ["攻克一個弱點", `+${XP.mastery}`], ["複習一張單字卡", `+${XP.card}`], ["單字亂鬥每答對兩個字", "+1"],
];

const inRoom = (scene?: string) => roomShown(scene) ?? "plain";
function Wardrobe({ p, onDress }: { p: Progress; onDress: (slot: Slot) => void }) {
  const actions = useContext(JourneyActions)!;
  const [slot, select] = useState<Slot>("outfit");
  const { wear } = growthOf(p);
  const waits = stored(slot);
  const covered = covers(wear.outfit, slot);
  const match = slot === "outfit" ? GEAR.find(outfit => outfit.id === wear.outfit)?.match : undefined;
  const room = match && (GEAR.find(item => item.id === match)?.name ?? SLOTS.scene.plain);
  const options = [...waits ? [] : [{ id: undefined, name: SLOTS[slot].plain, level: 1, bosses: undefined, sale: undefined, rank: undefined }], ...GEAR.filter(item => item.slot === slot && (slot !== "scene" || roomShown(item.id)))];
  return <>
    <div className="cat-slots" role="group" aria-label="換裝部位">{slots.map(id =>
      <button key={id} type="button" aria-pressed={slot === id} onClick={() => select(id)}>{SLOTS[id].name}</button>)}</div>
    {waits && <small>{SLOTS[slot].name}正在重畫成新畫風，畫好就能換上。你拿到的都收在衣櫃裡，不會不見。</small>}
    {room && <small className="cat-match">{inRoom(wear.scene) === match ? "✦ 成套了！" : `配上房間「${room}」，會有成套的小特效。`}</small>}
    {covered && <small>{slot === "neck" ? "服裝都有自己的領口，挑一個頸飾就會換回「原味抹茶貓」。" : "法師帽和長袍是一套的，換別套服裝就能戴頭飾。"}</small>}
    <div className="cat-options">{options.map(({ id, name, level, bosses, sale, rank }) => {
      const owned = !id || gearOwned(p, id), on = !waits && (slot === "scene" ? roomShown(wear.scene) : covered ? undefined : wear[slot]) === id;
      return <button key={id ?? "plain"} type="button" aria-pressed={on} disabled={!owned || waits || covered && slot === "hat"} data-locked={!owned || undefined}
        onClick={() => { if (covered && id) actions.dress("outfit", BARE); actions.dress(slot, id); onDress(slot); void playSound("dress"); }}>
        {slot === "scene" ? <CatRoom scene={id}/> : slot === "outfit" ? <OutfitArt id={id} size={132}/> : id ? <GearArt id={id} slot={slot} size={68}/> : <OutfitArt id={slot === "neck" ? BARE : wear.outfit} size={68}/>}
        <span>{name}</span>
        <small>{owned ? waits ? "已收好" : on ? "使用中" : "可換" : <><Lock size={12}/>{sale ? waits ? "之後上架" : "商城" : rank ? `升到${RANKS[rank / 4].zh}` : bosses ? `打倒 ${bosses} 隻魔王` : `Lv.${level}`}</>}</small>
      </button>;
    })}</div>
  </>;
}

// The forms that are painted already; the others show a question mark until then.
const FORM_ART = [kitten, wave, ranger, undefined, king];
function Road({ p }: { p: Progress }) {
  const { level } = growthStatus(p);
  const { claimed, kept } = growthOf(p);
  const ahead: LevelReward[] = [];
  for (let at = level; ahead.length < 6;) { const reward = nextTreat(at, kept); ahead.push(reward); at = reward.level; }
  return <>
    <ol className="cat-forms">{FORMS.map((form, i) => <li key={form.level} data-locked={!opened(form, claimed, kept) || undefined}>
      {FORM_ART[i] ? <img src={FORM_ART[i]} width={56} height={56} alt=""/> : <i aria-hidden="true">?</i>}<b>Lv.{form.level}</b><small>{form.name}</small></li>)}</ol>
    <ul className="cat-road">{ahead.map(reward => <li key={reward.level}><b>Lv.{reward.level}</b>
      <span>{[...reward.form ? [treatName(reward)] : [], ...reward.star ? [`第 ${reward.star} 顆覺醒星`] : [], ...reward.gear.map(item => `${SLOTS[item.slot].name}・${gearName(item)}`),
        ...reward.items.map(item => `${item.kind === "avatar" ? "頭像" : "特效框"}・${item.name}`)].join("、")}</span></li>)}</ul>
    <small>每升一級拿 20 金幣，每 10 級拿 200 金幣。這些獎勵只有升級拿得到，寶箱不會開出來。新畫風的階級造型畫好一個就換上一個。等級沒有上限：Lv.200 開始，每 50 級點亮一顆覺醒星。</small>
  </>;
}

function How({ used }: { used: number }) {
  return <>
    <dl className="cat-earn">{earn.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <p className="cat-today"><strong>今天 {Math.min(used, DAILY_FULL)} / {DAILY_FULL}</strong>每天前 {DAILY_FULL} 點全拿，之後算五分之一；攻克弱點永遠全拿。每天來一下，比一次衝很多划算。</p>
    <div className="cat-versus">
      <p><strong>Matcha 等級</strong>代表你練了多少。輸贏都會漲，永遠不會掉。</p>
      <p><strong>段位</strong>代表你現在多強。贏了上升，輸了可能下降。</p>
    </div>
    <small>等級不影響配對和題目難度，練得多不會讓題目突然變難。</small>
  </>;
}

// Woken at night she stays up a few minutes, also when the player looks at another tab.
const UP_FOR = 5 * 60_000;
let upUntil = 0;
// The cat has its own tab, so nobody has to find it on the home screen.
export function MatchaPage({ p, at }: { p: Progress; at: number }) {
  const actions = useContext(JourneyActions)!;
  const [page, turn] = useState(0);
  const [pets, pet] = useState(0);
  const [petted, setPetted] = useState(false);
  const [dressed, change] = useState(0);
  const [changing, setChanging] = useState(false);
  const stage = useRef<HTMLButtonElement>(null);
  const cat = growthStatus(p);
  const [woken, wake] = useState(() => Date.now() < upUntil);
  const { pose, line, used } = today(p, at, woken);
  useEffect(() => {
    if (!woken) return;
    const timer = window.setTimeout(() => wake(false), Math.max(0, upUntil - Date.now()));
    return () => window.clearTimeout(timer);
  }, [woken, pets]);
  useEffect(() => {
    if (!pets && !dressed) return;
    const timer = window.setTimeout(() => { setPetted(false); setChanging(false); }, 1800);
    return () => window.clearTimeout(timer);
  }, [pets, dressed]);
  const { claimed, kept } = growthOf(p);
  const matched = GEAR.some(item => item.id === cat.wear.outfit && item.match === inRoom(cat.wear.scene));
  const treat = nextTreat(cat.level, kept), form = FORMS[topForm(p)];
  return <section className="cat-page panel" aria-label="養貓">
      <header className="cat-title"><h1>Matcha</h1><span>你的抹茶貓，練英文就會長大</span></header>
      <button ref={stage} type="button" className="cat-stage" aria-label="摸摸 Matcha" onClick={() => { upUntil = Date.now() + UP_FOR; wake(true); pet(pets + 1); setChanging(false); setPetted(true); void playSound(pets % 3 === 1 ? "purr" : "meow"); }}>
        <CatRoom big scene={roomShown(cat.wear.scene)}>
          <span className="cat-bubble">{changing ? "好看嗎？" : petted ? ["喵～", "再摸一下嘛", "呼嚕呼嚕"][pets % 3] : line}</span>
          <PaintedCat turn={pets + dressed} wear={cat.wear} pose={petted ? cat.wear.outfit && cat.wear.outfit !== BARE || changing ? "jump" : (["jump", "wave", "tea"] as const)[pets % 3] : pose} name={form.name}/>
          {matched && <span className="cat-set" data-set={inRoom(cat.wear.scene)} aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i}/>)}</span>}
          {changing && <span key={`d${dressed}`} className="cat-change" aria-hidden="true"/>}
          {petted && !changing && <span key={pets} className="cat-hearts" aria-hidden="true"><i>♥</i><i>♥</i><i>♥</i></span>}
        </CatRoom>
      </button>
      <div className="cat-level"><b>Lv.{cat.level}</b><span><strong>{form.name}<Stars count={cat.stars}/></strong><small>{form.line}</small></span></div>
      <Meter label="Matcha 經驗值" value={100 * cat.into / cat.need}/>
      <small className="cat-need"><span>還差 {cat.left} 經驗升到 Lv.{cat.level + 1}</span><span>下個獎勵 Lv.{treat.level} {treatName(treat)}</span></small>
      {cat.waiting > 0 && kept > 1 && claimed === kept && <p className="cat-today"><strong>升級變快了</strong>等級照新的算法換算，經驗沒有變少。原本的配件都還在。</p>}
      {cat.waiting > 0 && <Action className="action-primary claim-glow" onClick={() => actions.claimLevels()}><Sparkles size={18}/>領取 {cat.waiting} 級的獎勵</Action>}
      <div className="quest-tabs cat-tabs" role="group" aria-label="Matcha 頁面">{pages.map((label, i) =>
        <button key={label} type="button" aria-pressed={page === i} onClick={() => turn(i)}>{label}</button>)}</div>
      {page === 0 ? <Wardrobe p={p} onDress={() => {
        upUntil = Date.now() + UP_FOR; wake(true); change(dressed + 1); setChanging(true); setPetted(true);
        // The wardrobe is below the cat, so look up at what just changed.
        stage.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }}/> : page === 1 ? <Road p={p}/> : <How used={used}/>}
  </section>;
}

// Plays after the save already holds the rewards, so closing early loses nothing.
export function LevelUp({ rewards, p, close, onWardrobe }: {
  rewards: LevelReward[]; p: Progress; close: () => void; onWardrobe: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const level = rewards.at(-1)!.level;
  const evolved = rewards.findLast(reward => reward.form)?.form;
  const { stars, wear } = growthStatus(p), form = topForm(p);
  const [shown, reveal] = useState(evolved === undefined);
  const gear = rewards.flatMap(reward => reward.gear), items = rewards.flatMap(reward => reward.items);
  const starred = rewards.some(reward => reward.star);
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  useEffect(() => {
    if (evolved === undefined) return void playSound("achievement");
    void playSound("shake");
    const timer = window.setTimeout(() => { reveal(true); void playSound("rankUp"); },
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1500);
    return () => window.clearTimeout(timer);
  }, [evolved]);
  return <dialog ref={dialog} className="cat-ceremony" aria-label="Matcha 升級" data-shown={shown || undefined}
    onCancel={event => { event.preventDefault(); close(); }}>
    <div className="cat-rays" aria-hidden="true"/>
    <div className="cat-ceremony-body">
      <p className="cat-ceremony-tag">{evolved !== undefined ? shown ? "升階！" : "Matcha 的樣子不太對勁…" : starred ? "覺醒" : "升級"}</p>
      <div className="cat-ceremony-cat" data-charging={!shown || undefined}>
        <PaintedFigure wear={wear} pose={shown ? "jump" : "stand"} size={170} name={FORMS[form].name}/></div>
      {shown && <>
        <h2>Lv.{rewards[0].level - 1}<ArrowRight size={22} aria-label="升到"/><b>Lv.{level}</b></h2>
        <p className="cat-ceremony-name">{evolved !== undefined ? `${FORMS[evolved].name}・${FORMS[evolved].line}` : <>Matcha 又長大了一點 <Stars count={starred ? stars : 0}/></>}</p>
        <ul className="cat-loot">
          <li><span aria-hidden="true">🪙</span>+{rewards.reduce((sum, reward) => sum + reward.coins, 0)} 金幣</li>
          {gear.map(item => <li key={item.id}>{item.slot === "scene" ? <CatRoom scene={item.id}/> : <GearArt id={item.id} slot={item.slot} size={item.slot === "outfit" ? 76 : 50}/>}{item.name}</li>)}
          {items.map(item => <li key={item.id}>{item.kind === "avatar" ? <AvatarSkin id={item.id} size={50}/> : <AvatarSkin id={p.equipped?.avatar} frame={item.id} size={40}/>}{item.name}</li>)}
        </ul>
        {gear.some(item => stored(item.slot)) && <small>毛色先收進衣櫃，新畫風畫好就能換上。</small>}
        <div className="cat-ceremony-actions">
          {gear.length + items.length > 0 && <Action onClick={onWardrobe}>{gear.some(item => !stored(item.slot)) ? "去換裝" : "看 Matcha"}</Action>}
          <Action className="action-primary" onClick={close}>收下</Action>
        </div>
      </>}
    </div>
  </dialog>;
}
