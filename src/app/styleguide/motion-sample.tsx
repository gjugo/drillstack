"use client";

import { useState } from "react";

import { StepsBar } from "@/components/progress/steps-bar";
import { AnswerOption } from "@/components/quiz/answer-option";
import { Button } from "@/components/ui/button";

/** An answer, as often as you like: the step fills, the check and the cross are drawn. */
export function MotionSample() {
  const [isAnswered, setIsAnswered] = useState(false);
  return (
    <>
      <div className="text-section">
        <StepsBar done={isAnswered ? 4 : 3} total={10} />
      </div>
      <div className="flex flex-col gap-2">
        <AnswerOption number={1} text="The wrong one" state={isAnswered ? "wrong" : "open"} disabled />
        <AnswerOption number={2} text="The right one" state={isAnswered ? "right" : "open"} disabled />
      </div>
      <Button variant="section" className="self-start" onClick={() => setIsAnswered(!isAnswered)}>
        {isAnswered ? "Take it back" : "Answer"}
      </Button>
    </>
  );
}
