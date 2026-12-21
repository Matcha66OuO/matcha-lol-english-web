import { ArrowRight, Crosshair, Flame, Shield, Swords, Trophy, X } from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useRef } from "react";
import { MATCH_WIN_THRESHOLD, MODE_LABEL } from "../engine/adaptiveEngine";
import { DIAMOND_STEP, MAX_RANK_STEP, signedLp } from "../engine/rankSystem";
import type { Counts, MatchRun, Rank } from "../types";
import { averageResponseLabel } from "./presentation";
import { Action } from "./ui";

export function MatchSummaryModal({ match, rank, onClose, onReplay, onRevenge }: {
  match: MatchRun; rank: Rank; onClose: () => void; onReplay: () => void; onRevenge: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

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
  const victory = wins >= MATCH_WIN_THRESHOLD;
  const remaining = Math.max(0, (DIAMOND_STEP - rank.step) * 100 - rank.lp);
  const estimatedMatches = Math.max(1, Math.ceil(remaining / (delta > 0 ? delta : 7 * 18 - 3 * 10)));

  return (
    <dialog ref={dialog} className="match-dialog" aria-labelledby="match-summary-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <motion.section className={`match-summary panel framed ${victory ? "match-victory" : "match-defeat"}`}
        initial={{ opacity: 0, scale: .96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }}>
        <button type="button" className="icon-button match-close" aria-label="關閉結算並查看本題解析" onClick={onClose}><X size={19} /></button>
        <header className="match-header">
          {victory ? <Trophy size={35} /> : <Swords size={35} />}
          <h2 id="match-summary-title">賽後結算</h2>
          <strong>{victory ? "勝利" : "惜敗"}</strong>
        </header>
        <div className="match-stats">
          <div><span>答題正確率</span><strong>{Math.round(wins / match.answers.length * 100)}%</strong><small>{wins} / {match.answers.length} 題</small></div>
          <div><span>本場淨積分</span><strong>{signedLp(delta)}</strong></div>
        </div>
        <p className="match-average">{averageResponseLabel(responseMs, match.answers.length)}</p>
        {match.firstWinBonus > 0 && <div className="match-rewards">
          <span className="training-chip" data-active="true"><Flame size={15} />每日首勝 +{match.firstWinBonus} LP</span>
          <span className="training-chip" data-active="true"><Shield size={15} />保級護盾已啟動</span>
        </div>}
        <dl className="match-details">
          <div><dt>本場最穩考點</dt><dd>{strongest ?? "本場尚未答對"}</dd></div>
          <div><dt>本場需補強弱點</dt><dd>{weakest ?? "本場全答對"}</dd></div>
        </dl>
        <div className="match-progression">
          <p>{rank.step === MAX_RANK_STEP ? "已達最高段位" : rank.promo?.active
            ? `距離下一段位還差 ${2 - rank.promo.wins} 場晉級賽勝利` : `距離下一段位還差 ${100 - rank.lp} LP`}</p>
          <p>{rank.step >= DIAMOND_STEP ? "已達鑽石（多益金色 860+）"
            : `距離鑽石（多益金色 860+）預估還差約 ${estimatedMatches.toLocaleString("zh-TW")} 場${delta > 0 ? "" : "（以每場答對 7 題估算）"}`}</p>
        </div>
        <div className="match-actions">
          <Action className="action-primary" onClick={onReplay} autoFocus>再打一場<ArrowRight size={17} /></Action>
          <Action onClick={onRevenge} disabled={!weakest}><Crosshair size={17} />專攻本場錯題</Action>
        </div>
      </motion.section>
    </dialog>
  );
}
