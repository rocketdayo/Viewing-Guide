import { Env, jsonResponse } from './api/_shared';

const API_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'";

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, next } = context;
  const method = request.method.toUpperCase();

  if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
    const origin = request.headers.get('origin');
    if (origin) {
      let sameOrigin = false;
      try {
        sameOrigin = new URL(origin).origin === new URL(request.url).origin;
      } catch {
        sameOrigin = false;
      }
      if (!sameOrigin) {
        return jsonResponse({ success: false, error: 'Cross-origin request rejected' }, 403, {
          'cache-control': 'no-store',
        });
      }
    }
  }

  const pathname = new URL(request.url).pathname;
  const isPosterAsset = pathname.startsWith('/classposter/') || pathname.startsWith('/stageposter/');

  const response = await next();
  const headers = new Headers(response.headers);

  headers.set('x-content-type-options', 'nosniff');
  headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  headers.set('cross-origin-resource-policy', 'same-origin');
  if (isPosterAsset) {
    headers.set('x-frame-options', 'SAMEORIGIN');
    headers.set('content-security-policy', "default-src 'self'; frame-ancestors 'self'; object-src 'self'");
  } else {
    headers.set('x-frame-options', 'DENY');
    headers.set('content-security-policy', API_CSP);
  }
  if (!headers.has('cache-control')) {
    headers.set('cache-control', isPosterAsset ? 'public, max-age=60, stale-while-revalidate=300' : 'no-store');
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};
