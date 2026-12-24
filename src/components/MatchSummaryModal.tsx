import { OpponentAvatar } from "./OpponentAvatar";
import { ArrowRight, Coins, Crosshair, Flame, Shield, Swords, Trophy, X } from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useRef } from "react";
import { isMockBlueprintMatch, MODE_LABEL, mockPaceLabel } from "../engine/adaptiveEngine";
import { playSound } from "../engine/sound";
import { DIAMOND_STEP, MAX_RANK_STEP, signedLp } from "../engine/rankSystem";
import type { Counts, MatchRun, Progress, Rank } from "../types";
import { duelMockMode, duelReward, duelScores } from "../engine/duel";
import { averageResponseLabel } from "./presentation";
import { Action } from "./ui";

export function MatchSummaryModal({ match, rank, progress, duelMasked = false, onClose, onReplay, onRevenge }: {
  match: MatchRun; rank: Rank; progress: Progress;
  // App gates opening this modal until the AI's final turn is revealed;
  // the mask is defence in depth for a sync/import landing while it is
  // open, so no score, result, coin reward or victory sound can leak.
  duelMasked?: boolean;
  onClose: () => void; onReplay: () => void; onRevenge: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const duel = duelScores(progress); const victory = duel.player > duel.ai; const draw = duel.player === duel.ai;
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  const soundPlayed = useRef(false);
  useEffect(() => {
    if (duelMasked || soundPlayed.current) return;
    soundPlayed.current = true;
    if (progress.sound) void playSound(duel.player > duel.ai ? "victory" : duel.player < duel.ai ? "defeat" : "reveal");
  }, [duelMasked, progress.sound, duel.player, duel.ai]);

  const categories = new Map<string, Counts>();
  let wins = 0;
  let delta = 0;
  let responseMs = 0;
  for (const answer of match.answers) {
    wins += Number(answer.correct);
    delta += answer.delta;
    responseMs += answer.responseMs;
    const label = answer.cat ?? MODE_LABEL[answer.mode];
    const counts = categories.get(label) ?? { wins: 0, total: 0 };
    categories.set(label, { wins: counts.wins + Number(answer.correct), total: counts.total + 1 });
  }
  const byAccuracy = (a: Counts, b: Counts) => a.wins / a.total - b.wins / b.total;
  const strongest = [...categories].filter(([, counts]) => counts.wins > 0)
    .sort(([, a], [, b]) => byAccuracy(b, a) || b.total - a.total)[0]?.[0];
  const weakest = [...categories].filter(([, counts]) => counts.wins < counts.total)
    .sort(([, a], [, b]) => byAccuracy(a, b) || b.total - a.total)[0]?.[0];
  const remaining = Math.max(0, (DIAMOND_STEP - rank.step) * 100 - rank.lp);

  if (duelMasked) {
    return (
      <dialog ref={dialog} className="match-dialog" aria-labelledby="match-summary-title"
        onCancel={(event) => { event.preventDefault(); onClose(); }}>
        <motion.section className="match-summary panel framed"
          initial={{ opacity: 0, scale: .96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }}>
          <button type="button" className="icon-button match-close" aria-label="關閉結算並查看本題解析" onClick={onClose}><X size={19} /></button>
          <header className="match-header">
            <Shield size={35} />
            <h2 id="match-summary-title">賽後結算</h2>
            <strong>對手作答揭曉中…</strong>
          </header>
          <p className="match-average">1v1 比分與獎勵會在對手思考時間結束後公布。</p>
        </motion.section>
      </dialog>
    );
  }

  return (
    <dialog ref={dialog} className="match-dialog" aria-labelledby="match-summary-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <motion.section className={`match-summary panel framed ${victory ? "match-victory" : "match-defeat"} victory-${progress.equipped?.victory ?? "victory-confetti"}`}
        initial={{ opacity: 0, scale: .96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }}>
        <button type="button" className="icon-button match-close" aria-label="關閉結算並查看本題解析" onClick={onClose}><X size={19} /></button>
        <header className="match-header">{victory && <div className="victory-fx" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>}
          {victory ? <Trophy size={35} /> : <Swords size={35} />}
          <h2 id="match-summary-title">賽後結算</h2>
          <strong>{victory ? "勝利" : draw ? "平手" : "惜敗"}</strong>
        </header>
        <div className="match-stats">
          <div><span>答題正確率</span><strong>{Math.round(wins / match.answers.length * 100)}%</strong><small>{wins} / {match.answers.length} 題</small></div>
          <div><span>本場淨積分</span><strong>{signedLp(delta)}</strong></div>
          <div><span>1v1 比分</span><strong>{duel.player} : {duel.ai}</strong><small className="summary-rival"><OpponentAvatar opponent={duel.opponent} size={32} />{duel.opponent.name}</small></div>
        </div>
        <p className="match-average">{averageResponseLabel(responseMs, match.answers.length)}</p>
        {/* The mock label comes from the match snapshot (duelMockMode),
            never the live toggle: a legacy completed match with no
            snapshot must not be relabelled a 990 mock because the
            toggle happens to be on now. The answers must also actually
            be the tier-6 singleton blueprint (isMockBlueprintMatch):
            a legacy/imported snapshot on off-blueprint, below-tier or
            multi-question-set answers keeps its mock timing and duel
            scoring as played but earns no 990 label here. */}
        {duelMockMode(progress) && isMockBlueprintMatch(match.answers) &&
          <p className="match-average">{mockPaceLabel(match.answers)}</p>}
        <div className="match-rewards">
          {/* Only claim the coin reward when this match is the one that was
              actually awarded (a pre-V2 completed match never was). */}
          {progress.duelStats?.lastMatchKey === (match.nonce ?? match.answers.map((entry) => entry.id).join("|")) &&
            <span className="training-chip" data-active="true"><Coins size={15} />知識代幣 +{duelReward(duel.player, duel.ai)}</span>}
          {progress.round?.feedback?.protected && <span className="training-chip"><Shield size={15} />
            {progress.round.feedback.shieldUsed ? "已使用保級護盾" : "掉段保護已生效"}</span>}
          {match.firstWinBonus > 0 && <>
            <span className="training-chip" data-active="true"><Flame size={15} />每日首勝獎勵 {match.firstWinBonus} LP{progress.pendingDailyLp > 0 ? "（未入帳部分順延至下次勝利）" : ""}</span>
            <span className="training-chip" data-active="true"><Shield size={15} />保級護盾已啟動</span>
          </>}
        </div>
        <dl className="match-details">
          <div><dt>本場答對類別</dt><dd>{strongest ?? "本場尚未答對"}</dd></div>
          <div><dt>本場錯題類別</dt><dd>{weakest ?? "本場全答對"}</dd></div>
        </dl>
        <div className="match-progression">
          <p>{rank.step === MAX_RANK_STEP ? "已達最高段位" : rank.promo?.active
            ? `BO3 晉級賽・${rank.promo.wins} 勝 ${rank.promo.losses} 敗，再勝 ${2 - rank.promo.wins} 場晉級` : `距離下一段位還差 ${100 - rank.lp} LP`}</p>
          <p>{rank.step >= DIAMOND_STEP ? "已達鑽石（多益金色 860+）"
            : !remaining ? "通過本次晉級賽即可晉級鑽石" : `鑽石目標・尚差 ${remaining.toLocaleString("zh-TW")} LP，另需通過晉級賽`}</p>
        </div>
        <div className="match-actions">
          <Action className="action-primary" onClick={onReplay} autoFocus>再打一場<ArrowRight size={17} /></Action>
          <Action onClick={onRevenge} disabled={!weakest}><Crosshair size={17} />專攻本場錯題</Action>
        </div>
      </motion.section>
    </dialog>
  );
}
