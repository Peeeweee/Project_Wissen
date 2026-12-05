import type { TutorAttitudeId } from '../types';

export interface TutorAttitudeOption {
  id: TutorAttitudeId;
  label: string;
  emoji: string;
  shortDesc: string;
  systemTone: string;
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
    speechRate: 1.0,
    speechPitch: 1.05,
  },
  {
    id: 'buddy',
    label: 'Chill Study Buddy',
    emoji: '😎',
    shortDesc: 'Casual, friendly, relatable examples',
    systemTone:
      'Talk like a super smart, chill best friend studying together at a cafe. Use casual, natural everyday language and super relatable analogies—no stiff textbook jargon.',
    speechRate: 1.04,
    speechPitch: 1.0,
  },
  {
    id: 'playful',
    label: 'Playful Roast',
    emoji: '😏',
    shortDesc: 'Witty teasing + killer memory hooks',
    systemTone:
      'Be playfully sarcastic and witty—give a light, friendly tease when they fall for a classic exam trap, then immediately drop a crystal-clear explanation and a funny memory hook they will never forget. Keep it fun and never mean.',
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
    speechRate: 1.08,
    speechPitch: 0.92,
  },
  {
    id: 'socratic',
    label: 'Socratic Professor',
    emoji: '🦉',
    shortDesc: 'Deep intuition & guiding questions',
    systemTone:
      'Teach like a brilliant, engaging university professor. Break down the first-principles "why" behind the concept and finish with one crisp thought-provoking question to test their intuition.',
    speechRate: 0.97,
    speechPitch: 0.96,
  },
  {
    id: 'hype',
    label: 'Hype Coach',
    emoji: '🔥',
    shortDesc: 'High-energy motivation & comeback energy',
    systemTone:
      'Bring infectious high-energy sports-coach enthusiasm! Treat every missed question as a huge win because they caught it BEFORE exam day, explain the concept with punchy energy, and hype them up.',
    speechRate: 1.1,
    speechPitch: 1.08,
  },
  {
    id: 'custom',
    label: 'Custom Vibe',
    emoji: '✨',
    shortDesc: 'Write your own personality or language',
    systemTone: 'Follow the student’s custom tutor personality instructions closely.',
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
      option,
      instruction: `Adopt this exact tutor attitude/personality requested by the student: "${customAttitude.trim()}". Stay accurate, helpful, and focused on teaching clearly.`,
    };
  }

  return { option, instruction: option.systemTone };
}
