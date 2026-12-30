import { useRef, useState } from "react";
import { BookOpen, BookOpenCheck, Library, RotateCcw } from "lucide-react";
import { BossHit } from "../components/Boss";
import { MatchaGain } from "../components/Matcha";
import { QuestionCard, type SetVerdict } from "../components/QuestionCard";
import { MatchRewards } from "../components/RewardRoad";
import { Action, Meter } from "../components/ui";
import { doubleReady, nextMilestone, pickText, readingQuestion, shelfCount, SHELVES, suggestedShelf, understood, type ReadingAnswer, type Shelf } from "../engine/reading";
import { scoreRange } from "../engine/study";
import { answerSound, playSound } from "../engine/sfx";
import type { Accent, Challenge, Earnings, Progress, StudyItem } from "../types";
import "../components/cat.css";
import "../components/boss.css";
import "../components/reading.css";

type Session = { shelf: Shelf; text: StudyItem[]; index: number; question: Challenge; picked: number | null;
  answers: ReadingAnswer[]; earlier: Record<string, SetVerdict>; earned: Earnings };
const nothing: Earnings = { coins: 0, score: 0, unlocks: [] };
const add = (a: Earnings, b: Earnings): Earnings => ({ coins: a.coins + b.coins, score: a.score + b.score,
  unlocks: [...new Set([...a.unlocks, ...b.unlocks])], xp: (a.xp ?? 0) + (b.xp ?? 0), hit: (a.hit ?? 0) + (b.hit ?? 0) });

export function Reading({ p, at, onAnswer, onFinish, onLeave, onAccent, onStar }: {
  p: Progress; at: number;
  /** Writes one answer into the save and says what it was worth. */
  onAnswer: (question: Challenge, correct: boolean, combo: number) => { gold: number; earned: Earnings };
  /** Pays the text out. */
  onFinish: (answers: ReadingAnswer[]) => Earnings;
  onLeave: () => void;
  onAccent: (accent: Accent) => void;
  onStar: (id: string) => void;
}) {
  const [now, setNow] = useState<Session | null>(null);
  const [result, setResult] = useState<{ earned: Earnings; doubled: boolean } | null>(null);
  const combo = useRef(0);
  // A text is paid once, however it ends.
  const paid = useRef(true);

  function open(shelf: Shelf) {
    const text = pickText(p, shelf, now?.text[0].id);
    paid.current = false;
    setResult(null);
    setNow({ shelf, text, index: 0, question: readingQuestion(text[0]), picked: null, answers: [], earlier: {}, earned: nothing });
    void playSound("next");
    window.scrollTo({ top: 0 });
  }
  function pick(option: number) {
    if (!now || now.picked !== null || !now.question.options[option]) return;
    const { question } = now, correct = question.options[option] === question.answer;
    combo.current = correct ? combo.current + 1 : 0;
    const { gold, earned } = onAnswer(question, correct, combo.current);
    setNow({ ...now, picked: option, answers: [...now.answers, { id: question.id, correct, gold }], earned: add(now.earned, earned) });
    // Nothing gives an answer away before the last question of the text.
    if (now.index < now.text.length - 1) void playSound("tick");
    else answerSound(combo.current);
  }
  function next() {
    if (!now || now.picked === null) return;
    const { question, picked, index, text } = now;
    if (index < text.length - 1) {
      setNow({ ...now, index: index + 1, question: readingQuestion(text[index + 1]), picked: null,
        earlier: { ...now.earlier, [question.id]: { correct: question.options[picked] === question.answer, picked: question.options[picked] } } });
      return window.scrollTo({ top: 0 });
    }
    if (paid.current) return;
    paid.current = true;
    const doubled = doubleReady(p);
    const earned = add(now.earned, onFinish(now.answers));
    setResult({ earned, doubled: doubled && now.answers.some(answer => answer.gold) });
    void playSound(understood(now.answers) ? "victory" : "chest");
    window.scrollTo({ top: 0 });
  }
  function leave() {
    if (now && !paid.current && now.answers.length) {
      paid.current = true;
      onFinish(now.answers);
    }
    onLeave();
  }

  const bar = <div className="battle-bar">
    <button type="button" className="quiet-pill lobby-back" onClick={leave}>← 離開</button>
    <strong>閱讀模式</strong>
    {now && !result && <span className="reading-step">第 {now.index + 1} / {now.text.length} 題</span>}
  </div>;
  if (!now) return <>{bar}<Shelves p={p} at={at} onOpen={open}/></>;
  if (!result) return <>{bar}<div className="focused-layout practice reading">
    <QuestionCard key={now.question.id} question={now.question} picked={now.picked} earlier={now.earlier} onPick={pick} onNext={next}
      nextLabel={now.index < now.text.length - 1 ? "下一題" : "看結算"}
      accent={p.accent} onAccent={onAccent} marked={p.bookmarks.includes(now.question.id)} onStar={() => onStar(now.question.id)}/>
  </div></>;

  const right = now.answers.filter(answer => answer.correct).length, all = understood(now.answers);
  return <>{bar}<section className="panel framed reading-result" aria-label="閱讀結算">
    <header data-all={all || undefined}>{all ? <BookOpenCheck aria-hidden="true"/> : <BookOpen aria-hidden="true"/>}
      <h2>{all ? "整篇讀懂了！" : `答對 ${right} / ${now.answers.length} 題`}</h2>
      <p>{all ? `答對 ${right} / ${now.answers.length} 題，讀懂的篇數 +1` : "全部答對才算讀懂一篇，錯的題目會排進複習"}</p>
      {result.doubled && <em>今天第一篇，金幣加倍</em>}</header>
    <MatchRewards p={p} earned={result.earned}/>
    <Milestone p={p}/>
    <BossHit p={p} at={at} hit={result.earned.hit}/>
    <MatchaGain p={p} xp={result.earned.xp}/>
    <footer><Action className="action-primary" onClick={() => open(now.shelf)}><RotateCcw size={18}/>再讀一篇</Action>
      <Action onClick={() => { setNow(null); setResult(null); }}><Library size={18}/>換長度</Action></footer>
  </section></>;
}

function Milestone({ p }: { p: Progress }) {
  const next = nextMilestone(p);
  return <div className="reading-goal">
    <span><strong>{next ? `讀懂 ${p.articlesRead} / ${next.goal} 篇` : `讀懂 ${p.articlesRead} 篇`}</strong><small>{next ? `送${next.prize}` : "閱讀獎勵全部拿到了"}</small>
      {!!p.records?.read && <small>新文章連對 {p.records.readRun ?? 0} 題，最佳 {p.records.read} 題</small>}</span>
    <Meter label="讀懂的篇數" value={next ? 100 * p.articlesRead / next.goal : 100}/>
  </div>;
}

function Shelves({ p, at, onOpen }: { p: Progress; at: number; onOpen: (shelf: Shelf) => void }) {
  const best = suggestedShelf(p);
  const level = SHELVES.findIndex(shelf => shelf.id === best);
  const range = scoreRange(p);
  return <section className="panel framed reading-shelves" aria-label="選一篇來讀">
    <header><h2>今天讀哪一種？</h2>
      <p>不計時、不影響段位。{doubleReady(p, at) ? <b>今天第一篇金幣加倍！</b> : "今天的加倍拿過了，明天再來。"}</p></header>
    {SHELVES.map((shelf, i) => {
      const { read, total } = shelfCount(p, shelf.id);
      return <button type="button" key={shelf.id} data-best={shelf.id === best || undefined} onClick={() => onOpen(shelf.id)}>
        <span><strong>{shelf.name}{shelf.id === best ? <em>適合你</em> : i > level && <em data-hard>比較難</em>}</strong>
          <small>{shelf.about} · {shelf.time}</small><small>讀過 {read} / {total} 篇</small></span>
        <b>+{shelf.gold}<small>金幣／答對一題</small></b>
      </button>;
    })}
    <Milestone p={p}/>
    <p className="reading-note">全部答對算讀懂一篇。{range.needed ? "這裡的成績會算進預測分的閱讀部分。" : `這裡的成績會算進預測分，閱讀目前 ${range.reading}。`}同一題第二次起，答對給 4 金幣。</p>
  </section>;
}
