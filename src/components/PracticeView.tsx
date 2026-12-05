import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Flag,
  HelpCircle,
  Layers,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { generateQuizQuestions } from '../services/aiService';
import type {
  AppSettings,
  Flashcard,
  QuizAttempt,
  QuizQuestion,
  StudyMaterial,
} from '../types';

interface PracticeViewProps {
  examName: string;
  settings: AppSettings;
  questionBank: QuizQuestion[];
  attempts: QuizAttempt[];
  materials: StudyMaterial[];
  initialTopic?: string;
  initialMaterialId?: string;
  darkMode: boolean;
  onAddQuestions: (questions: QuizQuestion[]) => void;
  onRecordAttempt: (
    attempt: QuizAttempt,
    results: Array<{ topic: string; correct: boolean }>
  ) => void;
  onAddFlashcards: (cards: Flashcard[]) => void;
  onAskTutor: (prompt: string) => void;
  onClearInitialIntent: () => void;
}

type RunnerPhase = 'lobby' | 'active' | 'summary';

export const PracticeView: React.FC<PracticeViewProps> = ({
  examName,
  settings,
  questionBank,
  attempts,
  materials,
  initialTopic,
  initialMaterialId,
  darkMode,
  onAddQuestions,
  onRecordAttempt,
  onAddFlashcards,
  onAskTutor,
  onClearInitialIntent,
}) => {
  const [phase, setPhase] = useState<RunnerPhase>('lobby');
  const [mode, setMode] = useState<'practice' | 'mock'>('practice');
  const [topicInput, setTopicInput] = useState(initialTopic || '');
  const [difficulty, setDifficulty] = useState<'adaptive' | 'easy' | 'medium' | 'hard'>(
    'adaptive'
  );
  const [questionCount, setQuestionCount] = useState(5);
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>(
    initialMaterialId || ''
  );
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Active session state
  const [sessionQuestions, setSessionQuestions] = useState<QuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [flagged, setFlagged] = useState<Record<number, boolean>>({});
  const [showHint, setShowHint] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timeLimitSeconds, setTimeLimitSeconds] = useState(0);
  const [savedCardIds, setSavedCardIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (initialTopic) {
      setTopicInput(initialTopic);
      onClearInitialIntent();
    }
  }, [initialTopic, onClearInitialIntent]);

  useEffect(() => {
    if (initialMaterialId) {
      setSelectedMaterialId(initialMaterialId);
      const mat = materials.find((m) => m.id === initialMaterialId);
      if (mat) setTopicInput(mat.title);
      onClearInitialIntent();
    }
  }, [initialMaterialId, materials, onClearInitialIntent]);

  // Live timer
  useEffect(() => {
    if (phase !== 'active') return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (mode === 'mock' && timeLimitSeconds > 0 && next >= timeLimitSeconds) {
          finishSession(next);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, mode, timeLimitSeconds, answers, sessionQuestions]);

  const cardClass = darkMode
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200/80 shadow-xs';

  const inputClass = darkMode
    ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500'
    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400';

  const startSession = (questions: QuizQuestion[], sessionMode: 'practice' | 'mock') => {
    setSessionQuestions(questions);
    setMode(sessionMode);
    setCurrentIdx(0);
    setAnswers({});
    setFlagged({});
    setShowHint(false);
    setElapsedSeconds(0);
    setTimeLimitSeconds(sessionMode === 'mock' ? questions.length * 75 : 0);
    setSavedCardIds({});
    setPhase('active');
  };

  const handleGenerateAiQuiz = async () => {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const mat = materials.find((m) => m.id === selectedMaterialId);
      const res = await generateQuizQuestions({
        settings,
        examName,
        topic: topicInput.trim() || mat?.title || examName,
        difficulty,
        count: questionCount,
        materialContext: mat?.content,
      });

      if (!res.data.length) {
        throw new Error('AI returned no questions. Please try again.');
      }
      onAddQuestions(res.data);
      if (res.notice) setNotice(res.notice);
      startSession(res.data, mode);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to generate AI quiz. Check your API key in Settings.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleStartFromBank = () => {
    const query = topicInput.trim().toLowerCase();
    let pool = query
      ? questionBank.filter(
          (q) =>
            q.topic.toLowerCase().includes(query) ||
            q.question.toLowerCase().includes(query)
        )
      : questionBank;

    if (pool.length === 0) pool = questionBank;
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    startSession(shuffled.slice(0, Math.min(questionCount, shuffled.length)), mode);
  };

  const finishSession = (finalElapsed?: number) => {
    const duration = finalElapsed ?? elapsedSeconds;
    let correctCount = 0;
    const missedTopicsSet = new Set<string>();
    const results: Array<{ topic: string; correct: boolean }> = [];

    sessionQuestions.forEach((q, idx) => {
      const picked = answers[idx];
      const isCorrect = picked === q.correctIndex;
      if (isCorrect) correctCount += 1;
      else missedTopicsSet.add(q.topic);
      results.push({ topic: q.topic, correct: isCorrect });
    });

    const scorePercent = sessionQuestions.length
      ? Math.round((correctCount / sessionQuestions.length) * 100)
      : 0;

    onRecordAttempt(
      {
        id: `att-${Date.now()}`,
        title: topicInput.trim() || `${examName} ${mode === 'mock' ? 'Mock Exam' : 'Practice'}`,
        mode,
        topic: topicInput.trim() || examName,
        totalQuestions: sessionQuestions.length,
        correctCount,
        scorePercent,
        durationSeconds: duration,
        missedTopics: Array.from(missedTopicsSet),
        createdAt: new Date().toISOString(),
      },
      results
    );

    setPhase('summary');
  };

  const saveQuestionAsFlashcard = (q: QuizQuestion) => {
    if (savedCardIds[q.id]) return;
    onAddFlashcards([
      {
        id: `fc-q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        topic: q.topic,
        front: q.question,
        back: `${q.options[q.correctIndex]} — ${q.explanation}`,
        easeFactor: 2.5,
        intervalDays: 0,
        repetitions: 0,
        nextReviewAt: new Date().toISOString(),
      },
    ]);
    setSavedCardIds((prev) => ({ ...prev, [q.id]: true }));
  };

  const formatTime = (secs: number) => {
    const safe = Math.max(0, secs);
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  /* ---------------- LOBBY ---------------- */
  if (phase === 'lobby') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
            Adaptive Practice & Timed Mock Exams
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Generate syllabus-aligned questions on any topic, get instant AI explanations, or simulate real exam pressure.
          </p>
        </div>

        {notice && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-medium flex items-center gap-2">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Quiz Setup Card */}
        <div className={`rounded-2xl border p-5 sm:p-6 space-y-5 ${cardClass}`}>
          {/* Mode Switch */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode('practice')}
              className={`p-4 rounded-xl border text-left transition-all ${
                mode === 'practice'
                  ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-500/15 ring-1 ring-indigo-600'
                  : darkMode
                  ? 'border-slate-800 hover:border-slate-700'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="font-display font-bold text-sm flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                Adaptive Practice Mode
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Instant explanations, hints, and one-click Ask Voxa after every question.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode('mock')}
              className={`p-4 rounded-xl border text-left transition-all ${
                mode === 'mock'
                  ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-500/15 ring-1 ring-indigo-600'
                  : darkMode
                  ? 'border-slate-800 hover:border-slate-700'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="font-display font-bold text-sm flex items-center gap-2">
                <Clock className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                Timed Mock Exam
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Countdown clock, flag-for-review, and full score report at submission.
              </p>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1.5">
                Focus Topic (optional — leave blank for {examName})
              </label>
              <input
                type="text"
                value={topicInput}
                onChange={(e) => setTopicInput(e.target.value)}
                placeholder="e.g., Neurobiology, Pharmacology, Calculus Derivatives..."
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Difficulty</label>
              <select
                value={difficulty}
                onChange={(e) =>
                  setDifficulty(e.target.value as 'adaptive' | 'easy' | 'medium' | 'hard')
                }
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
              >
                <option value="adaptive">Adaptive Mix</option>
                <option value="easy">Foundational (Easy)</option>
                <option value="medium">Exam Standard (Medium)</option>
                <option value="hard">Challenge (Hard)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Number of Questions
              </label>
              <div className="flex gap-2">
                {[5, 8, 10].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setQuestionCount(n)}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-colors ${
                      questionCount === n
                        ? 'bg-indigo-600 border-indigo-600 text-white'
                        : darkMode
                        ? 'bg-slate-800 border-slate-700 text-slate-300'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    {n} Questions
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Ground in Uploaded Notes (optional)
              </label>
              <select
                value={selectedMaterialId}
                onChange={(e) => setSelectedMaterialId(e.target.value)}
                className={`w-full px-3.5 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
              >
                <option value="">General syllabus knowledge</option>
                {materials.map((m) => (
                  <option key={m.id} value={m.id}>
                    Notes: {m.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              onClick={handleGenerateAiQuiz}
              disabled={loading}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center gap-2 shadow-sm"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating Questions...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Generate Fresh AI {mode === 'mock' ? 'Mock Exam' : 'Quiz'}
                </>
              )}
            </button>

            <button
              onClick={handleStartFromBank}
              disabled={loading || questionBank.length === 0}
              className={`px-4 py-2.5 rounded-xl border font-semibold text-sm flex items-center gap-2 transition-colors ${
                darkMode
                  ? 'border-slate-700 hover:bg-slate-800 text-slate-200'
                  : 'border-slate-200 hover:bg-slate-50 text-slate-700'
              }`}
            >
              <Play className="w-4 h-4" />
              Quick Start from Bank ({questionBank.length})
            </button>
          </div>
        </div>

        {/* Recent Attempts */}
        {attempts.length > 0 && (
          <div className={`rounded-2xl border p-5 sm:p-6 ${cardClass}`}>
            <h2 className="font-display font-bold text-base mb-3">Recent Sessions</h2>
            <div className="space-y-2.5">
              {attempts.slice(0, 5).map((att) => (
                <div
                  key={att.id}
                  className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                    darkMode
                      ? 'bg-slate-800/50 border-slate-800'
                      : 'bg-slate-50/70 border-slate-100'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold flex items-center gap-2">
                      <span>{att.title}</span>
                      <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                        {att.mode}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {att.correctCount}/{att.totalQuestions} correct • {formatTime(att.durationSeconds)}
                      {att.missedTopics.length > 0
                        ? ` • Review: ${att.missedTopics.join(', ')}`
                        : ' • Perfect run!'}
                    </div>
                  </div>
                  <span
                    className={`font-display font-extrabold text-lg ${
                      att.scorePercent >= 80
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : att.scorePercent >= 60
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {att.scorePercent}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ---------------- ACTIVE RUNNER ---------------- */
  if (phase === 'active') {
    const q = sessionQuestions[currentIdx];
    const selectedOption = answers[currentIdx];
    const hasAnswered = selectedOption !== undefined;
    const isPracticeRevealed = mode === 'practice' && hasAnswered;
    const remaining = Math.max(0, timeLimitSeconds - elapsedSeconds);

    return (
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Top Bar */}
        <div className={`rounded-2xl border p-4 flex items-center justify-between gap-4 ${cardClass}`}>
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-600 text-white">
              Q {currentIdx + 1} / {sessionQuestions.length}
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 hidden sm:inline">
              {q.topic}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`text-xs font-bold px-2.5 py-1 rounded-lg flex items-center gap-1.5 ${
                mode === 'mock' && remaining < 60
                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {mode === 'mock' ? formatTime(remaining) : formatTime(elapsedSeconds)}
            </span>

            <button
              onClick={() =>
                setFlagged((prev) => ({ ...prev, [currentIdx]: !prev[currentIdx] }))
              }
              className={`p-1.5 rounded-lg border transition-colors ${
                flagged[currentIdx]
                  ? 'border-amber-400 bg-amber-50 text-amber-600 dark:bg-amber-500/20'
                  : 'border-transparent text-slate-400 hover:text-amber-500'
              }`}
              title="Flag question for review"
            >
              <Flag className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Question Strip */}
        <div className="flex flex-wrap gap-1.5">
          {sessionQuestions.map((_, idx) => {
            const answered = answers[idx] !== undefined;
            const isCurr = idx === currentIdx;
            return (
              <button
                key={idx}
                onClick={() => {
                  setCurrentIdx(idx);
                  setShowHint(false);
                }}
                className={`w-8 h-8 rounded-lg text-xs font-bold border transition-all ${
                  isCurr
                    ? 'bg-indigo-600 border-indigo-600 text-white scale-105'
                    : flagged[idx]
                    ? 'bg-amber-100 border-amber-300 text-amber-800 dark:bg-amber-500/20 dark:border-amber-500/40 dark:text-amber-300'
                    : answered
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-500/15 dark:border-emerald-500/30 dark:text-emerald-300'
                    : darkMode
                    ? 'bg-slate-900 border-slate-800 text-slate-400'
                    : 'bg-white border-slate-200 text-slate-500'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        {/* Question Card */}
        <div className={`rounded-2xl border p-6 space-y-5 ${cardClass}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              {q.topic}
            </span>
            <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500">
              {q.difficulty}
            </span>
          </div>

          <h2 className="font-display font-bold text-lg sm:text-xl leading-snug">
            {q.question}
          </h2>

          {/* Options */}
          <div className="space-y-2.5">
            {q.options.map((opt, idx) => {
              const letter = String.fromCharCode(65 + idx);
              const isSelected = selectedOption === idx;
              const isCorrect = idx === q.correctIndex;

              let optStyle = darkMode
                ? 'border-slate-800 bg-slate-800/40 hover:border-indigo-500/70'
                : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/30';

              if (isPracticeRevealed) {
                if (isCorrect) {
                  optStyle =
                    'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-100';
                } else if (isSelected && !isCorrect) {
                  optStyle =
                    'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-900 dark:text-rose-100';
                }
              } else if (isSelected) {
                optStyle =
                  'border-indigo-600 bg-indigo-50 dark:bg-indigo-500/20 ring-1 ring-indigo-600';
              }

              return (
                <button
                  key={idx}
                  disabled={isPracticeRevealed}
                  onClick={() =>
                    setAnswers((prev) => ({ ...prev, [currentIdx]: idx }))
                  }
                  className={`w-full p-4 rounded-xl border text-left flex items-start gap-3.5 transition-all ${optStyle}`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg shrink-0 flex items-center justify-center text-xs font-bold ${
                      isPracticeRevealed && isCorrect
                        ? 'bg-emerald-600 text-white'
                        : isPracticeRevealed && isSelected && !isCorrect
                        ? 'bg-rose-600 text-white'
                        : isSelected
                        ? 'bg-indigo-600 text-white'
                        : darkMode
                        ? 'bg-slate-800 text-slate-300'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {letter}
                  </span>
                  <span className="text-sm font-medium pt-0.5 flex-1">{opt}</span>
                  {isPracticeRevealed && isCorrect && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  )}
                  {isPracticeRevealed && isSelected && !isCorrect && (
                    <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Hint in Practice Mode */}
          {mode === 'practice' && q.hint && !isPracticeRevealed && (
            <div>
              {showHint ? (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
                  <span className="font-bold">Hint:</span> {q.hint}
                </div>
              ) : (
                <button
                  onClick={() => setShowHint(true)}
                  className="text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  Need a hint?
                </button>
              )}
            </div>
          )}

          {/* Instant Explanation in Practice Mode */}
          {isPracticeRevealed && (
            <div
              className={`p-4 rounded-xl border space-y-3 ${
                selectedOption === q.correctIndex
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                  : 'bg-indigo-50/70 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-800'
              }`}
            >
              <div className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                Voxa Step-by-Step Explanation
              </div>
              <p className="text-sm leading-relaxed">{q.explanation}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  onClick={() => saveQuestionAsFlashcard(q)}
                  disabled={savedCardIds[q.id]}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 hover:border-indigo-400 disabled:opacity-60"
                >
                  <Layers className="w-3.5 h-3.5 text-amber-500" />
                  {savedCardIds[q.id] ? 'Saved to Flashcards' : 'Turn into Flashcard'}
                </button>
                <button
                  onClick={() =>
                    onAskTutor(
                      `I just practiced this question: "${q.question}". The right answer is "${q.options[q.correctIndex]}". Can you explain the underlying concept more deeply with an analogy?`
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-indigo-700"
                >
                  <BrainCircuit className="w-3.5 h-3.5" />
                  Ask Voxa Deeper
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={() => setPhase('lobby')}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          >
            Exit Session
          </button>

          <div className="flex items-center gap-2">
            {currentIdx > 0 && (
              <button
                onClick={() => {
                  setCurrentIdx((i) => i - 1);
                  setShowHint(false);
                }}
                className={`px-4 py-2.5 rounded-xl border text-sm font-semibold ${
                  darkMode ? 'border-slate-700' : 'border-slate-200 bg-white'
                }`}
              >
                Previous
              </button>
            )}
            {currentIdx < sessionQuestions.length - 1 ? (
              <button
                onClick={() => {
                  setCurrentIdx((i) => i + 1);
                  setShowHint(false);
                }}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold flex items-center gap-1.5"
              >
                Next <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={() => finishSession()}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center gap-1.5"
              >
                Finish & See Score <Trophy className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ---------------- SUMMARY ---------------- */
  const correctTotal = sessionQuestions.filter(
    (q, idx) => answers[idx] === q.correctIndex
  ).length;
  const pct = sessionQuestions.length
    ? Math.round((correctTotal / sessionQuestions.length) * 100)
    : 0;
  const missedQuestions = sessionQuestions.filter(
    (q, idx) => answers[idx] !== q.correctIndex
  );

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className={`rounded-3xl border p-6 sm:p-8 text-center space-y-4 ${cardClass}`}>
        <div className="w-16 h-16 rounded-2xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto">
          <Trophy className="w-8 h-8" />
        </div>
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            {mode === 'mock' ? 'Mock Exam Complete' : 'Practice Complete'}
          </div>
          <h1 className="font-display text-4xl font-extrabold mt-1">{pct}%</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {correctTotal} of {sessionQuestions.length} correct • Time: {formatTime(elapsedSeconds)}
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          {missedQuestions.length > 0 && (
            <button
              onClick={() => {
                missedQuestions.forEach((q) => saveQuestionAsFlashcard(q));
              }}
              className="px-4 py-2.5 rounded-xl bg-amber-500/15 text-amber-800 dark:text-amber-300 font-semibold text-xs flex items-center gap-1.5 hover:bg-amber-500/25"
            >
              <Layers className="w-4 h-4" />
              Save {missedQuestions.length} Missed Question(s) as Flashcards
            </button>
          )}
          <button
            onClick={() => setPhase('lobby')}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs flex items-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" />
            New Session
          </button>
        </div>
      </div>

      {/* Answer Review */}
      <div className="space-y-3">
        <h2 className="font-display font-bold text-lg">Full Question Review</h2>
        {sessionQuestions.map((q, idx) => {
          const picked = answers[idx];
          const isCorrect = picked === q.correctIndex;
          return (
            <div key={q.id} className={`rounded-2xl border p-5 space-y-2.5 ${cardClass}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm font-bold">
                  {idx + 1}. {q.question}
                </div>
                {isCorrect ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                ) : (
                  <XCircle className="w-5 h-5 text-rose-500 shrink-0" />
                )}
              </div>
              <div className="text-xs space-y-1">
                {!isCorrect && (
                  <div className="text-rose-600 dark:text-rose-400">
                    Your answer: {picked !== undefined ? q.options[picked] : 'Unanswered'}
                  </div>
                )}
                <div className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  Correct answer: {q.options[q.correctIndex]}
                </div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
                {q.explanation}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
};
