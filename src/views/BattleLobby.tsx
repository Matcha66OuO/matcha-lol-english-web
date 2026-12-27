import { useContext, useState } from "react";
import { Check, ChevronRight, Crosshair, Gift, MessageCircle, Palette, Repeat2, Swords, Trophy } from "lucide-react";
import { AvatarSkin } from "../components/AvatarSkin";
import { DailyEntry } from "../components/Journey";
import { RankCrest } from "../components/RankCrest";
import { BossStrip } from "../components/Boss";
import { MatchaStrip } from "../components/Matcha";
import { ScoreEstimate } from "../components/StudyTools";
import { Showcase } from "../components/Showcase";
import { TesterFeedback } from "../components/TesterFeedback";
import { Action, Meter } from "../components/ui";
import { JourneyActions } from "../components/journeyActions";
import { dailyChest } from "../engine/gifts";
import { campaign, CAMPAIGN_GOLD, dueTomorrow } from "../engine/campaign";
import { dailyQuests } from "../engine/daily";
import { growthStatus } from "../engine/growth";
import { harvest } from "../engine/harvest";
import { COLLECTIBLES, unlockedCollectibles } from "../engine/duel";
import { rankName, rankView } from "../engine/rankSystem";
import type { Progress } from "../types";

const collectibleName = new Map(COLLECTIBLES.map(item => [item.id, item.name]));

// App keeps unrevealed settlements in the duel, including legacy saves
// without a snapshot. No credited card or export mounts until reveal.
export function BattleLobby({ progress, at, onName, onMode, onReview, onPlacement, onWardrobe }: {
  progress: Progress;
  at: number;
  onName: (name: string) => void;
  onMode: (casual: boolean) => void;
  onReview: () => void;
  onPlacement: () => void;
  onWardrobe: () => void;
}) {
  const [draft, rename] = useState<string | null>(null);
  const [feedback, setFeedback] = useState(false);
  const { equipped } = progress;
  const equippedTitle = collectibleName.get(equipped?.title ?? "") ?? "初出茅廬";
  const unlocked = unlockedCollectibles(progress);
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
  const [label, start] = fresh ? ["開始定級 · 10 題", onPlacement] as const
    : today.step === "review" ? [`開始熱身複習 · ${today.goal - today.reviews} 題`, onReview] as const
    : [today.step === "battle" ? (partial ? "繼續今天的對戰" : "開始主戰 · 1v1 對戰") : "再打一場", () => onMode(false)] as const;
  return (
    <div className="battle-lobby">
      <section className="panel framed today" aria-label="今日戰役" data-done={today.complete || undefined}>
        <div className="today-rank">
          <button type="button" className="today-avatar" onClick={onWardrobe} aria-label="更換頭像和特效框">
            <AvatarSkin id={equipped?.avatar} frame={equipped?.frame} size={84} /><Palette aria-hidden="true" />
          </button>
          <div>
            <p className="today-player">{progress.playerName}<span>{equippedTitle}</span></p>
            <strong>{fresh ? "還沒定級" : rankName(rank)}</strong>
            {fresh ? <small>先找出你的起點，題目才會剛好適合你</small>
              : <><Meter value={rank.lp} label="段位積分" /><small>{progress.rank.promo?.active ? "晉級賽進行中" : `${rank.lp} / 100 LP`}</small></>}
          </div>
          <RankCrest tier={rank.info.id} className="today-crest" />
        </div>
        {!fresh && <ScoreEstimate p={progress} brief />}
        {!fresh && <ol className="today-steps">
          <li data-done={today.reviewed || undefined} data-now={today.step === "review" || undefined}>
            {today.reviewed ? <Check /> : <Repeat2 />}<strong>熱身複習</strong>
            <small>{today.goal ? `${today.reviews} / ${today.goal} 題` : "今天沒有到期"}</small></li>
          <li data-done={today.battled || undefined} data-now={today.step === "battle" || undefined}>
            {today.battled ? <Check /> : <Swords />}<strong>主戰</strong><small>一場對戰</small></li>
          <li data-done={gift.opened || undefined} data-now={gift.ready || undefined}>
            {gift.opened ? <Check /> : <Gift />}<strong>每日寶箱</strong><small>{gift.opened ? "已開啟" : gift.ready ? "可以開了" : `＋${CAMPAIGN_GOLD} 金幣`}</small></li>
        </ol>}
        {gift.ready && !fresh && <Action className="action-primary today-chest" onClick={() => actions?.openGift("daily")}><Gift size={20} />開啟每日寶箱</Action>}
        <Action className={gift.ready && !fresh ? "today-start" : "action-primary today-start"} onClick={start}>{label}<ChevronRight size={18} /></Action>
        {note && <p className="today-note">{note}。</p>}
      </section>
      {!fresh && <BossStrip p={progress} at={at} />}
      <MatchaStrip p={progress} at={at} />
      {quests && <DailyEntry p={progress} at={at} />}
      <div className="lobby-modes">
        {!fresh && today.step === "review" && <button onClick={() => onMode(false)}><Swords /><strong>直接排位</strong><ChevronRight /></button>}
        <button onClick={() => onMode(true)}><Crosshair /><strong>自由練習</strong><ChevronRight /></button>
      </div>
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
            title={equippedTitle} badges={(equipped?.badges ?? []).map(id => collectibleName.get(id)).filter(Boolean).join("|")}
            wins={progress.duelStats?.wins ?? 0} matches={progress.duelStats?.matches ?? 0}
            average={progress.timedCount ? (progress.totalResponseMs / progress.timedCount / 1000).toFixed(1) : "—"}
            level={growthStatus(progress).level}
            completion={Math.round(100 * unlocked.length / COLLECTIBLES.length)} />
      </details>
      <button type="button" className="tester-entry" onClick={() => setFeedback(true)}><MessageCircle size={16} />試玩回饋：題目太難？哪裡卡住？</button>
      {feedback && <TesterFeedback p={progress} close={() => setFeedback(false)} />}
    </div>
  );
}
