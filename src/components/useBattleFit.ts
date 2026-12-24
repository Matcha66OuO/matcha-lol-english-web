import { useLayoutEffect, useRef } from "react";

// Measure actual wrapping (including system text scaling and safe-area insets).
// Keep the chosen layout through feedback so the pressed answer stays put.
export function useBattleFit(questionId: string, unanswered: boolean) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const card = ref.current;
    const answers = card?.querySelector(".answer-list");
    const dock = document.querySelector(".bottom-nav");
    const column = card?.closest<HTMLElement>(".training-column,.practice");
    if (!unanswered || !answers || !dock || !column || !card) return;
    let active = true;
    const fit = () => {
      if (!active || !card.isConnected || column.querySelector(".queue-panel[data-open=true]")) return;
      delete card.dataset.fit;
      card.style.removeProperty("--fit-size");
      if (window.innerWidth > 640) return;
      const limit = dock.getBoundingClientRect().top - 12;
      const fits = () => answers.getBoundingClientRect().bottom + window.scrollY <= limit;
      const short = [...answers.querySelectorAll(".answer-text")].every(node => node.textContent.length < 36);
      for (const layout of ["rank", "queue", "dense", ...(short ? ["split"] : [])]) {
        if (fits()) return;
        card.dataset.fit = layout;
      }
      if (fits()) return;
      // Very long Part 6 sentence insertions need the full line width.
      card.dataset.fit = "passage";
      for (const px of [14, 13.5, 13, 12.5, 12]) {
        if (fits()) break;
        card.style.setProperty("--fit-size", px + "px");
      }
    };
    fit();
    void document.fonts.ready.then(fit);
    window.addEventListener("resize", fit);
    const observer = new ResizeObserver(fit);
    observer.observe(dock);
    const queue = column.querySelector(".queue-panel");
    if (queue) observer.observe(queue);
    return () => {
      active = false;
      observer.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [questionId, unanswered]);
  return ref;
}
