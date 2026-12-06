import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type FocusThemeId =
  | 'amber'
  | 'sage'
  | 'indigo'
  | 'ocean'
  | 'plum'
  | 'rose';

export type FocusPhase = 'focus' | 'break' | 'longBreak';

export interface FocusThemePalette {
  id: FocusThemeId;
  label: string;
  swatch: string;
  accentHex: string;
  lightBg: string;
  lightHeaderBg: string;
  lightGlow: string;
  darkBg: string;
  darkHeaderBg: string;
  darkGlow: string;
  barGradient: string;
  pillLight: string;
  pillDark: string;
}

export const FOCUS_THEMES: Record<FocusThemeId, FocusThemePalette> = {
  amber: {
    id: 'amber',
    label: 'Cozy Café',
    swatch: '#D97706',
    accentHex: '#D97706',
    lightBg: '#FAF1E4',
    lightHeaderBg: 'rgba(250, 241, 228, 0.92)',
    lightGlow: 'radial-gradient(circle at 50% 0%, rgba(217, 119, 6, 0.10), transparent 65%)',
    darkBg: '#17120D',
    darkHeaderBg: 'rgba(23, 18, 13, 0.92)',
    darkGlow: 'radial-gradient(circle at 50% 0%, rgba(245, 158, 11, 0.11), transparent 65%)',
    barGradient: 'from-amber-500 via-orange-500 to-amber-400',
    pillLight: 'bg-amber-50 border-amber-300 text-amber-800',
    pillDark: 'dark:bg-amber-500/15 dark:border-amber-500/40 dark:text-amber-300',
  },
  sage: {
    id: 'sage',
    label: 'Forest Sage',
    swatch: '#059669',
    accentHex: '#059669',
    lightBg: '#ECF5F0',
    lightHeaderBg: 'rgba(236, 245, 240, 0.92)',
    lightGlow: 'radial-gradient(circle at 50% 0%, rgba(5, 150, 105, 0.09), transparent 65%)',
    darkBg: '#0D1714',
    darkHeaderBg: 'rgba(13, 23, 20, 0.92)',
    darkGlow: 'radial-gradient(circle at 50% 0%, rgba(16, 185, 129, 0.11), transparent 65%)',
    barGradient: 'from-emerald-500 via-teal-500 to-emerald-400',
    pillLight: 'bg-emerald-50 border-emerald-300 text-emerald-800',
    pillDark: 'dark:bg-emerald-500/15 dark:border-emerald-500/40 dark:text-emerald-300',
  },
  indigo: {
    id: 'indigo',
    label: 'Midnight Deep',
    swatch: '#4F46E5',
    accentHex: '#6366F1',
    lightBg: '#EEF0FA',
    lightHeaderBg: 'rgba(238, 240, 250, 0.92)',
    lightGlow: 'radial-gradient(circle at 50% 0%, rgba(99, 102, 241, 0.10), transparent 65%)',
    darkBg: '#0D1021',
    darkHeaderBg: 'rgba(13, 16, 33, 0.92)',
    darkGlow: 'radial-gradient(circle at 50% 0%, rgba(99, 102, 241, 0.14), transparent 65%)',
    barGradient: 'from-indigo-500 via-violet-500 to-indigo-400',
    pillLight: 'bg-indigo-50 border-indigo-300 text-indigo-800',
    pillDark: 'dark:bg-indigo-500/15 dark:border-indigo-500/40 dark:text-indigo-300',
  },
  ocean: {
    id: 'ocean',
    label: 'Ocean Mist',
    swatch: '#0284C7',
    accentHex: '#0284C7',
    lightBg: '#ECF5FC',
    lightHeaderBg: 'rgba(236, 245, 252, 0.92)',
    lightGlow: 'radial-gradient(circle at 50% 0%, rgba(2, 132, 199, 0.09), transparent 65%)',
    darkBg: '#0B1520',
    darkHeaderBg: 'rgba(11, 21, 32, 0.92)',
    darkGlow: 'radial-gradient(circle at 50% 0%, rgba(14, 165, 233, 0.12), transparent 65%)',
    barGradient: 'from-sky-500 via-cyan-500 to-blue-400',
    pillLight: 'bg-sky-50 border-sky-300 text-sky-800',
    pillDark: 'dark:bg-sky-500/15 dark:border-sky-500/40 dark:text-sky-300',
  },
  plum: {
    id: 'plum',
    label: 'Velvet Dusk',
    swatch: '#7C3AED',
    accentHex: '#8B5CF6',
    lightBg: '#F3EEFA',
    lightHeaderBg: 'rgba(243, 238, 250, 0.92)',
    lightGlow: 'radial-gradient(circle at 50% 0%, rgba(124, 58, 237, 0.09), transparent 65%)',
    darkBg: '#140F1E',
    darkHeaderBg: 'rgba(20, 15, 30, 0.92)',
    darkGlow: 'radial-gradient(circle at 50% 0%, rgba(139, 92, 246, 0.13), transparent 65%)',
    barGradient: 'from-violet-500 via-purple-500 to-fuchsia-400',
    pillLight: 'bg-violet-50 border-violet-300 text-violet-800',
    pillDark: 'dark:bg-violet-500/15 dark:border-violet-500/40 dark:text-violet-300',
  },
  rose: {
    id: 'rose',
    label: 'Warm Clay',
    swatch: '#E11D48',
    accentHex: '#E11D48',
    lightBg: '#FAF0F2',
    lightHeaderBg: 'rgba(250, 240, 242, 0.92)',
    lightGlow: 'radial-gradient(circle at 50% 0%, rgba(225, 29, 72, 0.08), transparent 65%)',
    darkBg: '#1A1014',
    darkHeaderBg: 'rgba(26, 16, 20, 0.92)',
    darkGlow: 'radial-gradient(circle at 50% 0%, rgba(244, 63, 94, 0.11), transparent 65%)',
    barGradient: 'from-rose-500 via-pink-500 to-amber-400',
    pillLight: 'bg-rose-50 border-rose-300 text-rose-800',
    pillDark: 'dark:bg-rose-500/15 dark:border-rose-500/40 dark:text-rose-300',
  },
};

export const BREAK_THEME: FocusThemePalette = {
  id: 'sage',
  label: 'Recharge Break',
  swatch: '#10B981',
  accentHex: '#10B981',
  lightBg: '#EAF7F1',
  lightHeaderBg: 'rgba(234, 247, 241, 0.92)',
  lightGlow: 'radial-gradient(circle at 50% 0%, rgba(16, 185, 129, 0.10), transparent 65%)',
  darkBg: '#0C1915',
  darkHeaderBg: 'rgba(12, 25, 21, 0.92)',
  darkGlow: 'radial-gradient(circle at 50% 0%, rgba(16, 185, 129, 0.12), transparent 65%)',
  barGradient: 'from-emerald-400 via-teal-400 to-cyan-400',
  pillLight: 'bg-emerald-50 border-emerald-300 text-emerald-800',
  pillDark: 'dark:bg-emerald-500/15 dark:border-emerald-500/40 dark:text-emerald-300',
};

export interface StudyTechnique {
  id: string;
  emoji: string;
  name: string;
  shortLabel: string;
  focusMin: number;
  breakMin: number;
  longBreakMin: number;
  roundsBeforeLongBreak: number;
  tagline: string;
  themeId: FocusThemeId;
  isCustom?: boolean;
}

export const BUILTIN_STUDY_TECHNIQUES: StudyTechnique[] = [
  {
    id: 'pomodoro',
    emoji: '🍅',
    name: 'Pomodoro',
    shortLabel: '25 / 5',
    focusMin: 25,
    breakMin: 5,
    longBreakMin: 15,
    roundsBeforeLongBreak: 4,
    tagline: 'Cozy café rhythm — 25m focus, 5m short break, 15m long break every 4 rounds',
    themeId: 'amber',
  },
  {
    id: '52-17',
    emoji: '⚡',
    name: '52 / 17 Rule',
    shortLabel: '52 / 17',
    focusMin: 52,
    breakMin: 17,
    longBreakMin: 30,
    roundsBeforeLongBreak: 3,
    tagline: 'Forest sage calm — sustained stamina with full mental recharge',
    themeId: 'sage',
  },
  {
    id: 'ultradian',
    emoji: '🧠',
    name: 'Deep Ultradian',
    shortLabel: '90 / 20',
    focusMin: 90,
    breakMin: 20,
    longBreakMin: 35,
    roundsBeforeLongBreak: 2,
    tagline: 'Midnight deep work — 90-minute cognitive cycle for heavy exams',
    themeId: 'indigo',
  },
  {
    id: 'sprint',
    emoji: '🚀',
    name: 'Quick Sprint',
    shortLabel: '15 / 3',
    focusMin: 15,
    breakMin: 3,
    longBreakMin: 10,
    roundsBeforeLongBreak: 4,
    tagline: 'Crisp ocean mist — short momentum burst to beat procrastination',
    themeId: 'ocean',
  },
  {
    id: 'feynman',
    emoji: '🎯',
    name: 'Feynman Recall',
    shortLabel: '20 / 5',
    focusMin: 20,
    breakMin: 5,
    longBreakMin: 15,
    roundsBeforeLongBreak: 4,
    tagline: 'Velvet dusk — 20m study, then 5m explaining concepts to Voxa',
    themeId: 'plum',
  },
];

const FOCUS_STORAGE_KEY = 'wissen_focus_timer_v2';

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

interface PersistedFocus {
  techniqueId: string;
  customHabits: StudyTechnique[];
  phase: FocusPhase;
  secondsLeft: number;
  completedCyclesToday: number;
  focusedSecondsToday: number;
  soundEnabled: boolean;
  ambientThemeEnabled: boolean;
  autoStartNext: boolean;
  sessionIntention: string;
  dateKey: string;
}

function playGentleChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.48);
    });
  } catch {
    // ignore autoplay restriction
  }
}

function loadInitialFocus(): PersistedFocus {
  const defaults: PersistedFocus = {
    techniqueId: 'pomodoro',
    customHabits: [],
    phase: 'focus',
    secondsLeft: 25 * 60,
    completedCyclesToday: 0,
    focusedSecondsToday: 0,
    soundEnabled: true,
    ambientThemeEnabled: true,
    autoStartNext: false,
    sessionIntention: '',
    dateKey: todayKey(),
  };

  try {
    const raw =
      localStorage.getItem(FOCUS_STORAGE_KEY) ||
      localStorage.getItem('wissen_focus_timer_v1');
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedFocus>;
    const isSameDay = parsed.dateKey === todayKey();
    const customHabits = Array.isArray(parsed.customHabits)
      ? parsed.customHabits.map((h) => ({
          ...h,
          longBreakMin: h.longBreakMin || Math.max(10, (h.breakMin || 5) * 2),
          roundsBeforeLongBreak: h.roundsBeforeLongBreak || 4,
        }))
      : [];
    return {
      ...defaults,
      ...parsed,
      customHabits,
      completedCyclesToday: isSameDay ? parsed.completedCyclesToday || 0 : 0,
      focusedSecondsToday: isSameDay ? parsed.focusedSecondsToday || 0 : 0,
      dateKey: todayKey(),
    };
  } catch {
    return defaults;
  }
}

export interface FocusTimerController {
  techniques: StudyTechnique[];
  technique: StudyTechnique;
  techniqueId: string;
  activeTheme: FocusThemePalette;
  isAmbientActive: boolean;
  ambientThemeEnabled: boolean;
  autoStartNext: boolean;
  sessionIntention: string;
  phase: FocusPhase;
  secondsLeft: number;
  totalPhaseSeconds: number;
  running: boolean;
  completedCyclesToday: number;
  focusedSecondsToday: number;
  soundEnabled: boolean;
  completionBanner: string | null;
  dismissBanner: () => void;
  toggleRunning: () => void;
  resetPhase: () => void;
  skipPhase: () => void;
  setPhase: (phase: FocusPhase) => void;
  adjustSeconds: (deltaSeconds: number) => void;
  selectTechnique: (id: string) => void;
  addCustomHabit: (habit: {
    name: string;
    emoji: string;
    focusMin: number;
    breakMin: number;
    longBreakMin: number;
    roundsBeforeLongBreak: number;
    themeId: FocusThemeId;
    tagline?: string;
  }) => void;
  deleteCustomHabit: (id: string) => void;
  toggleSound: () => void;
  toggleAmbientTheme: () => void;
  toggleAutoStartNext: () => void;
  setSessionIntention: (text: string) => void;
}

export function useFocusTimer(): FocusTimerController {
  const [data, setData] = useState<PersistedFocus>(loadInitialFocus);
  const [running, setRunning] = useState(false);
  const [completionBanner, setCompletionBanner] = useState<string | null>(null);
  const soundRef = useRef(data.soundEnabled);
  soundRef.current = data.soundEnabled;
  const autoStartRef = useRef(data.autoStartNext);
  autoStartRef.current = data.autoStartNext;

  useEffect(() => {
    try {
      localStorage.setItem(FOCUS_STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore quota errors
    }
  }, [data]);

  const techniques = useMemo(
    () => [...BUILTIN_STUDY_TECHNIQUES, ...data.customHabits],
    [data.customHabits]
  );

  const findTechnique = useCallback(
    (id: string, customList: StudyTechnique[]) =>
      [...BUILTIN_STUDY_TECHNIQUES, ...customList].find((t) => t.id === id) ||
      BUILTIN_STUDY_TECHNIQUES[0],
    []
  );

  const technique = useMemo(
    () => findTechnique(data.techniqueId, data.customHabits),
    [data.techniqueId, data.customHabits, findTechnique]
  );

  const getPhaseMinutes = useCallback(
    (tech: StudyTechnique, phase: FocusPhase) => {
      if (phase === 'focus') return Math.max(1, tech.focusMin);
      if (phase === 'longBreak') return Math.max(1, tech.longBreakMin || 15);
      return Math.max(1, tech.breakMin);
    },
    []
  );

  const totalPhaseSeconds = getPhaseMinutes(technique, data.phase) * 60;

  const isAmbientActive =
    data.ambientThemeEnabled &&
    (running || data.secondsLeft !== totalPhaseSeconds);

  const activeTheme =
    data.phase === 'break' || data.phase === 'longBreak'
      ? BREAK_THEME
      : FOCUS_THEMES[technique.themeId] || FOCUS_THEMES.amber;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setData((prev) => {
        const isToday = prev.dateKey === todayKey();
        const focusedSoFar = isToday ? prev.focusedSecondsToday : 0;
        const cyclesSoFar = isToday ? prev.completedCyclesToday : 0;

        if (prev.secondsLeft > 1) {
          return {
            ...prev,
            dateKey: todayKey(),
            secondsLeft: prev.secondsLeft - 1,
            focusedSecondsToday:
              prev.phase === 'focus' ? focusedSoFar + 1 : focusedSoFar,
          };
        }

        if (soundRef.current) playGentleChime();
        if (!autoStartRef.current) setRunning(false);

        const tech = findTechnique(prev.techniqueId, prev.customHabits);

        if (prev.phase === 'focus') {
          const nextCycles = cyclesSoFar + 1;
          const interval = Math.max(2, tech.roundsBeforeLongBreak || 4);
          const isLong = nextCycles % interval === 0;
          const nextPhase: FocusPhase = isLong ? 'longBreak' : 'break';
          const nextBreakMin = getPhaseMinutes(tech, nextPhase);

          setCompletionBanner(
            tech.id === 'feynman'
              ? `🎯 Feynman study block done! Take ${nextBreakMin} min to explain what you learned to Voxa.`
              : isLong
              ? `${tech.emoji} Round ${nextCycles} complete! Enjoy a ${nextBreakMin}-min Long Break.`
              : `${tech.emoji} ${tech.name} focus complete! Time for a ${nextBreakMin}-min short break.`
          );

          return {
            ...prev,
            dateKey: todayKey(),
            phase: nextPhase,
            secondsLeft: nextBreakMin * 60,
            completedCyclesToday: nextCycles,
            focusedSecondsToday: focusedSoFar + 1,
          };
        } else {
          const nextFocusMin = getPhaseMinutes(tech, 'focus');
          setCompletionBanner(
            `${tech.emoji} Break over! Ready for your next ${nextFocusMin}-min lock-in?`
          );
          return {
            ...prev,
            dateKey: todayKey(),
            phase: 'focus',
            secondsLeft: nextFocusMin * 60,
          };
        }
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, findTechnique, getPhaseMinutes]);

  const toggleRunning = useCallback(() => {
    setCompletionBanner(null);
    setRunning((r) => !r);
  }, []);

  const resetPhase = useCallback(() => {
    setRunning(false);
    setCompletionBanner(null);
    setData((prev) => {
      const tech = findTechnique(prev.techniqueId, prev.customHabits);
      return {
        ...prev,
        secondsLeft: getPhaseMinutes(tech, prev.phase) * 60,
      };
    });
  }, [findTechnique, getPhaseMinutes]);

  const setPhase = useCallback(
    (phase: FocusPhase) => {
      setRunning(false);
      setCompletionBanner(null);
      setData((prev) => {
        const tech = findTechnique(prev.techniqueId, prev.customHabits);
        return {
          ...prev,
          phase,
          secondsLeft: getPhaseMinutes(tech, phase) * 60,
        };
      });
    },
    [findTechnique, getPhaseMinutes]
  );

  const skipPhase = useCallback(() => {
    setRunning(false);
    setCompletionBanner(null);
    setData((prev) => {
      const tech = findTechnique(prev.techniqueId, prev.customHabits);
      const nextPhase: FocusPhase = prev.phase === 'focus' ? 'break' : 'focus';
      return {
        ...prev,
        phase: nextPhase,
        secondsLeft: getPhaseMinutes(tech, nextPhase) * 60,
      };
    });
  }, [findTechnique, getPhaseMinutes]);

  const adjustSeconds = useCallback((deltaSeconds: number) => {
    setData((prev) => ({
      ...prev,
      secondsLeft: Math.max(60, Math.min(180 * 60, prev.secondsLeft + deltaSeconds)),
    }));
  }, []);

  const selectTechnique = useCallback(
    (id: string) => {
      setRunning(false);
      setCompletionBanner(null);
      setData((prev) => {
        const tech = findTechnique(id, prev.customHabits);
        return {
          ...prev,
          techniqueId: tech.id,
          phase: 'focus',
          secondsLeft: getPhaseMinutes(tech, 'focus') * 60,
        };
      });
    },
    [findTechnique, getPhaseMinutes]
  );

  const addCustomHabit = useCallback(
    (habit: {
      name: string;
      emoji: string;
      focusMin: number;
      breakMin: number;
      longBreakMin: number;
      roundsBeforeLongBreak: number;
      themeId: FocusThemeId;
      tagline?: string;
    }) => {
      const safeF = Math.max(1, Math.min(180, Math.round(habit.focusMin || 25)));
      const safeB = Math.max(1, Math.min(60, Math.round(habit.breakMin || 5)));
      const safeL = Math.max(1, Math.min(90, Math.round(habit.longBreakMin || 15)));
      const safeR = Math.max(
        2,
        Math.min(8, Math.round(habit.roundsBeforeLongBreak || 4))
      );
      const newHabit: StudyTechnique = {
        id: `habit-${Date.now()}`,
        name: habit.name.trim() || 'My Study Habit',
        emoji: habit.emoji || '📚',
        shortLabel: `${safeF}/${safeB}/${safeL}`,
        focusMin: safeF,
        breakMin: safeB,
        longBreakMin: safeL,
        roundsBeforeLongBreak: safeR,
        themeId: habit.themeId,
        tagline:
          habit.tagline?.trim() ||
          `${safeF}m lock-in • ${safeB}m break • ${safeL}m long break every ${safeR} rounds`,
        isCustom: true,
      };
      setRunning(false);
      setCompletionBanner(null);
      setData((prev) => ({
        ...prev,
        customHabits: [...prev.customHabits, newHabit],
        techniqueId: newHabit.id,
        phase: 'focus',
        secondsLeft: safeF * 60,
      }));
    },
    []
  );

  const deleteCustomHabit = useCallback(
    (id: string) => {
      setData((prev) => {
        const remaining = prev.customHabits.filter((h) => h.id !== id);
        const wasSelected = prev.techniqueId === id;
        const nextTech = wasSelected
          ? BUILTIN_STUDY_TECHNIQUES[0]
          : findTechnique(prev.techniqueId, remaining);
        if (wasSelected) setRunning(false);
        return {
          ...prev,
          customHabits: remaining,
          techniqueId: nextTech.id,
          ...(wasSelected
            ? {
                phase: 'focus' as const,
                secondsLeft: nextTech.focusMin * 60,
              }
            : {}),
        };
      });
    },
    [findTechnique]
  );

  const toggleSound = useCallback(() => {
    setData((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  }, []);

  const toggleAmbientTheme = useCallback(() => {
    setData((prev) => ({
      ...prev,
      ambientThemeEnabled: !prev.ambientThemeEnabled,
    }));
  }, []);

  const toggleAutoStartNext = useCallback(() => {
    setData((prev) => ({
      ...prev,
      autoStartNext: !prev.autoStartNext,
    }));
  }, []);

  const setSessionIntention = useCallback((text: string) => {
    setData((prev) => ({ ...prev, sessionIntention: text }));
  }, []);

  const dismissBanner = useCallback(() => setCompletionBanner(null), []);

  return {
    techniques,
    technique,
    techniqueId: data.techniqueId,
    activeTheme,
    isAmbientActive,
    ambientThemeEnabled: data.ambientThemeEnabled,
    autoStartNext: data.autoStartNext,
    sessionIntention: data.sessionIntention,
    phase: data.phase,
    secondsLeft: data.secondsLeft,
    totalPhaseSeconds,
    running,
    completedCyclesToday: data.completedCyclesToday,
    focusedSecondsToday: data.focusedSecondsToday,
    soundEnabled: data.soundEnabled,
    completionBanner,
    dismissBanner,
    toggleRunning,
    resetPhase,
    skipPhase,
    setPhase,
    adjustSeconds,
    selectTechnique,
    addCustomHabit,
    deleteCustomHabit,
    toggleSound,
    toggleAmbientTheme,
    toggleAutoStartNext,
    setSessionIntention,
  };
}
