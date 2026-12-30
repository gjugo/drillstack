import type { Metadata } from "next";
import { Suspense } from "react";

import { PracticeList } from "@/components/practice/practice-list";
import { requireUser } from "@/lib/session";
import { getPractices } from "@/services/practice";

import { LessonsScreen } from "../lessons-screen";

export const metadata: Metadata = { title: "System design" };

export default function Page({ searchParams }: PageProps<"/design">) {
  return (
    <LessonsScreen kind="design" searchParams={searchParams}>
      <Suspense>
        <Practices />
      </Suspense>
    </LessonsScreen>
  );
}

const Practices = async () => <PracticeList items={await getPractices((await requireUser()).id)} />;
