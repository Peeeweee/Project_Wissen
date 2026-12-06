import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Clock,
  FileText,
  Flag,
  HelpCircle,
  Layers,
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Send,
  Share2,
  Sparkles,
  Square,
  Strikethrough,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  getAttitudeConfig,
  getRecommendedVoiceForLanguage,
  TUTOR_ATTITUDES,
  TUTOR_LANGUAGES,
} from '../data/tutorAttitudes';
import { generateQuizQuestions, teachMissedQuestion } from '../services/aiService';
import {
  speakAsVoxa,
  stopSpeaking,
  transcribeAudioBlob,
  unlockAudioPlayback,
} from '../services/speechService';
import { startVadRecording, type VadRecorderHandle } from '../services/vadRecorder';
import { RichContent } from './RichContent';
import { VoxaMascot } from './VoxaMascot';
import {
  VoxaRoastShareModal,
  type RoastCardPayload,
} from './VoxaRoastShareModal';
import type {
  AppSettings,
  Flashcard,
  MistakeTag,
  QuizAttempt,
  QuizQuestion,
  StudyMaterial,
  TutorAttitudeId,
  TutorLanguageId,
} from '../types';

export interface ActiveLessonLaunch {
  courseId: string;
  materialId?: string;
  dayId?: string;
  taskId?: string;
  topic: string;
  title: string;
  mode: 'practice' | 'mock';
  questionCount?: number;
}

interface PracticeViewProps {
  courseId: string;
  courseMaterialId?: string;
  examName: string;
  settings: AppSettings;
  questionBank: QuizQuestion[];
  attempts: QuizAttempt[];
  materials: StudyMaterial[];
  launchLesson?: ActiveLessonLaunch | null;
  initialTopic?: string;
  initialMaterialId?: string;
  darkMode: boolean;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onAddQuestions: (questions: QuizQuestion[]) => void;
  onRecordAttempt: (
    attempt: QuizAttempt,
    results: Array<{ topic: string; correct: boolean }>
  ) => void;
  onCompleteLessonNode?: (dayId: string, taskId: string) => void;
  onExitToJourney?: () => void;
  onAddFlashcards: (cards: Flashcard[]) => void;
  onAskTutor: (prompt: string) => void;
  onClearInitialIntent: () => void;
}

type RunnerPhase = 'lobby' | 'active' | 'summary';

export const PracticeView: React.FC<PracticeViewProps> = ({
  courseId,
  courseMaterialId,
  examName,
  settings,
  questionBank,
  attempts,
  materials,
  launchLesson,
  initialTopic,
  initialMaterialId,
  darkMode,
  onUpdateSettings,
  onAddQuestions,
  onRecordAttempt,
  onCompleteLessonNode,
  onExitToJourney,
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
  const [struckOptions, setStruckOptions] = useState<Record<string, boolean>>({});
  const [paused, setPaused] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'missed' | 'flagged'>('all');
  const [mistakeTags, setMistakeTags] = useState<Record<string, MistakeTag>>({});
  const [showHint, setShowHint] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timeLimitSeconds, setTimeLimitSeconds] = useState(0);
  const [savedCardIds, setSavedCardIds] = useState<Record<string, boolean>>({});

  // Live Voxa Missed-Answer Teaching Coach state
  const [coachMessages, setCoachMessages] = useState<Record<string, string>>({});
  const [lastBanterSpoken, setLastBanterSpoken] = useState<Record<string, string>>({});
  const [coachLoading, setCoachLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [roastSharePayload, setRoastSharePayload] =
    useState<RoastCardPayload | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [followUpInput, setFollowUpInput] = useState('');
  const [banterRecording, setBanterRecording] = useState(false);
  const [banterTranscribing, setBanterTranscribing] = useState(false);
  const banterVadRef = React.useRef<VadRecorderHandle | null>(null);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  const [launchRetryCount, setLaunchRetryCount] = useState(0);

  // Auto-launch when triggered directly from a Journey node, Note, or Boss Exam.
  // Strictly scoped to the active course & lesson so a new unit/course NEVER loads a previous quiz!
  useEffect(() => {
    if (!launchLesson) return;
    let cancelled = false;

    const targetCourseId = launchLesson.courseId || courseId;
    const resolvedMatId = launchLesson.materialId || courseMaterialId;
    const lessonMaterial = resolvedMatId
      ? materials.find((m) => m.id === resolvedMatId)
      : materials.find(
          (m) => m.title.trim().toLowerCase() === examName.trim().toLowerCase()
        );

    const coursePool = questionBank.filter((q) => q.courseId === targetCourseId);
    const topicLower = launchLesson.topic.trim().toLowerCase();

    const taskMatched = launchLesson.taskId
      ? coursePool.filter((q) => q.taskId === launchLesson.taskId)
      : [];

    const topicMatched =
      topicLower.length > 0
        ? coursePool.filter((q) => {
            const qTopic = q.topic.trim().toLowerCase();
            return (
              qTopic.length > 0 &&
              (qTopic.includes(topicLower) || topicLower.includes(qTopic))
            );
          })
        : [];

    const desiredCount = Math.max(
      3,
      Math.min(
        25,
        launchLesson.questionCount || (launchLesson.mode === 'mock' ? 8 : 5)
      )
    );

    const instantPool =
      launchLesson.mode === 'mock'
        ? coursePool.length >= desiredCount
          ? coursePool
          : []
        : taskMatched.length >= desiredCount
        ? taskMatched
        : topicMatched.length >= desiredCount
        ? topicMatched
        : [];

    setTopicInput(launchLesson.topic);
    setMode(launchLesson.mode);
    setError(null);

    if (instantPool.length > 0) {
      // 0ms Instant Start ONLY when we have enough verified questions for THIS course & lesson
      const picked = [...instantPool]
        .sort(() => Math.random() - 0.5)
        .slice(0, desiredCount);
      startSession(picked, launchLesson.mode);

      // Silently generate fresh AI questions in the background to keep future lessons fresh
      void generateQuizQuestions({
        settings,
        examName,
        topic: launchLesson.topic,
        difficulty: launchLesson.mode === 'mock' ? 'hard' : 'adaptive',
        count: Math.min(10, desiredCount),
        materialContext: lessonMaterial?.content,
      })
        .then((res) => {
          if (!cancelled && res.data.length > 0) {
            onAddQuestions(
              res.data.map((q) => ({
                ...q,
                courseId: targetCourseId,
                ...(launchLesson.taskId ? { taskId: launchLesson.taskId } : {}),
              }))
            );
          }
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }

    const runLaunch = async () => {
      setPhase('lobby');
      setSessionQuestions([]);
      setLoading(true);
      setError(null);
      try {
        const res = await generateQuizQuestions({
          settings,
          examName,
          topic: launchLesson.topic,
          difficulty: launchLesson.mode === 'mock' ? 'hard' : 'adaptive',
          count: desiredCount,
          materialContext: lessonMaterial?.content,
        });
        if (!cancelled && res.data.length > 0) {
          const tagged = res.data.map((q) => ({
            ...q,
            courseId: targetCourseId,
            ...(launchLesson.taskId ? { taskId: launchLesson.taskId } : {}),
          }));
          onAddQuestions(tagged);
          startSession(tagged, launchLesson.mode);
        } else if (!cancelled) {
          setError('Could not generate questions for this lesson. Please try again.');
        }
      } catch (err) {
        if (!cancelled) {
          const sameCourseFallback =
            launchLesson.mode === 'mock'
              ? coursePool
              : taskMatched.length > 0
              ? taskMatched
              : topicMatched;

          if (sameCourseFallback.length > 0) {
            const fallback = [...sameCourseFallback]
              .sort(() => Math.random() - 0.5)
              .slice(0, 5);
            startSession(fallback, launchLesson.mode);
          } else {
            setError(
              err instanceof Error
                ? err.message
                : 'Could not generate questions for this unit right now. Please try again.'
            );
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void runLaunch();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [launchLesson, launchRetryCount]);

  const currentAttitude = getAttitudeConfig(
    settings.tutorAttitude,
    settings.customAttitude
  );

  const speakCoaching = (text: string) => {
    if (!settings.voiceEnabled) return;
    void speakAsVoxa(text, {
      voice: settings.voxaVoice || 'Zephyr',
      styleDirection: currentAttitude.option.voiceStyle,
      rate: currentAttitude.option.speechRate,
      pitch: currentAttitude.option.speechPitch,
      kaggleTtsUrl: settings.kaggleTtsUrl || undefined,
      onStart: () => setIsSpeaking(true),
      onAudioLevel: (lvl) => setAudioLevel(lvl),
      onEnd: () => {
        setIsSpeaking(false);
        setAudioLevel(0);
      },
    });
  };

  const triggerMissedCoaching = async (
    q: QuizQuestion,
    chosenIdx: number,
    followUp?: string
  ) => {
    setCoachLoading(true);
    try {
      const res = await teachMissedQuestion({
        settings,
        question: q,
        chosenOptionIndex: chosenIdx,
        followUpQuestion: followUp,
        previousCoaching: coachMessages[q.id],
      });

      const willSpeak = settings.voiceEnabled && (settings.autoSpeakOnMiss ?? true);
      if (willSpeak) {
        // Sync text reveal with voice start so text & voice hit at the exact same instant!
        let revealed = false;
        const reveal = () => {
          if (revealed) return;
          revealed = true;
          setCoachMessages((prev) => ({ ...prev, [q.id]: res.data }));
          setCoachLoading(false);
        };
        void speakAsVoxa(res.data, {
          voice: settings.voxaVoice || 'Zephyr',
          styleDirection: currentAttitude.option.voiceStyle,
          rate: currentAttitude.option.speechRate,
          pitch: currentAttitude.option.speechPitch,
          kaggleTtsUrl: settings.kaggleTtsUrl || undefined,
          onStart: () => {
            reveal();
            setIsSpeaking(true);
          },
          onAudioLevel: (lvl) => setAudioLevel(lvl),
          onEnd: () => {
            reveal();
            setIsSpeaking(false);
            setAudioLevel(0);
          },
        });
      } else {
        setCoachMessages((prev) => ({ ...prev, [q.id]: res.data }));
        setCoachLoading(false);
      }
    } catch {
      const fallback = q.explanation;
      setCoachMessages((prev) => ({ ...prev, [q.id]: fallback }));
      setCoachLoading(false);
      if (settings.voiceEnabled && (settings.autoSpeakOnMiss ?? true)) {
        speakCoaching(fallback);
      }
    }
  };

  const handleSelectAnswer = (q: QuizQuestion, idx: number) => {
    // Synchronously unlock Web AudioContext inside click gesture so Brave/Safari autoplays!
    unlockAudioPlayback();
    setAnswers((prev) => ({ ...prev, [currentIdx]: idx }));
    // Talk & coach on BOTH right AND wrong answers in Practice mode!
    if (mode === 'practice') {
      void triggerMissedCoaching(q, idx);
    }
  };

  const handleToggleBanterMic = async (q: QuizQuestion, chosenIdx: number) => {
    unlockAudioPlayback();
    if (banterRecording && banterVadRef.current) {
      banterVadRef.current.stopNow();
      setBanterRecording(false);
      return;
    }
    stopSpeaking();
    setIsSpeaking(false);
    try {
      setBanterRecording(true);
      const handle = await startVadRecording({
        autoStopOnSilence: false,
        lang:
          settings.tutorLanguage === 'tagalog' ||
          settings.tutorLanguage === 'taglish'
            ? 'fil-PH'
            : 'en-US',
        onLiveTranscript: (txt) => setFollowUpInput(txt),
        onComplete: async (blob, liveTranscript) => {
          setBanterRecording(false);
          banterVadRef.current = null;
          let spoken = (liveTranscript || '').trim();
          if (!spoken) {
            setBanterTranscribing(true);
            try {
              spoken = await transcribeAudioBlob(blob, settings.tutorLanguage);
            } finally {
              setBanterTranscribing(false);
            }
          }
          setFollowUpInput('');
          if (spoken) {
            setLastBanterSpoken((prev) => ({ ...prev, [q.id]: spoken }));
            void triggerMissedCoaching(q, chosenIdx, spoken);
          }
        },
        onEmpty: () => {
          setBanterRecording(false);
          banterVadRef.current = null;
        },
      });
      banterVadRef.current = handle;
    } catch {
      setBanterRecording(false);
    }
  };

  const handleFollowUpSubmit = (e: React.FormEvent, q: QuizQuestion, chosenIdx: number) => {
    e.preventDefault();
    const text = followUpInput.trim();
    if (!text || coachLoading) return;
    setFollowUpInput('');
    setLastBanterSpoken((prev) => ({ ...prev, [q.id]: text }));
    void triggerMissedCoaching(q, chosenIdx, text);
  };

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

  const finishSessionRef = useRef<(overrideElapsed?: number) => void>(() => {});

  // Live timer (decoupled from `answers` so selecting an option never resets or drifts the interval)
  useEffect(() => {
    if (phase !== 'active' || paused) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (mode === 'mock' && timeLimitSeconds > 0 && next >= timeLimitSeconds) {
          window.setTimeout(() => finishSessionRef.current(next), 0);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, paused, mode, timeLimitSeconds]);

  const cardClass = darkMode
    ? 'bg-[#131826] border-slate-800/90 shadow-lg shadow-black/20'
    : 'bg-white border-slate-200/80 shadow-xs';

  const inputClass = darkMode
    ? 'bg-[#1B2236]/80 border-slate-700/80 text-slate-100 placeholder-slate-400'
    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400';

  const startSession = (questions: QuizQuestion[], sessionMode: 'practice' | 'mock') => {
    stopSpeaking();
    setIsSpeaking(false);
    setCoachMessages({});
    setFollowUpInput('');
    setSessionQuestions(questions);
    setMode(sessionMode);
    setCurrentIdx(0);
    setAnswers({});
    setFlagged({});
    setStruckOptions({});
    setPaused(false);
    setReviewFilter('all');
    setMistakeTags({});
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
      const tagged = res.data.map((q) => ({ ...q, courseId }));
      onAddQuestions(tagged);
      if (res.notice) setNotice(res.notice);
      startSession(tagged, mode);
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
    const courseScoped = questionBank.filter((q) => q.courseId === courseId);
    const basePool = courseScoped.length > 0 ? courseScoped : questionBank;
    const query = topicInput.trim().toLowerCase();
    let pool = query
      ? basePool.filter(
          (q) =>
            q.topic.toLowerCase().includes(query) ||
            q.question.toLowerCase().includes(query)
        )
      : basePool;

    if (pool.length === 0) pool = basePool;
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

    const flaggedQuestionIds = sessionQuestions
      .filter((_, idx) => flagged[idx])
      .map((q) => q.id);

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
        flaggedQuestionIds,
        createdAt: new Date().toISOString(),
      },
      results
    );

    if (launchLesson?.dayId && launchLesson?.taskId && onCompleteLessonNode) {
      onCompleteLessonNode(launchLesson.dayId, launchLesson.taskId);
    }

    setPhase('summary');
  };
  finishSessionRef.current = finishSession;

  const saveQuestionAsFlashcard = (q: QuizQuestion) => {
    if (savedCardIds[q.id]) return;
    onAddFlashcards([
      {
        id: `fc-q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        courseId,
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

  /* ---------------- LOADING / ERROR DIRECT LESSON LAUNCH ---------------- */
  if (phase === 'lobby' && launchLesson && loading) {
    return (
      <div className="max-w-lg mx-auto py-16 text-center space-y-5">
        <VoxaMascot
          mood="thinking"
          attitude={settings.tutorAttitude}
          size="lg"
          className="mx-auto"
        />
        <div className="space-y-1.5">
          <h2 className="font-display font-extrabold text-2xl">
            Preparing your lesson...
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Voxa is crafting fresh questions for{' '}
            <span className="font-bold text-indigo-600 dark:text-indigo-400">
              {launchLesson.title}
            </span>
          </p>
        </div>
        <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" />
      </div>
    );
  }

  if (phase === 'lobby' && launchLesson && error) {
    return (
      <div className="max-w-lg mx-auto py-16 text-center space-y-5">
        <VoxaMascot
          mood="oops"
          attitude={settings.tutorAttitude}
          size="lg"
          className="mx-auto"
        />
        <div className="space-y-2">
          <h2 className="font-display font-extrabold text-xl">
            Couldn&apos;t load questions for {launchLesson.title}
          </h2>
          <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
        </div>
        <div className="flex items-center justify-center gap-3">
          {onExitToJourney && (
            <button
              type="button"
              onClick={onExitToJourney}
              className={`px-4 py-2.5 rounded-xl border text-xs font-bold ${
                darkMode
                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              ← Back to Journey
            </button>
          )}
          <button
            type="button"
            onClick={() => setLaunchRetryCount((c) => c + 1)}
            className="btn-3d px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 border-b-3 border-indigo-800 text-white text-xs font-extrabold flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Try Again
          </button>
        </div>
      </div>
    );
  }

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
                Number of Questions {mode === 'mock' && '(Exam-Day Stamina Presets)'}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(mode === 'mock' ? [10, 25, 50, 100] : [5, 10, 15, 25]).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setQuestionCount(n)}
                    className={`flex-1 min-w-[68px] py-2 rounded-xl text-xs font-bold border transition-colors ${
                      questionCount === n
                        ? 'bg-indigo-600 border-indigo-600 text-white'
                        : darkMode
                        ? 'bg-slate-800 border-slate-700 text-slate-300'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    {n} Qs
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

          <div className="flex items-center gap-2 sm:gap-3">
            {mode === 'practice' && (
              <>
                <select
                  aria-label="Language"
                  value={settings.tutorLanguage || 'english'}
                  onChange={(e) => {
                    const lang = e.target.value as TutorLanguageId;
                    onUpdateSettings({
                      tutorLanguage: lang,
                      voxaVoice: getRecommendedVoiceForLanguage(
                        lang,
                        settings.voxaVoice
                      ),
                    });
                  }}
                  className={`text-xs font-semibold px-2 py-1 rounded-lg border focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    darkMode
                      ? 'bg-slate-800 border-slate-700 text-slate-200'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  {TUTOR_LANGUAGES.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.emoji} {l.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Voxa Tutor Attitude"
                  value={settings.tutorAttitude || 'encouraging'}
                  onChange={(e) =>
                    onUpdateSettings({
                      tutorAttitude: e.target.value as TutorAttitudeId,
                    })
                  }
                  className={`text-xs font-semibold px-2.5 py-1 rounded-lg border focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    darkMode
                      ? 'bg-slate-800 border-slate-700 text-slate-200'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  {TUTOR_ATTITUDES.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.emoji} {a.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const next = !(settings.autoSpeakOnMiss ?? true);
                    if (!next) {
                      stopSpeaking();
                      setIsSpeaking(false);
                    }
                    onUpdateSettings({
                      autoSpeakOnMiss: next,
                      ...(next ? { voiceEnabled: true } : {}),
                    });
                  }}
                  title={
                    settings.autoSpeakOnMiss ?? true
                      ? 'Auto-speak on missed answer: ON'
                      : 'Auto-speak on missed answer: OFF'
                  }
                  className={`p-1.5 rounded-lg border transition-colors ${
                    settings.autoSpeakOnMiss ?? true
                      ? 'border-indigo-300 bg-indigo-50 text-indigo-600 dark:border-indigo-500/40 dark:bg-indigo-500/20 dark:text-indigo-300'
                      : 'border-slate-200 text-slate-400 dark:border-slate-700'
                  }`}
                >
                  {settings.autoSpeakOnMiss ?? true ? (
                    <Volume2 className="w-4 h-4" />
                  ) : (
                    <VolumeX className="w-4 h-4" />
                  )}
                </button>
              </>
            )}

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

            {mode === 'mock' && (
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                title={paused ? 'Resume exam clock' : 'Pause exam clock'}
                className={`p-1.5 rounded-lg border transition-colors ${
                  paused
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-indigo-500'
                }`}
              >
                {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </button>
            )}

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
        <div className={`relative rounded-2xl border p-6 space-y-5 ${cardClass}`}>
          {paused && (
            <div className="absolute inset-0 z-30 rounded-2xl backdrop-blur-md bg-slate-950/75 flex flex-col items-center justify-center p-6 text-center text-white space-y-4">
              <Pause className="w-10 h-10 text-indigo-400" />
              <div>
                <h3 className="font-display font-extrabold text-xl">Exam Paused</h3>
                <p className="text-xs text-slate-300 mt-1">
                  Your countdown clock is frozen and questions are hidden.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaused(false)}
                className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-sm flex items-center gap-2"
              >
                <Play className="w-4 h-4" />
                Resume Exam
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              {q.topic}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-medium text-slate-400 hidden sm:inline">
                Right-click option to strike out
              </span>
              <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500">
                {q.difficulty}
              </span>
            </div>
          </div>

          <div className="font-display font-bold text-lg sm:text-xl leading-snug">
            <RichContent content={q.question} />
          </div>

          {/* Options */}
          <div className="space-y-2.5">
            {q.options.map((opt, idx) => {
              const letter = String.fromCharCode(65 + idx);
              const isSelected = selectedOption === idx;
              const isCorrect = idx === q.correctIndex;
              const strikeKey = `${q.id}-${idx}`;
              const isStruck = Boolean(struckOptions[strikeKey]);
              const toggleStrike = (e: React.MouseEvent) => {
                e.preventDefault();
                e.stopPropagation();
                if (isPracticeRevealed) return;
                setStruckOptions((prev) => ({
                  ...prev,
                  [strikeKey]: !prev[strikeKey],
                }));
              };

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
              } else if (isStruck) {
                optStyle = darkMode
                  ? 'border-slate-800/60 bg-slate-900/40 opacity-50'
                  : 'border-slate-200/60 bg-slate-50/60 opacity-55';
              }

              return (
                <div key={idx} className="space-y-1">
                  <div
                    role="button"
                    tabIndex={isPracticeRevealed ? -1 : 0}
                    onContextMenu={toggleStrike}
                    onClick={() => {
                      if (!isPracticeRevealed) handleSelectAnswer(q, idx);
                    }}
                    onKeyDown={(e) => {
                      if (!isPracticeRevealed && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        handleSelectAnswer(q, idx);
                      }
                    }}
                    className={`w-full p-4 rounded-xl border text-left flex items-start gap-3.5 transition-all ${
                      isPracticeRevealed ? 'cursor-default' : 'cursor-pointer'
                    } ${optStyle}`}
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
                    <span
                      className={`text-sm font-medium pt-0.5 flex-1 ${
                        isStruck && !isPracticeRevealed ? 'line-through' : ''
                      }`}
                    >
                      <RichContent content={opt} inline />
                    </span>
                    {!isPracticeRevealed && (
                      <button
                        type="button"
                        onClick={toggleStrike}
                        title={isStruck ? 'Undo strike-through' : 'Eliminate choice'}
                        aria-label={`Eliminate option ${letter}`}
                        className={`p-1 rounded-lg transition-colors shrink-0 ${
                          isStruck
                            ? 'text-rose-500 bg-rose-500/10'
                            : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                        }`}
                      >
                        <Strikethrough className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {isPracticeRevealed && isCorrect && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    )}
                    {isPracticeRevealed && isSelected && !isCorrect && (
                      <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                    )}
                  </div>

                  {/* Option-by-option rationale when revealed */}
                  {isPracticeRevealed && q.optionRationales?.[idx] && (
                    <div
                      className={`ml-10 px-3 py-1.5 rounded-lg text-[11px] leading-relaxed ${
                        isCorrect
                          ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                          : 'bg-slate-100/80 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span className="font-bold mr-1">
                        {isCorrect ? '✓ Why right:' : '✗ Distractor:'}
                      </span>
                      <RichContent content={q.optionRationales[idx]} inline />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Source Grounding Proof Chip (Anti-Wrapper AI) */}
          {isPracticeRevealed && (q.sourcePageOrSection || q.sourceQuote) && (
            <div className="p-3.5 rounded-xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-800/60 text-xs space-y-1">
              <div className="font-bold text-sky-700 dark:text-sky-300 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                <span>
                  Verified from Your Notes
                  {q.sourcePageOrSection ? ` • ${q.sourcePageOrSection}` : ''}
                </span>
              </div>
              {q.sourceQuote && (
                <p className="italic text-sky-900/90 dark:text-sky-100/85 leading-relaxed">
                  &ldquo;{q.sourceQuote}&rdquo;
                </p>
              )}
            </div>
          )}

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

          {/* Instant Coaching / Explanation in Practice Mode */}
          {isPracticeRevealed && (
            <div
              className={`p-5 rounded-2xl border space-y-3.5 ${
                selectedOption === q.correctIndex
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                  : 'bg-gradient-to-br from-indigo-50/90 via-violet-50/70 to-fuchsia-50/50 dark:from-indigo-950/50 dark:via-violet-950/40 dark:to-slate-900 border-indigo-200 dark:border-indigo-700/60'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <VoxaMascot
                    mood={
                      selectedOption === q.correctIndex
                        ? 'celebrate'
                        : isSpeaking
                        ? 'speaking'
                        : coachLoading
                        ? 'thinking'
                        : 'oops'
                    }
                    attitude={settings.tutorAttitude}
                    audioLevel={audioLevel}
                    size="sm"
                  />
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 flex items-center gap-2">
                      <span>
                        {selectedOption === q.correctIndex
                          ? 'Spot On! Voxa Explanation'
                          : `Voxa is Teaching You • ${currentAttitude.option.label}`}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Voice Replay / Stop + Share Roast Card */}
                {!coachLoading && (
                  <div className="flex items-center gap-1.5">
                    {selectedOption !== q.correctIndex && (
                      <button
                        type="button"
                        onClick={() =>
                          setRoastSharePayload({
                            question: q.question,
                            pickedAnswer: q.options[selectedOption] || 'Wrong pick',
                            correctAnswer: q.options[q.correctIndex] || '',
                            roastQuote: coachMessages[q.id] || q.explanation,
                            topic: q.topic,
                            attitudeLabel: currentAttitude.option.label,
                            attitudeId: settings.tutorAttitude,
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 border border-rose-500/30 text-xs font-extrabold flex items-center gap-1.5"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        Share Roast
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (isSpeaking) {
                          stopSpeaking();
                          setIsSpeaking(false);
                        } else {
                          speakCoaching(coachMessages[q.id] || q.explanation);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 hover:border-indigo-400"
                    >
                      {isSpeaking ? (
                        <>
                          <Square className="w-3 h-3 fill-current text-rose-500" />
                          Stop Voice
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                          {selectedOption === q.correctIndex ? 'Listen' : 'Replay Voice'}
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>

              {lastBanterSpoken[q.id] && (
                <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-300 bg-white/70 dark:bg-slate-800/70 px-3 py-1.5 rounded-xl border border-indigo-200/70 dark:border-indigo-700/50">
                  🎙️ You said: &ldquo;{lastBanterSpoken[q.id]}&rdquo;
                </div>
              )}

              {coachLoading ? (
                <div className="flex items-center gap-2.5 text-sm font-medium text-indigo-700 dark:text-indigo-300 py-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    Voxa ({currentAttitude.option.label}) is reacting...
                  </span>
                </div>
              ) : (
                <p className="text-sm leading-relaxed font-medium text-slate-800 dark:text-slate-100">
                  {coachMessages[q.id] || q.explanation}
                </p>
              )}

              {/* Inline Voice + Text Banter Bar (Available on BOTH right & wrong answers!) */}
              {!coachLoading && (
                <form
                  onSubmit={(e) => handleFollowUpSubmit(e, q, selectedOption)}
                  className="flex items-center gap-2 pt-1"
                >
                  <button
                    type="button"
                    disabled={banterTranscribing}
                    onClick={() => void handleToggleBanterMic(q, selectedOption)}
                    title={
                      banterRecording
                        ? 'Stop & send voice reply to Voxa'
                        : 'Talk back / banter with Voxa by voice'
                    }
                    className={`p-2 rounded-xl border transition-colors shrink-0 ${
                      banterRecording
                        ? 'bg-rose-600 border-rose-700 text-white animate-pulse'
                        : darkMode
                        ? 'bg-slate-900 border-slate-700 text-indigo-300 hover:border-indigo-500'
                        : 'bg-white border-indigo-200 text-indigo-600 hover:border-indigo-400'
                    }`}
                  >
                    {banterTranscribing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : banterRecording ? (
                      <Square className="w-4 h-4 fill-current" />
                    ) : (
                      <Mic className="w-4 h-4" />
                    )}
                  </button>
                  <input
                    type="text"
                    value={followUpInput}
                    onChange={(e) => setFollowUpInput(e.target.value)}
                    placeholder={
                      banterRecording
                        ? 'Listening... tap stop to send!'
                        : 'Banter, joke back, or ask Voxa why...'
                    }
                    className={`flex-1 px-3 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                      darkMode
                        ? 'bg-slate-900 border-slate-700 text-white placeholder-slate-500'
                        : 'bg-white border-indigo-200 text-slate-900 placeholder-slate-400'
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={!followUpInput.trim()}
                    className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Reply
                  </button>
                </form>
              )}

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
                  onClick={() => {
                    stopSpeaking();
                    setIsSpeaking(false);
                    onAskTutor(
                      `I just practiced this question: "${q.question}". The right answer is "${q.options[q.correctIndex]}". Can you explain the underlying concept more deeply with an analogy?`
                    );
                  }}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-indigo-700"
                >
                  <BrainCircuit className="w-3.5 h-3.5" />
                  Open Full Voxa Chat
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={() => {
              stopSpeaking();
              setIsSpeaking(false);
              if (onExitToJourney) onExitToJourney();
              else setPhase('lobby');
            }}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          >
            ← Back to Journey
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
                  stopSpeaking();
                  setIsSpeaking(false);
                  setCurrentIdx((i) => i + 1);
                  setShowHint(false);
                }}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold flex items-center gap-1.5"
              >
                Next <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={() => {
                  stopSpeaking();
                  setIsSpeaking(false);
                  finishSession();
                }}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center gap-1.5"
              >
                Finish & See Score <Trophy className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <VoxaRoastShareModal
          payload={roastSharePayload}
          darkMode={darkMode}
          onClose={() => setRoastSharePayload(null)}
        />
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

  const flaggedCount = sessionQuestions.filter((_, idx) => flagged[idx]).length;
  const filteredReviewItems = sessionQuestions
    .map((q, idx) => ({ q, idx }))
    .filter(({ q, idx }) => {
      if (reviewFilter === 'missed') return answers[idx] !== q.correctIndex;
      if (reviewFilter === 'flagged') return Boolean(flagged[idx]);
      return true;
    });

  const MISTAKE_TAG_OPTIONS: Array<{ id: MistakeTag; label: string }> = [
    { id: 'content-gap', label: 'Content Gap' },
    { id: 'misread', label: 'Misread Q' },
    { id: 'changed-answer', label: 'Changed Right Ans' },
    { id: 'time-pressure', label: 'Time Pressure' },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className={`rounded-3xl border p-6 sm:p-8 text-center space-y-4 ${cardClass}`}>
        <div className="w-16 h-16 rounded-2xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto">
          <Trophy className="w-8 h-8" />
        </div>
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            {mode === 'mock' ? 'Exam-Day Simulation Complete' : 'Practice Complete'}
          </div>
          <h1 className="font-display text-4xl font-extrabold mt-1">{pct}%</h1>
          <div className="mt-2 flex items-center justify-center gap-2 flex-wrap">
            <span
              className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full ${
                pct >= 75
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                  : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
              }`}
            >
              {pct >= 75
                ? '✓ Meets 75% Board Passing Standard'
                : 'Target 75%+ for Board Readiness'}
            </span>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
            {correctTotal} of {sessionQuestions.length} correct • Time: {formatTime(elapsedSeconds)}
            {flaggedCount > 0 ? ` • ${flaggedCount} Flagged` : ''}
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
            onClick={() => {
              if (onExitToJourney) onExitToJourney();
              else setPhase('lobby');
            }}
            className="btn-3d px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 border-b-4 border-indigo-800 text-white font-display font-extrabold text-sm flex items-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" />
            {onExitToJourney ? 'Back to Journey' : 'New Session'}
          </button>
        </div>
      </div>

      {/* Answer Review with Persistent Flag & Mistake Filters */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display font-bold text-lg">Full Question Review</h2>
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'all', label: `All (${sessionQuestions.length})` },
                { id: 'missed', label: `Missed (${missedQuestions.length})` },
                { id: 'flagged', label: `Flagged (${flaggedCount})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setReviewFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  reviewFilter === f.id
                    ? 'bg-indigo-600 border-indigo-600 text-white'
                    : darkMode
                    ? 'bg-slate-800 border-slate-700 text-slate-300'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredReviewItems.length === 0 && (
          <div className={`rounded-2xl border p-6 text-center text-xs text-slate-400 ${cardClass}`}>
            No questions match this filter.
          </div>
        )}

        {filteredReviewItems.map(({ q, idx }) => {
          const picked = answers[idx];
          const isCorrect = picked === q.correctIndex;
          const isFlagged = Boolean(flagged[idx]);
          return (
            <div key={q.id} className={`rounded-2xl border p-5 space-y-2.5 ${cardClass}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm font-bold flex items-start gap-2">
                  <span>{idx + 1}.</span>
                  <RichContent content={q.question} inline />
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {isFlagged && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                      Flagged
                    </span>
                  )}
                  {isCorrect ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-500" />
                  )}
                </div>
              </div>
              <div className="text-xs space-y-1">
                {!isCorrect && (
                  <div className="text-rose-600 dark:text-rose-400">
                    Your answer:{' '}
                    {picked !== undefined ? (
                      <RichContent content={q.options[picked]} inline />
                    ) : (
                      'Unanswered'
                    )}
                  </div>
                )}
                <div className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  Correct answer: <RichContent content={q.options[q.correctIndex]} inline />
                </div>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
                <RichContent content={q.explanation} />
              </div>

              {/* Option-by-option rationales in Review */}
              {q.optionRationales && q.optionRationales.length > 0 && (
                <div className="pt-2 space-y-1 border-t border-slate-200/70 dark:border-slate-800">
                  {q.optionRationales.map((rat, rIdx) => (
                    <div key={rIdx} className="text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-bold mr-1">
                        {String.fromCharCode(65 + rIdx)}:
                      </span>
                      <RichContent content={rat} inline />
                    </div>
                  ))}
                </div>
              )}

              {/* Source citation in Review */}
              {(q.sourcePageOrSection || q.sourceQuote) && (
                <div className="text-[11px] text-sky-700 dark:text-sky-300 bg-sky-50/70 dark:bg-sky-950/30 px-3 py-2 rounded-xl">
                  <strong>📄 {q.sourcePageOrSection || 'Source Note'}:</strong>{' '}
                  {q.sourceQuote}
                </div>
              )}

              {/* Mistake Diagnosis Tagging for Missed Items */}
              {!isCorrect && (
                <div className="pt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mr-1">
                    Why I missed:
                  </span>
                  {MISTAKE_TAG_OPTIONS.map((tag) => {
                    const active = mistakeTags[q.id] === tag.id;
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() =>
                          setMistakeTags((prev) => ({ ...prev, [q.id]: tag.id }))
                        }
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                          active
                            ? 'bg-rose-600 border-rose-600 text-white'
                            : darkMode
                            ? 'bg-slate-800 border-slate-700 text-slate-300 hover:border-rose-500/60'
                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-rose-300'
                        }`}
                      >
                        {tag.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
