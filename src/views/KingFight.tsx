import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Heart, Pause, Play, RotateCcw } from "lucide-react";
import { AvatarSkin } from "../components/AvatarSkin";
import { KingBits } from "../components/KingBits";
import { CAT_FACE, CAT_SLASH, KingFigure, painted, WaxSeal, WHOLE, type KingMood } from "../components/KingFigure";
import { farewell, hasStrike, KingStrike, KingStruck, splits } from "../components/KingStrike";
import { CatPower, MarkBar, Scroll } from "../components/Kings";
import { Action } from "../components/ui";
import { ITEM_BY_ID } from "../data/wordBank";
import { growthStatus } from "../engine/growth";
import { comeBack, FREE_BREAKS, newFight, SEAL_EVERY, solution, strike, type Blow, type Fight } from "../engine/kingFight";
import { INK, KING_BY_ID } from "../engine/kingList";
import { enterFight, kingStatus, SEAL_POWER, type KingPrize } from "../engine/kings";
import { powerAt, sealCount } from "../engine/power";
import { playSound, type Sound } from "../engine/sfx";
import type { Progress } from "../types";
import "../components/cat.css";
import "../components/boss.css";
import "./brawl.css";
import "./king.css";

const INTRO_MS = 1500;
const HIT_MS = 620, BREAK_MS = 950, BURST_MS = 1450; // the blow lands before the next question
const WRONG_MS = 1700;  // long enough to read the right answer; a tap moves on. A boss with its own trick needs a little more
const SKIP_MS = 550;
const DEATH_MS = 1500, CUT_MS = 650; // the cat's cut-in comes first
const DEBOUNCE_MS = 150;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Bosses that fight in their own style: hitting you, being hit, going down.
const OWN_SOUNDS: Record<string, readonly [Sound, Sound, Sound] | undefined> = {
  mummy: ["printer", "stamp", "shredder"], hydra: ["crash", "glitch", "powerOff"], ghost: ["chalk", "eraser", "bell"], shade: ["inkCut", "drip", "sliced"],
  yeti: ["aircon", "puff", "melt"], gargoyle: ["redPen", "chisel", "stone"], kraken: ["wave", "plop", "sink"], lava: ["paint", "squish", "sold"], storm: ["smash", "crack", "shatter"] };

// Three claw marks, thick in the middle and sharp at both ends.
const CLAWS = ["M8 62Q34 40 66 6 44 48 8 62Z", "M14 84Q50 58 88 12 60 66 14 84Z", "M38 94Q66 72 94 40 74 80 38 94Z"];

type Phase = "intro" | "play" | "paused" | "falling" | "done";
type Flash = { picked?: string; blow: Blow; combo: number; hp: number; hearts: number };

export function KingFight({ p, at, id, practice, onRecord, onLeave, onPractice }: {
  p: Progress; at: number; id: string; practice: boolean;
  /** Writes the fight into the save. A win that was just decided says what it paid. */
  onRecord: (fight: Fight) => KingPrize | null;
  onLeave: () => void; onPractice: () => void;
}) {
  const king = KING_BY_ID.get(id)!;
  const [phase, setPhase] = useState<Phase>("intro");
  // A used-up try cannot be opened from the page; should it happen, it is only practice.
  const [fight, setFight] = useState<Fight>(() => (practice ? null : enterFight(p, id, at)) ?? newFight(p, id));
  const [resumed] = useState(fight.asked > 0);
  const [flash, setFlash] = useState<Flash | null>(null);
  const [prize, setPrize] = useState<KingPrize | null>(null);
  // `latest` already holds the next question while the blow is still shown.
  const latest = useRef(fight);
  const clock = useRef({ left: 0, shown: 0, second: 0 });
  const timer = useRef(0);
  const settled = useRef(false);
  const falls = useRef(0); // a sound that waits for its picture
  // Whether the question behind the pause screen has been seen yet.
  const unseen = useRef(false);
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
    // Used up from here on: closing the app now is leaving the first question.
    if (!latest.current.practice) save();
    if (latest.current.over) return finish();
    void playSound("battle");
    timer.current = window.setTimeout(() => { wind(); setPhase("play"); }, calm() ? 500 : INTRO_MS);
  }
  function retry() {
    latest.current = newFight(p, id);
    setFight(latest.current);
    begin();
  }

  // The save is written the moment an answer lands, before any animation.
  function save() {
    if (settled.current) return;
    const { over, practice: free } = latest.current;
    if (free && !over) return;
    settled.current = !!over;
    const paid = onRecord(latest.current);
    if (paid) setPrize(paid);
  }
  function finish() {
    window.clearTimeout(timer.current);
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
    const result = strike(p, latest.current, option);
    const { blow } = result;
    latest.current = result.fight;
    setFlash({ picked: option, blow, combo: result.fight.combo, hp: result.fight.hp, hearts: result.fight.hearts });
    const { hp, full, over } = result.fight;
    const own = OWN_SOUNDS[id];
    if (!blow.correct) { void playSound("maul"); if (own) void playSound(own[0]); }
    else {
      // The combo's rising note stays on top of the blow, so a streak can be heard climbing.
      void playSound(blow.burst ? "seal" : "claw");
      if (blow.burst) void playSound("slash");
      else if (own) void playSound(own[1]);
      void playSound(blow.broke ? "blast" : "hit", blow.broke ? 2 : result.fight.combo);
      if (over) falls.current = window.setTimeout(() => void playSound(own?.[2] ?? "topple"), blow.burst ? CUT_MS : 100);
      else if (hp * 3 <= full && fight.hp * 3 > full) falls.current = window.setTimeout(() => void playSound("roar"), blow.burst ? CUT_MS + 150 : 200);
    }
    save();
    clock.current.shown = now;
    if (result.fight.over === "win") {
      setPhase("falling");
      timer.current = window.setTimeout(finish, calm() ? 300 : DEATH_MS + (blow.burst ? CUT_MS : 0));
    } else timer.current = window.setTimeout(next, blow.correct ? blow.burst ? BURST_MS : blow.broke ? BREAK_MS : HIT_MS : WRONG_MS + (own ? 400 : 0));
  }
  // Read the right answer already? A tap goes on.
  function skip() {
    if (phase === "play" && flash && !flash.blow.correct && performance.now() - clock.current.shown > SKIP_MS) next();
  }

  function pause() {
    if (phase !== "play" && phase !== "intro") return;
    window.clearTimeout(timer.current);
    window.clearTimeout(falls.current);
    if (latest.current.over) return finish();
    // Nothing to look up yet: before the first question, or while the last blow was still showing.
    unseen.current = phase === "intro" || !!flash;
    setFlash(null);
    setPhase("paused");
  }
  function resume() {
    if (!unseen.current) {
      latest.current = comeBack(p, latest.current);
      save();
      if (latest.current.over) return finish();
    }
    setFight(latest.current);
    wind();
    setPhase("play");
  }
  function quit() {
    // Practice that was cut short still sends its misses to the reviews.
    if (latest.current.practice && latest.current.asked) onRecord(latest.current);
    onLeave();
  }

  const started = useRef(begin), timeout = useRef(() => answer());
  useEffect(() => { timeout.current = () => answer(); });
  useEffect(() => { started.current(); return () => { window.clearTimeout(timer.current); window.clearTimeout(falls.current); }; }, []);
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
      if (event.key === "Escape") { if (phase === "play" || phase === "intro") pause(); else if (phase === "paused") quit(); }
      const option = fight.q.options[Number(event.key) - 1];
      if (option) { if (flash) skip(); else answer(option); }
    }
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("keydown", key);
    return () => { document.removeEventListener("visibilitychange", hidden); window.removeEventListener("keydown", key); };
  });

  const color = { "--king": king.color, "--king-deep": king.deep } as CSSProperties;
  if (phase === "done") return <Result p={p} at={at} fight={fight} prize={prize} had={had} color={color} again={fight.practice ? retry : onPractice} leave={onLeave}/>;

  const { q } = fight;
  const hp = flash?.hp ?? fight.hp, hearts = flash?.hearts ?? fight.hearts, combo = flash?.combo ?? fight.combo;
  const blow = flash?.blow;
  const share = hp / fight.full, weak = share <= 1 / 3;
  // It smirks, then sweats, then loses its temper; a hit wipes the smirk off for a moment.
  const mood: KingMood = weak ? "rage" : share <= 2 / 3 || blow?.correct ? "sweat" : "smug";
  // How far along the fight is. The whole stage follows it, not only the face.
  const stage = weak ? "rage" : share <= 2 / 3 ? "sweat" : undefined;
  const act = !blow ? undefined : blow.correct ? blow.broke ? "break" : "hit" : q.charge ? "smash" : "claw";
  const big = blow?.broke || blow?.burst;
  const speech = phase === "intro" ? resumed && !fight.practice ? "還沒打完呢，繼續。" : king.lines.meet : phase === "falling" ? king.lines.beat : q.charge && !blow ? king.lines.charge : weak && blow?.correct ? king.lines.hurt : "";
  const seal = blow?.burst ? 3 : combo % SEAL_EVERY as 0 | 1 | 2;
  const scene = painted(id, "scene"), own = hasStrike(id);
  return <section className="brawl king-fight" aria-label={`挑戰${king.name}`} style={color} data-act={act} data-phase={phase} data-burst={blow?.burst || undefined} data-charge={(q.charge && !blow) || undefined}
    data-stage={stage} data-grows={!!WHOLE[id] || undefined} data-styled={WHOLE[id]?.includes("sweat") ? id : undefined} data-own={own ? id : undefined} data-final={id === INK.id || undefined} onPointerDown={skip}>
    {scene && <img className="king-scene" src={scene} alt="" draggable={false}/>}
    <header>
      <button type="button" className="icon-button" aria-label="暫停" onClick={pause}><Pause size={20} fill="currentColor"/></button>
      <div className="king-health"><span><strong>{king.name}{fight.practice && <small>練習</small>}</strong><b>{Math.ceil(100 * share)}%</b></span>
        <div role="progressbar" aria-label={`${king.name}的血量`} aria-valuenow={Math.round(100 * share)} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ transform: `scaleX(${share})` }}/><em style={{ transform: `scaleX(${share})` }}/></div></div>
    </header>
    <div className="king-stage">
      {stage && phase !== "intro" && <KingBits key={stage} id={id} wild={stage === "rage"}/>}
      <div className="king-foe"><div><KingFigure id={id} mood={mood}/></div>{phase === "falling" && splits(id) && <div className="king-rest" aria-hidden="true"><KingFigure id={id} mood={mood}/></div>}</div>
      {own && blow?.correct && <KingStruck id={id} big={!!big} turn={fight.asked}/>}
      {blow?.correct && <><svg className="king-slash" viewBox="0 0 100 100" aria-hidden="true">{CLAWS.map((d, i) => <g key={i}><path d={d}/><path d={d}/></g>)}</svg>
        <span className="king-damage" data-big={big || undefined}>{blow.burst ? "破封！" : blow.broke ? "打斷！" : ""}<b>{blow.damage}</b></span></>}
      {speech && <span className="king-says" key={speech}>{speech}</span>}
      {q.charge && !blow && phase === "play" && <span className="king-warning">蓄力中，答對就能打斷！</span>}
      {combo >= 2 && <span className="king-combo" key={combo}><b>{combo}</b>連擊</span>}
      <div className="king-cutin" aria-hidden="true"><i/><img src={CAT_SLASH} alt="" draggable={false}/></div>
    </div>
    <div className="king-ask" data-asked={fight.asked}>
      <div className="king-me"><span><img src={hearts <= 1 || (blow && !blow.correct) ? CAT_FACE.sad : CAT_FACE.calm} alt="你的貓咪" draggable={false}/></span>
        <b role="img" data-many={fight.most > 10 || undefined} aria-label={`剩下 ${hearts} 顆心`}>{Array.from({ length: fight.most }, (_, i) => <Heart key={i} size={19} data-lost={i >= hearts || undefined} data-gone={(blow && !blow.correct && i === hearts) || undefined} fill="currentColor"/>)}</b></div>
      <WaxSeal id={id} stage={seal}/>
      <Prompt key={`${fight.asked}-${q.id}`} id={q.id} mode={q.mode} answer={flash ? q.answer : undefined}/>
      <p className="king-note" role="status">{!blow ? fight.asked ? "" : `連對 ${SEAL_EVERY} 題，敲碎蠟封` : blow.correct ? "" : !flash?.picked ? "時間到！" : "正解是綠色那個"}</p>
      <div className="king-time" aria-hidden="true"><div ref={bar}/></div>
    </div>
    <div className="brawl-options king-options" data-phrase={(q.mode === "enZh" && !!ITEM_BY_ID.get(q.id)?.phrase) || undefined} data-long={q.options.some(option => option.length > (q.mode === "enZh" ? 8 : 13) || /[a-z]{10}/i.test(option)) || undefined}>{q.options.map(option => <button key={`${fight.asked}-${option}`} type="button" lang={q.mode === "enZh" ? undefined : "en"}
      className={flash ? option === q.answer ? "right" : option === flash.picked ? "wrong" : "dim" : undefined}
      onPointerDown={event => { if (event.isPrimary && !event.button) answer(option); }}
      onClick={event => { if (!event.detail) answer(option); }}>{option}</button>)}</div>
    {phase === "falling" && <strong className="king-ko">{farewell(id)}</strong>}
    {blow && !blow.correct && <div className="king-hurt" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none">{CLAWS.map((d, i) => <path key={i} d={d}/>)}</svg></div>}
    {own && blow && !blow.correct && <KingStrike id={id} lost={fight.hearts - hearts} late={!flash?.picked} charge={!!q.charge} word={q.mode === "enZh" ? ITEM_BY_ID.get(q.id)!.term : q.answer}/>}
    {phase === "intro" && <div className="king-intro" aria-hidden="true"><small>{king.title}</small><strong>{king.name}</strong></div>}
    {phase === "paused" && <div className="brawl-pause" role="dialog" aria-label="暫停中">
      <h2>暫停中</h2>
      <p>{fight.practice || unseen.current ? "準備好再繼續。" : fight.breaks < FREE_BREAKS ? <>繼續時會換一題。<br/>還能免費離開 {FREE_BREAKS - fight.breaks} 次，用完後每次算答錯一題。</> : "繼續時會換一題，並算答錯一題。"}</p>
      <Action className="action-primary" onClick={resume}><Play size={18}/>繼續</Action>
      <Action onClick={quit}>{fight.practice ? "結束練習" : "先離開"}</Action>{!fight.practice && <small>進度會留著，{id === INK.id ? "這個月" : "週四重置前"}都能回來接著打</small>}
    </div>}
  </section>;
}

export function Prompt({ id, mode, answer }: { id: string; mode: Fight["q"]["mode"]; answer?: string }) {
  const item = ITEM_BY_ID.get(id)!;
  const blank = item.grammar?.prompt ?? item.wordSkill?.prompt;
  if (blank) {
    const [head, tail] = blank.split("_____");
    // A full stop stays on the line of its gap.
    const [stop] = /^[^\s\w]*/.exec(tail ?? "")!;
    // Some ask a whole question and leave no gap to fill.
    if (tail === undefined) return <h2 className="king-sentence" lang="en">{blank}</h2>;
    return <h2 className="king-sentence" lang="en">{head}<span className="king-gap"><u data-filled={!!answer || undefined}>{answer ?? "　　　"}</u>{stop}</span>{tail.slice(stop.length)}</h2>;
  }
  if (mode === "paraphrase" && item.paraphrase) {
    const { prompt } = item.paraphrase, start = prompt.toLowerCase().indexOf(item.term.toLowerCase());
    // "compliment" in "complimented": mark the word as it is written.
    const end = start + item.term.length + /^[a-z]*/i.exec(prompt.slice(start + item.term.length))![0].length;
    const body: ReactNode = start < 0 ? prompt : <>{prompt.slice(0, start)}<mark>{prompt.slice(start, end)}</mark>{prompt.slice(end)}</>;
    return <div className="king-meaning"><h2 className="king-sentence" lang="en">{body}</h2><small>{start < 0 ? `${item.term} 的意思最接近？` : "黃色的字，意思最接近？"}</small></div>;
  }
  return <h2 lang="en" className={item.phrase ? "king-sentence" : undefined} style={{ "--letters": Math.max(6, item.term.length) } as CSSProperties}>{item.term}</h2>;
}

export function Result({ p, at, fight, prize, had, color, again, leave }: {
  p: Progress; at: number; fight: Fight; prize: KingPrize | null; had: number; color: CSSProperties; again: () => void; leave: () => void;
}) {
  const [awake, wake] = useState(false);
  useEffect(() => { const wait = window.setTimeout(() => wake(true), 600); return () => window.clearTimeout(wait); }, []);
  const king = KING_BY_ID.get(fight.king)!, won = fight.over === "win", final = king.id === INK.id;
  const { list, days, monthDays } = kingStatus(p, at);
  const entry = list.find(item => item.king.id === king.id)!;
  const missed = [...new Set(fight.missed)];
  const cat = growthStatus(p);
  const percent = Math.ceil(100 * fight.hp / fight.full), real = !fight.practice;
  const wait = final ? monthDays : days, when = wait > 1 ? `${wait} 天後` : "明天";
  return <section className="brawl brawl-done king-done" aria-label="魔王對決結算" style={color} data-won={won || undefined}>
    {painted(king.id, "scene") && <img className="king-scene" src={painted(king.id, "scene")} alt="" draggable={false}/>}
    <div className="brawl-scroll">
      <div className="king-end"><KingFigure id={king.id} mood={won ? "sweat" : "smug"}/>{won && <WaxSeal id={king.id} stage={3}/>}</div>
      <div className="king-verdict">{!real && <small>練習場</small>}<h2>{won ? `打倒${king.name}！` : percent <= 25 ? "只差一點！" : "被打敗了"}</h2>
        <p>{won ? `「${king.lines.beat}」` : real ? `牠還剩 ${percent}% 的血。輸了不扣東西，${when}再來挑戰。` : `牠還剩 ${percent}% 的血。練習不限次數，再來一次。`}</p></div>
      {won && prize && <ul className="king-loot">
        <li><span aria-hidden="true">🪙</span><b>+{prize.coins}</b> 金幣{prize.spare > 0 && <small>卷軸滿了，{prize.spare} 張換成金幣</small>}</li>
        {prize.scrolls.map((kind, i) => <li key={i}><Scroll kind={kind}/><b>{kind}% 卷軸</b><small>之後打怪小遊戲用來強化裝備</small></li>)}
        {final && prize.first && <li data-big><AvatarSkin id={p.equipped?.avatar} frame="frame-king-ink" size={54}/><b>墨染終章框</b><small>還有稱號「最後一頁的主人」。傳說武器先幫你存著，打怪小遊戲開放就能用</small></li>}
        {!final && <li data-wide><MarkBar king={king} marks={entry.marks} sealed={entry.sealed} fresh/></li>}
        {prize.seal && <li data-big><AvatarSkin id={`avatar-king-${king.id}`} size={54}/><b>{prize.seal === "lucky" ? "好運！直接掉出王之印" : "集滿了！換到王之印"}</b><small>攻擊和體力永久 +{SEAL_POWER}%，還有牠的頭像</small></li>}
      </ul>}
      {won && prize?.seal && <CatPower p={p} from={powerAt(cat.level, had)}/>}
      {won && <p className="brawl-paid">{real ? `${when}可以再打一次。` : "練習打贏了！正式場打贏才有獎勵。"}</p>}
      <dl className="brawl-facts"><div><dt>答對</dt><dd>{fight.right}<small> / {fight.asked}</small></dd></div>
        <div><dt>最高連擊</dt><dd>{fight.best}</dd></div><div><dt>剩下的心</dt><dd>{fight.hearts}</dd></div></dl>
      {!!missed.length && <div className="brawl-missed"><h3>這場錯過的{missed.some(id => p.weakPoints[id]) && <small>排進複習了</small>}</h3>
        <ul>{missed.map(id => { const { en, key, zh } = solution(id); return <li key={id} data-sentence={!!key || undefined}><b lang="en">{en}</b>{key && <em lang="en">{key}</em>}<span>{zh}</span></li>; })}</ul></div>}
    </div>
    <footer>{real ? <><Action className="action-primary" disabled={!awake} onClick={leave}>{won ? "收下" : "回魔王清單"}</Action>{!won && <Action disabled={!awake} onClick={again}>去練習場</Action>}</>
      : <><Action className="action-primary" disabled={!awake} onClick={again}><RotateCcw size={19}/>再練一次</Action><Action disabled={!awake} onClick={leave}>離開</Action></>}</footer>
  </section>;
}
