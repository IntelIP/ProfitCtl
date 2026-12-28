import type { APIRoute } from "astro";
import { docsMarkdown, text } from "../../lib/markdown";
import { site } from "../../lib/site";

export const GET: APIRoute = ({ site: astroSite }) =>
  text(docsMarkdown(), "text/markdown", new URL("/docs/", astroSite ?? site.origin).href);
