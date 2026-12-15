import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const cleanBackendEnv = process.env.BACKEND_URL
  ? process.env.BACKEND_URL.trim().replace(/\/+$/, '').replace(/\/api\/v1$/i, '')
  : '';

const CANDIDATE_BACKENDS = Array.from(
  new Set(
    (process.env.NODE_ENV === 'production' && cleanBackendEnv
      ? [cleanBackendEnv]
      : [cleanBackendEnv, 'http://127.0.0.1:5050', 'http://127.0.0.1:5000']
    ).filter(Boolean)
  )
);

function isSameServiceRedirect(fromUrl, toUrl) {
  try {
    const a = new URL(fromUrl);
    const b = new URL(toUrl, a);
    return a.hostname === b.hostname || b.hostname === `www.${a.hostname}` || a.hostname === `www.${b.hostname}`;
  } catch {
    return false;
  }
}

async function fetchWithSafeRedirects(initialUrl, init) {
  let currentUrl = initialUrl;
  let currentInit = { ...init, redirect: 'manual', cache: 'no-store' };

  for (let hop = 0; hop < 4; hop++) {
    const upstream = await fetch(currentUrl, currentInit);
    const isRedirect = [301, 302, 303, 307, 308].includes(upstream.status);
    const location = upstream.headers.get('location');

    if (!isRedirect || !location) {
      return upstream;
    }

    const nextUrl = new URL(location, currentUrl).toString();
    if (!isSameServiceRedirect(currentUrl, nextUrl)) {
      return upstream;
    }

    currentUrl = nextUrl;
    if (upstream.status === 303 || ((upstream.status === 301 || upstream.status === 302) && currentInit.method !== 'GET' && currentInit.method !== 'HEAD')) {
      currentInit = { ...currentInit, method: 'GET', body: undefined };
    }
  }

  return fetch(currentUrl, currentInit);
}

async function proxyRequest(request, context) {
  if (process.env.NODE_ENV === 'production' && !cleanBackendEnv) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'BACKEND_NOT_CONFIGURED',
          message: 'BACKEND_URL environment variable is not configured on the frontend deployment.',
        },
      },
      { status: 503 }
    );
  }

  const params = await context.params;
  const pathSegments = params?.path || [];
  const search = request.nextUrl?.search || '';
  const pathSuffix = `/api/v1/${pathSegments.join('/')}${search}`;

  const headers = new Headers();
  for (const name of ['authorization', 'content-type', 'cookie', 'accept']) {
    const val = request.headers.get(name);
    if (val) headers.set(name, val);
  }
  const authVal = headers.get('authorization');
  if (authVal) {
    headers.set('x-finsight-auth', authVal);
  }

  const method = request.method;
  const hasBody = method !== 'GET' && method !== 'HEAD';
  const body = hasBody ? await request.arrayBuffer() : undefined;

  let wrongPortSeen = false;

  for (const origin of CANDIDATE_BACKENDS) {
    try {
      const upstream = await fetchWithSafeRedirects(`${origin}${pathSuffix}`, {
        method,
        headers,
        body: hasBody && body && body.byteLength > 0 ? body : undefined,
      });

      const contentType = upstream.headers.get('content-type') || '';
      if (upstream.status === 404 && !contentType.includes('application/json')) {
        wrongPortSeen = true;
        continue;
      }

      const responseHeaders = new Headers();
      if (contentType) responseHeaders.set('content-type', contentType);
      const disposition = upstream.headers.get('content-disposition');
      if (disposition) responseHeaders.set('content-disposition', disposition);
      const location = upstream.headers.get('location');
      if (location) responseHeaders.set('location', location);

      const setCookies =
        typeof upstream.headers.getSetCookie === 'function'
          ? upstream.headers.getSetCookie()
          : upstream.headers.get('set-cookie')
          ? [upstream.headers.get('set-cookie')]
          : [];
      for (const cookie of setCookies) {
        responseHeaders.append('set-cookie', cookie);
      }

      const resBody = await upstream.arrayBuffer();
      return new NextResponse(resBody, {
        status: upstream.status,
        headers: responseHeaders,
      });
    } catch {
      // Try next candidate backend origin
    }
  }

  return NextResponse.json(
    {
      success: false,
      error: {
        code: wrongPortSeen ? 'WRONG_BACKEND_ON_PORT' : 'BACKEND_UNREACHABLE',
        message:
          'FinSight API server is not running on port 5050. Start the backend with "npm --prefix server run dev" or run "npm run dev" from the project root.',
      },
    },
    { status: 503 }
  );
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
export const OPTIONS = proxyRequest;
