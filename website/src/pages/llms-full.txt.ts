import type { APIRoute } from "astro";
import { docsMarkdown, homeMarkdown, text } from "../lib/markdown";

export const GET: APIRoute = () => text(`${homeMarkdown()}\n---\n\n${docsMarkdown()}`);
