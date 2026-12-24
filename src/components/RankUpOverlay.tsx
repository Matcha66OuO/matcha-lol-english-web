import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useEffect, useRef } from "react";
import { rankName } from "../engine/rankSystem";
import type { RankView } from "../types";
import { RankStage } from "./RankDisplay";
import { Action } from "./ui";
import { spring } from "./presentation";

export function RankUpOverlay({ rank, onClose }: { rank: RankView; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog ref={dialog} className="rank-dialog" onCancel={(event) => { event.preventDefault(); onClose(); }} aria-labelledby="promotion-title">
      <motion.div className="promotion-content framed" initial={{ opacity: 0, scale: .77, y: 48 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={spring}>
        <div className="promotion-light" aria-hidden="true" />
        <div className="promotion-particles" aria-hidden="true">
          {Array.from({ length: 18 }, (_, index) => {
            const angle = index * Math.PI * 2 / 18;
            const distance = 95 + (index % 4) * 22;
            return <motion.span key={index} initial={{ x: 0, y: 0, opacity: 0 }}
              animate={{ x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, opacity: [0, 1, .22], rotate: 45 + index * 13 }}
              transition={{ duration: 1.2, delay: index * .012 }} />;
          })}
        </div>
        <RankStage rank={rank} />
        <p className="overline">PROMOTION · 排位晉升</p>
        <h2 id="promotion-title">晉升 {rankName(rank)}</h2>
        <p>新的段位已解鎖</p>
        <Action className="action-primary" onClick={onClose} autoFocus>繼續排位<ArrowRight size={17} /></Action>
      </motion.div>
    </dialog>
  );
}
