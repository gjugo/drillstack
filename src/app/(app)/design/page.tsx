import type { Metadata } from "next";

import { LessonsScreen } from "../lessons-screen";

export const metadata: Metadata = { title: "System design" };

export default function Page({ searchParams }: PageProps<"/design">) {
  return <LessonsScreen kind="design" searchParams={searchParams} />;
}
