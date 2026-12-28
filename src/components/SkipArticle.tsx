import { READING_LP } from "../engine/adaptiveEngine";
import "./reading.css";

/** Above a text in a master match: what reading it is worth, and the way past it. */
export function SkipArticle({ onSkip }: { onSkip: () => void }) {
  return <div className="skip-article">
    <p><b>答對一題多 {READING_LP} 喵力</b><small>不想讀可以換短題，不扣分</small></p>
    <button type="button" onClick={onSkip}>跳過文章</button>
  </div>;
}
