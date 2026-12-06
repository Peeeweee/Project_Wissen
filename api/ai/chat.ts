import { runAiChat, type ChatPayload } from '../_lib/aiEngine.js';
import { checkRateLimit, getClientIpFromHeaders } from '../_lib/rateLimit.js';

export const config = {
  runtime: 'edge',
};

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const ip = getClientIpFromHeaders(req.headers);
  const rl = checkRateLimit({ key: `chat:${ip}`, limit: 45, windowMs: 60_000 });
  if (!rl.allowed) {
    return new Response(
      JSON.stringify({ error: 'Rate limit reached. Please retry in a few seconds.' }),
      {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          'Retry-After': String(rl.retryAfterSeconds),
        },
      }
    );
  }

  try {
    const payload = (await req.json()) as ChatPayload;
    const env = (globalThis as { process?: { env?: Record<string, string | undefined> } })
      .process?.env || {};
    const origin = req.headers.get('origin') || 'https://wissen.vercel.app';

    const result = await runAiChat(payload, env, origin);

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'AI service error',
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
