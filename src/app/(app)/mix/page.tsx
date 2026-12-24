import type { Metadata } from "next";

import { Page } from "@/components/page";

import { QuizScreen } from "../quiz-screen";

export const metadata: Metadata = { title: "Mixed practice" };

export default function MixPage() {
  return (
    <Page section="mix">
      <QuizScreen kind="mix" />
    </Page>
  );
}
