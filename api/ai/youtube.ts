import { checkRateLimit, getClientIpFromHeaders } from '../_lib/rateLimit.js';

export const config = {
  runtime: 'edge',
};

function extractYoutubeVideoId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = u.pathname.replace(/^\//, '').split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      if (
        (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') &&
        parts[1] &&
        /^[a-zA-Z0-9_-]{11}$/.test(parts[1])
      ) {
        return parts[1];
      }
    }
    return null;
  } catch {
    return null;
  }
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/\s+/g, ' ')
    .trim();
}

export async function fetchYoutubeTranscript(rawUrl: string): Promise<{
  videoId: string;
  title: string;
  content: string;
}> {
  const videoId = extractYoutubeVideoId(rawUrl);
  if (!videoId) {
    throw new Error('Please enter a valid YouTube video URL.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const watchRes = await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: controller.signal,
    });

    if (!watchRes.ok) {
      throw new Error(`Could not load YouTube video (HTTP ${watchRes.status}).`);
    }

    const html = await watchRes.text();
    const titleMatch = html.match(/<title>(.*?)<\/title>/i);
    const title = decodeHtmlEntities(
      (titleMatch?.[1] || 'YouTube Lecture').replace(/\s*-\s*YouTube$/i, '')
    );

    const tracksMatch = html.match(/"captionTracks":(\[[\s\S]*?\])/);
    if (!tracksMatch) {
      throw new Error(
        'No captions/transcript found on this YouTube video. Try a lecture with CC enabled or paste the transcript directly.'
      );
    }

    const tracks = JSON.parse(tracksMatch[1]) as Array<{
      baseUrl?: string;
      languageCode?: string;
    }>;

    const preferred =
      tracks.find((t) => t.languageCode?.startsWith('en')) ||
      tracks.find((t) => t.languageCode?.startsWith('fil') || t.languageCode?.startsWith('tl')) ||
      tracks[0];

    if (!preferred?.baseUrl) {
      throw new Error('No readable caption track available for this video.');
    }

    const capRes = await fetch(preferred.baseUrl, { signal: controller.signal });
    if (!capRes.ok) {
      throw new Error('Could not download video captions.');
    }

    const xml = await capRes.text();
    const segments: string[] = [];
    const regex = /<text[^>]*>([\s\S]*?)<\/text>/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(xml)) !== null) {
      const cleaned = decodeHtmlEntities(m[1].replace(/<[^>]+>/g, ' '));
      if (cleaned) segments.push(cleaned);
    }

    const content = segments.join(' ').replace(/\s+/g, ' ').trim();
    if (!content) {
      throw new Error('Transcript was empty for this video.');
    }

    return {
      videoId,
      title,
      content: content.slice(0, 35000),
    };
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const ip = getClientIpFromHeaders(req.headers);
  const rl = checkRateLimit({ key: `yt:${ip}`, limit: 15, windowMs: 60_000 });
  if (!rl.allowed) {
    return new Response(
      JSON.stringify({ error: 'Too many YouTube requests. Please wait a moment.' }),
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
    const body = (await req.json()) as { url?: string };
    if (!body?.url) {
      return new Response(JSON.stringify({ error: 'YouTube URL is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const result = await fetchYoutubeTranscript(body.url);
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Could not fetch YouTube transcript.',
      }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
