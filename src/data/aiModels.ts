import type { AiModelOption, AiProviderId } from '../types';

export const AI_MODEL_CATALOG: AiModelOption[] = [
  {
    id: 'auto',
    provider: 'auto',
    name: 'Wissavox Auto (Recommended)',
    tagline: 'Automatically picks the best available AI — zero setup required',
    badge: 'Instant',
  },
  {
    id: 'openai-fast',
    provider: 'free-cloud',
    name: 'Instant Cloud AI',
    tagline: 'Free built-in cloud AI — works immediately with no API key',
    badge: 'Free • No Key',
  },
  {
    id: 'gemini-3-flash-preview',
    provider: 'gemini',
    name: 'Google Gemini 3 Flash',
    tagline: 'Next-gen fast multimodal reasoning from Google',
    badge: 'Gemini 3',
  },
  {
    id: 'gemini-3-pro-preview',
    provider: 'gemini',
    name: 'Google Gemini 3 Pro',
    tagline: 'Deepest step-by-step exam analysis & complex STEM',
    badge: 'Gemini 3',
  },
  {
    id: 'gemini-2.5-flash',
    provider: 'gemini',
    name: 'Google Gemini 2.5 Flash',
    tagline: 'Balanced speed and accuracy for daily study drills',
    badge: 'Google',
  },
  {
    id: 'gpt-4o-mini',
    provider: 'openai',
    name: 'OpenAI GPT-4o Mini',
    tagline: 'Crisp, reliable explanations and structured quizzes',
    badge: 'OpenAI',
  },
  {
    id: 'gpt-4o',
    provider: 'openai',
    name: 'OpenAI GPT-4o',
    tagline: 'Flagship tutoring for nuanced essay & reasoning exams',
    badge: 'OpenAI',
  },
  {
    id: 'claude-sonnet-4-20250514',
    provider: 'anthropic',
    name: 'Anthropic Claude Sonnet 4',
    tagline: 'Exceptional clarity for reading comprehension & writing',
    badge: 'Claude',
  },
  {
    id: 'claude-3-5-haiku-latest',
    provider: 'anthropic',
    name: 'Anthropic Claude 3.5 Haiku',
    tagline: 'Snappy, concise flashcard and concept explanations',
    badge: 'Claude',
  },
  {
    id: 'llama-3.3-70b-versatile',
    provider: 'groq',
    name: 'Llama 3.3 70B (Groq)',
    tagline: 'Ultra-fast open-weights AI for instant quiz generation',
    badge: 'Ultra Fast',
  },
  {
    id: 'google/gemini-3-flash-preview',
    provider: 'openrouter',
    name: 'OpenRouter • Gemini 3 / Multi-Model',
    tagline: 'Unified gateway to Gemini 3, Claude, GPT-4o & DeepSeek',
    badge: 'Gateway',
  },
  {
    id: 'llama3.2',
    provider: 'ollama',
    name: 'Local Ollama (Offline)',
    tagline: '100% private on-device AI running on your computer',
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
    label: 'Google Gemini (Gemini 3 & 2.5)',
    placeholder: 'AIzaSy...',
    keyUrl: 'https://aistudio.google.com/app/apikey',
  },
  {
    id: 'openai',
    label: 'OpenAI (GPT-4o / GPT-4o Mini)',
    placeholder: 'sk-...',
    keyUrl: 'https://platform.openai.com/api-keys',
  },
  {
    id: 'anthropic',
    label: 'Anthropic (Claude Sonnet 4 / Haiku)',
    placeholder: 'sk-ant-...',
    keyUrl: 'https://console.anthropic.com/settings/keys',
  },
  {
    id: 'groq',
    label: 'Groq (Llama 3.3 — Free Tier)',
    placeholder: 'gsk_...',
    keyUrl: 'https://console.groq.com/keys',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter (All Models in 1 Key)',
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
  if (provider === 'free-cloud') return 'Instant Cloud AI';
  return modelId || 'Wissavox AI';
}
