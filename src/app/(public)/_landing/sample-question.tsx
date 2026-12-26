"use client";

import { useState } from "react";

import { AnswerOption } from "@/components/quiz/answer-option";
import { nextCard, type Card } from "@/domain/questions";
import { cn } from "@/lib/utils";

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

/** 14 weeks of 7 days, enough for the longer path. */
const calendar = Array.from({ length: 98 }, (_, day) => day);

/** The days of the calendar on which the question is asked, with the wait before each and its place in the order. */
function dueDays(path: number[]) {
  let day = 0;
  return new Map(path.map((wait, nth) => [(day += wait), { wait, nth }]));
}
const due = { right: dueDays(paths.right), wrong: dueDays(paths.wrong) };

export function SampleQuestion() {
  const [picked, setPicked] = useState<number>();
  const isWrong = picked !== undefined && picked !== right;
  const path = isWrong ? "wrong" : "right";
  return (
    <div className="grid gap-x-(--cell) gap-y-12 [--section:white] lg:grid-cols-[minmax(0,1fr)_calc(var(--cell)*14)]">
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
              onBand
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
        <div className="mt-4 flex gap-4 md:block">
          <div aria-hidden className="grid w-max grid-cols-7 border-r border-b border-white/40 md:grid-flow-col md:grid-cols-none md:grid-rows-7">
            {calendar.map((day) => {
              const visit = due[path].get(day);
              return (
                <span
                  key={day}
                  className={cn(
                    "grid size-(--cell) place-items-center border-t border-l border-white/40 text-sm font-extrabold tabular-nums md:text-[length:calc(var(--cell)*0.4)]",
                    day === 0 && "bg-gold text-ink",
                  )}
                >
                  {visit && (
                    // Another key for another answer, so that the days light up again, one after the other.
                    <span
                      key={picked}
                      className={cn(
                        "grid size-full place-items-center bg-white text-band",
                        picked !== undefined && "animate-appear duration-300",
                      )}
                      style={{ animationDelay: `${visit.nth * 70}ms` }}
                    >
                      {visit.wait}
                    </span>
                  )}
                </span>
              );
            })}
          </div>
          <ol className="flex flex-col gap-x-6 gap-y-2 leading-tight font-bold whitespace-nowrap tabular-nums md:mt-4 md:flex-row md:text-lg">
            {paths[path].map((days, i) => (
              <li key={i}>{days === 1 ? "Tomorrow" : `${days} days later`}</li>
            ))}
          </ol>
        </div>
        <p className="mt-5 max-w-[60ch] text-lg leading-normal">
          One square is a day, the yellow one is today. Each right answer makes the wait longer. A wrong one starts it again, so your time goes to what you don’t know yet.
        </p>
      </div>
    </div>
  );
}
