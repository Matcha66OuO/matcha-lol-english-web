import { useState } from "react";
import { ChevronRight, Crosshair, Swords, Trophy } from "lucide-react";
import { DailyEntry } from "../components/Journey";
import { RewardRoad } from "../components/RewardRoad";
import { ScoreEstimate } from "../components/StudyTools";
import { Showcase } from "../components/Showcase";
import { SectionTitle } from "../components/ui";
import { COLLECTIBLES, unlockedCollectibles } from "../engine/duel";
import { rankView } from "../engine/rankSystem";
import type { Progress } from "../types";

const collectibleName = new Map(COLLECTIBLES.map(item => [item.id, item.name]));

// App keeps unrevealed settlements in the duel, including legacy saves
// without a snapshot. No credited card or export mounts until reveal.
export function BattleLobby({ progress, at, onName, onMode }: {
  progress: Progress;
  at: number;
  onName: (name: string) => void;
  onMode: (casual: boolean) => void;
}) {
  const [draft, rename] = useState<string | null>(null);
  const { equipped } = progress;
  const equippedTitle = collectibleName.get(equipped?.title ?? "") ?? "初出茅廬";
  const unlocked = unlockedCollectibles(progress);
  const rank = rankView(progress.rank);
  return (
    <div className="battle-lobby">
      <section className="panel framed showcase-card" aria-label="玩家戰績名片">
        <SectionTitle title="玩家戰績名片" icon={<Trophy size={19} />}>
          <button className="quiet-pill" onClick={() => rename(progress.playerName)}>改名</button>
        </SectionTitle>
        {draft !== null && <form className="deck-actions" onSubmit={e => {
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
            completion={Math.round(100 * unlocked.length / COLLECTIBLES.length)} />
      </section>
      <RewardRoad p={progress} />
      <div className="lobby-modes">
        <button onClick={() => onMode(false)}>
          <Swords /><strong>排位模式</strong><ChevronRight />
          <small>1v1 爬分 · {rank.lp} LP</small>
        </button>
        <button onClick={() => onMode(true)}>
          <Crosshair /><strong>一般對戰</strong><ChevronRight />
          <small>自由專練 · 不扣分</small>
        </button>
      </div>
      <ScoreEstimate p={progress} />
      <DailyEntry p={progress} at={at} />
    </div>
  );
}
