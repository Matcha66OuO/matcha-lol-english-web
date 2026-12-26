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
    if (!unanswered || !answers || !column || !card) return;
    let active = true;
    const fit = () => {
      if (!active || !card.isConnected || column.querySelector(".queue-panel[data-open=true]")) return;
      delete card.dataset.fit;
      card.style.removeProperty("--fit-size");
      if (window.innerWidth > 640) return;
      // Battles hide the tab bar; anywhere else it still bounds the screen.
      const limit = (dock?.getBoundingClientRect().top ?? window.innerHeight) - 12;
      const fits = () => answers.getBoundingClientRect().bottom + window.scrollY <= limit;
      if (fits()) return;
      card.dataset.fit = "dense";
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
    if (dock) observer.observe(dock);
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
