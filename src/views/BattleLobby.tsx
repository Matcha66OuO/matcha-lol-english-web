import { useContext, useState } from "react";
import { BookOpen, Check, ClipboardCheck, Crosshair, Gift, MessageCircle, Palette, Repeat2, ShieldCheck, Swords, Trophy, Zap } from "lucide-react";
import { AvatarSkin } from "../components/AvatarSkin";
import { BadgeArt } from "../components/BadgeArt";
import { DailyEntry } from "../components/Journey";
import { RankCrest } from "../components/RankCrest";
import { BackupReminder, InAppNotice } from "../components/BackupReminder";
import { backupDay, useBackup } from "../components/useBackup";
import { BossStrip } from "../components/Boss";
import { KingButton } from "../components/Kings";
import { RouteStrip } from "../components/Route";
import { ScoreEstimate } from "../components/StudyTools";
import { Showcase } from "../components/Showcase";
import { TesterFeedback } from "../components/TesterFeedback";
import { Meter } from "../components/ui";
import { JourneyActions } from "../components/journeyActions";
import { dailyChest } from "../engine/gifts";
import { campaign, CAMPAIGN_GOLD, dueTomorrow } from "../engine/campaign";
import { dailyQuests } from "../engine/daily";
import { growthStatus } from "../engine/growth";
import { harvest } from "../engine/harvest";
import { nextModeReward } from "../engine/profile";
import { COLLECTIBLES, COLLECTION, isRankBadge, unlockedCollectibles, wornBadge, type GameMode } from "../engine/duel";
import { rankName, rankView } from "../engine/rankSystem";
import { currentTheme } from "../engine/route";
import { villageLevel } from "../engine/village";
import type { Progress } from "../types";

const collectibleName = new Map(COLLECTIBLES.map(item => [item.id, item.name]));

// App keeps unrevealed settlements in the duel, including legacy saves
// without a snapshot. No credited card or export mounts until reveal.
export function BattleLobby({ progress, at, owed = false, onName, onMode, onReview, onPlacement, onWardrobe, onBrawl, onKings, onReading, onExam, onBackup }: {
  progress: Progress;
  at: number;
  // The last match is over but its results have not been shown yet.
  owed?: boolean;
  onName: (name: string) => void;
  onMode: (casual: boolean) => void;
  onReview: () => void;
  onPlacement: () => void;
  onWardrobe: (kind: "avatar" | "badge") => void;
  // The word brawl shows its button only once there is a brawl to open.
  onBrawl?: () => void;
  onKings?: () => void;
  onReading?: () => void;
  onExam?: () => void;
  onBackup?: (mode: "export" | "import") => void;
}) {
  const [draft, rename] = useState<string | null>(null);
  const [feedback, setFeedback] = useState(false);
  const { last } = useBackup(progress, at);
  const played = progress.played + progress.casualPlayed > 0;
  const { equipped } = progress;
  const equippedTitle = collectibleName.get(equipped?.title ?? "") ?? "初出茅廬";
  const unlocked = unlockedCollectibles(progress).filter(item => !isRankBadge(item.id));
  const badge = wornBadge(equipped);
  const rank = rankView(progress.rank);
  const today = campaign(progress, at);
  const gift = dailyChest(progress, at);
  const actions = useContext(JourneyActions);
  // Placement comes first, but a returning player with a record is never sent back to it.
  const fresh = !progress.placements.length && progress.played < 15;
  const partial = progress.matchRun.answers.length > 0 && progress.matchRun.answers.length < (progress.matchRun.length ?? 7);
  const tomorrow = today.step === "done" ? dueTomorrow(progress, at) : 0;
  const gains = fresh ? 0 : harvest(progress, at).length;
  const note = [gains ? `今天有 ${gains} 個弱點前進一步` : today.step === "done" && !fresh ? "今日戰役完成" : "",
    tomorrow ? `明天有 ${Math.min(tomorrow, 5)} 題等你複習` : ""].filter(Boolean).join("，");
  // Someone who has not been placed yet cannot read these numbers. A reward
  // that is already waiting still shows, because it expires at midnight.
  const quests = !fresh || dailyQuests(progress, at).some(task => task.ready);
  // The three ways in keep their names all day. Only the small line under the
  // big one says what is waiting behind it.
  const battle = fresh ? onPlacement : () => onMode(false);
  const hint = fresh ? "先用 10 題找出你的起點" : partial ? "上一場還沒打完，接著打" : owed ? "上一場打完了，先看結算"
    : progress.rank.promo?.active ? "晉級賽 · 三戰兩勝" : "1v1 對戰，贏了加喵力";
  // Each mode says how far its next reward is.
  const prize = (mode: GameMode) => {
    const next = nextModeReward(progress, mode);
    return next ? `${next.kind} ${next.value.toLocaleString("en-US")}/${next.goal.toLocaleString("en-US")} ${next.unit}` : "獎勵全拿到了";
  };
  return (
    <div className="battle-lobby">
      <InAppNotice started={played} />
      {onBackup && <BackupReminder p={progress} at={at} onBackup={() => onBackup("export")} />}
      <section className="panel framed today" aria-label="我的狀態與開始遊戲" data-done={today.complete || undefined}>
        <div className="today-rank">
          <button type="button" className="today-avatar" onClick={() => onWardrobe("avatar")} aria-label="更換頭像和特效框">
            <AvatarSkin id={equipped?.avatar} frame={equipped?.frame} size={84} /><Palette aria-hidden="true" />
          </button>
          <div>
            <div className="today-name"><span>{progress.playerName}</span>
              {badge ? <button type="button" className="today-badge" onClick={() => onWardrobe("badge")} aria-label="更換徽章"><BadgeArt id={badge} size={30} /></button>
                : unlocked.some(item => item.kind === "badge") && <button type="button" className="today-badge" data-empty onClick={() => onWardrobe("badge")}>＋ 戴徽章</button>}</div>
            <p className="today-title">{equippedTitle}</p>
            <strong>{fresh ? "還沒定級" : rankName(rank)}</strong>
            {fresh ? <small>先找出你的起點，題目才會剛好適合你</small>
              : <><Meter value={rank.lp} label="段位積分" /><small>{progress.rank.promo?.active ? "晉級賽進行中" : `${rank.lp} / 100 喵力`}</small></>}
          </div>
          <RankCrest tier={rank.info.id} className="today-crest" />
        </div>
        {!fresh && (villageLevel(progress) && currentTheme(progress) ? <RouteStrip progress={progress} /> : <ScoreEstimate p={progress} brief />)}
        <div className="lobby-modes" data-solo={!onBrawl || undefined}>
          <button type="button" className="mode-ranked" onClick={battle}><Swords /><span><strong>積分對戰</strong><small>{hint}</small></span></button>
          {onKings && !fresh && <KingButton p={progress} at={at} onClick={onKings}/>}
          <button type="button" onClick={() => onMode(true)}><Crosshair /><span><strong>自由練習</strong><small>{prize("drill")}</small></span></button>
          {onBrawl && <button type="button" onClick={onBrawl}><Zap /><span><strong>單字亂鬥</strong><small>{prize("brawl")}</small></span></button>}
          {onReading && <button type="button" onClick={onReading}><BookOpen /><span><strong>閱讀模式</strong><small>{prize("read")}</small></span></button>}
          {onExam && <button type="button" onClick={onExam}><ClipboardCheck /><span><strong>模擬考</strong><small>{prize("exam")}</small></span></button>}
        </div>
        {!fresh && <section className="today-quest" aria-label="今日戰役">
          <h2>今日戰役<small>{today.complete ? "完成了" : "打完三格，今天就夠了"}</small></h2>
          <ol className="today-steps">
            <li data-done={today.reviewed || undefined}><button type="button" disabled={today.reviewed} data-now={today.step === "review" || undefined} onClick={onReview}>
              {today.reviewed ? <Check /> : <Repeat2 />}<strong>熱身複習</strong>
              <small>{today.goal ? `${today.reviews} / ${today.goal} 題` : "今天沒有到期"}</small></button></li>
            <li data-done={today.battled || undefined}><button type="button" disabled={today.battled} data-now={today.step === "battle" || undefined} onClick={battle}>
              {today.battled ? <Check /> : <Swords />}<strong>主戰</strong><small>一場對戰</small></button></li>
            <li data-done={gift.opened || undefined}><button type="button" disabled={!gift.ready} data-now={gift.ready || undefined} data-gift={gift.ready || undefined} onClick={() => actions?.openGift("daily")}>
              {gift.opened ? <Check /> : <Gift />}<strong>每日寶箱</strong><small>{gift.opened ? "已開啟" : gift.ready ? "點我打開" : `＋${CAMPAIGN_GOLD} 金幣`}</small></button></li>
          </ol>
        </section>}
        {note && <p className="today-note">{note}。</p>}
      </section>
      {!fresh && <BossStrip p={progress} at={at} />}
      {quests && <DailyEntry p={progress} at={at} />}
      <details className="panel lobby-card">
        <summary><Trophy size={17} />我的名片與分享</summary>
        {draft === null ? <button className="quiet-pill" onClick={() => rename(progress.playerName)}>改名</button>
          : <form className="deck-actions" onSubmit={e => {
            e.preventDefault();
            if (!draft.trim() || [...draft.trim()].length > 16) return;
            onName(draft.trim()); rename(null);
          }}>
            <input autoFocus aria-label="玩家名稱" value={draft} onChange={e => rename(e.target.value)}/>
            <button disabled={!draft.trim() || [...draft.trim()].length > 16}>儲存</button>
            <button type="button" onClick={() => rename(null)}>取消</button>
            <small>{[...draft.trim()].length}/16</small>
          </form>}
        <Showcase playerName={progress.playerName} rank={rank} avatar={equipped?.avatar} frame={equipped?.frame}
            title={equippedTitle} badge={badge}
            wins={progress.duelStats?.wins ?? 0} matches={progress.duelStats?.matches ?? 0}
            average={progress.timedCount ? (progress.totalResponseMs / progress.timedCount / 1000).toFixed(1) : "—"}
            level={growthStatus(progress).level}
            completion={Math.round(100 * unlocked.length / COLLECTION.length)} />
      </details>
      {onBackup && <button type="button" className="tester-entry" onClick={() => onBackup(played ? "export" : "import")}><ShieldCheck size={16} />
        {!played ? "在別的地方玩過？還原進度" : last ? `備份進度（上次 ${backupDay(last)}）` : "備份進度，換手機也能接著玩"}</button>}
      <button type="button" className="tester-entry" onClick={() => setFeedback(true)}><MessageCircle size={16} />試玩回饋：題目太難？哪裡卡住？</button>
      {feedback && <TesterFeedback p={progress} close={() => setFeedback(false)} />}
    </div>
  );
}
