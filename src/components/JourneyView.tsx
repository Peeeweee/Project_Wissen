import React, { useState } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  FileText,
  Layers,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Star,
  Target,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  BIOME_3D_LOGOS,
  COURSE_LOGOS,
  resolveCourseLogo,
} from '../data/courseLogos';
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
  savedCourses: StudyPlan[];
  settings: AppSettings;
  planProgress: number;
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
        'examName' | 'iconId' | 'targetScore' | 'examDate' | 'dailyMinutes' | 'summary'
      >
    >
  ) => void;
  onDeleteMaterial: (materialId: string) => void;
  onQuizFromMaterial: (material: StudyMaterial) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onAskVoxa: (prompt: string) => void;
  onGoToReview: () => void;
}

interface BiomeTheme {
  name: string;
  logoUrl: string;
  banner: string;
  mapBgLight: string;
  mapBgDark: string;
  trailStroke: string;
  activeNode: string;
  scenery: [string, string, string];
}

const BIOME_THEMES: BiomeTheme[] = [
  {
    name: 'Nebula Observatory',
    logoUrl: BIOME_3D_LOGOS.nebula,
    banner: 'from-indigo-600 via-violet-600 to-purple-600 border-indigo-900',
    mapBgLight: 'bg-gradient-to-b from-indigo-50/90 via-violet-50/50 to-white border-indigo-200/80',
    mapBgDark: 'bg-gradient-to-b from-indigo-950/60 via-slate-900 to-slate-900 border-indigo-800/50',
    trailStroke: '#818CF8',
    activeNode: 'bg-indigo-600 border-indigo-800 ring-indigo-500/25',
    scenery: ['✨', '🪐', '☄️'],
  },
  {
    name: 'Emerald Canopy',
    logoUrl: BIOME_3D_LOGOS.canopy,
    banner: 'from-emerald-500 via-teal-500 to-green-600 border-emerald-800',
    mapBgLight: 'bg-gradient-to-b from-emerald-50/90 via-teal-50/50 to-white border-emerald-200/80',
    mapBgDark: 'bg-gradient-to-b from-emerald-950/50 via-slate-900 to-slate-900 border-emerald-800/50',
    trailStroke: '#34D399',
    activeNode: 'bg-emerald-600 border-emerald-800 ring-emerald-500/25',
    scenery: ['🍃', '🌲', '🦋'],
  },
  {
    name: 'Amber Canyon',
    logoUrl: BIOME_3D_LOGOS.canyon,
    banner: 'from-amber-500 via-orange-500 to-rose-500 border-orange-800',
    mapBgLight: 'bg-gradient-to-b from-amber-50/90 via-orange-50/50 to-white border-amber-200/80',
    mapBgDark: 'bg-gradient-to-b from-amber-950/50 via-slate-900 to-slate-900 border-amber-800/50',
    trailStroke: '#FBBF24',
    activeNode: 'bg-orange-500 border-orange-800 ring-orange-500/25',
    scenery: ['☀️', '🏜️', '🦅'],
  },
  {
    name: 'Abyssal Reef',
    logoUrl: BIOME_3D_LOGOS.reef,
    banner: 'from-sky-500 via-cyan-500 to-blue-600 border-blue-800',
    mapBgLight: 'bg-gradient-to-b from-sky-50/90 via-cyan-50/50 to-white border-sky-200/80',
    mapBgDark: 'bg-gradient-to-b from-sky-950/50 via-slate-900 to-slate-900 border-sky-800/50',
    trailStroke: '#38BDF8',
    activeNode: 'bg-sky-600 border-sky-800 ring-sky-500/25',
    scenery: ['🫧', '🐚', '🐋'],
  },
  {
    name: 'Summit Citadel',
    logoUrl: BIOME_3D_LOGOS.summit,
    banner: 'from-fuchsia-600 via-pink-600 to-rose-600 border-pink-900',
    mapBgLight: 'bg-gradient-to-b from-fuchsia-50/90 via-pink-50/50 to-white border-fuchsia-200/80',
    mapBgDark: 'bg-gradient-to-b from-fuchsia-950/50 via-slate-900 to-slate-900 border-fuchsia-800/50',
    trailStroke: '#E879F9',
    activeNode: 'bg-fuchsia-600 border-fuchsia-800 ring-fuchsia-500/25',
    scenery: ['🏔️', '💎', '🚩'],
  },
];

// Normalized X positions (%) for winding S-curve inside each Biome Map
const X_PCT_PATTERN = [50, 28, 72, 34, 66, 50];
const ROW_HEIGHT = 154;

export const JourneyView: React.FC<JourneyViewProps> = ({
  studyPlan,
  savedCourses,
  settings,
  planProgress,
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
  onUpdateSettings,
  onAskVoxa,
  onGoToReview,
}) => {
  const [showNotesDrawer, setShowNotesDrawer] = useState(false);
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editIconId, setEditIconId] = useState('microscope');
  const [editTarget, setEditTarget] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editMinutes, setEditMinutes] = useState(30);
  const [editSummary, setEditSummary] = useState('');

  const openCourseEditor = (course: StudyPlan) => {
    setEditingCourseId(course.id);
    setEditName(course.examName);
    setEditIconId(resolveCourseLogo(course.examName, course.iconId).id);
    setEditTarget(course.targetScore);
    setEditDate(course.examDate);
    setEditMinutes(course.dailyMinutes || 30);
    setEditSummary(course.summary || '');
  };

  const handleSaveCourseEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourseId || !editName.trim()) return;
    onUpdateCourse(editingCourseId, {
      examName: editName.trim(),
      iconId: editIconId,
      targetScore: editTarget.trim() || '90%+',
      examDate: editDate,
      dailyMinutes: Number(editMinutes) || 30,
      summary: editSummary.trim(),
    });
    setEditingCourseId(null);
  };

  const { option: attitudeOpt } = getAttitudeConfig(
    settings.tutorAttitude,
    settings.customAttitude
  );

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
      return `Hey ${settings.studentName}! Tap START on the map, or let's crush your weak spot in ${firstWeak.topic}!`;
    }
    if (planProgress >= 80) {
      return `You're almost at the Trophy Boss Exam! One more push and you've got this!`;
    }
    return `Ready when you are! Tap any glowing node on your Biome Map—I'll talk & banter with you on every question!`;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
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
              const accent = BIOME_THEMES[cIdx % BIOME_THEMES.length];

              return (
                <div
                  key={course.id}
                  onClick={() => {
                    if (!isCurrent) onSwitchCourse(course.id);
                  }}
                  className={`group relative rounded-3xl border-2 overflow-hidden transition-all duration-200 cursor-pointer ${
                    isCurrent
                      ? 'border-indigo-600 ring-4 ring-indigo-500/15 shadow-md scale-[1.01]'
                      : darkMode
                      ? 'border-slate-800 hover:border-indigo-500/70 bg-slate-900'
                      : 'border-stone-200 hover:border-indigo-300 bg-white shadow-xs hover:shadow-md'
                  } ${darkMode ? 'bg-slate-900' : 'bg-white'}`}
                >
                  {/* Vibrant Top Strip */}
                  <div
                    className={`h-2.5 w-full bg-gradient-to-r ${accent.banner}`}
                  />

                  <div className="p-4 sm:p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${accent.banner} p-1.5 flex items-center justify-center shrink-0 shadow-sm`}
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
                              onDeleteCourse(course.id);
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
                          className={`h-full rounded-full bg-gradient-to-r ${accent.banner} transition-all duration-500`}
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
                      <div className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400 flex items-center justify-between pt-0.5">
                        <span>Tap to switch course</span>
                        <span>→</span>
                      </div>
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

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
                    Course Notes / Summary
                  </label>
                  <textarea
                    rows={2}
                    value={editSummary}
                    onChange={(e) => setEditSummary(e.target.value)}
                    placeholder="Short description of what this course covers..."
                    className={`w-full px-3.5 py-2 rounded-xl border-2 text-xs focus:outline-none focus:border-indigo-500 ${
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

        {/* Themed Biome Map Units with Connected Cubic Bézier SVG Trails */}
        <div className="space-y-8 pb-6">
          {studyPlan.days.map((day, dayIdx) => {
            const biome = BIOME_THEMES[dayIdx % BIOME_THEMES.length];
            const nodeCoords = day.tasks.map((task, idx) => ({
              task,
              xPct: X_PCT_PATTERN[(idx + dayIdx) % X_PCT_PATTERN.length],
              yPx: idx * ROW_HEIGHT + 110,
            }));
            const mapHeight = Math.max(220, day.tasks.length * ROW_HEIGHT + 68);

            // Build smooth cubic Bézier SVG path in a 400-wide viewBox
            const svgPath = nodeCoords.reduce((acc, pt, idx) => {
              const x = (pt.xPct / 100) * 400;
              const y = pt.yPx;
              if (idx === 0) return `M ${x} ${y}`;
              const prev = nodeCoords[idx - 1];
              const px = (prev.xPct / 100) * 400;
              const py = prev.yPx;
              const midY = (py + y) / 2;
              return `${acc} C ${px} ${midY}, ${x} ${midY}, ${x} ${y}`;
            }, '');

            return (
              <section
                key={day.id}
                className={`rounded-3xl border-2 overflow-hidden shadow-xs ${
                  darkMode ? biome.mapBgDark : biome.mapBgLight
                }`}
              >
                {/* Biome Unit Header Banner with 3D Illustrated Logo */}
                <div
                  className={`bg-gradient-to-r ${biome.banner} border-b-4 text-white px-5 py-4 flex items-center justify-between gap-3`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-white/18 backdrop-blur-xs border border-white/25 flex items-center justify-center shrink-0 shadow-sm">
                      <img
                        src={biome.logoUrl}
                        alt={biome.name}
                        className="w-9 h-9 object-contain drop-shadow-md"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider opacity-90">
                        Unit {day.dayNumber} • {biome.name}
                      </div>
                      <h2 className="font-display font-extrabold text-lg leading-snug mt-0.5 truncate">
                        {day.focusTopic}
                      </h2>
                    </div>
                  </div>
                  <span className="text-xs font-extrabold px-3 py-1 rounded-full bg-white/20 backdrop-blur-xs shrink-0">
                    {day.tasks.filter((t) => t.completed).length}/{day.tasks.length}
                  </span>
                </div>

                {/* Illustrated Biome Map Canvas with SVG Trail */}
                <div
                  className="relative w-full overflow-hidden"
                  style={{ height: `${mapHeight}px` }}
                >
                  {/* Floating Biome Scenery Accents */}
                  <span className="absolute top-6 left-6 text-2xl opacity-35 select-none pointer-events-none">
                    {biome.scenery[0]}
                  </span>
                  <span className="absolute top-1/2 right-7 text-3xl opacity-30 select-none pointer-events-none">
                    {biome.scenery[1]}
                  </span>
                  <span className="absolute bottom-6 left-10 text-2xl opacity-35 select-none pointer-events-none">
                    {biome.scenery[2]}
                  </span>

                  {/* Curved SVG Winding Trail */}
                  {nodeCoords.length > 1 && (
                    <svg
                      viewBox={`0 0 400 ${mapHeight}`}
                      preserveAspectRatio="none"
                      className="absolute inset-0 w-full h-full pointer-events-none"
                    >
                      <path
                        d={svgPath}
                        fill="none"
                        stroke={biome.trailStroke}
                        strokeWidth="12"
                        strokeLinecap="round"
                        strokeDasharray="1 18"
                        opacity={darkMode ? 0.35 : 0.45}
                      />
                    </svg>
                  )}

                  {/* Clickable 3D Milestone Nodes */}
                  {nodeCoords.map(({ task, xPct, yPx }) => {
                    const isCurrent =
                      activeNode?.task.id === task.id && !task.completed;
                    const Icon = task.completed
                      ? Check
                      : task.type === 'flashcards'
                      ? Layers
                      : task.type === 'quiz'
                      ? Star
                      : BookOpen;

                    return (
                      <div
                        key={task.id}
                        style={{
                          left: `${xPct}%`,
                          top: `${yPx}px`,
                          transform: 'translate(-50%, -50%)',
                        }}
                        className="absolute flex flex-col items-center z-10"
                      >
                        {isCurrent && (
                          <div className="animate-bounce-prompt mb-2 px-3.5 py-1 rounded-xl bg-white dark:bg-slate-800 border-2 border-indigo-400 dark:border-indigo-500 text-indigo-600 dark:text-indigo-300 font-display font-extrabold text-[11px] tracking-wide shadow-md">
                            START
                          </div>
                        )}

                        <button
                          onClick={() => onStartLesson(day.id, task)}
                          className={`btn-3d group relative w-18 h-18 rounded-full flex items-center justify-center border-b-[6px] transition-all duration-200 hover:scale-110 hover:-translate-y-1 cursor-pointer ${
                            task.completed
                              ? 'bg-emerald-500 border-emerald-700 text-white shadow-md shadow-emerald-500/25 hover:shadow-emerald-500/45'
                              : isCurrent
                              ? `${biome.activeNode} text-white ring-8 shadow-lg hover:shadow-xl`
                              : darkMode
                              ? 'bg-slate-800 border-slate-950 text-slate-200 hover:bg-indigo-600 hover:border-indigo-800 hover:text-white'
                              : 'bg-white border-stone-300 text-slate-600 hover:bg-indigo-600 hover:border-indigo-800 hover:text-white shadow-sm hover:shadow-lg'
                          }`}
                        >
                          <Icon
                            className={`w-7 h-7 transition-transform duration-200 group-hover:scale-110 ${
                              task.completed ? 'stroke-[3]' : ''
                            }`}
                          />
                        </button>

                        <button
                          onClick={() => onStartLesson(day.id, task)}
                          className="mt-2 px-3 py-1.5 rounded-xl bg-white/95 dark:bg-slate-900/95 hover:border-indigo-400 backdrop-blur-xs border border-stone-200/90 dark:border-slate-700/80 text-center max-w-[195px] shadow-xs transition-all hover:scale-105 cursor-pointer"
                        >
                          <div className="text-[11px] font-extrabold leading-tight truncate">
                            {task.title}
                          </div>
                          <div className="text-[10px] font-semibold text-slate-400 mt-0.5">
                            {task.durationMinutes} min • {task.type === 'flashcards' ? 'Cards' : 'Quiz'}
                          </div>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {/* Final Boss Exam 3D Trophy */}
          <div className="flex flex-col items-center pt-2">
            <button
              onClick={onStartBossExam}
              className="btn-3d w-24 h-24 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 border-b-[6px] border-amber-700 text-white flex items-center justify-center shadow-xl shadow-amber-500/25 hover:scale-105 transition-transform"
            >
              <img
                src={BIOME_3D_LOGOS.trophy}
                alt="Final Boss Trophy"
                className="w-14 h-14 object-contain drop-shadow-md"
              />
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

      {/* RIGHT: Living Voxa Companion & Saved Notes Drawer */}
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

        {/* Weak Spots Card */}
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
                      onClick={() => onDeleteMaterial(mat.id)}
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
  );
};
