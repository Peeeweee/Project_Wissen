import type { AppSettings, Flashcard } from '../types';
import { generateFlashcards, scanPhotoNotes } from './aiService';
import { extractTextFromFile } from './fileParser';

export interface ImportedDeckResult {
  title: string;
  cards: Flashcard[];
  method: 'mcq-parser' | 'qa-parser' | 'ai-extracted';
  answerKeyMatched: number;
  topicsDetected: string[];
}

interface ParsedMcq {
  num: number;
  topic: string;
  question: string;
  options: string[];
}

function cleanOptionText(raw: string): string {
  return raw
    .replace(/^[\s•●▪◦\-*]+/, '')
    .replace(/^\(?[A-Da-d][.)]\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parses an Answer Key section into a map of questionNumber -> { letterIndex, explanation }.
 * Handles clean tables as well as wrapped PDF OCR numbers like "10\n0 B" or "106B".
 */
function parseAnswerKey(
  answerSection: string,
  optionsByNum: Map<number, string[]>
): Map<number, { idx: number; explanation?: string }> {
  const result = new Map<number, { idx: number; explanation?: string }>();
  if (!answerSection.trim()) return result;

  // Normalize wrapped digits like "10\n0" -> "100", "14\n8" -> "148", "20\n0" -> "200"
  const normalized = answerSection
    .replace(/\r/g, '\n')
    .replace(/(^|\n)(\d{1,2})\n(\d)(?=\s*[A-D]\b)/g, '$1$2$3 ')
    .replace(/(\b\d{1,3})([A-D])\b/g, '$1 $2');

  const lines = normalized
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // Merge multi-line rows belonging to the same question number
  const entries: Array<{ num: number; letter: string; rest: string }> = [];
  for (const line of lines) {
    // Skip header lines like "# Ans Correct Answer Why"
    if (/^(✅|#|ans\b|correct answer|why\b|good luck)/i.test(line)) continue;

    const match = line.match(/^(\d{1,3})\s+([A-D])(?:\b|[.)])\s*(.*)$/);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num >= 1 && num <= 500) {
        entries.push({
          num,
          letter: match[2].toUpperCase(),
          rest: match[3].trim(),
        });
        continue;
      }
    }
    // Continuation line for the previous answer key entry
    if (entries.length > 0) {
      entries[entries.length - 1].rest = `${entries[entries.length - 1].rest} ${line}`.trim();
    }
  }

  for (const entry of entries) {
    const idx = entry.letter.charCodeAt(0) - 65; // A=0, B=1, C=2, D=3
    let explanation = entry.rest.replace(/\s+/g, ' ').trim();

    // If the answer text is repeated before the "Why" explanation, strip the repeated option text
    const opts = optionsByNum.get(entry.num);
    const chosenOpt = opts?.[idx];
    if (chosenOpt && explanation.toLowerCase().startsWith(chosenOpt.toLowerCase())) {
      explanation = explanation.slice(chosenOpt.length).replace(/^[\s\-–—:]+/, '').trim();
    }

    result.set(entry.num, {
      idx,
      explanation: explanation.length >= 4 ? explanation : undefined,
    });
  }

  return result;
}

/**
 * Deterministically parses numbered Multiple-Choice Question banks (even 200+ questions!)
 * with section headers and optional Answer Keys.
 */
export function parseStructuredMcqText(
  rawText: string,
  defaultTopic: string,
  courseId?: string
): { cards: Flashcard[]; answerKeyMatched: number; topics: string[] } | null {
  const normalized = rawText.replace(/\r/g, '\n');

  // Locate Answer Key split if present (search after first 25% of document so we don't hit a table of contents)
  const searchFrom = Math.floor(normalized.length * 0.2);
  const tailSlice = normalized.slice(searchFrom);
  const akMatch = tailSlice.match(/(?:^|\n)\s*(?:✅\s*)?ANSWER\s+KEY\b/i);
  const questionsText = akMatch && akMatch.index !== undefined
    ? normalized.slice(0, searchFrom + akMatch.index)
    : normalized;
  const answerKeyText = akMatch && akMatch.index !== undefined
    ? normalized.slice(searchFrom + akMatch.index)
    : '';

  const lines = questionsText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const parsed: ParsedMcq[] = [];
  let currentTopic = defaultTopic;
  let currentQ: ParsedMcq | null = null;

  const flushQuestion = () => {
    if (currentQ && currentQ.question.trim() && currentQ.options.length >= 2) {
      parsed.push(currentQ);
    }
    currentQ = null;
  };

  for (const line of lines) {
    // Detect section / topic headings like "Part A: Cleavage Basics" or "LESSON 7 – Neural Tube..."
    const headingMatch = line.match(
      /^(?:Part\s+[A-Z0-9]+\s*[:–—-]\s*.+|LESSON\s+\d+\s*[:–—-]\s*.+|UNIT\s+\d+\s*[:–—-]\s*.+|CHAPTER\s+\d+\s*[:–—-]\s*.+)$/i
    );
    if (headingMatch) {
      flushQuestion();
      currentTopic = line
        .replace(/^(?:Part\s+[A-Z0-9]+|LESSON\s+\d+|UNIT\s+\d+|CHAPTER\s+\d+)\s*[:–—-]\s*/i, '')
        .trim() || line.trim();
      continue;
    }

    // Detect numbered question start: "1. Cleavage is best described as:"
    const qMatch = line.match(/^(\d{1,3})\.\s+(.+)$/);
    if (qMatch) {
      const qNum = parseInt(qMatch[1], 10);
      if (qNum >= 1 && qNum <= 500) {
        flushQuestion();
        currentQ = {
          num: qNum,
          topic: currentTopic,
          question: qMatch[2].trim(),
          options: [],
        };
        continue;
      }
    }

    // Detect option line: "• A. ..." or "● B. ..." or "A) ..."
    const optMatch = line.match(/^[\s•●▪◦\-*]*\(?([A-D])[.)]\s+(.+)$/);
    if (optMatch && currentQ) {
      currentQ.options.push(cleanOptionText(optMatch[2]));
      continue;
    }

    // Append continuation text to last option or question stem
    if (currentQ) {
      if (currentQ.options.length > 0) {
        currentQ.options[currentQ.options.length - 1] = `${
          currentQ.options[currentQ.options.length - 1]
        } ${line}`.trim();
      } else {
        currentQ.question = `${currentQ.question} ${line}`.trim();
      }
    }
  }
  flushQuestion();

  if (parsed.length < 2) return null;

  const optionsByNum = new Map<number, string[]>();
  parsed.forEach((p) => optionsByNum.set(p.num, p.options));

  const answerMap = parseAnswerKey(answerKeyText, optionsByNum);
  const now = new Date().toISOString();
  const topicSet = new Set<string>();
  let answerKeyMatched = 0;

  const cards: Flashcard[] = parsed.map((p, idx) => {
    const ans = answerMap.get(p.num);
    const validIdx =
      ans && ans.idx >= 0 && ans.idx < p.options.length ? ans.idx : undefined;
    if (validIdx !== undefined) answerKeyMatched += 1;

    topicSet.add(p.topic);

    const correctText =
      validIdx !== undefined
        ? p.options[validIdx]
        : p.options[0];

    return {
      id: `fc-imp-${Date.now()}-${idx}`,
      ...(courseId ? { courseId } : {}),
      topic: p.topic,
      front: p.question,
      back: correctText,
      mnemonic: ans?.explanation,
      choices: p.options.slice(0, 4),
      correctChoiceIndex: validIdx ?? 0,
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      nextReviewAt: now,
    };
  });

  return {
    cards,
    answerKeyMatched,
    topics: Array.from(topicSet),
  };
}

/**
 * Parses simple Q:/A: or Term - Definition lists when not an MCQ bank.
 */
function parseSimpleQaText(
  rawText: string,
  defaultTopic: string,
  courseId?: string
): Flashcard[] | null {
  const lines = rawText
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const pairs: Array<{ front: string; back: string }> = [];
  for (let i = 0; i < lines.length; i++) {
    const qLine = lines[i].match(/^Q(?:uestion)?\s*\d*[:.)]\s*(.+)$/i);
    if (qLine && i + 1 < lines.length) {
      const aLine = lines[i + 1].match(/^A(?:nswer)?\s*\d*[:.)]\s*(.+)$/i);
      if (aLine) {
        pairs.push({ front: qLine[1].trim(), back: aLine[1].trim() });
        i += 1;
      }
    }
  }

  if (pairs.length < 2) return null;
  const now = new Date().toISOString();
  return pairs.map((p, idx) => ({
    id: `fc-qa-${Date.now()}-${idx}`,
    ...(courseId ? { courseId } : {}),
    topic: defaultTopic,
    front: p.front,
    back: p.back,
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    nextReviewAt: now,
  }));
}

/**
 * Unified File / Photo OCR → Flashcards & Multiple-Choice Importer.
 * 1. If Image: runs Gemini Vision OCR to transcribe text.
 * 2. If PDF/TXT/MD/CSV: extracts structured text preserving line breaks.
 * 3. Deterministically parses MCQ banks (even 200+ questions + Answer Key!) or Q&A lists.
 * 4. For regular lecture notes/prose, falls back to AI flashcard generation.
 */
export async function importStudyFileToFlashcards(params: {
  file: File;
  settings: AppSettings;
  courseId?: string;
  fallbackCount?: number;
}): Promise<ImportedDeckResult> {
  const { file, settings, courseId, fallbackCount = 15 } = params;
  const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();

  let extractedText = '';
  let title = cleanTitle || 'Imported Deck';

  if (file.type.startsWith('image/')) {
    const scanned = await scanPhotoNotes(file);
    extractedText = scanned.content;
    title = scanned.title || title;
  } else {
    const extracted = await extractTextFromFile(file);
    extractedText = extracted.text;
  }

  // 1. Try deterministic MCQ + Answer Key parser (handles 200+ questions instantly!)
  const mcqResult = parseStructuredMcqText(extractedText, title, courseId);
  if (mcqResult && mcqResult.cards.length >= 2) {
    return {
      title,
      cards: mcqResult.cards,
      method: 'mcq-parser',
      answerKeyMatched: mcqResult.answerKeyMatched,
      topicsDetected: mcqResult.topics,
    };
  }

  // 2. Try simple Q:/A: parser
  const qaCards = parseSimpleQaText(extractedText, title, courseId);
  if (qaCards && qaCards.length >= 2) {
    return {
      title,
      cards: qaCards,
      method: 'qa-parser',
      answerKeyMatched: qaCards.length,
      topicsDetected: [title],
    };
  }

  // 3. Fallback: AI transcribes prose notes into flashcards
  const aiRes = await generateFlashcards({
    settings,
    topic: title,
    count: fallbackCount,
    materialContext: extractedText,
    includeMnemonics: true,
  });

  const tagged = aiRes.data.map((c) => ({
    ...c,
    ...(courseId ? { courseId } : {}),
  }));

  return {
    title,
    cards: tagged,
    method: 'ai-extracted',
    answerKeyMatched: tagged.length,
    topicsDetected: Array.from(new Set(tagged.map((c) => c.topic))),
  };
}
