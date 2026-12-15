import { NextResponse } from 'next/server';

const cleanBackendEnv = process.env.BACKEND_URL
  ? process.env.BACKEND_URL.trim().replace(/\/+$/, '')
  : '';

const CANDIDATE_BACKENDS = Array.from(
  new Set(
    (process.env.NODE_ENV === 'production' && cleanBackendEnv
      ? [cleanBackendEnv]
      : [cleanBackendEnv, 'http://127.0.0.1:5050', 'http://127.0.0.1:5000']
    ).filter(Boolean)
  )
);

async function proxyRequest(request, context) {
  const params = await context.params;
  const pathSegments = params?.path || [];
  const search = request.nextUrl?.search || '';
  const pathSuffix = `/api/v1/${pathSegments.join('/')}${search}`;

  const headers = new Headers();
  for (const name of ['authorization', 'content-type', 'cookie', 'accept']) {
    const val = request.headers.get(name);
    if (val) headers.set(name, val);
  }

  const method = request.method;
  const hasBody = method !== 'GET' && method !== 'HEAD';
  const body = hasBody ? await request.arrayBuffer() : undefined;

  let wrongPortSeen = false;

  for (const origin of CANDIDATE_BACKENDS) {
    try {
      const upstream = await fetch(`${origin}${pathSuffix}`, {
        method,
        headers,
        body: hasBody && body && body.byteLength > 0 ? body : undefined,
        redirect: 'manual',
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
