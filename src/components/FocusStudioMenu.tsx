import React, { useEffect, useRef, useState } from 'react';
import {
  BrainCircuit,
  Coffee,
  Palette,
  Pause,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  SkipForward,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  FOCUS_THEMES,
  type FocusPhase,
  type FocusThemeId,
  type FocusTimerController,
} from '../hooks/useFocusTimer';
import {
  getAmbientState,
  setAmbientSound,
  setAmbientVolume,
  type AmbientSoundId,
} from '../services/ambientAudio';

const HABIT_EMOJIS = ['📚', '☕', '🔥', '🌙', '🎧', '🌿', '💎', '✨'];
const THEME_LIST = Object.values(FOCUS_THEMES);

interface FocusStudioMenuProps {
  timer: FocusTimerController;
  open: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  dailyGoalMinutes: number;
  activeExamName: string;
  darkMode: boolean;
  onTeachVoxa?: (prompt: string) => void;
}

function formatClock(secs: number): string {
  const safe = Math.max(0, secs);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export const FocusStudioMenu: React.FC<FocusStudioMenuProps> = ({
  timer,
  open,
  onToggleOpen,
  onClose,
  dailyGoalMinutes,
  activeExamName,
  darkMode,
  onTeachVoxa,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [ambientSound, setAmbientSoundState] = useState<AmbientSoundId>(
    () => getAmbientState().sound
  );
  const [ambientVol, setAmbientVolState] = useState<number>(
    () => getAmbientState().volume
  );

  const handleSelectAmbient = (id: AmbientSoundId) => {
    setAmbientSoundState(id);
    setAmbientSound(id, ambientVol);
  };

  const handleVolumeChange = (v: number) => {
    setAmbientVolState(v);
    setAmbientVolume(v);
  };

  const [showCreator, setShowCreator] = useState(false);
  const [habitName, setHabitName] = useState('');
  const [habitEmoji, setHabitEmoji] = useState('☕');
  const [habitFocusMin, setHabitFocusMin] = useState(40);
  const [habitBreakMin, setHabitBreakMin] = useState(10);
  const [habitLongBreakMin, setHabitLongBreakMin] = useState(20);
  const [habitRounds, setHabitRounds] = useState(4);
  const [habitThemeId, setHabitThemeId] = useState<FocusThemeId>('amber');

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        onClose();
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open, onClose]);

  const isBreak = timer.phase === 'break' || timer.phase === 'longBreak';
  const theme = timer.activeTheme;
  const progressRatio =
    timer.totalPhaseSeconds > 0
      ? Math.max(
          0,
          Math.min(1, 1 - timer.secondsLeft / timer.totalPhaseSeconds)
        )
      : 0;
  const ringCircumference = 2 * Math.PI * 44;
  const ringDash = Math.round(progressRatio * ringCircumference);

  const focusedMinToday = Math.floor(timer.focusedSecondsToday / 60);
  const goalPct = Math.min(
    100,
    Math.round((focusedMinToday / Math.max(1, dailyGoalMinutes)) * 100)
  );

  const roundsTarget = Math.max(2, timer.technique.roundsBeforeLongBreak || 4);
  const currentRoundProgress = timer.completedCyclesToday % roundsTarget;

  const handleCreateHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitName.trim()) return;
    timer.addCustomHabit({
      name: habitName.trim(),
      emoji: habitEmoji,
      focusMin: habitFocusMin,
      breakMin: habitBreakMin,
      longBreakMin: habitLongBreakMin,
      roundsBeforeLongBreak: habitRounds,
      themeId: habitThemeId,
    });
    setHabitName('');
    setShowCreator(false);
  };

  return (
    <>
      <div ref={containerRef} className="relative">
        {/* Seamless Global Top-Bar Focus Pill */}
        <div
          className={`flex items-center rounded-xl border transition-all ${
            timer.running
              ? `${theme.pillLight} ${theme.pillDark}`
              : darkMode
              ? 'bg-[#131826] border-slate-800 text-slate-300 hover:border-indigo-500'
              : 'bg-white border-stone-200 text-slate-700 hover:border-indigo-300'
          }`}
        >
          <button
            type="button"
            onClick={onToggleOpen}
            title={`Focus Studio • ${timer.technique.name} (${theme.label})`}
            className="px-2.5 py-1.5 flex items-center gap-1.5 text-xs font-extrabold"
          >
            {timer.running ? (
              <span
                className="w-2 h-2 rounded-full animate-pulse"
                style={{ backgroundColor: theme.accentHex }}
              />
            ) : (
              <Timer
                className="w-3.5 h-3.5"
                style={{ color: theme.accentHex }}
              />
            )}
            <span className="tabular-nums">
              {timer.running || timer.secondsLeft !== timer.totalPhaseSeconds
                ? formatClock(timer.secondsLeft)
                : 'Focus'}
            </span>
          </button>

          {(timer.running || timer.secondsLeft !== timer.totalPhaseSeconds) && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                timer.toggleRunning();
              }}
              title={timer.running ? 'Pause focus timer' : 'Resume focus timer'}
              className={`pr-2 pl-1 py-1.5 border-l ${
                darkMode ? 'border-slate-700/70' : 'border-stone-200/80'
              }`}
            >
              {timer.running ? (
                <Pause className="w-3 h-3" />
              ) : (
                <Play className="w-3 h-3 fill-current" />
              )}
            </button>
          )}
        </div>

        {/* Seamless Focus Studio Popover */}
        {open && (
          <div
            className={`animate-modal-pop fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto top-18 sm:top-12 sm:w-[390px] max-h-[84vh] overflow-y-auto z-50 rounded-3xl border-2 shadow-2xl ${
              darkMode
                ? 'bg-[#131826] border-slate-700/90 text-slate-100 shadow-black/50'
                : 'bg-white border-stone-200 text-slate-900'
            }`}
          >
            {/* Dynamic Study Habit Top Accent Strip */}
            <div className={`h-2 w-full bg-gradient-to-r ${theme.barGradient}`} />

            <div className="p-4 sm:p-5 space-y-4">
              {/* Header */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-base">{timer.technique.emoji}</span>
                  <div className="min-w-0">
                    <div className="font-display font-extrabold text-sm leading-none flex items-center gap-1.5">
                      <span>Focus Studio</span>
                      <span
                        className="text-[10px] font-extrabold px-2 py-0.5 rounded-full text-white"
                        style={{ backgroundColor: theme.accentHex }}
                      >
                        {theme.label}
                      </span>
                    </div>
                    <div className="text-[11px] font-semibold text-slate-400 mt-1 flex items-center gap-1.5">
                      <span className="truncate">{timer.technique.name}</span>
                      <span>•</span>
                      <span className="flex items-center gap-0.5" title="Rounds until Long Break">
                        {Array.from({ length: roundsTarget }, (_, i) => (
                          <span
                            key={i}
                            className="w-1.5 h-1.5 rounded-full"
                            style={{
                              backgroundColor:
                                i < currentRoundProgress
                                  ? theme.accentHex
                                  : darkMode
                                  ? '#334155'
                                  : '#D6D3D1',
                            }}
                          />
                        ))}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={timer.toggleAutoStartNext}
                    title={
                      timer.autoStartNext
                        ? 'Auto-start next Focus/Break: ON'
                        : 'Auto-start next Focus/Break: OFF'
                    }
                    className={`p-1.5 rounded-xl border text-xs transition-colors ${
                      timer.autoStartNext
                        ? 'border-indigo-300 bg-indigo-50 text-indigo-600 dark:border-indigo-500/40 dark:bg-indigo-500/20 dark:text-indigo-300'
                        : 'border-transparent text-slate-400 hover:bg-stone-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Repeat className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={timer.toggleAmbientTheme}
                    title={
                      timer.ambientThemeEnabled
                        ? 'Ambient Lock-In Color: ON'
                        : 'Ambient Lock-In Color: OFF'
                    }
                    className={`p-1.5 rounded-xl border text-xs transition-colors ${
                      timer.ambientThemeEnabled
                        ? 'border-indigo-300 bg-indigo-50 text-indigo-600 dark:border-indigo-500/40 dark:bg-indigo-500/20 dark:text-indigo-300'
                        : 'border-transparent text-slate-400 hover:bg-stone-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Palette className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={timer.toggleSound}
                    title={
                      timer.soundEnabled
                        ? 'Completion chime: ON'
                        : 'Completion chime: OFF'
                    }
                    className={`p-1.5 rounded-xl border text-xs transition-colors ${
                      timer.soundEnabled
                        ? 'border-indigo-300 bg-indigo-50 text-indigo-600 dark:border-indigo-500/40 dark:bg-indigo-500/20 dark:text-indigo-300'
                        : 'border-transparent text-slate-400 hover:bg-stone-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {timer.soundEnabled ? (
                      <Volume2 className="w-3.5 h-3.5" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close Focus Studio"
                    className="p-1.5 rounded-xl text-slate-400 hover:bg-stone-100 dark:hover:bg-slate-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 1-Tap Phase Switcher: Focus | Short Break | Long Break */}
              <div
                className={`grid grid-cols-3 gap-1 p-1 rounded-2xl ${
                  darkMode ? 'bg-slate-800/80' : 'bg-stone-100'
                }`}
              >
                {(
                  [
                    { id: 'focus', label: `Focus (${timer.technique.focusMin}m)` },
                    { id: 'break', label: `Break (${timer.technique.breakMin}m)` },
                    {
                      id: 'longBreak',
                      label: `Long (${timer.technique.longBreakMin}m)`,
                    },
                  ] as Array<{ id: FocusPhase; label: string }>
                ).map((p) => {
                  const active = timer.phase === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => timer.setPhase(p.id)}
                      style={active ? { backgroundColor: theme.accentHex } : undefined}
                      className={`py-1.5 rounded-xl text-[11px] font-extrabold transition-all ${
                        active
                          ? 'text-white shadow-xs'
                          : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>

              {/* Circular Countdown Ring + Quick +/-5m & Controls */}
              <div
                className={`rounded-2xl border p-4 space-y-3 ${
                  darkMode
                    ? 'bg-slate-800/50 border-slate-800'
                    : 'bg-stone-50/90 border-stone-200/80'
                }`}
              >
                <div className="flex items-center gap-4">
                  <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                    <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100">
                      <circle
                        cx="50"
                        cy="50"
                        r="44"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="7"
                        className={darkMode ? 'text-slate-700' : 'text-stone-200'}
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r="44"
                        fill="none"
                        stroke={theme.accentHex}
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray={`${ringDash} ${ringCircumference}`}
                        className="transition-all duration-500"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="font-display font-extrabold text-xl tabular-nums leading-none">
                        {formatClock(timer.secondsLeft)}
                      </span>
                      <span
                        className="text-[9px] font-extrabold uppercase tracking-wider mt-1 flex items-center gap-0.5"
                        style={{ color: theme.accentHex }}
                      >
                        {isBreak ? (
                          <>
                            <Coffee className="w-2.5 h-2.5" />
                            {timer.phase === 'longBreak' ? 'Long Brk' : 'Break'}
                          </>
                        ) : (
                          'Lock-In'
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={timer.toggleRunning}
                        style={{ backgroundColor: theme.accentHex }}
                        className="btn-3d flex-1 py-2 rounded-xl border-b-3 border-black/25 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 hover:brightness-110 transition-all"
                      >
                        {timer.running ? (
                          <>
                            <Pause className="w-3.5 h-3.5" />
                            Pause
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5 fill-current" />
                            {timer.secondsLeft < timer.totalPhaseSeconds
                              ? 'Resume'
                              : isBreak
                              ? 'Start Break'
                              : 'Lock In'}
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={timer.resetPhase}
                        title="Reset current phase"
                        className={`p-2 rounded-xl border text-slate-500 hover:text-indigo-600 ${
                          darkMode
                            ? 'border-slate-700 bg-slate-900'
                            : 'border-stone-200 bg-white'
                        }`}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={timer.skipPhase}
                        title={isBreak ? 'Skip to Focus' : 'Skip to Break'}
                        className={`p-2 rounded-xl border text-slate-500 hover:text-indigo-600 ${
                          darkMode
                            ? 'border-slate-700 bg-slate-900'
                            : 'border-stone-200 bg-white'
                        }`}
                      >
                        <SkipForward className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Live On-the-Fly Time Adjust (-5m / -1m / +1m / +5m) */}
                    <div className="grid grid-cols-4 gap-1">
                      {[
                        { label: '-5m', delta: -300 },
                        { label: '-1m', delta: -60 },
                        { label: '+1m', delta: 60 },
                        { label: '+5m', delta: 300 },
                      ].map((adj) => (
                        <button
                          key={adj.label}
                          type="button"
                          onClick={() => timer.adjustSeconds(adj.delta)}
                          className={`py-1 rounded-lg border text-[10px] font-extrabold transition-colors ${
                            darkMode
                              ? 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-indigo-500'
                              : 'border-stone-200 bg-white text-slate-600 hover:border-indigo-400'
                          }`}
                        >
                          {adj.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Optional Session Intention / Mini Lock-In Goal */}
                <input
                  type="text"
                  value={timer.sessionIntention}
                  onChange={(e) => timer.setSessionIntention(e.target.value)}
                  placeholder="Session intention (e.g., Finish Unit 2 & review flashcards)..."
                  className={`w-full px-3 py-1.5 rounded-xl border text-[11px] font-medium focus:outline-none focus:border-indigo-500 ${
                    darkMode
                      ? 'bg-[#131826] border-slate-700/80 text-slate-200 placeholder-slate-500'
                      : 'bg-white border-stone-200 text-slate-800 placeholder-slate-400'
                  }`}
                />
              </div>

              {/* Study Habits Grid + Create Your Own Button */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Study Habits &amp; Atmospheres
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCreator((s) => !s)}
                    className="text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    {showCreator ? 'Close' : 'Create Habit'}
                  </button>
                </div>

                {/* Custom Study Habit Builder — Full Liberty */}
                {showCreator && (
                  <form
                    onSubmit={handleCreateHabit}
                    className={`rounded-2xl border p-3.5 space-y-3 ${
                      darkMode
                        ? 'bg-slate-800/70 border-slate-700'
                        : 'bg-stone-50 border-stone-200'
                    }`}
                  >
                    <div className="text-xs font-extrabold">
                      Build Your Own Study Habit
                    </div>

                    <input
                      type="text"
                      required
                      value={habitName}
                      onChange={(e) => setHabitName(e.target.value)}
                      placeholder="Habit name (e.g., Night Owl 40/10, Board Crunch)"
                      className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                        darkMode
                          ? 'bg-[#131826] border-slate-700 text-white placeholder-slate-500'
                          : 'bg-white border-stone-200 text-slate-900 placeholder-slate-400'
                      }`}
                    />

                    {/* Emoji Picker */}
                    <div className="flex items-center justify-between gap-1">
                      {HABIT_EMOJIS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => setHabitEmoji(em)}
                          className={`w-8 h-8 rounded-lg text-sm flex items-center justify-center border transition-all ${
                            habitEmoji === em
                              ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/20 scale-110'
                              : 'border-transparent hover:bg-stone-200/60 dark:hover:bg-slate-700'
                          }`}
                        >
                          {em}
                        </button>
                      ))}
                    </div>

                    {/* Focus, Short Break, Long Break & Rounds */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 mb-1">
                          Focus (min)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={180}
                          value={habitFocusMin}
                          onChange={(e) =>
                            setHabitFocusMin(Math.max(1, Number(e.target.value) || 1))
                          }
                          className={`w-full px-2.5 py-1.5 rounded-xl border text-xs font-bold ${
                            darkMode
                              ? 'bg-[#131826] border-slate-700 text-white'
                              : 'bg-white border-stone-200 text-slate-900'
                          }`}
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 mb-1">
                          Short Break (min)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={60}
                          value={habitBreakMin}
                          onChange={(e) =>
                            setHabitBreakMin(Math.max(1, Number(e.target.value) || 1))
                          }
                          className={`w-full px-2.5 py-1.5 rounded-xl border text-xs font-bold ${
                            darkMode
                              ? 'bg-[#131826] border-slate-700 text-white'
                              : 'bg-white border-stone-200 text-slate-900'
                          }`}
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 mb-1">
                          Long Break (min)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={90}
                          value={habitLongBreakMin}
                          onChange={(e) =>
                            setHabitLongBreakMin(
                              Math.max(1, Number(e.target.value) || 10)
                            )
                          }
                          className={`w-full px-2.5 py-1.5 rounded-xl border text-xs font-bold ${
                            darkMode
                              ? 'bg-[#131826] border-slate-700 text-white'
                              : 'bg-white border-stone-200 text-slate-900'
                          }`}
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 mb-1">
                          Rounds → Long Break
                        </label>
                        <input
                          type="number"
                          min={2}
                          max={8}
                          value={habitRounds}
                          onChange={(e) =>
                            setHabitRounds(
                              Math.max(2, Math.min(8, Number(e.target.value) || 4))
                            )
                          }
                          className={`w-full px-2.5 py-1.5 rounded-xl border text-xs font-bold ${
                            darkMode
                              ? 'bg-[#131826] border-slate-700 text-white'
                              : 'bg-white border-stone-200 text-slate-900'
                          }`}
                        />
                      </div>
                    </div>

                    {/* Comforting Atmosphere Color Swatches */}
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 mb-1.5">
                        Lock-In Atmosphere Color
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {THEME_LIST.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setHabitThemeId(t.id)}
                            className={`px-2 py-1.5 rounded-xl border text-[10px] font-bold flex items-center gap-1.5 transition-all ${
                              habitThemeId === t.id
                                ? 'border-indigo-500 ring-1 ring-indigo-500 bg-white dark:bg-slate-900'
                                : darkMode
                                ? 'border-slate-700 bg-slate-900/50 text-slate-300'
                                : 'border-stone-200 bg-white/70 text-slate-600'
                            }`}
                          >
                            <span
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: t.swatch }}
                            />
                            <span className="truncate">{t.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold"
                    >
                      Save &amp; Use Habit
                    </button>
                  </form>
                )}

                <div className="grid grid-cols-2 gap-1.5">
                  {timer.techniques.map((tech) => {
                    const selected = timer.techniqueId === tech.id;
                    const techPalette =
                      FOCUS_THEMES[tech.themeId] || FOCUS_THEMES.amber;
                    return (
                      <div
                        key={tech.id}
                        onClick={() => timer.selectTechnique(tech.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            timer.selectTechnique(tech.id);
                          }
                        }}
                        style={
                          selected
                            ? { borderColor: techPalette.accentHex }
                            : undefined
                        }
                        className={`group relative p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-1.5 ${
                          selected
                            ? darkMode
                              ? 'bg-slate-800 shadow-xs'
                              : 'bg-stone-50 shadow-xs'
                            : darkMode
                            ? 'border-slate-800 bg-slate-800/40 hover:border-slate-600'
                            : 'border-stone-200/80 bg-stone-50/50 hover:border-stone-300'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold truncate flex items-center gap-1">
                            <span>{tech.emoji}</span>
                            <span className="truncate">{tech.name}</span>
                          </div>
                          <div className="text-[10px] font-semibold text-slate-400 flex items-center gap-1.5 mt-0.5">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: techPalette.swatch }}
                            />
                            <span>{tech.shortLabel}m</span>
                          </div>
                        </div>
                        {tech.isCustom && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              timer.deleteCustomHabit(tech.id);
                            }}
                            title="Delete custom habit"
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-500 opacity-70 group-hover:opacity-100"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Focus Studio 2.0 — Offline Web Audio Ambient Soundscapes */}
              <div className="space-y-2 pt-2 border-t border-stone-200/70 dark:border-slate-800">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-slate-400">Ambient Soundscape (Offline)</span>
                  {ambientSound !== 'off' && (
                    <span style={{ color: theme.accentHex }}>Playing</span>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'off' as const, label: 'Off', emoji: '🔇' },
                      { id: 'brown' as const, label: 'Brown', emoji: '🌊' },
                      { id: 'rain' as const, label: 'Rain', emoji: '🌧️' },
                      { id: 'cafe' as const, label: 'Café', emoji: '☕' },
                    ]
                  ).map((s) => {
                    const active = ambientSound === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleSelectAmbient(s.id)}
                        className={`py-1.5 px-2 rounded-xl border text-[11px] font-bold transition-colors ${
                          active
                            ? 'bg-indigo-600 border-indigo-600 text-white'
                            : darkMode
                            ? 'bg-slate-800/70 border-slate-700 text-slate-300 hover:border-indigo-500'
                            : 'bg-stone-50 border-stone-200 text-slate-700 hover:border-indigo-400'
                        }`}
                      >
                        {s.emoji} {s.label}
                      </button>
                    );
                  })}
                </div>
                {ambientSound !== 'off' && (
                  <div className="flex items-center gap-2 pt-0.5">
                    <Volume2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <input
                      type="range"
                      min={0.05}
                      max={0.65}
                      step={0.05}
                      value={ambientVol}
                      onChange={(e) => handleVolumeChange(Number(e.target.value))}
                      aria-label="Ambient sound volume"
                      className="w-full accent-indigo-600 h-1.5"
                    />
                  </div>
                )}
              </div>

              {/* Today's Daily Focus Goal */}
              <div className="space-y-1.5 pt-2 border-t border-stone-200/70 dark:border-slate-800">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-slate-400">Today&apos;s Study Goal</span>
                  <span style={{ color: theme.accentHex }}>
                    {focusedMinToday} / {dailyGoalMinutes} min ({goalPct}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-stone-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${theme.barGradient} transition-all`}
                    style={{
                      width: `${Math.max(focusedMinToday > 0 ? 6 : 0, goalPct)}%`,
                    }}
                  />
                </div>
              </div>

              {/* Feynman Active Recall Shortcut */}
              {onTeachVoxa && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onTeachVoxa(
                      `Let's do a Feynman active-recall check on "${activeExamName}"! Ask me to explain one key concept in my own words and grade how well I understood it.`
                    );
                  }}
                  className="w-full py-2.5 px-3.5 rounded-xl bg-violet-500/10 hover:bg-violet-500/20 text-violet-700 dark:text-violet-300 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <BrainCircuit className="w-4 h-4" />
                  Feynman Check: Explain to Voxa
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Seamless Floating Completion Toast */}
      {timer.completionBanner && (
        <div
          style={{ borderColor: theme.accentHex }}
          className={`animate-modal-pop fixed bottom-20 sm:bottom-5 right-4 z-50 max-w-sm rounded-2xl border-2 p-4 shadow-2xl space-y-2.5 ${
            darkMode
              ? 'bg-[#131826] text-slate-100'
              : 'bg-white text-slate-900'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-bold leading-snug">
              {timer.completionBanner}
            </p>
            <button
              type="button"
              onClick={timer.dismissBanner}
              className="p-1 rounded-lg text-slate-400 hover:bg-stone-100 dark:hover:bg-slate-800 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={timer.toggleRunning}
              style={{ backgroundColor: theme.accentHex }}
              className="px-3 py-1.5 rounded-xl text-white text-[11px] font-extrabold flex items-center gap-1 hover:brightness-110"
            >
              <Play className="w-3 h-3 fill-current" />
              Start {isBreak ? 'Break' : 'Focus'}
            </button>
            {timer.techniqueId === 'feynman' &&
              isBreak &&
              onTeachVoxa && (
                <button
                  type="button"
                  onClick={() => {
                    timer.dismissBanner();
                    onTeachVoxa(
                      `I just finished a Feynman focus sprint on "${activeExamName}"! Let me explain what I learned and quiz me on any gaps.`
                    );
                  }}
                  className="px-3 py-1.5 rounded-xl bg-violet-500/15 text-violet-700 dark:text-violet-300 text-[11px] font-extrabold"
                >
                  Teach Voxa
                </button>
              )}
          </div>
        </div>
      )}
    </>
  );
};
