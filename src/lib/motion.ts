/** Scrolls the page on, smoothly unless somebody prefers less motion. */
export const scrollDown = (top: number) => window.scrollBy({ top, behavior: prefersLessMotion() ? "instant" : "smooth" });

/** For animations started by code; the ones in CSS stop by a rule in globals.css. */
export const prefersLessMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Starts an animation on the one curve of the app, or nothing for somebody who prefers less motion. */
export function play(element: Element | null, frames: Keyframe[], options: KeyframeAnimationOptions) {
  if (!element || prefersLessMotion()) return;
  const easing = getComputedStyle(document.documentElement).getPropertyValue("--ease-out");
  return element.animate(frames, { easing, ...options });
}
