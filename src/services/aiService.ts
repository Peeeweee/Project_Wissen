import {
  getAttitudeConfig,
  getLanguageInstruction,
} from '../data/tutorAttitudes';
import type {
  AiProviderId,
  AppSettings,
  ChatMessage,
  Flashcard,
  QuizQuestion,
  StudyDay,
  StudyPlan,
} from '../types';

export interface AiCallResult<T> {
  data: T;
  providerUsed: string;
  modelUsed: string;
  usedOfflineFallback?: boolean;
  notice?: string;
}

export interface ServerAiStatus {
  ready: boolean;
  serverProviders: Record<string, boolean>;
}

function extractJson<T>(raw: string): T {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const firstBracket = cleaned.indexOf('[');
    let start = -1;
    let end = -1;

    if (firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) {
      start = firstBracket;
      end = cleaned.lastIndexOf(']');
    } else if (firstBrace !== -1) {
      start = firstBrace;
      end = cleaned.lastIndexOf('}');
    }

    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as T;
    }
    throw new Error('Could not parse structured AI response.');
  }
}

export async function fetchServerAiStatus(): Promise<ServerAiStatus> {
  try {
    const res = await fetch('/api/ai/status');
    if (res.ok) {
      return (await res.json()) as ServerAiStatus;
    }
  } catch {
    // ignore if static build without dev proxy
  }
  return {
    ready: true,
    serverProviders: { 'free-cloud': true },
  };
}

function getClientKeyForProvider(
  settings: AppSettings,
  provider: AiProviderId
): string {
  if (provider === 'gemini') {
    return (
      settings.adminKeys?.gemini ||
      settings.geminiApiKey ||
      ''
    ).trim();
  }
  return (settings.adminKeys?.[provider] || '').trim();
}

async function callAiRaw(
  settings: AppSettings,
  messages: Array<{ role: 'user' | 'assistant'; content: string }>,
  options?: {
    systemInstruction?: string;
    jsonMode?: boolean;
    temperature?: number;
    preferFastGroq?: boolean;
  }
): Promise<{ text: string; providerUsed: string; modelUsed: string; fellBack?: boolean }> {
  const baseProvider = settings.aiProvider || 'auto';
  const provider =
    options?.preferFastGroq && baseProvider === 'auto' ? 'groq' : baseProvider;
  const model =
    options?.preferFastGroq && baseProvider === 'auto'
      ? 'openai/gpt-oss-20b'
      : settings.aiModel || 'auto';
  const clientApiKey = getClientKeyForProvider(settings, provider);

  const attempt = async () => {
    const response = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider,
        model,
        messages,
        systemInstruction: options?.systemInstruction,
        jsonMode: options?.jsonMode,
        temperature: options?.temperature ?? 0.5,
        clientApiKey: clientApiKey || undefined,
        ollamaUrl: settings.ollamaUrl || undefined,
      }),
    });

    const data = (await response.json().catch(() => null)) as {
      text?: string;
      providerUsed?: string;
      modelUsed?: string;
      fellBack?: boolean;
      error?: string;
    } | null;

    if (!response.ok || !data?.text) {
      throw new Error(data?.error || `AI service returned HTTP ${response.status}`);
    }

    return {
      text: data.text,
      providerUsed: data.providerUsed || provider,
      modelUsed: data.modelUsed || model,
      fellBack: data.fellBack,
    };
  };

  try {
    return await attempt();
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    // If free cloud tier briefly rate-limited, retry once after a short pause
    if (/limit|rate|429|retry/i.test(msg)) {
      await new Promise((r) => setTimeout(r, 2500));
      return await attempt();
    }
    throw err;
  }
}

export async function testAiConnection(
  settings: AppSettings
): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await callAiRaw(
      settings,
      [{ role: 'user', content: 'Reply with exactly: Ready!' }],
      { temperature: 0 }
    );
    return {
      ok: true,
      message: res.fellBack
        ? `Ready! Routed smoothly via Instant Cloud AI (${res.modelUsed}).`
        : `Connected cleanly using ${res.modelUsed}.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Could not connect to AI.',
    };
  }
}

export async function generateStudyPlan(params: {
  settings: AppSettings;
  examName: string;
  targetScore: string;
  examDate: string;
  dailyMinutes: number;
  weakTopics?: string[];
  materialContext?: string;
  unitCount?: number;
  tasksPerUnit?: number;
  questionsPerQuiz?: number;
  customUnitTopics?: string[];
}): Promise<AiCallResult<StudyPlan>> {
  const safeUnits = Math.max(1, Math.min(12, Math.round(params.unitCount || 5)));
  const safeTasksPerUnit = Math.max(
    1,
    Math.min(6, Math.round(params.tasksPerUnit || 3))
  );
  const safeQuestionsPerQuiz = Math.max(
    3,
    Math.min(25, Math.round(params.questionsPerQuiz || 5))
  );

  const customTopicLines = (params.customUnitTopics || [])
    .slice(0, safeUnits)
    .map((t, i) => (t.trim() ? `  - Unit ${i + 1}: ${t.trim()}` : null))
    .filter(Boolean);

  const prompt = `Create a structured ${safeUnits}-unit personalized exam study roadmap for:
- Exam / Subject: ${params.examName}
- Number of Units / Stages: EXACTLY ${safeUnits} units (dayNumber 1 through ${safeUnits})
- Lessons / Tasks per Unit: EXACTLY ${safeTasksPerUnit} concise tasks per unit
- Target Score / Goal: ${params.targetScore}
- Exam Date: ${params.examDate}
- Daily Study Time: ${params.dailyMinutes} minutes
${customTopicLines.length > 0 ? `- User-Specified Unit Topics (MUST follow these exact focus topics for those units; auto-fill any unspecified units logically):\n${customTopicLines.join('\n')}` : ''}
${params.weakTopics?.length ? `- Priority Weak Areas: ${params.weakTopics.join(', ')}` : ''}
${params.materialContext ? `- Reference Notes Excerpt:\n${params.materialContext.slice(0, 4500)}` : ''}

Return ONLY valid JSON (no markdown, no commentary) matching this exact shape:
{
  "summary": "2-sentence motivating strategy overview",
  "days": [
    {
      "dayNumber": 1,
      "label": "Unit 1 — Foundations",
      "focusTopic": "Core topic name",
      "tasks": [
        {
          "title": "Actionable task title",
          "topic": "Specific subtopic",
          "durationMinutes": 20,
          "type": "reading",
          "description": "1-sentence clear instruction"
        }
      ]
    }
  ]
}
Use task types only from: "reading", "quiz", "flashcards", "review". Include EXACTLY ${safeUnits} units in "days" and EXACTLY ${safeTasksPerUnit} tasks per unit.`;

  try {
    const { text, providerUsed, modelUsed } = await callAiRaw(
      params.settings,
      [{ role: 'user', content: prompt }],
      {
        systemInstruction:
          'You are Voxa, an expert academic learning designer. Output strictly valid JSON only.',
        jsonMode: true,
        temperature: 0.4,
      }
    );

    const parsed = extractJson<{
      summary: string;
      days: Array<{
        dayNumber: number;
        label: string;
        focusTopic: string;
        tasks: Array<{
          title: string;
          topic: string;
          durationMinutes: number;
          type: 'reading' | 'quiz' | 'flashcards' | 'review';
          description?: string;
        }>;
      }>;
    }>(text);

    const days: StudyDay[] = (parsed.days || []).slice(0, safeUnits).map((d, idx) => {
      const userTopic = params.customUnitTopics?.[idx]?.trim();
      const focusTopic = userTopic || d.focusTopic || params.examName;
      return {
        id: `day-${Date.now()}-${idx}`,
        dayNumber: idx + 1,
        label: d.label || `Unit ${idx + 1} — ${focusTopic}`,
        focusTopic,
        tasks: (d.tasks || []).slice(0, safeTasksPerUnit).map((t, tIdx) => ({
          id: `task-${Date.now()}-${idx}-${tIdx}`,
          title: t.title,
          topic: t.topic || focusTopic,
          durationMinutes: Number(t.durationMinutes) || 15,
          type: ['reading', 'quiz', 'flashcards', 'review'].includes(t.type)
            ? t.type
            : 'reading',
          completed: false,
          description: t.description || '',
        })),
      };
    });

    if (days.length === 0) throw new Error('Empty roadmap');

    return {
      data: {
        id: `plan-${Date.now()}`,
        examName: params.examName,
        questionsPerQuiz: safeQuestionsPerQuiz,
        targetScore: params.targetScore,
        examDate: params.examDate,
        dailyMinutes: params.dailyMinutes,
        createdAt: new Date().toISOString(),
        summary: parsed.summary || `Focused study plan for ${params.examName}.`,
        days,
      },
      providerUsed,
      modelUsed,
    };
  } catch {
    return {
      data: buildOfflineStudyPlan({
        ...params,
        unitCount: safeUnits,
        tasksPerUnit: safeTasksPerUnit,
        questionsPerQuiz: safeQuestionsPerQuiz,
      }),
      providerUsed: 'offline',
      modelUsed: 'offline-smart',
      usedOfflineFallback: true,
      notice: 'Generated offline backup roadmap because the network was temporarily busy.',
    };
  }
}

export async function generateQuizQuestions(params: {
  settings: AppSettings;
  examName: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'adaptive';
  count: number;
  materialContext?: string;
}): Promise<AiCallResult<QuizQuestion[]>> {
  const safeCount = Math.max(1, Math.min(100, Math.round(params.count || 5)));
  const maxPerCall = 10;
  const chunkSizes: number[] = [];
  let remaining = safeCount;
  while (remaining > 0) {
    const take = Math.min(maxPerCall, remaining);
    chunkSizes.push(take);
    remaining -= take;
  }

  const allQuestions: QuizQuestion[] = [];
  let lastProvider = '';
  let lastModel = '';

  for (let chunkIdx = 0; chunkIdx < chunkSizes.length; chunkIdx++) {
    const batchCount = chunkSizes[chunkIdx];
    const existingStems =
      allQuestions.length > 0
        ? `\nAvoid repeating these already-written questions:\n${allQuestions
            .slice(-15)
            .map((q) => `- ${q.question}`)
            .join('\n')}`
        : '';

    const prompt = `Generate ${batchCount} high-quality multiple-choice exam questions.
- Exam / Subject: ${params.examName}
- Focus Topic: ${params.topic || 'Mixed high-yield concepts'}
- Difficulty: ${params.difficulty}
${params.materialContext ? `- Ground questions strictly in these study notes (cite exact [Page N] or section when available):\n${params.materialContext.slice(0, 5500)}` : ''}${existingStems}

Return ONLY a valid JSON object with a "questions" array (no markdown):
{
  "questions": [
    {
      "topic": "Specific concept",
      "difficulty": "medium",
      "question": "Clear exam-style question stem (use LaTeX $...$ for math/chemistry formulas if needed)",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Clear step-by-step explanation of why the correct answer is right.",
      "optionRationales": [
        "Why Option A is correct or a distractor trap (1 crisp sentence)",
        "Why Option B is correct or a distractor trap (1 crisp sentence)",
        "Why Option C is correct or a distractor trap (1 crisp sentence)",
        "Why Option D is correct or a distractor trap (1 crisp sentence)"
      ],
      ${params.materialContext ? '"sourcePageOrSection": "e.g., Page 4 — Pharmacology",\n      "sourceQuote": "Short verbatim 1-sentence excerpt from the notes proving the answer",\n      ' : ''}"hint": "Short helpful hint without giving away the answer"
    }
  ]
}`;

    const { text, providerUsed, modelUsed } = await callAiRaw(
      params.settings,
      [{ role: 'user', content: prompt }],
      {
        systemInstruction:
          'You are an expert exam question writer. Output strictly valid JSON with 4 distinct options per question.',
        jsonMode: true,
        temperature: 0.5,
      }
    );

    lastProvider = providerUsed;
    lastModel = modelUsed;

    const parsed = extractJson<
      | { questions?: Array<Record<string, unknown>> }
      | Array<Record<string, unknown>>
    >(text);

    const rawList = Array.isArray(parsed) ? parsed : parsed.questions || [];

    const batchQuestions: QuizQuestion[] = rawList
      .filter(
        (q) =>
          q &&
          typeof q.question === 'string' &&
          Array.isArray(q.options) &&
          q.options.length >= 2
      )
      .map((q, idx) => {
        const opts = (q.options as unknown[]).map(String).slice(0, 4);
        const diff = String(q.difficulty || 'medium');
        const ci = Number(q.correctIndex);
        const rationales = Array.isArray(q.optionRationales)
          ? (q.optionRationales as unknown[]).map((r) => String(r || '').trim()).slice(0, opts.length)
          : undefined;
        const sourceQuote =
          typeof q.sourceQuote === 'string' && q.sourceQuote.trim()
            ? q.sourceQuote.trim()
            : undefined;
        const sourcePageOrSection =
          typeof q.sourcePageOrSection === 'string' && q.sourcePageOrSection.trim()
            ? q.sourcePageOrSection.trim()
            : undefined;
        return {
          id: `q-${Date.now()}-${chunkIdx}-${idx}`,
          topic: String(q.topic || params.topic || params.examName),
          difficulty:
            diff === 'easy' || diff === 'medium' || diff === 'hard'
              ? diff
              : 'medium',
          question: String(q.question),
          options: opts,
          correctIndex:
            Number.isInteger(ci) && ci >= 0 && ci < opts.length ? ci : 0,
          explanation: String(
            q.explanation || 'Review this concept in your study notes.'
          ),
          ...(rationales && rationales.some(Boolean) ? { optionRationales: rationales } : {}),
          ...(sourceQuote ? { sourceQuote } : {}),
          ...(sourcePageOrSection ? { sourcePageOrSection } : {}),
          hint: q.hint ? String(q.hint) : undefined,
        };
      });

    allQuestions.push(...batchQuestions);
  }

  if (allQuestions.length === 0) {
    throw new Error('Could not generate questions right now. Please try again.');
  }

  return {
    data: allQuestions.slice(0, safeCount),
    providerUsed: lastProvider,
    modelUsed: lastModel,
  };
}

export type FlashcardStyle =
  | 'qa'
  | 'term-def'
  | 'cloze'
  | 'scenario'
  | 'compare';

export type FlashcardDifficulty = 'adaptive' | 'easy' | 'medium' | 'hard';
export type FlashcardDepth = 'concise' | 'detailed' | 'bullets';

export async function generateFlashcards(params: {
  settings: AppSettings;
  topic: string;
  count: number;
  materialContext?: string;
  style?: FlashcardStyle;
  difficulty?: FlashcardDifficulty;
  depth?: FlashcardDepth;
  includeMnemonics?: boolean;
  customInstructions?: string;
  language?: AppSettings['tutorLanguage'];
}): Promise<AiCallResult<Flashcard[]>> {
  const safeCount = Math.max(1, Math.min(50, Math.round(params.count || 5)));
  const styleMap: Record<FlashcardStyle, string> = {
    qa: 'Active-recall Question & Answer (front asks a sharp question, back gives the direct answer)',
    'term-def': 'Term & Definition (front is a key term/concept, back is its clear definition and significance)',
    cloze: 'Cloze / Fill-in-the-Blank (front is a sentence with a key term blanked out as "____", back reveals the missing term and brief context)',
    scenario: 'Applied / Exam Scenario (front presents a short mini-case or problem, back gives the solution and reasoning)',
    compare: 'Compare & Contrast (front asks to distinguish two related concepts, back clearly contrasts them)',
  };
  const depthMap: Record<FlashcardDepth, string> = {
    concise: 'Concise and punchy (1-2 sentences max)',
    detailed: 'Detailed explanation with a concrete example or mechanism (3-4 sentences)',
    bullets: 'Short scannable bullet points (2-4 crisp bullets)',
  };

  const chosenStyle = styleMap[params.style || 'qa'];
  const chosenDifficulty = params.difficulty || 'adaptive';
  const chosenDepth = depthMap[params.depth || 'concise'];
  const includeMnemonics = params.includeMnemonics ?? true;
  const languageInstr = params.language
    ? getLanguageInstruction(params.language)
    : undefined;

  // Split large requests (> 15) into sequential chunks so JSON never truncates
  const maxPerCall = 15;
  const chunkSizes: number[] = [];
  let remaining = safeCount;
  while (remaining > 0) {
    const take = Math.min(maxPerCall, remaining);
    chunkSizes.push(take);
    remaining -= take;
  }

  const allCards: Flashcard[] = [];
  let lastProvider = '';
  let lastModel = '';

  for (let chunkIdx = 0; chunkIdx < chunkSizes.length; chunkIdx++) {
    const batchCount = chunkSizes[chunkIdx];
    const existingFronts =
      allCards.length > 0
        ? `\nAvoid repeating these already-created card fronts:\n${allCards
            .slice(-20)
            .map((c) => `- ${c.front}`)
            .join('\n')}`
        : '';

    const prompt = `Create ${batchCount} high-retention flashcards for "${params.topic}".
- Card Format / Style: ${chosenStyle}
- Difficulty Level: ${chosenDifficulty}
- Answer Depth: ${chosenDepth}
- Include Mnemonic / Memory Hook: ${includeMnemonics ? 'Yes — add a short, memorable hook or analogy for every card.' : 'No — omit the mnemonic field or leave it empty.'}
${languageInstr ? `- Language Style: ${languageInstr}` : ''}
${params.customInstructions?.trim() ? `- User's Custom Instructions: ${params.customInstructions.trim()}` : ''}
${params.materialContext ? `- Ground cards in these study notes:\n${params.materialContext.slice(0, 6000)}` : ''}${existingFronts}

Return ONLY a valid JSON object with a "cards" array (no markdown):
{
  "cards": [
    {
      "topic": "Specific subtopic",
      "front": "Front prompt / question / term",
      "back": "Clear answer matching the requested depth"${includeMnemonics ? ',\n      "mnemonic": "Short memorable hook or analogy"' : ''}
    }
  ]
}`;

    const { text, providerUsed, modelUsed } = await callAiRaw(
      params.settings,
      [{ role: 'user', content: prompt }],
      {
        systemInstruction:
          'You create high-retention spaced-repetition flashcards tailored strictly to the user specifications. Output strictly valid JSON.',
        jsonMode: true,
        temperature: 0.5,
      }
    );

    lastProvider = providerUsed;
    lastModel = modelUsed;

    const parsed = extractJson<
      | { cards?: Array<Record<string, unknown>> }
      | Array<Record<string, unknown>>
    >(text);

    const rawList = Array.isArray(parsed) ? parsed : parsed.cards || [];
    const now = new Date().toISOString();

    const batchCards: Flashcard[] = rawList
      .filter((c) => c && typeof c.front === 'string' && typeof c.back === 'string')
      .map((c, idx) => ({
        id: `fc-${Date.now()}-${chunkIdx}-${idx}`,
        topic: String(c.topic || params.topic),
        front: String(c.front),
        back: String(c.back),
        mnemonic: includeMnemonics && c.mnemonic ? String(c.mnemonic) : undefined,
        easeFactor: 2.5,
        intervalDays: 0,
        repetitions: 0,
        nextReviewAt: now,
      }));

    allCards.push(...batchCards);
  }

  if (allCards.length === 0) {
    throw new Error('Could not generate flashcards right now. Please try again.');
  }

  return {
    data: allCards.slice(0, safeCount),
    providerUsed: lastProvider,
    modelUsed: lastModel,
  };
}

export interface TopicCramPoint {
  topic: string;
  summary: string;
  bullets: string[];
  memoryHook?: string;
}

export interface TopicCramSummary {
  headline: string;
  keyPoints: TopicCramPoint[];
}

export async function generateTopicSummary(params: {
  settings: AppSettings;
  courseName: string;
  cards: Flashcard[];
}): Promise<AiCallResult<TopicCramSummary>> {
  const sample = params.cards.slice(0, 40);
  const topics = Array.from(new Set(sample.map((c) => c.topic))).slice(0, 10);
  const digest = sample
    .map((c) => `[${c.topic}] Q: ${c.front} -> A: ${c.back}`)
    .join('\n')
    .slice(0, 6000);

  const prompt = `Create a fast, high-yield pre-game cram summary so a student can refresh their memory right before playing a timed quiz game.
- Course / Deck: ${params.courseName}
- Topics covered: ${topics.join(', ')}
- Sample flashcards/questions from the deck:
${digest}

Return ONLY valid JSON (no markdown):
{
  "headline": "Punchy 1-sentence motivational overview",
  "keyPoints": [
    {
      "topic": "Topic name",
      "summary": "Short 1-line overview of this topic",
      "bullets": [
        "Crisp high-yield bullet fact #1 (include key term, mechanism, or distinction)",
        "Crisp high-yield bullet fact #2",
        "Crisp high-yield bullet fact #3",
        "Crisp high-yield bullet fact #4 (optional exam trap or contrast)"
      ],
      "memoryHook": "Short 1-line mnemonic or mental trick"
    }
  ]
}
Include 4 to 6 keyPoints covering the main topics, each with 3 to 4 crisp scannable bullets.`;

  const { text, providerUsed, modelUsed } = await callAiRaw(
    params.settings,
    [{ role: 'user', content: prompt }],
    {
      systemInstruction:
        'You are Voxa, an expert study coach writing ultra-clear, scannable bullet-point pre-game cheat sheets. Output strictly valid JSON.',
      jsonMode: true,
      temperature: 0.4,
    }
  );

  const parsed = extractJson<Partial<TopicCramSummary>>(text);
  const keyPoints: TopicCramPoint[] = Array.isArray(parsed.keyPoints)
    ? parsed.keyPoints
        .filter((p) => p && p.topic && (p.summary || (Array.isArray(p.bullets) && p.bullets.length > 0)))
        .map((p) => {
          const rawBullets = Array.isArray(p.bullets)
            ? p.bullets.map((b) => String(b).trim()).filter(Boolean)
            : [];
          const summaryText = String(p.summary || rawBullets[0] || '').trim();
          const bullets =
            rawBullets.length > 0
              ? rawBullets
              : summaryText
                  .split(/(?<=[.;])\s+/)
                  .map((s) => s.trim())
                  .filter(Boolean);
          return {
            topic: String(p.topic).trim(),
            summary: summaryText,
            bullets,
            memoryHook: p.memoryHook ? String(p.memoryHook).trim() : undefined,
          };
        })
    : [];

  return {
    data: {
      headline:
        parsed.headline || `Quick high-yield refresher for ${params.courseName}!`,
      keyPoints:
        keyPoints.length > 0
          ? keyPoints
          : topics.slice(0, 4).map((t) => ({
              topic: t,
              summary: `Key concepts and distinctions in ${t}.`,
              bullets: [
                `Review core definitions and mechanisms in ${t}.`,
                `Watch for look-alike terms and contrast pairs.`,
              ],
            })),
    },
    providerUsed,
    modelUsed,
  };
}

export async function analyzeStudyMaterial(params: {
  settings: AppSettings;
  title: string;
  content: string;
}): Promise<AiCallResult<{ summary: string; keyTopics: string[] }>> {
  const prompt = `Summarize this study material titled "${params.title}" for an exam student and extract 4 to 6 key testable topics.

Material:
${params.content.slice(0, 5000)}

Return ONLY valid JSON:
{
  "summary": "Concise 3-4 sentence high-yield summary",
  "keyTopics": ["Topic 1", "Topic 2", "Topic 3", "Topic 4"]
}`;

  try {
    const { text, providerUsed, modelUsed } = await callAiRaw(
      params.settings,
      [{ role: 'user', content: prompt }],
      {
        systemInstruction: 'Output clean JSON only.',
        jsonMode: true,
        temperature: 0.3,
      }
    );

    const parsed = extractJson<{ summary: string; keyTopics: string[] }>(text);
    return {
      data: {
        summary: parsed.summary || `Summary ready for ${params.title}.`,
        keyTopics:
          Array.isArray(parsed.keyTopics) && parsed.keyTopics.length > 0
            ? parsed.keyTopics
            : [params.title],
      },
      providerUsed,
      modelUsed,
    };
  } catch {
    const words = params.content.split(/\s+/).filter(Boolean);
    return {
      data: {
        summary: `Saved "${params.title}" (${words.length} words). Preview: ${words
          .slice(0, 40)
          .join(' ')}${words.length > 40 ? '...' : ''}`,
        keyTopics: [params.title, 'Key Concepts', 'Exam Review'],
      },
      providerUsed: 'offline',
      modelUsed: 'offline-smart',
      usedOfflineFallback: true,
    };
  }
}

export async function askTutor(params: {
  settings: AppSettings;
  history: ChatMessage[];
  userMessage: string;
  examName: string;
  weakTopics: string[];
  materialContext?: string;
  casualHangout?: boolean;
}): Promise<AiCallResult<string>> {
  const { instruction: attitudeInstruction } = getAttitudeConfig(
    params.settings.tutorAttitude,
    params.settings.customAttitude,
    params.settings.allowSpicyBanter
  );

  const languageInstruction = getLanguageInstruction(
    params.settings.tutorLanguage
  );

  const systemInstruction = params.casualHangout
    ? `You are Voxa, ${params.settings.studentName || 'the user'}'s fun, witty AI friend just hanging out and talking freely!
Personality & Attitude: ${attitudeInstruction}
Language & Style: ${languageInstruction}

Guidelines:
- DO NOT nag them about studying, exams, quizzes, or flashcards unless THEY bring it up!
- Just have a real, fun, human conversation—joke around, banter, answer random questions, talk about life, movies, food, or whatever they say.
- CRITICAL FOR SPEED & VOICE: Keep every reply ultra-concise (2 to 3 punchy spoken sentences, under 50 words). NO markdown, NO bullet lists, NO essays!`
    : `You are Voxa, Wissen's lively AI companion and study tutor talking directly to ${params.settings.studentName || 'the student'}.
Active exam/course: ${params.examName}.
Personality & Attitude: ${attitudeInstruction}
Language & Style: ${languageInstruction}
${params.weakTopics.length ? `Student's current weak areas: ${params.weakTopics.join(', ')}.` : ''}
${params.materialContext ? `Student's uploaded notes context:\n${params.materialContext.slice(0, 3000)}` : ''}

Guidelines:
- Stay in character with your selected Personality & Attitude while being warm, lively, and genuinely fun to talk to.
- CRITICAL FOR SPEED & VOICE: Keep replies punchy and conversational (2 to 3 short sentences, under 55 words) unless they explicitly ask for a long breakdown. NO markdown symbols when talking casually!`;

  const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [
    ...params.history
      .filter((m) => !m.isError)
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: params.userMessage },
  ];

  const { text, providerUsed, modelUsed } = await callAiRaw(
    params.settings,
    messages,
    {
      systemInstruction,
      temperature: 0.75,
      preferFastGroq: true,
    }
  );

  return { data: text, providerUsed, modelUsed };
}

export async function teachMissedQuestion(params: {
  settings: AppSettings;
  question: QuizQuestion;
  chosenOptionIndex: number;
  followUpQuestion?: string;
  previousCoaching?: string;
}): Promise<AiCallResult<string>> {
  const { instruction: attitudeInstruction } = getAttitudeConfig(
    params.settings.tutorAttitude,
    params.settings.customAttitude,
    params.settings.allowSpicyBanter
  );

  const languageInstruction = getLanguageInstruction(
    params.settings.tutorLanguage
  );

  const isCorrect = params.chosenOptionIndex === params.question.correctIndex;
  const chosenText = params.question.options[params.chosenOptionIndex] || 'an option';
  const correctText = params.question.options[params.question.correctIndex];

  const systemInstruction = `You are Voxa, an interactive spoken AI tutor and banter partner talking directly to ${params.settings.studentName || 'the student'} during a practice quiz.
Personality & Attitude: ${attitudeInstruction}
Language & Style: ${languageInstruction}

Guidelines:
- Speak naturally like a lively human friend talking out loud (NO markdown symbols, NO asterisks, NO bullet lists).
- Keep it super tight and punchy: 2 to 4 short spoken sentences max.
- React genuinely to whether they got it RIGHT or WRONG, or banter/answer their follow-up!`;

  const userPrompt = params.followUpQuestion
    ? `We are discussing this quiz question: "${params.question.question}".
Correct answer: "${correctText}".
Student picked: "${chosenText}" (${isCorrect ? 'CORRECT' : 'INCORRECT'}).
Your previous message: "${params.previousCoaching || params.question.explanation}".
The student replies/banters: "${params.followUpQuestion}"
Respond naturally in 2 to 4 spoken sentences in your chosen attitude and language—joke back if they joke, or explain clearly if they ask!`
    : isCorrect
    ? `Question: "${params.question.question}"
Topic: ${params.question.topic}
Student picked: "${chosenText}" (CORRECT!)
Reference fact: ${params.question.explanation}

React to them getting it RIGHT in your chosen attitude and language (2 to 3 lively spoken sentences—celebrate or playfully tease them, and reinforce WHY it's right!).`
    : `Question: "${params.question.question}"
Topic: ${params.question.topic}
Student picked: "${chosenText}" (INCORRECT)
Correct answer: "${correctText}"
Reference fact: ${params.question.explanation}

Talk directly to the student in your chosen attitude and language (3 short spoken sentences): react to their wrong pick, explain why "${correctText}" is right, and drop a quick memory trick!`;

  const { text, providerUsed, modelUsed } = await callAiRaw(
    params.settings,
    [{ role: 'user', content: userPrompt }],
    {
      systemInstruction,
      temperature: 0.78,
      preferFastGroq: true,
    }
  );

  return { data: text, providerUsed, modelUsed };
}

export interface FeynmanGradeResult {
  score: number;
  verdict: string;
  nailedPoints: string[];
  missedPoints: string[];
  spokenFeedback: string;
}

export async function gradeFeynmanExplanation(params: {
  settings: AppSettings;
  topic: string;
  examName: string;
  studentExplanation: string;
}): Promise<AiCallResult<FeynmanGradeResult>> {
  const { instruction: attitudeInstruction } = getAttitudeConfig(
    params.settings.tutorAttitude,
    params.settings.customAttitude,
    params.settings.allowSpicyBanter
  );
  const languageInstruction = getLanguageInstruction(
    params.settings.tutorLanguage
  );

  const systemInstruction = `You are Voxa grading a student's Feynman Teach-Back explanation (they are teaching YOU a concept from memory).
Personality & Attitude: ${attitudeInstruction}
Language & Style: ${languageInstruction}

Return ONLY valid JSON matching this exact shape (no markdown fences):
{
  "score": 82,
  "verdict": "Short 3-5 word headline",
  "nailedPoints": ["Thing they explained well #1", "Thing #2"],
  "missedPoints": ["Missing key detail or misconception #1"],
  "spokenFeedback": "3-4 punchy natural spoken sentences reacting in your attitude & language, praising what they got right and filling the exact gap."
}`;

  const prompt = `Exam/Course: ${params.examName}
Topic to explain: ${params.topic}
Student's explanation: "${params.studentExplanation}"

Grade their clarity, accuracy, and completeness from 0 to 100.`;

  const { text, providerUsed, modelUsed } = await callAiRaw(
    params.settings,
    [{ role: 'user', content: prompt }],
    {
      systemInstruction,
      jsonMode: true,
      temperature: 0.5,
      preferFastGroq: true,
    }
  );

  const parsed = extractJson<Partial<FeynmanGradeResult>>(text);
  const score = Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 70)));

  return {
    data: {
      score,
      verdict: parsed.verdict || (score >= 80 ? 'Solid Mastery!' : 'Almost There!'),
      nailedPoints: Array.isArray(parsed.nailedPoints) ? parsed.nailedPoints.slice(0, 4) : [],
      missedPoints: Array.isArray(parsed.missedPoints) ? parsed.missedPoints.slice(0, 4) : [],
      spokenFeedback:
        parsed.spokenFeedback ||
        `You scored ${score}% on ${params.topic}! Keep practicing the missing pieces.`,
    },
    providerUsed,
    modelUsed,
  };
}

/** Compress photo cleanly on canvas and extract structured study notes via Gemini 3 Vision */
export async function scanPhotoNotes(file: File): Promise<{
  title: string;
  content: string;
  summary: string;
  keyTopics: string[];
}> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });

  // Resize large phone photos down to max 1400px JPEG for blazing-fast Edge upload
  const compressedBase64 = await new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1400;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      const jpegUrl = canvas.toDataURL('image/jpeg', 0.82);
      resolve(jpegUrl.split(',')[1] || '');
    };
    img.onerror = () => resolve(dataUrl.split(',')[1] || '');
    img.src = dataUrl;
  });

  const res = await fetch('/api/ai/vision', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageBase64: compressedBase64,
      mimeType: 'image/jpeg',
    }),
  });

  const data = (await res.json().catch(() => null)) as {
    title?: string;
    content?: string;
    summary?: string;
    keyTopics?: string[];
    error?: string;
  } | null;

  if (!res.ok || !data?.content) {
    throw new Error(data?.error || 'Could not scan photo notes.');
  }

  return {
    title: data.title || 'Scanned Study Notes',
    content: data.content,
    summary: data.summary || '',
    keyTopics: data.keyTopics || [],
  };
}

/** Fetches captions/transcript from a YouTube lecture URL via /api/ai/youtube */
export async function fetchYoutubeLectureNotes(url: string): Promise<{
  videoId: string;
  title: string;
  content: string;
}> {
  const res = await fetch('/api/ai/youtube', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });

  const data = (await res.json().catch(() => null)) as {
    videoId?: string;
    title?: string;
    content?: string;
    error?: string;
  } | null;

  if (!res.ok || !data?.content) {
    throw new Error(data?.error || 'Could not import YouTube transcript.');
  }

  return {
    videoId: data.videoId || '',
    title: data.title || 'YouTube Lecture',
    content: data.content,
  };
}

function buildOfflineStudyPlan(params: {
  examName: string;
  targetScore: string;
  examDate: string;
  dailyMinutes: number;
  unitCount?: number;
  tasksPerUnit?: number;
  questionsPerQuiz?: number;
  customUnitTopics?: string[];
}): StudyPlan {
  const now = Date.now();
  const unitCount = Math.max(1, Math.min(12, params.unitCount || 5));
  const tasksPerUnit = Math.max(1, Math.min(6, params.tasksPerUnit || 3));
  const block = Math.max(10, Math.round(params.dailyMinutes / tasksPerUnit));
  const taskTemplates: Array<{
    suffix: string;
    type: 'reading' | 'quiz' | 'flashcards' | 'review';
  }> = [
    { suffix: 'Core Concept Review', type: 'reading' },
    { suffix: 'Targeted Practice Quiz', type: 'quiz' },
    { suffix: 'Active Recall Flashcards', type: 'flashcards' },
    { suffix: 'Applied Case Drill', type: 'quiz' },
    { suffix: 'Rapid Synthesis Review', type: 'review' },
    { suffix: 'Mastery Check Quiz', type: 'quiz' },
  ];

  return {
    id: `plan-${now}`,
    examName: params.examName,
    questionsPerQuiz: params.questionsPerQuiz || 5,
    targetScore: params.targetScore,
    examDate: params.examDate,
    dailyMinutes: params.dailyMinutes,
    createdAt: new Date().toISOString(),
    summary: `Focused ${unitCount}-unit study roadmap for ${params.examName} targeting ${params.targetScore}.`,
    days: Array.from({ length: unitCount }, (_, idx) => {
      const unitNum = idx + 1;
      const focusTopic =
        params.customUnitTopics?.[idx]?.trim() ||
        `${params.examName} — Part ${unitNum}`;
      return {
        id: `d-${now}-${unitNum}`,
        dayNumber: unitNum,
        label: `Unit ${unitNum} — ${focusTopic}`,
        focusTopic,
        tasks: Array.from({ length: tasksPerUnit }, (__, tIdx) => {
          const tmpl = taskTemplates[tIdx % taskTemplates.length];
          return {
            id: `t-${now}-${unitNum}-${tIdx + 1}`,
            title: `${tmpl.suffix} (${focusTopic})`,
            topic: focusTopic,
            durationMinutes: block,
            type: tmpl.type,
            completed: false,
          };
        }),
      };
    }),
  };
}
