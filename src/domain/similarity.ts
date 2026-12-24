const fillers = new Set(
  "a an and are as at be but by can do does for from has have how in into is it its of on or should that the their then there this to was what when where which who why will with you your".split(" "),
);

const words = (text: string) =>
  new Set((text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((word) => !fillers.has(word)));

/** How many of the meaningful words two texts share: 0 for none, 1 for all. */
export function similarity(a: string, b: string) {
  const [one, other] = [words(a), words(b)];
  const shared = [...one].filter((word) => other.has(word)).length;
  return shared / (one.size + other.size - shared || 1);
}
