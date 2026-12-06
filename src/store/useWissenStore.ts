import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  STARTER_ATTEMPTS,
  STARTER_CHAT,
  STARTER_FLASHCARDS,
  STARTER_MATERIALS,
  STARTER_QUESTIONS,
  STARTER_STUDY_PLAN,
} from '../data/starterData';
import {
  clearMaterialsFromIdb,
  loadMaterialsFromIdb,
  saveMaterialsToIdb,
} from '../services/idbStorage';
import type {
  AppSettings,
  ChatMessage,
  FeynmanAttempt,
  Flashcard,
  QuizAttempt,
  QuizQuestion,
  StudyMaterial,
  StudyPlan,
  WeakArea,
} from '../types';

const STORAGE_KEY = 'wissen_state_v1';
const SESSION_KEYS_STORAGE = 'wissen_session_keys_v1';

function loadSessionApiKeys(): Record<string, string> {
  try {
    const raw = sessionStorage.getItem(SESSION_KEYS_STORAGE);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, string>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveSessionApiKeys(keys: Record<string, string>): void {
  try {
    const cleaned: Record<string, string> = {};
    for (const [k, v] of Object.entries(keys || {})) {
      if (typeof v === 'string' && v.trim()) cleaned[k] = v.trim();
    }
    if (Object.keys(cleaned).length > 0) {
      sessionStorage.setItem(SESSION_KEYS_STORAGE, JSON.stringify(cleaned));
    } else {
      sessionStorage.removeItem(SESSION_KEYS_STORAGE);
    }
  } catch {
    // ignore storage issues
  }
}

export interface PersistedState {
  settings: AppSettings;
  studyPlan: StudyPlan;
  savedCourses: StudyPlan[];
  questions: QuizQuestion[];
  attempts: QuizAttempt[];
  feynmanAttempts: FeynmanAttempt[];
  flashcards: Flashcard[];
  materials: StudyMaterial[];
  chat: ChatMessage[];
  weakAreas: Record<string, WeakArea>;
  streakDays: number;
  xp: number;
  lastActiveDate: string;
}

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function loadInitialState(): PersistedState {
  const fallback: PersistedState = {
    settings: DEFAULT_SETTINGS,
    studyPlan: STARTER_STUDY_PLAN,
    savedCourses: [STARTER_STUDY_PLAN],
    questions: STARTER_QUESTIONS.map((q) => ({
      ...q,
      courseId: STARTER_STUDY_PLAN.id,
    })),
    attempts: STARTER_ATTEMPTS,
    feynmanAttempts: [],
    flashcards: STARTER_FLASHCARDS.map((c) => ({
      ...c,
      courseId: STARTER_STUDY_PLAN.id,
    })),
    materials: STARTER_MATERIALS,
    chat: STARTER_CHAT,
    weakAreas: {
      Neurobiology: {
        topic: 'Neurobiology',
        misses: 2,
        attempts: 4,
        accuracy: 50,
        lastPracticed: new Date(Date.now() - 86400000).toISOString(),
      },
      'Cellular Respiration': {
        topic: 'Cellular Respiration',
        misses: 1,
        attempts: 5,
        accuracy: 80,
        lastPracticed: new Date().toISOString(),
      },
    },
    streakDays: 3,
    xp: 340,
    lastActiveDate: getTodayKey(),
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const mergedPlan = parsed.studyPlan || fallback.studyPlan;
    const mergedCourses =
      Array.isArray(parsed.savedCourses) && parsed.savedCourses.length > 0
        ? parsed.savedCourses
        : [mergedPlan];
    const sessionKeys = loadSessionApiKeys();
    const mergedSettings: AppSettings = {
      ...DEFAULT_SETTINGS,
      ...(parsed.settings || {}),
      // Never hydrate API keys from localStorage; keep BYOK keys in sessionStorage only
      adminKeys: sessionKeys,
      geminiApiKey: sessionKeys.gemini || '',
    };
    return {
      ...fallback,
      ...parsed,
      studyPlan: mergedPlan,
      savedCourses: mergedCourses,
      settings: mergedSettings,
    };
  } catch {
    return fallback;
  }
}

/** SM-2 Spaced Repetition Update */
export function applySm2Rating(
  card: Flashcard,
  rating: 'again' | 'hard' | 'good' | 'easy'
): Flashcard {
  const qualityMap = { again: 1, hard: 3, good: 4, easy: 5 };
  const q = qualityMap[rating];

  let { easeFactor, intervalDays, repetitions } = card;

  if (q < 3) {
    repetitions = 0;
    intervalDays = 0; // review again right away / today
  } else {
    if (repetitions === 0) {
      intervalDays = rating === 'hard' ? 1 : rating === 'good' ? 1 : 3;
    } else if (repetitions === 1) {
      intervalDays = rating === 'hard' ? 3 : rating === 'good' ? 6 : 9;
    } else {
      const mult = rating === 'hard' ? 1.2 : rating === 'easy' ? 1.3 : 1;
      intervalDays = Math.max(1, Math.round(intervalDays * easeFactor * mult));
    }
    repetitions += 1;
  }

  easeFactor = Math.max(
    1.3,
    Number((easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(2))
  );

  const next = new Date();
  if (intervalDays === 0) {
    next.setMinutes(next.getMinutes() + 10);
  } else {
    next.setDate(next.getDate() + intervalDays);
  }

  return {
    ...card,
    easeFactor,
    intervalDays,
    repetitions,
    lastRating: rating,
    nextReviewAt: next.toISOString(),
  };
}

export function useWissenStore() {
  const [state, setState] = useState<PersistedState>(loadInitialState);

  // Hydrate full PDF/study materials from IndexedDB on mount (avoids 5MB localStorage cap)
  useEffect(() => {
    let active = true;
    void loadMaterialsFromIdb().then((idbMaterials) => {
      if (!active || !idbMaterials || idbMaterials.length === 0) return;
      setState((prev) => {
        const mergedById = new Map<string, StudyMaterial>();
        for (const m of prev.materials) mergedById.set(m.id, m);
        for (const m of idbMaterials) {
          const existing = mergedById.get(m.id);
          if (!existing || m.content.length >= existing.content.length) {
            mergedById.set(m.id, m);
          }
        }
        return { ...prev, materials: Array.from(mergedById.values()) };
      });
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    // Persist full material bodies into IndexedDB
    void saveMaterialsToIdb(state.materials);

    try {
      // Strip secret API keys before writing to localStorage; store BYOK keys in sessionStorage only
      saveSessionApiKeys(state.settings.adminKeys || {});
      // Keep localStorage lean by capping raw material content preview to 4k chars (full text lives in IndexedDB)
      const leanMaterials = state.materials.map((m) =>
        m.content.length > 4000
          ? { ...m, content: m.content.slice(0, 4000) }
          : m
      );
      const sanitizedState: PersistedState = {
        ...state,
        materials: leanMaterials,
        settings: {
          ...state.settings,
          adminKeys: {},
          geminiApiKey: '',
        },
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitizedState));
    } catch {
      // ignore storage quota issues
    }
  }, [state]);

  // Apply dark mode class to html root
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.settings.darkMode]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const setStudyPlan = useCallback((plan: StudyPlan) => {
    setState((prev) => {
      const others = prev.savedCourses.filter(
        (c) =>
          c.id !== plan.id &&
          c.examName.toLowerCase() !== plan.examName.toLowerCase()
      );
      return {
        ...prev,
        studyPlan: plan,
        savedCourses: [plan, ...others].slice(0, 15),
        settings: { ...prev.settings, activeExam: plan.examName },
        xp: prev.xp + 25,
      };
    });
  }, []);

  const switchCourse = useCallback((courseId: string) => {
    setState((prev) => {
      const target = prev.savedCourses.find((c) => c.id === courseId);
      if (!target) return prev;
      return {
        ...prev,
        studyPlan: target,
        settings: { ...prev.settings, activeExam: target.examName },
      };
    });
  }, []);

  const deleteCourse = useCallback((courseId: string) => {
    setState((prev) => {
      const remaining = prev.savedCourses.filter((c) => c.id !== courseId);
      if (remaining.length === 0) return prev;
      const nextActive =
        prev.studyPlan.id === courseId ? remaining[0] : prev.studyPlan;
      return {
        ...prev,
        savedCourses: remaining,
        studyPlan: nextActive,
        settings: { ...prev.settings, activeExam: nextActive.examName },
      };
    });
  }, []);

  const updateCourseDetails = useCallback(
    (
      courseId: string,
      patch: Partial<
        Pick<
          StudyPlan,
          | 'examName'
          | 'iconId'
          | 'targetScore'
          | 'examDate'
          | 'dailyMinutes'
          | 'questionsPerQuiz'
          | 'summary'
        >
      >
    ) => {
      setState((prev) => {
        const updatedCourses = prev.savedCourses.map((c) =>
          c.id === courseId ? { ...c, ...patch } : c
        );
        const isCurrent = prev.studyPlan.id === courseId;
        const nextPlan = isCurrent ? { ...prev.studyPlan, ...patch } : prev.studyPlan;
        return {
          ...prev,
          savedCourses: updatedCourses,
          studyPlan: nextPlan,
          settings: isCurrent && patch.examName
            ? { ...prev.settings, activeExam: patch.examName }
            : prev.settings,
        };
      });
    },
    []
  );

  const toggleStudyTask = useCallback((dayId: string, taskId: string) => {
    setState((prev) => {
      let gained = 0;
      const days = prev.studyPlan.days.map((day) => {
        if (day.id !== dayId) return day;
        return {
          ...day,
          tasks: day.tasks.map((task) => {
            if (task.id !== taskId) return task;
            const nextCompleted = !task.completed;
            gained = nextCompleted ? 15 : 0;
            return { ...task, completed: nextCompleted };
          }),
        };
      });
      const updatedPlan = { ...prev.studyPlan, days };
      return {
        ...prev,
        studyPlan: updatedPlan,
        savedCourses: prev.savedCourses.map((c) =>
          c.id === updatedPlan.id ? updatedPlan : c
        ),
        xp: prev.xp + gained,
      };
    });
  }, []);

  const addQuestions = useCallback((newQuestions: QuizQuestion[]) => {
    setState((prev) => ({
      ...prev,
      questions: [...newQuestions, ...prev.questions].slice(0, 120),
    }));
  }, []);

  const recordQuizAttempt = useCallback(
    (
      attempt: QuizAttempt,
      questionResults: Array<{ topic: string; correct: boolean }>
    ) => {
      setState((prev) => {
        const nextWeak = { ...prev.weakAreas };
        const now = new Date().toISOString();

        for (const res of questionResults) {
          const existing = nextWeak[res.topic] || {
            topic: res.topic,
            misses: 0,
            attempts: 0,
            accuracy: 100,
            lastPracticed: now,
          };
          const attempts = existing.attempts + 1;
          const misses = existing.misses + (res.correct ? 0 : 1);
          nextWeak[res.topic] = {
            topic: res.topic,
            attempts,
            misses,
            accuracy: Math.round(((attempts - misses) / attempts) * 100),
            lastPracticed: now,
          };
        }

        return {
          ...prev,
          attempts: [attempt, ...prev.attempts].slice(0, 50),
          weakAreas: nextWeak,
          xp: prev.xp + attempt.correctCount * 10 + 20,
        };
      });
    },
    []
  );

  const recordFeynmanAttempt = useCallback((attempt: FeynmanAttempt) => {
    setState((prev) => {
      const nextWeak = { ...prev.weakAreas };
      const existing = nextWeak[attempt.topic] || {
        topic: attempt.topic,
        misses: 0,
        attempts: 0,
        accuracy: 100,
        lastPracticed: attempt.createdAt,
      };
      const attemptsCount = existing.attempts + 1;
      const missesCount = existing.misses + (attempt.score < 75 ? 1 : 0);
      const blendedAccuracy = Math.round(
        existing.attempts > 0
          ? existing.accuracy * 0.6 + attempt.score * 0.4
          : attempt.score
      );
      nextWeak[attempt.topic] = {
        topic: attempt.topic,
        attempts: attemptsCount,
        misses: missesCount,
        accuracy: Math.max(0, Math.min(100, blendedAccuracy)),
        lastPracticed: attempt.createdAt,
      };
      return {
        ...prev,
        feynmanAttempts: [attempt, ...(prev.feynmanAttempts || [])].slice(0, 40),
        weakAreas: nextWeak,
        xp: prev.xp + Math.max(15, Math.round(attempt.score / 3)),
      };
    });
  }, []);

  const addFlashcards = useCallback((cards: Flashcard[]) => {
    setState((prev) => ({
      ...prev,
      flashcards: [...cards, ...prev.flashcards],
      xp: prev.xp + 10,
    }));
  }, []);

  const rateFlashcard = useCallback(
    (cardId: string, rating: 'again' | 'hard' | 'good' | 'easy') => {
      setState((prev) => ({
        ...prev,
        flashcards: prev.flashcards.map((c) =>
          c.id === cardId ? applySm2Rating(c, rating) : c
        ),
        xp: prev.xp + (rating === 'again' ? 2 : 8),
      }));
    },
    []
  );

  const deleteFlashcard = useCallback((cardId: string) => {
    setState((prev) => ({
      ...prev,
      flashcards: prev.flashcards.filter((c) => c.id !== cardId),
    }));
  }, []);

  const updateFlashcard = useCallback(
    (
      cardId: string,
      patch: Partial<Pick<Flashcard, 'topic' | 'front' | 'back' | 'mnemonic'>>
    ) => {
      setState((prev) => ({
        ...prev,
        flashcards: prev.flashcards.map((c) =>
          c.id === cardId ? { ...c, ...patch } : c
        ),
      }));
    },
    []
  );

  const addMaterial = useCallback((material: StudyMaterial) => {
    setState((prev) => ({
      ...prev,
      materials: [material, ...prev.materials],
      xp: prev.xp + 20,
    }));
  }, []);

  const deleteMaterial = useCallback((materialId: string) => {
    setState((prev) => ({
      ...prev,
      materials: prev.materials.filter((m) => m.id !== materialId),
    }));
  }, []);

  const appendChatMessages = useCallback((messages: ChatMessage[]) => {
    setState((prev) => ({
      ...prev,
      chat: [...prev.chat, ...messages],
    }));
  }, []);

  const clearChat = useCallback(() => {
    setState((prev) => ({
      ...prev,
      chat: STARTER_CHAT,
    }));
  }, []);

  const resetAllData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    void clearMaterialsFromIdb();
    try {
      sessionStorage.removeItem(SESSION_KEYS_STORAGE);
    } catch {
      // ignore
    }
    setState(loadInitialState());
  }, []);

  const getSanitizedSnapshot = useCallback((): PersistedState => {
    return {
      ...state,
      settings: {
        ...state.settings,
        adminKeys: {},
        geminiApiKey: '',
      },
    };
  }, [state]);

  const hydrateFromSnapshot = useCallback((snapshot: Partial<PersistedState>) => {
    setState((prev) => {
      const mergedPlan = snapshot.studyPlan || prev.studyPlan;
      const mergedCourses =
        Array.isArray(snapshot.savedCourses) && snapshot.savedCourses.length > 0
          ? snapshot.savedCourses
          : [mergedPlan];
      return {
        ...prev,
        ...snapshot,
        studyPlan: mergedPlan,
        savedCourses: mergedCourses,
        feynmanAttempts: Array.isArray(snapshot.feynmanAttempts)
          ? snapshot.feynmanAttempts
          : prev.feynmanAttempts || [],
        settings: {
          ...prev.settings,
          ...(snapshot.settings || {}),
          adminKeys: prev.settings.adminKeys,
          geminiApiKey: prev.settings.geminiApiKey,
        },
      };
    });
  }, []);

  // Computed metrics
  const derived = useMemo(() => {
    const allTasks = state.studyPlan.days.flatMap((d) => d.tasks);
    const completedTasks = allTasks.filter((t) => t.completed).length;
    const planProgress = allTasks.length
      ? Math.round((completedTasks / allTasks.length) * 100)
      : 0;

    const nowMs = Date.now();
    const dueFlashcards = state.flashcards.filter(
      (c) => new Date(c.nextReviewAt).getTime() <= nowMs
    );

    const sortedWeakAreas = Object.values(state.weakAreas)
      .filter((w) => w.attempts > 0)
      .sort((a, b) => a.accuracy - b.accuracy);

    const avgScore = state.attempts.length
      ? Math.round(
          state.attempts.reduce((sum, a) => sum + a.scorePercent, 0) /
            state.attempts.length
        )
      : 72;

    const readinessScore = Math.min(
      99,
      Math.round(avgScore * 0.6 + planProgress * 0.25 + Math.min(100, state.xp / 5) * 0.15)
    );

    // Wissen always has live AI ready out of the box (Built-in Instant Cloud AI + server-configured providers)
    const hasLiveAi = true;

    return {
      totalTasks: allTasks.length,
      completedTasks,
      planProgress,
      dueFlashcards,
      sortedWeakAreas,
      avgScore,
      readinessScore,
      hasLiveAi,
    };
  }, [state]);

  return {
    state,
    derived,
    updateSettings,
    setStudyPlan,
    switchCourse,
    deleteCourse,
    updateCourseDetails,
    toggleStudyTask,
    addQuestions,
    recordQuizAttempt,
    recordFeynmanAttempt,
    addFlashcards,
    rateFlashcard,
    deleteFlashcard,
    updateFlashcard,
    addMaterial,
    deleteMaterial,
    appendChatMessages,
    clearChat,
    resetAllData,
    getSanitizedSnapshot,
    hydrateFromSnapshot,
  };
}
