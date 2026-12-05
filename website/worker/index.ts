interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  CF_VERSION_METADATA?: { id: string };
}

export default {
  fetch(request: Request, env: Env) {
    if (request.method === "GET" && new URL(request.url).pathname === "/health") {
      return Response.json(
        { ok: true, version: env.CF_VERSION_METADATA?.id ?? null },
        { headers: { "cache-control": "no-store" } },
      );
    }
    return env.ASSETS.fetch(request);
  },
};
