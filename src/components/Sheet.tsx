import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { openModal } from "./modal";
import "./journey.css";

export function Sheet({ title, close, children, guide = false }: {
  title: string; close: () => void; children: ReactNode; guide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => openModal(ref.current), []);
  return <dialog className="backup-dialog panel journey" ref={ref} aria-label={title}
    onCancel={event => { event.preventDefault(); close(); }}>
    <header><h2>{title}</h2>
      <button className={guide ? "quiet-pill" : "icon-button"} aria-label={guide ? "略過引導" : "關閉"} onClick={close}>
        {guide ? "略過" : <X size={18}/>}
      </button>
    </header>
    {children}
  </dialog>;
}
