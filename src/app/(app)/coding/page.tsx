import type { Metadata } from "next";

import { LessonsScreen } from "../lessons-screen";

export const metadata: Metadata = { title: "Practical coding" };

export default function Page({ searchParams }: PageProps<"/coding">) {
  return <LessonsScreen kind="code" searchParams={searchParams} />;
}
