import type { Metadata } from "next";

import { LessonsScreen } from "../lessons-screen";

export const metadata: Metadata = { title: "System design" };

export default function Page() {
  return <LessonsScreen kind="design" />;
}
