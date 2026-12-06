import type { Flashcard } from '../types';

function slugifyFileName(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'wissen-deck'
  );
}

function triggerDownload(content: string, fileName: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsvCell(val: string): string {
  const safe = String(val ?? '').replace(/\r?\n/g, ' ');
  if (/[",]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function sanitizeAnkiField(val: string): string {
  return String(val ?? '')
    .replace(/\t/g, ' ')
    .replace(/\r?\n/g, '<br>')
    .trim();
}

/**
 * Exports flashcards to an Anki-ready Tab-Separated Values (.txt) file
 * with headers so Anki Desktop / AnkiDroid imports Front, Back, Mnemonic & Tags in 1 click.
 */
export function exportFlashcardsToAnkiTsv(
  cards: Flashcard[],
  deckName: string
): void {
  const header = [
    '#separator:tab',
    '#html:true',
    '#columns:Front\tBack\tTags',
  ];
  const rows = cards.map((card) => {
    const front = sanitizeAnkiField(card.front);
    const backParts = [sanitizeAnkiField(card.back)];
    if (card.mnemonic?.trim()) {
      backParts.push(`<i>💡 Memory Hook: ${sanitizeAnkiField(card.mnemonic)}</i>`);
    }
    const tag = slugifyFileName(card.topic || deckName).replace(/-/g, '_');
    return `${front}\t${backParts.join('<br><br>')}\twissen_${tag}`;
  });
  const payload = [...header, ...rows].join('\n');
  triggerDownload(
    payload,
    `${slugifyFileName(deckName)}-anki.txt`,
    'text/tab-separated-values;charset=utf-8'
  );
}

/**
 * Exports flashcards to RFC-4180 CSV (compatible with Excel, Google Sheets, Quizlet, and Anki).
 */
export function exportFlashcardsToCsv(
  cards: Flashcard[],
  deckName: string
): void {
  const headers = [
    'Topic',
    'Front',
    'Back',
    'Mnemonic',
    'Option A',
    'Option B',
    'Option C',
    'Option D',
    'Correct Option',
  ];
  const rows = cards.map((c) => {
    const choices = c.choices || [];
    const correctLetter =
      typeof c.correctChoiceIndex === 'number' && choices[c.correctChoiceIndex]
        ? String.fromCharCode(65 + c.correctChoiceIndex)
        : '';
    return [
      c.topic,
      c.front,
      c.back,
      c.mnemonic || '',
      choices[0] || '',
      choices[1] || '',
      choices[2] || '',
      choices[3] || '',
      correctLetter,
    ]
      .map(escapeCsvCell)
      .join(',');
  });
  const csv = [headers.join(','), ...rows].join('\n');
  triggerDownload(
    csv,
    `${slugifyFileName(deckName)}-flashcards.csv`,
    'text/csv;charset=utf-8'
  );
}

/**
 * Downloads a sanitized JSON backup of the entire Wissen study workspace (zero API keys).
 */
export function exportWorkspaceBackupJson(snapshot: unknown): void {
  const dateStr = new Date().toISOString().slice(0, 10);
  const payload = JSON.stringify(
    {
      format: 'wissen-backup-v1',
      exportedAt: new Date().toISOString(),
      data: snapshot,
    },
    null,
    2
  );
  triggerDownload(
    payload,
    `wissen-backup-${dateStr}.json`,
    'application/json;charset=utf-8'
  );
}

/**
 * Reads and validates a Wissen JSON backup file.
 */
export async function parseWorkspaceBackupFile(
  file: File
): Promise<Record<string, unknown>> {
  const raw = await file.text();
  const parsed = JSON.parse(raw) as {
    format?: string;
    data?: Record<string, unknown>;
  } & Record<string, unknown>;

  const candidate =
    parsed && parsed.format === 'wissen-backup-v1' && parsed.data
      ? parsed.data
      : parsed;

  if (
    !candidate ||
    typeof candidate !== 'object' ||
    (!candidate.studyPlan && !Array.isArray(candidate.flashcards))
  ) {
    throw new Error('This file is not a valid Wissen backup JSON.');
  }

  return candidate;
}
