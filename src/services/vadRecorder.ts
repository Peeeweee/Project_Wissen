export interface VadRecorderHandle {
  stopNow: () => void;
  cancel: () => void;
}

/**
 * Lightweight, zero-WASM Web Audio AnalyserNode Voice Activity Detector (VAD).
 * Works across Brave, Chrome, Safari, Firefox, and mobile.
 * Auto-stops after `silenceDurationMs` of quiet once speech has been detected.
 */
export async function startVadRecording(options: {
  autoStopOnSilence: boolean;
  silenceDurationMs?: number;
  speechThreshold?: number;
  onMicLevel?: (level: number) => void;
  onSpeechDetected?: () => void;
  onComplete: (blob: Blob) => void;
  onEmpty?: () => void;
}): Promise<VadRecorderHandle> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  const ctx = Ctx ? new Ctx() : null;
  let analyser: AnalyserNode | null = null;
  let rafId: number | null = null;

  if (ctx) {
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }
    const source = ctx.createMediaStreamSource(stream);
    analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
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
  let peakRms = 0;

  const silenceLimit = options.silenceDurationMs ?? 1250;
  let dynamicThreshold = options.speechThreshold ?? 0.032;
  const startTime = performance.now();
  let noiseFloorSum = 0;
  let noiseSamples = 0;

  const cleanup = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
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
    cleanup();
    if (cancelled) return;
    const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
    // Prevent sending pure silence to Whisper (which causes Whisper to hallucinate "Thank you.")
    if (blob.size < 600 || (analyser && peakRms < 0.007)) {
      options.onEmpty?.();
      return;
    }
    options.onComplete(blob);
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
      if (rms > peakRms) peakRms = rms;
      options.onMicLevel?.(Math.min(1, rms * 5));

      const elapsed = performance.now() - startTime;
      // Calibrate room/fan background noise during first 350ms so it never stays stuck listening!
      if (elapsed < 350) {
        noiseFloorSum += rms;
        noiseSamples += 1;
        if (noiseSamples > 0) {
          const avgNoise = noiseFloorSum / noiseSamples;
          dynamicThreshold = Math.max(0.028, avgNoise * 2.1 + 0.012);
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
      stopInternal();
    },
  };
}
