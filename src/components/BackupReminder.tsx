import { ExternalLink, ShieldAlert } from "lucide-react";
import { inAppBrowser, isApple, isInstalled, remindLater } from "../services/backup";
import type { Progress } from "../types";
import { backupDay, useBackup } from "./useBackup";
import "./backup.css";

export function BackupReminder({ p, at, onBackup }: { p: Progress; at: number; onBackup: () => void }) {
  const { due, last } = useBackup(p, at);
  if (!due) return null;
  return <section className="panel backup-reminder" aria-label="備份提醒">
    <ShieldAlert aria-hidden="true" />
    <div><strong>{due === "first" ? "幫你的進度存一份備份" : `上次備份是 ${backupDay(last)}，該更新了`}</strong>
      <p>{due === "first" && isApple() && !isInstalled() ? "進度只在這個瀏覽器裡，太久沒開，iPhone 可能會自動清掉。"
        : "進度只在這支手機裡，換手機或清除瀏覽資料就會不見。"}</p></div>
    <div className="backup-reminder-actions">
      <button type="button" onClick={() => remindLater()}>晚點再說</button>
      <button type="button" className="go" onClick={onBackup}>備份進度</button>
    </div>
  </section>;
}

// Shown before anything is played, while moving to the real browser costs nothing.
export function InAppNotice({ started = false }: { started?: boolean }) {
  const app = inAppBrowser();
  if (!app) return null;
  const outside = typeof location === "undefined" ? "" : `${location.origin}${location.pathname}?openExternalBrowser=1`;
  return <aside className="in-app-notice">
    <strong>{app === "line" ? "你正在 LINE 裡面玩" : "你正在聊天 App 裡面玩"}</strong>
    <p>這裡的進度和 {isApple() ? "Safari" : "Chrome"} 是分開的，下次從別的地方打開會找不到。{started ? "想換過去，先備份，再到那邊還原進度。" : "建議現在就換到瀏覽器再開始。"}</p>
    {app === "line" ? <a href={outside}><ExternalLink size={16} />用瀏覽器打開</a> : <p>點畫面角落的「⋯」，選「在瀏覽器中開啟」。</p>}
  </aside>;
}

export function BackupStatus({ p, at }: { p: Progress; at: number }) {
  const { last } = useBackup(p, at);
  return <p className="panel-note">{last ? `上次備份：${backupDay(last)}。換手機時用「還原進度」接著玩。` : "還沒有備份。換手機或清除瀏覽資料，進度就會不見。"}</p>;
}
