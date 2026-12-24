import type { Metadata } from "next";
import Link from "next/link";

import { Page, PageTitle } from "@/components/page";
import { Figures } from "@/components/progress/figures";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { getAccuracy, getProgress } from "@/services/progress";

import { MonthView } from "./month-view";
import { RewardShelf } from "./reward-shelf";
import { Accuracy } from "./summary";
import { WeekView } from "./week-view";

export const metadata: Metadata = { title: "Progress" };

const views = [
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
  { id: "rewards", label: "Rewards" },
];

export default async function ProgressPage({ searchParams }: PageProps<"/progress">) {
  const user = await requireUser();
  const [progress, accuracy, params] = await Promise.all([getProgress(user.id), getAccuracy(user.id), searchParams]);
  const view = views.find((v) => v.id === params.view)?.id ?? "week";
  const back = Math.min(520, Math.max(0, Math.trunc(Number(params.back)) || 0));
  const figures = [
    { label: "Points", value: progress.points },
    { label: "Day streak", value: progress.streak.current },
    { label: "Best streak", value: progress.streak.best },
  ];
  return (
    <Page>
      <PageTitle>Progress</PageTitle>
      <Figures items={figures} size="xl" />
      <nav aria-label="Period" className="flex gap-1 rounded-lg bg-muted p-1">
        {views.map(({ id, label }) => (
          <Link
            key={id}
            href={`/progress?view=${id}`}
            aria-current={id === view ? "page" : undefined}
            className={cn("flex min-h-11 flex-1 items-center justify-center rounded-md font-medium", id === view ? "bg-background shadow-sm" : "text-muted-foreground")}
          >
            {label}
          </Link>
        ))}
      </nav>
      {view === "week" && <WeekView {...progress} back={back} />}
      {view === "month" && <MonthView {...progress} back={back} />}
      {view === "rewards" && <RewardShelf done={progress.done} />}
      <Accuracy tracks={accuracy} />
    </Page>
  );
}
