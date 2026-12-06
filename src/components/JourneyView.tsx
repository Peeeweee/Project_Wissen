import React, { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  BrainCircuit,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  Layers,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Target,
  Timer,
  Trash2,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import {
  COURSE_LOGOS,
  resolveCourseLogo,
} from '../data/courseLogos';
import { selectFinalExamTheme } from '../data/bossThemes';
import type {
  AppSettings,
  QuizAttempt,
  StudyDay,
  StudyMaterial,
  StudyPlan,
  StudyTask,
  WeakArea,
} from '../types';
import {
  assignBiomesForCourse,
  BiomeMapCard,
  type WorldBiome,
} from './BiomeMapCard';
import { ConfirmActionModal } from './ConfirmActionModal';
import { Detail3DCardModal } from './Detail3DCardModal';
import { VoxaMascot } from './VoxaMascot';

interface JourneyViewProps {
  studyPlan: StudyPlan;
  savedCourses: StudyPlan[];
  settings: AppSettings;
  planProgress: number;
  readinessScore: number;
  avgScore: number;
  dueFlashcardsCount: number;
  attempts: QuizAttempt[];
  focusedSecondsToday: number;
  focusRunning: boolean;
  activeTechniqueLabel: string;
  onOpenFocusStudio: () => void;
  weakAreas: WeakArea[];
  materials: StudyMaterial[];
  darkMode: boolean;
  onStartLesson: (dayId: string, task: StudyTask) => void;
  onStartBossExam: () => void;
  onOpenNewTopic: () => void;
  onSwitchCourse: (courseId: string) => void;
  onDeleteCourse: (courseId: string) => void;
  onUpdateCourse: (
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
  ) => void;
  onDeleteMaterial: (materialId: string) => void;
  onQuizFromMaterial: (material: StudyMaterial) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onAskVoxa: (prompt: string) => void;
  onGoToReview: () => void;
}

const COURSE_CARD_BANNERS = [
  'from-indigo-600 via-violet-600 to-purple-600',
  'from-emerald-500 via-teal-500 to-green-600',
  'from-amber-500 via-orange-500 to-rose-500',
  'from-sky-500 via-cyan-500 to-blue-600',
  'from-fuchsia-600 via-pink-600 to-rose-600',
];

export const JourneyView: React.FC<JourneyViewProps> = ({
  studyPlan,
  savedCourses,
  settings,
  planProgress,
  readinessScore,
  avgScore,
  dueFlashcardsCount,
  attempts,
  focusedSecondsToday,
  focusRunning,
  activeTechniqueLabel,
  onOpenFocusStudio,
  weakAreas,
  materials,
  darkMode,
  onStartLesson,
  onStartBossExam,
  onOpenNewTopic,
  onSwitchCourse,
  onDeleteCourse,
  onUpdateCourse,
  onDeleteMaterial,
  onQuizFromMaterial,
  onAskVoxa,
  onGoToReview,
}) => {
  const [showNotesDrawer, setShowNotesDrawer] = useState(false);
  const [hubTab, setHubTab] = useState<'overview' | 'mastery'>('overview');

  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editIconId, setEditIconId] = useState('microscope');
  const [editTarget, setEditTarget] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editMinutes, setEditMinutes] = useState(30);
  const [editQuestionsPerQuiz, setEditQuestionsPerQuiz] = useState(5);
  const [editSummary, setEditSummary] = useState('');
  const [pendingSaveCourse, setPendingSaveCourse] = useState(false);
  const [pendingDeleteCourse, setPendingDeleteCourse] = useState<StudyPlan | null>(null);
  const [pendingDeleteMaterial, setPendingDeleteMaterial] = useState<StudyMaterial | null>(null);

  // Interactive 3D Info Card states
  const [showReadinessCard, setShowReadinessCard] = useState(false);
  const [inspectedCourse, setInspectedCourse] = useState<StudyPlan | null>(null);
  const [inspectedUnit, setInspectedUnit] = useState<{
    day: StudyDay;
    world: WorldBiome;
  } | null>(null);
  const [inspectedAttempt, setInspectedAttempt] = useState<QuizAttempt | null>(null);
  const [inspectedWeakArea, setInspectedWeakArea] = useState<WeakArea | null>(null);

  const openCourseEditor = (course: StudyPlan) => {
    setEditingCourseId(course.id);
    setEditName(course.examName);
    setEditIconId(resolveCourseLogo(course.examName, course.iconId).id);
    setEditTarget(course.targetScore);
    setEditDate(course.examDate);
    setEditMinutes(course.dailyMinutes || 30);
    setEditQuestionsPerQuiz(course.questionsPerQuiz || 5);
    setEditSummary(course.summary || '');
  };

  const handleSaveCourseEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourseId || !editName.trim()) return;
    setPendingSaveCourse(true);
  };

  const confirmSaveCourseEdit = () => {
    if (!editingCourseId || !editName.trim()) return;
    onUpdateCourse(editingCourseId, {
      examName: editName.trim(),
      iconId: editIconId,
      targetScore: editTarget.trim() || '90%+',
      examDate: editDate,
      dailyMinutes: Number(editMinutes) || 30,
      questionsPerQuiz: Math.max(3, Math.min(25, Number(editQuestionsPerQuiz) || 5)),
      summary: editSummary.trim(),
    });
    setPendingSaveCourse(false);
    setEditingCourseId(null);
  };

  const flatNodes: Array<{ dayId: string; task: StudyTask }> = [];
  studyPlan.days.forEach((d) =>
    d.tasks.forEach((t) => flatNodes.push({ dayId: d.id, task: t }))
  );

  const completedNodesCount = flatNodes.filter((n) => n.task.completed).length;

  const daysUntilExam = (() => {
    if (!studyPlan.examDate) return null;
    const target = new Date(`${studyPlan.examDate}T00:00:00`);
    if (Number.isNaN(target.getTime())) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.ceil((target.getTime() - today.getTime()) / 86400000);
  })();

  const recentAttempts = attempts.slice(0, 5).reverse();
  const focusedMinutesToday = Math.floor(focusedSecondsToday / 60);
  const dailyGoalMinutes = studyPlan.dailyMinutes || 30;
  const dailyGoalPct = Math.min(
    100,
    Math.round((focusedMinutesToday / Math.max(1, dailyGoalMinutes)) * 100)
  );

  const nextNodeIndex = flatNodes.findIndex((n) => !n.task.completed);
  const activeNode =
    nextNodeIndex !== -1 ? flatNodes[nextNodeIndex] : flatNodes[0];

  const assignedWorlds = assignBiomesForCourse(
    studyPlan.examName,
    studyPlan.days
  );

  const cardClass = darkMode
    ? 'bg-[#131826] border-slate-800/90 shadow-lg shadow-black/20'
    : 'bg-white border-stone-200/90 shadow-xs';

  const getMascotGreeting = () => {
    const firstWeak = weakAreas.find((w) => w.accuracy < 75);
    if (firstWeak) {
      return `Hey ${settings.studentName}! Tap START on the map, or let's crush your weak spot in ${firstWeak.topic}!`;
    }
    if (planProgress >= 80) {
      return `You're almost at the Trophy Boss Exam! One more push and you've got this!`;
    }
    return `Ready when you are! Tap any glowing node on your Biome Map—I'll talk & banter with you on every question!`;
  };

  return (
    <div className="space-y-6">
      {/* FULL-WIDTH REACTIVE TOP SUMMARY RIBBON (Balances desktop & adapts cleanly to tablet/mobile) */}
      <section
        className={`rounded-3xl border-2 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${cardClass}`}
      >
        {/* Left: Readiness Gauge + Active Exam Meta (Clickable -> 3D Readiness Info Card) */}
        <button
          type="button"
          onClick={() => setShowReadinessCard(true)}
          title="Click to see Exam Readiness breakdown"
          className="card-3d-interactive flex items-center gap-3.5 min-w-0 text-left rounded-2xl p-1.5 -m-1.5 hover:bg-indigo-50/50 dark:hover:bg-indigo-500/10 cursor-pointer"
        >
          <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
            <svg className="w-14 h-14 -rotate-90" viewBox="0 0 64 64">
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="currentColor"
                strokeWidth="6"
                className={darkMode ? 'text-slate-800' : 'text-stone-200'}
              />
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="url(#readinessGrad)"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={`${Math.round((readinessScore / 100) * 163.36)} 163.36`}
              />
              <defs>
                <linearGradient id="readinessGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#6366F1" />
                  <stop offset="100%" stopColor="#A855F7" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display font-extrabold text-sm leading-none">
                {readinessScore}%
              </span>
              <span className="text-[8px] font-bold uppercase tracking-wider text-slate-400">
                Ready
              </span>
            </div>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Exam Readiness
              </span>
              {daysUntilExam !== null && (
                <span
                  className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                    daysUntilExam <= 3
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                      : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                  }`}
                >
                  {daysUntilExam <= 0 ? 'Exam Day!' : `${daysUntilExam}d left`}
                </span>
              )}
            </div>
            <div className="font-display font-extrabold text-sm sm:text-base truncate mt-0.5">
              {studyPlan.examName}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Target: {studyPlan.targetScore || '90%+'} • Daily Goal: {dailyGoalMinutes}m •{' '}
              <span className="text-indigo-600 dark:text-indigo-400 font-bold">
                Details →
              </span>
            </div>
          </div>
        </button>

        {/* Right: 4 Responsive Live KPI Chips */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowReadinessCard(true)}
            className={`card-3d-interactive rounded-2xl px-3.5 py-2 border text-center cursor-pointer ${
              darkMode
                ? 'bg-slate-800/50 border-slate-800 hover:border-emerald-500/60'
                : 'bg-stone-50 border-stone-200/80 hover:border-emerald-400'
            }`}
          >
            <div className="font-display font-extrabold text-sm text-emerald-600 dark:text-emerald-400">
              {avgScore}%
            </div>
            <div className="text-[10px] font-bold text-slate-400">Avg Quiz</div>
          </button>

          <button
            type="button"
            onClick={() => setShowReadinessCard(true)}
            className={`card-3d-interactive rounded-2xl px-3.5 py-2 border text-center cursor-pointer ${
              darkMode
                ? 'bg-slate-800/50 border-slate-800 hover:border-indigo-500/60'
                : 'bg-stone-50 border-stone-200/80 hover:border-indigo-400'
            }`}
          >
            <div className="font-display font-extrabold text-sm text-indigo-600 dark:text-indigo-400">
              {completedNodesCount}/{flatNodes.length}
            </div>
            <div className="text-[10px] font-bold text-slate-400">Lessons</div>
          </button>

          <button
            type="button"
            onClick={onGoToReview}
            className={`card-3d-interactive rounded-2xl px-3.5 py-2 border text-center cursor-pointer ${
              darkMode
                ? 'bg-slate-800/50 border-slate-800 hover:border-amber-500/60'
                : 'bg-stone-50 border-stone-200/80 hover:border-amber-400'
            }`}
          >
            <div className="font-display font-extrabold text-sm text-amber-600 dark:text-amber-400">
              {dueFlashcardsCount}
            </div>
            <div className="text-[10px] font-bold text-slate-400">Due Cards</div>
          </button>

          <button
            type="button"
            onClick={onOpenFocusStudio}
            title={`Open Focus Studio (${activeTechniqueLabel})`}
            className={`card-3d-interactive rounded-2xl px-3.5 py-2 border text-center cursor-pointer ${
              focusRunning
                ? 'bg-indigo-50 border-indigo-300 dark:bg-indigo-500/15 dark:border-indigo-500/50'
                : darkMode
                ? 'bg-slate-800/50 border-slate-800 hover:border-indigo-500/60'
                : 'bg-stone-50 border-stone-200/80 hover:border-indigo-400'
            }`}
          >
            <div className="font-display font-extrabold text-sm text-violet-600 dark:text-violet-400 flex items-center justify-center gap-1">
              <Timer className="w-3.5 h-3.5" />
              {focusedMinutesToday}/{dailyGoalMinutes}m
            </div>
            <div className="text-[10px] font-bold text-slate-400 truncate">
              {focusRunning ? 'Focusing...' : `Focus (${dailyGoalPct}%)`}
            </div>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8 items-start">
      {/* LEFT / MAIN: Biome World Map */}
      <div className="lg:col-span-8 space-y-6">
        {/* Dedicated Standout "My Courses" Visual Deck Shelf */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2">
              <h2 className="font-display font-extrabold text-base sm:text-lg tracking-tight">
                Your Courses
              </h2>
              <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                {savedCourses.length}
              </span>
            </div>
            <button
              onClick={onOpenNewTopic}
              className="btn-3d px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 border-b-3 border-indigo-800 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              New Course / PDF
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {savedCourses.map((course, cIdx) => {
              const isCurrent = course.id === studyPlan.id;
              const cTasks = course.days.flatMap((d) => d.tasks);
              const cDone = cTasks.filter((t) => t.completed).length;
              const cPct = cTasks.length
                ? Math.round((cDone / cTasks.length) * 100)
                : 0;
              const banner =
                COURSE_CARD_BANNERS[cIdx % COURSE_CARD_BANNERS.length];

              return (
                <div
                  key={course.id}
                  onClick={() => setInspectedCourse(course)}
                  title="Click to view course info & units"
                  className={`card-3d-interactive group relative rounded-3xl border-2 overflow-hidden cursor-pointer ${
                    isCurrent
                      ? darkMode
                        ? 'border-indigo-500/80 ring-4 ring-indigo-500/20 shadow-lg shadow-black/30 bg-[#131826]'
                        : 'border-indigo-600 ring-4 ring-indigo-500/15 shadow-md bg-white'
                      : darkMode
                      ? 'border-slate-800/90 hover:border-indigo-500/60 bg-[#131826] shadow-md shadow-black/20'
                      : 'border-stone-200 hover:border-indigo-300 bg-white shadow-xs hover:shadow-md'
                  }`}
                >
                  {/* Vibrant Top Strip */}
                  <div
                    className={`h-2.5 w-full bg-gradient-to-r ${banner}`}
                  />

                  <div className="p-4 sm:p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${banner} p-1.5 flex items-center justify-center shrink-0 shadow-sm`}
                        >
                          <img
                            src={resolveCourseLogo(course.examName, course.iconId).url}
                            alt={course.examName}
                            className="w-9 h-9 object-contain drop-shadow-md group-hover:scale-110 transition-transform"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {isCurrent && (
                              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                                Active
                              </span>
                            )}
                            <span className="text-[11px] font-bold text-slate-400">
                              {course.days.length} Units
                            </span>
                          </div>
                          <h3 className="font-display font-extrabold text-sm sm:text-base truncate mt-0.5">
                            {course.examName}
                          </h3>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openCourseEditor(course);
                          }}
                          title="Rename or edit course details"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/20 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {savedCourses.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPendingDeleteCourse(course);
                            }}
                            title="Delete course"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="text-slate-400">
                          {cDone}/{cTasks.length} lessons
                        </span>
                        <span className="text-indigo-600 dark:text-indigo-400">
                          {cPct}%
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-stone-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${banner} transition-all duration-500`}
                          style={{ width: `${Math.max(6, cPct)}%` }}
                        />
                      </div>
                    </div>

                    {/* Action Row */}
                    {isCurrent && activeNode ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onStartLesson(activeNode.dayId, activeNode.task);
                        }}
                        className="btn-3d w-full py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 border-b-4 border-indigo-800 text-white font-display font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Continue Lesson
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSwitchCourse(course.id);
                        }}
                        className="w-full text-xs font-extrabold text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 flex items-center justify-between pt-0.5"
                      >
                        <span>Tap to switch course</span>
                        <span>→</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Dedicated "Edit Course Details" UI Card */}
          {editingCourseId && (
            <form
              onSubmit={handleSaveCourseEdit}
              className={`rounded-3xl border-2 border-indigo-400 dark:border-indigo-500/70 p-5 sm:p-6 space-y-4 shadow-lg ${cardClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
                    <Pencil className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-display font-extrabold text-base">
                      Edit Course Details
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Rename your course, set your exam date, target score, or study summary
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingCourseId(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-stone-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                    Choose 3D Course Logo (Microsoft Fluent 3D)
                  </label>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {COURSE_LOGOS.map((logo) => {
                      const active = editIconId === logo.id;
                      return (
                        <button
                          key={logo.id}
                          type="button"
                          onClick={() => setEditIconId(logo.id)}
                          title={logo.label}
                          className={`p-2 rounded-2xl border-2 flex flex-col items-center gap-1 transition-all ${
                            active
                              ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-500/20 scale-105 shadow-xs'
                              : darkMode
                              ? 'border-slate-800 bg-slate-800/50 hover:border-slate-600'
                              : 'border-stone-200 bg-stone-50 hover:border-indigo-300'
                          }`}
                        >
                          <img
                            src={logo.url}
                            alt={logo.label}
                            className="w-8 h-8 object-contain drop-shadow-sm"
                          />
                          <span className="text-[9px] font-bold truncate w-full text-center text-slate-500 dark:text-slate-400">
                            {logo.label.split(' ')[0]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
                    Course Title
                  </label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="e.g., AN.BIO 413 — Developmental Zoology"
                    className={`w-full px-3.5 py-2.5 rounded-xl border-2 text-sm font-semibold focus:outline-none focus:border-indigo-500 ${
                      darkMode
                        ? 'bg-slate-800 border-slate-700 text-white'
                        : 'bg-stone-50 border-stone-200 text-slate-900'
                    }`}
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
                    <Target className="w-3 h-3 text-indigo-500" />
                    Target Score
                  </label>
                  <input
                    type="text"
                    value={editTarget}
                    onChange={(e) => setEditTarget(e.target.value)}
                    placeholder="e.g., 92%+"
                    className={`w-full px-3.5 py-2 rounded-xl border-2 text-xs font-semibold focus:outline-none focus:border-indigo-500 ${
                      darkMode
                        ? 'bg-slate-800 border-slate-700 text-white'
                        : 'bg-stone-50 border-stone-200 text-slate-900'
                    }`}
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
                    <Calendar className="w-3 h-3 text-indigo-500" />
                    Exam Date
                  </label>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className={`w-full px-3.5 py-2 rounded-xl border-2 text-xs font-semibold focus:outline-none focus:border-indigo-500 ${
                      darkMode
                        ? 'bg-slate-800 border-slate-700 text-white'
                        : 'bg-stone-50 border-stone-200 text-slate-900'
                    }`}
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
                    <Clock className="w-3 h-3 text-indigo-500" />
                    Daily Study Goal
                  </label>
                  <select
                    value={editMinutes}
                    onChange={(e) => setEditMinutes(Number(e.target.value))}
                    className={`w-full px-3.5 py-2 rounded-xl border-2 text-xs font-semibold focus:outline-none focus:border-indigo-500 ${
                      darkMode
                        ? 'bg-slate-800 border-slate-700 text-white'
                        : 'bg-stone-50 border-stone-200 text-slate-900'
                    }`}
                  >
                    <option value={15}>15 min / day (Quick)</option>
                    <option value={30}>30 min / day (Balanced)</option>
                    <option value={45}>45 min / day (Focused)</option>
                    <option value={60}>60 min / day (Intensive)</option>
                  </select>
                </div>

                <div>
                  <label className="flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
                    <Sparkles className="w-3 h-3 text-indigo-500" />
                    Questions per Quiz (3–25)
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={25}
                    value={editQuestionsPerQuiz}
                    onChange={(e) =>
                      setEditQuestionsPerQuiz(
                        Math.max(3, Math.min(25, Number(e.target.value) || 5))
                      )
                    }
                    className={`w-full px-3.5 py-2 rounded-xl border-2 text-xs font-semibold focus:outline-none focus:border-indigo-500 ${
                      darkMode
                        ? 'bg-slate-800 border-slate-700 text-white'
                        : 'bg-stone-50 border-stone-200 text-slate-900'
                    }`}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                    Course Notes / Summary
                  </label>
                  <textarea
                    rows={5}
                    value={editSummary}
                    onChange={(e) => setEditSummary(e.target.value)}
                    placeholder="Short description of what this course covers..."
                    className={`w-full min-h-[120px] resize-y px-3.5 py-2.5 rounded-xl border-2 text-sm leading-relaxed focus:outline-none focus:border-indigo-500 ${
                      darkMode
                        ? 'bg-slate-800 border-slate-700 text-white'
                        : 'bg-stone-50 border-stone-200 text-slate-900'
                    }`}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingCourseId(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-stone-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-3d px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 border-b-3 border-indigo-800 text-white text-xs font-extrabold"
                >
                  Save Course Details
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Topic-Matched Illustrated World-Map Biome Units */}
        <div className="space-y-8 pb-6">
          {studyPlan.days.map((day, dayIdx) => (
            <BiomeMapCard
              key={day.id}
              day={day}
              dayIndex={dayIdx}
              world={assignedWorlds[dayIdx]}
              activeTaskId={activeNode?.task.id}
              attitude={settings.tutorAttitude}
              darkMode={darkMode}
              onStartLesson={onStartLesson}
              onInspectUnit={(d, w) => setInspectedUnit({ day: d, world: w })}
              onMascotTap={() =>
                onAskVoxa(
                  `Hey Voxa! Give me a quick, fun pep talk and 1 key tip for "${day.focusTopic}"!`
                )
              }
            />
          ))}

          {/* Course-Matched Final Exam Card (10 Unique Themes) */}
          {(() => {
            const bossTheme = selectFinalExamTheme(studyPlan);
            return (
              <div className="relative pt-1">
                <div className="flex justify-center -mt-4 mb-2 pointer-events-none">
                  <div
                    className={`w-1 h-8 rounded-full bg-gradient-to-b from-transparent via-white/30 to-white/60`}
                  />
                </div>

                <section
                  className={`relative rounded-[32px] overflow-hidden border-2 ${bossTheme.cardBorder} shadow-2xl bg-gradient-to-b ${bossTheme.cardBg} text-white transition-colors duration-300`}
                >
                  <div
                    className={`h-1.5 w-full bg-gradient-to-r ${bossTheme.topStrip}`}
                  />

                  <div className="p-6 sm:p-7 flex flex-col items-center text-center space-y-4">
                    <div
                      className={`inline-flex items-center gap-2 px-3.5 py-1 rounded-full border text-[10px] sm:text-[11px] font-extrabold uppercase tracking-widest ${bossTheme.badgeClass}`}
                    >
                      <span>
                        {planProgress >= 100
                          ? '🔓 All Lessons Cleared • Final Exam Ready'
                          : bossTheme.badge}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={onStartBossExam}
                      title={bossTheme.title}
                      className={`btn-3d w-22 h-22 rounded-[26px] bg-gradient-to-br ${bossTheme.iconBg} border-b-[6px] ${bossTheme.iconBorder} ring-8 ring-white/10 flex items-center justify-center shadow-xl hover:scale-105 transition-transform cursor-pointer`}
                    >
                      <img
                        src={bossTheme.iconUrl}
                        alt={bossTheme.title}
                        className="w-13 h-13 object-contain drop-shadow-md"
                      />
                    </button>

                    <div className="space-y-1 max-w-md">
                      <h2
                        className={`font-display font-extrabold text-xl sm:text-2xl tracking-tight ${bossTheme.titleColor}`}
                      >
                        {bossTheme.title}
                      </h2>
                      <p className="text-xs text-white/75 leading-relaxed">
                        Timed Final Exam for{' '}
                        <span className="font-bold text-white">
                          {studyPlan.examName}
                        </span>{' '}
                        • {completedNodesCount}/{flatNodes.length} lessons completed ({planProgress}%)
                      </p>
                    </div>

                    <div className="w-full max-w-md h-2 rounded-full bg-black/45 border border-white/10 overflow-hidden p-0.5">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${bossTheme.barGradient} transition-all duration-500`}
                        style={{ width: `${Math.max(8, planProgress)}%` }}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={onStartBossExam}
                      className={`btn-3d w-full max-w-xs py-3 px-5 rounded-2xl bg-gradient-to-r ${bossTheme.buttonGradient} hover:brightness-110 border-b-4 ${bossTheme.buttonBorder} text-white font-display font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer`}
                    >
                      <Trophy className="w-4 h-4" />
                      <span>
                        {planProgress >= 100
                          ? bossTheme.ctaUnlockedLabel
                          : bossTheme.ctaLabel}
                      </span>
                    </button>
                  </div>
                </section>
              </div>
            );
          })()}
        </div>
      </div>

      {/* RIGHT: Lightweight, Reactive & Scroll-Safe Analytics Sidebar */}
      <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:pr-1">
        {/* Card 1: Compact Tabbed Insights & Unit Mastery */}
        <div className={`rounded-3xl border-2 p-4 sm:p-5 space-y-4 ${cardClass}`}>
          {/* Clean 2-Tab Switcher */}
          <div
            className={`grid grid-cols-2 gap-1 p-1 rounded-2xl ${
              darkMode ? 'bg-slate-800/80' : 'bg-stone-100'
            }`}
          >
            <button
              type="button"
              onClick={() => setHubTab('overview')}
              className={`py-1.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                hubTab === 'overview'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              Insights
            </button>
            <button
              type="button"
              onClick={() => setHubTab('mastery')}
              className={`py-1.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                hubTab === 'mastery'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Unit Mastery
            </button>
          </div>

          {/* TAB 1: INSIGHTS (Recent Quiz Trend + Weak Spots) */}
          {hubTab === 'overview' && (
            <div className="space-y-4">
              {/* Recent Quiz Scores Mini-Chart */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  <span>Recent Quiz Trend</span>
                  <span>{attempts.length} sessions</span>
                </div>
                {recentAttempts.length > 0 ? (
                  <div className="grid grid-cols-5 gap-1.5 items-end h-16 pt-2">
                    {recentAttempts.map((att) => {
                      const barColor =
                        att.scorePercent >= 80
                          ? 'bg-emerald-500'
                          : att.scorePercent >= 60
                          ? 'bg-amber-500'
                          : 'bg-rose-500';
                      return (
                        <button
                          key={att.id}
                          type="button"
                          onClick={() => setInspectedAttempt(att)}
                          title={`${att.title}: ${att.scorePercent}% — Click for session details`}
                          className="card-3d-interactive flex flex-col items-center gap-1 h-full justify-end cursor-pointer group"
                        >
                          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 group-hover:text-indigo-500">
                            {att.scorePercent}%
                          </span>
                          <div className="w-full h-10 rounded-lg bg-stone-100 dark:bg-slate-800 flex items-end overflow-hidden group-hover:ring-2 group-hover:ring-indigo-400/60">
                            <div
                              className={`w-full rounded-lg transition-all ${barColor}`}
                              style={{ height: `${Math.max(14, att.scorePercent)}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">
                    Complete your first quiz to see your score trend here.
                  </p>
                )}
              </div>

              {/* Weak Spots with Accuracy Bars (Clickable -> 3D Weak Spot Info Card) */}
              {weakAreas.length > 0 && (
                <div className="space-y-2.5 pt-3 border-t border-stone-200/70 dark:border-slate-800">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Quick Boost • Weak Spots
                  </div>
                  <div className="space-y-2">
                    {weakAreas.slice(0, 3).map((w) => (
                      <div
                        key={w.topic}
                        onClick={() => setInspectedWeakArea(w)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setInspectedWeakArea(w);
                          }
                        }}
                        title="Click for weak spot details"
                        className={`card-3d-interactive p-2.5 -mx-1 rounded-2xl border border-transparent space-y-1.5 cursor-pointer ${
                          darkMode
                            ? 'hover:bg-slate-800/70 hover:border-slate-700'
                            : 'hover:bg-stone-50 hover:border-stone-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-bold truncate">{w.topic}</div>
                            <div className="text-[10px] text-slate-400">
                              {w.accuracy}% accuracy • {w.misses} miss{w.misses === 1 ? '' : 'es'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onAskVoxa(
                                `Teach me "${w.topic}" like I keep missing it on practice exams. Give me a clear, memorable explanation.`
                              );
                            }}
                            className="shrink-0 px-2.5 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-bold text-[11px] hover:bg-indigo-100"
                          >
                            Coach Me
                          </button>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-stone-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              w.accuracy >= 75
                                ? 'bg-emerald-500'
                                : w.accuracy >= 50
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                            }`}
                            style={{ width: `${Math.max(6, w.accuracy)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: UNIT MASTERY BREAKDOWN (Clickable -> 3D Unit Info Card) */}
          {hubTab === 'mastery' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                <span>Active Course Units</span>
                <span>{planProgress}% overall</span>
              </div>
              <div className="space-y-2.5">
                {studyPlan.days.map((day, dIdx) => {
                  const done = day.tasks.filter((t) => t.completed).length;
                  const total = day.tasks.length;
                  const pct = total ? Math.round((done / total) * 100) : 0;
                  const nextTask = day.tasks.find((t) => !t.completed) || day.tasks[0];
                  return (
                    <div
                      key={day.id}
                      onClick={() =>
                        setInspectedUnit({ day, world: assignedWorlds[dIdx] })
                      }
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setInspectedUnit({ day, world: assignedWorlds[dIdx] });
                        }
                      }}
                      title="Click to inspect unit details"
                      className={`card-3d-interactive p-2.5 rounded-2xl border space-y-1.5 cursor-pointer ${
                        darkMode
                          ? 'bg-slate-800/50 border-slate-800 hover:border-indigo-500/60'
                          : 'bg-stone-50/80 border-stone-200/70 hover:border-indigo-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[10px] font-extrabold uppercase text-indigo-500">
                            Stage {day.dayNumber}
                          </div>
                          <div className="text-xs font-bold truncate">
                            {day.focusTopic}
                          </div>
                        </div>
                        {nextTask && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onStartLesson(day.id, nextTask);
                            }}
                            title={`Start ${nextTask.title}`}
                            className="shrink-0 p-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
                          >
                            <Play className="w-3 h-3 fill-current" />
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-stone-200 dark:bg-slate-700 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all"
                            style={{ width: `${Math.max(pct > 0 ? 8 : 0, pct)}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-extrabold text-slate-400 shrink-0">
                          {done}/{total} ({pct}%)
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Subtle Compact Voxa Tip Footer */}
          <div
            className={`rounded-2xl px-3 py-2 flex items-center gap-2.5 border ${
              darkMode
                ? 'bg-indigo-950/30 border-indigo-900/50'
                : 'bg-indigo-50/60 border-indigo-100'
            }`}
          >
            <VoxaMascot
              mood={planProgress >= 80 ? 'celebrate' : 'happy'}
              attitude={settings.tutorAttitude}
              size="sm"
            />
            <p className="text-[11px] leading-snug text-slate-600 dark:text-slate-300 flex-1">
              {getMascotGreeting()}
            </p>
          </div>
        </div>

        {/* Quick Shortcuts + Previous Uploaded Notes Viewer */}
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
              Flashcards &amp; Multiple Choice
            </span>
            <span className="text-slate-400">→</span>
          </button>

          <button
            onClick={() => setShowNotesDrawer((s) => !s)}
            className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between transition-colors ${
              darkMode
                ? 'hover:bg-slate-800 text-slate-200'
                : 'hover:bg-stone-100 text-slate-700'
            }`}
          >
            <span className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-indigo-500" />
              Previous Notes &amp; PDFs ({materials.length})
            </span>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 transition-transform ${
                showNotesDrawer ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showNotesDrawer && (
            <div className="pt-2 space-y-2 border-t border-stone-200/70 dark:border-slate-800">
              {materials.map((mat) => (
                <div
                  key={mat.id}
                  className={`p-3 rounded-xl border text-xs space-y-2 ${
                    darkMode
                      ? 'bg-slate-800/60 border-slate-700'
                      : 'bg-stone-50 border-stone-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold truncate">{mat.title}</div>
                      <div className="text-[10px] text-slate-400">
                        {mat.fileType.toUpperCase()} • {mat.wordCount} words
                      </div>
                    </div>
                    <button
                      onClick={() => setPendingDeleteMaterial(mat)}
                      className="text-slate-400 hover:text-rose-500 p-1"
                      title="Delete note"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onQuizFromMaterial(mat)}
                      className="flex-1 py-1.5 rounded-lg bg-indigo-600 text-white text-[11px] font-bold hover:bg-indigo-700"
                    >
                      Quiz Note
                    </button>
                    <button
                      onClick={() =>
                        onAskVoxa(
                          `Let's review my previous note "${mat.title}". Give me the top 3 exam takeaways!`
                        )
                      }
                      className="flex-1 py-1.5 rounded-lg bg-violet-500/15 text-violet-700 dark:text-violet-300 text-[11px] font-bold hover:bg-violet-500/25"
                    >
                      Ask Voxa
                    </button>
                  </div>
                </div>
              ))}
              <button
                onClick={onOpenNewTopic}
                className="w-full py-2 rounded-xl border border-dashed border-indigo-400 text-indigo-600 dark:text-indigo-400 text-xs font-bold hover:bg-indigo-50/50"
              >
                + Upload Another PDF / Photo
              </button>
            </div>
          )}
        </div>
      </aside>
      </div>

      {/* 1. 3D INFO CARD: EXAM READINESS BREAKDOWN */}
      <Detail3DCardModal
        open={showReadinessCard}
        onClose={() => setShowReadinessCard(false)}
        badge="Exam Readiness Overview"
        title={`${readinessScore}% Ready — ${studyPlan.examName}`}
        subtitle={`Target: ${studyPlan.targetScore || '90%+'} • ${
          daysUntilExam !== null
            ? daysUntilExam <= 0
              ? 'Exam Day!'
              : `${daysUntilExam} days until exam (${studyPlan.examDate})`
            : 'Self-paced study'
        }`}
        iconUrl={resolveCourseLogo(studyPlan.examName, studyPlan.iconId).url}
        darkMode={darkMode}
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setShowReadinessCard(false);
                onStartBossExam();
              }}
              className="px-4 py-2 rounded-xl border border-amber-300 dark:border-amber-600/50 bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-extrabold flex items-center gap-1.5 hover:brightness-95"
            >
              <Trophy className="w-3.5 h-3.5" />
              Boss Mock Exam
            </button>
            {activeNode && (
              <button
                type="button"
                onClick={() => {
                  setShowReadinessCard(false);
                  onStartLesson(activeNode.dayId, activeNode.task);
                }}
                className="btn-3d px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 border-b-3 border-indigo-800 text-white text-xs font-extrabold flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Continue Next Lesson
              </button>
            )}
          </>
        }
      >
        <div className="grid grid-cols-3 gap-2.5">
          <div
            className={`rounded-2xl p-3 border text-center ${
              darkMode
                ? 'bg-slate-800/60 border-slate-700'
                : 'bg-stone-50 border-stone-200'
            }`}
          >
            <div className="font-display font-extrabold text-lg text-emerald-600 dark:text-emerald-400">
              {avgScore}%
            </div>
            <div className="text-[10px] font-bold text-slate-400">
              Quiz Accuracy
            </div>
          </div>
          <div
            className={`rounded-2xl p-3 border text-center ${
              darkMode
                ? 'bg-slate-800/60 border-slate-700'
                : 'bg-stone-50 border-stone-200'
            }`}
          >
            <div className="font-display font-extrabold text-lg text-indigo-600 dark:text-indigo-400">
              {planProgress}%
            </div>
            <div className="text-[10px] font-bold text-slate-400">
              Course Done
            </div>
          </div>
          <div
            className={`rounded-2xl p-3 border text-center ${
              darkMode
                ? 'bg-slate-800/60 border-slate-700'
                : 'bg-stone-50 border-stone-200'
            }`}
          >
            <div className="font-display font-extrabold text-lg text-violet-600 dark:text-violet-400">
              {attempts.length}
            </div>
            <div className="text-[10px] font-bold text-slate-400">
              Quizzes Taken
            </div>
          </div>
        </div>

        <div
          className={`rounded-2xl border p-4 space-y-2.5 text-xs ${
            darkMode
              ? 'bg-slate-800/40 border-slate-800'
              : 'bg-stone-50/70 border-stone-200/80'
          }`}
        >
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
            How Your Readiness Is Calculated
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold">Quiz Accuracy (60% weight)</span>
              <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                {avgScore}%
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold">
                Lessons Completed (25% weight)
              </span>
              <span className="font-extrabold text-indigo-600 dark:text-indigo-400">
                {completedNodesCount}/{flatNodes.length} ({planProgress}%)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold">
                Daily Focus &amp; XP Momentum (15% weight)
              </span>
              <span className="font-extrabold text-violet-600 dark:text-violet-400">
                {focusedMinutesToday}/{dailyGoalMinutes}m today
              </span>
            </div>
          </div>
        </div>

        {studyPlan.summary && (
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {studyPlan.summary}
          </p>
        )}
      </Detail3DCardModal>

      {/* 2. 3D INFO CARD: COURSE OVERVIEW */}
      {(() => {
        if (!inspectedCourse) return null;
        const cTasks = inspectedCourse.days.flatMap((d) => d.tasks);
        const cDone = cTasks.filter((t) => t.completed).length;
        const cPct = cTasks.length ? Math.round((cDone / cTasks.length) * 100) : 0;
        const isCurrent = inspectedCourse.id === studyPlan.id;
        return (
          <Detail3DCardModal
            open
            onClose={() => setInspectedCourse(null)}
            badge={isCurrent ? 'Active Course' : 'Saved Course'}
            title={inspectedCourse.examName}
            subtitle={`${inspectedCourse.days.length} Units • ${cDone}/${cTasks.length} lessons completed (${cPct}%)`}
            iconUrl={
              resolveCourseLogo(
                inspectedCourse.examName,
                inspectedCourse.iconId
              ).url
            }
            darkMode={darkMode}
            footer={
              <>
                <button
                  type="button"
                  onClick={() => {
                    const target = inspectedCourse;
                    setInspectedCourse(null);
                    openCourseEditor(target);
                  }}
                  className={`px-4 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${
                    darkMode
                      ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                      : 'border-stone-200 text-slate-700 hover:bg-stone-100'
                  }`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit Course
                </button>
                {isCurrent && activeNode ? (
                  <button
                    type="button"
                    onClick={() => {
                      setInspectedCourse(null);
                      onStartLesson(activeNode.dayId, activeNode.task);
                    }}
                    className="btn-3d px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 border-b-3 border-indigo-800 text-white text-xs font-extrabold flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Continue Lesson
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchCourse(inspectedCourse.id);
                      setInspectedCourse(null);
                    }}
                    className="btn-3d px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 border-b-3 border-indigo-800 text-white text-xs font-extrabold"
                  >
                    Switch to This Course →
                  </button>
                )}
              </>
            }
          >
            {/* Meta Badges */}
            <div className="grid grid-cols-3 gap-2">
              <div
                className={`rounded-2xl p-2.5 border text-center ${
                  darkMode
                    ? 'bg-slate-800/60 border-slate-700'
                    : 'bg-stone-50 border-stone-200'
                }`}
              >
                <div className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
                  {inspectedCourse.targetScore || '90%+'}
                </div>
                <div className="text-[10px] text-slate-400 font-bold">Target</div>
              </div>
              <div
                className={`rounded-2xl p-2.5 border text-center ${
                  darkMode
                    ? 'bg-slate-800/60 border-slate-700'
                    : 'bg-stone-50 border-stone-200'
                }`}
              >
                <div className="text-xs font-extrabold">
                  {inspectedCourse.examDate || 'Flexible'}
                </div>
                <div className="text-[10px] text-slate-400 font-bold">Exam Date</div>
              </div>
              <div
                className={`rounded-2xl p-2.5 border text-center ${
                  darkMode
                    ? 'bg-slate-800/60 border-slate-700'
                    : 'bg-stone-50 border-stone-200'
                }`}
              >
                <div className="text-xs font-extrabold">
                  {inspectedCourse.dailyMinutes || 30} min
                </div>
                <div className="text-[10px] text-slate-400 font-bold">Daily Goal</div>
              </div>
            </div>

            {inspectedCourse.summary && (
              <div
                className={`rounded-2xl border p-3.5 text-xs leading-relaxed ${
                  darkMode
                    ? 'bg-slate-800/40 border-slate-800 text-slate-300'
                    : 'bg-stone-50/70 border-stone-200/80 text-slate-600'
                }`}
              >
                {inspectedCourse.summary}
              </div>
            )}

            {/* Units List */}
            <div className="space-y-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Course Units ({inspectedCourse.days.length})
              </div>
              <div className="space-y-1.5">
                {inspectedCourse.days.map((d) => {
                  const dDone = d.tasks.filter((t) => t.completed).length;
                  return (
                    <div
                      key={d.id}
                      className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                        darkMode
                          ? 'bg-slate-800/50 border-slate-800'
                          : 'bg-white border-stone-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="font-extrabold text-indigo-500 mr-1.5">
                          Stage {d.dayNumber}
                        </span>
                        <span className="font-semibold">{d.focusTopic}</span>
                      </div>
                      <span className="text-[11px] font-bold text-slate-400 shrink-0">
                        {dDone}/{d.tasks.length}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </Detail3DCardModal>
        );
      })()}

      {/* 3. 3D INFO CARD: STAGE / UNIT DETAILS */}
      {(() => {
        if (!inspectedUnit) return null;
        const { day, world } = inspectedUnit;
        const doneCount = day.tasks.filter((t) => t.completed).length;
        const pct = day.tasks.length
          ? Math.round((doneCount / day.tasks.length) * 100)
          : 0;
        const totalMin = day.tasks.reduce(
          (sum, t) => sum + (t.durationMinutes || 15),
          0
        );
        return (
          <Detail3DCardModal
            open
            onClose={() => setInspectedUnit(null)}
            badge={`Stage ${day.dayNumber} • ${world.name}`}
            title={day.focusTopic}
            subtitle={`${doneCount}/${day.tasks.length} lessons completed (${pct}%) • ~${totalMin} min total`}
            iconUrl={world.badgeLogo}
            darkMode={darkMode}
            footer={
              <button
                type="button"
                onClick={() => {
                  setInspectedUnit(null);
                  onAskVoxa(
                    `Give me a quick, high-yield overview and study strategy for Stage ${day.dayNumber}: "${day.focusTopic}" in ${studyPlan.examName}.`
                  );
                }}
                className="btn-3d px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 border-b-3 border-indigo-800 text-white text-xs font-extrabold flex items-center gap-1.5"
              >
                <BrainCircuit className="w-3.5 h-3.5" />
                Ask Voxa About This Unit
              </button>
            }
          >
            {/* Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-slate-400">Unit Mastery</span>
                <span className="text-indigo-600 dark:text-indigo-400">{pct}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-stone-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all"
                  style={{ width: `${Math.max(pct > 0 ? 8 : 0, pct)}%` }}
                />
              </div>
            </div>

            {/* Lessons inside this Stage */}
            <div className="space-y-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Lessons in Stage {day.dayNumber}
              </div>
              <div className="space-y-2">
                {day.tasks.map((task) => (
                  <div
                    key={task.id}
                    className={`p-3 rounded-2xl border flex items-start justify-between gap-3 ${
                      darkMode
                        ? 'bg-slate-800/50 border-slate-800'
                        : 'bg-stone-50/80 border-stone-200/80'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5">
                        {task.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        ) : (
                          <BookOpen className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                        )}
                        <span className="text-xs font-extrabold leading-snug">
                          {task.title}
                        </span>
                      </div>
                      {task.description && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {task.description}
                        </p>
                      )}
                      <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400">
                        <span className="uppercase px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                          {task.type}
                        </span>
                        <span>~{task.durationMinutes} min</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setInspectedUnit(null);
                        onStartLesson(day.id, task);
                      }}
                      className="shrink-0 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-extrabold flex items-center gap-1"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      {task.completed ? 'Replay' : 'Start'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </Detail3DCardModal>
        );
      })()}

      {/* 4. 3D INFO CARD: QUIZ SESSION INSIGHT */}
      {inspectedAttempt && (
        <Detail3DCardModal
          open
          onClose={() => setInspectedAttempt(null)}
          badge={`${inspectedAttempt.mode === 'mock' ? 'Mock Exam' : 'Practice'} Session`}
          title={inspectedAttempt.title}
          subtitle={new Date(inspectedAttempt.createdAt).toLocaleString()}
          accentGradient={
            inspectedAttempt.scorePercent >= 80
              ? 'from-emerald-500 via-teal-500 to-cyan-500'
              : inspectedAttempt.scorePercent >= 60
              ? 'from-amber-500 via-orange-500 to-yellow-500'
              : 'from-rose-500 via-pink-500 to-amber-500'
          }
          iconNode={<Sparkles className="w-5 h-5" />}
          darkMode={darkMode}
          footer={
            <button
              type="button"
              onClick={() => {
                const targetTopic =
                  inspectedAttempt.missedTopics[0] || inspectedAttempt.topic;
                setInspectedAttempt(null);
                onAskVoxa(
                  `I scored ${inspectedAttempt.scorePercent}% on "${inspectedAttempt.title}". Help me review "${targetTopic}" with a clear explanation and 2 quick check questions!`
                );
              }}
              className="btn-3d px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 border-b-3 border-indigo-800 text-white text-xs font-extrabold flex items-center gap-1.5"
            >
              <BrainCircuit className="w-3.5 h-3.5" />
              Review with Voxa
            </button>
          }
        >
          <div className="grid grid-cols-3 gap-2.5">
            <div
              className={`rounded-2xl p-3 border text-center ${
                darkMode
                  ? 'bg-slate-800/60 border-slate-700'
                  : 'bg-stone-50 border-stone-200'
              }`}
            >
              <div className="font-display font-extrabold text-xl text-indigo-600 dark:text-indigo-400">
                {inspectedAttempt.scorePercent}%
              </div>
              <div className="text-[10px] font-bold text-slate-400">Score</div>
            </div>
            <div
              className={`rounded-2xl p-3 border text-center ${
                darkMode
                  ? 'bg-slate-800/60 border-slate-700'
                  : 'bg-stone-50 border-stone-200'
              }`}
            >
              <div className="font-display font-extrabold text-xl">
                {inspectedAttempt.correctCount}/{inspectedAttempt.totalQuestions}
              </div>
              <div className="text-[10px] font-bold text-slate-400">Correct</div>
            </div>
            <div
              className={`rounded-2xl p-3 border text-center ${
                darkMode
                  ? 'bg-slate-800/60 border-slate-700'
                  : 'bg-stone-50 border-stone-200'
              }`}
            >
              <div className="font-display font-extrabold text-xl">
                {Math.floor(inspectedAttempt.durationSeconds / 60)}:
                {(inspectedAttempt.durationSeconds % 60)
                  .toString()
                  .padStart(2, '0')}
              </div>
              <div className="text-[10px] font-bold text-slate-400">Time</div>
            </div>
          </div>

          {inspectedAttempt.missedTopics.length > 0 ? (
            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Topics to Review
              </div>
              <div className="flex flex-wrap gap-1.5">
                {inspectedAttempt.missedTopics.map((t) => (
                  <span
                    key={t}
                    className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 text-xs font-bold"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-xl p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Perfect run — no missed topics in this session!
            </div>
          )}
        </Detail3DCardModal>
      )}

      {/* 5. 3D INFO CARD: WEAK SPOT DIAGNOSTIC */}
      {inspectedWeakArea && (
        <Detail3DCardModal
          open
          onClose={() => setInspectedWeakArea(null)}
          badge="Weak Spot Diagnostic"
          title={inspectedWeakArea.topic}
          subtitle={`Last practiced: ${new Date(
            inspectedWeakArea.lastPracticed
          ).toLocaleDateString()}`}
          accentGradient="from-amber-500 via-orange-500 to-rose-500"
          iconNode={<AlertTriangle className="w-5 h-5" />}
          darkMode={darkMode}
          footer={
            <button
              type="button"
              onClick={() => {
                const topic = inspectedWeakArea.topic;
                setInspectedWeakArea(null);
                onAskVoxa(
                  `Teach me "${topic}" like I keep missing it on practice exams. Give me a clear, memorable explanation and a quick practice question.`
                );
              }}
              className="btn-3d px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 border-b-3 border-indigo-800 text-white text-xs font-extrabold flex items-center gap-1.5"
            >
              <BrainCircuit className="w-3.5 h-3.5" />
              Coach Me with Voxa
            </button>
          }
        >
          <div className="grid grid-cols-3 gap-2.5">
            <div
              className={`rounded-2xl p-3 border text-center ${
                darkMode
                  ? 'bg-slate-800/60 border-slate-700'
                  : 'bg-stone-50 border-stone-200'
              }`}
            >
              <div className="font-display font-extrabold text-xl text-amber-600 dark:text-amber-400">
                {inspectedWeakArea.accuracy}%
              </div>
              <div className="text-[10px] font-bold text-slate-400">Accuracy</div>
            </div>
            <div
              className={`rounded-2xl p-3 border text-center ${
                darkMode
                  ? 'bg-slate-800/60 border-slate-700'
                  : 'bg-stone-50 border-stone-200'
              }`}
            >
              <div className="font-display font-extrabold text-xl">
                {inspectedWeakArea.attempts}
              </div>
              <div className="text-[10px] font-bold text-slate-400">Attempts</div>
            </div>
            <div
              className={`rounded-2xl p-3 border text-center ${
                darkMode
                  ? 'bg-slate-800/60 border-slate-700'
                  : 'bg-stone-50 border-stone-200'
              }`}
            >
              <div className="font-display font-extrabold text-xl text-rose-500">
                {inspectedWeakArea.misses}
              </div>
              <div className="text-[10px] font-bold text-slate-400">Misses</div>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Focusing on weak spots yields the fastest jump in your Exam Readiness score. Ask Voxa to break down <strong>{inspectedWeakArea.topic}</strong> with an analogy, then drill it again!
          </p>
        </Detail3DCardModal>
      )}

      {/* Branded Confirmation Card: Delete Course */}
      {(() => {
        if (!pendingDeleteCourse) return null;
        const cTasks = pendingDeleteCourse.days.flatMap((d) => d.tasks);
        const cDone = cTasks.filter((t) => t.completed).length;
        const logo = resolveCourseLogo(
          pendingDeleteCourse.examName,
          pendingDeleteCourse.iconId
        );
        return (
          <ConfirmActionModal
            open
            variant="delete"
            title="Delete this course?"
            subtitle="Take a quick second to double-check before Voxa removes this course from your Journey."
            itemName={pendingDeleteCourse.examName}
            itemIconUrl={logo.url}
            itemMeta={`${pendingDeleteCourse.days.length} Units • ${cDone}/${cTasks.length} lessons completed`}
            warningText="This permanently deletes the course and its unit progress. You cannot undo this action."
            confirmLabel="Yes, Delete Course"
            cancelLabel="Keep Course"
            attitude={settings.tutorAttitude}
            darkMode={darkMode}
            onCancel={() => setPendingDeleteCourse(null)}
            onConfirm={() => {
              onDeleteCourse(pendingDeleteCourse.id);
              if (editingCourseId === pendingDeleteCourse.id) {
                setEditingCourseId(null);
              }
              setPendingDeleteCourse(null);
            }}
          />
        );
      })()}

      {/* Branded Confirmation Card: Save Course Edits */}
      <ConfirmActionModal
        open={pendingSaveCourse && Boolean(editingCourseId)}
        variant="save"
        title="Save course changes?"
        subtitle="Double-check your updated course details below to make sure everything looks right."
        itemName={editName.trim() || 'Untitled Course'}
        itemIconUrl={resolveCourseLogo(editName, editIconId).url}
        itemMeta={`Target: ${editTarget.trim() || '90%+'} • ${editMinutes} min/day`}
        details={[
          { label: 'Course Title', value: editName.trim() || 'Untitled Course' },
          { label: 'Target Score', value: editTarget.trim() || '90%+' },
          { label: 'Exam Date', value: editDate || 'Not set' },
          { label: 'Daily Study Goal', value: `${editMinutes} min / day` },
          ...(editSummary.trim()
            ? [{ label: 'Notes / Summary', value: editSummary.trim() }]
            : []),
        ]}
        warningText="Please confirm these details are accurate before updating your course."
        confirmLabel="Yes, Save Changes"
        cancelLabel="Go Back & Edit"
        attitude={settings.tutorAttitude}
        darkMode={darkMode}
        onCancel={() => setPendingSaveCourse(false)}
        onConfirm={confirmSaveCourseEdit}
      />

      {/* Branded Confirmation Card: Delete Saved Note / PDF */}
      <ConfirmActionModal
        open={Boolean(pendingDeleteMaterial)}
        variant="delete"
        title="Delete this study note?"
        subtitle="Double-check before removing this uploaded file from your saved notes library."
        itemName={pendingDeleteMaterial?.title || ''}
        itemMeta={
          pendingDeleteMaterial
            ? `${pendingDeleteMaterial.fileType.toUpperCase()} • ${pendingDeleteMaterial.wordCount.toLocaleString()} words`
            : undefined
        }
        warningText="Once deleted, you will need to re-upload this file if you want to generate quizzes or flashcards from it again."
        confirmLabel="Yes, Delete Note"
        cancelLabel="Keep Note"
        attitude={settings.tutorAttitude}
        darkMode={darkMode}
        onCancel={() => setPendingDeleteMaterial(null)}
        onConfirm={() => {
          if (pendingDeleteMaterial) {
            onDeleteMaterial(pendingDeleteMaterial.id);
          }
          setPendingDeleteMaterial(null);
        }}
      />
    </div>
  );
};
