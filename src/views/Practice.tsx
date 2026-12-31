import { RewardRoad, MatchRewards } from "../components/RewardRoad";
import { ReportButton } from "../components/Journey";
import { SkillStrip, SkillUp } from "../components/SkillLevel";
import { BossHit } from "../components/Boss";
import { MatchaGain } from "../components/Matcha";
import { Harvest } from "../components/Harvest";
import { fitWords } from "../components/fitWords";
import { Combo, CombatFlash } from "../components/Combo";
import { answerSound } from "../engine/sfx";
import { useEffect, useRef, useState } from "react";
import { AvatarSkin } from "../components/AvatarSkin";
import { BadgeArt } from "../components/BadgeArt";
import { wornBadge } from "../engine/duel";
import { QuestionCard, type SetVerdict } from "../components/QuestionCard";
import { ITEM_BY_ID } from "../data/wordBank";
import { draw, mistakeMode, type Exercise } from "../engine/practice";
import { makeQuestion, requiresListening, tagged } from "../engine/adaptiveEngine";
import { stopSpeech } from "../engine/speech";
import { hintsAllowed } from "../engine/village";
import type { Accent, Progress, Earnings, SkillKey } from "../types";

// The tabs that move a colour of 各科程度. Reading has a mode of its own.
const SKILL_OF: Partial<Record<number, SkillKey>> = { 1: "vocab", 2: "grammar", 4: "listening", 6: "vocab" };
const sources = ["混合","單字","文法","閱讀","聽力","自訂單字卡","同義替換"];
export function Practice({ onLeave, onCampaignNext, onPracticeAnswer, drill, casual, at, progress: p, onMute, onStar, onAccent }: {
  onLeave?: () => void;
  onCampaignNext?: () => void;
  onPracticeAnswer: (q: Exercise, correct: boolean, combo: number) => Earnings;
  drill?: import("../engine/profile").Drill; casual: boolean; at: number; progress: Progress; onMute: () => void; onStar: (id:string) => void; onAccent: (accent:Accent) => void;
}) {
  const [remaining, setRemaining] = useState(drill?.ids);
  const [earned, setEarned] = useState<Earnings>({coins:0,score:0,unlocks:[]});
  const [last, setLast] = useState(0);
  const [source, select] = useState(drill?.source ?? 0);
  const [cat, setCat] = useState(drill?.weaknessLabel);
  const [q, setQuestion] = useState<Exercise|null>(null);
  const [earlier, setEarlier] = useState<Record<string, SetVerdict>>({});
  const [picked, pick] = useState<number|null>(null);
  const [hinted, setHinted] = useState(false);
  const [score, update] = useState({ right:0, wrong:0, streak:0, misses:0 });
  const badge = wornBadge(p.equipped);
  const turns = score.right + score.wrong;
  const summary = useRef<HTMLDialogElement>(null);
  const complete = picked !== null && (turns % 7 === 0 || remaining?.length === 0);
  useEffect(() => {
    const dialog = summary.current;
    if (complete) dialog?.showModal();
    return () => dialog?.close();
  }, [complete]);
  function next(type: number, reset=false) {
    select(type);
    if (reset) { setCat(undefined); setRemaining(undefined); }
    pick(null);
    setHinted(false);
    // Verdicts are kept only while the same passage set continues.
    setEarlier(!reset && q && picked !== null && ITEM_BY_ID.get(q.id)?.passage
      ? { ...earlier, [q.id]: { correct: q.options[picked] === q.answer, picked: q.options[picked] } } : {});

    if (remaining && !reset) {
      const [id, ...rest] = remaining;
      const item = ITEM_BY_ID.get(id);
      setRemaining(rest);
      setQuestion(item ? tagged(makeQuestion(item, mistakeMode(item, p)), p) : null);
      return;
    }
    setQuestion(draw(type,p.customCards,p.muted,p.mmr,reset || picked === null ? undefined : q?.id, reset ? undefined : cat, p, score.streak || -score.misses));
  }
  const [lastMuted, setLastMuted] = useState(p.muted);
  const skill = SKILL_OF[source];
  if (!casual) return null;
  if (lastMuted !== p.muted) {
    setLastMuted(p.muted);
    if (source === 4 && picked === null) next(source);
  }
  if (remaining && !q && !remaining.length) return <section className="panel empty-panel">
    <h2>{drill?.label ?? "錯題特訓"}完成</h2><p>答對 {score.right} 題 · 答錯 {score.wrong} 題</p>
    <button className="training-chip" onClick={() => next(0,true)}>回自由練習</button></section>;
  if (remaining && q && p.muted && requiresListening(q)) return <button className="quiet-pill" onClick={onMute}>開啟聽力，繼續錯題特訓</button>;
  if ((!q && source !== 5) || (q && p.muted && requiresListening(q))) {
    next(source);
    return null;
  }
  function answer(i: number) {
    if (!q || picked !== null) return;
    stopSpeech();
    pick(i);
    const ok = q.options[i] === q.answer;
    const receipt = onPracticeAnswer(hinted ? { ...q, hinted } : q, ok, ok ? score.streak + 1 : 0);
    setLast(receipt.coins);
    setEarned(turns % 7 === 0 ? receipt : {
      coins:earned.coins + receipt.coins, score:earned.score + receipt.score,
      unlocks:[...earned.unlocks,...receipt.unlocks], xp:(earned.xp ?? 0) + (receipt.xp ?? 0), hit:(earned.hit ?? 0) + (receipt.hit ?? 0), levels:[...earned.levels ?? [], ...receipt.levels ?? []],
    });
    answerSound(ok ? score.streak + 1 : 0);
    update({misses:ok ? 0 : score.misses+1, right:score.right+Number(ok), wrong:score.wrong+Number(!ok), streak:ok ? score.streak+1 : 0});
  }
  return <div className="focused-layout practice" data-compact={[3, 4, 6].includes(source) || undefined}>
    {picked !== null && <CombatFlash points={Number(score.streak > 0)} streak={score.streak} />}
    <section className="panel practice-bar"><AvatarSkin id={p.equipped?.avatar} frame={p.equipped?.frame} size={32}/>
      <strong className="name-badge"><span>{p.playerName}</span>{badge && <BadgeArt id={badge} size={20}/>}</strong><span>答對 {score.right}　答錯 {score.wrong}</span><Combo count={score.streak} /></section>
    {/* Reading has a mode of its own on the main screen; the tab stays only for a drill that starts on it. */}
    {!drill?.campaign && <div className="segmented panel sources">{sources.map((label,i) => i === 3 && source !== 3 ? null : <button key={label} aria-pressed={source===i} onClick={() => { stopSpeech(); next(i,true); }}>{label}</button>)}</div>}
    {!remaining && !cat && skill && !(skill === "listening" && p.muted) && <SkillStrip p={p} skill={skill} slim/>}
    {remaining && <strong className="mode-tag">{drill?.campaign ? "今日戰役 · 熱身複習" : drill?.label ?? "錯題特訓"} · 尚有 {remaining.length + Number(picked === null)} 題</strong>}
    {complete && <dialog ref={summary} className="practice-result" aria-label={drill?.campaign ? "熱身完成" : "練習結算"}>
      <h2>{drill?.campaign && !remaining?.length ? `熱身完成 · 答對 ${score.right} / ${turns} 題` : `練習結算 · 本輪 ${turns%7 || 7} 題`}</h2>
      {drill?.campaign && !remaining?.length ? <><Harvest p={p} at={at} missed={score.wrong}/><p>接著打一場對戰，完成今日戰役。</p></>
        : <><SkillUp p={p} levels={earned.levels}/><MatchRewards p={p} earned={earned}/><RewardRoad p={p} compact/></>}
      <BossHit p={p} at={at} hit={earned.hit}/>
      <MatchaGain p={p} xp={earned.xp}/>
      <footer><button className="action" onClick={()=>summary.current?.close()}>看解析</button>
        {onLeave && <button className="action" onClick={onLeave}>回大廳</button>}
        <button className="action action-primary" onClick={()=>drill?.campaign && !remaining?.length && onCampaignNext ? onCampaignNext() : next(source)}>{remaining?.length!==0 ? "繼續練習" : drill?.campaign ? "進入主戰" : "完成特訓"}</button></footer>
    </dialog>}
    {cat && <span className="mode-tag">專練 · {cat}</span>}
    {source===4 && p.muted && <button className="quiet-pill" onClick={() => { onMute(); pick(null); }}>靜音中，暫用單字題 · 開啟聽力</button>}
    {!q ? <section className="panel empty-panel">還沒有單字卡，請到「單字卡 → 我的自訂牌組」匯入。</section>
      : q.card ? <section className="question-card panel framed">
        <div className="question-head"><div className="question-meta"><span className="mode-tag">自訂單字卡{q.tag && " · 🔁 弱點複習"}</span><ReportButton key={q.id} question={q}/></div><h2 ref={fitWords} lang="en" className="question-prompt">{q.card.word}</h2></div>
        <div className="question-options"><div className="answer-list">{q.options.map((option,i) =>
          <button key={option} className={"answer-option "+(picked===null ? "" : option===q.answer ? "right" : picked===i ? "wrong" : "dimmed")} disabled={picked!==null} onClick={() => answer(i)}>
            <span className="answer-letter">{"ABCD"[i]}</span><span className="answer-text">{option}</span></button>)}</div>
          {picked!==null && <div className="deck-tools"><b>{q.options[picked]===q.answer ? "答對了" : "正解 · "+q.answer}</b>{q.card.example}<button className="export-card" onClick={() => next(source)}>下一題</button></div>}
        </div></section>
      : <QuestionCard helpful={hintsAllowed(p, ITEM_BY_ID.get(q.id))} hinted={hinted} onHint={() => setHinted(true)} earlier={earlier} standalone={!!remaining} key={q.id} question={q} picked={picked} onPick={answer} onNext={() => { stopSpeech(); next(source); }} onMute={onMute}
        accent={p.accent} onAccent={onAccent} marked={p.bookmarks.includes(q.id)} onStar={() => onStar(q.id)}/>}
    {!remaining && source !== 5 && <small className="practice-pay" role="status">
        {picked !== null && <b>本題 +{last} 金幣　</b>}答對 +4 · 連對 3 題起每題再 +1 · 每 7 題 +5（{(p.practiceTurns ?? 0)%7}/7）<br/>同題 10 分鐘內僅計一次</small>}
    {!drill?.campaign && <small>本輪 {turns % 7 || (complete ? 7 : 0)}/7 · 自由練習不影響段位{(p.records?.drill ?? 0) > 1 && ` · 最佳連對 ${p.records!.drill} 題`}</small>}
  </div>;
}
