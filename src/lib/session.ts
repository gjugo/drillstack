import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getAuth } from "@/services/auth";

/** The signed-in user, who may be a guest, or null. */
export async function findUser() {
  // First, so that prerendering stops here and `next build` needs no secrets.
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  return session?.user ?? null;
}

/** The same for pages that need one. Sends everyone else to the sign-in page. */
export async function requireUser() {
  return (await findUser()) ?? redirect("/sign-in");
}
