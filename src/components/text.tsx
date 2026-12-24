import Link from "next/link";

import { cn } from "@/lib/utils";

/** Plain text from the content; line breaks are kept. */
export const Prose = ({ className, ...props }: React.ComponentProps<"p">) => (
  <p className={cn("leading-relaxed whitespace-pre-line", className)} {...props} />
);

export const Label = ({ className, ...props }: React.ComponentProps<"h3">) => (
  <h3 className={cn("text-sm font-semibold text-section", className)} {...props} />
);

export function Terms({ items }: { items: { term: string; text: string }[] }) {
  return (
    <dl className="flex flex-col gap-3">
      {items.map(({ term, text }, i) => (
        <div key={i} className="border-l-2 border-section/40 pl-3">
          <dt className="font-medium break-words">{term}</dt>
          <dd className="leading-relaxed whitespace-pre-line text-muted-foreground">{text}</dd>
        </div>
      ))}
    </dl>
  );
}

const link = "inline-flex min-h-11 items-center break-words underline underline-offset-4";

/** A link to another screen. The quiet one takes the colour of the section on hover only. */
export const TextLink = ({ quiet, className, ...props }: React.ComponentProps<typeof Link> & { quiet?: boolean }) => (
  <Link className={cn(link, quiet ? "hover:text-section" : "text-section", className)} {...props} />
);

export function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(link, "text-section")}
    >
      {children}
    </a>
  );
}

export function Links({ items }: { items: { title: string; url: string; note?: string }[] }) {
  return (
    <ul className="flex flex-col">
      {items.map(({ title, url, note }) => (
        <li key={url}>
          <ExternalLink href={url}>{title}</ExternalLink>
          {note && <p className="pb-2 text-sm text-muted-foreground">{note}</p>}
        </li>
      ))}
    </ul>
  );
}
