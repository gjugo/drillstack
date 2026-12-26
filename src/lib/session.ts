import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { getAuth } from "@/services/auth";

/** The signed-in user, who may be a guest, or null. */
export async function findUser() {
  // First, so that prerendering stops here and `next build` needs no secrets.
  const requestHeaders = await headers();
  // A page cannot set cookies. Renewed here, the session would live on in the database only: see `StaySignedIn`.
  const session = await getAuth().api.getSession({ headers: requestHeaders, query: { disableRefresh: true } });
  return session?.user ?? null;
}

/** The same for pages that need one. Sends everyone else to the sign-in page. */
export async function requireUser() {
  return (await findUser()) ?? redirect("/sign-in");
}

/** For pages of the admin. Everyone else learns only that there is no such page. */
export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") notFound();
  return user;
}
