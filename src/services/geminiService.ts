import type {
  ChatMessage,
  Flashcard,
  QuizQuestion,
  StudyDay,
  StudyPlan,
} from '../types';

const MODEL_FALLBACKS = [
  'gemini-2.5-flash',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
];

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export interface GeminiResult<T> {
  data: T;
  usedDemoFallback: boolean;
  modelUsed?: string;
  notice?: string;
}

function getEffectiveKey(apiKey?: string): string {
  const trimmed = (apiKey || '').trim();
  if (trimmed) return trimmed;
  const envKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim();
  return envKey || '';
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

async function callGeminiRaw(
  apiKey: string,
  preferredModel: string,
  contents: Array<{ role: string; parts: Array<{ text: string }> }>,
  options?: {
    systemInstruction?: string;
    jsonMode?: boolean;
    temperature?: number;
  }
): Promise<{ text: string; modelUsed: string }> {
  const key = getEffectiveKey(apiKey);
  if (!key) {
    throw new Error('NO_API_KEY');
  }

  const modelsToTry = Array.from(
    new Set([preferredModel || MODEL_FALLBACKS[0], ...MODEL_FALLBACKS])
  );

  let lastError = 'Gemini request failed.';

  for (const model of modelsToTry) {
    const url = `${API_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;

    const body: Record<string, unknown> = {
      contents,
      generationConfig: {
        temperature: options?.temperature ?? 0.5,
        ...(options?.jsonMode ? { responseMimeType: 'application/json' } : {}),
      },
    };

    if (options?.systemInstruction) {
      body.systemInstruction = {
        parts: [{ text: options.systemInstruction }],
      };
    }

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        const msg =
          payload?.error?.message || `HTTP ${response.status} from ${model}`;
        lastError = msg;

        // Invalid API key — stop immediately instead of retrying models
        if (response.status === 400 && /API key/i.test(msg)) {
          throw new Error(`Invalid Gemini API key: ${msg}`);
        }
        if (response.status === 401 || response.status === 403) {
          throw new Error(`Authentication failed: ${msg}`);
        }
        // Otherwise (404 model not found, 429 rate limit, 503 overloaded) try next fallback model
        continue;
      }

      const text =
        payload?.candidates?.[0]?.content?.parts
          ?.map((p: { text?: string }) => p.text || '')
          .join('')
          .trim() || '';

      if (!text) {
        lastError = `Empty response from ${model}`;
        continue;
      }

      return { text, modelUsed: model };
    } catch (err) {
      if (
        err instanceof Error &&
        (/Invalid Gemini API key/i.test(err.message) ||
          /Authentication failed/i.test(err.message))
      ) {
        throw err;
      }
      lastError = err instanceof Error ? err.message : 'Network error calling Gemini.';
    }
  }

  throw new Error(lastError);
}

export async function testGeminiConnection(
  apiKey: string,
  preferredModel: string
): Promise<{ ok: boolean; modelUsed?: string; message: string }> {
  try {
    const { modelUsed } = await callGeminiRaw(
      apiKey,
      preferredModel,
      [{ role: 'user', parts: [{ text: 'Reply with exactly: OK' }] }],
      { temperature: 0 }
    );
    return {
      ok: true,
      modelUsed,
      message: `Connected successfully using ${modelUsed}`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Connection failed.',
    };
  }
}

export async function generateStudyPlan(params: {
  apiKey: string;
  model: string;
  examName: string;
  targetScore: string;
  examDate: string;
  dailyMinutes: number;
  weakTopics?: string[];
  materialContext?: string;
}): Promise<GeminiResult<StudyPlan>> {
  const key = getEffectiveKey(params.apiKey);

  if (!key) {
    return {
      data: buildDemoStudyPlan(params),
      usedDemoFallback: true,
      notice: 'Generated in Smart Demo Mode. Add your Gemini API key in Settings for custom live AI roadmaps.',
    };
  }

  const prompt = `Create a structured 5-day personalized exam study roadmap for:
- Exam / Subject: ${params.examName}
- Target Score / Goal: ${params.targetScore}
- Exam Date: ${params.examDate}
- Daily Study Time: ${params.dailyMinutes} minutes
${params.weakTopics?.length ? `- Priority Weak Areas: ${params.weakTopics.join(', ')}` : ''}
${params.materialContext ? `- Reference Notes Excerpt:\n${params.materialContext.slice(0, 3500)}` : ''}

Return ONLY valid JSON matching this exact shape:
{
  "summary": "2-sentence motivating strategy overview",
  "days": [
    {
      "dayNumber": 1,
      "label": "Day 1 — Foundations",
      "focusTopic": "Core topic name",
      "tasks": [
        {
          "title": "Actionable task title",
          "topic": "Specific subtopic",
          "durationMinutes": 20,
          "type": "reading" | "quiz" | "flashcards" | "review",
          "description": "1-sentence clear instruction"
        }
      ]
    }
  ]
}
Include 3 concise tasks per day that fit roughly within ${params.dailyMinutes} minutes.`;

  const { text, modelUsed } = await callGeminiRaw(
    key,
    params.model,
    [{ role: 'user', parts: [{ text: prompt }] }],
    {
      systemInstruction:
        'You are Voxa, an expert academic learning designer. Output clean JSON only.',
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

  const days: StudyDay[] = (parsed.days || []).map((d, idx) => ({
    id: `day-${Date.now()}-${idx}`,
    dayNumber: d.dayNumber || idx + 1,
    label: d.label || `Day ${idx + 1}`,
    focusTopic: d.focusTopic || params.examName,
    tasks: (d.tasks || []).map((t, tIdx) => ({
      id: `task-${Date.now()}-${idx}-${tIdx}`,
      title: t.title,
      topic: t.topic || d.focusTopic || params.examName,
      durationMinutes: Number(t.durationMinutes) || 15,
      type: ['reading', 'quiz', 'flashcards', 'review'].includes(t.type)
        ? t.type
        : 'reading',
      completed: false,
      description: t.description || '',
    })),
  }));

  return {
    data: {
      id: `plan-${Date.now()}`,
      examName: params.examName,
      targetScore: params.targetScore,
      examDate: params.examDate,
      dailyMinutes: params.dailyMinutes,
      createdAt: new Date().toISOString(),
      summary: parsed.summary || `Focused study plan for ${params.examName}.`,
      days,
    },
    usedDemoFallback: false,
    modelUsed,
  };
}

export async function generateQuizQuestions(params: {
  apiKey: string;
  model: string;
  examName: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'adaptive';
  count: number;
  materialContext?: string;
}): Promise<GeminiResult<QuizQuestion[]>> {
  const key = getEffectiveKey(params.apiKey);

  if (!key) {
    return {
      data: buildDemoQuizQuestions(params.topic || params.examName, params.count),
      usedDemoFallback: true,
      notice: 'Using Smart Demo questions. Add your Gemini API key in Settings to generate unlimited custom exam questions.',
    };
  }

  const prompt = `Generate ${params.count} high-quality multiple-choice exam questions.
- Exam / Subject: ${params.examName}
- Focus Topic: ${params.topic || 'Mixed high-yield concepts'}
- Difficulty: ${params.difficulty}
${params.materialContext ? `- Ground questions in these study notes:\n${params.materialContext.slice(0, 4500)}` : ''}

Return ONLY a valid JSON array of objects with this exact shape:
[
  {
    "topic": "Specific concept",
    "difficulty": "easy" | "medium" | "hard",
    "question": "Clear exam-style question stem",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correctIndex": 0,
    "explanation": "Clear step-by-step explanation of why the correct answer is right and why common distractors are wrong.",
    "hint": "Short helpful hint without giving away the answer"
  }
]`;

  const { text, modelUsed } = await callGeminiRaw(
    key,
    params.model,
    [{ role: 'user', parts: [{ text: prompt }] }],
    {
      systemInstruction:
        'You are an expert exam question writer. Output strictly valid JSON array with 4 distinct options per question.',
      jsonMode: true,
      temperature: 0.5,
    }
  );

  const parsed = extractJson<
    Array<{
      topic: string;
      difficulty: 'easy' | 'medium' | 'hard';
      question: string;
      options: string[];
      correctIndex: number;
      explanation: string;
      hint?: string;
    }>
  >(text);

  const questions: QuizQuestion[] = parsed
    .filter((q) => q && q.question && Array.isArray(q.options) && q.options.length >= 2)
    .map((q, idx) => ({
      id: `q-${Date.now()}-${idx}`,
      topic: q.topic || params.topic || params.examName,
      difficulty: ['easy', 'medium', 'hard'].includes(q.difficulty)
        ? q.difficulty
        : 'medium',
      question: q.question,
      options: q.options.slice(0, 4),
      correctIndex:
        typeof q.correctIndex === 'number' &&
        q.correctIndex >= 0 &&
        q.correctIndex < q.options.length
          ? q.correctIndex
          : 0,
      explanation: q.explanation || 'Review this concept in your study notes.',
      hint: q.hint,
    }));

  return {
    data: questions,
    usedDemoFallback: false,
    modelUsed,
  };
}

export async function generateFlashcards(params: {
  apiKey: string;
  model: string;
  topic: string;
  count: number;
  materialContext?: string;
}): Promise<GeminiResult<Flashcard[]>> {
  const key = getEffectiveKey(params.apiKey);

  if (!key) {
    return {
      data: buildDemoFlashcards(params.topic, params.count),
      usedDemoFallback: true,
      notice: 'Generated Smart Demo flashcards. Add your Gemini API key in Settings for custom AI cards.',
    };
  }

  const prompt = `Create ${params.count} active-recall flashcards for "${params.topic}".
${params.materialContext ? `Base them on these study notes:\n${params.materialContext.slice(0, 4500)}` : ''}

Return ONLY a valid JSON array with this exact shape:
[
  {
    "topic": "Subtopic",
    "front": "Concise active-recall question or prompt",
    "back": "Clear, memorable answer (2-3 sentences max)",
    "mnemonic": "Optional short memory hook or analogy"
  }
]`;

  const { text, modelUsed } = await callGeminiRaw(
    key,
    params.model,
    [{ role: 'user', parts: [{ text: prompt }] }],
    {
      systemInstruction:
        'You create concise, high-retention spaced-repetition flashcards. Output valid JSON array only.',
      jsonMode: true,
      temperature: 0.5,
    }
  );

  const parsed = extractJson<
    Array<{
      topic: string;
      front: string;
      back: string;
      mnemonic?: string;
    }>
  >(text);

  const now = new Date().toISOString();
  const cards: Flashcard[] = parsed
    .filter((c) => c && c.front && c.back)
    .map((c, idx) => ({
      id: `fc-${Date.now()}-${idx}`,
      topic: c.topic || params.topic,
      front: c.front,
      back: c.back,
      mnemonic: c.mnemonic,
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      nextReviewAt: now,
    }));

  return {
    data: cards,
    usedDemoFallback: false,
    modelUsed,
  };
}

export async function analyzeStudyMaterial(params: {
  apiKey: string;
  model: string;
  title: string;
  content: string;
}): Promise<GeminiResult<{ summary: string; keyTopics: string[] }>> {
  const key = getEffectiveKey(params.apiKey);

  if (!key) {
    const words = params.content.split(/\s+/).filter(Boolean);
    const preview = words.slice(0, 45).join(' ');
    return {
      data: {
        summary: `Uploaded "${params.title}" (${words.length} words). Key excerpt: ${preview}${words.length > 45 ? '...' : ''}`,
        keyTopics: [params.title, 'Core Concepts', 'High-Yield Review'],
      },
      usedDemoFallback: true,
    };
  }

  const prompt = `Summarize this study material titled "${params.title}" for an exam student and extract 4 to 6 key testable topics.

Material:
${params.content.slice(0, 6000)}

Return ONLY valid JSON:
{
  "summary": "Concise 3-4 sentence high-yield summary",
  "keyTopics": ["Topic 1", "Topic 2", "Topic 3", "Topic 4"]
}`;

  const { text, modelUsed } = await callGeminiRaw(
    key,
    params.model,
    [{ role: 'user', parts: [{ text: prompt }] }],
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
      keyTopics: Array.isArray(parsed.keyTopics) && parsed.keyTopics.length > 0
        ? parsed.keyTopics
        : [params.title],
    },
    usedDemoFallback: false,
    modelUsed,
  };
}

export async function askTutor(params: {
  apiKey: string;
  model: string;
  history: ChatMessage[];
  userMessage: string;
  examName: string;
  weakTopics: string[];
  materialContext?: string;
}): Promise<GeminiResult<string>> {
  const key = getEffectiveKey(params.apiKey);

  if (!key) {
    return {
      data: buildDemoTutorReply(params.userMessage, params.examName, params.weakTopics),
      usedDemoFallback: true,
      notice: 'Demo Tutor active. Add your Gemini API key in Settings for live personalized AI tutoring.',
    };
  }

  const systemInstruction = `You are Voxa, Wissavox's friendly, sharp AI study tutor (similar to Educato's Plumi).
Active exam/course: ${params.examName}.
${params.weakTopics.length ? `Student's current weak areas: ${params.weakTopics.join(', ')}.` : ''}
${params.materialContext ? `Student's uploaded notes context:\n${params.materialContext.slice(0, 3000)}` : ''}

Guidelines:
- Give clear, structured, step-by-step explanations.
- Use short paragraphs, bullet points, and memorable analogies.
- End with a quick 1-line check-for-understanding question or next-step tip when helpful.
- Keep tone warm, encouraging, and focused on exam mastery.`;

  const contents = [
    ...params.history
      .filter((m) => !m.isError)
      .slice(-8)
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
    { role: 'user', parts: [{ text: params.userMessage }] },
  ];

  const { text, modelUsed } = await callGeminiRaw(key, params.model, contents, {
    systemInstruction,
    temperature: 0.65,
  });

  return {
    data: text,
    usedDemoFallback: false,
    modelUsed,
  };
}

/* ---------- Smart Demo Fallbacks (so the app is 100% interactive before API key setup) ---------- */

function buildDemoStudyPlan(params: {
  examName: string;
  targetScore: string;
  examDate: string;
  dailyMinutes: number;
}): StudyPlan {
  const half = Math.max(10, Math.round(params.dailyMinutes * 0.4));
  const third = Math.max(10, Math.round(params.dailyMinutes * 0.3));
  const now = Date.now();
  return {
    id: `plan-${now}`,
    examName: params.examName,
    targetScore: params.targetScore,
    examDate: params.examDate,
    dailyMinutes: params.dailyMinutes,
    createdAt: new Date().toISOString(),
    summary: `Tailored 5-day high-yield roadmap for ${params.examName} targeting ${params.targetScore}. Balances concept mastery, spaced-repetition recall, and timed exam simulation.`,
    days: [
      {
        id: `d-${now}-1`,
        dayNumber: 1,
        label: 'Day 1 — Core Foundations',
        focusTopic: `${params.examName} Fundamentals`,
        tasks: [
          {
            id: `t-${now}-1a`,
            title: `Map key syllabus pillars for ${params.examName}`,
            topic: 'Foundations',
            durationMinutes: half,
            type: 'reading',
            completed: false,
            description: 'Review high-weight topics and highlight unfamiliar terminology.',
          },
          {
            id: `t-${now}-1b`,
            title: 'Diagnostic 5-question baseline check',
            topic: 'Foundations',
            durationMinutes: third,
            type: 'quiz',
            completed: false,
            description: 'Identify early weak spots so Wissavox can adapt your review loop.',
          },
          {
            id: `t-${now}-1c`,
            title: 'Active recall flashcard warmup',
            topic: 'Foundations',
            durationMinutes: third,
            type: 'flashcards',
            completed: false,
            description: 'Rate each card honestly to calibrate spaced-repetition intervals.',
          },
        ],
      },
      {
        id: `d-${now}-2`,
        dayNumber: 2,
        label: 'Day 2 — Deep Mechanics',
        focusTopic: 'Applied Problem Solving',
        tasks: [
          {
            id: `t-${now}-2a`,
            title: 'Walk through multi-step scenarios with Voxa',
            topic: 'Applied Concepts',
            durationMinutes: half,
            type: 'reading',
            completed: false,
            description: 'Ask Voxa to break down the toughest mechanism step by step.',
          },
          {
            id: `t-${now}-2b`,
            title: 'Targeted practice drill',
            topic: 'Applied Concepts',
            durationMinutes: third,
            type: 'quiz',
            completed: false,
            description: 'Focus on understanding why wrong distractors are traps.',
          },
          {
            id: `t-${now}-2c`,
            title: 'Spaced repetition review session',
            topic: 'Retention Loop',
            durationMinutes: third,
            type: 'flashcards',
            completed: false,
            description: 'Clear all due cards from Day 1.',
          },
        ],
      },
      {
        id: `d-${now}-3`,
        dayNumber: 3,
        label: 'Day 3 — Weak-Area Remediation',
        focusTopic: 'Error Analysis & Gaps',
        tasks: [
          {
            id: `t-${now}-3a`,
            title: 'Revisit missed questions & explanations',
            topic: 'Weak Areas',
            durationMinutes: half,
            type: 'review',
            completed: false,
            description: 'Turn every missed concept into a flashcard.',
          },
          {
            id: `t-${now}-3b`,
            title: 'Audio weak-topic recap with Voxa',
            topic: 'Weak Areas',
            durationMinutes: third,
            type: 'reading',
            completed: false,
            description: 'Listen to a spoken summary of your toughest concepts.',
          },
          {
            id: `t-${now}-3c`,
            title: 'Adaptive mixed quiz',
            topic: 'Mixed Review',
            durationMinutes: third,
            type: 'quiz',
            completed: false,
            description: 'Verify your accuracy climbs above 80%.',
          },
        ],
      },
      {
        id: `d-${now}-4`,
        dayNumber: 4,
        label: 'Day 4 — Timed Mock Simulation',
        focusTopic: 'Exam Pacing & Stamina',
        tasks: [
          {
            id: `t-${now}-4a`,
            title: 'Complete a timed Mock Exam',
            topic: 'Exam Simulation',
            durationMinutes: half,
            type: 'quiz',
            completed: false,
            description: 'Practice pacing under realistic clock pressure.',
          },
          {
            id: `t-${now}-4b`,
            title: 'Post-exam error debrief',
            topic: 'Exam Simulation',
            durationMinutes: third,
            type: 'review',
            completed: false,
            description: 'Classify errors into knowledge gap vs. misread question.',
          },
          {
            id: `t-${now}-4c`,
            title: 'High-yield flashcards sprint',
            topic: 'High-Yield Facts',
            durationMinutes: third,
            type: 'flashcards',
            completed: false,
            description: 'Lock in formulas, definitions, and edge cases.',
          },
        ],
      },
      {
        id: `d-${now}-5`,
        dayNumber: 5,
        label: 'Day 5 — Final Readiness Polish',
        focusTopic: 'Confidence & Recall',
        tasks: [
          {
            id: `t-${now}-5a`,
            title: 'Rapid weak-spot drill',
            topic: 'Final Polish',
            durationMinutes: half,
            type: 'quiz',
            completed: false,
            description: 'Short high-confidence check on remaining yellow/red topics.',
          },
          {
            id: `t-${now}-5b`,
            title: 'Clear all due spaced-repetition cards',
            topic: 'Final Polish',
            durationMinutes: third,
            type: 'flashcards',
            completed: false,
            description: 'Light memory refresh without cramming.',
          },
          {
            id: `t-${now}-5c`,
            title: 'Final checklist & strategy review',
            topic: 'Exam Day Strategy',
            durationMinutes: third,
            type: 'review',
            completed: false,
            description: 'Review time allocation and rest well before test day.',
          },
        ],
      },
    ],
  };
}

function buildDemoQuizQuestions(topic: string, count: number): QuizQuestion[] {
  const base: QuizQuestion[] = [
    {
      id: `demo-q-${Date.now()}-1`,
      topic,
      difficulty: 'easy',
      question: `Which study strategy produces the strongest long-term exam retention for "${topic}"?`,
      options: [
        'Spaced active recall paired with immediate error explanations',
        'Highlighting the textbook twice the night before the exam',
        'Re-reading summary notes passively without self-testing',
        'Studying one topic for 6 straight hours without breaks',
      ],
      correctIndex: 0,
      explanation:
        'Active recall forces memory retrieval, which strengthens neural pathways, while spacing combats the forgetting curve far better than passive re-reading or massed cramming.',
      hint: 'Think about what forces your brain to actively retrieve information.',
    },
    {
      id: `demo-q-${Date.now()}-2`,
      topic,
      difficulty: 'medium',
      question: `When analyzing a missed practice question in "${topic}", what is the highest-leverage next step?`,
      options: [
        'Skip it and hope a similar question does not appear',
        'Identify why the distractor looked tempting and turn the core rule into a flashcard',
        'Memorize only the option letter (A, B, C, or D)',
        'Immediately retake the exact same question 5 times in a row',
      ],
      correctIndex: 1,
      explanation:
        'Understanding why a wrong distractor fooled you fixes the underlying misconception, and converting the core principle into a spaced-repetition card ensures you retain it.',
      hint: 'Focus on fixing the misconception rather than memorizing the letter.',
    },
    {
      id: `demo-q-${Date.now()}-3`,
      topic,
      difficulty: 'hard',
      question: `During a timed mock exam covering "${topic}", you encounter a multi-step question taking over 2.5 minutes. What is the optimal test-taking strategy?`,
      options: [
        'Spend 8 minutes until you are 100% certain before moving on',
        'Leave it blank and never return to it',
        'Eliminate clearly wrong options, mark your best educated choice, flag it, and move on',
        'Randomly guess without reading the options to save 5 seconds',
      ],
      correctIndex: 2,
      explanation:
        'Flagging and moving on protects your score on easier remaining questions while still securing a high-probability answer via elimination.',
      hint: 'Protect your total score across the entire exam section.',
    },
    {
      id: `demo-q-${Date.now()}-4`,
      topic,
      difficulty: 'medium',
      question: `How does interleaved practice improve performance on "${topic}" exams?`,
      options: [
        'It trains you to recognize which concept or formula applies to an unfamiliar problem',
        'It makes study sessions feel effortless and removes all mental friction',
        'It eliminates the need to understand foundational definitions',
        'It only helps for pure vocabulary memorization',
      ],
      correctIndex: 0,
      explanation:
        'Real exams mix topics unpredictably. Interleaving forces you to practice discriminating between problem types—a crucial skill that blocked practice hides.',
      hint: 'Real exams rarely tell you which chapter a question came from.',
    },
    {
      id: `demo-q-${Date.now()}-5`,
      topic,
      difficulty: 'easy',
      question: `What does the SM-2 spaced repetition algorithm do when you rate a "${topic}" flashcard as "Again"?`,
      options: [
        'Deletes the card from your deck permanently',
        'Doubles the review interval so you see it next month',
        'Resets its repetition count so you review it again soon to rebuild mastery',
        'Marks the entire topic as mastered',
      ],
      correctIndex: 2,
      explanation:
        'Rating a card "Again" signals a lapse in recall, so SM-2 brings it back quickly while lowering its ease factor slightly until you recall it reliably.',
      hint: 'Spaced repetition adapts intervals based on how well you remembered.',
    },
  ];

  return base.slice(0, Math.max(1, Math.min(count, base.length)));
}

function buildDemoFlashcards(topic: string, count: number): Flashcard[] {
  const now = new Date().toISOString();
  const base: Flashcard[] = [
    {
      id: `demo-fc-${Date.now()}-1`,
      topic,
      front: `What are the 3 core steps to master any concept in ${topic}?`,
      back: '1) Understand the underlying mechanism, 2) Test yourself with active recall questions, and 3) Review missed concepts at expanding intervals.',
      mnemonic: 'U-T-R: Understand, Test, Repeat.',
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      nextReviewAt: now,
    },
    {
      id: `demo-fc-${Date.now()}-2`,
      topic,
      front: `Why is active recall superior to highlighting notes for ${topic}?`,
      back: 'Retrieving an answer from memory strengthens synaptic connections and reveals hidden knowledge gaps that passive reading disguises.',
      mnemonic: 'Testing is learning, not just measuring.',
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      nextReviewAt: now,
    },
    {
      id: `demo-fc-${Date.now()}-3`,
      topic,
      front: `How do you unlock live AI flashcard generation for "${topic}" in Wissavox?`,
      back: 'Open Settings (top-right gear icon), paste your free Google Gemini API key from Google AI Studio, and click Test & Save.',
      mnemonic: 'Settings → Gemini Key → Instant AI.',
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      nextReviewAt: now,
    },
  ];
  return base.slice(0, Math.max(1, Math.min(count, base.length)));
}

function buildDemoTutorReply(
  userMessage: string,
  examName: string,
  weakTopics: string[]
): string {
  const weakLine = weakTopics.length
    ? `\n\n**Your current priority weak spots:** ${weakTopics.slice(0, 3).join(', ')}.`
    : '';

  return `Great question about **${examName}**! Here's a structured way to break down *"${userMessage.slice(0, 90)}"*:

1. **Core Principle:** Start by isolating the exact rule or definition being tested—most exam traps disguise a simple principle inside extra wording.
2. **Step-by-Step Approach:** Identify what is given, eliminate options that violate the core rule, and verify edge cases before locking in your answer.
3. **Exam Tip:** After reviewing this explanation, try 3 targeted practice questions in the **Practice & Exams** tab to lock it into memory.${weakLine}

> **Want full live AI answers?** Click **AI Setup** in the sidebar and paste your free Google Gemini API key—Voxa will immediately switch from Smart Demo Mode to live Gemini tutoring!`;
}
