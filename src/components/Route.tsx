import { useState } from "react";
import { Check, ChevronRight, Star } from "lucide-react";
import { ITEM_BY_ID } from "../data/wordBank";
import { currentTheme, pictureOf, STAR_GOLD, STAR_WORDS, starsOf, THEMES, themeOf, wordsLearned, type Theme } from "../engine/route";
import type { MatchRun, Progress } from "../types";
import { Sheet } from "./Sheet";
import "./route.css";

function Stars({ count }: { count: number }) {
  return <span className="route-stars" role="img" aria-label={`${count} 顆星，共 ${STAR_WORDS.length} 顆`}>
    {STAR_WORDS.map((goal, index) => <Star key={goal} size={15} data-on={index < count || undefined} />)}</span>;
}

// How far the next star is, in words.
function nextGoal(p: Progress, theme: Theme) {
  const learned = wordsLearned(p, theme), stars = starsOf(p, theme);
  const goal = STAR_WORDS[Math.min(stars, STAR_WORDS.length - 1)];
  return { learned: Math.min(learned, goal), goal, stars, gold: STAR_GOLD[stars] };
}

/** The lobby line for a beginner: what today's words are about and how close the next star is. */
export function RouteStrip({ progress }: { progress: Progress }) {
  const [open, setOpen] = useState(false);
  const theme = currentTheme(progress);
  if (!theme) return null;
  const next = nextGoal(progress, theme);
  return <>
    <button type="button" className="route-strip" onClick={() => setOpen(true)} aria-haspopup="dialog">
      <span className="route-emoji" aria-hidden="true">{theme.emoji}</span>
      <span><small>生活關卡 {THEMES.indexOf(theme) + 1} / {THEMES.length}</small><strong>{theme.name}</strong>
        <progress aria-label="離下一顆星" value={next.learned} max={next.goal} />
        <small>學會 {next.learned} / {next.goal} 個字，拿 1 顆星和 {next.gold} 金幣</small></span>
      <ChevronRight size={18} aria-hidden="true" />
    </button>
    {open && <RouteSheet progress={progress} here={theme} close={() => setOpen(false)} />}
  </>;
}

function RouteSheet({ progress, here, close }: { progress: Progress; here: Theme; close: () => void }) {
  const [shown, show] = useState<Theme | null>(null);
  if (shown) return <Sheet title={`${shown.emoji} ${shown.name}`} close={() => show(null)}>
    <p className="route-lead">答對過的字會打勾。學會 {STAR_WORDS.join("、")} 個字各得 1 顆星。</p>
    <ul className="route-words">{shown.words.flatMap(id => ITEM_BY_ID.get(id) ?? []).map(item => {
      const learned = (progress.items[item.id]?.wins ?? 0) > 0;
      return <li key={item.id} data-done={learned || undefined}><span aria-hidden="true">{pictureOf(item.id) ?? "・"}</span>
        <strong lang="en">{item.term}</strong><small>{item.zh}</small>{learned && <Check size={15} aria-label="答對過" />}</li>;
    })}</ul>
  </Sheet>;
  return <Sheet title="生活關卡" close={close}>
    <p className="route-lead">每場對戰先教 3 個字，馬上就考。12 個主題各拿 1 顆星，就能得到稱號「生活英文通」。</p>
    <ul className="route-grid">{THEMES.map(theme => <li key={theme.id}>
      <button type="button" data-here={theme === here || undefined} onClick={() => show(theme)}>
        <span className="route-emoji" aria-hidden="true">{theme.emoji}</span><strong>{theme.name}</strong>
        <Stars count={starsOf(progress, theme)} />
        <small>{theme === here ? "現在學這個" : `${wordsLearned(progress, theme)} / ${theme.words.length} 個字`}</small>
      </button></li>)}</ul>
  </Sheet>;
}

/** On the result page: the star just earned, or how many words are left. */
export function RouteGain({ progress, match }: { progress: Progress; match: MatchRun }) {
  const theme = themeOf(match.theme);
  if (!theme) return null;
  const next = nextGoal(progress, theme);
  return <div className="route-gain" data-star={match.stars ? true : undefined}>
    <span className="route-emoji" aria-hidden="true">{theme.emoji}</span>
    <span><strong>{match.stars ? `「${theme.name}」拿到 ${match.stars} 顆星！` : theme.name}</strong>
      <small>{next.stars >= STAR_WORDS.length ? "三顆星都拿到了" : `再學會 ${next.goal - next.learned} 個字，得到下一顆星`}</small></span>
    <Stars count={next.stars} />
  </div>;
}
