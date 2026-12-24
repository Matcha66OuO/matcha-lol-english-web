import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export function Combo({ count }: { count: number }) {
  return count >= 2 ? <span key={count} className="combo" data-crit={count >= 3}>
    {count >= 3 ? "⚡" : "🔥"}{count}連{count >= 3 ? "暴擊" : "擊"}
  </span> : null;
}

// Escape the transformed page transition and the scrolling desktop main.
export function CombatFlash({ points, streak }: { points: number; streak: number }) {
  return createPortal(<div className="combat-flash" data-success={points > 0} aria-hidden="true">
    <div className="combat-call">
      <strong>{points ? (streak >= 3 ? "暴擊！" : "命中 ") + "+" + points : "未命中"}</strong>
      {streak >= 2 && <span>🔥 {streak} 連擊</span>}
    </div>
  </div>, document.body);
}

export function DuelHud({ hit, rival, children }: { hit: boolean; rival: boolean; children: ReactNode }) {
  const full = useRef<HTMLElement>(null);
  const [top, pin] = useState<number | null>(null);
  useLayoutEffect(() => {
    const hud = full.current;
    const header = document.querySelector(".top-bar");
    if (!hud || !header) return;
    function measure() {
      if (!hud || !header) return;
      const edge = Math.max(0, header.getBoundingClientRect().bottom);
      pin(hud.getBoundingClientRect().bottom <= edge ? edge : null);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    observer.observe(hud);
    window.addEventListener("scroll", measure, true);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", measure);
    };
  }, []);
  return <>
    <section ref={full} className="panel duel-bar" data-hit={hit} data-rival={rival} aria-label="1v1 對戰比分">{children}</section>
    {top !== null && createPortal(<div aria-hidden="true" className="panel duel-bar mini-duel"
      style={{ top }} data-hit={hit} data-rival={rival}>{children}</div>, document.body)}
  </>;
}
