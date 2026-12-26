/** Moves the focus to the title of a screen that has replaced another one without a new page, so that it is read out and Tab goes on from there. */
export function focusTitle() {
  const title = document.querySelector<HTMLElement>("main h1");
  if (!title) return;
  title.tabIndex = -1;
  title.style.outline = "none"; // it is no control
  title.focus({ preventScroll: true });
}
