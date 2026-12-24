export function openModal(element: HTMLDialogElement | null) {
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
  syncKeyboard();
  return () => {
    viewport?.removeEventListener("resize", syncKeyboard);
    viewport?.removeEventListener("scroll", syncKeyboard);
    element?.close();
  };
}
