import { LinkButton } from "@/components/link-button";
import { Card, CardContent } from "@/components/ui/card";
import { env } from "@/config/env";

/** Tells a guest what an account would change, with the way to get one if registration is open. */
export function GuestNote({ children }: { children: React.ReactNode }) {
  const isOpen = env().REGISTRATION === "open";
  return (
    <Card>
      <CardContent className="flex flex-col items-start gap-3 text-base">
        <p>{children}</p>
        {isOpen ? (
          <>
            <p className="text-muted-foreground">Your points, streak and finished tutorials come with you.</p>
            <LinkButton href="/sign-in" variant="outline">
              Create an account
            </LinkButton>
          </>
        ) : (
          <p className="text-muted-foreground">New accounts are not open yet. They will be soon.</p>
        )}
      </CardContent>
    </Card>
  );
}
