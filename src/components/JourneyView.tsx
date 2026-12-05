import React from 'react';
import {
  BookOpen,
  Check,
  FileText,
  Layers,
  Play,
  Plus,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import { getAttitudeConfig, TUTOR_ATTITUDES } from '../data/tutorAttitudes';
import type {
  AppSettings,
  StudyMaterial,
  StudyPlan,
  StudyTask,
  TutorAttitudeId,
  WeakArea,
} from '../types';
import { VoxaMascot } from './VoxaMascot';

interface JourneyViewProps {
  studyPlan: StudyPlan;
  settings: AppSettings;
  planProgress: number;
  weakAreas: WeakArea[];
  materials: StudyMaterial[];
  darkMode: boolean;
  onStartLesson: (dayId: string, task: StudyTask) => void;
  onStartBossExam: () => void;
  onOpenNewTopic: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onAskVoxa: (prompt: string) => void;
  onGoToReview: () => void;
}

const UNIT_COLORS = [
  'from-indigo-600 to-violet-600 border-indigo-800',
  'from-emerald-500 to-teal-600 border-emerald-700',
  'from-amber-500 to-orange-500 border-orange-700',
  'from-fuchsia-600 to-pink-600 border-pink-800',
  'from-sky-500 to-blue-600 border-blue-800',
];

// Gentle S-curve horizontal offsets for the winding path nodes
const NODE_OFFSETS = [0, -52, -72, -32, 36, 68, 32, -28];

export const JourneyView: React.FC<JourneyViewProps> = ({
  studyPlan,
  settings,
  planProgress,
  weakAreas,
  materials,
  darkMode,
  onStartLesson,
  onStartBossExam,
  onOpenNewTopic,
  onUpdateSettings,
  onAskVoxa,
  onGoToReview,
}) => {
  const { option: attitudeOpt } = getAttitudeConfig(
    settings.tutorAttitude,
    settings.customAttitude
  );

  // Flatten tasks to find the single unmistakable "Next Up" node
  const flatNodes: Array<{ dayId: string; task: StudyTask }> = [];
  studyPlan.days.forEach((d) =>
    d.tasks.forEach((t) => flatNodes.push({ dayId: d.id, task: t }))
  );

  const nextNodeIndex = flatNodes.findIndex((n) => !n.task.completed);
  const activeNode =
    nextNodeIndex !== -1 ? flatNodes[nextNodeIndex] : flatNodes[0];

  const cardClass = darkMode
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-stone-200/90 shadow-xs';

  const getMascotGreeting = () => {
    const firstWeak = weakAreas.find((w) => w.accuracy < 75);
    if (firstWeak) {
      return `Hey ${settings.studentName}! Tap START to keep rolling, or let's crush your weak spot in ${firstWeak.topic}!`;
    }
    if (planProgress >= 80) {
      return `You're almost at the Trophy Boss Exam! One more push and you've got this!`;
    }
    return `Ready when you are! Tap the glowing START button on your path—if you miss anything, I'll talk you through it.`;
  };

  let runningNodeIdx = 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* LEFT / MAIN: Winding Visual Journey Path */}
      <div className="lg:col-span-8 space-y-6">
        {/* Clean Subject Header + 1-Tap Continue */}
        <div
          className={`rounded-3xl border-2 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${cardClass}`}
        >
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                Active Course
              </span>
              <span className="text-xs font-bold text-slate-400">
                {planProgress}% complete
              </span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold truncate">
              {studyPlan.examName}
            </h1>
            <div className="w-full max-w-xs h-2.5 rounded-full bg-stone-200 dark:bg-slate-800 overflow-hidden mt-1.5">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-all duration-500"
                style={{ width: `${Math.max(6, planProgress)}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={onOpenNewTopic}
              className={`btn-3d px-3.5 py-2.5 rounded-2xl border-2 border-b-4 text-xs font-extrabold flex items-center gap-1.5 ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                  : 'bg-stone-50 border-stone-200 text-slate-700 hover:bg-stone-100'
              }`}
            >
              <Plus className="w-4 h-4" />
              New Topic / PDF
            </button>

            {activeNode && (
              <button
                onClick={() => onStartLesson(activeNode.dayId, activeNode.task)}
                className="btn-3d px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-display font-extrabold text-sm border-b-4 border-indigo-800 flex items-center gap-2 shadow-md shadow-indigo-600/20"
              >
                <Play className="w-4 h-4 fill-current" />
                Continue
              </button>
            )}
          </div>
        </div>

        {/* Winding Units & Nodes */}
        <div className="space-y-10 pb-6">
          {studyPlan.days.map((day, dayIdx) => {
            const colorGrad = UNIT_COLORS[dayIdx % UNIT_COLORS.length];
            return (
              <section key={day.id} className="space-y-6">
                {/* Unit Banner */}
                <div
                  className={`rounded-2xl bg-gradient-to-r ${colorGrad} border-b-4 text-white px-5 py-4 flex items-center justify-between shadow-sm`}
                >
                  <div>
                    <div className="text-[11px] font-extrabold uppercase tracking-wider opacity-85">
                      Unit {day.dayNumber}
                    </div>
                    <h2 className="font-display font-extrabold text-lg leading-snug">
                      {day.focusTopic}
                    </h2>
                  </div>
                  <span className="text-xs font-extrabold px-3 py-1 rounded-full bg-white/20 backdrop-blur-xs">
                    {day.tasks.filter((t) => t.completed).length}/{day.tasks.length}
                  </span>
                </div>

                {/* S-Curve Winding Nodes */}
                <div className="flex flex-col items-center space-y-6 py-2">
                  {day.tasks.map((task) => {
                    const globalIdx = runningNodeIdx++;
                    const isCurrent =
                      activeNode?.task.id === task.id && !task.completed;
                    const offset =
                      NODE_OFFSETS[globalIdx % NODE_OFFSETS.length];

                    const Icon =
                      task.completed
                        ? Check
                        : task.type === 'flashcards'
                        ? Layers
                        : task.type === 'quiz'
                        ? Star
                        : BookOpen;

                    return (
                      <div
                        key={task.id}
                        style={{ transform: `translateX(${offset}px)` }}
                        className="relative flex flex-col items-center group"
                      >
                        {/* Floating START Pill on Active Node */}
                        {isCurrent && (
                          <div className="animate-bounce-prompt mb-2 px-3.5 py-1 rounded-xl bg-white dark:bg-slate-800 border-2 border-indigo-200 dark:border-indigo-500 text-indigo-600 dark:text-indigo-300 font-display font-extrabold text-xs tracking-wide shadow-md">
                            START
                          </div>
                        )}

                        {/* Chunky 3D Circular Milestone Node */}
                        <button
                          onClick={() => onStartLesson(day.id, task)}
                          className={`btn-3d relative w-20 h-20 rounded-full flex items-center justify-center border-b-[6px] transition-all ${
                            task.completed
                              ? 'bg-emerald-500 border-emerald-700 text-white shadow-md shadow-emerald-500/20'
                              : isCurrent
                              ? 'bg-indigo-600 border-indigo-800 text-white ring-8 ring-indigo-500/20 shadow-lg shadow-indigo-600/30'
                              : darkMode
                              ? 'bg-slate-800 border-slate-950 text-slate-300 hover:bg-slate-700'
                              : 'bg-stone-200/90 border-stone-300 text-slate-600 hover:bg-stone-300/80'
                          }`}
                        >
                          <Icon
                            className={`w-8 h-8 ${
                              task.completed ? 'stroke-[3]' : ''
                            }`}
                          />
                        </button>

                        {/* Friendly Label */}
                        <div className="mt-2.5 text-center max-w-[200px]">
                          <div className="text-xs font-extrabold leading-snug">
                            {task.title}
                          </div>
                          <div className="text-[11px] font-semibold text-slate-400 mt-0.5">
                            {task.durationMinutes} min •{' '}
                            {task.type === 'flashcards'
                              ? 'Flashcards'
                              : 'Interactive Quiz'}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {/* Final Boss Exam Trophy Node */}
          <div className="flex flex-col items-center pt-2">
            <button
              onClick={onStartBossExam}
              className="btn-3d w-24 h-24 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 border-b-[6px] border-amber-700 text-white flex items-center justify-center shadow-xl shadow-amber-500/25 hover:scale-105 transition-transform"
            >
              <Trophy className="w-10 h-10" />
            </button>
            <div className="mt-3 text-center">
              <div className="font-display font-extrabold text-sm">
                Final Boss Mock Exam
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Timed exam simulation • Test your mastery
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT: Living Voxa Companion Sidebar */}
      <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
        {/* Voxa Speech Card */}
        <div className={`rounded-3xl border-2 p-5 space-y-4 ${cardClass}`}>
          <div className="flex items-start gap-3.5">
            <VoxaMascot
              mood="happy"
              attitude={settings.tutorAttitude}
              size="md"
            />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                Voxa • {attitudeOpt.emoji} {attitudeOpt.label}
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 mt-1">
                {getMascotGreeting()}
              </p>
            </div>
          </div>

          {/* 1-Tap Attitude Switcher */}
          <div className="space-y-1.5 pt-1 border-t border-stone-200/70 dark:border-slate-800">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Voxa&apos;s Attitude
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TUTOR_ATTITUDES.slice(0, 6).map((a) => (
                <button
                  key={a.id}
                  onClick={() =>
                    onUpdateSettings({ tutorAttitude: a.id as TutorAttitudeId })
                  }
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all ${
                    settings.tutorAttitude === a.id
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : darkMode
                      ? 'bg-slate-800 border-slate-700 text-slate-300 hover:border-indigo-500'
                      : 'bg-stone-50 border-stone-200 text-slate-600 hover:border-indigo-300'
                  }`}
                >
                  {a.emoji} {a.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Weak Spots Card (only if present) */}
        {weakAreas.length > 0 && (
          <div className={`rounded-3xl border-2 p-5 space-y-3 ${cardClass}`}>
            <div className="text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Quick Boost • Weak Spots
            </div>
            <div className="space-y-2.5">
              {weakAreas.slice(0, 3).map((w) => (
                <div
                  key={w.topic}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold truncate">{w.topic}</div>
                    <div className="text-[11px] text-slate-400">
                      {w.accuracy}% accuracy
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      onAskVoxa(
                        `Teach me "${w.topic}" like I keep missing it on practice exams. Give me a clear, memorable explanation.`
                      )
                    }
                    className="shrink-0 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-bold text-[11px] hover:bg-indigo-100"
                  >
                    Coach Me
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quick Shortcuts */}
        <div className={`rounded-3xl border-2 p-4 space-y-2 ${cardClass}`}>
          <button
            onClick={onGoToReview}
            className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between transition-colors ${
              darkMode
                ? 'hover:bg-slate-800 text-slate-200'
                : 'hover:bg-stone-100 text-slate-700'
            }`}
          >
            <span className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-amber-500" />
              Spaced-Repetition Flashcards
            </span>
            <span className="text-slate-400">→</span>
          </button>

          <button
            onClick={onOpenNewTopic}
            className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between transition-colors ${
              darkMode
                ? 'hover:bg-slate-800 text-slate-200'
                : 'hover:bg-stone-100 text-slate-700'
            }`}
          >
            <span className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-indigo-500" />
              Uploaded Notes ({materials.length})
            </span>
            <span className="text-slate-400">+ Add</span>
          </button>
        </div>
      </aside>
    </div>
  );
};
