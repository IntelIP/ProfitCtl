import type { APIRoute } from "astro";

export const GET: APIRoute = ({ site }) => {
  const lastmod = new Date().toISOString().slice(0, 10);
  const routes: Array<{ path: string; changefreq: string; priority: string }> = [
    { path: "/", changefreq: "weekly", priority: "1.0" },
    { path: "/docs/", changefreq: "weekly", priority: "0.8" },
  ];
  const urls = routes
    .map(
      (r) =>
        `<url><loc>${new URL(r.path, site).href.replaceAll("&", "&amp;")}</loc><lastmod>${lastmod}</lastmod><changefreq>${r.changefreq}</changefreq><priority>${r.priority}</priority></url>`,
    )
    .join("");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>\n`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } },
  );
};
