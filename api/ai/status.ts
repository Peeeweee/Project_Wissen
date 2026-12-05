import { getServerProvidersStatus } from '../_lib/aiEngine.js';

export const config = {
  runtime: 'edge',
};

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env || {};

  return new Response(
    JSON.stringify({
      ready: true,
      serverProviders: getServerProvidersStatus(env),
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    }
  );
}
