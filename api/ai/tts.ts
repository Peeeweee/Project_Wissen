import { synthesizeNeuralSpeech } from '../_lib/voiceEngine.js';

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

  try {
    const body = (await req.json()) as {
      text?: string;
      voice?: string;
      styleDirection?: string;
    };

    if (!body?.text?.trim()) {
      return new Response(JSON.stringify({ error: 'Text is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const env =
      (globalThis as { process?: { env?: Record<string, string | undefined> } })
        .process?.env || {};

    const wavBytes = await synthesizeNeuralSpeech({
      text: body.text,
      voice: body.voice,
      styleDirection: body.styleDirection,
      env,
    });

    return new Response(wavBytes.buffer as ArrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'audio/wav',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'TTS failed',
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
