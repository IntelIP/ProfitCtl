import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Teach the merger the contract's type roles so they are not mistaken for colors.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        "2xs", "display", "headline", "title", "body", "reading", "prose-chat", "label", "caption", "overline",
        "body-emphasized", "reading-emphasized", "prose-chat-emphasized", "label-emphasized", "caption-emphasized",
        "metric-lg", "metric-md", "metric-sm", "code", "code-sm", "display-fluid", "headline-fluid", "hero", "section",
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
