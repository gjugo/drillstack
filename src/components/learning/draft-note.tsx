import { TextLink } from "@/components/text";
import { Alert, AlertDescription } from "@/components/ui/alert";

/** Above an item that only the admin can see. */
export const DraftNote = () => (
  <Alert>
    <AlertDescription>
      This is a draft that only you can see. <TextLink href="/admin">Release or hide it</TextLink>
    </AlertDescription>
  </Alert>
);
