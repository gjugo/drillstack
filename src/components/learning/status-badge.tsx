import { Badge } from "@/components/ui/badge";

/** Where an item in a list of all topics or lessons stands for this user. */
export function StatusBadge({ done, isDone, isWritten, isOpen }: { done: string; isDone: boolean; isWritten: boolean; isOpen: boolean }) {
  if (isDone) return <Badge variant="outline">{done}</Badge>;
  if (!isWritten) return <Badge variant="secondary">Not written yet</Badge>;
  return isOpen ? <Badge variant="section">Ready</Badge> : <Badge variant="secondary">With an account</Badge>;
}
