import type { Metadata } from "next";

import { LinkButton } from "@/components/link-button";
import { LinkTabs } from "@/components/link-tabs";
import { Page, PageTitle } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { requireAdmin } from "@/lib/session";
import { getSettings, listUsers, type UserGroup } from "@/services/users";

import { AdminTabs } from "../admin-tabs";

export const metadata: Metadata = { title: "Users" };

const addressOf = (group: UserGroup, page = 1) => `/admin/users?group=${group}${page > 1 ? `&page=${page}` : ""}`;

export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  const user = await requireAdmin();
  const params = await searchParams;
  const group: UserGroup = params.group === "guests" ? "guests" : "registered";
  const [{ counts, page, pages, rows }, { timezone }] = await Promise.all([
    listUsers(group, Math.trunc(Number(params.page)) || 1),
    getSettings(user.id),
  ]);
  const time = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: timezone });
  return (
    <Page>
      <PageTitle>Users</PageTitle>
      <AdminTabs current="/admin/users" />
      <LinkTabs
        label="Group"
        items={[
          { href: addressOf("registered"), label: `Registered (${counts.registered})`, isCurrent: group === "registered" },
          { href: addressOf("guests"), label: `Guests (${counts.guests})`, isCurrent: group === "guests" },
        ]}
      />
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
    </Page>
  );
}
