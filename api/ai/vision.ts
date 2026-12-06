import { getServerKey } from '../_lib/aiEngine.js';
import { checkRateLimit, getClientIpFromHeaders } from '../_lib/rateLimit.js';

export const config = {
  runtime: 'edge',
};

const VISION_MODELS = ['gemini-3-flash-preview', 'gemini-3.1-flash-lite'];
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);
const MAX_BASE64_LENGTH = 8_000_000; // ~6MB image limit

export async function runVisionExtract(params: {
  imageBase64: string;
  mimeType: string;
  env: Record<string, string | undefined>;
}): Promise<{
  title: string;
  content: string;
  summary: string;
  keyTopics: string[];
}> {
  const apiKey = getServerKey('gemini', params.env);
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is required for photo note scanning.');
  }

  const prompt = `You are Wissen's study note scanner. Read all text, diagrams, formulas, and key points from this photo of study notes, slides, or a textbook page.

Return ONLY valid JSON (no markdown fences) matching this exact shape:
{
  "title": "Short descriptive title of the topic shown",
  "content": "Clean, organized study notes transcribed and structured from the image (all key facts, formulas, definitions)",
  "summary": "2-3 sentence high-yield exam summary",
  "keyTopics": ["Topic 1", "Topic 2", "Topic 3", "Topic 4"]
}`;

  let lastErr = 'Could not read image.';

  for (const model of VISION_MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                { text: prompt },
                {
                  inlineData: {
                    mimeType: params.mimeType || 'image/jpeg',
                    data: params.imageBase64,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        error?: { message?: string };
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      } | null;

      if (!res.ok) {
        lastErr = data?.error?.message || `Vision HTTP ${res.status}`;
        continue;
      }

      const raw =
        data?.candidates?.[0]?.content?.parts
          ?.map((p) => p.text || '')
          .join('')
          .trim() || '';

      if (!raw) continue;

      const cleaned = raw
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      let parsed: {
        title?: string;
        content?: string;
        summary?: string;
        keyTopics?: string[];
      };
      try {
        parsed = JSON.parse(cleaned);
      } catch {
        lastErr = `Malformed JSON from ${model}`;
        continue;
      }

      return {
        title: parsed.title || 'Scanned Study Notes',
        content: parsed.content || parsed.summary || 'Extracted study notes.',
        summary: parsed.summary || 'Photo notes ready for quizzing.',
        keyTopics:
          Array.isArray(parsed.keyTopics) && parsed.keyTopics.length > 0
            ? parsed.keyTopics
            : [parsed.title || 'Study Notes'],
      };
    } catch (err) {
      lastErr =
        err instanceof Error ? err.message : `Vision request timed out (${model})`;
      continue;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw new Error(lastErr);
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const ip = getClientIpFromHeaders(req.headers);
  const rl = checkRateLimit({ key: `vision:${ip}`, limit: 20, windowMs: 60_000 });
  if (!rl.allowed) {
    return new Response(
      JSON.stringify({ error: 'Too many scan requests. Please wait a moment.' }),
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
    const body = (await req.json()) as {
      imageBase64?: string;
      mimeType?: string;
    };

    if (!body?.imageBase64 || typeof body.imageBase64 !== 'string') {
      return new Response(JSON.stringify({ error: 'Image data is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (body.imageBase64.length > MAX_BASE64_LENGTH) {
      return new Response(
        JSON.stringify({ error: 'Image is too large. Please use a smaller photo.' }),
        {
          status: 413,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    const mimeType = (body.mimeType || 'image/jpeg').toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return new Response(
        JSON.stringify({ error: 'Unsupported image format. Use JPEG, PNG, or WebP.' }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    const env =
      (globalThis as { process?: { env?: Record<string, string | undefined> } })
        .process?.env || {};

    const result = await runVisionExtract({
      imageBase64: body.imageBase64,
      mimeType,
      env,
    });

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Vision scan failed',
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
