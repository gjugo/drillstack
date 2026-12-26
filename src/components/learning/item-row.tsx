import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";

type Props = { href: string; title: string; meta?: string; isDone: boolean; isOpen: boolean };

/** One tutorial or lesson in a list. */
export function ItemRow({ href, title, meta, isDone, isOpen }: Props) {
  const text = (
    <span className="min-w-0 flex-1 leading-snug">
      <span className="block font-bold break-words group-hover:underline group-active:underline">{title}</span>
      {meta && <span className="block text-sm text-muted-foreground">{meta}</span>}
      {!isOpen && <span className="block text-sm text-muted-foreground">With an account</span>}
    </span>
  );
  const row = "group flex min-h-14 items-center gap-3 py-2 underline-offset-4";
  if (!isOpen) return <div className={row}>{text}</div>;
  return (
    <Link href={href} className={row}>
      {text}
      {isDone && <span className="sr-only">(done)</span>}
      {isDone ? <Check aria-hidden className="size-5 shrink-0 stroke-3 text-section" /> : <ArrowRight aria-hidden className="size-5 shrink-0" />}
    </Link>
  );
}
