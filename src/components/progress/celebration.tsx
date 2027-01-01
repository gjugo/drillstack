"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { phrases, type PhraseKind } from "@/config/phrases";
import { sections, type SectionId } from "@/config/sections";
import type { NewReward } from "@/domain/rewards";
import { prefersLessMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { Celebration } from "@/services/progress";

import { BadgeArt, badgeName, MedalArt, TrophyArt } from "./art";

let lastPhrase = "";
/** A phrase that fits, never the same one twice in a row. */
export function pickPhrase(kind: PhraseKind) {
  const options = phrases[kind].filter((p) => p !== lastPhrase);
  return (lastPhrase = options[Math.floor(Math.random() * options.length)]);
}

const starColors = ["bg-gold", "bg-gold", "bg-band", "bg-success", "bg-design"];

/** Throws stars from the middle of an element. Nothing for users who prefer less motion. */
export function throwStars(from: Element | null, count: number, reach: number) {
  if (!from || prefersLessMotion()) return;
  const { left, top, width, height } = from.getBoundingClientRect();
  const layer = document.createElement("div");
  layer.className = "pointer-events-none fixed inset-0 z-50 overflow-hidden";
  layer.setAttribute("aria-hidden", "true");
  // The frame of the app is a container, and in some browsers `fixed` would then mean inside of it.
  layer.dataset.section = from.closest<HTMLElement>("[data-section]")?.dataset.section ?? "";
  document.body.append(layer);
  const flights = Array.from({ length: count }, (_, i) => {
    const star = document.createElement("i");
    star.className = `absolute size-4 [clip-path:polygon(50%_0,61%_35%,98%_35%,68%_57%,79%_91%,50%_70%,21%_91%,32%_57%,2%_35%,39%_35%)] ${starColors[i % starColors.length]}`;
    star.style.left = `${left + width / 2}px`;
    star.style.top = `${Math.min(top + height / 2, innerHeight - 60)}px`;
    layer.append(star);
    const angle = Math.random() * Math.PI * 2;
    const distance = reach * (0.35 + Math.random() * 0.65);
    const [x, y] = [Math.cos(angle) * distance, Math.sin(angle) * distance * 0.8 - reach * 0.25];
    const turn = (Math.random() - 0.5) * 540;
    return star.animate(
      [
        { transform: "scale(.2)", opacity: 1 },
        { transform: `translate(${x * 0.8}px, ${y}px) rotate(${turn * 0.6}deg) scale(1.1)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${x}px, ${y + reach * 0.7}px) rotate(${turn}deg) scale(.5)`, opacity: 0 },
      ],
      { duration: 700 + Math.random() * 700, easing: "cubic-bezier(.15,.7,.4,1)" },
    ).finished;
  });
  void Promise.allSettled(flights).then(() => layer.remove());
}

function describe(reward: NewReward) {
  const days = "fullDays" in reward ? `${reward.fullDays} full days` : "";
  switch (reward.kind) {
    case "badge":
      return { art: <BadgeFromCells weekday={reward.weekday} />, title: `${badgeName(reward.weekday)} badge!`, text: "A full day: everything there was to do." };
    case "medal":
      return { art: <MedalArt tier={reward.tier} className="size-28" />, title: `${reward.tier} medal!`, text: `${days} this week.` };
    case "trophy":
      return { art: <TrophyArt tier={reward.tier} className="size-28" />, title: `${reward.tier} trophy!`, text: `${days} this month.` };
  }
}

/** Where the cell of each part comes from, and its place in the badge. The last one lies in the middle. */
const ways: Record<SectionId, { from: string; to: string }> = {
  review: { from: "-84px 0", to: "-28px 0" },
  tutorial: { from: "0 -84px", to: "0 -28px" },
  mix: { from: "84px 0", to: "28px 0" },
  code: { from: "0 84px", to: "0 28px" },
  design: { from: "-84px -84px", to: "0 0" },
};

/** Five parts make a badge: their cells slide together, then the badge lands on them. */
const BadgeFromCells = ({ weekday }: { weekday: number }) => (
  <div className="relative grid size-28 place-items-center">
    {sections.map(({ id }, i) => (
      <span
        key={id}
        aria-hidden
        data-section={id}
        className="absolute size-7 animate-gather bg-band motion-reduce:hidden"
        style={{ "--from": ways[id].from, "--to": ways[id].to, animationDelay: `${i * 30}ms` } as React.CSSProperties}
      />
    ))}
    <BadgeArt weekday={weekday} className="size-28 animate-land" />
  </div>
);

/** The picture of a reward. It comes with stars, unless the user wants it quiet. A badge has an entrance of its own. */
function Prize({ quiet, hasEntrance, children }: { quiet: boolean; hasEntrance: boolean; children: React.ReactNode }) {
  const art = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!quiet) throwStars(art.current, 60, 360);
  }, [quiet]);
  return (
    <div ref={art} className={cn(!hasEntrance && "animate-in duration-350 ease-out fade-in-0 zoom-in-90")}>
      {children}
    </div>
  );
}

/**
 * Cheers when a section is finished, and shows the rewards of a full day one
 * after the other. Render `dialog` and call `celebrate` with the server's answer.
 */
export function useCelebration(quiet: boolean) {
  const [rewards, setRewards] = useState<NewReward[]>([]);
  const [phrase, setPhrase] = useState("");

  function celebrate(celebration: Celebration | null, from: Element | null) {
    if (!celebration) return;
    const { section, doneToday, available, wasFull, rewards } = celebration;
    if (rewards.length) {
      setPhrase(quiet ? "" : pickPhrase("fullDay"));
      setRewards(rewards);
      return;
    }
    const left = available - doneToday;
    toast.success(`${sections.find((s) => s.id === section)!.finished}!`, {
      description: `${doneToday} of ${available} for today${left === 1 && !wasFull ? ". Just one more for the badge!" : ""}${quiet ? "" : ` – ${pickPhrase(section)}`}`,
    });
    if (!quiet) throwStars(from, 36, 280);
  }

  const reward = rewards.at(0);
  const shown = reward && describe(reward);
  const next = () => setRewards((all) => all.slice(1));
  const dialog = (
    <Dialog open={Boolean(reward)} onOpenChange={(isOpen) => !isOpen && next()}>
      {shown && (
        <DialogContent className="justify-items-center text-center" showCloseButton={false}>
          <Prize key={rewards.length} quiet={quiet} hasEntrance={reward.kind === "badge"}>
            {shown.art}
          </Prize>
          <DialogTitle className="pr-0 text-3xl first-letter:uppercase">{shown.title}</DialogTitle>
          <DialogDescription>
            {shown.text} {reward.kind === "badge" && phrase}
          </DialogDescription>
          <Button size="lg" className="w-full" onClick={next}>{rewards.length > 1 ? "And there is more…" : "Great!"}</Button>
        </DialogContent>
      )}
    </Dialog>
  );
  return { celebrate, dialog, isCelebrating: Boolean(reward) };
}
