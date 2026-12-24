import { ArrowRight, Crosshair, Gauge, RotateCcw, ScanLine, Swords, Target } from "lucide-react";
import { motion } from "framer-motion";
import { QuestionCard } from "../components/QuestionCard";
import { RankShowcase } from "../components/RankDisplay";
import { HexRadar } from "../components/HexRadar";
import { Action, Meter, SectionTitle } from "../components/ui";
import { spring } from "../components/presentation";
import { PLACEMENT_LENGTH, percentage } from "../engine/adaptiveEngine";
import { rankView, TIER_LABEL, TIER_TOEIC } from "../engine/rankSystem";
import { ITEM_BY_ID } from "../data/wordBank";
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

export function PlacementView({ progress, onMute, onStart, onRanked, onPick, onNext, onAccent, onStar }: {
  progress: Progress; onMute: () => void; onStart: () => void; onRanked: () => void; onPick: (index: number) => void;
  onNext: () => void; onAccent: (value: Accent) => void; onStar: (id: string) => void;
}) {
  const { active } = progress;
  const result = progress.placements[0];
  const tier = active ? ITEM_BY_ID.get(active.question.id)?.tier : undefined;
  const step = active ? active.answers.length + Number(active.picked === null) : 0;
  return (
    <>
      <div className="view-intro">
        <p className="overline"><Crosshair size={15} /> 自適應能力檢測</p>
        <h1>定級賽</h1>
        <p>共 10 題，初始段位最高為白金 IV。金牌以上須答對至少 8 題，並通過進階題考驗。</p>
      </div>
      {active && tier ? (
        <div className="focused-layout">
          <section className="panel framed placement-progress">
            <div><span><ScanLine size={17} />探測難度 <strong>{TIER_LABEL[tier]} · {TIER_TOEIC[tier]}</strong></span><span className="mono">{step} / {PLACEMENT_LENGTH}</span></div>
            <Meter value={step / PLACEMENT_LENGTH * 100} label="定級賽進度" className="meter-cyan" />
          </section>
          <QuestionCard onMute={onMute} key={active.question.id} question={active.question} picked={active.picked} accent={progress.accent}
            marked={progress.bookmarks.includes(active.question.id)} onAccent={onAccent} onStar={() => onStar(active.question.id)}
            onPick={onPick} onNext={onNext} nextLabel={step === PLACEMENT_LENGTH ? "揭曉定級結果" : "下一題"} />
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
              <div><span>TOEIC 預估</span><strong>{rankView(result.rank).info.toeic}</strong></div>
            </div>
            <HexRadar axes={placementAxes(result.answers)} />
            <div className="results-actions">
              <Action className="action-primary" onClick={onRanked}>開始排位爬分<ArrowRight size={17} /></Action>
              <Action onClick={onStart}><RotateCcw size={16} />重新定級</Action>
            </div>
          </section>
        </motion.div>
      ) : (
        <section className="panel framed placement-welcome">
          <div className="placement-art" aria-hidden="true" />
          <div className="placement-welcome-content">
            <div className="placement-sigil" aria-hidden="true"><Target size={56} strokeWidth={.9} /><i /></div>
            <h2>找出你的英語段位</h2>
            <p>從 B1 開始，依正確率與答題速度調整難度。測驗涵蓋字彙、文法、單字技巧、同義替換、閱讀與聽力。開啟外出靜音時，聽力改為文法與同義替換。</p>
            <Action className="action-primary" onClick={onStart}><Swords size={18} />開始定級賽<ArrowRight size={18} /></Action>
          </div>
        </section>
      )}
    </>
  );
}
