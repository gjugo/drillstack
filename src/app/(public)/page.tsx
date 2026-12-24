import { LinkButton } from "@/components/link-button";
import { site } from "@/config/site";

export default function LandingPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 p-6">
      <h1 className="text-4xl font-semibold tracking-tight">{site.name}</h1>
      <p className="text-lg text-muted-foreground">{site.tagline}</p>
      <div className="flex flex-wrap gap-3">
        <LinkButton href="/sign-in">Sign in</LinkButton>
        <LinkButton href="/styleguide" variant="outline">
          Style guide
        </LinkButton>
      </div>
    </main>
  );
}
