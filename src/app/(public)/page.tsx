import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { site } from "@/config/site";

export default function LandingPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 p-6">
      <h1 className="text-4xl font-semibold tracking-tight">{site.name}</h1>
      <p className="text-lg text-muted-foreground">{site.tagline}</p>
      <Link
        href="/styleguide"
        className={buttonVariants({ className: "self-start" })}
      >
        Style guide
      </Link>
    </main>
  );
}
