/** Whether a picture of this width needs no swiping. */
export const fitsOnPhone = (width: number) => width <= 340;

export const SwipeHint = () => <span className="text-muted-foreground sm:hidden">Swipe the diagram sideways to see all of it.</span>;
