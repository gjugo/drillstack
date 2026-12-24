import type { Metadata } from "next";

import { SectionPage } from "@/components/section-page";

import { QuizScreen } from "../quiz-screen";

export const metadata: Metadata = { title: "Mixed practice" };

export default function Page() {
  return (
    <SectionPage section="mix">
      <QuizScreen kind="mix" />
    </SectionPage>
  );
}
