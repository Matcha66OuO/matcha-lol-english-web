import { ChevronDown, Gauge, Star, Volume2 } from "lucide-react";
import { motion } from "framer-motion";
import { useState } from "react";
import type { ButtonHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { ACCENTS, ACCENT_LABEL, resolveAccent, speechAvailable, speak } from "../engine/speech";
import type { Accent } from "../types";
import { spring } from "./presentation";

export function Meter({ value, className = "", label }: { value: number; className?: string; label: string }) {
  const percent = Math.max(0, Math.min(100, value));
  return (
    <div className={`meter ${className}`} role="progressbar" aria-label={label} aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div initial={false} animate={{ width: `${percent}%` }} transition={spring} />
    </div>
  );
}

export function Action({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} className={`action ${props.className ?? ""}`}>{children}</button>;
}

export function SelectField({ label, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <label className="select-field">
      <span>{label}</span>
      <span className="select-wrap"><select {...props}>{children}</select><ChevronDown aria-hidden="true" size={15} /></span>
    </label>
  );
}

export function StarButton({ marked, onClick }: { marked: boolean; onClick: () => void }) {
  return (
    <motion.button type="button" whileTap={{ scale: 0.88 }} transition={spring}
      className={`icon-button star-button ${marked ? "marked" : ""}`}
      aria-label={marked ? "取消收藏" : "收藏題目"} aria-pressed={marked} onClick={onClick}>
      <Star size={19} fill={marked ? "currentColor" : "none"} />
    </motion.button>
  );
}

export function AccentPicker({ accent, recordedAccent, onAccent, seed, disabled = false }: { accent: Accent; onAccent: (value: Accent) => void; seed: string; recordedAccent?: Accent; disabled?: boolean }) {
  const resolved = recordedAccent ?? resolveAccent(accent, seed);
  return <span className="accent-picker">
    <span aria-hidden="true">{resolved}<span className="accent-name">{ACCENT_LABEL[resolved]}</span><ChevronDown size={12} /></span>
    <select aria-label={recordedAccent ? `本題錄音為${ACCENT_LABEL[resolved]}，設定語音合成偏好` : `播放口音，目前為 ${ACCENT_LABEL[resolved]}`} value={accent} disabled={disabled} onChange={(event) => onAccent(event.target.value as Accent)}>
      {ACCENTS.map((value) => <option key={value} value={value}>{value === "AUTO" ? ACCENT_LABEL[value] : `${value} ${ACCENT_LABEL[value]}`}</option>)}
    </select>
  </span>;
}

export function AudioControls({ text, accent, onAccent, chinese = false, simple = false }: {
  text: string; accent: Accent; onAccent?: (value: Accent) => void; chinese?: boolean; simple?: boolean;
}) {
  // Keyed by what was actually played: this control stays mounted while
  // its text changes (flashcard flip term -> example, vault detail), and
  // an unkeyed error flag -- or a late failure callback for the previous
  // text -- showed 目前無法播放發音 against audio that never failed.
  const [errorFor, setErrorFor] = useState("");
  const playKey = `${chinese ? "zh" : accent}:${text}`;
  const error = errorFor === playKey;
  const available = speechAvailable();
  function play(slow: boolean) {
    setErrorFor("");
    speak(text, accent, slow, chinese, () => setErrorFor(playKey));
  }
  return (
    <div className="audio-group" aria-label="發音控制">
      {!chinese && onAccent && <AccentPicker accent={accent} onAccent={onAccent} seed={text} />}
      <motion.button type="button" className="icon-button" whileTap={{ scale: 0.9 }} transition={spring}
        aria-label={simple ? "播放例句發音" : "播放正常發音"} title={available ? "播放發音" : "瀏覽器目前無法播放發音"} disabled={!available} onClick={() => play(false)}>
        <Volume2 size={18} />
      </motion.button>
      {!simple && (
        <motion.button type="button" className="icon-button slow-button" whileTap={{ scale: 0.9 }} transition={spring}
          aria-label="播放 0.72 倍慢速發音" title="0.72 倍慢速" disabled={!available} onClick={() => play(true)}><Gauge size={17} /><span>0.72×</span></motion.button>
      )}
      {error && <span className="audio-error" role="status">目前無法播放發音</span>}
    </div>
  );
}

export function SectionTitle({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return <div className="section-title"><div>{icon}<h2>{title}</h2></div>{children}</div>;
}
