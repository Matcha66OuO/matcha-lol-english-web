import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Heart, Play, RotateCcw, X } from "lucide-react";
import { AvatarSkin } from "../components/AvatarSkin";
import { CAT_FACE, CAT_SLASH, KingFigure, painted, WaxSeal, type KingMood } from "../components/KingFigure";
import { CatPower, MarkBar, Scroll } from "../components/Kings";
import { Action } from "../components/ui";
import { ITEM_BY_ID } from "../data/wordBank";
import { growthStatus } from "../engine/growth";
import { BREAK, newFight, reshuffle, SEAL_EVERY, solution, strike, type Blow, type Fight } from "../engine/kingFight";
import { INK, KING_BY_ID } from "../engine/kingList";
import { kingStatus, SEAL_POWER, type KingPrize } from "../engine/kings";
import { powerAt, sealCount } from "../engine/power";
import { playSound } from "../engine/sfx";
import type { Progress } from "../types";
import "../components/cat.css";
import "../components/boss.css";
import "./brawl.css";
import "./king.css";

const INTRO_MS = 1500;
const HIT_MS = 620, BREAK_MS = 950, BURST_MS = 1450; // the blow lands before the next question
const WRONG_MS = 1700;  // long enough to read the right answer; a tap moves on
const SKIP_MS = 550;
const DEATH_MS = 1500, CUT_MS = 650; // the cat's cut-in comes first
const DEBOUNCE_MS = 150;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Three claw marks, thick in the middle and sharp at both ends.
const CLAWS = ["M8 62Q34 40 66 6 44 48 8 62Z", "M14 84Q50 58 88 12 60 66 14 84Z", "M38 94Q66 72 94 40 74 80 38 94Z"];

type Phase = "intro" | "play" | "paused" | "falling" | "done";
type Flash = { picked?: string; blow: Blow; combo: number; hp: number; hearts: number };

export function KingFight({ p, at, id, onSettle, onLeave }: {
  p: Progress; at: number; id: string;
  /** Writes the fight into the save and says what it paid. */
  onSettle: (fight: Fight) => KingPrize | null;
  onLeave: () => void;
}) {
  const king = KING_BY_ID.get(id)!;
  const modes = kingStatus(p, at).kings.modes.length;
  const [phase, setPhase] = useState<Phase>("intro");
  const [fight, setFight] = useState<Fight>(() => newFight(p, id, modes));
  const [flash, setFlash] = useState<Flash | null>(null);
  const [prize, setPrize] = useState<KingPrize | null>(null);
  // `latest` already holds the next question while the blow is still shown.
  const latest = useRef(fight);
  const clock = useRef({ left: 0, shown: 0, second: 0 });
  const timer = useRef(0);
  const settled = useRef(false);
  // Seals held before this fight, so the result can show what the new one adds.
  const [had, setHad] = useState(0);
  const bar = useRef<HTMLDivElement>(null);

  const paint = useCallback(() => {
    const { left } = clock.current, { limit } = latest.current.q;
    if (!bar.current) return;
    bar.current.style.transform = `scaleX(${Math.max(0, left / limit)})`;
    bar.current.toggleAttribute("data-hurry", left < limit * .3);
  }, []);
  function wind() {
    clock.current = { left: latest.current.q.limit, shown: performance.now(), second: 0 };
    paint();
  }

  function begin() {
    window.clearTimeout(timer.current);
    settled.current = false;
    setHad(sealCount(p));
    setFlash(null);
    setPrize(null);
    setPhase("intro");
    void playSound("battle");
    timer.current = window.setTimeout(() => { wind(); setPhase("play"); }, calm() ? 500 : INTRO_MS);
  }
  function again() {
    latest.current = newFight(p, id, modes);
    setFight(latest.current);
    begin();
  }

  // The save is written the moment the fight is decided, before any animation.
  function settle() {
    if (settled.current) return;
    settled.current = true;
    setPrize(onSettle(latest.current));
  }
  function finish() {
    window.clearTimeout(timer.current);
    settle();
    setFlash(null);
    setFight(latest.current);
    setPhase("done");
    void playSound(latest.current.over === "win" ? "victory" : "defeat");
  }
  function next() {
    window.clearTimeout(timer.current);
    if (latest.current.over) return finish();
    setFlash(null);
    setFight(latest.current);
    wind();
  }

  function answer(option?: string) {
    const now = performance.now();
    if (phase !== "play" || flash || (option !== undefined && now - clock.current.shown < DEBOUNCE_MS)) return;
    const { limit } = latest.current.q;
    const result = strike(p, latest.current, option, limit - clock.current.left);
    const { blow } = result;
    latest.current = result.fight;
    setFlash({ picked: option, blow, combo: result.fight.combo, hp: result.fight.hp, hearts: result.fight.hearts });
    if (!blow.correct) void playSound("wrong");
    else void playSound(blow.broke || blow.burst || result.fight.over ? "blast" : "hit", blow.broke ? 2 : result.fight.combo);
    if (result.fight.over) settle();
    clock.current.shown = now;
    if (result.fight.over === "win") {
      setPhase("falling");
      timer.current = window.setTimeout(finish, calm() ? 300 : DEATH_MS + (blow.burst ? CUT_MS : 0));
    } else timer.current = window.setTimeout(next, blow.correct ? blow.burst ? BURST_MS : blow.broke ? BREAK_MS : HIT_MS : WRONG_MS);
  }
  // Read the right answer already? A tap goes on.
  function skip() {
    if (phase === "play" && flash && !flash.blow.correct && performance.now() - clock.current.shown > SKIP_MS) next();
  }

  function pause() {
    if (phase !== "play") return;
    window.clearTimeout(timer.current);
    if (latest.current.over) return finish();
    setFlash(null);
    setPhase("paused");
  }
  function resume() {
    // What was on screen could have been looked up in the meantime.
    latest.current = reshuffle(p, latest.current);
    setFight(latest.current);
    wind();
    setPhase("play");
  }
  function quit() {
    if (!latest.current.asked) return onLeave();
    settle();
    onLeave();
  }

  const started = useRef(begin), timeout = useRef(() => answer());
  useEffect(() => { timeout.current = () => answer(); });
  useEffect(() => { started.current(); return () => window.clearTimeout(timer.current); }, []);
  // The clock is drawn straight onto the page, as in the word brawl.
  const running = phase === "play" && !flash;
  useEffect(() => {
    if (!running) return;
    let frame = 0, last = performance.now();
    function tick(now: number) {
      clock.current.left -= Math.max(0, now - last);
      last = now;
      paint();
      if (clock.current.left <= 0) return timeout.current();
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, paint]);
  useEffect(() => {
    const hidden = () => { if (document.hidden) pause(); };
    function key(event: KeyboardEvent) {
      if (event.repeat || document.querySelector("dialog[open]")) return;
      if (event.key === "Escape") { if (phase === "play") pause(); else if (phase === "paused") quit(); }
      const option = fight.q.options[Number(event.key) - 1];
      if (option) { if (flash) skip(); else answer(option); }
    }
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("keydown", key);
    return () => { document.removeEventListener("visibilitychange", hidden); window.removeEventListener("keydown", key); };
  });

  const color = { "--king": king.color, "--king-deep": king.deep } as CSSProperties;
  if (phase === "done") return <Result p={p} at={at} fight={fight} prize={prize} had={had} color={color} again={again} leave={onLeave}/>;

  const { q } = fight;
  const hp = flash?.hp ?? fight.hp, hearts = flash?.hearts ?? fight.hearts, combo = flash?.combo ?? fight.combo;
  const blow = flash?.blow;
  const share = hp / fight.full, weak = share <= 1 / 3;
  // It smirks, then sweats, then loses its temper; a hit wipes the smirk off for a moment.
  const mood: KingMood = weak ? "rage" : share <= 2 / 3 || blow?.correct ? "sweat" : "smug";
  const act = !blow ? undefined : blow.correct ? blow.broke ? "break" : blow.fast ? "crit" : "hit" : blow.hearts > 1 ? "smash" : "claw";
  const big = blow?.fast || blow?.broke || blow?.burst;
  const speech = phase === "intro" ? king.lines.meet : phase === "falling" ? king.lines.beat : q.charge && !blow ? king.lines.charge : weak && blow?.correct ? king.lines.hurt : "";
  const seal = blow?.burst ? 3 : combo % SEAL_EVERY as 0 | 1 | 2;
  const scene = painted(id, "scene");
  return <section className="brawl king-fight" aria-label={`挑戰${king.name}`} style={color} data-act={act} data-phase={phase} data-burst={blow?.burst || undefined} data-charge={(q.charge && !blow) || undefined}
    data-weak={weak || undefined} data-final={id === INK.id || undefined} onPointerDown={skip}>
    {scene && <img className="king-scene" src={scene} alt="" draggable={false}/>}
    <header>
      <button type="button" className="icon-button" aria-label="暫停" onClick={pause}><X size={20}/></button>
      <div className="king-health"><span><strong>{king.name}</strong><b>{Math.ceil(100 * share)}%</b></span>
        <div role="progressbar" aria-label={`${king.name}的血量`} aria-valuenow={Math.round(100 * share)} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ transform: `scaleX(${share})` }}/><em style={{ transform: `scaleX(${share})` }}/></div></div>
    </header>
    <div className="king-stage">
      <div className="king-foe"><div><KingFigure id={id} mood={mood} down={phase === "falling"}/></div></div>
      {blow?.correct && <><svg className="king-slash" viewBox="0 0 100 100" aria-hidden="true">{CLAWS.map((d, i) => <g key={i}><path d={d}/><path d={d}/></g>)}</svg>
        <span className="king-damage" data-big={big || undefined}>{blow.burst ? "破封！" : blow.broke ? "打斷！" : blow.fast ? "會心一擊！" : ""}<b>{blow.damage}</b></span></>}
      {speech && <span className="king-says" key={speech}>{speech}</span>}
      {q.charge && !blow && phase === "play" && <span className="king-warning">蓄力中：答對打斷，傷害 ×{BREAK}</span>}
      {combo >= 2 && <span className="king-combo" key={combo}><b>{combo}</b>連擊</span>}
      <div className="king-cutin" aria-hidden="true"><i/><img src={CAT_SLASH} alt="" draggable={false}/></div>
    </div>
    <div className="king-ask" data-asked={fight.asked}>
      <div className="king-me"><span><img src={hearts <= 1 || (blow && !blow.correct) ? CAT_FACE.sad : CAT_FACE.calm} alt="你的貓咪" draggable={false}/></span>
        <b role="img" aria-label={`剩下 ${hearts} 顆心`}>{Array.from({ length: fight.most }, (_, i) => <Heart key={i} size={19} data-lost={i >= hearts || undefined} data-gone={(blow && !blow.correct && i >= hearts && i < hearts + blow.hearts) || undefined} fill="currentColor"/>)}</b></div>
      <WaxSeal id={id} stage={seal}/>
      <Prompt key={`${fight.asked}-${q.id}`} id={q.id} mode={q.mode} answer={flash ? q.answer : undefined}/>
      <p className="king-note" role="status">{!blow ? fight.asked ? "" : `連對 ${SEAL_EVERY} 題，敲碎蠟封` : blow.correct ? "" : !flash?.picked ? "時間到！" : "正解是綠色那個"}</p>
      <div className="king-time" aria-hidden="true"><div ref={bar}/></div>
    </div>
    <div className="brawl-options king-options" data-long={q.options.some(option => option.length > (q.mode === "enZh" ? 8 : 13) || /[a-z]{10}/i.test(option)) || undefined}>{q.options.map(option => <button key={`${fight.asked}-${option}`} type="button" lang={q.mode === "enZh" ? undefined : "en"}
      className={flash ? option === q.answer ? "right" : option === flash.picked ? "wrong" : "dim" : undefined}
      onPointerDown={event => { if (event.isPrimary && !event.button) answer(option); }}
      onClick={event => { if (!event.detail) answer(option); }}>{option}</button>)}</div>
    {phase === "falling" && <strong className="king-ko">打倒了！</strong>}
    {blow && !blow.correct && <div className="king-hurt" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none">{CLAWS.map((d, i) => <path key={i} d={d}/>)}</svg></div>}
    {phase === "intro" && <div className="king-intro" aria-hidden="true"><small>{king.title}</small><strong>{king.name}</strong></div>}
    {phase === "paused" && <div className="brawl-pause" role="dialog" aria-label="暫停中">
      <h2>暫停中</h2><p>繼續時會換一題</p>
      <Action className="action-primary" onClick={resume}><Play size={18}/>繼續</Action>
      <Action onClick={quit}>逃跑</Action><small>逃跑不扣任何東西，可以再來打</small>
    </div>}
  </section>;
}

function Prompt({ id, mode, answer }: { id: string; mode: Fight["q"]["mode"]; answer?: string }) {
  const item = ITEM_BY_ID.get(id)!;
  const blank = item.grammar?.prompt ?? item.wordSkill?.prompt;
  if (blank) {
    const [head, tail = ""] = blank.split("_____");
    return <h2 className="king-sentence" lang="en">{head}<u data-filled={!!answer || undefined}>{answer ?? "　　　"}</u>{tail}</h2>;
  }
  if (mode === "paraphrase" && item.paraphrase) {
    const { prompt } = item.paraphrase, start = prompt.toLowerCase().indexOf(item.term.toLowerCase());
    const body: ReactNode = start < 0 ? prompt : <>{prompt.slice(0, start)}<mark>{prompt.slice(start, start + item.term.length)}</mark>{prompt.slice(start + item.term.length)}</>;
    return <div className="king-meaning"><h2 className="king-sentence" lang="en">{body}</h2><small>{start < 0 ? `${item.term} 的意思最接近？` : "黃色的字，意思最接近？"}</small></div>;
  }
  return <h2 lang="en" className={item.phrase ? "king-sentence" : undefined} style={{ "--letters": Math.max(6, item.term.length) } as CSSProperties}>{item.term}</h2>;
}

function Result({ p, at, fight, prize, had, color, again, leave }: {
  p: Progress; at: number; fight: Fight; prize: KingPrize | null; had: number; color: CSSProperties; again: () => void; leave: () => void;
}) {
  const [awake, wake] = useState(false);
  useEffect(() => { const wait = window.setTimeout(() => wake(true), 600); return () => window.clearTimeout(wait); }, []);
  const king = KING_BY_ID.get(fight.king)!, won = fight.over === "win", final = king.id === INK.id;
  const { list, left } = kingStatus(p, at);
  const entry = list.find(item => item.king.id === king.id)!;
  const missed = [...new Set(fight.missed)];
  const cat = growthStatus(p);
  const percent = Math.ceil(100 * fight.hp / fight.full);
  return <section className="brawl brawl-done king-done" aria-label="魔王對決結算" style={color} data-won={won || undefined}>
    {painted(king.id, "scene") && <img className="king-scene" src={painted(king.id, "scene")} alt="" draggable={false}/>}
    <div className="brawl-scroll">
      <div className="king-end"><KingFigure id={king.id} mood={won ? "sweat" : "smug"} down={won}/>{won && <WaxSeal id={king.id} stage={3}/>}</div>
      <div className="king-verdict"><h2>{won ? `打倒${king.name}！` : percent <= 25 ? "只差一點！" : "被打敗了"}</h2>
        <p>{won ? `「${king.lines.beat}」` : `牠還剩 ${percent}% 的血。輸了不扣東西，馬上可以再打。`}</p></div>
      {won && prize && <ul className="king-loot">
        <li><span aria-hidden="true">🪙</span><b>+{prize.coins}</b> 金幣{prize.spare > 0 && <small>卷軸滿了，{prize.spare} 張換成金幣</small>}</li>
        {prize.scrolls.map((kind, i) => <li key={i}><Scroll kind={kind}/><b>{kind}% 卷軸</b><small>之後打怪小遊戲用來強化裝備</small></li>)}
        {prize.first && <li data-big><AvatarSkin id={p.equipped?.avatar} frame="frame-king-ink" size={54}/><b>墨染終章框</b><small>還有稱號「最後一頁的主人」。傳說武器先幫你存著，打怪小遊戲開放就能用</small></li>}
        {prize.mark && <li data-wide><MarkBar king={king} marks={entry.marks} sealed={entry.sealed} fresh/></li>}
        {!final && !prize.mark && <li><span aria-hidden="true">🔶</span><b>印記 +1</b><small>王之印之後的第 {entry.extra} 個，之後用來換{king.name}的專屬服裝</small></li>}
        {prize.seal && <li data-big><AvatarSkin id={`avatar-king-${king.id}`} size={54}/><b>{prize.seal === "lucky" ? "好運！直接掉出王之印" : "集滿了！換到王之印"}</b><small>攻擊和體力永久 +{SEAL_POWER}%，還有{king.name}的頭像</small></li>}
      </ul>}
      {won && prize?.seal && <CatPower p={p} from={powerAt(cat.level, had)}/>}
      {won && !prize && <p className="brawl-paid">{entry.won ? "這隻這週已經領過了，下週一再來領。" : left ? "請確認裝置日期，這場沒有發獎勵。" : "這週的 3 隻都領完了，這場當練習。"}</p>}
      {won && prize && !final && <p className="brawl-paid">{left ? `這週還能再領 ${left} 隻的獎勵。` : "這週的 3 隻都領完了，下週一重新開始。"}</p>}
      <dl className="brawl-facts"><div><dt>答對</dt><dd>{fight.right}<small> / {fight.asked}</small></dd></div>
        <div><dt>最高連擊</dt><dd>{fight.best}</dd></div><div><dt>會心</dt><dd>{fight.crits}</dd></div></dl>
      {!!missed.length && <div className="brawl-missed"><h3>這場錯過的{missed.some(id => p.weakPoints[id]) && <small>排進複習了</small>}</h3>
        <ul>{missed.map(id => { const { en, key, zh } = solution(id); return <li key={id} data-sentence={!!key || undefined}><b lang="en">{en}</b>{key && <em lang="en">{key}</em>}<span>{zh}</span></li>; })}</ul></div>}
    </div>
    <footer><Action className="action-primary" disabled={!awake} onClick={won ? leave : again}>{won ? "收下" : <><RotateCcw size={19}/>再打一次</>}</Action>
      <Action disabled={!awake} onClick={won ? again : leave}>{won ? "再打一次" : "離開"}</Action></footer>
  </section>;
}
