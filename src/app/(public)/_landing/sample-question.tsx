"use client";

import { useState } from "react";

import { AnswerOption } from "@/components/quiz/answer-option";
import { nextCard, type Card } from "@/domain/questions";

/** Written for this page. The real questions leave the server without their answers. */
const options = ["An error, until both copies agree", "The old value, for a moment", "Always the new value"];
const right = 1;

const start = "2026-01-01";

/** The waits until the next times a question is asked, from the rules of the app. */
function waits(isFirstRight: boolean) {
  const days: number[] = [];
  let card: Card | undefined;
  for (let isRight = isFirstRight; card?.box !== 5; isRight = true) {
    card = nextCard(card, isRight, start);
    days.push((Date.parse(card.dueOn!) - Date.parse(start)) / 86_400_000);
  }
  return days;
}
const paths = { right: waits(true), wrong: waits(false) };
const longest = Math.max(...paths.right);

export function SampleQuestion() {
  const [picked, setPicked] = useState<number>();
  const isWrong = picked !== undefined && picked !== right;
  return (
    <div className="grid gap-x-16 gap-y-12 [--section:white] lg:grid-cols-2">
      <div>
        <h3 className="max-w-[26em] text-xl leading-snug font-bold md:text-2xl">
          You write to the primary database and read from a replica right after. What can you get?
        </h3>
        <div className="mt-6 flex flex-col gap-1.5">
          {options.map((text, i) => (
            <AnswerOption
              key={text}
              number={i + 1}
              text={text}
              state={picked === undefined ? "open" : i === right ? "right" : i === picked ? "wrong" : "rest"}
              onClick={() => setPicked(i)}
              variant="band"
            />
          ))}
        </div>
        <p role="status" className="mt-5 min-h-[3em] max-w-[60ch] text-lg leading-normal">
          {picked === undefined
            ? "Pick an answer and see when the question comes back."
            : `${isWrong ? "Not today. It’ll be back tomorrow." : `Right. You’ll see it again in ${paths.right[0]} days.`} A replica copies the primary with a small delay. Read from the primary when you must see your own write.`}
        </p>
      </div>
      <div>
        <h3 className="text-xl leading-snug font-bold md:text-2xl">{isWrong ? "After a wrong answer" : "After a right answer"}</h3>
        <ol className="mt-6 flex flex-col gap-1.5">
          {paths[isWrong ? "wrong" : "right"].map((days, i) => (
            <li key={i} className="flex items-center gap-4">
              <span
                aria-hidden
                className="h-11 shrink-0 bg-white transition-[width] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                style={{ width: `calc((100% - 9rem) * ${days / longest} + 0.5rem)` }}
              />
              <span className="text-lg font-bold whitespace-nowrap tabular-nums">{days === 1 ? "Tomorrow" : `${days} days later`}</span>
            </li>
          ))}
        </ol>
        <p className="mt-5 max-w-[60ch] text-lg leading-normal">
          Each right answer makes the wait longer. A wrong one starts it again, so your time goes to what you don’t know yet.
        </p>
      </div>
    </div>
  );
}
