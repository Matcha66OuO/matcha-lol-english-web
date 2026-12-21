import { Clipboard, Download, RotateCcw, Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { decodeSaveCode, encodeSaveCode } from "../engine/storage";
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
  const [busy, setBusy] = useState(false);
  const [secondStep, setSecondStep] = useState(false);
  const abandoned = useRef(false);

  useEffect(() => {
    abandoned.current = false;
    const element = dialog.current;
    element?.showModal();
    return () => { abandoned.current = true; element?.close(); };
  }, []);

  useEffect(() => {
    if (mode !== "export") return;
    let active = true;
    void encodeSaveCode(progress).then((encoded) => {
      if (active) setCode(encoded);
    }).catch(() => {
      if (active) setMessage("無法產生存檔碼，請關閉視窗後再試一次。");
    });
    return () => { active = false; };
  }, [mode, progress]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setMessage("已複製存檔碼。");
    } catch {
      field.current?.focus();
      field.current?.select();
      setMessage("已選取存檔碼，請用裝置的複製功能。");
    }
  }

  async function restore() {
    setBusy(true);
    setMessage("");
    const imported = await decodeSaveCode(code);
    if (abandoned.current) return;
    if (imported) {
      onImport(imported);
    } else {
      setBusy(false);
      setMessage("存檔碼無效，請確認已貼上完整的存檔碼。");
    }
  }

  const labels = { export: "匯出存檔碼", import: "匯入存檔碼", reset: "重置訓練進度" };
  return (
    <dialog ref={dialog} className="backup-dialog panel framed" aria-labelledby="backup-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <header><h2 id="backup-title">{labels[mode]}</h2><button className="icon-button" type="button" onClick={onClose} aria-label="關閉"><X size={19} /></button></header>
      {mode === "reset" ? <>
        <p>{secondStep ? "確定清除這台裝置上的排位、定級、收藏與複習進度？" : "重置後會回到鐵牌 IV，並清除目前進度。需要保留紀錄時，請先匯出存檔碼。"}</p>
        <div className="dialog-actions">
          <Action onClick={onClose}>取消</Action>
          <Action className="action-danger" onClick={secondStep ? onReset : () => setSecondStep(true)}><RotateCcw size={16} />{secondStep ? "確認清除" : "繼續重置"}</Action>
        </div>
      </> : <>
        <p>{mode === "export" ? "複製這組存檔碼，即可在其他裝置還原訓練進度。" : "貼上完整存檔碼。匯入後會覆蓋這台裝置的進度。"}</p>
        <textarea ref={field} aria-label="存檔碼" value={code} readOnly={mode === "export"} spellCheck={false} autoCapitalize="off"
          onChange={(event) => setCode(event.target.value)} placeholder={mode === "export" ? "正在產生存檔碼…" : "貼上 MA1 開頭的存檔碼"} />
        {message && <p className={`backup-message ${mode === "import" ? "error-text" : ""}`} role="status">{message}</p>}
        <div className="dialog-actions">
          <Action onClick={onClose}>關閉</Action>
          {mode === "export" ? <Action className="action-primary" onClick={copy} disabled={!code}><Clipboard size={16} />複製</Action>
            : <Action className="action-primary" onClick={restore} disabled={!code.trim() || busy}><Upload size={16} />{busy ? "讀取中…" : "匯入並覆蓋"}</Action>}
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
