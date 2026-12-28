interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  CF_VERSION_METADATA?: { id: string };
}

const securityHeaders = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://openpanel.dev; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' https://openpanel.dev; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  "Content-Signal": "ai-train=yes, search=yes, ai-input=yes",
  "Content-Usage": "train-ai=y, search=y, ai-use=y",
  "No-Vary-Search": 'key-order, params=("utm_source" "utm_medium" "utm_campaign" "utm_content" "utm_term")',
};

function markdownAlternate(pathname: string) {
  if (pathname === "/" || pathname === "") return { file: "/index.md", canonical: "/" };
  if (pathname === "/docs" || pathname === "/docs/") return { file: "/docs.md", canonical: "/docs/" };
  return null;
}

function wantsMarkdown(request: Request) {
  return (request.headers.get("Accept") || "").includes("text/markdown");
}

function withSecurityHeaders(response: Response, request: Request) {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(securityHeaders)) headers.set(name, value);
  const path = new URL(request.url).pathname;
  const origin = new URL(request.url).origin;
  if (path === "/index.md") {
    headers.set("Link", `<${origin}/>; rel="canonical"`);
    headers.append("Link", `<${origin}/llms.txt>; rel="describedby"`);
  }
  if (path === "/docs.md" || path === "/docs/index.md") {
    headers.set("Link", `<${origin}/docs/>; rel="canonical"`);
    headers.append("Link", `<${origin}/llms.txt>; rel="describedby"`);
  }
  const alternate = markdownAlternate(path);
  if (alternate) {
    headers.set("Vary", "Accept");
    headers.set("Link", `<${origin}${alternate.file}>; rel="alternate"; type="text/markdown"`);
    headers.append("Link", `<${origin}/llms.txt>; rel="describedby"`);
    headers.append("Link", `<${origin}/sitemap.xml>; rel="sitemap"`);
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

async function markdownResponse(request: Request, env: Env, file: string, canonicalPath: string) {
  const origin = new URL(request.url).origin;
  const asset = await env.ASSETS.fetch(new Request(new URL(file, origin), { method: "GET", headers: request.headers }));
  const headers = new Headers(asset.headers);
  for (const [name, value] of Object.entries(securityHeaders)) headers.set(name, value);
  headers.set("Content-Type", "text/markdown; charset=utf-8");
  headers.set("Vary", "Accept");
  headers.set("Link", `<${origin}${canonicalPath}>; rel="canonical"`);
  headers.append("Link", `<${origin}/llms.txt>; rel="describedby"`);
  return new Response(request.method === "HEAD" ? null : asset.body, {
    status: asset.status,
    statusText: asset.statusText,
    headers,
  });
}

export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") {
      return withSecurityHeaders(Response.json(
        { ok: true, version: env.CF_VERSION_METADATA?.id ?? null },
        { headers: { "cache-control": "no-store" } },
      ), request);
    }
    const alternate = markdownAlternate(url.pathname);
    if ((request.method === "GET" || request.method === "HEAD") && alternate && wantsMarkdown(request)) {
      return markdownResponse(request, env, alternate.file, alternate.canonical);
    }
    if ((request.method === "GET" || request.method === "HEAD") && ["/404", "/404/", "/404.html"].includes(url.pathname)) {
      const missing = await env.ASSETS.fetch(new Request(new URL("/404.html", url.origin), { method: "GET" }));
      return withSecurityHeaders(new Response(request.method === "HEAD" ? null : missing.body, {
        status: 404,
        statusText: "Not Found",
        headers: missing.headers,
      }), request);
    }
    return withSecurityHeaders(await env.ASSETS.fetch(request), request);
  },
};
