import { Flame, Shield, Target, Trophy } from "lucide-react";
import type { CSSProperties } from "react";
import { dailyCount, localDay } from "../engine/activity";
import { rankFromMmr, rankName, rankView } from "../engine/rankSystem";
import type { Progress, RankView } from "../types";
import { RankCrest } from "./RankCrest";
import { Meter, SectionTitle } from "./ui";

export function RankStage({ rank, className = "" }: { rank: RankView; className?: string }) {
  return (
    <div className={`rank-stage ${className}`} style={{ "--tier-glow": rank.info.mid } as CSSProperties}>
      <div className="crest-ornament" aria-hidden="true"><i /><i /><i /></div>
      <RankCrest tier={rank.info.id} />
    </div>
  );
}

export function RankStrip({ progress, masked = false }: { progress: Progress; masked?: boolean }) {
  const rank = rankView(progress.rank);
  const estimate = rankView(rankFromMmr(progress.mmr));
  const promo = progress.rank.promo;
  const target = progress.targetScore === 860
    ? (estimate.group >= 5 ? "達金色目標" : "金色目標 860+")
    : progress.targetScore === 990 ? "滿分目標 990" : `目標 ${progress.targetScore}+`;
  return (
    <section className={`rank-strip panel framed${masked ? " companion-masked" : ""}`} aria-label="目前排位">
      <div className="strip-crest"><RankStage rank={rank} /></div>
      <div className="strip-rank">
        <div className="strip-heading"><span>目前段位</span><span className="strip-lp"><strong>{rank.lp}</strong> / 100 LP</span></div>
        <div className="strip-rank-name">{rankName(rank)}<span>{rank.info.en}</span></div>
        <Meter value={rank.lp} label="段位積分" />
        {promo?.active && <div className="promotion-pips"
          aria-label={`BO3 晉級賽，${promo.wins} 勝 ${promo.losses} 敗`}>
          <strong>BO3 晉級賽</strong>
          {Array.from({ length: 3 }, (_, index) => {
            const mark = index >= promo.wins + promo.losses ? "○"
              : promo.lostFirst ? (index === 0 ? "✕" : "✓") : index < promo.wins ? "✓" : "✕";
            return <span key={index} aria-hidden="true" data-outcome={mark}>{mark}</span>;
          })}
        </div>}
        <div className="strip-toeic"><span>TOEIC 預估 {estimate.info.toeic}</span><span>{target}</span></div>
      </div>
      <div className={`streak-stat ${progress.streak >= 3 ? "on-fire" : ""}`}>
        <div><Flame size={18} /><strong>{progress.streak}</strong></div>
        <span>連對</span>
      </div>
    </section>
  );
}

export function TrainingBadges({ progress, at, masked = false }: { progress: Progress; at: number; masked?: boolean }) {
  const wonToday = progress.firstWinDay === localDay(at);
  const yesterday = new Date(at);
  yesterday.setDate(yesterday.getDate() - 1);
  const streak = [localDay(at), localDay(yesterday.getTime())].includes(progress.lastPlayedDay) ? progress.dailyStreak : 0;
  return <div className={`training-badges${masked ? " companion-masked" : ""}`} aria-label="每日訓練狀態">
    <span className="training-chip"><Flame size={15} />連續訓練 {streak} 天</span>
    <span className="training-chip" data-active={progress.demotionShield > 0}><Shield size={15} />
      {progress.demotionShield ? "保級護盾已啟動" : "保級護盾未啟動"}</span>
    <span className="training-chip" data-active={wonToday}><Trophy size={15} />{wonToday ? "每日首勝已達成" : "每日首勝待達成"}</span>
  </div>;
}

export function RankShowcase({ rank, title = "目前段位", detail }: { rank: RankView; title?: string; detail?: boolean }) {
  return (
    <section className={`rank-showcase panel framed ${detail ? "rank-showcase-detail" : ""}`}>
      <div className="showcase-art" aria-hidden="true" />
      <div className="showcase-inner">
        <div className="showcase-eyebrow"><i />{title}<i /></div>
        <RankStage rank={rank} />
        <div className="showcase-rank">{rankName(rank)}</div>
        <div lang="en" className="showcase-english">{rank.info.en}{rank.division && ` ${rank.division}`}</div>
        <div className="showcase-toeic">{rank.info.cefr} · TOEIC {rank.info.toeic}{rank.group >= 5 && " · 金色區間"}</div>
        <div className="showcase-meter">
          <div><span>聯盟積分</span><span><strong>{rank.lp}</strong> / 100 LP</span></div>
          <Meter value={rank.lp} label="聯盟積分" />
        </div>
      </div>
    </section>
  );
}

export function DailyRing({ count, goal }: { count: number; goal: number }) {
  const r = 27;
  const length = 2 * Math.PI * r;
  return (
    <div className="daily-ring" role="img" aria-label={`今日進度 ${count}／${goal}`}>
      <svg viewBox="0 0 66 66" aria-hidden="true">
        <circle cx="33" cy="33" r={r} className="ring-track" />
        <circle cx="33" cy="33" r={r} className="ring-active"
          strokeDasharray={length} strokeDashoffset={length * (1 - Math.min(1, count / goal))} transform="rotate(-90 33 33)" />
      </svg>
      <span>{count}<small>/{goal}</small></span>
    </div>
  );
}

export function DailyOverview({ progress, at }: { progress: Progress; at: number }) {
  const count = dailyCount(progress, at);
  return (
    <section className="panel daily-overview">
      <SectionTitle title="每日目標" icon={<Target size={17} />} />
      <div className="daily-row">
        <DailyRing count={count} goal={progress.goal} />
        <div><strong>{count >= progress.goal ? "今日目標已達成" : "今日訓練進度"}</strong>
          <p>{count >= progress.goal ? `已完成 ${count} 題／張` : `距離目標還差 ${progress.goal - count} 題`}</p></div>
      </div>
    </section>
  );
}
