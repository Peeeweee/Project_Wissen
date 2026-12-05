import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { getServerKey } from './aiEngine.js';

export type VoxaVoiceId =
  | 'Puck'
  | 'Aoede'
  | 'Kore'
  | 'Fenrir'
  | 'Zephyr'
  | 'Charon';

const EDGE_VOICE_MAP: Record<VoxaVoiceId, string> = {
  Zephyr: 'en-US-JennyNeural', // Educato Plumi-style: super lively, bright, energetic!
  Aoede: 'en-US-AvaMultilingualNeural', // Warm, bubbly, super expressive female
  Puck: 'en-US-AndrewMultilingualNeural', // Lively, upbeat, natural young male
  Fenrir: 'en-US-GuyNeural', // Bold, charismatic hype coach
  Kore: 'en-GB-SoniaNeural', // Crisp, sarcastic British coach
  Charon: 'en-US-BrianMultilingualNeural', // Smooth, chill study buddy
};

const ORPHEUS_VOICE_MAP: Record<VoxaVoiceId, string> = {
  Puck: 'leo',
  Aoede: 'tara',
  Fenrir: 'dan',
  Zephyr: 'zoe',
  Kore: 'leah',
  Charon: 'zac',
};

function sanitizeForSpeech(text: string): string {
  return text
    .replace(/[<>&"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1200);
}

/**
 * Primary unlimited, 100% free expressive neural TTS using Microsoft Edge Neural Voices
 * (Azure Neural Voices via msedge-tts — no daily quota cap, 6 genuinely distinct lively voices!)
 */
export async function synthesizeEdgeNeuralSpeech(params: {
  text: string;
  voice?: string;
  rate?: number;
  pitch?: number;
}): Promise<{ buffer: Buffer; contentType: string; engine: string }> {
  const voiceKey = (
    params.voice && params.voice in EDGE_VOICE_MAP ? params.voice : 'Puck'
  ) as VoxaVoiceId;
  const edgeVoice = EDGE_VOICE_MAP[voiceKey];
  const cleanText = sanitizeForSpeech(params.text);

  // Convert numeric rate/pitch into Edge prosody strings
  const ratePct = Math.round(((params.rate ?? 1.03) - 1) * 100);
  const rateStr = `${ratePct >= 0 ? '+' : ''}${Math.max(-25, Math.min(35, ratePct))}%`;
  const pitchHz = Math.round(((params.pitch ?? 1.0) - 1) * 40);
  const pitchStr = `${pitchHz >= 0 ? '+' : ''}${Math.max(-15, Math.min(15, pitchHz))}Hz`;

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
      // ignore close errors
    }
  }
}

/**
 * Optional Groq Orpheus TTS (canopyai/Orpheus-TTS) — automatically used if org terms are accepted
 */
async function tryGroqOrpheus(params: {
  text: string;
  voice?: string;
  env: Record<string, string | undefined>;
}): Promise<{ buffer: Buffer; contentType: string; engine: string } | null> {
  const groqKey = getServerKey('groq', params.env);
  if (!groqKey) return null;

  const voiceKey = (
    params.voice && params.voice in ORPHEUS_VOICE_MAP ? params.voice : 'Puck'
  ) as VoxaVoiceId;

  try {
    const res = await fetch('https://api.groq.com/openai/v1/audio/speech', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: 'canopylabs/orpheus-v1-english',
        voice: ORPHEUS_VOICE_MAP[voiceKey],
        input: sanitizeForSpeech(params.text).slice(0, 600),
        response_format: 'wav',
      }),
    });

    if (!res.ok) return null;
    const arr = await res.arrayBuffer();
    if (arr.byteLength < 500) return null;
    return {
      buffer: Buffer.from(arr),
      contentType: 'audio/wav',
      engine: `orpheus:${ORPHEUS_VOICE_MAP[voiceKey]}`,
    };
  } catch {
    return null;
  }
}

export async function synthesizeBestNeuralSpeech(params: {
  text: string;
  voice?: string;
  styleDirection?: string;
  rate?: number;
  pitch?: number;
  env: Record<string, string | undefined>;
}): Promise<{ buffer: Buffer; contentType: string; engine: string }> {
  // 1. Try Groq Orpheus if user accepted terms (ultra-expressive)
  const orpheus = await tryGroqOrpheus(params);
  if (orpheus) return orpheus;

  // 2. Unlimited Free Microsoft Edge Neural Voices (6 distinct, lively human voices!)
  return synthesizeEdgeNeuralSpeech(params);
}
