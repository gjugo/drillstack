import type { Metadata } from "next";
import Link from "next/link";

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
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold tracking-tight">Progress</h1>
      <dl className="grid grid-cols-3 gap-3">
        {figures.map(({ label, value }) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-3xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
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
    </main>
  );
}
