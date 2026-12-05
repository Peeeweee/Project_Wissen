import { getServerKey } from '../_lib/aiEngine.js';

export const config = {
  runtime: 'edge',
};

const VISION_MODELS = ['gemini-3-flash-preview', 'gemini-3.1-flash-lite'];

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

  const prompt = `You are Wissavox's study note scanner. Read all text, diagrams, formulas, and key points from this photo of study notes, slides, or a textbook page.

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
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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
    const parsed = JSON.parse(cleaned) as {
      title?: string;
      content?: string;
      summary?: string;
      keyTopics?: string[];
    };

    return {
      title: parsed.title || 'Scanned Study Notes',
      content: parsed.content || parsed.summary || 'Extracted study notes.',
      summary: parsed.summary || 'Photo notes ready for quizzing.',
      keyTopics:
        Array.isArray(parsed.keyTopics) && parsed.keyTopics.length > 0
          ? parsed.keyTopics
          : [parsed.title || 'Study Notes'],
    };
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

  try {
    const body = (await req.json()) as {
      imageBase64?: string;
      mimeType?: string;
    };

    if (!body?.imageBase64) {
      return new Response(JSON.stringify({ error: 'Image data is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const env =
      (globalThis as { process?: { env?: Record<string, string | undefined> } })
        .process?.env || {};

    const result = await runVisionExtract({
      imageBase64: body.imageBase64,
      mimeType: body.mimeType || 'image/jpeg',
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
