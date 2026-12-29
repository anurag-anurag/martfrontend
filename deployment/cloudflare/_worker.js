/* global HTMLRewriter */
const backendPath = /^\/(?:api|uploads|socket\.io)(?:\/|$)/;
const buildRenderOrigin = '';
const storeOrigin = 'https://surya-store.pages.dev';
const storeName = 'Surya General Store';

function unavailable(status) {
  return Response.json({ message: 'The store backend is temporarily unavailable.' }, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

function renderOrigin(env) {
  try {
    const url = new URL(buildRenderOrigin || env.RENDER_ORIGIN);
    if (url.protocol === 'https:' && url.hostname.endsWith('.onrender.com') &&
      !url.username && !url.password && !url.port && url.pathname === '/' &&
      !url.search && !url.hash) return url;
  } catch { /* A missing origin is handled as temporary downtime. */ }
  return null;
}

async function catalogueRequest(upstream, path) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const request = new Request(new URL('/api/v1/catalog/products' + path, upstream), {
      headers: { Accept: 'application/json', 'X-Store-Portal': 'customer' },
      signal: controller.signal,
    });
    const response = await fetch(request, { cache: 'no-store', redirect: 'manual' });
    return { status: response.status, data: response.ok ? await response.json() : null };
  } finally {
    clearTimeout(timer);
  }
}

function productError(request, status) {
  const title = status === 404 ? 'Product not found' : 'Product temporarily unavailable';
  const retry = status === 503 ? '<p><a href="">Try again</a></p>' : '';
  const body = '<!doctype html><html lang="en"><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + title + ' | ' + storeName + '</title><main><h1>' + title +
    '</h1>' + retry + '<p><a href="/">Back to Surya General Store</a></p></main></html>';
  return new Response(request.method === 'HEAD' ? null : body, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
      ...(status === 404 && { 'X-Robots-Tag': 'noindex' }),
      ...(status === 503 && { 'Retry-After': '60' }),
    },
  });
}

async function productPage(request, env, upstream, incoming) {
  const match = incoming.pathname.match(/^\/products\/([a-f\d]{24})\/?$/i);
  if (!match || !upstream) return productError(request, match ? 503 : 404);
  const id = match[1].toLowerCase();
  const path = '/products/' + id;
  if (incoming.pathname !== path) {
    return Response.redirect(new URL(path + incoming.search, incoming.origin), 308);
  }

  let product;
  try {
    const { status, data } = await catalogueRequest(upstream, '/' + id);
    if (status === 404) return productError(request, 404);
    if (status !== 401 && status !== 403) {
      product = data;
      if (product?._id !== id || typeof product.name !== 'string' || !product.name.trim()) {
        return productError(request, 503);
      }
    }
  } catch {
    return productError(request, 503);
  }

  const asset = await env.ASSETS.fetch(new Request(new URL('/', incoming.origin)));
  if (!asset.ok) return productError(request, 503);
  const headers = new Headers(asset.headers);
  for (const name of ['Content-Length', 'ETag', 'Last-Modified']) headers.delete(name);
  headers.set('Cache-Control', 'no-store');
  if (!product) headers.set('X-Robots-Tag', 'noindex');
  if (request.method === 'HEAD') return new Response(null, { headers });

  const name = product?.name || 'Product details';
  const details = product?.description?.replace(/\s+/g, ' ').trim() || '';
  const title = name + ' | ' + storeName;
  const description = details ? details.slice(0, 175) : 'View ' + name + ' at ' + storeName + '.';
  const canonical = new URL(path, storeOrigin).href;
  const photo = product?.images?.find(image => typeof image === 'string' && /^\/(?:uploads|media)\//.test(image));
  const setContent = value => ({ element: element => element.setAttribute('content', value) });
  const rewriter = new HTMLRewriter()
    .on('title', { element: element => element.setInnerContent(title) })
    .on('link[rel="canonical"]', { element: element => element.setAttribute('href', canonical) })
    .on('meta[name="description"]', setContent(description))
    .on('meta[property="og:title"]', setContent(title))
    .on('meta[property="og:description"]', setContent(description))
    .on('meta[property="og:url"]', setContent(canonical))
    .on('meta[property="og:image"]', setContent(new URL(photo || '/media/surya-icon-512.png', storeOrigin).href))
    .on('#store-structured-data', { element: element => element.remove() });
  if (product) {
    rewriter.on('#startup-splash h1', { element: element => element.setInnerContent(name) })
      .on('#startup-splash noscript p', { element: element => element.setInnerContent(details || description) });
  }
  return rewriter.transform(new Response(asset.body, { headers }));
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
    if (/^\/products(?:\/|$)/.test(incoming.pathname)) {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
      }
      return productPage(request, env, renderOrigin(env), incoming);
    }
    if (!backendPath.test(incoming.pathname)) return env.ASSETS.fetch(request);

    const upstream = renderOrigin(env);
    if (!upstream) return unavailable(503);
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
