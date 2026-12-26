"use client";

import { useEffect, useRef, useState } from "react";

type Turnstile = {
  render: (
    box: HTMLElement,
    options: {
      sitekey: string;
      size: "flexible";
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": () => boolean;
    },
  ) => string;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const address = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<Turnstile> | undefined;

/** Loads the script of Cloudflare once, and only on pages that need it. */
const load = () =>
  (loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = Object.assign(document.createElement("script"), { src: address, async: true });
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile did not start.")));
    script.onerror = () => reject(new Error("Turnstile could not be loaded."));
    document.head.append(script);
  }).catch((error) => {
    loading = undefined; // the next try loads it again
    throw error;
  }));

function Widget({ siteKey, onToken }: { siteKey: string; onToken: (token: string | undefined) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let id: string | undefined;
    let isGone = false;
    const fail = () => {
      onToken(undefined);
      setFailed(true);
      return true; // handled, so Cloudflare does not write to the console
    };
    load().then((turnstile) => {
      if (isGone || !box.current) return;
      id = turnstile.render(box.current, {
        sitekey: siteKey,
        size: "flexible",
        callback: (token) => {
          setFailed(false);
          onToken(token);
        },
        "expired-callback": () => onToken(undefined),
        "error-callback": fail,
      });
    }, () => !isGone && fail());
    return () => {
      isGone = true;
      if (id) window.turnstile?.remove(id);
      onToken(undefined); // nobody would notice any more when this proof expires
    };
  }, [siteKey, onToken]);
  return (
    <div>
      <div ref={box} />
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          The check that you are a person did not work. Load the page again, or switch off a blocker for this page.
        </p>
      )}
    </div>
  );
}

/**
 * Asks Cloudflare whether a person is at work here. Without a key, as on a
 * developer's computer, there is no check and everything is ready at once.
 */
export function useHumanCheck(siteKey: string | undefined) {
  const [token, setToken] = useState<string>();
  const [round, setRound] = useState(0);
  return {
    isReady: !siteKey || Boolean(token),
    widget: siteKey ? <Widget key={round} siteKey={siteKey} onToken={setToken} /> : null,
    /** The headers for one request. A proof works only once, so the next check begins. */
    spend(): Record<string, string> {
      if (!token) return {};
      setToken(undefined);
      setRound((n) => n + 1);
      return { "x-captcha-response": token };
    },
  };
}
