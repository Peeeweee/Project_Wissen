import type { AiModelOption, AiProviderId } from '../types';

export const AI_MODEL_CATALOG: AiModelOption[] = [
  {
    id: 'auto',
    provider: 'auto',
    name: 'Wissavox Auto (Recommended)',
    tagline: 'Automatically picks Gemini 3 Flash with instant Groq fallback — 100% free',
    badge: 'Auto • Free',
  },
  {
    id: 'gemini-3-flash-preview',
    provider: 'gemini',
    name: 'Google Gemini 3 Flash',
    tagline: 'Google’s newest fast reasoning model for tutoring & study plans',
    badge: 'Gemini 3',
  },
  {
    id: 'gemini-3.1-flash-lite',
    provider: 'gemini',
    name: 'Google Gemini 3.1 Flash-Lite',
    tagline: 'Ultra-fast next-gen Gemini 3.1 for snappy quizzes & flashcards',
    badge: 'Gemini 3.1',
  },
  {
    id: 'openai/gpt-oss-120b',
    provider: 'groq',
    name: 'GPT-OSS 120B (Groq)',
    tagline: 'Open-weights 120B reasoning powerhouse at blazing Groq speed',
    badge: '120B • Fast',
  },
  {
    id: 'qwen/qwen3.8-27b',
    provider: 'groq',
    name: 'Qwen 3.8 27B (Groq)',
    tagline: 'Strong STEM, math, coding, and multilingual exam reasoning',
    badge: 'STEM',
  },
  {
    id: 'openai/gpt-oss-20b',
    provider: 'groq',
    name: 'GPT-OSS 20B (Groq)',
    tagline: 'Instant low-latency responses for rapid practice drills',
    badge: 'Ultra Fast',
  },
  {
    id: 'openai-fast',
    provider: 'free-cloud',
    name: 'Instant Cloud Backup',
    tagline: 'Built-in zero-key backup AI whenever you need an extra fallback',
    badge: 'Backup',
  },
  {
    id: 'llama3.2',
    provider: 'ollama',
    name: 'Local Ollama (Offline)',
    tagline: '100% private on-device AI running on your own computer',
    badge: 'Offline',
  },
];

export const ADMIN_PROVIDERS: Array<{
  id: Exclude<AiProviderId, 'auto' | 'free-cloud' | 'ollama'>;
  label: string;
  placeholder: string;
  keyUrl: string;
}> = [
  {
    id: 'gemini',
    label: 'Google Gemini (Gemini 3 & 3.1 — Free Tier)',
    placeholder: 'AIzaSy... or AQ....',
    keyUrl: 'https://aistudio.google.com/app/apikey',
  },
  {
    id: 'groq',
    label: 'Groq (GPT-OSS 120B & Qwen 3.8 — Free Tier)',
    placeholder: 'gsk_...',
    keyUrl: 'https://console.groq.com/keys',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter (Optional Multi-Model Gateway)',
    placeholder: 'sk-or-...',
    keyUrl: 'https://openrouter.ai/keys',
  },
];

export function getModelDisplayLabel(provider: AiProviderId, modelId: string): string {
  const exact = AI_MODEL_CATALOG.find(
    (m) => m.provider === provider && m.id === modelId
  );
  if (exact) return exact.name;
  if (provider === 'auto') return 'Wissavox Auto';
  if (provider === 'free-cloud') return 'Instant Cloud Backup';
  return modelId || 'Wissavox AI';
}
