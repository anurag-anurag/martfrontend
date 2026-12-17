const backendPath = /^\/(?:api|uploads|socket\.io)(?:\/|$)/;
const buildRenderOrigin = '';

function unavailable(status) {
  return Response.json({ message: 'The store backend is temporarily unavailable.' }, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export default {
  async fetch(request, env) {
    const incoming = new URL(request.url);
    if (/^\/developer(?:\/|$)/.test(incoming.pathname)) {
      const asset = await env.ASSETS.fetch(new Request(new URL('/developer/', incoming.origin), { method: request.method }));
      const headers = new Headers(asset.headers);
      headers.set('Cache-Control', 'private, no-store, max-age=0');
      headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
      return new Response(asset.body, { status: asset.status, headers });
    }
    if (!backendPath.test(incoming.pathname)) return env.ASSETS.fetch(request);

    let upstream;
    try {
      upstream = new URL(buildRenderOrigin || env.RENDER_ORIGIN);
    } catch {
      return unavailable(503);
    }
    if (upstream.protocol !== 'https:' || !upstream.hostname.endsWith('.onrender.com') ||
      upstream.username || upstream.password || upstream.port || upstream.pathname !== '/' ||
      upstream.search || upstream.hash) return unavailable(503);

    upstream.pathname = incoming.pathname;
    upstream.search = incoming.search;
    const forwarded = new Request(upstream, request);
    for (const header of ['Host', 'Forwarded', 'X-Forwarded-For', 'X-Forwarded-Host', 'X-Forwarded-Proto']) {
      forwarded.headers.delete(header);
    }

    try {
      // Returning the upstream response directly preserves Set-Cookie, streams and WebSocket upgrades.
      const response = await fetch(forwarded, { cache: 'no-store', redirect: 'manual' });
      if (response.status >= 300 && response.status < 400 && response.headers.has('Location')) {
        return unavailable(502);
      }
      return response;
    } catch {
      return unavailable(502);
    }
  },
};
