import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { getServerKey } from './aiEngine.js';

export type VoxaVoiceId =
  | 'Rosa'
  | 'James'
  | 'Blessica'
  | 'Angelo'
  | 'Zephyr'
  | 'Aoede'
  | 'Puck'
  | 'Fenrir'
  | 'Kore'
  | 'Natasha';

const EDGE_VOICE_MAP: Record<VoxaVoiceId, string> = {
  Rosa: 'en-PH-RosaNeural',         // Authentic Philippine English / Taglish female
  James: 'en-PH-JamesNeural',       // Authentic Philippine English / Taglish male
  Angelo: 'fil-PH-AngeloNeural',    // Native Filipino/Tagalog male (~1.5s)
  Blessica: 'fil-PH-BlessicaNeural', // Native Filipino/Tagalog female
  Zephyr: 'en-US-JennyNeural',      // ~660ms ultra-fast, warm & lively US female
  Aoede: 'en-US-AriaNeural',        // ~950ms expressive US female
  Puck: 'en-US-GuyNeural',          // witty, relaxed US male
  Fenrir: 'en-US-EricNeural',       // ~800ms energetic US male
  Kore: 'en-GB-SoniaNeural',        // crisp British female
  Natasha: 'en-AU-NatashaNeural',   // ~780ms breezy Australian female
};

const PH_VOICES = new Set<VoxaVoiceId>(['Rosa', 'James', 'Angelo', 'Blessica']);

const ORPHEUS_VOICE_MAP: Record<VoxaVoiceId, string> = {
  Rosa: 'tara',
  James: 'leo',
  Zephyr: 'tara', // Super lively, expressive female
  Blessica: 'mia', // Warm, expressive female
  Angelo: 'leo', // Upbeat, natural young male
  Aoede: 'zoe', // Bubbly, cheerful female
  Puck: 'zac', // Chill, witty male
  Fenrir: 'dan', // Bold, energetic hype coach
  Kore: 'leah', // Crisp, confident female
  Natasha: 'jess', // Friendly, breezy female
};

// Track if Groq Orpheus returned model_terms_required in this warm serverless instance
// so we don't waste 400ms retrying it on every single call until terms are accepted!
let orpheusTermsBlockedUntil = 0;

function sanitizeForSpeech(text: string): string {
  return text
    // Strip emojis & pictographs so SSML never chokes on surrogate pairs
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}]/gu, ' ')
    // Normalize curly apostrophes to straight apostrophes so contractions stay natural ("don't", "it's")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[<>&"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 900);
}

/**
 * SSRF guard for optional Kaggle/custom TTS worker URLs.
 * Only permits public HTTPS origins without credentials or private/loopback hosts.
 */
export function validateSafeTtsUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;

    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host === '::1' ||
      host === '[::1]' ||
      host.startsWith('fe80:') ||
      host.startsWith('fc') ||
      host.startsWith('fd')
    ) {
      return null;
    }

    // Block raw IPv4 private/loopback/link-local/metadata ranges
    const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4) {
      const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
      if (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        (a === 100 && b >= 64 && b <= 127)
      ) {
        return null;
      }
    }

    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

/**
 * Ultra-fast (~300-500ms) Expressive Neural TTS via Groq Orpheus (canopyai/Orpheus-TTS).
 * Zero browser download, studio-quality lively human voices.
 */
async function tryGroqOrpheus(params: {
  text: string;
  voiceKey: VoxaVoiceId;
  env: Record<string, string | undefined>;
}): Promise<{ buffer: Buffer; contentType: string; engine: string } | null> {
  if (Date.now() < orpheusTermsBlockedUntil) return null;
  const groqKey = getServerKey('groq', params.env);
  if (!groqKey) return null;

  const orpheusVoice = ORPHEUS_VOICE_MAP[params.voiceKey] || 'tara';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch('https://api.groq.com/openai/v1/audio/speech', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: 'canopylabs/orpheus-v1-english',
        voice: orpheusVoice,
        input: params.text.slice(0, 500),
        response_format: 'wav',
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      if (/model_terms_required|terms acceptance/i.test(errText)) {
        // Cache for 1 hour so subsequent calls skip straight to Edge TTS with 0ms penalty
        orpheusTermsBlockedUntil = Date.now() + 3_600_000;
      }
      return null;
    }

    const arr = await res.arrayBuffer();
    if (arr.byteLength < 500) return null;
    return {
      buffer: Buffer.from(arr),
      contentType: 'audio/wav',
      engine: `groq-orpheus:${orpheusVoice}`,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Primary TTS Router:
 * 1. Optional Kaggle Kokoro-82M GPU (if KAGGLE_TTS_URL set)
 * 2. Groq Orpheus TTS (~350ms, 20x faster! Auto-activates the instant Groq terms are accepted)
 * 3. Unlimited Microsoft Edge Neural Voices (warm fallback)
 */
export async function synthesizeBestNeuralSpeech(params: {
  text: string;
  voice?: string;
  styleDirection?: string;
  rate?: number;
  pitch?: number;
  kaggleTtsUrl?: string;
  env: Record<string, string | undefined>;
}): Promise<{ buffer: Buffer; contentType: string; engine: string }> {
  const cleanText = sanitizeForSpeech(params.text);
  const voiceKey = (
    params.voice && params.voice in EDGE_VOICE_MAP ? params.voice : 'Zephyr'
  ) as VoxaVoiceId;

  // 1. Optional Kaggle GPU Worker (SSRF-validated HTTPS origin only)
  const rawKaggleUrl = (
    params.kaggleTtsUrl ||
    params.env.KAGGLE_TTS_URL ||
    ''
  ).trim();
  const kaggleUrl = rawKaggleUrl ? validateSafeTtsUrl(rawKaggleUrl) : null;
  if (kaggleUrl) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const r = await fetch(`${kaggleUrl}/tts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: cleanText,
          voice: voiceKey,
          rate: params.rate ?? 1.08,
        }),
        signal: controller.signal,
      });
      if (r.ok) {
        const arr = await r.arrayBuffer();
        if (arr.byteLength > 200) {
          return {
            buffer: Buffer.from(arr),
            contentType: r.headers.get('content-type') || 'audio/wav',
            engine: `kaggle-kokoro:${voiceKey}`,
          };
        }
      }
    } catch {
      // fall through
    } finally {
      clearTimeout(timer);
    }
  }

  // 2. Groq Orpheus TTS (~350ms on Groq LPU) — English voices only so PH Tagalog/Taglish voices keep their authentic Filipino accent!
  if (!PH_VOICES.has(voiceKey)) {
    const orpheus = await tryGroqOrpheus({
      text: cleanText,
      voiceKey,
      env: params.env,
    });
    if (orpheus) return orpheus;
  }

  // 3. Microsoft Edge Neural Voices fallback (with automatic fast retry on JennyNeural)
  const edgeVoice = EDGE_VOICE_MAP[voiceKey];
  const ratePct = Math.round(((params.rate ?? 1.08) - 1) * 100);
  const rateStr = `${ratePct >= 0 ? '+' : ''}${Math.max(-25, Math.min(35, ratePct))}%`;
  const pitchHz = Math.round(((params.pitch ?? 1.0) - 1) * 35);
  const pitchStr = `${pitchHz >= 0 ? '+' : ''}${Math.max(-15, Math.min(15, pitchHz))}Hz`;

  const runEdgeSynthesis = async (targetVoice: string, useProsody: boolean) => {
    const tts = new MsEdgeTTS();
    try {
      await tts.setMetadata(
        targetVoice,
        OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
      );

      const { audioStream } = tts.toStream(
        cleanText,
        useProsody ? { rate: rateStr, pitch: pitchStr } : { rate: rateStr }
      );

      const chunks: Buffer[] = [];
      for await (const chunk of audioStream) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }

      const buffer = Buffer.concat(chunks);
      if (buffer.length < 100) {
        throw new Error('Empty audio from Edge Neural TTS');
      }

      return { buffer, contentType: 'audio/mpeg', engine: `edge:${targetVoice}` };
    } finally {
      try {
        tts.close();
      } catch {
        // ignore
      }
    }
  };

  try {
    return await runEdgeSynthesis(edgeVoice, true);
  } catch {
    // Retry once with ultra-reliable en-US-JennyNeural without custom pitch
    return await runEdgeSynthesis('en-US-JennyNeural', false);
  }
}
