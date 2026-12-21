import { Activity, ArrowRight, BookOpen, Check, CircleHelp, CloudOff, Crosshair, Flame, History, Save, ShieldCheck, Target, TrendingUp, Trophy, X } from "lucide-react";
import { useState } from "react";
import { BackupButtons, BackupDialog } from "../components/BackupDialog";
import type { BackupMode } from "../components/BackupDialog";
import { DailyRing, RankShowcase, TrainingBadges } from "../components/RankDisplay";
import { SkillRadar } from "../components/SkillRadar";
import { Action, Meter, SectionTitle, SelectField } from "../components/ui";
import { accuracyLabel, averageResponseLabel, dateLabel } from "../components/presentation";
import { BANK_LABEL, ITEM_BY_ID, TIERS, TOPICS, matchesTopic } from "../data/wordBank";
import { dailyCount } from "../engine/activity";
import { aggregate, grammarDiagnosis, MODE_LABEL, percentage } from "../engine/adaptiveEngine";
import { GOLD_MMR, rankFromMmr, rankView, signedLp, TIER_LABEL } from "../engine/rankSystem";
import { masteryOf } from "../engine/srsEngine";
import type { Counts, DailyGoal, Progress } from "../types";

function AccuracyRow({ label, counts }: { label: string; counts: Counts }) {
  return <div className={`accuracy-row ${counts.total ? "" : "unattempted"}`}>
    <div><span>{label}</span><span><small>{counts.total ? `${counts.wins} / ${counts.total}` : "尚未作答"}</small>{accuracyLabel(counts)}</span></div>
    <Meter value={percentage(counts)} label={`${label} 正確率`} className="meter-cyan" />
  </div>;
}

export function ProfileView({ progress, at, saved, onGoal, onRevenge, onGrammar, onImport, onReset }: {
  progress: Progress; at: number; saved: boolean; onGoal: (goal: DailyGoal) => void; onRevenge: () => void;
  onGrammar: (cat: string) => void;
  onImport: (progress: Progress) => void; onReset: () => void;
}) {
  const [backup, setBackup] = useState<BackupMode | null>(null);
  const [notice, setNotice] = useState("");
  const rank = rankView(progress.rank);
  const mmrRank = rankView(rankFromMmr(progress.mmr));
  const count = dailyCount(progress, at);
  const mastered = Object.keys(progress.items).filter((id) => masteryOf(progress, id) === "已精通").length;
  const mistakes = Object.keys(progress.mistakes);
  const diagnosis = grammarDiagnosis(progress);
  return (
    <>
      <div className="view-intro">
        <p className="overline"><TrendingUp size={15} /> 召喚師資料</p>
        <h1>排位戰績</h1>
        <p>追蹤你的段位、英語能力與每一場訓練。</p>
      </div>
      <div className="profile-layout">
        <div className="profile-top">
          <RankShowcase rank={rank} detail />
          <section className="panel framed profile-estimates">
            <SectionTitle title="實力評估" icon={<Trophy size={19} />} />
            <div className="estimate-grid">
              <div><span>隱藏積分 MMR</span><strong>{progress.mmr}</strong><small>400–2800</small></div>
              <div><span>CEFR 練習分級</span><strong>{mmrRank.info.cefr}</strong></div>
              <div><span>TOEIC 預估</span><strong>{mmrRank.info.toeic}</strong><small>{progress.mmr >= GOLD_MMR ? "已達金色目標 860+" : `距金色 860+ 差 ${GOLD_MMR - progress.mmr} MMR`}</small></div>
            </div>
          </section>
        </div>

        <section className="panel profile-section profile-training">
          <SectionTitle title="作答速度" icon={<Activity size={18} />} />
          <p>{averageResponseLabel(progress.totalResponseMs, progress.timedCount)}</p>
          <TrainingBadges progress={progress} at={at} />
        </section>

        <div className="profile-stats">
          <article className="panel stat-card"><Target size={18} /><span>排位正確率</span><strong>{accuracyLabel({ wins: progress.wins, total: progress.played })}</strong><small>答對 {progress.wins} / {progress.played} 題</small></article>
          <article className="panel stat-card"><Flame size={18} /><span>目前連勝</span><strong>{progress.streak}</strong><small>最高 {progress.best} 連勝</small></article>
          <article className="panel stat-card"><BookOpen size={18} /><span>已精通</span><strong>{mastered}</strong><small>{BANK_LABEL}</small></article>
          <article className="panel stat-card daily-stat"><div><Target size={18} /><span>每日目標</span></div><DailyRing count={count} goal={progress.goal} />
            <SelectField label="每日目標題數" value={progress.goal} onChange={(event) => onGoal(Number(event.target.value) as DailyGoal)}>
              {[10, 15, 20, 30].map((value) => <option key={value} value={value}>{value} 題／張</option>)}
            </SelectField>
          </article>
        </div>

        <div className="profile-columns">
          <section className="panel profile-section grammar-diagnosis">
            <SectionTitle title="10 大文法考點診斷" icon={<Crosshair size={18} />} />
            {diagnosis.map(({ cat, counts }) => <AccuracyRow key={cat} label={cat} counts={counts} />)}
            <Action className="action-primary" onClick={() => onGrammar(diagnosis[0].cat)}>
              <Target size={17} />一鍵專攻最弱考點<ArrowRight size={16} />
            </Action>
          </section>
          <section className="panel profile-section">
            <SectionTitle title="能力雷達" icon={<Activity size={18} />} />
            <SkillRadar skills={progress.skills} />
            {Object.values(progress.skills).every((axis) => !axis.total) && <p className="panel-note">完成排位或定級題目後，即可查看各項能力。</p>}
          </section>
          <section className="panel profile-section">
            <SectionTitle title="分級正確率" icon={<Trophy size={17} />} />
            {TIERS.map((tier) => <AccuracyRow key={tier} label={TIER_LABEL[tier]} counts={aggregate(progress, (item) => item.tier === tier)} />)}
          </section>
          <section className="panel profile-section">
            <SectionTitle title="主題正確率" icon={<Crosshair size={18} />} />
            {TOPICS.map((topic) => <AccuracyRow key={topic} label={topic} counts={aggregate(progress, (item) => matchesTopic(item, topic))} />)}
          </section>
          <section className="panel profile-section">
            <SectionTitle title="錯題筆記" icon={<CircleHelp size={18} />}><span className="small-count">{mistakes.length} 題</span></SectionTitle>
            {mistakes.length ? <>
              <p className="panel-note">連續答對同一題兩次，即可移出筆記。</p>
              <ul className="mistake-list">
                {mistakes.slice(0, 6).map((id) => {
                  const item = ITEM_BY_ID.get(id)!;
                  return <li key={id}><strong lang="en">{item.term}</strong><span>{item.zh}</span></li>;
                })}
              </ul>
              <Action className="action-primary" onClick={onRevenge}><Flame size={17} />錯題復仇<ArrowRight size={16} /></Action>
            </> : <p className="panel-note">目前沒有錯題。答錯的題目會自動收錄在這裡。</p>}
          </section>
        </div>

        <section className="panel profile-section">
          <SectionTitle title="近期答題紀錄" icon={<History size={18} />} />
          {progress.history.length ? <ul className="history-list">{progress.history.map((match, index) => {
            const item = ITEM_BY_ID.get(match.id)!;
            return <li key={`${match.at}-${index}`} className={match.correct ? "win" : "loss"}>
              <span className="history-mark">{match.correct ? <Check size={17} /> : <X size={17} />}</span>
              <span className="history-word"><strong lang="en">{item.term}</strong><small>{MODE_LABEL[match.mode]}{match.revenge ? " · 復仇" : ""}</small></span>
              <time dateTime={new Date(match.at).toISOString()}>{dateLabel(match.at)}</time>
              <strong className="mono">{signedLp(match.delta)}</strong>
            </li>;
          })}</ul> : <p className="panel-note">完成第一題排位練習後，對局紀錄會顯示在這裡。</p>}
        </section>

        <section className="panel profile-section backup-panel">
          <SectionTitle title="進度與備份" icon={<Save size={18} />} />
          <p className={`save-state ${saved ? "" : "save-failed"}`}>{saved ? <ShieldCheck size={17} /> : <CloudOff size={17} />}{saved ? "已自動儲存至此裝置" : "無法寫入本機儲存，請匯出存檔碼"}</p>
          {notice && <p className="panel-note" role="status">{notice}</p>}
          <BackupButtons onChoose={(mode) => { setNotice(""); setBackup(mode); }} />
        </section>
      </div>

      {backup && <BackupDialog key={backup} mode={backup} progress={progress} onClose={() => setBackup(null)} onImport={(value) => {
        onImport(value);
        setBackup(null);
        setNotice("已匯入訓練進度。");
      }} onReset={() => {
        onReset();
        setBackup(null);
        setNotice("訓練進度已重置。");
      }} />}
    </>
  );
}
