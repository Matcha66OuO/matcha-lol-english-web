import { BookOpen, ChevronRight } from "lucide-react";
import { READING_LP } from "../engine/adaptiveEngine";
import { doubleReady } from "../engine/reading";
import { DIAMOND_STEP, MASTER_STEP } from "../engine/rankSystem";
import type { Progress } from "../types";
import "./reading.css";

/** The way into 閱讀模式, at the top of 自由練習. */
export function ReadingEntry({ p, at, onOpen }: { p: Progress; at: number; onOpen: () => void }) {
  const soon = p.rank.step >= DIAMOND_STEP && p.rank.step < MASTER_STEP;
  return <button type="button" className="reading-entry" onClick={onOpen}>
    <BookOpen aria-hidden="true"/>
    <span><strong>閱讀模式</strong><small>{soon ? "大師的對戰會出文章，先來這裡練" : "讀一篇文章，金幣比一般練習多"}</small></span>
    {doubleReady(p, at) && <em>今天第一篇 ×2</em>}
    <ChevronRight className="reading-go" aria-hidden="true"/>
  </button>;
}

/** Above a text in a master match: what reading it is worth, and the way past it. */
export function SkipArticle({ onSkip }: { onSkip: () => void }) {
  return <div className="skip-article">
    <p><b>答對一題多 {READING_LP} LP</b><small>不想讀可以換短題，不扣分</small></p>
    <button type="button" onClick={onSkip}>跳過文章</button>
  </div>;
}
