import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Play, RotateCcw, Trophy, X, Zap } from "lucide-react";
import { BossHit } from "../components/Boss";
import { MatchaGain } from "../components/Matcha";
import { PaintedFigure } from "../components/PaintedCat";
import { SkillStrip } from "../components/SkillLevel";
import { FORMS } from "../engine/cat";
import { topForm } from "../engine/growth";
import { blowTier, BrawlArena, FEVER, loadArena } from "../components/brawlArena";
import { Action } from "../components/ui";
import { ITEM_BY_ID } from "../data/wordBank";
import { answerBrawl, BRAWL_BY_ID, burstPoints, isBurst, multiplier, newRound, PAID_PER_DAY, paidLeft, ROUND_MS, TOP_STAGE_BONUS, type BrawlRound, type BrawlVerdict } from "../engine/brawl";
import { loadBrawlSounds, setBeatPace, soundBlow, soundFinale, soundHurt, startBeat, stopBeat } from "../engine/brawlSound";
import { useHush, useMusic } from "../engine/music";
import { playSound } from "../engine/sfx";
import type { Earnings, Progress } from "../types";
import "../components/cat.css";
import "../components/boss.css";
import "./brawl.css";

const number = (value: number) => value.toLocaleString("en-US");
const RIGHT_MS = 130;    // the green flash before the next word
const WRONG_MS = 1_250;  // long enough to read what the word was mixed up with; the clock waits
const DEBOUNCE_MS = 150; // nobody reads a word this fast, so it is a double tap
const LAST_MS = 10_000;  // the end of the round, when everything speeds up
const OVER_MS = 1_600;   // the last blow, before the result
const HEATS = [10, 30, 50, 100];
const heatOf = (combo: number) => HEATS.filter(step => combo >= step).length;

type Phase = "ready" | "play" | "paused" | "over" | "done";
type Flash = { picked: string; verdict: BrawlVerdict; combo: number; score: number };

export function Brawl({ p, at, onSettle, onLeave }: {
  p: Progress; at: number;
  /** Writes the round into the save and says what it was worth. */
  onSettle: (round: BrawlRound) => Earnings;
  onLeave: () => void;
}) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [round, setRound] = useState<BrawlRound>(() => newRound(p));
  const [flash, setFlash] = useState<Flash | null>(null);
  const [receipt, setReceipt] = useState<Earnings>();
  const [former, setFormer] = useState(0);
  const [downed, setDowned] = useState(0);
  // `latest` already holds the answered question while the flash still shows it.
  const latest = useRef(round);
  const clock = useRef({ left: ROUND_MS, shown: 0, waiting: false, second: 0 });
  const timer = useRef(0);
  // A round is paid once, whatever ends it: the clock, the last penalty or the player.
  const settled = useRef(false);
  const bar = useRef<HTMLDivElement>(null);
  const seconds = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const arena = useRef<BrawlArena>(undefined);

  const paint = useCallback(() => {
    const { left } = clock.current;
    if (bar.current) bar.current.style.transform = `scaleX(${Math.max(0, left / ROUND_MS)})`;
    const whole = Math.max(0, Math.ceil(left / 1000));
    if (seconds.current && clock.current.second !== whole) {
      seconds.current.textContent = String(whole);
      seconds.current.closest("section")?.toggleAttribute("data-hurry", whole <= 10);
      if (whole <= 5 && whole > 0 && whole < clock.current.second) void playSound("tick");
    }
    clock.current.second = whole;
  }, []);

  function start() {
    const fresh = newRound(p);
    window.clearTimeout(timer.current);
    latest.current = fresh;
    settled.current = false;
    clock.current = { left: ROUND_MS, shown: performance.now(), waiting: false, second: 0 };
    setRound(fresh);
    setFlash(null);
    setReceipt(undefined);
    setFormer(p.brawl?.best ?? 0);
    setPhase("play");
    void playSound("battle");
  }

  function showResult() {
    setPhase("done");
    void playSound(latest.current.score > former ? "victory" : "chest");
  }
  function finish(early = false) {
    window.clearTimeout(timer.current);
    if (settled.current) return;
    if (!latest.current.asked) return onLeave();
    settled.current = true;
    setFlash(null);
    setRound(latest.current);
    // Saved before the last blow is shown, so closing the app during it loses nothing.
    setReceipt(onSettle(latest.current));
    if (early || !arena.current) return showResult();
    arena.current.finale();
    setDowned(arena.current.kills);
    soundFinale();
    setPhase("over");
    timer.current = window.setTimeout(showResult, OVER_MS);
  }

  function pause() {
    if (phase !== "play") return;
    window.clearTimeout(timer.current);
    clock.current.waiting = false;
    setFlash(null);
    setRound(latest.current);
    setPhase("paused");
  }
  function resume() {
    clock.current.shown = performance.now();
    if (clock.current.left <= 0) return finish();
    setPhase("play");
  }

  function next() {
    setFlash(null);
    setRound(latest.current);
    clock.current.waiting = false;
    clock.current.shown = performance.now();
    if (clock.current.left <= 0) finish();
  }

  function answer(option: string) {
    const now = performance.now();
    if (phase !== "play" || flash || clock.current.left <= 0 || now - clock.current.shown < DEBOUNCE_MS) return;
    const result = answerBrawl(latest.current, option);
    const { verdict } = result;
    latest.current = result.round;
    clock.current.left = Math.min(ROUND_MS, clock.current.left + verdict.time);
    clock.current.waiting = !verdict.correct;
    paint();
    setFlash({ picked: option, verdict, combo: result.round.combo, score: result.round.score });
    void playSound(verdict.correct ? "hit" : "wrong", result.round.combo);
    if (verdict.correct) {
      arena.current?.hit(result.round.combo, verdict.points, verdict.burst);
      soundBlow(blowTier(result.round.combo));
      if (verdict.burst) void playSound("blast", heatOf(verdict.burst));
    } else {
      arena.current?.miss();
      soundHurt();
    }
    timer.current = window.setTimeout(next, verdict.correct ? RIGHT_MS : WRONG_MS);
  }

  // The clock is drawn straight onto the page: a render per frame would make
  // cheap phones drop taps.
  const ended = useRef(finish);
  useEffect(() => { ended.current = finish; });
  useEffect(() => {
    if (phase !== "play") return;
    let frame = 0, last = performance.now();
    function tick(now: number) {
      const time = clock.current;
      if (!time.waiting) time.left -= Math.max(0, now - last);
      last = now;
      paint();
      if (time.left <= 0 && !time.waiting) return ended.current();
      frame = requestAnimationFrame(tick);
    }
    paint();
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [phase, paint]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // The fight has a loop of its own: it goes on while the clock waits and after it runs out.
  useEffect(loadArena, []);
  const fighting = phase !== "ready" && phase !== "done", moving = fighting && phase !== "paused";
  useEffect(() => {
    if (!fighting || !canvas.current) return;
    const stage = arena.current = new BrawlArena(canvas.current, matchMedia("(prefers-reduced-motion: reduce)").matches);
    const watch = new ResizeObserver(() => stage.resize());
    watch.observe(canvas.current);
    return () => { watch.disconnect(); arena.current = undefined; };
  }, [fighting]);
  useEffect(() => {
    if (!moving) return;
    let frame = 0, last = performance.now();
    function draw(now: number) {
      const { left } = clock.current;
      if (arena.current) arena.current.hurry = left > 0 && left <= LAST_MS;
      setBeatPace(left <= LAST_MS);
      arena.current?.tick(Math.max(0, now - last) / 1000);
      last = now;
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [moving]);
  const fever = (flash ?? round).combo >= FEVER;
  const beating = phase === "play" && fever;
  useEffect(() => { void loadBrawlSounds(); }, []);
  useMusic(fighting ? "brawl" : "theme");
  // The fever brings its own beat, and the last blow deserves the room.
  useHush(phase === "paused" || (!!p.sound && (beating || phase === "over")));
  useEffect(() => {
    if (!beating) return;
    startBeat();
    return stopBeat;
  }, [beating]);

  useEffect(() => {
    const hidden = () => { if (document.hidden) pause(); };
    function key(event: KeyboardEvent) {
      if (event.repeat || document.querySelector("dialog[open]")) return;
      if (event.key === "Escape") { if (phase === "play") pause(); else if (phase === "ready") onLeave(); }
      const option = round.q.options[Number(event.key) - 1];
      if (option) answer(option);
    }
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("keydown", key);
    return () => { document.removeEventListener("visibilitychange", hidden); window.removeEventListener("keydown", key); };
  });

  const best = p.brawl?.best ?? 0;
  if (phase === "ready") return <section className="brawl brawl-ready" aria-label="單字亂鬥">
    <button type="button" className="icon-button brawl-close" aria-label="回大廳" onClick={onLeave}><X size={20}/></button>
    <div className="brawl-hello">
      <PaintedFigure wear={p.growth?.wear} pose="jump" size={132} name={FORMS[topForm(p)].name}/>
      <h2>單字亂鬥</h2>
      <p>看英文，點中文。60 秒，能刷幾個算幾個。</p>
      {best > 0 && <p className="brawl-record"><Trophy size={17}/>最高 <b>{number(best)}</b> 分 · {p.brawl!.combo} 連擊</p>}
      <ul>
        <li><b className="up">答對</b>加時間，連擊越高分數越多，選項也越像</li>
        <li><b className="down">答錯</b>扣 3 秒，連擊歸零，那個字等等會再來</li>
      </ul>
      <SkillStrip p={p} skill="vocab">題目照你的程度出。這裡搶快，不會讓程度升降，練習和對戰才會。</SkillStrip>
    </div>
    <footer><Action className="action-primary" onClick={start}><Zap size={20}/>開始</Action>
      <small>不影響段位和預測分{paidLeft(p, at) ? "" : " · 今天的獎勵拿滿了，現在純衝紀錄"}</small></footer>
  </section>;

  if (phase === "done") return <Result p={p} at={at} round={round} former={former} receipt={receipt} again={start} leave={onLeave}/>;

  const { q } = round;
  const { combo, score } = flash ?? round;
  const shouting = isBurst(combo);
  const worth = multiplier(combo) * (q.stage === 2 ? TOP_STAGE_BONUS : 1);
  const over = phase === "over";
  return <section className="brawl brawl-play" aria-label="單字亂鬥"
    data-hit={flash ? flash.verdict.correct ? "right" : "wrong" : undefined} data-fever={fever || undefined} data-over={over || undefined}>
    <header>
      <button type="button" className="icon-button" aria-label="暫停" onClick={pause}><X size={20}/></button>
      <div className="brawl-time" role="timer" aria-label="剩餘秒數"><div ref={bar}/></div>
      <strong className="brawl-seconds" ref={seconds}>60</strong>
    </header>
    <div className="brawl-score"><span>分數<b>{number(score)}</b></span>
      <span>最高<b>{number(Math.max(former, score))}</b></span></div>
    <div className="brawl-stage">
      <canvas ref={canvas} className="brawl-arena" aria-hidden="true"/>
      {combo > 1 && !over && <div className="brawl-combo" data-tier={blowTier(combo)}>
        <b key={combo}>{combo}</b><span>連擊{worth > 1 && <em>分數 ×{worth}</em>}</span></div>}
      {over && <div className="brawl-over" role="status"><strong>時間到！</strong><span>打倒 <b>{downed}</b> 隻</span></div>}
      <h2 lang="en" key={`${round.asked}-${q.word.id}`} style={{ "--letters": Math.max(6, q.word.term.length) } as CSSProperties}>{q.word.term}</h2>
      <p className="brawl-note" role="status">{flash?.verdict.saved ? "救回來了！" : flash && !flash.verdict.correct ? <>{flash.verdict.mixed && <>{flash.picked}是 <b lang="en">{flash.verdict.mixed}</b>，</>}−3 秒</> : q.back ? "剛剛錯過，再試一次" : q.stage === 2 ? "陷阱變多，分數加半" : ""}</p>
    </div>
    <div className="brawl-options">{q.options.map(option => <button key={`${round.asked}-${option}`} type="button"
      className={flash ? option === q.word.zh ? "right" : option === flash.picked ? "wrong" : "dim" : undefined}
      // Pressing answers at once; a click without a press comes from a keyboard or a screen reader.
      onPointerDown={event => { if (event.isPrimary && !event.button) answer(option); }}
      onClick={event => { if (!event.detail) answer(option); }}>{option}</button>)}</div>
    {shouting && !over && <div className="brawl-shout" key={combo} aria-hidden="true">
      <strong>{combo === FEVER ? "狂熱時間！" : "全場橫掃！"}</strong><span>+{burstPoints(combo)} 分</span></div>}
    {phase === "paused" && <div className="brawl-pause" role="dialog" aria-label="暫停中">
      <h2>暫停中</h2>
      <Action className="action-primary" onClick={resume}><Play size={18}/>繼續</Action>
      <Action onClick={() => finish(true)}>{round.asked ? "結束這一局" : "回大廳"}</Action>
    </div>}
  </section>;
}

function Result({ p, at, round, former, receipt, again, leave }: {
  p: Progress; at: number; round: BrawlRound; former: number; receipt?: Earnings; again: () => void; leave: () => void;
}) {
  // Time runs out in the middle of tapping, so the buttons wake up a moment later.
  const [awake, wake] = useState(false);
  useEffect(() => { const wait = window.setTimeout(() => wake(true), 700); return () => window.clearTimeout(wait); }, []);
  const record = round.score > former;
  const missed = round.missed.map(id => BRAWL_BY_ID.get(id)!);
  const filed = missed.filter(word => p.weakPoints[word.id]).length;
  return <section className="brawl brawl-done" aria-label="單字亂鬥結算">
    <div className="brawl-scroll">
      <div className="brawl-total" data-record={record || undefined}>
        <small>{record ? former ? "打破自己的紀錄！" : "第一個紀錄！" : "這一局"}</small>
        <strong>{number(round.score)}</strong>
        <span>{record ? former ? `原本最高 ${number(former)} 分` : "下一局來打破它" : `最高 ${number(former)} 分，還差 ${number(former - round.score)} 分`}</span>
      </div>
      <dl className="brawl-facts">
        <div><dt>答對</dt><dd>{round.right}<small> / {round.asked}</small></dd></div>
        <div><dt>最高連擊</dt><dd>{round.best}</dd></div>
        <div><dt>金幣</dt><dd>+{receipt?.coins ?? 0}</dd></div>
      </dl>
      {!paidLeft(p, at) && <p className="brawl-paid">今天的獎勵拿滿了（每天算前 {PAID_PER_DAY} 個答對的字），明天再累積。繼續刷還是可以破紀錄。</p>}
      {!!missed.length && <div className="brawl-missed">
        <h3>這局錯過的字{filed > 0 && <small>{filed === missed.length ? "都" : `${filed} 個`}排進複習了</small>}</h3>
        <ul>{missed.map(word => <li key={word.id}><b lang="en">{word.term}</b><span>{ITEM_BY_ID.get(word.id)!.zh}</span>
          {round.saved.includes(word.id) && <em>救回來了</em>}</li>)}</ul>
      </div>}
      {!missed.length && <p className="brawl-paid">一個都沒錯，太猛了！</p>}
      {!!receipt?.hit && <BossHit p={p} at={at} hit={receipt.hit}/>}
      <MatchaGain p={p} xp={receipt?.xp}/>
    </div>
    <footer>
      <Action className="action-primary" disabled={!awake} onClick={again}><RotateCcw size={19}/>再來一局</Action>
      <Action disabled={!awake} onClick={leave}>回大廳</Action>
    </footer>
  </section>;
}
