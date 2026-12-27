"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Heading } from "@/components/page";
import { StepsBar } from "@/components/progress/steps-bar";
import { ReadAloud } from "@/components/read-aloud";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { features } from "@/config/features";
import type { Walkthrough as WalkthroughData } from "@/content/explanation";
import { useHistoryEntry } from "@/lib/use-history-entry";
import { isTaken, scrollAreas } from "@/lib/use-page-keys";

import { ScreenContent } from "./screen-content";

const { label, icon: Icon } = features.walkthrough;

/** The button, and the screens one after the other above the page, which stays where it is. */
export function Walkthrough({ walkthrough }: { walkthrough: WalkthroughData }) {
  // The window opens outside the page and would lose the colour of its section.
  const [section, setSection] = useState<string>();
  const { isOpen, open, close } = useHistoryEntry();
  // Kept while the window is closed, so that it opens where the reader left it.
  const [index, setIndex] = useState(0);
  // It starts again on the next opening, not under the reader's finger while the window closes.
  const isRead = useRef(false);
  const title = useRef<HTMLHeadingElement>(null);
  return (
    <>
      <Button
        variant="outline"
        aria-haspopup="dialog"
        onClick={(e) => {
          setSection(e.currentTarget.closest<HTMLElement>("[data-section]")?.dataset.section);
          toast.dismiss(); // it would cover the title
          if (isRead.current) setIndex(0);
          isRead.current = false;
          open();
        }}
      >
        <Icon aria-hidden />
        {label}
      </Button>
      <Dialog open={isOpen} onOpenChange={(isOpen) => !isOpen && close()}>
        <DialogContent size="full" data-section={section} data-read-area initialFocus={title}>
          <Screens
            walkthrough={walkthrough}
            title={title}
            // A corrected walkthrough can have fewer screens than the one that was left.
            index={Math.min(index, walkthrough.screens.length - 1)}
            onChange={setIndex}
            onDone={() => {
              isRead.current = true;
              close();
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

type ScreensProps = {
  walkthrough: WalkthroughData;
  title: React.RefObject<HTMLHeadingElement | null>;
  index: number;
  onChange: (index: number) => void;
  onDone: () => void;
};

function Screens({ walkthrough: { screens, diagrams }, title, index, onChange, onDone }: ScreensProps) {
  const paper = useRef<HTMLDivElement>(null);
  const screen = screens[index];
  const isLast = index === screens.length - 1;

  const shown = useRef(index);
  useEffect(() => {
    if (shown.current === index) return;
    shown.current = index;
    paper.current?.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [index, title]);

  const show = (next: number) => onChange(Math.max(0, Math.min(next, screens.length - 1)));

  function onKeyDown(e: React.KeyboardEvent) {
    if (isTaken(e, scrollAreas)) return;
    // The title has the focus on every new screen, so Enter goes on from there.
    if (e.key === "ArrowRight" || (e.key === "Enter" && e.target === title.current)) show(index + 1);
    if (e.key === "ArrowLeft") show(index - 1);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col" onKeyDown={onKeyDown}>
      <header className="flex flex-col gap-2 px-5 pt-1 pb-2 short:flex-row short:items-center short:gap-4 short:pb-1" data-no-read>
        <DialogTitle className="sr-only">{label}</DialogTitle>
        <div className="flex min-h-11 items-center gap-2 pr-10 text-section short:order-last short:pr-9">
          <p className="flex-1 font-bold whitespace-nowrap tabular-nums" aria-live="polite">
            Screen {index + 1} of {screens.length}
          </p>
          <ReadAloud key={index} />
        </div>
        <div className="text-section short:flex-1">
          <StepsBar done={index + 1} total={screens.length} />
        </div>
      </header>
      <div ref={paper} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {/* Not the scroll area itself: that would squash code and pictures instead of scrolling. */}
        <div className="flex flex-col gap-5 px-5 pt-3 pb-8">
          <Heading ref={title} tabIndex={-1} className="text-balance outline-none">
            {screen.title}
          </Heading>
          {/* A new one each time, or code would start as far to the side as the last one was scrolled. */}
          <ScreenContent key={index} screen={screen} diagrams={diagrams} />
        </div>
      </div>
      <footer className="flex gap-3 border-t-2 border-foreground px-5 py-3 short:py-1" data-no-read>
        <Button variant="outline" size="lg" className="px-4 short:h-11" disabled={index === 0} onClick={() => show(index - 1)}>
          Back
        </Button>
        <Button variant="section" size="lg" className="flex-1 short:h-11" onClick={() => (isLast ? onDone() : show(index + 1))}>
          {isLast ? "Done" : "Next"}
        </Button>
      </footer>
    </div>
  );
}
