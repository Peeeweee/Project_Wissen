export interface VadRecorderHandle {
  stopNow: () => void;
  cancel: () => void;
}

/**
 * Hybrid Web Audio + MediaRecorder + Live Word-for-Word SpeechRecognition capture.
 * - Shows live word-for-word captions as you speak (`onLiveTranscript`)
 * - If live speech recognition captures words cleanly, returns `liveTranscript` immediately (0ms!)
 * - Otherwise seamlessly falls back to `blob` for Whisper Large v3 Turbo transcription!
 */
export async function startVadRecording(options: {
  autoStopOnSilence: boolean;
  silenceDurationMs?: number;
  speechThreshold?: number;
  lang?: string;
  onMicLevel?: (level: number) => void;
  onLiveTranscript?: (text: string) => void;
  onSpeechDetected?: () => void;
  onComplete: (blob: Blob, liveTranscript?: string) => void;
  onEmpty?: () => void;
}): Promise<VadRecorderHandle> {
  // Create AudioContext SYNCHRONOUSLY inside the click gesture before any await!
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  let ctx: AudioContext | null = null;
  try {
    if (Ctx) {
      ctx = new Ctx();
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
    }
  } catch {
    ctx = null;
  }

  // Start optional parallel browser SpeechRecognition for real-time word-for-word captions!
  let liveTranscriptText = '';
  let recognition: { stop: () => void; abort: () => void } | null = null;
  try {
    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (SpeechRec) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rec = new (SpeechRec as any)();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = options.lang || 'en-US';
      rec.onresult = (event: {
        results: ArrayLike<{
          isFinal: boolean;
          0: { transcript: string };
        }>;
      }) => {
        let full = '';
        for (let i = 0; i < event.results.length; i++) {
          full += event.results[i][0].transcript;
        }
        liveTranscriptText = full.trim();
        if (liveTranscriptText) {
          options.onLiveTranscript?.(liveTranscriptText);
        }
      };
      rec.onerror = () => {
        // Silently ignore if Brave Shields blocks browser SpeechRecognition; Whisper fallback handles it
      };
      rec.start();
      recognition = rec;
    }
  } catch {
    recognition = null;
  }

  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

  let analyser: AnalyserNode | null = null;
  let rafId: number | null = null;

  if (ctx) {
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      const source = ctx.createMediaStreamSource(stream);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
    } catch {
      analyser = null;
    }
  }

  const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
    ? 'audio/webm;codecs=opus'
    : MediaRecorder.isTypeSupported('audio/webm')
    ? 'audio/webm'
    : '';

  const recorder = mimeType
    ? new MediaRecorder(stream, { mimeType })
    : new MediaRecorder(stream);

  const chunks: Blob[] = [];
  let cancelled = false;
  let stopped = false;
  let heardSpeech = false;
  let silenceStart = 0;

  const silenceLimit = options.silenceDurationMs ?? 1250;
  let dynamicThreshold = options.speechThreshold ?? 0.03;
  const startTime = performance.now();
  let noiseFloorSum = 0;
  let noiseSamples = 0;

  const cleanup = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    try {
      recognition?.stop();
    } catch {
      // ignore
    }
    recognition = null;
    options.onMicLevel?.(0);
    stream.getTracks().forEach((t) => t.stop());
    if (ctx && ctx.state !== 'closed') {
      void ctx.close().catch(() => {});
    }
  };

  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };

  recorder.onstop = () => {
    const capturedLive = liveTranscriptText.trim();
    cleanup();
    if (cancelled) return;
    const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
    if (blob.size < 350 && !capturedLive) {
      options.onEmpty?.();
      return;
    }
    options.onComplete(blob, capturedLive || undefined);
  };

  const stopInternal = () => {
    if (stopped) return;
    stopped = true;
    if (recorder.state !== 'inactive') {
      recorder.stop();
    } else {
      cleanup();
    }
  };

  recorder.start(200);

  if (analyser) {
    const timeData = new Uint8Array(analyser.fftSize);
    const monitor = () => {
      if (stopped || cancelled || !analyser) return;
      analyser.getByteTimeDomainData(timeData);

      let sumSq = 0;
      for (let i = 0; i < timeData.length; i++) {
        const norm = (timeData[i] - 128) / 128;
        sumSq += norm * norm;
      }
      const rms = Math.sqrt(sumSq / timeData.length);
      options.onMicLevel?.(Math.min(1, rms * 5));

      const elapsed = performance.now() - startTime;
      if (elapsed < 350) {
        noiseFloorSum += rms;
        noiseSamples += 1;
        if (noiseSamples > 0) {
          const avgNoise = noiseFloorSum / noiseSamples;
          dynamicThreshold = Math.max(0.026, avgNoise * 2.1 + 0.012);
        }
      } else if (options.autoStopOnSilence) {
        if (rms > dynamicThreshold) {
          if (!heardSpeech) {
            heardSpeech = true;
            options.onSpeechDetected?.();
          }
          silenceStart = 0;
        } else if (heardSpeech) {
          if (!silenceStart) {
            silenceStart = performance.now();
          } else if (performance.now() - silenceStart >= silenceLimit) {
            stopInternal();
            return;
          }
        }
      }

      rafId = requestAnimationFrame(monitor);
    };
    rafId = requestAnimationFrame(monitor);
  }

  return {
    stopNow: () => stopInternal(),
    cancel: () => {
      cancelled = true;
      try {
        recognition?.abort();
      } catch {
        // ignore
      }
      stopInternal();
    },
  };
}
