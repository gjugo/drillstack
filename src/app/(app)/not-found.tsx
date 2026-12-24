import { LinkButton } from "@/components/link-button";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col items-start gap-4 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold tracking-tight">Not found</h1>
      <p className="text-muted-foreground">This item does not exist, or it has not been written yet.</p>
      <LinkButton href="/home">
        Back to the overview
      </LinkButton>
    </main>
  );
}
