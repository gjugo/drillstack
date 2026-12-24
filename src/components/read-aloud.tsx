"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";

const readable = "h1,h2,h3,h4,p,dt,dd,li,[data-read]";

function textsIn(area: Element) {
  return [...area.querySelectorAll(readable)]
    .filter((e) => !e.closest("[data-no-read]") && !e.querySelector(readable))
    .map((e) => (e.textContent ?? "").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/** Browsers stop in the middle of long texts, so each sentence is read on its own. */
const sentences = (text: string) => text.split(/(?<=[.!?:])\s+/);

const never = () => () => {};

/** Reads the selected text, or everything in the surrounding `data-read-area`. */
export function ReadAloud() {
  const isSupported = useSyncExternalStore(never, () => "speechSynthesis" in window, () => false);
  const [isReading, setIsReading] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const run = useRef(0);

  function stop() {
    run.current++;
    window.speechSynthesis?.cancel();
    setIsReading(false);
  }
  // Next.js only hides a page that is left, so the button would still say "Stop reading" on return.
  useEffect(
    () => () => {
      window.speechSynthesis?.cancel();
      setIsReading(false);
    },
    [],
  );

  function read() {
    stop();
    const selected = window.getSelection()?.toString().trim();
    const area = button.current?.closest("[data-read-area]");
    const texts = selected ? [selected] : area ? textsIn(area) : [];
    const parts = texts.flatMap(sentences).filter((s) => /[\p{L}\p{N}]/u.test(s));
    if (!parts.length) return;
    const current = run.current;
    parts.forEach((part, i) => {
      const utterance = new SpeechSynthesisUtterance(part);
      utterance.lang = "en-US";
      if (i === parts.length - 1)
        utterance.onend = utterance.onerror = () => {
          if (run.current === current) setIsReading(false);
        };
      window.speechSynthesis.speak(utterance);
    });
    setIsReading(true);
  }

  if (!isSupported) return null;
  const Icon = isReading ? VolumeX : Volume2;
  return (
    <Button
      ref={button}
      variant="ghost"
      title="Select text first to hear only that part"
      onPointerDown={(e) => e.preventDefault()} // keeps the selection
      onClick={isReading ? stop : read}
    >
      <Icon aria-hidden />
      {isReading ? "Stop reading" : "Read aloud"}
    </Button>
  );
}
