import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Page, PageTitle } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { requireUser } from "@/lib/session";
import { getRecentImports } from "@/services/content-status";
import { getSettings } from "@/services/users";

export const metadata: Metadata = { title: "New content" };

const days = 14;

export default async function AdminPage() {
  const user = await requireUser();
  if (user.role !== "admin") notFound();
  const [rows, { timezone }] = await Promise.all([getRecentImports(days), getSettings(user.id)]);
  const dayOf = new Intl.DateTimeFormat("en-GB", { dateStyle: "full", timeZone: timezone });
  const timeOf = new Intl.DateTimeFormat("en-GB", { timeStyle: "short", timeZone: timezone });
  const perDay = Map.groupBy(rows, (row) => dayOf.format(row.createdAt));
  return (
    <Page>
      <PageTitle>New content</PageTitle>
      <p className="text-muted-foreground">
        What was saved, changed, hidden or rejected in the last {days} days, newest first.
      </p>
      {!rows.length && <p>Nothing came in.</p>}
      {[...perDay].map(([day, items]) => (
        <section key={day} className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{day}</h2>
          <Card>
            <CardContent>
              <ul className="flex flex-col divide-y">
                {items.map((row) => (
                  <li key={row.id} className="flex flex-col gap-1 py-2 first:pt-0 last:pb-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <Badge variant={row.result === "rejected" ? "destructive" : "secondary"}>{row.result}</Badge>
                      <span className="font-medium break-all">{row.contentId}</span>
                      <span className="text-sm text-muted-foreground">
                        {row.tool}, {timeOf.format(row.createdAt)}
                      </span>
                    </span>
                    {row.detail && <span className="text-sm break-words">{row.detail}</span>}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>
      ))}
    </Page>
  );
}
