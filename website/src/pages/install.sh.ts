import type { APIRoute } from "astro";
import installer from "../../../scripts/install.sh?raw";

/** The same installer the repository tests, on a short address. */
export const GET: APIRoute = () => new Response(installer, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
