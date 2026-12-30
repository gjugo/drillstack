import { useEffect, useState } from "react";

const format = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/** Counts up next to the suggested time. It is information, so nothing happens when the time is over. */
export function Timer({ seconds, read, minutes }: { seconds: number; /** Only while it runs. */ read?: () => number; minutes: number }) {
  const [now, setNow] = useState(seconds);
  useEffect(() => {
    if (!read) return;
    const interval = setInterval(() => setNow(read()), 1000);
    return () => clearInterval(interval);
  }, [read]);
  return (
    <p role="timer" aria-label="Time for this phase" className="tabular-nums">
      {format(read ? now : seconds)} / {minutes} min
    </p>
  );
}
