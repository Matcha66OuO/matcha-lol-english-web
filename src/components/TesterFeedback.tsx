import { useState } from "react";
import { Send } from "lucide-react";
import { FEEL, testerReport } from "../engine/testerReport";
import type { Progress } from "../types";
import { Sheet } from "./Sheet";
import { Action } from "./ui";

export function TesterFeedback({ p, close }: { p: Progress; close: () => void }) {
  const [feel, setFeel] = useState("");
  const [real, setReal] = useState("");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("");
  const score = Number(real);
  const invalid = real !== "" && !(Number.isInteger(score) && score >= 10 && score <= 990);
  async function send() {
    const report = testerReport(p, { feel, realScore: real ? score : null, note: note.trim() });
    const file = new File([JSON.stringify(report)], `matcha-回饋-${p.playerName}.json`, { type: "application/json" });
    // Some phones only share text attachments.
    const text = new File([file], file.name.replace(/json$/, "txt"), { type: "text/plain" });
    const shareable = [file, text].find(f => navigator.canShare?.({ files: [f] }));
    if (shareable) {
      try {
        await navigator.share({ files: [shareable], title: "Matcha 試玩回饋" });
        setStatus("謝謝你！回饋已交給分享功能。");
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url; link.download = file.name;
    document.body.append(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    setStatus("已下載回饋檔，請把它傳給邀請你試玩的人。");
  }
  return <Sheet title="試玩回饋" close={close}>
    <div className="journey-stack">
      <strong>題目難度感覺如何？</strong>
      <div className="journey-options">{FEEL.map(label =>
        <button key={label} aria-pressed={feel === label} onClick={() => setFeel(label)}>{label}</button>)}</div>
      <label className="tester-field"><span>最近一次多益成績（選填）</span>
        <input inputMode="numeric" maxLength={3} placeholder="例如 650" value={real} aria-invalid={invalid}
          onChange={e => setReal(e.target.value.replace(/\D/g, ""))} /></label>
      {invalid && <small role="alert">請輸入 10 到 990 的分數</small>}
      <textarea aria-label="哪裡卡住或不想繼續玩？（選填）" maxLength={500} placeholder="哪裡卡住、看不懂，或不想繼續玩？（選填）"
        value={note} onChange={e => setNote(e.target.value)} />
      <small>檔案包含你的暱稱、上面填的內容、每題對錯、每天作答數、每場對戰的時間和勝負，以及題目回報，只會傳給你選的人。</small>
      <Action className="action-primary" disabled={!feel || invalid} onClick={() => void send()}><Send size={17} />傳送回饋</Action>
      {status && <small role="status" className="journey-reward">{status}</small>}
    </div>
  </Sheet>;
}
