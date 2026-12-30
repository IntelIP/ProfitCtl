import { CopyIcon } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { trackAction } from "@/scripts/analytics";

export default function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const reduce = useReducedMotion();

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
      trackAction("command_copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <Button variant="secondary" size="sm" onClick={copy} aria-label={state === "copied" ? "Copied" : label} className="min-w-24">
      <span className="grid size-4 place-items-center" aria-hidden="true">
        <AnimatePresence mode="wait" initial={false}>
          {state === "copied" ? (
            <motion.svg key="check" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" exit={{ opacity: 0 }}>
              <motion.path d="M4 12.5 9.5 18 20 6.5" initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduce ? 0 : 0.25, ease: "easeOut" }} />
            </motion.svg>
          ) : (
            <motion.span key="copy" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.1 }}>
              <CopyIcon />
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      <span aria-live="polite">{state === "copied" ? "Copied" : state === "failed" ? "Select text" : "Copy"}</span>
    </Button>
  );
}
