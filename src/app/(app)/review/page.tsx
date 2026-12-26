import type { Metadata } from "next";

import { QuizScreen } from "../quiz-screen";

export const metadata: Metadata = { title: "Daily review" };

export default function ReviewPage() {
  return <QuizScreen kind="daily" />;
}
