import { RewardRoad, MatchRewards } from "../components/RewardRoad";
import { RankStage } from "./RankDisplay";
import { AvatarSkin } from "./AvatarSkin";
import { BadgeArt } from "./BadgeArt";
import { achievementProgress } from "../engine/profile";
import { campaign } from "../engine/campaign";
import { Harvest } from "./Harvest";
import { BossHit } from "./Boss";
import { rivalSays } from "../engine/rivals";
import { MatchaGain } from "./Matcha";
import { ITEM_BY_ID } from "../data/wordBank";
import { ACHIEVEMENTS, CHEST_COST, chestPool, wornBadge } from "../engine/duel";
import { OpponentAvatar } from "./OpponentAvatar";
import { BookOpen, Crosshair, Flame, Gift, House, Shield, Swords, TrendingUp, X } from "lucide-react";
import { motion } from "framer-motion";
import { useContext, useEffect, useRef, useState } from "react";
import { JourneyActions } from "./journeyActions";
import { dailyChest } from "../engine/gifts";
import { SaveExpression, Transcript } from "./StudyTools";
import { fixedQuestionChoices, questionPrompt, isMockBlueprintMatch, MODE_LABEL, mockPaceLabel } from "../engine/adaptiveEngine";
import { playSound } from "../engine/sfx";
import { GOLD_RANK, MASTER_STEP, MAX_RANK_STEP, POINTS, rankName, rankView, signedLp } from "../engine/rankSystem";
import { RouteGain } from "./Route";
import { villageLevel } from "../engine/village";
import "./beginner.css";
import type { Counts, Earnings, MatchRun, Progress, Rank } from "../types";
import { duelMockMode, duelReward, duelScores } from "../engine/duel";
import { averageResponseLabel } from "./presentation";
import { Action } from "./ui";

function LpRoll({ delta, rank, startingRank, promoted, skip }: {
  delta: number; rank: Rank; startingRank?: Rank; promoted: boolean; skip: boolean;
}) {
  const [fraction, setFraction] = useState(0);
  useEffect(() => {
    if (skip) return;
    const start = performance.now() + 520;
    let frame: number;
    function step(now: number) {
      const t = Math.min(1, Math.max(0, (now - start) / 850));
      setFraction(1 - (1 - t) ** 3);
      if (t < 1) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [skip]);
  const value = skip ? 1 : fraction;
  // A successful BO3 starts at 100 LP. Ordinary division changes wrap
  // through 100, and a demotion starts from the previous division at zero.
  const raw = rank.lp - delta;
  const failedSeries = delta === -25 && rank.lp === 75;
  const shift = promoted || raw < 0 ? 1 : raw === 100 && delta < 0 && !failedSeries ? -1 : 0;
  const previous = startingRank ?? { ...rank, step: Math.min(MAX_RANK_STEP, Math.max(0, rank.step - shift)),
    lp: Math.max(0, Math.min(100, raw + 100 * shift)) };
  const position = previous.lp + delta * value;
  const fill = value === 1 ? rank.lp : position > 100 ? position - 100 : position < 0 ? position + 100 : position;
  return <section className="lp-roll">
    <RankStage rank={rankView(rank)} />
    <div>
      <div className="result-row"><b>{rankName(rankView(rank))}</b><strong>{signedLp(Math.round(delta * value))}</strong></div>
      <progress aria-label="段位積分" value={fill} max={100} />
      <div className="result-row"><span>{previous.step !== rank.step && rankName(rankView(previous))} {previous.lp} {POINTS}</span><span>→</span><b>{rank.lp} {POINTS}</b></div>
    </div>
  </section>;
}

export function MatchSummaryModal({ match, rank, startingRank, progress, duelMasked = false, onReward, onClose, onHome, onReplay, onRevenge }: {
  match: MatchRun; rank: Rank; startingRank?: Rank; progress: Progress;
  // App gates opening this modal until the AI's final turn is revealed;
  // the mask is defence in depth for a sync/import landing while it is
  // open, so no score, result, coin reward or victory sound can leak.
  duelMasked?: boolean;
  onReward: (page: number) => void;
  onClose: () => void; onHome: () => void; onReplay: () => void; onRevenge: () => void;
}) {
  const [skip, finish] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [at] = useState(Date.now);
  const actions = useContext(JourneyActions);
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
  const remaining = Math.max(0, (MASTER_STEP - rank.step) * 100 - rank.lp);

  if (duelMasked) {
    return (
      <dialog ref={dialog} className="match-dialog" aria-labelledby="match-summary-title"
        onCancel={(event) => { event.preventDefault(); onClose(); }}>
        <motion.section className="match-summary panel framed"
          initial={skip ? false : { opacity: 0, scale: .96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }}>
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

  const pool = chestPool(progress);
  const badge = wornBadge(progress.equipped);
  const coins = progress.coins ?? 0;
  const claim = ACHIEVEMENTS.some(([id]) => !progress.claimed?.includes(id) && achievementProgress(progress, id).done);
  const openable = Math.min(pool.length, Math.floor(coins / CHEST_COST));
  const chest = openable > 0;
  const credited = progress.duelStats?.lastMatchKey === (match.nonce ?? match.answers.map(a => a.id).join("|"));
  const earned: Earnings = match.earnings ?? { coins: credited ? duelReward(duel.player, duel.ai) : 0, score:0, unlocks:[] };
  const today = campaign(progress, at);
  const says = rivalSays(progress, duel.opponent.id, victory);
  const missed = match.answers.length - wins;
  const gift = dailyChest(progress, at).ready;
  // The estimate has already moved; say which way before the next match.
  const share = wins / match.answers.length;
  const outlook = progress.queue.difficulty !== "auto" || duelMockMode(progress) ? null
    : share >= .85 ? "這場很穩，下一場會難一點點" : share <= .45 ? "這場偏難，下一場會先給你簡單一點的題目"
    : "難度剛剛好，下一場照這個節奏";
  return (
    <dialog ref={dialog} className="match-dialog" aria-labelledby="match-summary-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <section onClick={() => finish(true)} data-skip={skip} className={`match-summary ceremony panel framed ${victory ? "match-victory" : draw ? "match-draw" : "match-defeat"} victory-${progress.equipped?.victory ?? "victory-confetti"}`}>
        <button type="button" className="icon-button match-close" aria-label="關閉結算並查看本題解析" onClick={onClose}><X size={19} /></button>
        <div className="result-body">
          {victory && <div className="victory-fx" aria-hidden="true">
            {[6, 83, 28, 94, 14, 67, 41, 75, 19, 56, 89, 32].map((left, i) =>
              <i key={left} style={{ left: left + "%", animationDelay: -(i * 7 % 13) * .14 + "s",
                animationDuration: 2.1 + (i % 5) * .29 + "s" }} />)}
          </div>}
          <header className="match-header">
            <h2 id="match-summary-title">{victory ? "VICTORY" : draw ? "DRAW" : "DEFEAT"}</h2>
            <strong>{victory ? "勝 利" : draw ? "平 手" : "惜 敗"} · 賽後結算</strong>
            <div className="versus">
              <div><AvatarSkin id={progress.equipped?.avatar} frame={progress.equipped?.frame} size={60}/><span className="name-badge">{badge && <BadgeArt id={badge} size={24}/>}<span>{progress.playerName}</span></span></div>
              <b><em className="vs-seal">VS</em>{duel.player} : {duel.ai}</b>
              <div><OpponentAvatar opponent={duel.opponent} size={60}/><span>{duel.opponent.name}</span></div>
            </div>
            {says && <p className="rival-says"><q>{says.line}</q><small>第 {says.met} 次交手 · 你贏了 {says.won} 場</small></p>}
          </header>
          <div className="result-accuracy"><b>正確率 {Math.round(wins / match.answers.length * 100)}%</b>
            <span>{wins} / {match.answers.length} 題</span><span>{averageResponseLabel(responseMs, match.answers.length)}</span></div>
          <LpRoll startingRank={startingRank} delta={delta} rank={rank} promoted={!!progress.round?.feedback?.promotion} skip={skip} />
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
          {(match.firstWinBonus > 0 || !!match.catchUp || !!match.readingLp || progress.round?.feedback?.protected) && <div className="match-rewards">
            {!!match.catchUp && <span className="training-chip"><TrendingUp size={15} />實力比段位高，多加 {match.catchUp} {POINTS}</span>}
            {!!match.readingLp && <span className="training-chip" data-active="true"><BookOpen size={15} />{delta < 0 ? `讀懂文章，少扣 ${match.readingLp} ${POINTS}` : `讀懂文章，多加 ${match.readingLp} ${POINTS}`}</span>}
            {match.firstWinBonus > 0
              ? <span className="training-chip" data-active="true"><Flame size={15} />每日首勝 +{match.firstWinBonus} {POINTS}{progress.pendingDailyLp > 0 ? "（其餘下次勝利入帳）" : ""} · 保級護盾已啟動</span>
              : progress.round?.feedback?.protected && <span className="training-chip"><Shield size={15} />
                {progress.round?.feedback?.shieldUsed ? "已使用保級護盾" : "掉段保護已生效"}</span>}
          </div>}
          {match.village && (villageLevel(progress) ? !victory && <p className="village-note">{draw ? "新手村：平手不加也不扣分" : "新手村：輸了不扣分，不會的字下一場會先教"}</p>
            : <p className="village-note">🎓 新手村畢業！下一場開始會混入一般題目</p>)}
          <RouteGain progress={progress} match={match} />
          <MatchRewards p={progress} earned={earned} showDelta={!!match.earnings} skip={skip}>
            {gift && actions && <Action className="claim-glow" onClick={() => actions.openGift("daily")}><Gift size={18}/>開每日寶箱</Action>}
            {(chest || claim) && <Action className={gift ? undefined : "claim-glow"} onClick={() => onReward(chest ? 1 : 2)}><Gift size={18}/>{chest ? `開寶箱 · ${openable} 個` : "領成就獎勵"}</Action>}
          </MatchRewards>
          <BossHit p={progress} at={at} hit={earned.hit} />
          <MatchaGain p={progress} xp={earned.xp} />
          <Harvest p={progress} at={at} missed={missed} complete={today.credited} />
          <RewardRoad p={progress} compact/>
          <details className="recap"><summary>回顧本場答題與段位進度</summary>
            <dl className="match-details">
              <div><dt>本場答對類別</dt><dd>{strongest ?? "本場尚未答對"}</dd></div>
              <div><dt>本場錯題類別</dt><dd>{weakest ?? "本場全答對"}</dd></div>
            </dl>
            <div className="match-progression">
              {outlook && <p>{outlook}</p>}
              <p>{rank.step === MAX_RANK_STEP ? "已達最高段位" : rank.promo?.active
                ? `三戰兩勝晉級賽・${rank.promo.wins} 勝 ${rank.promo.losses} 敗，再勝 ${2 - rank.promo.wins} 場晉級` : `距離下一段位還差 ${100 - rank.lp} ${POINTS}`}</p>
              <p>{rank.step >= MASTER_STEP ? `已達${GOLD_RANK.zh}（多益金色證書 860 分起）`
                : !remaining ? `通過本次晉級賽即可晉級${GOLD_RANK.zh}` : `目標${GOLD_RANK.zh}（多益 860 分起）・尚差 ${remaining.toLocaleString("zh-TW")} ${POINTS}，另需通過晉級賽`}</p>
            </div>
            <div className="match-actions">
              <Action onClick={onRevenge} disabled={!weakest}><Crosshair size={17} />專攻本場錯題</Action>
            </div>
            <ol>{match.answers.map((a, i) => {
              const item = ITEM_BY_ID.get(a.id);
              const answer = item && (fixedQuestionChoices(item, a.mode)?.[0] ?? (a.mode === "enZh" ? item.zh : item.term));
              return <li key={i}>{a.correct ? "✅" : "❌"} {item ? questionPrompt(item, a.mode) : a.id}
                <div>正解 · {answer}　{(a.responseMs / 1000).toFixed(1)} 秒</div>
                {item && !duelMasked && <><Transcript item={item}/><SaveExpression item={item}/></>}</li>;
            })}</ol>
          </details>
        </div>
        <footer className="match-actions">
          <Action onClick={onHome}><House size={18}/>回大廳</Action>
          <Action className="action-primary" onClick={onReplay}><Swords size={18}/>再打一場</Action>
        </footer>
      </section>
    </dialog>
  );
}
