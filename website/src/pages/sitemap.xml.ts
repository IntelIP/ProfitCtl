import type { APIRoute } from "astro";

export const GET: APIRoute = ({ site }) => {
  const lastmod = "2026-12-28";
  const urls = ["/", "/docs/", "/privacy/", "/terms/", "/licenses/"]
    .map((path) => `<url><loc>${new URL(path, site).href.replaceAll("&", "&amp;")}</loc><lastmod>${lastmod}</lastmod></url>`)
    .join("");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>\n`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } },
  );
};
