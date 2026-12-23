import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getAuth } from "@/services/auth";

/** The signed-in user. Sends everyone else to the sign-in page. */
export async function requireUser() {
  // First, so that prerendering stops here and `next build` needs no secrets.
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) redirect("/sign-in");
  return session.user;
}
