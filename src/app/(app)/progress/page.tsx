import type { Metadata } from "next";

import { LinkButton } from "@/components/link-button";
import { LinkTabs } from "@/components/link-tabs";
import { Page, PageTitle } from "@/components/page";
import { Figures } from "@/components/progress/figures";
import { requireUser } from "@/lib/session";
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
    <Page className="max-w-none">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle>Progress</PageTitle>
        <LinkButton href="/leaderboard" variant="outline">
          Leaderboard
        </LinkButton>
      </header>
      <Figures items={figures} size="xl" />
      <LinkTabs label="Period" items={views.map(({ id, label }) => ({ href: `/progress?view=${id}`, label, isCurrent: id === view }))} />
      <div className="grid gap-8 lg:grid-cols-[3fr_2fr] lg:gap-cell-2">
      {view === "week" && <WeekView {...progress} back={back} />}
      {view === "month" && <MonthView {...progress} back={back} />}
      {view === "rewards" && <RewardShelf done={progress.done} />}
      {view !== "rewards" && <Accuracy tracks={accuracy} />}
      </div>
    </Page>
  );
}
