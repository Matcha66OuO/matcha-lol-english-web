import { useState } from "react";
import { ArrowRight, ChevronRight, Crosshair, Gauge, RotateCcw, ScanLine, Target } from "lucide-react";
import { motion } from "framer-motion";
import { QuestionCard } from "../components/QuestionCard";
import { ScoreEstimate } from "../components/StudyTools";
import { RankShowcase } from "../components/RankDisplay";
import { HexRadar } from "../components/HexRadar";
import { Action, Meter, SectionTitle } from "../components/ui";
import { spring } from "../components/presentation";
import { PLACEMENT_LENGTH, percentage, SELF_LEVELS } from "../engine/adaptiveEngine";
import { rankView } from "../engine/rankSystem";
import type { Accent, PlacementAnswer, Progress, QuestionMode } from "../types";

function placementAxes(answers: PlacementAnswer[]) {
  const sections: [string, QuestionMode[]][] = [
    ["字彙", ["enZh", "zhEn"]], ["文法", ["grammar", "cloze"]],
    ["聽力", ["part2", "part34"]], ["閱讀", ["reading7"]],
    ["同義替換", ["paraphrase"]], ["單字技巧", ["wordSkill"]],
  ];
  return sections.map(([label, modes], source) => {
    const section = answers.filter(a => modes.includes(a.mode));
    const counts = { total: section.length, wins: section.filter(a => a.correct).length };
    return { label, source, ...counts, score: percentage(counts) };
  });
}

// The first tap is about the player, not a question. It picks where the run
// opens and is weighed into the first estimate.
function LevelPicker({ onStart, onVillage, confirm = false }: { onStart: (prior?: number) => void; onVillage: () => void; confirm?: boolean }) {
  // Someone who already has a rank gives it up here, so ask once more.
  const [sure, setSure] = useState(!confirm);
  return <fieldset className="placement-levels">
    <legend className="sr-only">你現在的英文大概在哪裡？</legend>
    {SELF_LEVELS.map(level => <button type="button" key={level.rating} onClick={() => !level.village ? onStart(level.rating) : sure ? onVillage() : setSure(true)}>
      <span><strong>{level.label}</strong><small>{level.village && confirm && sure ? "段位會回到鐵牌 IV，再按一次確定" : level.hint}</small></span><ChevronRight size={18} /></button>)}
    <button type="button" className="placement-skip" onClick={() => onStart()}>不確定，直接開始</button>
  </fieldset>;
}

// Encouragement that never tells how hard the current question is.
function pace(answers: PlacementAnswer[]) {
  const last = answers.at(-1);
  if (!last) return "放輕鬆，答錯沒關係";
  if (answers.length >= PLACEMENT_LENGTH - 2) return "快完成了，再撐一下";
  return last.correct ? "很好，慢慢往上試" : "沒關係，下一題會簡單一點";
}

export function PlacementView({ progress, onMute, onStart, onVillage, onRanked, onPick, onNext, onAccent, onStar }: {
  progress: Progress; onMute: () => void; onStart: (prior?: number) => void; onVillage: () => void; onRanked: () => void; onPick: (index: number) => void;
  onNext: () => void; onAccent: (value: Accent) => void; onStar: (id: string) => void;
}) {
  const { active } = progress;
  const result = progress.placements[0];
  const [again, setAgain] = useState(false);
  const step = active ? active.answers.length + Number(active.picked === null) : 0;
  // Runs started before V2.15 had 15 questions and now end with this one.
  const legacy = step > PLACEMENT_LENGTH;
  return (
    <>
      <div className="view-intro">
        <p className="overline"><Crosshair size={15} /> 自適應能力檢測</p>
        <h1>定級賽</h1>
        <p>只有 {PLACEMENT_LENGTH} 題，幫你找到剛好適合的起點。</p>
      </div>
      {active ? (
        <div className="focused-layout">
          <section className="panel framed placement-progress">
            <div><span><ScanLine size={17} />{pace(active.answers)}</span>{legacy ? <span>舊版定級賽 · 最後一題</span> : <span className="mono">{step} / {PLACEMENT_LENGTH}</span>}</div>
            <Meter value={Math.min(100, step / PLACEMENT_LENGTH * 100)} label="定級賽進度" className="meter-cyan" />
          </section>
          <QuestionCard onMute={onMute} key={active.question.id} question={active.question} picked={active.picked} accent={progress.accent}
            marked={progress.bookmarks.includes(active.question.id)} onAccent={onAccent} onStar={() => onStar(active.question.id)}
            onPick={onPick} onNext={onNext} nextLabel={step >= PLACEMENT_LENGTH ? "揭曉定級結果" : "下一題"} />
        </div>
      ) : result ? (
        <motion.div className="placement-results" key={result.date} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
          <motion.div initial={{ opacity: 0, scale: .93 }} animate={{ opacity: 1, scale: 1 }} transition={spring}>
            <RankShowcase title="定級揭曉" rank={rankView(result.rank)} detail />
          </motion.div>
          <section className="panel framed results-analysis">
            <SectionTitle title="定級能力分析" icon={<Gauge size={19} />} />
            <div className="estimate-grid">
              <div><span>CEFR 練習分級</span><strong>{rankView(result.rank).info.cefr}</strong></div>
            </div>
            <ScoreEstimate p={progress} />
            {result.answers.length ? <HexRadar axes={placementAxes(result.answers)} />
              : <p>你從新手村開始，沒有做定級題。難度會照你的作答慢慢調整，想知道自己大概在哪裡，隨時可以重新定級。</p>}
            <div className="results-actions">
              <Action className="action-primary" onClick={onRanked}>開始排位爬分<ArrowRight size={17} /></Action>
              <Action aria-expanded={again} onClick={() => setAgain(!again)}><RotateCcw size={16} />重新定級</Action>
            </div>
            {again && <LevelPicker confirm={result.rank.step > 3 || progress.rank.step > 3} onVillage={onVillage} onStart={prior => { setAgain(false); onStart(prior); }} />}
            <p className="panel-note">10 題只抓大方向，前 4 場對戰會繼續微調難度和段位。</p>
          </section>
        </motion.div>
      ) : (
        <section className="panel framed placement-welcome">
          <div className="placement-art" aria-hidden="true" />
          <div className="placement-welcome-content">
            <div className="placement-sigil" aria-hidden="true"><Target size={56} strokeWidth={.9} /><i /></div>
            <h2>你現在的英文大概在哪裡？</h2>
            <p>選一個最像你的，題目會從那附近開始，也會影響第一次估計。選錯沒關係，之後會依作答持續校正。</p>
            <LevelPicker onStart={onStart} onVillage={onVillage} />
          </div>
        </section>
      )}
    </>
  );
}
