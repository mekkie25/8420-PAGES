interface Env {
  PAYSTACK_SECRET_KEY?: string;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function hmacSha512Hex(secret: string, bodyText: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(bodyText));
  return Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function onRequestPost(context: {
  request: Request;
  env: Env;
}): Promise<Response> {
  const { request, env } = context;
  const secret = env.PAYSTACK_SECRET_KEY?.trim();
  if (!secret) {
    return new Response('Paystack secret key not configured', { status: 503 });
  }

  const sigHeader = (request.headers.get('x-paystack-signature') || '').trim().toLowerCase();
  const rawText = await request.text();
  if (!rawText || !sigHeader) {
    return new Response('Missing signature', { status: 400 });
  }

  const expected = (await hmacSha512Hex(secret, rawText)).toLowerCase();
  if (!constantTimeEqual(sigHeader, expected)) {
    return new Response('Invalid Paystack signature', { status: 401 });
  }

  // Signature verified cleanly — acknowledge Paystack immediately.
  return new Response('OK', { status: 200 });
}
