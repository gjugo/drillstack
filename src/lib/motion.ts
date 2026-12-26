/** For animations started by code; the ones in CSS stop by a rule in globals.css. */
export const prefersLessMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
