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
}): Promise<AiCallResult<StudyPlan>> {
  const prompt = `Create a structured 5-day personalized exam study roadmap for:
- Exam / Subject: ${params.examName}
- Target Score / Goal: ${params.targetScore}
- Exam Date: ${params.examDate}
- Daily Study Time: ${params.dailyMinutes} minutes
${params.weakTopics?.length ? `- Priority Weak Areas: ${params.weakTopics.join(', ')}` : ''}
${params.materialContext ? `- Reference Notes Excerpt:\n${params.materialContext.slice(0, 3500)}` : ''}

Return ONLY valid JSON (no markdown, no commentary) matching this exact shape:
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
          "type": "reading",
          "description": "1-sentence clear instruction"
        }
      ]
    }
  ]
}
Use task types only from: "reading", "quiz", "flashcards", "review". Include 3 concise tasks per day.`;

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

    if (days.length === 0) throw new Error('Empty roadmap');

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
      providerUsed,
      modelUsed,
    };
  } catch {
    return {
      data: buildOfflineStudyPlan(params),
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
  const prompt = `Generate ${params.count} high-quality multiple-choice exam questions.
- Exam / Subject: ${params.examName}
- Focus Topic: ${params.topic || 'Mixed high-yield concepts'}
- Difficulty: ${params.difficulty}
${params.materialContext ? `- Ground questions in these study notes:\n${params.materialContext.slice(0, 4000)}` : ''}

Return ONLY a valid JSON object with a "questions" array (no markdown):
{
  "questions": [
    {
      "topic": "Specific concept",
      "difficulty": "medium",
      "question": "Clear exam-style question stem",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Clear step-by-step explanation of why the correct answer is right.",
      "hint": "Short helpful hint without giving away the answer"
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

  const parsed = extractJson<
    | { questions?: Array<Record<string, unknown>> }
    | Array<Record<string, unknown>>
  >(text);

  const rawList = Array.isArray(parsed) ? parsed : parsed.questions || [];

  const questions: QuizQuestion[] = rawList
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
      return {
        id: `q-${Date.now()}-${idx}`,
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
        hint: q.hint ? String(q.hint) : undefined,
      };
    });

  if (questions.length === 0) {
    throw new Error('Could not generate questions right now. Please try again.');
  }

  return { data: questions, providerUsed, modelUsed };
}

export async function generateFlashcards(params: {
  settings: AppSettings;
  topic: string;
  count: number;
  materialContext?: string;
}): Promise<AiCallResult<Flashcard[]>> {
  const prompt = `Create ${params.count} active-recall flashcards for "${params.topic}".
${params.materialContext ? `Base them on these study notes:\n${params.materialContext.slice(0, 4000)}` : ''}

Return ONLY a valid JSON object with a "cards" array (no markdown):
{
  "cards": [
    {
      "topic": "Subtopic",
      "front": "Concise active-recall question or prompt",
      "back": "Clear, memorable answer (2-3 sentences max)",
      "mnemonic": "Optional short memory hook or analogy"
    }
  ]
}`;

  const { text, providerUsed, modelUsed } = await callAiRaw(
    params.settings,
    [{ role: 'user', content: prompt }],
    {
      systemInstruction:
        'You create concise, high-retention spaced-repetition flashcards. Output strictly valid JSON.',
      jsonMode: true,
      temperature: 0.5,
    }
  );

  const parsed = extractJson<
    | { cards?: Array<Record<string, unknown>> }
    | Array<Record<string, unknown>>
  >(text);

  const rawList = Array.isArray(parsed) ? parsed : parsed.cards || [];
  const now = new Date().toISOString();

  const cards: Flashcard[] = rawList
    .filter((c) => c && typeof c.front === 'string' && typeof c.back === 'string')
    .map((c, idx) => ({
      id: `fc-${Date.now()}-${idx}`,
      topic: String(c.topic || params.topic),
      front: String(c.front),
      back: String(c.back),
      mnemonic: c.mnemonic ? String(c.mnemonic) : undefined,
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      nextReviewAt: now,
    }));

  if (cards.length === 0) {
    throw new Error('Could not generate flashcards right now. Please try again.');
  }

  return { data: cards, providerUsed, modelUsed };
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
    : `You are Voxa, Wissavox's lively AI companion and study tutor talking directly to ${params.settings.studentName || 'the student'}.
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

function buildOfflineStudyPlan(params: {
  examName: string;
  targetScore: string;
  examDate: string;
  dailyMinutes: number;
}): StudyPlan {
  const now = Date.now();
  const block = Math.max(10, Math.round(params.dailyMinutes / 3));
  return {
    id: `plan-${now}`,
    examName: params.examName,
    targetScore: params.targetScore,
    examDate: params.examDate,
    dailyMinutes: params.dailyMinutes,
    createdAt: new Date().toISOString(),
    summary: `Focused study sprint for ${params.examName} targeting ${params.targetScore}.`,
    days: [1, 2, 3].map((d) => ({
      id: `d-${now}-${d}`,
      dayNumber: d,
      label: `Day ${d} — ${
        d === 1 ? 'Foundations' : d === 2 ? 'Applied Practice' : 'Mock & Review'
      }`,
      focusTopic: params.examName,
      tasks: [
        {
          id: `t-${now}-${d}-1`,
          title: `Core concept review (${params.examName})`,
          topic: params.examName,
          durationMinutes: block,
          type: 'reading',
          completed: false,
        },
        {
          id: `t-${now}-${d}-2`,
          title: 'Targeted practice quiz',
          topic: params.examName,
          durationMinutes: block,
          type: 'quiz',
          completed: false,
        },
        {
          id: `t-${now}-${d}-3`,
          title: 'Spaced-repetition flashcards',
          topic: params.examName,
          durationMinutes: block,
          type: 'flashcards',
          completed: false,
        },
      ],
    })),
  };
}
