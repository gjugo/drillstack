import { LinkButton } from "@/components/link-button";
import { Card, CardContent } from "@/components/ui/card";
import { env } from "@/config/env";

/** Tells a guest what an account would change and how to get one. */
export function GuestNote({ children }: { children: React.ReactNode }) {
  const isOpen = env().REGISTRATION === "open";
  return (
    <Card>
      <CardContent className="flex flex-col items-start gap-3 text-base">
        <p>{children}</p>
        <p className="text-muted-foreground">
          {!isOpen && "New accounts need an invitation for now. "}Your points, streak and finished tutorials come with you.
        </p>
        <LinkButton href="/sign-in" variant="outline">
          {isOpen ? "Create an account" : "I have an invitation"}
        </LinkButton>
      </CardContent>
    </Card>
  );
}
