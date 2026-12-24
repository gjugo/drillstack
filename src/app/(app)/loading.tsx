import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6" aria-busy>
      <p className="sr-only">Loading…</p>
      <Skeleton className="h-28" />
      <Skeleton className="h-52" />
      <Skeleton className="h-52" />
    </main>
  );
}
