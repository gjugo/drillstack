import type { Metadata } from "next";

import { QuizScreen } from "../quiz-screen";

export const metadata: Metadata = { title: "Mixed practice" };

export default function MixPage() {
  return <QuizScreen kind="mix" />;
}
