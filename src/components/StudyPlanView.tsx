import React, { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  BrainCircuit,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Layers,
  Loader2,
  Sparkles,
  Target,
} from 'lucide-react';
import { generateStudyPlan } from '../services/aiService';
import type { AppSettings, NavTab, StudyMaterial, StudyPlan, WeakArea } from '../types';

interface StudyPlanViewProps {
  studyPlan: StudyPlan;
  settings: AppSettings;
  weakAreas: WeakArea[];
  materials: StudyMaterial[];
  darkMode: boolean;
  onSavePlan: (plan: StudyPlan) => void;
  onToggleTask: (dayId: string, taskId: string) => void;
  onNavigate: (tab: NavTab) => void;
  onQuickDrillTopic: (topic: string) => void;
  onAskTutorTopic: (prompt: string) => void;
}

const EXAM_PRESETS = [
  'NCLEX-RN Nursing',
  'SAT / ACT Prep',
  'USMLE Step 1',
  'Board Licensure Exam',
  'Data Structures & Algorithms',
  'Organic Chemistry',
];

export const StudyPlanView: React.FC<StudyPlanViewProps> = ({
  studyPlan,
  settings,
  weakAreas,
  materials,
  darkMode,
  onSavePlan,
  onToggleTask,
  onNavigate,
  onQuickDrillTopic,
  onAskTutorTopic,
}) => {
  const [showBuilder, setShowBuilder] = useState(false);
  const [examName, setExamName] = useState(studyPlan.examName);
  const [targetScore, setTargetScore] = useState(studyPlan.targetScore);
  const [examDate, setExamDate] = useState(studyPlan.examDate);
  const [dailyMinutes, setDailyMinutes] = useState(studyPlan.dailyMinutes);
  const [useMaterials, setUseMaterials] = useState(materials.length > 0);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cardClass = darkMode
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200/80 shadow-xs';

  const inputClass = darkMode
    ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500'
    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400';

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examName.trim()) return;
    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const materialContext =
        useMaterials && materials.length > 0
          ? materials.map((m) => `${m.title}:\n${m.content}`).join('\n\n')
          : undefined;

      const res = await generateStudyPlan({
        settings,
        examName: examName.trim(),
        targetScore: targetScore.trim() || '90%+',
        examDate,
        dailyMinutes,
        weakTopics: weakAreas.filter((w) => w.accuracy < 75).map((w) => w.topic),
        materialContext,
      });

      onSavePlan(res.data);
      if (res.notice) setNotice(res.notice);
      setShowBuilder(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not generate study plan. Please check your Gemini API key.'
      );
    } finally {
      setLoading(false);
    }
  };

  const totalTasks = studyPlan.days.reduce((sum, d) => sum + d.tasks.length, 0);
  const doneTasks = studyPlan.days.reduce(
    (sum, d) => sum + d.tasks.filter((t) => t.completed).length,
    0
  );
  const progress = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
            Personalized Study Plan
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Adaptive day-by-day roadmap tailored to your exam date and weak spots.
          </p>
        </div>
        <button
          onClick={() => setShowBuilder((s) => !s)}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
        >
          <Sparkles className="w-4 h-4" />
          {showBuilder ? 'Close Builder' : 'New AI Study Plan'}
        </button>
      </div>

      {/* Notices / Errors */}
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

      {/* AI Plan Builder Form */}
      {showBuilder && (
        <form
          onSubmit={handleGenerate}
          className={`rounded-2xl border p-5 sm:p-6 space-y-5 ${cardClass}`}
        >
          <div>
            <h2 className="font-display font-bold text-lg">
              Build Your Custom Exam Roadmap
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Pick a preset or type any exam, certification, or college course.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {EXAM_PRESETS.map((preset) => (
              <button
                type="button"
                key={preset}
                onClick={() => setExamName(preset)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                  examName === preset
                    ? 'bg-indigo-600 border-indigo-600 text-white'
                    : darkMode
                    ? 'bg-slate-800 border-slate-700 text-slate-300 hover:border-indigo-500'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-indigo-300'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1.5">
                Exam or Subject Name
              </label>
              <input
                type="text"
                required
                value={examName}
                onChange={(e) => setExamName(e.target.value)}
                placeholder="e.g., Civil Engineering Board Exam, SAT Math..."
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Target Score
              </label>
              <input
                type="text"
                value={targetScore}
                onChange={(e) => setTargetScore(e.target.value)}
                placeholder="e.g., 90%+ or 1500"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Exam Date
              </label>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-xs font-semibold">
                <Clock className="w-4 h-4 text-indigo-500" />
                Daily Pace:
                <select
                  value={dailyMinutes}
                  onChange={(e) => setDailyMinutes(Number(e.target.value))}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs ${inputClass}`}
                >
                  <option value={25}>25 min / day (Light)</option>
                  <option value={45}>45 min / day (Balanced)</option>
                  <option value={75}>75 min / day (Intensive)</option>
                  <option value={120}>120 min / day (Bootcamp)</option>
                </select>
              </label>

              {materials.length > 0 && (
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useMaterials}
                    onChange={(e) => setUseMaterials(e.target.checked)}
                    className="rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  Ground plan in my {materials.length} uploaded note(s)
                </label>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Designing Roadmap...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Generate Plan
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Active Plan Overview */}
      <div className={`rounded-2xl border p-5 sm:p-6 ${cardClass}`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              <span className="flex items-center gap-1">
                <Target className="w-3.5 h-3.5" />
                Target: {studyPlan.targetScore}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                Exam: {studyPlan.examDate}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {studyPlan.dailyMinutes} min/day
              </span>
            </div>
            <h2 className="font-display font-bold text-xl">{studyPlan.examName}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              {studyPlan.summary}
            </p>
          </div>

          <div className="shrink-0 min-w-[160px]">
            <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
              <span>Completion</span>
              <span>
                {doneTasks}/{totalTasks} ({progress}%)
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-600 to-violet-500 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Day-by-Day Cards */}
      <div className="space-y-4">
        {studyPlan.days.map((day) => {
          const dayDone = day.tasks.filter((t) => t.completed).length;
          const allDayDone = day.tasks.length > 0 && dayDone === day.tasks.length;
          return (
            <div key={day.id} className={`rounded-2xl border p-5 ${cardClass}`}>
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                        allDayDone
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                          : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                      }`}
                    >
                      {dayDone}/{day.tasks.length} done
                    </span>
                    <h3 className="font-display font-bold text-base">
                      {day.label}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Focus: {day.focusTopic}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                {day.tasks.map((task) => (
                  <div
                    key={task.id}
                    className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                      task.completed
                        ? darkMode
                          ? 'bg-slate-800/40 border-slate-800 opacity-65'
                          : 'bg-slate-50 border-slate-100 opacity-75'
                        : darkMode
                        ? 'bg-slate-800/60 border-slate-700/80'
                        : 'bg-slate-50/50 border-slate-200/80'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        onClick={() => onToggleTask(day.id, task.id)}
                        className="mt-0.5 shrink-0"
                        aria-label="Toggle task"
                      >
                        {task.completed ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                        ) : (
                          <Circle className="w-5 h-5 text-slate-400 hover:text-indigo-500" />
                        )}
                      </button>
                      <div>
                        <div
                          className={`text-sm font-semibold ${
                            task.completed ? 'line-through text-slate-400' : ''
                          }`}
                        >
                          {task.title}
                        </div>
                        {task.description && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {task.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pl-8 sm:pl-0 shrink-0">
                      <span className="text-[11px] font-medium px-2 py-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {task.durationMinutes}m
                      </span>
                      {task.type === 'quiz' && (
                        <button
                          onClick={() => onQuickDrillTopic(task.topic)}
                          className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-600/20 flex items-center gap-1"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          Quiz
                        </button>
                      )}
                      {task.type === 'flashcards' && (
                        <button
                          onClick={() => onNavigate('flashcards')}
                          className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 flex items-center gap-1"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          Cards
                        </button>
                      )}
                      {(task.type === 'reading' || task.type === 'review') && (
                        <button
                          onClick={() =>
                            onAskTutorTopic(
                              `Help me study "${task.title}" (topic: ${task.topic}). Give me a crisp high-yield breakdown and 1 quick check question.`
                            )
                          }
                          className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-violet-500/15 text-violet-700 dark:text-violet-300 hover:bg-violet-500/25 flex items-center gap-1"
                        >
                          <BrainCircuit className="w-3.5 h-3.5" />
                          Voxa
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
