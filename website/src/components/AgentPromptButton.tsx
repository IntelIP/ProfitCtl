import { CheckIcon } from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { trackAction } from "@/scripts/analytics";

type Props = { prompt: string; label?: string; className?: string; primary?: boolean };

const agents: { name: string; mark: ReactNode }[] = [
  {
    name: "Claude",
    mark: (
      <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
        <path d="M12 1.5c.5 3.6 1.2 5.6 2.4 6.8 1.2 1.2 3.2 1.9 6.8 2.4v2.6c-3.6.5-5.6 1.2-6.8 2.4-1.2 1.2-1.9 3.2-2.4 6.8h-2.6c-.5-3.6-1.2-5.6-2.4-6.8-1.2-1.2-3.2-1.9-6.8-2.4v-2.6c3.6-.5 5.6-1.2 6.8-2.4 1.2-1.2 1.9-3.2 2.4-6.8H12Z" />
      </svg>
    ),
  },
  {
    name: "Codex",
    mark: (
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3.2 19.6 7.6v8.8L12 20.8 4.4 16.4V7.6L12 3.2Z" />
        <path d="m9.5 9.5 2.5 2.5-2.5 2.5M13.5 14.5H16" />
      </svg>
    ),
  },
  {
    name: "Cursor",
    mark: (
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 2.8 20 7.4v9.2L12 21.2 4 16.6V7.4L12 2.8Z" />
        <path d="M12 12 20 7.4M12 12v9.2M12 12 4 7.4" />
      </svg>
    ),
  },
  {
    name: "Grok",
    mark: (
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <path d="M4 19 15 8" />
        <path d="M9 5h10v10" />
        <path d="M19 5 11 13" />
      </svg>
    ),
  },
];

export default function AgentPromptButton({ prompt, label = "Set up ProfitCtl with your agent", className, primary = false }: Props) {
  const tipId = useId();
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2400);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setState("copied");
      trackAction("setup_prompt_copied");
    } catch {
      setState("failed");
    }
  }

  const tip = state === "copied" ? "Copied. Paste it into your agent." : state === "failed" ? "Copy failed. Open the docs to copy it." : "Copies a setup prompt for your AI coding tool";

  return (
    <div className={cn("dark group/prompt relative flex w-full max-w-full text-foreground shell-medium:inline-flex shell-medium:w-auto", className)}>
      <button
        type="button"
        onClick={copy}
        aria-describedby={tipId}
        data-primary-action={primary ? "" : undefined}
        className="inline-flex min-h-12 w-full max-w-full cursor-pointer items-center gap-3 rounded-full border bg-secondary py-2 pr-4 pl-5 text-left text-base font-medium text-foreground shadow-lg transition-colors duration-(--duration-fast) hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98] shell-medium:w-auto"
      >
        <span className="min-w-0 text-balance">{state === "copied" ? "Copied. Paste it into your agent" : label}</span>
        <span className="ml-auto hidden shrink-0 items-center gap-1.5 shell-medium:flex" aria-hidden="true">
          {state === "copied" ? <CheckIcon className="size-5 text-brand" /> : agents.map((agent) => <span key={agent.name}>{agent.mark}</span>)}
        </span>
        <span className="sr-only">Works with Claude, Codex, Cursor and Grok.</span>
      </button>
      <span
        id={tipId}
        role="tooltip"
        className="pointer-events-none absolute top-full left-1/2 z-30 mt-2 w-max max-w-xs -translate-x-1/2 rounded-lg border bg-popover px-3 py-2 text-center text-sm text-popover-foreground opacity-0 shadow-lg transition-opacity duration-(--duration-fast) group-hover/prompt:opacity-100 group-focus-within/prompt:opacity-100"
      >
        {tip}
      </span>
      <span className="sr-only" aria-live="polite">{state === "copied" ? "Setup prompt copied" : state === "failed" ? "Could not copy the setup prompt" : ""}</span>
    </div>
  );
}
