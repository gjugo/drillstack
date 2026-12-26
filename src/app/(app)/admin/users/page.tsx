import type { Metadata } from "next";

import { LinkButton } from "@/components/link-button";
import { LinkTabs } from "@/components/link-tabs";
import { Page, PageTitle } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { env } from "@/config/env";
import { invitationDays } from "@/config/settings";
import { requireAdmin } from "@/lib/session";
import { listInvitations } from "@/services/invitations";
import { countUsers, getSettings, listUsers, type UserGroup } from "@/services/users";

import { AdminTabs } from "../admin-tabs";
import { InviteForm, RemoveInvitationButton } from "./invitations";

export const metadata: Metadata = { title: "Users" };

type Tab = UserGroup | "invited";

const addressOf = (tab: Tab, page = 1) => `/admin/users?group=${tab}${page > 1 ? `&page=${page}` : ""}`;

export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  const user = await requireAdmin();
  const params = await searchParams;
  const tab: Tab = params.group === "guests" || params.group === "invited" ? params.group : "registered";
  const [users, invitations, { timezone }] = await Promise.all([
    tab === "invited" ? null : listUsers(tab, Math.trunc(Number(params.page)) || 1),
    listInvitations(),
    getSettings(user.id),
  ]);
  const counts = users?.counts ?? (await countUsers());
  const time = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: timezone });
  const tabs: [Tab, string][] = [
    ["registered", `Registered (${counts.registered})`],
    ["guests", `Guests (${counts.guests})`],
    ["invited", `Invited (${invitations.length})`],
  ];
  return (
    <Page>
      <PageTitle>Users</PageTitle>
      <AdminTabs current="/admin/users" />
      <LinkTabs label="Group" items={tabs.map(([name, label]) => ({ href: addressOf(name), label, isCurrent: name === tab }))} />
      {users && tab !== "invited" ? <Users group={tab} users={users} time={time} /> : <Invitations open={invitations} time={time} />}
    </Page>
  );
}

type UsersProps = { group: UserGroup; users: Awaited<ReturnType<typeof listUsers>>; time: Intl.DateTimeFormat };

function Users({ group, users: { page, pages, rows }, time }: UsersProps) {
  return (
    <>
      {rows.length ? (
        <Card>
          <CardContent>
            <ul className="flex flex-col divide-y">
              {rows.map(({ id, name, email, role, createdAt, lastActiveAt }) => (
                <li key={id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-medium break-all">{email ?? name}</span>
                    {role === "admin" && <Badge variant="secondary">Admin</Badge>}
                  </span>
                  {email && name && <span className="text-sm break-words">{name}</span>}
                  <span className="flex flex-col text-sm text-muted-foreground sm:flex-row sm:gap-6">
                    <span>
                      {group === "guests" ? "Started" : "Registered"} {time.format(createdAt)}
                    </span>
                    <span>Last active {time.format(lastActiveAt)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : (
        <p className="text-muted-foreground">Nobody is here yet.</p>
      )}
      {pages > 1 && (
        <nav aria-label="Pages" className="flex flex-wrap items-center gap-3">
          {page > 1 && (
            <LinkButton href={addressOf(group, page - 1)} variant="outline">
              Previous
            </LinkButton>
          )}
          <span>
            Page {page} of {pages}
          </span>
          {page < pages && (
            <LinkButton href={addressOf(group, page + 1)} variant="outline">
              Next
            </LinkButton>
          )}
        </nav>
      )}
      <p className="text-sm text-muted-foreground">
        Answers and finished items count to the minute, other visits to about a day, and only until somebody signs out. Guests whose
        session has ended are deleted when the next guest starts.
      </p>
    </>
  );
}

function Invitations({ open, time }: { open: Awaited<ReturnType<typeof listInvitations>>; time: Intl.DateTimeFormat }) {
  return (
    <>
      <Card>
        <CardContent className="flex flex-col gap-4">
          <InviteForm />
          <p className="text-sm break-words text-muted-foreground">
            The app sends them nothing. Tell them to ask for a sign-in link with this address at{" "}
            {new URL("/sign-in", env().BETTER_AUTH_URL).href}. An invitation is good for one account and ends after {invitationDays} days.
          </p>
        </CardContent>
      </Card>
      {open.length ? (
        <Card>
          <CardContent>
            <ul className="flex flex-col divide-y">
              {open.map(({ email, expiresAt }) => (
                <li key={email} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="font-medium break-all">{email}</span>
                    <span className="text-sm text-muted-foreground">Ends {time.format(expiresAt)}</span>
                  </span>
                  <RemoveInvitationButton email={email} />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : (
        <p className="text-muted-foreground">No open invitations.</p>
      )}
    </>
  );
}
