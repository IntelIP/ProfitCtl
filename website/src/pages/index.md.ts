import type { APIRoute } from "astro";
import { homeMarkdown, text } from "../lib/markdown";
import { site } from "../lib/site";

export const GET: APIRoute = ({ site: astroSite }) =>
  text(homeMarkdown(), "text/markdown", new URL("/", astroSite ?? site.origin).href);
