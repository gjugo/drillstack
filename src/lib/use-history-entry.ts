import { useEffect, useRef, useState } from "react";

/**
 * A window that fills the phone is left with the Back button there, so it is an
 * entry of its own in the history. Every way to close it goes back in the history.
 */
export function useHistoryEntry() {
  const [isOpen, setIsOpen] = useState(false);
  const isLeaving = useRef(false);
  useEffect(() => {
    if (!isOpen) return;
    const onPopState = () => setIsOpen(false);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [isOpen]);

  function open() {
    isLeaving.current = false;
    window.history.pushState(null, "");
    setIsOpen(true);
  }

  /** Only once: a second Escape would leave the page. */
  function close() {
    if (isLeaving.current) return;
    isLeaving.current = true;
    window.history.back();
  }

  return { isOpen, open, close };
}
