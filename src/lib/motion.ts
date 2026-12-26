/** Scrolls the page on, smoothly unless somebody prefers less motion. */
export const scrollDown = (top: number) => window.scrollBy({ top, behavior: prefersLessMotion() ? "instant" : "smooth" });

/** For animations started by code; the ones in CSS stop by a rule in globals.css. */
export const prefersLessMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
