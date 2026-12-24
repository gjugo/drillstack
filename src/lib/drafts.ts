/**
 * What a reader sees: the live item. Only an admin gets the draft if there is
 * no live one. Drafts are never read from the cache.
 */
export async function withDraft<T>(user: { role: string }, live: T | null, loadDraft: () => Promise<T | null>) {
  if (live) return { item: live, isDraft: false };
  const draft = user.role === "admin" ? await loadDraft() : null;
  return draft && { item: draft, isDraft: true };
}
