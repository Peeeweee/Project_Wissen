import { getServerKey } from './aiEngine.js';

export const ALLOWED_VOICES = [
  'Puck',
  'Aoede',
  'Kore',
  'Fenrir',
  'Zephyr',
  'Charon',
] as const;

export type VoxaVoiceId = (typeof ALLOWED_VOICES)[number];

/** Wrap raw 16-bit little-endian mono PCM (24kHz) into a standard WAV byte array */
function pcm16ToWav(pcmBytes: Uint8Array, sampleRate = 24000): Uint8Array {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBytes.length;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  new Uint8Array(buffer, 44).set(pcmBytes);
  return new Uint8Array(buffer);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function synthesizeNeuralSpeech(params: {
  text: string;
  voice?: string;
  styleDirection?: string;
  env: Record<string, string | undefined>;
}): Promise<Uint8Array> {
  const apiKey = getServerKey('gemini', params.env);
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY for neural TTS');
  }

  const voiceName = ALLOWED_VOICES.includes(params.voice as VoxaVoiceId)
    ? (params.voice as VoxaVoiceId)
    : 'Puck';

  const cleanText = params.text.trim().slice(0, 900);
  const stylePrefix = params.styleDirection
    ? `Speak ${params.styleDirection}: `
    : 'Speak naturally, warmly, and expressively: ';

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `${stylePrefix}${cleanText}` }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName,
            },
          },
        },
      },
    }),
  });

  const data = (await res.json().catch(() => null)) as {
    error?: { message?: string };
    candidates?: Array<{
      content?: {
        parts?: Array<{
          inlineData?: { mimeType?: string; data?: string };
        }>;
      };
    }>;
  } | null;

  if (!res.ok) {
    throw new Error(data?.error?.message || `Gemini TTS HTTP ${res.status}`);
  }

  const inline = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  if (!inline?.data) {
    throw new Error('No audio returned by Gemini TTS');
  }

  const pcmBytes = base64ToUint8Array(inline.data);
  const rateMatch = inline.mimeType?.match(/rate=(\d+)/);
  const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;

  return pcm16ToWav(pcmBytes, sampleRate);
}

const NON_LATIN_CJK_REGEX = /[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\u1100-\u11FF]/;

export async function transcribeWithWhisper(params: {
  audioBlob: Blob;
  fileName?: string;
  languageHint?: string;
  env: Record<string, string | undefined>;
}): Promise<string> {
  const groqKey = getServerKey('groq', params.env);
  if (!groqKey) {
    throw new Error('Missing GROQ_API_KEY for Whisper transcription');
  }

  const hint = (params.languageHint || 'taglish').toLowerCase();
  const isEnglishOnly = hint === 'english' || hint === 'en';
  const isPureTagalog = hint === 'tagalog' || hint === 'tl';

  const whisperPrompt = isEnglishOnly
    ? 'Natural English student study conversation. Keep output strictly in English Latin letters.'
    : 'Natural Filipino Taglish and English student conversation in Latin script. Common words: Pake ko, Hindi, Bakit, Oo, Sige, Wait lang, Explain mo ulit, Gets ko na, Grabe, Quiz me.';

  const callWhisper = async (forcedLang?: string): Promise<string> => {
    const form = new FormData();
    form.append('file', params.audioBlob, params.fileName || 'voice.webm');
    form.append('model', 'whisper-large-v3-turbo');
    form.append('temperature', '0');
    form.append('response_format', 'json');
    form.append('prompt', whisperPrompt);
    if (forcedLang) {
      form.append('language', forcedLang);
    }

    const res = await fetch(
      'https://api.groq.com/openai/v1/audio/transcriptions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${groqKey}`,
        },
        body: form,
      }
    );

    const data = (await res.json().catch(() => null)) as {
      text?: string;
      error?: { message?: string };
    } | null;

    if (!res.ok) {
      throw new Error(data?.error?.message || `Whisper HTTP ${res.status}`);
    }

    return (data?.text || '').trim();
  };

  const initialLang = isEnglishOnly ? 'en' : isPureTagalog ? 'tl' : undefined;
  let text = await callWhisper(initialLang);

  // Guard against Whisper misclassifying short Tagalog/Taglish phrases (e.g. "Pake ko", "Hindi")
  // as Japanese Katakana or Korean Hangul — automatically re-transcribe locked to Tagalog ('tl')!
  if (text && NON_LATIN_CJK_REGEX.test(text)) {
    text = await callWhisper(isEnglishOnly ? 'en' : 'tl');
  }

  // Filter well-known Whisper blank-audio hallucinations
  const hallucinations = new Set([
    'thank you.',
    'thank you',
    'thanks for watching.',
    'thanks for watching',
    'you',
    'you.',
    'bye.',
    'bye',
    'mbc',
  ]);
  if (params.audioBlob.size < 25000 && hallucinations.has(text.toLowerCase())) {
    return '';
  }

  return text;
}
