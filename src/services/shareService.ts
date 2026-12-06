import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Flashcard } from '../types';

export interface SharedDeckPayload {
  slug?: string;
  creatorName: string;
  title: string;
  examName: string;
  cards: Array<{
    topic: string;
    front: string;
    back: string;
    mnemonic?: string;
    choices?: string[];
    correctChoiceIndex?: number;
  }>;
  challengeScore?: number;
  challengeRank?: string;
}

function makeSlug(title: string): string {
  const base =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 22) || 'deck';
  const rand = Math.random().toString(36).slice(2, 6);
  return `${base}-${rand}`;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64url: string): string {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
  const binary = atob(b64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Publishes a shareable deck / Arena challenge link.
 * - Uses Supabase `shared_decks` for short `/?share=<slug>` links when configured.
 * - Falls back seamlessly to a self-contained `#deck=<base64url>` link (up to 25 cards)
 *   so 1-click sharing works out of the box with zero backend config!
 */
export async function createShareableDeckLink(params: {
  creatorName: string;
  title: string;
  examName: string;
  cards: Flashcard[];
  challengeScore?: number;
  challengeRank?: string;
}): Promise<{ url: string; mode: 'cloud' | 'inline'; cardCount: number }> {
  const compactCards = params.cards.slice(0, isSupabaseConfigured ? 200 : 25).map((c) => ({
    topic: c.topic,
    front: c.front,
    back: c.back,
    ...(c.mnemonic ? { mnemonic: c.mnemonic } : {}),
    ...(c.choices && c.choices.length >= 2
      ? { choices: c.choices, correctChoiceIndex: c.correctChoiceIndex ?? 0 }
      : {}),
  }));

  if (supabase && isSupabaseConfigured) {
    try {
      const slug = makeSlug(params.title);
      const { error } = await supabase.from('shared_decks').insert({
        slug,
        creator_name: params.creatorName || 'Wissen Scholar',
        title: params.title,
        exam_name: params.examName,
        cards: compactCards,
        challenge_score: params.challengeScore ?? null,
        challenge_rank: params.challengeRank ?? null,
      });
      if (!error) {
        return {
          url: `${window.location.origin}/?share=${encodeURIComponent(slug)}`,
          mode: 'cloud',
          cardCount: compactCards.length,
        };
      }
    } catch {
      // Fall through to inline link
    }
  }

  const inlinePayload: SharedDeckPayload = {
    creatorName: params.creatorName || 'Wissen Scholar',
    title: params.title,
    examName: params.examName,
    cards: compactCards.slice(0, 20),
    ...(params.challengeScore !== undefined
      ? { challengeScore: params.challengeScore }
      : {}),
    ...(params.challengeRank ? { challengeRank: params.challengeRank } : {}),
  };

  const encoded = toBase64Url(JSON.stringify(inlinePayload));
  return {
    url: `${window.location.origin}/#deck=${encoded}`,
    mode: 'inline',
    cardCount: inlinePayload.cards.length,
  };
}

/**
 * Checks the current browser URL for either `/?share=<slug>` or `/#deck=<base64url>`.
 */
export async function resolveSharedDeckFromUrl(): Promise<SharedDeckPayload | null> {
  if (typeof window === 'undefined') return null;

  const url = new URL(window.location.href);
  const slug = url.searchParams.get('share')?.trim();

  if (slug && supabase && isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from('shared_decks')
        .select('*')
        .eq('slug', slug)
        .maybeSingle();
      if (!error && data) {
        return {
          slug,
          creatorName: String(data.creator_name || 'Wissen Scholar'),
          title: String(data.title || 'Shared Deck'),
          examName: String(data.exam_name || data.title || 'Shared Exam'),
          cards: Array.isArray(data.cards) ? data.cards : [],
          challengeScore:
            typeof data.challenge_score === 'number'
              ? data.challenge_score
              : undefined,
          challengeRank:
            typeof data.challenge_rank === 'string'
              ? data.challenge_rank
              : undefined,
        };
      }
    } catch {
      return null;
    }
  }

  const hash = window.location.hash || '';
  if (hash.startsWith('#deck=')) {
    try {
      const decoded = fromBase64Url(hash.slice('#deck='.length));
      const parsed = JSON.parse(decoded) as SharedDeckPayload;
      if (parsed && Array.isArray(parsed.cards) && parsed.cards.length > 0) {
        return parsed;
      }
    } catch {
      return null;
    }
  }

  return null;
}

export function clearSharedDeckFromUrl(): void {
  if (typeof window === 'undefined') return;
  const cleanUrl = window.location.origin + window.location.pathname;
  window.history.replaceState({}, document.title, cleanUrl);
}
