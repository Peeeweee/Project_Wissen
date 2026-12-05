import type { VoxaVoiceId } from '../types';

let sharedAudio: HTMLAudioElement | null = null;
let audioUnlocked = false;
let currentAbort: AbortController | null = null;
const audioCache = new Map<string, string>();

// Tiny 44-byte silent WAV used to unlock HTMLAudioElement synchronously inside a user click
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

function getSharedAudio(): HTMLAudioElement {
  if (!sharedAudio) {
    sharedAudio = new Audio();
    sharedAudio.preload = 'auto';
  }
  return sharedAudio;
}

/**
 * Call synchronously inside any click/tap handler (or global first click)
 * so Brave, Safari, and Chrome allow autoplay after async AI + TTS fetches!
 */
export function unlockAudioPlayback(): void {
  if (typeof window === 'undefined' || audioUnlocked) return;
  try {
    const audio = getSharedAudio();
    audio.src = SILENT_WAV_DATA_URI;
    audio.volume = 0.01;
    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        audio.pause();
        audio.currentTime = 0;
        audio.volume = 1;
        audioUnlocked = true;
      }).catch(() => {
        audio.volume = 1;
      });
    } else {
      audio.volume = 1;
      audioUnlocked = true;
    }
  } catch {
    // ignore
  }
}

// Auto-unlock on the user's very first interaction anywhere in the app
if (typeof window !== 'undefined') {
  const onceUnlock = () => {
    unlockAudioPlayback();
    window.removeEventListener('pointerdown', onceUnlock);
    window.removeEventListener('keydown', onceUnlock);
  };
  window.addEventListener('pointerdown', onceUnlock, { passive: true });
  window.addEventListener('keydown', onceUnlock, { passive: true });
}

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
  if (sharedAudio) {
    sharedAudio.onplay = null;
    sharedAudio.onended = null;
    sharedAudio.onerror = null;
    sharedAudio.pause();
    sharedAudio.currentTime = 0;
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
 * Plays lively, studio-quality neural speech via /api/ai/tts using a persistent
 * pre-unlocked HTMLAudioElement so autoplay works reliably in Brave, Chrome, and Safari.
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

  const voice = options?.voice || 'Zephyr';
  const styleDirection = options?.styleDirection || 'warmly and expressively';
  const cacheKey = `${voice}|${options?.rate ?? 1}|${options?.pitch ?? 1}|${clean.slice(0, 400)}`;

  const playUrl = async (url: string) => {
    const audio = getSharedAudio();
    audio.volume = 1;
    audio.src = url;
    audio.onplay = () => options?.onStart?.();
    audio.onended = () => options?.onEnd?.();
    audio.onerror = () => options?.onEnd?.();
    await audio.play();
  };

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
    // Only fall back to browser speech if the TTS network request itself failed (not autoplay block)
    if (err instanceof DOMException && err.name === 'NotAllowedError') {
      options?.onEnd?.();
      return false;
    }
    speakBrowserFallback(clean, options);
    return true;
  } finally {
    if (currentAbort === controller) currentAbort = null;
  }
}

/**
 * Transcribes recorded microphone audio using OpenAI Whisper Large v3 Turbo (/api/ai/stt on Groq)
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
