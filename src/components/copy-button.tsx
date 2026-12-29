"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/copy-text";

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [result, setResult] = useState<string>();
  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(undefined), 1800);
    return () => clearTimeout(timer);
  }, [result]);
  const Icon = result === "Copied" ? Check : Copy;
  return (
    <Button variant="ghost" onClick={async (e) => setResult((await copyText(text, e.currentTarget)) ? "Copied" : "Select it to copy")}>
      <Icon aria-hidden />
      <span aria-live="polite">{result ?? label}</span>
    </Button>
  );
}
