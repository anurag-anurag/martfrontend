/* global URL, fetch, Request, Response */
const BACKEND = "https://martbackend-bg2z.onrender.com";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    const matches = (prefix) =>
      path === prefix || path.startsWith(prefix + "/");

    // Preserve existing frontend media files.
    if (matches("/media")) {
      const asset = await env.ASSETS.fetch(request);
      const type = asset.headers.get("content-type") || "";

      if (
        asset.status === 304 ||
        (asset.ok && !type.includes("text/html"))
      ) {
        return asset;
      }
    }

    // Forward backend requests to Render.
    if (
      matches("/api") ||
      matches("/uploads") ||
      matches("/socket.io") ||
      matches("/media")
    ) {
      const target = new URL(BACKEND);
      target.pathname = url.pathname;
      target.search = url.search;

      try {
        return await fetch(
          new Request(target.toString(), request),
          {
            redirect: "manual",
            cf: { cacheTtl: 0 }
          }
        );
      } catch {
        return new Response(
          JSON.stringify({
            error: "Backend service unavailable"
          }),
          {
            status: 502,
            headers: {
              "Content-Type": "application/json",
              "Cache-Control": "no-store"
            }
          }
        );
      }
    }

    // Serve frontend assets normally.
    return env.ASSETS.fetch(request);
  }
};
