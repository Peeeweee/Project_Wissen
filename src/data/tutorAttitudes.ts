import type { TutorAttitudeId, VoxaVoiceId } from '../types';

export interface VoxaVoiceOption {
  id: VoxaVoiceId;
  name: string;
  vibe: string;
  emoji: string;
}

export const VOXA_VOICES: VoxaVoiceOption[] = [
  { id: 'Puck', name: 'Andrew (Puck)', vibe: 'Lively, upbeat & natural male', emoji: '⚡' },
  { id: 'Aoede', name: 'Ava (Aoede)', vibe: 'Warm, bubbly & expressive female', emoji: '🌸' },
  { id: 'Fenrir', name: 'Guy (Fenrir)', vibe: 'Bold, charismatic hype coach', emoji: '🔥' },
  { id: 'Zephyr', name: 'Emma (Zephyr)', vibe: 'Bright, cheerful young female', emoji: '✨' },
  { id: 'Kore', name: 'Sonia (UK)', vibe: 'Crisp, witty British coach', emoji: '🎯' },
  { id: 'Charon', name: 'Brian (Chill)', vibe: 'Smooth, relaxed study buddy', emoji: '🎙️' },
];

export interface TutorAttitudeOption {
  id: TutorAttitudeId;
  label: string;
  emoji: string;
  shortDesc: string;
  systemTone: string;
  voiceStyle: string;
  speechRate: number;
  speechPitch: number;
}

export const TUTOR_ATTITUDES: TutorAttitudeOption[] = [
  {
    id: 'encouraging',
    label: 'Warm Mentor',
    emoji: '🌟',
    shortDesc: 'Patient, supportive, clear analogies',
    systemTone:
      'Be warm, patient, encouraging, and reassuring. Validate their effort first, gently correct the misconception, and end with a confidence boost.',
    voiceStyle: 'warmly, cheerfully, and encouragingly like a friendly mentor',
    speechRate: 1.0,
    speechPitch: 1.05,
  },
  {
    id: 'buddy',
    label: 'Chill Study Buddy',
    emoji: '😎',
    shortDesc: 'Casual, friendly, relatable examples',
    systemTone:
      'Talk like a super smart, chill best friend studying together at a cafe. Use casual, natural everyday language, laugh or joke lightly, and use super relatable analogies.',
    voiceStyle: 'casually, warmly, and naturally like a fun best friend chatting',
    speechRate: 1.04,
    speechPitch: 1.0,
  },
  {
    id: 'playful',
    label: 'Playful Roast',
    emoji: '😏',
    shortDesc: 'Witty teasing + killer memory hooks',
    systemTone:
      'Be playfully sarcastic, witty, and funny—give a light, friendly tease when they fall for a trap or joke around, then immediately drop a crystal-clear explanation and a funny memory hook. Keep it fun and never mean.',
    voiceStyle: 'playfully, with witty humor and amused teasing energy',
    speechRate: 1.06,
    speechPitch: 1.02,
  },
  {
    id: 'strict',
    label: 'Strict Drill Coach',
    emoji: '🫡',
    shortDesc: 'Sharp, direct, zero-fluff exam focus',
    systemTone:
      'Be a disciplined, no-nonsense exam coach. Be direct, sharp, and concise—call out the exact mistake immediately, drill the core rule, and tell them how not to miss it on test day.',
    voiceStyle: 'firmly, crisply, and intensely like a sharp exam coach',
    speechRate: 1.08,
    speechPitch: 0.92,
  },
  {
    id: 'socratic',
    label: 'Socratic Professor',
    emoji: '🦉',
    shortDesc: 'Deep intuition & guiding questions',
    systemTone:
      'Teach like a brilliant, engaging university professor. Break down the first-principles "why" behind the concept and finish with one crisp thought-provoking question.',
    voiceStyle: 'thoughtfully, expressively, and engagingly like a favorite professor',
    speechRate: 0.97,
    speechPitch: 0.96,
  },
  {
    id: 'hype',
    label: 'Hype Coach',
    emoji: '🔥',
    shortDesc: 'High-energy motivation & comeback energy',
    systemTone:
      'Bring infectious high-energy sports-coach enthusiasm! Treat every missed question as a huge win because they caught it BEFORE exam day, explain with punchy energy, and hype them up.',
    voiceStyle: 'with high-energy excitement and pumped-up motivational enthusiasm',
    speechRate: 1.1,
    speechPitch: 1.08,
  },
  {
    id: 'custom',
    label: 'Custom Vibe',
    emoji: '✨',
    shortDesc: 'Write your own personality or language',
    systemTone: 'Follow the student’s custom tutor personality instructions closely.',
    voiceStyle: 'expressively and naturally matching the persona',
    speechRate: 1.02,
    speechPitch: 1.0,
  },
];

export function getAttitudeConfig(
  id: TutorAttitudeId | undefined,
  customAttitude?: string
): { option: TutorAttitudeOption; instruction: string } {
  const option =
    TUTOR_ATTITUDES.find((a) => a.id === id) || TUTOR_ATTITUDES[0];

  if (option.id === 'custom' && customAttitude?.trim()) {
    return {
      option: {
        ...option,
        voiceStyle: `in this exact style: ${customAttitude.trim()}`,
      },
      instruction: `Adopt this exact tutor attitude/personality requested by the student: "${customAttitude.trim()}". Stay accurate, helpful, and conversational.`,
    };
  }

  return { option, instruction: option.systemTone };
}
