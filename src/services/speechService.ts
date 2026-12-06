import type { VoxaVoiceId } from '../types';

let audioCtx: AudioContext | null = null;
let activeSource: AudioBufferSourceNode | null = null;
let levelRafId: number | null = null;
let playbackToken = 0;
let currentAbort: AbortController | null = null;
const bufferCache = new Map<string, ArrayBuffer>();

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  return audioCtx;
}

/**
 * Unlocks Web AudioContext synchronously inside a user gesture.
 * Once running, Brave / Safari / Chrome allow playback after any async AI/TTS fetch!
 */
export function unlockAudioPlayback(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const silent = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = silent;
    src.connect(ctx.destination);
    src.start(0);
  } catch {
    // ignore
  }
}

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
  playbackToken += 1;
  if (levelRafId !== null) {
    cancelAnimationFrame(levelRafId);
    levelRafId = null;
  }
  if (currentAbort) {
    currentAbort.abort();
    currentAbort = null;
  }
  if (activeSource) {
    try {
      activeSource.onended = null;
      activeSource.stop();
      activeSource.disconnect();
    } catch {
      // already stopped
    }
    activeSource = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

/** Split text into [firstSentence, rest] so sentence 1 plays in ~0.7s while the rest preloads! */
function splitForPipelining(text: string): string[] {
  if (text.length <= 105) return [text];
  const match = text.match(/^(.{25,130}?[.!?]+)\s+([\s\S]+)$/);
  if (match && match[1] && match[2]) {
    return [match[1].trim(), match[2].trim()];
  }
  return [text];
}

function speakBrowserFallback(
  text: string,
  rate: number,
  myToken: number,
  onStart?: () => void,
  onEnd?: () => void
): Promise<boolean> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return Promise.resolve(false);
  }
  return new Promise<boolean>((resolve) => {
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = Math.max(0.85, Math.min(1.25, rate));
      utter.onstart = () => {
        if (myToken === playbackToken) onStart?.();
      };
      utter.onend = () => {
        if (myToken === playbackToken) onEnd?.();
        resolve(true);
      };
      utter.onerror = () => {
        if (myToken === playbackToken) onEnd?.();
        resolve(false);
      };
      window.speechSynthesis.speak(utter);
    } catch {
      if (myToken === playbackToken) onEnd?.();
      resolve(false);
    }
  });
}

async function fetchTtsArrayBuffer(
  chunkText: string,
  voice: VoxaVoiceId,
  rate: number,
  pitch: number,
  kaggleTtsUrl: string | undefined,
  signal: AbortSignal
): Promise<ArrayBuffer> {
  const cacheKey = `${voice}|${rate}|${pitch}|${kaggleTtsUrl || ''}|${chunkText}`;
  const cached = bufferCache.get(cacheKey);
  if (cached) {
    return cached.slice(0);
  }

  const res = await fetch('/api/ai/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: chunkText,
      voice,
      rate,
      pitch,
      kaggleTtsUrl: kaggleTtsUrl || undefined,
    }),
    signal,
  });

  if (!res.ok) {
    throw new Error(`TTS HTTP ${res.status}`);
  }

  const arr = await res.arrayBuffer();
  bufferCache.set(cacheKey, arr.slice(0));
  if (bufferCache.size > 30) {
    const oldest = bufferCache.keys().next().value;
    if (oldest) bufferCache.delete(oldest);
  }
  return arr;
}

async function playDecodedBuffer(
  ctx: AudioContext,
  rawBuffer: ArrayBuffer,
  myToken: number,
  onAudioLevel?: (level: number) => void
): Promise<void> {
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }
  const decoded = await ctx.decodeAudioData(rawBuffer.slice(0));
  if (myToken !== playbackToken) return;

  await new Promise<void>((resolve) => {
    const src = ctx.createBufferSource();
    src.buffer = decoded;

    if (onAudioLevel) {
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      const freqData = new Uint8Array(analyser.frequencyBinCount);
      src.connect(analyser);
      analyser.connect(ctx.destination);

      const pump = () => {
        if (myToken !== playbackToken) {
          onAudioLevel(0);
          return;
        }
        analyser.getByteFrequencyData(freqData);
        let sum = 0;
        for (let i = 0; i < freqData.length; i++) sum += freqData[i];
        const avg = sum / freqData.length / 255;
        onAudioLevel(Math.min(1, avg * 2.4));
        levelRafId = requestAnimationFrame(pump);
      };
      levelRafId = requestAnimationFrame(pump);
    } else {
      src.connect(ctx.destination);
    }

    activeSource = src;
    src.onended = () => {
      if (levelRafId !== null) {
        cancelAnimationFrame(levelRafId);
        levelRafId = null;
      }
      onAudioLevel?.(0);
      if (activeSource === src) activeSource = null;
      resolve();
    };
    src.start(0);
  });
}

/**
 * Plays lively Microsoft Edge Neural Voices via unlocked Web AudioContext with
 * sentence-first pipelining and live AnalyserNode lip-sync amplitude callback.
 */
export async function speakAsVoxa(
  text: string,
  options?: {
    voice?: VoxaVoiceId;
    styleDirection?: string;
    rate?: number;
    pitch?: number;
    kaggleTtsUrl?: string;
    onStart?: () => void;
    onEnd?: () => void;
    onAudioLevel?: (level: number) => void;
  }
): Promise<boolean> {
  stopSpeaking();
  const myToken = playbackToken;
  const clean = stripMarkdownForSpeech(text);
  if (!clean) {
    options?.onEnd?.();
    return false;
  }

  const ctx = getAudioContext();
  if (!ctx) {
    options?.onEnd?.();
    return false;
  }

  const voice = options?.voice || 'Zephyr';
  const rate = options?.rate ?? 1.05;
  const pitch = options?.pitch ?? 1.0;
  const chunks = splitForPipelining(clean);

  const controller = new AbortController();
  currentAbort = controller;

  try {
    // Wrap every pipelined fetch with .catch(() => null) so aborted/failed chunks NEVER
    // emit Uncaught (in promise) AbortError or TTS HTTP 500 in DevTools!
    const safeFetchChunk = (chunk: string) =>
      fetchTtsArrayBuffer(
        chunk,
        voice,
        rate,
        pitch,
        options?.kaggleTtsUrl,
        controller.signal
      ).catch(() => null);

    // Fetch sentence 1 immediately; start prefetching sentence 2 right after sentence 1 starts playing
    // so we avoid opening 2 simultaneous Edge WebSockets at the exact same millisecond.
    let nextPrefetch: Promise<ArrayBuffer | null> | null = null;
    let started = false;

    for (let i = 0; i < chunks.length; i++) {
      const buf =
        i === 0 ? await safeFetchChunk(chunks[0]) : await (nextPrefetch ?? safeFetchChunk(chunks[i]));
      if (myToken !== playbackToken) return false;

      if (!buf) {
        if (!started) {
          // Seamless browser speech fallback if server TTS fails so Voxa is NEVER silent
          return await speakBrowserFallback(
            clean,
            rate,
            myToken,
            options?.onStart,
            options?.onEnd
          );
        }
        break;
      }

      // Kick off next chunk prefetch while this chunk plays!
      if (i + 1 < chunks.length) {
        nextPrefetch = safeFetchChunk(chunks[i + 1]);
      }

      if (!started) {
        started = true;
        options?.onStart?.();
      }
      await playDecodedBuffer(ctx, buf, myToken, options?.onAudioLevel);
      if (myToken !== playbackToken) return false;
    }

    if (myToken === playbackToken) {
      options?.onEnd?.();
    }
    return true;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return false;
    }
    if (myToken === playbackToken) {
      options?.onEnd?.();
    }
    return false;
  } finally {
    if (currentAbort === controller) currentAbort = null;
  }
}

/**
 * Transcribes recorded microphone audio using OpenAI Whisper Large v3 Turbo (/api/ai/stt on Groq)
 */
export async function transcribeAudioBlob(
  blob: Blob,
  languageHint?: string
): Promise<string> {
  const formData = new FormData();
  const ext = blob.type.includes('mp4')
    ? 'm4a'
    : blob.type.includes('ogg')
    ? 'ogg'
    : 'webm';
  formData.append('audio', blob, `voice.${ext}`);
  if (languageHint) {
    formData.append('language', languageHint);
  }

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
