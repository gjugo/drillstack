import { LinkButton } from "@/components/link-button";
import { Page, PageTitle } from "@/components/page";

export default function NotFound() {
  return (
    <Page className="items-start gap-4">
      <PageTitle>Not found</PageTitle>
      <p className="text-muted-foreground">This item does not exist, or it has not been written yet.</p>
      <LinkButton href="/home" size="lg">
        Back to today
      </LinkButton>
    </Page>
  );
}
