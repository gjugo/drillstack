import { Badge } from "@/components/ui/badge";
import type { TableModel as Model } from "@/content/lesson";

const keyNames = { pk: "PK", fk: "FK", unique: "unique", index: "index" };

/** Tables with their columns, and how they belong together. */
export function TableModel({ model: { tables, links } }: { model: Model }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid items-start gap-3 sm:grid-cols-2">
        {tables.map(({ name, note, columns }) => (
          <section key={name} className="overflow-hidden rounded-lg border bg-card text-sm">
            <header className="border-b bg-muted/50 px-3 py-2">
              <h4 className="font-mono font-semibold break-all">{name}</h4>
              {note && <p className="text-muted-foreground">{note}</p>}
            </header>
            <ul>
              {columns.map((c) => (
                <li key={c.name} className="border-b px-3 py-1.5 last:border-b-0">
                  <span className="flex flex-wrap items-center gap-x-2">
                    <span className="font-mono break-all">{c.name}</span>
                    <span className="font-mono text-xs break-all text-muted-foreground">{c.type}</span>
                    {c.key && <Badge variant={c.key === "pk" ? "section" : "outline"}>{keyNames[c.key]}</Badge>}
                  </span>
                  {c.note && <span className="block text-xs text-muted-foreground">{c.note}</span>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {links.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm">
          {links.map(({ from, to, label }, i) => (
            <li key={i}>
              <span className="font-mono text-xs break-all">
                {from} → {to}
              </span>{" "}
              <span className="text-muted-foreground">{label}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
