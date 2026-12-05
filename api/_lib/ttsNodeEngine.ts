import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

export type VoxaVoiceId =
  | 'Zephyr'
  | 'Blessica'
  | 'Angelo'
  | 'Aoede'
  | 'Puck'
  | 'Fenrir'
  | 'Kore'
  | 'Natasha';

const EDGE_VOICE_MAP: Record<VoxaVoiceId, string> = {
  Zephyr: 'en-US-JennyNeural', // Educato Plumi-style: bright, lively US female
  Blessica: 'en-US-AvaMultilingualNeural', // Natural Multilingual HD Taglish/PH female
  Angelo: 'en-US-AndrewMultilingualNeural', // Natural Multilingual HD Taglish/PH male
  Aoede: 'en-US-EmmaMultilingualNeural', // Warm, bubbly Multilingual HD female
  Puck: 'en-US-BrianMultilingualNeural', // Smooth, chill Multilingual HD male
  Fenrir: 'en-US-GuyNeural', // Bold, energetic hype coach
  Kore: 'en-GB-SoniaNeural', // Crisp, sarcastic British coach
  Natasha: 'en-AU-NatashaNeural', // Chill, friendly Australian buddy
};

function sanitizeForSpeech(text: string): string {
  return text
    .replace(/[<>&"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1200);
}

/**
 * Direct, fast, unlimited Microsoft Edge Neural Voices (Azure Neural TTS).
 * Zero wasted 400 retries; supports optional KAGGLE_TTS_URL if configured later.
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

  // Keep native Filipino/Taglish voices on fil-PH Edge Neural Voices for authentic PH accent;
  // route English studio voices to Kaggle Kokoro-82M GPU worker when configured!
  const isFilipinoVoice = voiceKey === 'Blessica' || voiceKey === 'Angelo';
  const kaggleUrl = (
    params.kaggleTtsUrl ||
    params.env.KAGGLE_TTS_URL ||
    ''
  ).trim();

  if (kaggleUrl && !isFilipinoVoice) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const r = await fetch(`${kaggleUrl.replace(/\/+$/, '')}/tts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: cleanText,
          voice: voiceKey,
          rate: params.rate ?? 1.05,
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
      // Seamless 0ms fallback to Edge Neural Voices if Kaggle session is off
    } finally {
      clearTimeout(timer);
    }
  }

  const edgeVoice = EDGE_VOICE_MAP[voiceKey];

  const ratePct = Math.round(((params.rate ?? 1.08) - 1) * 100);
  const rateStr = `${ratePct >= 0 ? '+' : ''}${Math.max(-25, Math.min(35, ratePct))}%`;
  const pitchHz = Math.round(((params.pitch ?? 1.0) - 1) * 35);
  const pitchStr = `${pitchHz >= 0 ? '+' : ''}${Math.max(-15, Math.min(15, pitchHz))}Hz`;

  // Use lightweight 24kHz 48kbps MP3 + tight socket lifecycle for fastest serverless TTS
  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(
      edgeVoice,
      OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
    );

    const { audioStream } = tts.toStream(cleanText, {
      rate: rateStr,
      pitch: pitchStr,
    });

    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }

    const buffer = Buffer.concat(chunks);
    if (buffer.length < 100) {
      throw new Error('Empty audio from Edge Neural TTS');
    }

    return { buffer, contentType: 'audio/mpeg', engine: `edge:${edgeVoice}` };
  } finally {
    try {
      tts.close();
    } catch {
      // ignore
    }
  }
}
