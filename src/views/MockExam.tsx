import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft, ArrowRight, Check, Crosshair, Grid3x3, Headphones, Play, RotateCcw, Volume2, X } from "lucide-react";
import { ExamArt } from "../components/ExamArt";
import { Action } from "../components/ui";
import { EXAM_FORMS, examSize, GOLD_SCORE, LISTENING_PARTS, nextForm, readingSeconds, scorable, type ExamForm, type ExamResult } from "../engine/exam";
import { BANDS, bandOf, clipOf, gradeExam, layout, listeningSeconds, loadRun, PAPERS, paperSeconds, PART_HELP, PART_NAME, PRACTICE_NAME, saveRun, weakestPart, type Answers, type ExamQuestion, type ExamRun, type ExamUnit } from "../engine/examBank";
import { scoreRange } from "../engine/predictedScore";
import type { Earnings, ExamRecord, Progress } from "../types";
import "./exam.css";

const LETTER = "ABCD";
const clockText = (seconds: number) => `${Math.floor(Math.max(0, seconds) / 60)}:${String(Math.floor(Math.max(0, seconds)) % 60).padStart(2, "0")}`;
const rangeText = ([low, high]: [number, number], floor: number) => low <= floor ? `${high} 以下` : low === high ? `${low}` : `${low}–${high}`;
const day = (at: number) => new Date(at).toLocaleDateString("zh-TW", { month: "numeric", day: "numeric" });
const sound = { quiet: "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=" };

export function MockExam({ p, at, onSettle, onLeave, onDrill }: {
  p: Progress; at: number;
  /** Writes the finished exam into the save and says what it was worth. */
  onSettle: (result: ExamResult) => Earnings;
  onLeave: () => void;
  onDrill: (source: number) => void;
}) {
  const [run, setRun] = useState<ExamRun | null>(null);
  const [kept, setKept] = useState(loadRun);
  const [done, setDone] = useState<{ result: ExamResult; answers: Answers; earned?: Earnings; again: boolean }>();
  // One element for the whole exam: phones only let a page go on playing
  // through an element that a tap has started.
  const audio = useRef<HTMLAudioElement | null>(null);
  const player = () => audio.current ??= new Audio();
  useEffect(() => () => { audio.current?.pause(); }, []);

  function start(next: ExamRun) {
    const element = player();
    element.src = sound.quiet;
    void element.play().catch(() => undefined);
    saveRun(next);
    setDone(undefined);
    setRun(next);
  }
  function finish(last: ExamRun) {
    audio.current?.pause();
    const result = gradeExam(PAPERS[last.id], last.answers, last.at);
    const again = !!p.exams?.some(record => record.form === last.id);
    saveRun(null);
    setKept(null);
    setRun(null);
    setDone({ result, answers: last.answers, again, earned: onSettle(result) });
  }
  function quit() {
    audio.current?.pause();
    setRun(null);
    setKept(loadRun());
  }

  if (run) return <Sitting key={run.at} from={run} player={player} onFinish={finish} onQuit={quit}/>;
  if (done) return <Report p={p} {...done} onLeave={onLeave} onDrill={onDrill} onMore={() => setDone(undefined)}/>;
  return <Entrance p={p} at={at} kept={kept} onLeave={onLeave} onResume={() => kept && start(kept)}
    onDrop={() => { saveRun(null); setKept(null); }}
    onStart={form => start({ id: form.id, at: Date.now(), answers: {}, unit: 0, second: 0, phase: "listening", left: readingSeconds(form) })}/>;
}

function Entrance({ p, at, kept, onStart, onResume, onDrop, onLeave }: {
  p: Progress; at: number; kept: ExamRun | null; onStart: (form: ExamForm) => void; onResume: () => void; onDrop: () => void; onLeave: () => void;
}) {
  const records = p.exams ?? [];
  return <section className="exam exam-ready" aria-label="模擬考">
    <header><button type="button" className="icon-button" aria-label="回大廳" onClick={onLeave}><X size={20}/></button><h2>模擬考</h2></header>
    <div className="exam-scroll">
      <p className="exam-lead">題型、題數比例和作答速度都照多益，只是縮短。考完會估你的分數落在哪裡。</p>
      {kept && <div className="exam-card exam-kept">
        <h3>上次考到一半</h3>
        <p>{formName(kept.id)}，{kept.phase === "listening" ? `聽力第 ${layout(PAPERS[kept.id])[kept.unit].first} 題` : `閱讀還剩 ${clockText(kept.left)}`}</p>
        <div><Action className="action-primary" onClick={onResume}><Play size={18}/>接著考</Action><Action onClick={onDrop}>不考了</Action></div>
      </div>}
      {([15, 30] as const).map(minutes => {
        const form = nextForm(p, minutes), seen = records.some(record => record.form === form.id);
        const [heard, read] = [form.counts.slice(0, LISTENING_PARTS), form.counts.slice(LISTENING_PARTS)].map(list => list.reduce((sum, n) => sum + n, 0));
        return <button type="button" key={minutes} className="exam-card exam-pick" onClick={() => onStart(form)}>
          <strong>{minutes} 分鐘<small>{examSize(form)} 題</small></strong>
          <span>聽力 {heard} 題 · 閱讀 {read} 題 · 約 {Math.round(paperSeconds(form.id) / 60)} 分鐘</span>
          <em>{form.name}{seen ? "（考過了，分數會偏高）" : ""}</em>
          <ArrowRight aria-hidden="true"/>
        </button>;
      })}
      <ul className="exam-rules">
        <li><Headphones size={18}/>需要聲音，請戴耳機或找安靜的地方。</li>
        <li><Volume2 size={18}/>聽力只播一次，會自動往下，不能回頭。</li>
        <li><Check size={18}/>答錯不倒扣，不會也要猜。中途離開可以回來接著考。</li>
      </ul>
      {!!records.length && <div className="exam-past"><h3>考過的</h3>
        <ol>{records.slice(0, 6).map(record => <Past key={record.at} record={record} at={at}/>)}</ol></div>}
    </div>
  </section>;
}
const formOf = (id: string) => EXAM_FORMS.find(form => form.id === id)!;
const formName = (id: string) => `${formOf(id).minutes} 分鐘${formOf(id).name}`;
function Past({ record, at }: { record: ExamRecord; at: number }) {
  return <li><span>{formName(record.form)}<small>{day(record.at) === day(at) ? "今天" : day(record.at)} · 答對 {record.right[0] + record.right[1]} / {examSize(formOf(record.form))}</small></span>
    <b>{scorable(record.form, record.answered) ? rangeText(record.total, 10) : "—"}</b></li>;
}

// The exam itself --------------------------------------------------------------
function Sitting({ from, player, onFinish, onQuit }: {
  from: ExamRun; player: () => HTMLAudioElement; onFinish: (run: ExamRun) => void; onQuit: () => void;
}) {
  const paper = PAPERS[from.id];
  const units = useMemo(() => layout(paper), [paper]);
  const firstReading = units.findIndex(({ unit }) => unit.part > LISTENING_PARTS);
  const heardSeconds = useMemo(() => listeningSeconds(paper), [paper]);
  const [run, setRun] = useState(from);
  const [paused, setPaused] = useState(false);
  const [broken, setBroken] = useState(false);
  const [sheet, setSheet] = useState<"numbers" | "submit" | null>(null);
  const [second, setSecond] = useState(from.second);
  const live = useRef(run);
  const scroller = useRef<HTMLDivElement>(null);
  const { unit, first } = units[run.unit];
  const clip = run.phase === "listening" ? clipOf(unit) : undefined;

  const change = useCallback((step: Partial<ExamRun>) => {
    live.current = { ...live.current, ...step };
    saveRun(live.current);
    setRun(live.current);
  }, []);
  const over = useRef(false);
  const finish = useCallback(() => {
    if (over.current) return;
    over.current = true;
    onFinish(live.current);
  }, [onFinish]);
  const nextClip = useCallback(() => {
    const unit = live.current.unit + 1;
    setSecond(0);
    change(unit === firstReading ? { unit, second: 0, phase: "between" } : { unit, second: 0 });
  }, [change, firstReading]);

  // Listening: the recording is the clock.
  const url = clip?.url;
  useEffect(() => {
    if (!url || paused || broken) return;
    const element = player();
    let gone = false, stuck = 0;
    const fail = () => { if (!gone) setBroken(true); };
    const watch = () => { window.clearTimeout(stuck); stuck = window.setTimeout(fail, 12_000); };
    element.src = url;
    element.onloadedmetadata = () => { if (live.current.second > 1) element.currentTime = live.current.second; };
    element.onended = nextClip;
    element.onerror = fail;
    element.ontimeupdate = () => {
      watch();
      const whole = Math.floor(element.currentTime);
      if (whole === live.current.second) return;
      live.current = { ...live.current, second: whole };
      saveRun(live.current);
      setSecond(whole);
    };
    watch();
    element.play().catch(fail);
    // The next recording is fetched ahead, so a weak signal leaves no gap.
    const ahead = units[live.current.unit + 1]?.unit;
    if (ahead && ahead.part <= LISTENING_PARTS) void fetch(clipOf(ahead).url).catch(() => undefined);
    return () => {
      gone = true;
      window.clearTimeout(stuck);
      element.onended = element.onerror = element.ontimeupdate = element.onloadedmetadata = null;
      element.pause();
    };
  }, [url, paused, broken, player, nextClip, units]);

  // Reading: one clock for the whole half.
  const [left, setLeft] = useState(from.left);
  useEffect(() => {
    if (run.phase !== "reading" || paused) return;
    let last = Date.now();
    const timer = window.setInterval(() => {
      const now = Date.now();
      const rest = Math.max(0, live.current.left - (now - last) / 1000);
      last = now;
      const turned = Math.ceil(rest) !== Math.ceil(live.current.left);
      live.current = { ...live.current, left: rest };
      if (turned) { saveRun(live.current); setLeft(rest); }
      if (!rest) finish();
    }, 200);
    return () => window.clearInterval(timer);
  }, [run.phase, paused, finish]);

  useEffect(() => {
    const hidden = () => { if (document.hidden && live.current.phase !== "between") setPaused(true); };
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, []);
  useEffect(() => { scroller.current?.scrollTo(0, 0); }, [run.unit, run.phase]);

  const answer = (q: ExamQuestion, option: number) => change({ answers: { ...live.current.answers, [q.id]: option } });
  const go = (index: number) => { setSheet(null); change({ unit: index }); };
  const questions = units.flatMap(({ unit, first }, index) => unit.q.map((q, i) => ({ q, number: first + i, index })));
  const readingQuestions = questions.filter(entry => entry.index >= firstReading);
  const blanks = readingQuestions.filter(({ q }) => run.answers[q.id] === undefined);

  if (run.phase === "between") return <section className="exam exam-between" aria-label="聽力結束">
    <div><Check size={44}/><h2>聽力結束</h2><p>接下來是閱讀，{readingQuestions.length} 題，{clockText(run.left)}。<br/>可以先跳過，也可以回頭改答案。</p></div>
    <footer><Action className="action-primary" onClick={() => change({ phase: "reading" })}><Play size={18}/>開始閱讀</Action></footer>
  </section>;

  const listening = run.phase === "listening";
  const before = units.slice(0, run.unit).reduce((sum, { unit }) => sum + (unit.part <= LISTENING_PARTS ? clipOf(unit).seconds : 0), 0);
  const share = listening ? (before + second) / heardSeconds : 1 - left / readingSeconds(formOf(run.id));
  // Everything has been asked and answered: waiting out the pause is optional.
  const free = listening && second >= clip!.cues.at(-1)! && unit.q.every(q => run.answers[q.id] !== undefined);
  const asking = listening && unit.part > 2 ? clip!.cues.slice(0, -1).findLastIndex(cue => second >= cue) : -1;
  const last = first + unit.q.length - 1;
  return <section className="exam exam-sitting" aria-label="模擬考進行中">
    <header>
      <button type="button" className="icon-button" aria-label="暫停" onClick={() => setPaused(true)}><X size={20}/></button>
      <div className="exam-where"><b>{listening ? "聽力" : "閱讀"}</b>第 {first === last ? first : `${first}–${last}`} 題</div>
      <time data-hurry={!listening && left < 60 || undefined}>{clockText(listening ? heardSeconds - before - second : left)}</time>
      <i style={{ "--share": share } as CSSProperties} aria-hidden="true"/>
    </header>
    <div className="exam-scroll exam-quiet" ref={scroller}>
      <p className="exam-part"><b>Part {unit.part}</b>{PART_NAME[unit.part]}<small>{PART_HELP[unit.part]}</small></p>
      {unit.art && <ExamArt name={unit.art}/>}
      {unit.graphic && <Graphic graphic={unit.graphic}/>}
      {unit.docs?.map((doc, i) => <Doc key={i} doc={doc}/>)}
      {unit.part <= 2 && <div className="exam-letters">
        {unit.part === 2 && <Headphones aria-hidden="true" size={56}/>}
        <div data-count={unit.q[0].o.length}>{unit.q[0].o.map((_, i) => <button type="button" key={i} aria-pressed={run.answers[unit.q[0].id] === i} onClick={() => answer(unit.q[0], i)}>{LETTER[i]}</button>)}</div>
      </div>}
      {unit.part > 2 && unit.q.map((q, i) => <fieldset key={q.id} className="exam-question" data-now={i === asking || undefined}>
        <legend lang="en"><b>{first + i}.</b> {unit.part === 6 ? <>Blank {q.ask}</> : q.ask}</legend>
        {q.o.map((option, k) => <button type="button" lang="en" key={k} aria-pressed={run.answers[q.id] === k} onClick={() => answer(q, k)}><b>{LETTER[k]}</b>{option}</button>)}
      </fieldset>)}
    </div>
    <footer>
      {listening ? free ? <Action className="action-primary" onClick={nextClip}>下一題<ArrowRight size={18}/></Action>
        : <p><Headphones size={18}/>只播一次，播完自動到下一題</p>
        : <div className="exam-turns">
          <Action aria-label="上一頁" disabled={run.unit === firstReading} onClick={() => go(run.unit - 1)}><ArrowLeft size={20}/></Action>
          <Action className="exam-numbers" onClick={() => setSheet("numbers")}><Grid3x3 size={18}/>{readingQuestions.length - blanks.length} / {readingQuestions.length}</Action>
          {run.unit < units.length - 1 ? <Action className="action-primary" onClick={() => go(run.unit + 1)}>下一頁<ArrowRight size={18}/></Action>
            : <Action className="action-primary" onClick={() => setSheet("submit")}>交卷</Action>}
        </div>}
    </footer>
    {sheet && <div className="exam-over" role="dialog" aria-label={sheet === "submit" ? "交卷" : "題目表"}>
      <h2>{sheet === "submit" ? blanks.length ? `還有 ${blanks.length} 題沒寫` : "全部寫完了" : "題目表"}</h2>
      {sheet === "submit" && <p>{blanks.length ? "答錯不倒扣，猜一個也好。點題號可以直接過去。" : `還剩 ${clockText(left)}，要再檢查也可以。`}</p>}
      <ol className="exam-numbers">{readingQuestions.map(({ q, number, index }) => <li key={q.id}>
        <button type="button" data-filled={run.answers[q.id] !== undefined || undefined} aria-label={`第 ${number} 題${run.answers[q.id] === undefined ? "，還沒寫" : ""}`} onClick={() => go(index)}>{number}</button></li>)}</ol>
      <Action className={sheet === "numbers" ? "action-primary" : ""} onClick={() => setSheet(null)}>繼續作答</Action>
      <Action className={sheet === "submit" ? "action-primary" : ""} onClick={sheet === "submit" ? finish : () => setSheet("submit")}>交卷</Action>
    </div>}
    {(paused || broken) && <div className="exam-over" role="dialog" aria-label="暫停中">
      <h2>{broken ? "錄音播不出來" : "暫停中"}</h2>
      <p>{broken ? "請確認網路，再按一次繼續。進度都還在。" : listening ? "會從剛才停的地方接著播。" : `閱讀還剩 ${clockText(left)}。`}</p>
      <Action className="action-primary" onClick={() => {
        // The tap itself has to start the sound, or iPhones refuse the next play.
        if (listening) { const element = player(); element.src = clip!.url; void element.play().catch(() => undefined); }
        setBroken(false); setPaused(false);
      }}><Play size={18}/>繼續考</Action>
      <Action onClick={onQuit}>先離開，之後再考</Action>
    </div>}
  </section>;
}

function Graphic({ graphic }: { graphic: NonNullable<ExamUnit["graphic"]> }) {
  const [head, ...rows] = graphic.rows;
  return <table className="exam-table" lang="en"><caption>{graphic.title}</caption><thead><tr>{head.map(cell => <th key={cell}>{cell}</th>)}</tr></thead>
    <tbody>{rows.map(row => <tr key={row[0]}>{row.map(cell => <td key={cell}>{cell}</td>)}</tr>)}</tbody></table>;
}
function Doc({ doc }: { doc: NonNullable<ExamUnit["docs"]>[number] }) {
  return <article className="exam-doc" lang="en"><small>{doc.kind}</small>{doc.text.split(/(\(\d\) _____|—\[\d\]—)/).map((piece, i) => i % 2 ? <mark key={i}>{piece.replace("_____", "").replaceAll("—", "")}</mark> : piece)}</article>;
}

// After the exam ---------------------------------------------------------------
function Report({ p, result, answers, earned, again, onLeave, onDrill, onMore }: {
  p: Progress; result: ExamResult; answers: Answers; earned?: Earnings; again: boolean;
  onLeave: () => void; onDrill: (source: number) => void; onMore: () => void;
}) {
  const paper = PAPERS[result.form], form = formOf(result.form);
  const [all, setAll] = useState(false);
  const { total, listening, reading } = result.score;
  const right = result.right.reduce((sum, n) => sum + n, 0), size = examSize(form);
  const weak = weakestPart(paper, result);
  const [low, high] = [bandOf(total[0]), bandOf(total[1])];
  const usual = scoreRange(p);
  const place = (score: number) => (score - 10) / 980;
  const counts = result.answered[0] + result.answered[1] >= size * .8;
  return <section className="exam exam-report" aria-label="模擬考成績">
    <header><button type="button" className="icon-button" aria-label="回大廳" onClick={onLeave}><X size={20}/></button><h2>{formName(result.form)}</h2></header>
    <div className="exam-scroll">
      {scorable(result.form, result.answered) ? <div className="exam-card exam-score">
        <small>這次大約落在</small>
        <strong>{rangeText(total, 10)}</strong>
        <span>{low === high ? `${low.name}證書的範圍` : `${low.name}到${high.name}證書之間`}</span>
        <div className="exam-bands" aria-hidden="true" style={{ "--from": place(total[0]), "--to": place(total[1]) } as CSSProperties}>
          {BANDS.map(band => <i key={band.name} style={{ flexGrow: band.to - band.from + 5, background: band.color }}/>)}<b/></div>
        <p>{total[0] >= GOLD_SCORE ? `已經超過金色證書的 ${GOLD_SCORE} 分。` : total[1] >= GOLD_SCORE ? `金色證書的 ${GOLD_SCORE} 分已經在範圍裡了。`
          : `離金色證書 ${GOLD_SCORE} 分，大約還差 ${GOLD_SCORE - total[1]}–${GOLD_SCORE - total[0]} 分。`}</p>
        <dl><div><dt>聽力</dt><dd>{rangeText(listening, 5)}<small>答對 {result.right.slice(0, 4).reduce((a, b) => a + b)} / {form.counts.slice(0, 4).reduce((a, b) => a + b)}</small></dd></div>
          <div><dt>閱讀</dt><dd>{rangeText(reading, 5)}<small>答對 {result.right.slice(4).reduce((a, b) => a + b)} / {form.counts.slice(4).reduce((a, b) => a + b)}</small></dd></div></dl>
        {!counts && <p className="exam-warn">有不少題沒寫，分數會比實際程度低。</p>}
        {again && <p className="exam-warn">這回考過了，所以分數可能偏高，也不會改變平常的預測分。</p>}
      </div> : <div className="exam-card exam-score"><small>答對 {right} / {size}</small><h3>寫的題目太少，估不出分數</h3>
        <p>聽力和閱讀都要寫一半以上，估出來才有意義。</p></div>}
      {weak ? <div className="exam-card exam-weak">
        <small>最該補的一項</small>
        <h3>Part {weak.part} {PART_NAME[weak.part]}</h3>
        <p>{weak.size} 題答對 {weak.right} 題，和你其他題型比起來最低。{form.minutes === 15 && "題數不多，先當參考。"}</p>
        <Action className="action-primary" onClick={() => onDrill(weak.source)}><Crosshair size={18}/>去練{PRACTICE_NAME[weak.source]}</Action>
      </div> : <div className="exam-card exam-weak"><h3>全部答對！</h3><p>這份考卷已經量不出你的上限了。</p></div>}
      <div className="exam-card"><h3>各題型答對率</h3>
        <ul className="exam-parts">{form.counts.map((count, i) => <li key={i} data-weak={weak?.part === i + 1 || undefined}>
          <span>Part {i + 1} {PART_NAME[i + 1]}</span><i style={{ "--share": result.right[i] / count } as CSSProperties} aria-hidden="true"/><b>{result.right[i]} / {count}</b></li>)}</ul></div>
      <p className="exam-note">{!usual.needed && <>平常練習的預測分是 {usual.label}{!again && counts && "，這次的結果已經算進去"}。</>}
        多益沒有公開換算表，這是依答對的題目和民間的對照表估的，不是正式成績。{!!earned?.coins && `這次拿到 ${earned.coins} 金幣。`}</p>
      <div className="exam-review">
        <div><h3>{all ? "全部題目" : `答錯的題目（${size - right}）`}</h3><button type="button" className="quiet-pill" onClick={() => setAll(!all)}>{all ? "只看答錯" : "看全部"}</button></div>
        {layout(paper).map(({ unit, first }) => <ReviewUnit key={first} unit={unit} first={first} answers={answers} all={all}/>)}
      </div>
    </div>
    <footer><div className="exam-turns"><Action onClick={onMore}><RotateCcw size={18}/>再考一回</Action><Action className="action-primary" onClick={onLeave}>回大廳</Action></div></footer>
  </section>;
}

const SPEAKER: Record<string, string> = { W: "女", M: "男", W2: "女 2", M2: "男 2" };
function ReviewUnit({ unit, first, answers, all }: { unit: ExamUnit; first: number; answers: Answers; all: boolean }) {
  const shown = unit.q.map((q, i) => ({ q, number: first + i })).filter(({ q }) => all || answers[q.id] !== q.k);
  if (!shown.length) return null;
  const heard = unit.part <= LISTENING_PARTS;
  return <article className="exam-card">
    <small className="exam-tag">Part {unit.part} {PART_NAME[unit.part]}</small>
    {unit.art && <ExamArt name={unit.art}/>}
    {heard && <audio controls preload="none" src={clipOf(unit).url}/>}
    {(unit.text || unit.docs) && <>
      {unit.zh && <p className="exam-gist"><b>大意</b>{unit.zh}</p>}
      <details><summary>{unit.docs ? "看文章" : "看逐字稿"}</summary>
        {unit.graphic && <Graphic graphic={unit.graphic}/>}
        {unit.docs?.map((doc, i) => <Doc key={i} doc={doc}/>)}
        {unit.text && <div className="exam-doc" lang="en">{unit.text.split("\n").map((line, i) => {
          const turn = /^([WM]2?): (.*)$/.exec(line);
          return <p key={i}>{turn ? <><b lang="zh-Hant">{SPEAKER[turn[1]]}</b>{turn[2]}</> : line}</p>;
        })}</div>}
      </details></>}
    {shown.map(({ q, number }) => {
      const picked = answers[q.id];
      return <div key={q.id} className="exam-answer">
        <h4 lang="en"><b>{number}.</b> {unit.part === 6 ? `Blank ${q.ask}` : unit.part === 1 ? "" : q.ask}<small lang="zh-Hant">{q.askZh}</small></h4>
        {picked !== q.k && <p data-wrong>{picked === undefined ? "沒有作答" : <><b>你選</b><span><span lang="en">{q.o[picked]}</span><small>{q.zh[picked]}</small></span></>}</p>}
        <p data-right><b>正解</b><span><span lang="en">{q.o[q.k]}</span><small>{q.zh[q.k]}</small></span></p>
        <details><summary>看詳解</summary><p className="exam-why">{q.note}</p><ul>{q.o.map((option, i) => <li key={i}><b>{LETTER[i]}</b><span><span lang="en">{option}</span><small>{q.zh[i]}</small></span></li>)}</ul></details>
      </div>;
    })}
  </article>;
}
