/** For a screen that has replaced another one without a new page: it starts at the top, its title is read out, and Tab goes on from there. */
export function focusTitle() {
  window.scrollTo(0, 0);
  const title = document.querySelector<HTMLElement>("main h1");
  if (!title) return;
  title.tabIndex = -1;
  title.style.outline = "none"; // it is no control
  title.focus({ preventScroll: true });
}
