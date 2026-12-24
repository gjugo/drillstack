import type { Metadata } from "next";

import { SectionPage } from "@/components/section-page";

import { QuizScreen } from "../quiz-screen";

export const metadata: Metadata = { title: "Daily review" };

export default function Page() {
  return (
    <SectionPage section="review">
      <QuizScreen kind="daily" />
    </SectionPage>
  );
}
