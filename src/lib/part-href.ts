import type { sections } from "@/config/sections";

/** Leads to today's tutorial or lesson itself, if one waits, or else to the page of the part. */
export const partHref = ({ href }: Pick<(typeof sections)[number], "href">, item: { id: string } | null) => (item ? `${href}/${item.id}` : href);
