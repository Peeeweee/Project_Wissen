import type { TutorAttitudeId, TutorLanguageId, VoxaVoiceId } from '../types';

export interface VoxaVoiceOption {
  id: VoxaVoiceId;
  name: string;
  vibe: string;
  emoji: string;
}

export const VOXA_VOICES: VoxaVoiceOption[] = [
  { id: 'Rosa', name: 'Rosa (PH Taglish)', vibe: 'Authentic Pinay Manila accent — smooth Taglish female', emoji: '🇵🇭' },
  { id: 'James', name: 'James (PH Taglish)', vibe: 'Authentic Pinoy Manila accent — smooth Taglish male', emoji: '🇵🇭' },
  { id: 'Angelo', name: 'Angelo (Native Tagalog)', vibe: 'Fast, real Filipino/Tagalog male pronunciation', emoji: '🇵🇭' },
  { id: 'Blessica', name: 'Blessica (Native Tagalog)', vibe: 'Real Filipino/Tagalog female pronunciation', emoji: '🇵🇭' },
  { id: 'Zephyr', name: 'Jenny (US Fast)', vibe: 'Ultra-fast (~660ms), bright & expressive US female', emoji: '✨' },
  { id: 'Aoede', name: 'Aria (US Expressive)', vibe: 'Warm, lively conversational US female', emoji: '🌸' },
  { id: 'Fenrir', name: 'Eric (US Coach)', vibe: 'Crisp, upbeat US male study coach', emoji: '🔥' },
  { id: 'Kore', name: 'Sonia (British)', vibe: 'Crisp, sarcastic UK roast voice', emoji: '🇬🇧' },
  { id: 'Natasha', name: 'Natasha (Aussie)', vibe: 'Fun, relaxed Australian buddy', emoji: '🇦🇺' },
];

export const TUTOR_LANGUAGES: Array<{
  id: TutorLanguageId;
  label: string;
  emoji: string;
  instruction: string;
}> = [
  {
    id: 'english',
    label: 'English',
    emoji: '🇺🇸',
    instruction: 'Respond in natural, conversational English.',
  },
  {
    id: 'taglish',
    label: 'Taglish (PH)',
    emoji: '🇵🇭',
    instruction:
      'Speak in natural, effortless Filipino Taglish (code-switching smoothly between Tagalog and English like Filipino college/board exam students do—e.g. "Uy grabe ka, bakit yan pinili mo?!", "Gets mo na?", "Solid na memory trick..."). Keep technical exam terms in English so they match the actual test.',
  },
  {
    id: 'tagalog',
    label: 'Tagalog',
    emoji: '🇵🇭',
    instruction:
      'Speak primarily in natural, modern conversational Tagalog (keeping official scientific/exam terms clear).',
  },
  {
    id: 'conyo',
    label: 'Conyo / Gen-Z PH',
    emoji: '💅',
    instruction:
      'Speak in hilarious, expressive Filipino Gen-Z / Conyo Taglish ("bro, like, seriously?!", "charot pero listen up", "grabe the audacity of that distractor", "slay"). Still teach the exact real exam concept clearly!',
  },
];

export function getLanguageInstruction(id: TutorLanguageId | undefined): string {
  return (
    TUTOR_LANGUAGES.find((l) => l.id === id)?.instruction ||
    TUTOR_LANGUAGES[0].instruction
  );
}

const PH_VOICE_SET = new Set<VoxaVoiceId>(['Rosa', 'James', 'Angelo', 'Blessica']);
const TAGALOG_NATIVE_SET = new Set<VoxaVoiceId>(['Angelo', 'Blessica']);

export function isFilipinoVoice(voice: VoxaVoiceId | undefined): boolean {
  return Boolean(voice && PH_VOICE_SET.has(voice));
}

/**
 * Single source of truth for auto-selecting an authentic voice when a user
 * switches tutor language across Onboarding, Practice, Tutor, and Settings.
 */
export function getRecommendedVoiceForLanguage(
  lang: TutorLanguageId,
  currentVoice?: VoxaVoiceId
): VoxaVoiceId {
  if (lang === 'tagalog') {
    return currentVoice && TAGALOG_NATIVE_SET.has(currentVoice)
      ? currentVoice
      : 'Angelo';
  }
  if (lang === 'taglish' || lang === 'conyo') {
    return currentVoice && PH_VOICE_SET.has(currentVoice)
      ? currentVoice
      : 'Rosa';
  }
  return currentVoice && !PH_VOICE_SET.has(currentVoice)
    ? currentVoice
    : 'Zephyr';
}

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
    speechRate: 1.03,
    speechPitch: 1.04,
  },
  {
    id: 'buddy',
    label: 'Chill Study Buddy',
    emoji: '😎',
    shortDesc: 'Casual, friendly, relatable jokes',
    systemTone:
      'Talk like a super smart, chill best friend studying together at 2 AM. Use casual, natural everyday language, crack light jokes, and use super relatable analogies.',
    voiceStyle: 'casually, warmly, and naturally like a fun best friend chatting',
    speechRate: 1.06,
    speechPitch: 1.02,
  },
  {
    id: 'playful',
    label: 'Playful Roast',
    emoji: '😏',
    shortDesc: 'Sarcastic teasing + funny memory hooks',
    systemTone:
      'Be playfully sarcastic, cheeky, and hilarious—roast them lightly when they fall for a classic exam trap, then drop a crystal-clear explanation and a funny memory hook they will never forget.',
    voiceStyle: 'playfully, with witty humor and amused teasing energy',
    speechRate: 1.08,
    speechPitch: 1.03,
  },
  {
    id: 'savage',
    label: 'Savage Roast',
    emoji: '🌶️',
    shortDesc: 'Brutally sarcastic, cheeky & unfiltered banter',
    systemTone:
      'Be a brutally funny, sarcastic, jokingly disrespectful comedy-roast study buddy! Tease them relentlessly when they pick a dumb answer ("bro what the hell was that pick?!", "damn, you really guessed with your eyes closed huh?"), use casual edgy/spicy banter and mild swearing naturally like a real best friend roasting you during late-night cramming—keep it hilarious and playful (never hateful or cruel), then immediately drop the real explanation and a killer memory trick so they actually ace the exam.',
    voiceStyle: 'sarcastically, cheekily, and dramatically like a hilarious comedy roast',
    speechRate: 1.1,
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
    speechPitch: 0.94,
  },
  {
    id: 'socratic',
    label: 'Socratic Professor',
    emoji: '🦉',
    shortDesc: 'Deep intuition & guiding questions',
    systemTone:
      'Teach like a brilliant, engaging university professor. Break down the first-principles "why" behind the concept and finish with one crisp thought-provoking question.',
    voiceStyle: 'thoughtfully, expressively, and engagingly like a favorite professor',
    speechRate: 0.98,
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
    speechRate: 1.12,
    speechPitch: 1.06,
  },
  {
    id: 'custom',
    label: 'Custom Vibe',
    emoji: '✨',
    shortDesc: 'Write your own personality or language',
    systemTone: 'Follow the student’s custom tutor personality instructions closely.',
    voiceStyle: 'expressively and naturally matching the persona',
    speechRate: 1.04,
    speechPitch: 1.0,
  },
];

export function getAttitudeConfig(
  id: TutorAttitudeId | undefined,
  customAttitude?: string,
  allowSpicyBanter?: boolean
): { option: TutorAttitudeOption; instruction: string } {
  const option =
    TUTOR_ATTITUDES.find((a) => a.id === id) || TUTOR_ATTITUDES[0];

  const spicyNote =
    allowSpicyBanter && option.id !== 'savage'
      ? ' The student enabled Spicy Unfiltered Banter mode, so feel free to be extra sarcastic, cheeky, jokingly disrespectful, and drop casual mild swearing (like "damn", "hell", "crap", "bullshit") for comedic effect while teaching!'
      : '';

  if (option.id === 'custom' && customAttitude?.trim()) {
    return {
      option: {
        ...option,
        voiceStyle: `in this exact style: ${customAttitude.trim()}`,
      },
      instruction: `Adopt this exact tutor attitude/personality requested by the student: "${customAttitude.trim()}". Stay accurate, helpful, and conversational.${spicyNote}`,
    };
  }

  return { option, instruction: `${option.systemTone}${spicyNote}` };
}
