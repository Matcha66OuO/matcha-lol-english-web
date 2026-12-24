// React callback ref. Let phrases wrap first, then shrink only if an
// unbroken word still exceeds the available width.
export function fitWords(node: HTMLElement | null) {
  if (!node) return;
  let width = -1;
  function fit() {
    if (!node || !node.clientWidth) return;
    node.style.removeProperty("font-size");
    width = node.clientWidth;
    if (node.scrollWidth > width) {
      const size = parseFloat(getComputedStyle(node).fontSize);
      node.style.fontSize = Math.floor(size * (width - 1) / node.scrollWidth * 10) / 10 + "px";
    }
  }
  const resize = new ResizeObserver(() => {
    if (width !== node.clientWidth) fit();
  });
  const changes = new MutationObserver(fit);
  changes.observe(node, { childList: true, characterData: true, subtree: true });
  resize.observe(node);
  document.fonts.addEventListener("loadingdone", fit);
  fit();
  return () => {
    resize.disconnect();
    changes.disconnect();
    document.fonts.removeEventListener("loadingdone", fit);
  };
}
