import { openModal } from "./modal";
import { Clipboard, Download, FolderOpen, RotateCcw, Share2, Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { growthStatus } from "../engine/growth";
import { rankName, rankView } from "../engine/rankSystem";
import { backupFile, codeIn, inAppBrowser, markBackup } from "../services/backup";
import { backupProgressBeforeImport, decodeSaveCode, encodeSaveCode, sameProgressCore, saveSlotInfo } from "../engine/storage";
import type { Progress } from "../types";
import { Action } from "./ui";
import "./backup.css";

// Rank, cat level and answers say "this is mine" better than any rating number.
function facts(p: Progress) {
  const [, month, day] = (p.lastActiveDate || p.day).split("-").map(Number);
  return { 牌位: p.placements.length || p.played ? rankName(rankView(p.rank)) : "還沒定級", 貓咪: `Lv.${growthStatus(p).level}`,
    答過: `${(p.played + p.casualPlayed).toLocaleString("en-US")} 題`, 金幣: (p.coins ?? 0).toLocaleString("en-US"),
    最後練習: p.lastActiveDate ? `${month}/${day}` : "—" };
}
const total = (p: Progress) => p.played + p.casualPlayed;
const canShare = (file: File) => { try { return !!navigator.share && !!navigator.canShare?.({ files: [file] }); } catch { return false; } };
const MAX_FILE = 4_000_000;

export type BackupMode = "export" | "import" | "reset";

export function BackupDialog({ mode, progress, onClose, onImport, onReset }: {
  mode: BackupMode; progress: Progress; onClose: () => void; onImport: (progress: Progress) => void; onReset: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [messageError, setMessageError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [secondStep, setSecondStep] = useState(false);
  // Import is two-step like slot restore: decode and show what the code
  // actually holds before anything is overwritten, then back the current
  // progress up so a wrong code can be undone from Profile.
  const [pendingImport, setPendingImport] = useState<Progress | null>(null);
  const abandoned = useRef(false);
  // Latest textarea content for async completions: decoding a large code
  // takes long enough to edit the field meanwhile, and the decode used
  // to land afterwards as a pending import of the OLD code while the
  // box showed the new one -- confirming then imported a save the user
  // was no longer looking at. Same for copy: a cross-tab sync can
  // re-encode the export code while the clipboard write is in flight.
  // Updated synchronously at every setCode site, not in an effect: a
  // decode promise can resolve in the microtask gap before effects run.
  const codeRef = useRef("");
  // Saved only once the file or code has really left the page.
  function done(text: string) {
    markBackup(progress);
    // Ask the browser not to clear this site when the phone runs low on space.
    void navigator.storage?.persist?.().catch(() => {});
    setMessageError(false); setMessage(text);
  }

  useEffect(() => {
    abandoned.current = false;
    const element = dialog.current;
    const close = openModal(element);
    return () => {
      abandoned.current = true;
      close();
    };
  }, []);

  useEffect(() => {
    if (mode !== "export") return;
    let active = true;
    void encodeSaveCode(progress).then((encoded) => {
      if (active) { codeRef.current = encoded; setCode(encoded); }
    }).catch(() => {
      if (active) { setMessageError(true); setMessage("無法產生存檔碼，請關閉視窗後再試一次。"); }
    });
    return () => { active = false; };
  }, [mode, progress]);

  async function copy() {
    const copied = code;
    try {
      await navigator.clipboard.writeText(copied);
      if (codeRef.current !== copied) {
        setMessageError(true); setMessage("進度剛被另一分頁更新，存檔碼已換新；剛複製的是舊碼，請再複製一次。");
        return;
      }
      done("已複製存檔碼。請貼到備忘錄或寄給自己；聊天訊息太長可能會被切斷。");
    } catch {
      field.current?.focus();
      field.current?.select();
      setMessageError(false); setMessage("已選取存檔碼，請用裝置的複製功能。");
    }
  }

  // The file is ready before the tap: iOS only opens the share sheet from it.
  const file = code && mode === "export" ? backupFile(code) : null;
  const shareable = !!file && canShare(file);
  async function share() {
    if (!file) return;
    try {
      await navigator.share({ files: [file] });
      done("備份好了。換手機時打開喵上王者，選「還原進度」，再選這個檔案。");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      download();
    }
  }
  function download() {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url; link.download = file.name;
    document.body.append(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    done("已下載備份檔。手機壞掉或不見時它也會跟著不見，記得再傳一份給自己。");
  }

  async function pick(input: HTMLInputElement) {
    const chosen = input.files?.[0];
    input.value = "";
    if (!chosen) return;
    setPendingImport(null); setMessage("");
    let text = "";
    try { if (chosen.size <= MAX_FILE) text = codeIn(await chosen.text()); } catch { /* unreadable file */ }
    if (abandoned.current) return;
    if (!/^MA1Z?\./.test(text)) {
      setMessageError(true); setMessage("這個檔案不是喵上王者的備份。請選檔名是「喵上王者備份」開頭的檔案。");
      return;
    }
    codeRef.current = text; setCode(text);
    await restore(text);
  }

  async function restore(decoding = code) {
    setBusy(true);
    setMessage("");
    const imported = await decodeSaveCode(codeIn(decoding));
    if (abandoned.current) return;
    setBusy(false);
    // Edited while decoding: the result belongs to the previous code.
    // Discard it instead of arming a confirm for a save that is no
    // longer in the box (onChange already cleared any older pending).
    if (codeRef.current !== decoding) return;
    if (imported) {
      setPendingImport(imported);
    } else if (/^MA1Z\./.test(codeIn(decoding).replace(/\s+/g, "")) && typeof DecompressionStream === "undefined") {
      // A compressed code from a newer browser cannot be read here at
      // all; calling it 無效 sends the user re-copying a code that will
      // never decode on this device.
      setMessageError(true); setMessage("這組是壓縮存檔碼，此瀏覽器不支援解壓縮。請改用較新的瀏覽器開啟，或在原裝置重新匯出後再試。");
    } else {
      setMessageError(true); setMessage("這份備份讀不出來，可能不完整。請換一個檔案，或回原本的手機再備份一次。");
    }
  }

  // Importing a code that holds exactly the current progress is a
  // no-op overwrite whose only effect was replacing the undo backup
  // with a copy of current progress; refuse it like slot restore does.
  const pendingSame = pendingImport !== null && sameProgressCore(pendingImport, progress);

  function confirmImport() {
    if (!pendingImport || pendingSame) return;
    const backup = backupProgressBeforeImport(progress);
    if (!backup.ok) {
      setMessageError(true);
      setMessage(backup.reason === "unseen"
        ? "另一分頁剛更新了進度，未匯入任何進度。請等畫面同步到最新進度後，再確認匯入。"
        : "無法先備份目前進度（本機儲存空間不足），未匯入任何進度。請先備份目前進度，再試一次。");
      return;
    }
    markBackup(pendingImport);
    onImport(pendingImport);
  }

  // Reset is the same irreversible overwrite as import, so it gets the
  // same pre-write backup: relying on a quarantine/backup slot that
  // merely happens to exist left a mistaken reset with no undo at all.
  // An empty profile keeps any existing backup (backupProgressBeforeImport
  // already refuses to replace it); a backup that cannot land -- quota,
  // or another tab saved first -- blocks the reset instead of proceeding
  // unprotected.
  function confirmReset() {
    const backup = backupProgressBeforeImport(progress);
    if (!backup.ok) {
      setMessageError(true);
      setMessage(backup.reason === "unseen"
        ? "另一分頁剛更新了進度，未重置任何進度。請等畫面同步到最新進度後，再確認重置。"
        : "無法先備份目前進度（本機儲存空間不足），未重置任何進度。請先備份目前進度，再試一次。");
      return;
    }
    onReset();
  }

  const labels = { export: "備份進度", import: "還原進度", reset: "重置訓練進度" };
  const now = facts(progress), inApp = !!inAppBrowser();
  const note = message && <p className={`backup-message ${messageError ? "error-text" : ""}`} role="status">{message}</p>;
  const codeField = (readOnly: boolean) => <textarea ref={field} aria-label="存檔碼" value={code} readOnly={readOnly} spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off"
    onChange={(event) => { codeRef.current = event.target.value; setCode(event.target.value); setPendingImport(null); setMessage(""); }}
    placeholder={readOnly ? "正在產生存檔碼…" : "貼上 MA1 開頭的存檔碼"} />;
  return (
    <dialog ref={dialog} className="backup-dialog panel framed" aria-labelledby="backup-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <header><h2 id="backup-title">{labels[mode]}</h2><button className="icon-button" type="button" onClick={onClose} aria-label="關閉"><X size={19} /></button></header>
      {mode === "reset" ? <>
        {/* Reset replaces the main save after backing the current
            progress into the pre-restore slot (confirmReset), so a
            mistaken reset can be undone from Profile; the quarantine
            slot is never touched. Say so instead of claiming
            everything on the device is cleared. */}
        <p>{secondStep
          ? `確定清除目前的排位、定級、收藏與複習進度？${progress.played > 0
              ? `清除前會把目前進度備份到「還原前備份」${saveSlotInfo("backup").exists ? "（現有的還原前備份會被取代）" : ""}，之後可在個人頁還原；「隔離存檔」不會被重置清除。`
              : saveSlotInfo("quarantine").exists || saveSlotInfo("backup").exists
                ? "目前是空進度，既有的「隔離存檔／還原前備份」不會被重置清除，之後仍可在個人頁還原或另行清除。"
                : ""}`
          : "重置後會回到奶貓 IV，並清除目前進度；確認清除前會自動把目前進度備份到「還原前備份」。想留著現在的紀錄，請先備份進度。"}</p>
        {message && <p className={`backup-message ${messageError ? "error-text" : ""}`} role="status">{message}</p>}
        <div className="dialog-actions">
          <Action onClick={onClose}>取消</Action>
          <Action className="action-danger" onClick={secondStep ? confirmReset : () => setSecondStep(true)}><RotateCcw size={16} />{secondStep ? "確認清除" : "繼續重置"}</Action>
        </div>
      </> : mode === "export" ? <div className="vault">
        <dl className="vault-now">{(["牌位", "貓咪", "答過"] as const).map(key => <div key={key}><dt>{key}</dt><dd>{now[key]}</dd></div>)}</dl>
        <p>備份檔裝著全部進度：牌位、貓咪、金幣、收藏和複習紀錄。放在手機以外的地方最安全，例如傳給自己的 LINE、Email 或雲端硬碟。</p>
        {shareable && <Action className="action-primary" onClick={() => void share()}><Share2 size={18} />傳給自己保存</Action>}
        {!inApp && <Action className={shareable ? "" : "action-primary"} disabled={!file} onClick={download}><Download size={18} />{file ? "下載備份檔" : "準備中…"}</Action>}
        {note}
        <details open={inApp && !shareable}><summary>改用存檔碼</summary>
          {codeField(true)}
          <Action onClick={copy} disabled={!code}><Clipboard size={17} />複製存檔碼</Action>
        </details>
      </div> : <div className="vault">
        {pendingImport ? <>
          {pendingSame ? <p role="alert">這份備份和現在的進度一樣，不用還原。</p> : <>
            <table><thead><tr><th/><th>備份裡</th><th>這支手機現在</th></tr></thead>
              <tbody>{Object.entries(facts(pendingImport)).map(([key, value]) => <tr key={key}><th scope="row">{key}</th><td>{value}</td><td>{now[key as keyof typeof now]}</td></tr>)}</tbody></table>
            {total(progress) > total(pendingImport) && <p className="vault-warn" role="alert">這支手機現在的進度比備份多，確定要換成備份嗎？</p>}
            <p>{total(progress) === 0 ? "還原後就能從備份的地方接著玩。" : "還原後會換成備份的進度。現在的進度會留在「設定」的「還原前備份」，按錯可以換回來。"}</p>
          </>}
          {note}
          {pendingSame ? <Action className="action-primary" onClick={onClose}>關閉</Action> : <>
            <Action className="action-primary" onClick={confirmImport}><Upload size={18} />還原這份進度</Action>
            <Action onClick={() => setPendingImport(null)}>換一份</Action></>}
        </> : <>
          <p>選擇之前存的備份檔，檔名開頭是「喵上王者備份」。換上之前會先讓你看內容。</p>
          <label className="action action-primary vault-pick"><FolderOpen size={18} />{busy ? "讀取中…" : "選擇備份檔"}
            <input type="file" accept=".txt,text/plain" disabled={busy} onChange={event => void pick(event.currentTarget)} /></label>
          {note}
          <details><summary>我有的是存檔碼</summary>
            {codeField(false)}
            <Action onClick={() => void restore()} disabled={!code.trim() || busy}><Upload size={17} />{busy ? "讀取中…" : "讀取存檔碼"}</Action>
          </details>
        </>}
      </div>}
    </dialog>
  );
}

export function BackupButtons({ onChoose }: { onChoose: (mode: BackupMode) => void }) {
  return <div className="backup-buttons">
    <Action onClick={() => onChoose("export")}><Download size={17} />備份進度</Action>
    <Action onClick={() => onChoose("import")}><Upload size={17} />還原進度</Action>
    <Action className="action-reset" onClick={() => onChoose("reset")}><RotateCcw size={17} />重置進度</Action>
  </div>;
}
