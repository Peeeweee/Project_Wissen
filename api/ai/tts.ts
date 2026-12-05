import type { IncomingMessage, ServerResponse } from 'node:http';
import { synthesizeBestNeuralSpeech } from '../_lib/ttsNodeEngine.js';

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  // Vercel Node runtime may pre-parse req.body
  const preParsed = (req as unknown as { body?: unknown }).body;
  if (preParsed && typeof preParsed === 'object') {
    return preParsed as Record<string, unknown>;
  }
  if (typeof preParsed === 'string') {
    return JSON.parse(preParsed) as Record<string, unknown>;
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  try {
    const body = await readJsonBody(req);
    const text = typeof body.text === 'string' ? body.text.trim() : '';

    if (!text) {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Text is required' }));
      return;
    }

    const result = await synthesizeBestNeuralSpeech({
      text,
      voice: typeof body.voice === 'string' ? body.voice : 'Zephyr',
      styleDirection:
        typeof body.styleDirection === 'string' ? body.styleDirection : undefined,
      rate: typeof body.rate === 'number' ? body.rate : undefined,
      pitch: typeof body.pitch === 'number' ? body.pitch : undefined,
      kaggleTtsUrl:
        typeof body.kaggleTtsUrl === 'string' ? body.kaggleTtsUrl : undefined,
      env: process.env,
    });

    res.statusCode = 200;
    res.setHeader('Content-Type', result.contentType);
    res.setHeader('X-Voice-Engine', result.engine);
    res.setHeader('Cache-Control', 'no-store');
    res.end(result.buffer);
  } catch (err) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'TTS failed',
      })
    );
  }
}
