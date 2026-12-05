import type { VoxaVoiceId } from '../types';

let currentAudio: HTMLAudioElement | null = null;
let currentAbort: AbortController | null = null;
const audioCache = new Map<string, string>();

export function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#+\s*/gm, '')
    .replace(/^>\s*/gm, '')
    .replace(/[-•]\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stopSpeaking(): void {
  if (currentAbort) {
    currentAbort.abort();
    currentAbort = null;
  }
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function speakBrowserFallback(
  cleanText: string,
  options?: {
    rate?: number;
    pitch?: number;
    onStart?: () => void;
    onEnd?: () => void;
  }
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onEnd?.();
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.rate = options?.rate ?? 1.03;
  utterance.pitch = options?.pitch ?? 1.0;

  const voices = window.speechSynthesis.getVoices();
  const preferred =
    voices.find(
      (v) =>
        /en/i.test(v.lang) &&
        /(Natural|Google US English|Google UK English|Aria|Jenny|Guy|Samantha)/i.test(
          v.name
        )
    ) || voices.find((v) => /^en[-_]/i.test(v.lang));

  if (preferred) utterance.voice = preferred;
  utterance.onstart = () => options?.onStart?.();
  utterance.onend = () => options?.onEnd?.();
  utterance.onerror = () => options?.onEnd?.();
  window.speechSynthesis.speak(utterance);
}

/**
 * Plays lively, studio-quality expressive neural speech via Gemini Native TTS (/api/ai/tts),
 * with automatic fallback to browser TTS only if offline/unavailable.
 */
export async function speakAsVoxa(
  text: string,
  options?: {
    voice?: VoxaVoiceId;
    styleDirection?: string;
    rate?: number;
    pitch?: number;
    onStart?: () => void;
    onEnd?: () => void;
  }
): Promise<boolean> {
  stopSpeaking();
  const clean = stripMarkdownForSpeech(text);
  if (!clean) return false;

  const voice = options?.voice || 'Puck';
  const styleDirection = options?.styleDirection || 'warmly and expressively';
  const cacheKey = `${voice}|${styleDirection}|${clean.slice(0, 400)}`;

  const playUrl = (url: string) => {
    const audio = new Audio(url);
    currentAudio = audio;
    audio.onplay = () => options?.onStart?.();
    audio.onended = () => {
      if (currentAudio === audio) currentAudio = null;
      options?.onEnd?.();
    };
    audio.onerror = () => {
      if (currentAudio === audio) currentAudio = null;
      options?.onEnd?.();
    };
    return audio.play();
  };

  // Instant replay if already synthesized
  const cached = audioCache.get(cacheKey);
  if (cached) {
    try {
      await playUrl(cached);
      return true;
    } catch {
      // fall through
    }
  }

  const controller = new AbortController();
  currentAbort = controller;

  try {
    const res = await fetch('/api/ai/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: clean,
        voice,
        styleDirection,
        rate: options?.rate,
        pitch: options?.pitch,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`TTS HTTP ${res.status}`);
    }

    const blob = await res.blob();
    if (controller.signal.aborted) return false;

    const blobUrl = URL.createObjectURL(blob);
    audioCache.set(cacheKey, blobUrl);
    if (audioCache.size > 20) {
      const oldestKey = audioCache.keys().next().value;
      if (oldestKey) {
        const oldUrl = audioCache.get(oldestKey);
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        audioCache.delete(oldestKey);
      }
    }

    await playUrl(blobUrl);
    return true;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return false;
    }
    // Graceful fallback if neural TTS is temporarily offline
    speakBrowserFallback(clean, options);
    return true;
  } finally {
    if (currentAbort === controller) currentAbort = null;
  }
}

/**
 * Transcribes recorded microphone audio using OpenAI Whisper Large v3 Turbo (/api/ai/stt on Groq)
 * for best-in-class accuracy across all browsers (including Brave) & accents.
 */
export async function transcribeAudioBlob(blob: Blob): Promise<string> {
  const formData = new FormData();
  const ext = blob.type.includes('mp4')
    ? 'm4a'
    : blob.type.includes('ogg')
    ? 'ogg'
    : 'webm';
  formData.append('audio', blob, `voice.${ext}`);

  const res = await fetch('/api/ai/stt', {
    method: 'POST',
    body: formData,
  });

  const data = (await res.json().catch(() => null)) as {
    text?: string;
    error?: string;
  } | null;

  if (!res.ok) {
    throw new Error(data?.error || 'Could not transcribe voice.');
  }

  return (data?.text || '').trim();
}
