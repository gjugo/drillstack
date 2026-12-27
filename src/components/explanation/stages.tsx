type Props = { items: { label: string; note: string }[]; /** They follow each other in time. */ isTimeline?: boolean };

/** Layers from top to bottom, or stages one after the other, as cells that share their borders. */
export function Stages({ items, isTimeline }: Props) {
  const List = isTimeline ? "ol" : "ul";
  return (
    <List className="flex flex-col">
      {items.map(({ label, note }, i) => (
        <li key={i} className="flex border-2 border-t-0 border-input first:border-t-2">
          {isTimeline && (
            <span aria-hidden className="grid w-11 shrink-0 place-items-center bg-band font-extrabold text-white tabular-nums">
              {i + 1}
            </span>
          )}
          {/* Two paragraphs, or "Read aloud" would join the last word of the one with the first of the other. */}
          <div className="flex min-w-0 flex-1 flex-col px-3 py-2 leading-snug">
            <p className="font-bold break-words">{label}</p>
            {note && <p className="text-muted-foreground">{note}</p>}
          </div>
        </li>
      ))}
    </List>
  );
}
