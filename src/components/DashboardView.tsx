import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  BrainCircuit,
  Calendar,
  CheckCircle2,
  Circle,
  FileUp,
  Flame,
  Layers,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import type { NavTab, StudyPlan, WeakArea } from '../types';

interface DashboardViewProps {
  studentName: string;
  studyPlan: StudyPlan;
  readinessScore: number;
  planProgress: number;
  completedTasks: number;
  totalTasks: number;
  streakDays: number;
  dueFlashcardsCount: number;
  avgScore: number;
  weakAreas: WeakArea[];
  hasLiveAi: boolean;
  darkMode: boolean;
  onToggleTask: (dayId: string, taskId: string) => void;
  onNavigate: (tab: NavTab) => void;
  onQuickDrillTopic: (topic: string) => void;
  onAskTutorTopic: (prompt: string) => void;
  onOpenSettings: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  studentName,
  studyPlan,
  readinessScore,
  planProgress,
  completedTasks,
  totalTasks,
  streakDays,
  dueFlashcardsCount,
  avgScore,
  weakAreas,
  hasLiveAi,
  darkMode,
  onToggleTask,
  onNavigate,
  onQuickDrillTopic,
  onAskTutorTopic,
  onOpenSettings,
}) => {
  const daysUntilExam = Math.max(
    0,
    Math.ceil(
      (new Date(studyPlan.examDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
    )
  );

  // Pick first day that still has incomplete tasks, else Day 1
  const currentDay =
    studyPlan.days.find((d) => d.tasks.some((t) => !t.completed)) ||
    studyPlan.days[0];

  const cardClass = darkMode
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200/80 shadow-xs';

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white p-6 sm:p-8 shadow-lg shadow-indigo-600/15">
        <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="absolute right-20 -bottom-16 w-48 h-48 rounded-full bg-fuchsia-400/20 blur-2xl pointer-events-none" />

        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs text-xs font-semibold">
              <Calendar className="w-3.5 h-3.5" />
              <span>
                {daysUntilExam === 0
                  ? 'Exam day is here!'
                  : `${daysUntilExam} days until exam`}
              </span>
              <span className="opacity-60">•</span>
              <span>Target: {studyPlan.targetScore}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
              Welcome back, {studentName}
            </h1>
            <p className="text-indigo-100 text-sm sm:text-base leading-relaxed">
              Preparing for <span className="font-semibold text-white">{studyPlan.examName}</span>.{' '}
              {completedTasks} of {totalTasks} roadmap tasks completed so far.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => onNavigate('practice')}
                className="px-4 py-2.5 rounded-xl bg-white text-indigo-700 font-semibold text-sm hover:bg-indigo-50 transition-colors flex items-center gap-2 shadow-sm"
              >
                <BookOpen className="w-4 h-4" />
                Start Practice Quiz
              </button>
              <button
                onClick={() => onNavigate('tutor')}
                className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-sm transition-colors flex items-center gap-2 backdrop-blur-xs"
              >
                <BrainCircuit className="w-4 h-4" />
                Ask Voxa Tutor
              </button>
              <button
                onClick={onOpenSettings}
                className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-xs transition-colors flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Switch AI Model
              </button>
            </div>
          </div>

          {/* Readiness Gauge */}
          <div className="shrink-0 flex items-center gap-4 bg-white/12 backdrop-blur-sm border border-white/20 rounded-2xl px-5 py-4">
            <div className="relative w-20 h-20 flex items-center justify-center">
              <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
                <circle
                  cx="40"
                  cy="40"
                  r="32"
                  fill="none"
                  stroke="rgba(255,255,255,0.2)"
                  strokeWidth="7"
                />
                <circle
                  cx="40"
                  cy="40"
                  r="32"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={201}
                  strokeDashoffset={201 - (201 * readinessScore) / 100}
                />
              </svg>
              <span className="absolute font-display font-extrabold text-xl">
                {readinessScore}%
              </span>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-indigo-100">
                Exam Readiness
              </div>
              <div className="text-sm font-medium mt-0.5 text-white">
                {readinessScore >= 80
                  ? 'Exam-ready pace!'
                  : readinessScore >= 60
                  ? 'Strong momentum'
                  : 'Building foundation'}
              </div>
              <div className="text-xs text-indigo-200 mt-1">
                {planProgress}% roadmap done
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className={`p-4 rounded-2xl border ${cardClass}`}>
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Quiz Average</span>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="font-display text-2xl font-extrabold mt-2">{avgScore}%</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Across practice & mocks
          </div>
        </div>

        <div className={`p-4 rounded-2xl border ${cardClass}`}>
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Cards Due Today</span>
            <Layers className="w-4 h-4 text-amber-500" />
          </div>
          <div className="font-display text-2xl font-extrabold mt-2">
            {dueFlashcardsCount}
          </div>
          <button
            onClick={() => onNavigate('flashcards')}
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline mt-0.5"
          >
            {dueFlashcardsCount > 0 ? 'Review now →' : 'All caught up!'}
          </button>
        </div>

        <div className={`p-4 rounded-2xl border ${cardClass}`}>
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Study Streak</span>
            <Flame className="w-4 h-4 text-orange-500" />
          </div>
          <div className="font-display text-2xl font-extrabold mt-2">
            {streakDays} days
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Daily consistency wins
          </div>
        </div>

        <div className={`p-4 rounded-2xl border ${cardClass}`}>
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Plan Progress</span>
            <Target className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="font-display text-2xl font-extrabold mt-2">
            {planProgress}%
          </div>
          <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full mt-2 overflow-hidden">
            <div
              className="h-full bg-indigo-600 rounded-full transition-all"
              style={{ width: `${planProgress}%` }}
            />
          </div>
        </div>
      </section>

      {/* Main 2-Column Workspace */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Study Tasks */}
        <div className={`lg:col-span-2 rounded-2xl border p-5 sm:p-6 ${cardClass}`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display font-bold text-lg">
                Up Next: {currentDay?.label || 'Today’s Focus'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Focus topic: {currentDay?.focusTopic || studyPlan.examName}
              </p>
            </div>
            <button
              onClick={() => onNavigate('plan')}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
            >
              Full roadmap <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2.5">
            {currentDay?.tasks.map((task) => (
              <div
                key={task.id}
                className={`p-3.5 rounded-xl border flex items-start gap-3 transition-all ${
                  task.completed
                    ? darkMode
                      ? 'bg-slate-800/40 border-slate-800 opacity-65'
                      : 'bg-slate-50 border-slate-100 opacity-75'
                    : darkMode
                    ? 'bg-slate-800/70 border-slate-700/80 hover:border-indigo-500/60'
                    : 'bg-white border-slate-200/90 hover:border-indigo-300'
                }`}
              >
                <button
                  onClick={() => onToggleTask(currentDay.id, task.id)}
                  className="mt-0.5 shrink-0 text-indigo-600 dark:text-indigo-400"
                  aria-label="Toggle task completion"
                >
                  {task.completed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  ) : (
                    <Circle className="w-5 h-5 text-slate-400 hover:text-indigo-500" />
                  )}
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-sm font-semibold ${
                        task.completed ? 'line-through text-slate-400' : ''
                      }`}
                    >
                      {task.title}
                    </span>
                    <span className="shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {task.durationMinutes} min
                    </span>
                  </div>
                  {task.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {task.description}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Weak Areas Remediation */}
        <div className={`rounded-2xl border p-5 sm:p-6 flex flex-col ${cardClass}`}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-bold text-lg flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              Weak-Area Radar
            </h2>
          </div>

          {weakAreas.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Take a quick quiz to detect weak spots automatically.
              </p>
              <button
                onClick={() => onNavigate('practice')}
                className="mt-3 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
              >
                Take Diagnostic Quiz
              </button>
            </div>
          ) : (
            <div className="space-y-4 flex-1">
              {weakAreas.slice(0, 4).map((w) => {
                const isLow = w.accuracy < 70;
                return (
                  <div key={w.topic} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="truncate pr-2">{w.topic}</span>
                      <span
                        className={
                          isLow
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }
                      >
                        {w.accuracy}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          isLow ? 'bg-rose-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.max(8, w.accuracy)}%` }}
                      />
                    </div>
                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        onClick={() => onQuickDrillTopic(w.topic)}
                        className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        Drill questions
                      </button>
                      <span className="text-slate-300 dark:text-slate-700">•</span>
                      <button
                        onClick={() =>
                          onAskTutorTopic(
                            `Give me a clear, step-by-step weak-topic recap on "${w.topic}" with common exam traps.`
                          )
                        }
                        className="text-[11px] font-semibold text-violet-600 dark:text-violet-400 hover:underline"
                      >
                        Ask Voxa
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Upload Notes Quick CTA */}
          <button
            onClick={() => onNavigate('materials')}
            className={`mt-5 w-full p-3.5 rounded-xl border border-dashed flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${
              darkMode
                ? 'border-slate-700 hover:border-indigo-500 text-slate-300 hover:text-indigo-300'
                : 'border-slate-300 hover:border-indigo-400 text-slate-600 hover:text-indigo-600 bg-slate-50/60'
            }`}
          >
            <FileUp className="w-4 h-4" />
            Upload PDF / Notes to auto-generate quizzes
          </button>
        </div>
      </section>
    </div>
  );
};
