import { useContext, useState } from "react";
import { ChartNoAxesColumnIncreasing, CircleHelp, Trophy } from "lucide-react";
import { Sheet } from "./Sheet";
import { expressionCard, scoreGoal, scoreRange } from "../engine/study";
import { MASTERY_STEPS } from "../engine/srsEngine";
import { dayNumber, localDay } from "../engine/activity";
import type { StudyItem, Progress } from "../types";
import { JourneyActions } from "./journeyActions";

export function SaveExpression({ item }: { item: StudyItem }) {
  const actions = useContext(JourneyActions);
  const card = expressionCard(item);
  if (!actions || !card) return null;
  const added = actions.cards.some(c => c.word.trim().toLowerCase() === card.word.toLowerCase());
  return <button type="button" className="training-chip save-expression" disabled={added}
    onClick={() => actions.addCard(card)}>{added ? "✓ 已加入單字卡" : "＋ 加入單字卡"}</button>;
}

export function Transcript({item}: {item: StudyItem}) {
  const text = item.part2?.question ?? (item.passage?.kind === "listening"
    ? [item.passage.passage, item.passage.question].join(" ") : "");
  if (!text) return null;
  const sentences = typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter("en", {granularity:"sentence"}).segment(text), s => s.segment)
    : text.split(/(?<=[.!?])\s+/);
  return <details className="listening-reveal"><summary>答後逐句逐字稿</summary>
    {sentences.map((segment,index) => <p key={index} lang="en">{segment}</p>)}
    <p>{item.part2?.questionZh ?? item.passage?.passageZh}</p>
  </details>;
}

function RankVersusScore({ close }: { close: () => void }) {
  return <Sheet title="段位和預測分" close={close}>
    <div className="journey-stack">
      <article className="journey-tile"><Trophy/><div><strong>段位是競技成就</strong>
        <small>只看積分對戰的輸贏。贏了加 LP，輸了可能扣 LP。自由練習不影響段位。</small></div></article>
      <article className="journey-tile"><ChartNoAxesColumnIncreasing/><div><strong>預測多益是英文能力</strong>
        <small>看你答對了多難的題目，和輸贏無關。積分對戰、熱身和自由練習都算。</small></div></article>
      <p className="score-why">所以輸了幾場、掉了段位，<b>不代表英文變差</b>。實力比段位高的時候，贏一場會加比較多 LP，段位會慢慢追上來。</p>
      <small>預測分是練習用的估計，沒有和真實多益成績對照過。範圍的低標過了某個分數，就叫「站穩」。</small>
    </div>
  </Sheet>;
}

// `brief` is the lobby's version: the range and one next step. The
// listening/reading split lives on the stats page.
export function ScoreEstimate({p, brief=false}:{p:Progress; brief?:boolean}) {
  const score = scoreRange(p);
  const [explain, setExplain] = useState(false);
  return <div className="score-estimate" data-brief={brief || undefined}>
    <span>預測多益　<b>{score.label}</b>{!score.needed && score.preliminary && <small className="score-early">初步估計</small>}</span>
    {brief && <button type="button" className="score-help" onClick={() => setExplain(true)}><CircleHelp size={15} aria-hidden="true"/>和段位差在哪</button>}
    {!brief && !score.needed && <span>聽力 {score.listening}　閱讀 {score.reading}</span>}
    <small>{scoreGoal(p)}{!brief && score.preliminary && " · 答越多題，範圍越準"}</small>
    {explain && <RankVersusScore close={() => setExplain(false)}/>}
  </div>;
}

// Where the answered item now stands in its spaced review.
export function ReviewStep({ id, correct }: { id: string; correct: boolean }) {
  const [today] = useState(() => dayNumber(localDay(Date.now())));
  const point = useContext(JourneyActions)?.weakPoints?.[id];
  if (!point) return null;
  const days = dayNumber(localDay(point.due)) - today;
  const next = !point.box ? "稍後會再出現" : days <= 0 ? "今天再複習" : days === 1 ? "明天再複習" : `${days} 天後再複習`;
  return <p className="review-step" data-mastered={point.box === MASTERY_STEPS || undefined}>
    <span aria-hidden="true">{Array.from({ length: MASTERY_STEPS }, (_, i) => <i key={i} data-on={i < point.box || undefined}/>)}</span>
    {!correct ? `已排入弱點複習，${next}` : point.box === MASTERY_STEPS ? `已牢記，${next}` : `弱點複習 ${point.box}/${MASTERY_STEPS}，${next}`}
  </p>;
}
