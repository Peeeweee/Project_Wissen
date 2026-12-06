/**
 * Pure Web Audio API procedural ambient soundscapes (100% offline, zero audio files).
 * Supports Brown Noise (deep focus), Soft Rain, and Cozy Café Hum.
 */
export type AmbientSoundId = 'off' | 'brown' | 'rain' | 'cafe';

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let activeNodes: AudioNode[] = [];
let currentSound: AmbientSoundId = 'off';
let currentVolume = 0.25;

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (AudioCtx) ctx = new AudioCtx();
  }
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume();
  }
  return ctx;
}

function createNoiseBuffer(audioCtx: AudioContext, type: 'white' | 'brown'): AudioBuffer {
  const length = audioCtx.sampleRate * 3;
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const output = buffer.getChannelData(0);
  if (type === 'white') {
    for (let i = 0; i < length; i++) {
      output[i] = Math.random() * 2 - 1;
    }
  } else {
    let lastOut = 0.0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = output[i];
      output[i] *= 3.2;
    }
  }
  return buffer;
}

export function stopAmbientSound(): void {
  for (const node of activeNodes) {
    try {
      if ('stop' in node && typeof (node as AudioBufferSourceNode).stop === 'function') {
        (node as AudioBufferSourceNode).stop();
      }
      node.disconnect();
    } catch {
      // ignore
    }
  }
  activeNodes = [];
  if (masterGain) {
    try {
      masterGain.disconnect();
    } catch {
      // ignore
    }
    masterGain = null;
  }
  currentSound = 'off';
}

export function setAmbientSound(id: AmbientSoundId, volume = currentVolume): void {
  currentVolume = Math.max(0.02, Math.min(0.8, volume));
  if (id === 'off') {
    stopAmbientSound();
    return;
  }
  if (id === currentSound && masterGain && ctx) {
    masterGain.gain.setTargetAtTime(currentVolume, ctx.currentTime, 0.08);
    return;
  }

  stopAmbientSound();
  const audioCtx = ensureContext();
  if (!audioCtx) return;

  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(currentVolume, audioCtx.currentTime + 0.4);
  gain.connect(audioCtx.destination);
  masterGain = gain;

  if (id === 'brown') {
    const src = audioCtx.createBufferSource();
    src.buffer = createNoiseBuffer(audioCtx, 'brown');
    src.loop = true;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380;
    src.connect(filter);
    filter.connect(gain);
    src.start();
    activeNodes = [src, filter];
  } else if (id === 'rain') {
    const src = audioCtx.createBufferSource();
    src.buffer = createNoiseBuffer(audioCtx, 'white');
    src.loop = true;
    const bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1100;
    bp.Q.value = 0.65;
    const lp = audioCtx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2400;
    src.connect(bp);
    bp.connect(lp);
    lp.connect(gain);
    src.start();
    activeNodes = [src, bp, lp];
  } else if (id === 'cafe') {
    // Warm low-mid room tone + subtle gentle murmur modulation
    const src = audioCtx.createBufferSource();
    src.buffer = createNoiseBuffer(audioCtx, 'brown');
    src.loop = true;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 460;
    filter.Q.value = 0.8;
    const lfo = audioCtx.createOscillator();
    const lfoGain = audioCtx.createGain();
    lfo.frequency.value = 0.18;
    lfoGain.gain.value = 120;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    src.connect(filter);
    filter.connect(gain);
    src.start();
    lfo.start();
    activeNodes = [src, filter, lfo, lfoGain];
  }

  currentSound = id;
}

export function setAmbientVolume(volume: number): void {
  currentVolume = Math.max(0.02, Math.min(0.8, volume));
  if (masterGain && ctx) {
    masterGain.gain.setTargetAtTime(currentVolume, ctx.currentTime, 0.08);
  }
}

export function getAmbientState(): { sound: AmbientSoundId; volume: number } {
  return { sound: currentSound, volume: currentVolume };
}
