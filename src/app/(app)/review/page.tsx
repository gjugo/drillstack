import type { Metadata } from "next";

import { Page } from "@/components/page";

import { QuizScreen } from "../quiz-screen";

export const metadata: Metadata = { title: "Daily review" };

export default function ReviewPage() {
  return (
    <Page section="review">
      <QuizScreen kind="daily" />
    </Page>
  );
}
