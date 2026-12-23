import { Clipboard, Download, RotateCcw, Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { backupProgressBeforeImport, decodeSaveCode, encodeSaveCode, sameProgressCore, saveSlotInfo } from "../engine/storage";
import type { Progress } from "../types";
import { Action } from "./ui";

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

  useEffect(() => {
    abandoned.current = false;
    const element = dialog.current;
    element?.showModal();
    // iOS Safari ignores interactive-widget=resizes-content: the
    // keyboard overlays the layout viewport, so the centred dialog
    // keeps its full height and its actions sit behind the keyboard
    // while the textarea is focused (the max-height media query keys
    // off layout height, which never shrinks there). Track the visual
    // viewport instead: when it is much shorter than the layout
    // viewport a keyboard is up, so pin the dialog into the visible
    // strip and let CSS stick the actions to its bottom. Android with
    // resizes-content shrinks both together and never triggers this.
    const viewport = window.visualViewport;
    const syncKeyboard = () => {
      if (!element || !viewport) return;
      if (viewport.height < window.innerHeight - 80) {
        element.dataset.keyboard = "true";
        element.style.maxHeight = `${Math.max(200, viewport.height - 28)}px`;
        element.style.marginTop = `${viewport.offsetTop + 14}px`;
      } else {
        delete element.dataset.keyboard;
        element.style.maxHeight = "";
        element.style.marginTop = "";
      }
    };
    viewport?.addEventListener("resize", syncKeyboard);
    viewport?.addEventListener("scroll", syncKeyboard);
    return () => {
      abandoned.current = true;
      viewport?.removeEventListener("resize", syncKeyboard);
      viewport?.removeEventListener("scroll", syncKeyboard);
      element?.close();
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
      setMessageError(false); setMessage("已複製存檔碼。");
    } catch {
      field.current?.focus();
      field.current?.select();
      setMessageError(false); setMessage("已選取存檔碼，請用裝置的複製功能。");
    }
  }

  async function restore() {
    const decoding = code;
    setBusy(true);
    setMessage("");
    const imported = await decodeSaveCode(decoding);
    if (abandoned.current) return;
    setBusy(false);
    // Edited while decoding: the result belongs to the previous code.
    // Discard it instead of arming a confirm for a save that is no
    // longer in the box (onChange already cleared any older pending).
    if (codeRef.current !== decoding) return;
    if (imported) {
      setPendingImport(imported);
    } else if (/^MA1Z\./.test(decoding.replace(/\s+/g, "")) && typeof DecompressionStream === "undefined") {
      // A compressed code from a newer browser cannot be read here at
      // all; calling it 無效 sends the user re-copying a code that will
      // never decode on this device.
      setMessageError(true); setMessage("這組是壓縮存檔碼，此瀏覽器不支援解壓縮。請改用較新的瀏覽器開啟，或在原裝置重新匯出後再試。");
    } else {
      setMessageError(true); setMessage("存檔碼無效，請確認已貼上完整的存檔碼。");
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
        : "無法先備份目前進度（本機儲存空間不足），未匯入任何進度。請先匯出目前存檔碼，再試匯入。");
      return;
    }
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
        : "無法先備份目前進度（本機儲存空間不足），未重置任何進度。請先匯出目前存檔碼，再試重置。");
      return;
    }
    onReset();
  }

  const labels = { export: "匯出存檔碼", import: "匯入存檔碼", reset: "重置訓練進度" };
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
          : "重置後會回到鐵牌 IV，並清除目前進度；確認清除前會自動把目前進度備份到「還原前備份」。需要跨裝置保留紀錄時，請先匯出存檔碼。"}</p>
        {message && <p className={`backup-message ${messageError ? "error-text" : ""}`} role="status">{message}</p>}
        <div className="dialog-actions">
          <Action onClick={onClose}>取消</Action>
          <Action className="action-danger" onClick={secondStep ? confirmReset : () => setSecondStep(true)}><RotateCcw size={16} />{secondStep ? "確認清除" : "繼續重置"}</Action>
        </div>
      </> : <>
        <p>{mode === "export" ? "複製這組存檔碼，即可在其他裝置還原訓練進度。" : "貼上完整存檔碼。先讀取確認內容，匯入時會先備份目前進度，再覆蓋這台裝置的進度。"}</p>
        <textarea ref={field} aria-label="存檔碼" value={code} readOnly={mode === "export"} spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off"
          onChange={(event) => { codeRef.current = event.target.value; setCode(event.target.value); setPendingImport(null); setMessage(""); }}
          placeholder={mode === "export" ? "正在產生存檔碼…" : "貼上 MA1 開頭的存檔碼"} />
        {pendingImport && (pendingSame
          ? <p role="alert">這組存檔與目前進度相同，不需要匯入；目前進度與「還原前備份」都不會被動到。</p>
          : <p role="alert">
            確定匯入這組存檔（答題 {pendingImport.played} 題、答對 {pendingImport.wins} 題、MMR {pendingImport.mmr}）？
            將覆蓋目前進度（答題 {progress.played} 題、MMR {progress.mmr}）；
            {progress.played === 0 && saveSlotInfo("backup").exists
              ? "目前是空進度，既有的「還原前備份」會保留不動。"
              : `匯入前會自動把目前進度備份到「還原前備份」，可再換回來。${saveSlotInfo("backup").exists ? "注意：現有的「還原前備份」會被這次備份取代。" : ""}`}
          </p>)}
        {message && <p className={`backup-message ${messageError ? "error-text" : ""}`} role="status">{message}</p>}
        <div className="dialog-actions">
          {pendingImport
            ? <Action onClick={() => setPendingImport(null)}>取消</Action>
            : <Action onClick={onClose}>關閉</Action>}
          {mode === "export" ? <Action className="action-primary" onClick={copy} disabled={!code}><Clipboard size={16} />複製</Action>
            : pendingSame
              ? <Action className="action-primary" onClick={onClose}>關閉</Action>
              : pendingImport
              ? <Action className="action-primary" onClick={confirmImport}><Upload size={16} />確認匯入並覆蓋</Action>
              : <Action className="action-primary" onClick={restore} disabled={!code.trim() || busy}><Upload size={16} />{busy ? "讀取中…" : "讀取存檔碼"}</Action>}
        </div>
      </>}
    </dialog>
  );
}

export function BackupButtons({ onChoose }: { onChoose: (mode: BackupMode) => void }) {
  return <div className="backup-buttons">
    <Action onClick={() => onChoose("export")}><Download size={17} />匯出存檔碼</Action>
    <Action onClick={() => onChoose("import")}><Upload size={17} />匯入存檔碼</Action>
    <Action className="action-reset" onClick={() => onChoose("reset")}><RotateCcw size={17} />重置進度</Action>
  </div>;
}
