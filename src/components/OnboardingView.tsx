import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  ChevronDown,
  FileUp,
  FolderOpen,
  Minus,
  Plus,
  SlidersHorizontal,
  Sparkles,
  UploadCloud,
  Zap,
} from 'lucide-react';
import { resolveCourseLogo } from '../data/courseLogos';
import { EXAM_PACKS, type ExamPack } from '../data/examPacks';
import {
  getRecommendedVoiceForLanguage,
  TUTOR_ATTITUDES,
  TUTOR_LANGUAGES,
} from '../data/tutorAttitudes';
import {
  analyzeStudyMaterial,
  fetchYoutubeLectureNotes,
  generateQuizQuestions,
  generateStudyPlan,
  scanPhotoNotes,
} from '../services/aiService';
import { extractTextFromFile } from '../services/fileParser';
import type {
  AppSettings,
  Flashcard,
  QuizQuestion,
  StudyMaterial,
  StudyPlan,
  TutorAttitudeId,
  TutorLanguageId,
} from '../types';
import { Loading3DOverlay } from './Loading3DOverlay';
import { VoxaMascot } from './VoxaMascot';
import { WissenLogo } from './WissenLogo';

interface OnboardingViewProps {
  settings: AppSettings;
  savedCourses?: StudyPlan[];
  canCancel?: boolean;
  onCancel?: () => void;
  onSwitchCourse?: (courseId: string) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onComplete: (result: {
    plan?: StudyPlan;
    questions?: QuizQuestion[];
    flashcards?: Flashcard[];
    material?: StudyMaterial;
  }) => void;
}

export const OnboardingView: React.FC<OnboardingViewProps> = ({
  settings,
  savedCourses = [],
  canCancel,
  onCancel,
  onSwitchCourse,
  onUpdateSettings,
  onComplete,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const [topic, setTopic] = useState('');
  const [dragging, setDragging] = useState(false);
  const [attitude, setAttitude] = useState<TutorAttitudeId>(
    settings.tutorAttitude || 'encouraging'
  );
  const [language, setLanguage] = useState<TutorLanguageId>(
    settings.tutorLanguage || 'english'
  );
  const [customAttitude, setCustomAttitude] = useState(
    settings.customAttitude || ''
  );
  const [uploadedFile, setUploadedFile] = useState<{
    title: string;
    fileName: string;
    fileType: 'pdf' | 'txt' | 'md';
    text: string;
  } | null>(null);
  const [loadingStep, setLoadingStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [packQuery, setPackQuery] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');

  // Journey Structure Customization (full user liberty)
  const [unitCount, setUnitCount] = useState(5);
  const [tasksPerUnit, setTasksPerUnit] = useState(3);
  const [questionsPerQuiz, setQuestionsPerQuiz] = useState(5);
  const [examDate, setExamDate] = useState(() =>
    new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10)
  );
  const [targetScore, setTargetScore] = useState('90%+');
  const [dailyMinutes, setDailyMinutes] = useState(30);
  const [showUnitTopics, setShowUnitTopics] = useState(false);
  const [customUnitTopics, setCustomUnitTopics] = useState<string[]>(
    Array(5).fill('')
  );

  const updateUnitCount = (next: number) => {
    const clamped = Math.max(1, Math.min(12, Math.round(next || 1)));
    setUnitCount(clamped);
    setCustomUnitTopics((prev) => {
      if (prev.length === clamped) return prev;
      if (prev.length < clamped) {
        return [...prev, ...Array(clamped - prev.length).fill('')];
      }
      return prev.slice(0, clamped);
    });
  };

  const handleFileObject = async (file: File) => {
    setError(null);
    if (file.type.startsWith('image/')) {
      setLoadingStep('Scanning your photo with Gemini 3 Vision...');
      try {
        const scanned = await scanPhotoNotes(file);
        setUploadedFile({
          title: scanned.title,
          fileName: file.name,
          fileType: 'txt',
          text: scanned.content,
        });
        setTopic(scanned.title);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Could not scan that photo.'
        );
      } finally {
        setLoadingStep(null);
      }
      return;
    }

    setLoadingStep('Extracting text from your file...');
    try {
      const { text, fileType } = await extractTextFromFile(file);
      const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      setUploadedFile({ title: cleanTitle, fileName: file.name, fileType, text });
      if (!topic.trim()) setTopic(cleanTitle);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that file.');
    } finally {
      setLoadingStep(null);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFileObject(file);
  };

  const handleLoadInstantPack = (pack: ExamPack) => {
    const patch: Partial<AppSettings> = {
      tutorAttitude: attitude,
      tutorLanguage: language,
      voxaVoice: getRecommendedVoiceForLanguage(language, settings.voxaVoice),
      customAttitude: customAttitude.trim(),
      activeExam: pack.plan.examName,
      hasOnboarded: true,
    };
    onUpdateSettings(patch);
    onComplete({
      plan: pack.plan,
      questions: pack.questions.map((q) => ({ ...q, courseId: pack.plan.id })),
      flashcards: pack.flashcards.map((c) => ({ ...c, courseId: pack.plan.id })),
    });
  };

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalTopic = topic.trim() || uploadedFile?.title || '';
    if (!finalTopic) {
      setError('Drop a PDF/photo, pick an Exam Pack, or type a subject!');
      return;
    }

    setError(null);
    const updatedSettings: AppSettings = {
      ...settings,
      tutorAttitude: attitude,
      tutorLanguage: language,
      voxaVoice: getRecommendedVoiceForLanguage(language, settings.voxaVoice),
      customAttitude: customAttitude.trim(),
      activeExam: finalTopic,
      hasOnboarded: true,
    };
    onUpdateSettings(updatedSettings);

    try {
      let savedMaterial: StudyMaterial | undefined;
      if (uploadedFile) {
        setLoadingStep('Summarizing your notes with AI...');
        const analysis = await analyzeStudyMaterial({
          settings: updatedSettings,
          title: uploadedFile.title,
          content: uploadedFile.text,
        });
        savedMaterial = {
          id: `mat-${Date.now()}`,
          title: uploadedFile.title,
          fileName: uploadedFile.fileName,
          fileType: uploadedFile.fileType,
          content: uploadedFile.text,
          wordCount: uploadedFile.text.split(/\s+/).filter(Boolean).length,
          summary: analysis.data.summary,
          keyTopics: analysis.data.keyTopics,
          uploadedAt: new Date().toISOString(),
        };
      }

      setLoadingStep(`Creating your ${unitCount}-unit ${finalTopic} biome map...`);
      const safeExamDate =
        examDate ||
        new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10);

      const cleanedUnitTopics = customUnitTopics.slice(0, unitCount);
      const firstCustomTopic = cleanedUnitTopics[0]?.trim() || finalTopic;

      const [planRes, quizRes] = await Promise.all([
        generateStudyPlan({
          settings: updatedSettings,
          examName: finalTopic,
          targetScore: targetScore.trim() || '90%+',
          examDate: safeExamDate,
          dailyMinutes,
          materialContext: uploadedFile?.text,
          unitCount,
          tasksPerUnit,
          questionsPerQuiz,
          customUnitTopics: cleanedUnitTopics,
        }),
        generateQuizQuestions({
          settings: updatedSettings,
          examName: finalTopic,
          topic: firstCustomTopic,
          difficulty: 'adaptive',
          count: Math.min(10, questionsPerQuiz),
          materialContext: uploadedFile?.text,
        }).catch(() => null),
      ]);

      const finalPlan: StudyPlan = {
        ...planRes.data,
        questionsPerQuiz,
        ...(savedMaterial ? { materialId: savedMaterial.id } : {}),
      };
      const taggedQuestions = quizRes?.data.map((q) => ({
        ...q,
        courseId: finalPlan.id,
      }));

      onComplete({
        plan: finalPlan,
        questions: taggedQuestions,
        material: savedMaterial,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? `Could not build your study roadmap right now: ${err.message}. Please retry or pick an Instant Exam Pack.`
          : 'Could not build your study roadmap right now. Please retry or pick an Instant Exam Pack.'
      );
    } finally {
      setLoadingStep(null);
    }
  };

  const cardClass = settings.darkMode
    ? 'bg-[#131826] border-slate-800/90 shadow-lg shadow-black/25'
    : 'bg-white border-stone-200/90 shadow-sm';

  return (
    <div
      className={`min-h-screen transition-colors ${
        settings.darkMode
          ? 'bg-[#0B0E17] text-slate-100'
          : 'bg-[#FFFBF5] text-slate-900'
      }`}
    >
      {loadingStep && (
        <Loading3DOverlay
          title={loadingStep}
          attitude={attitude}
          darkMode={settings.darkMode}
        />
      )}

      {/* Top Studio Header — Full-Width Responsive */}
      <header className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <WissenLogo className="w-9 h-9 rounded-xl shadow-sm" />
          <div>
            <div className="font-display font-extrabold text-lg leading-none">
              Wissen Studio
            </div>
            <div className="text-[11px] font-semibold text-slate-400">
              Create a Biome Journey from any PDF, Photo, or Topic
            </div>
          </div>
        </div>

        {canCancel && onCancel && (
          <button
            onClick={onCancel}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors ${
              settings.darkMode
                ? 'bg-[#131826] border-slate-800 text-slate-300 hover:bg-slate-800'
                : 'bg-white border-stone-200 text-slate-600 hover:bg-stone-100'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Journey
          </button>
        )}
      </header>

      {/* Full-Width Responsive 2-Column Studio Grid */}
      <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 pb-8 grid grid-cols-1 lg:grid-cols-12 gap-5 xl:gap-7 items-start">
        {/* LEFT COLUMN (8 cols): Drag-Drop Upload + Custom Topic + Intuitive Structure Setup */}
        <form
          onSubmit={handleStart}
          className={`lg:col-span-8 rounded-3xl border-2 p-5 sm:p-6 space-y-4 ${cardClass}`}
        >
          <div className="flex items-center gap-3.5">
            <VoxaMascot mood="happy" attitude={attitude} size="sm" />
            <div>
              <h1 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight leading-snug">
                Drop your material or pick a topic
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                PDFs, lecture slides, handwritten notebook photos, or just type any subject!
              </p>
            </div>
          </div>

          {/* Interactive Drag-and-Drop Zone (Compact so full studio fits on screen) */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`rounded-2xl border-2 border-dashed p-4 sm:p-5 text-center transition-all ${
              dragging
                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/15 scale-[1.01]'
                : uploadedFile
                ? 'border-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30'
                : settings.darkMode
                ? 'border-slate-700 bg-slate-800/40 hover:border-indigo-500/70'
                : 'border-stone-300 bg-stone-50/80 hover:border-indigo-400'
            }`}
          >
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.docx,.pptx,.txt,.md"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFileObject(f);
                if (fileRef.current) fileRef.current.value = '';
              }}
              className="hidden"
            />
            <input
              ref={photoRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFileObject(f);
                if (photoRef.current) photoRef.current.value = '';
              }}
              className="hidden"
            />

            {uploadedFile ? (
              <div className="space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                <div className="text-sm font-extrabold truncate max-w-md mx-auto">
                  📄 {uploadedFile.fileName}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {uploadedFile.text.split(/\s+/).filter(Boolean).length.toLocaleString()} words extracted • Ready to build!
                </div>
                <button
                  type="button"
                  onClick={() => setUploadedFile(null)}
                  className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline"
                >
                  Remove file
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto">
                  <UploadCloud className="w-6 h-6" />
                </div>
                <div>
                  <div className="font-display font-bold text-sm">
                    Drag &amp; drop PDF, PowerPoint, Word, or Photo
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Supports PDF, PPTX slides, DOCX handouts, TXT/MD, or textbook photos
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="btn-3d px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border-2 border-b-3 border-stone-200 dark:border-slate-700 text-xs font-extrabold flex items-center gap-1.5 hover:border-indigo-400"
                  >
                    <FileUp className="w-3.5 h-3.5 text-indigo-500" />
                    Browse PDF / PPTX / DOCX
                  </button>
                  <button
                    type="button"
                    onClick={() => photoRef.current?.click()}
                    className="btn-3d px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border-2 border-b-3 border-stone-200 dark:border-slate-700 text-xs font-extrabold flex items-center gap-1.5 hover:border-indigo-400"
                  >
                    <Camera className="w-3.5 h-3.5 text-violet-500" />
                    Snap Photo (Gemini Vision)
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* YouTube Lecture URL Importer */}
          {!uploadedFile && (
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="Or paste a YouTube lecture link (e.g., https://youtu.be/...)"
                className={`flex-1 px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  settings.darkMode
                    ? 'bg-slate-900 border-slate-700 text-white placeholder-slate-500'
                    : 'bg-stone-50 border-stone-200 text-slate-900 placeholder-slate-400'
                }`}
              />
              <button
                type="button"
                disabled={!youtubeUrl.trim() || Boolean(loadingStep)}
                onClick={async () => {
                  setError(null);
                  setLoadingStep('Importing YouTube lecture transcript...');
                  try {
                    const yt = await fetchYoutubeLectureNotes(youtubeUrl);
                    setUploadedFile({
                      title: yt.title,
                      fileName: `YouTube: ${yt.title}`,
                      fileType: 'txt',
                      text: yt.content,
                    });
                    if (!topic.trim()) setTopic(yt.title);
                    setYoutubeUrl('');
                  } catch (err) {
                    setError(
                      err instanceof Error
                        ? err.message
                        : 'Could not load YouTube transcript.'
                    );
                  } finally {
                    setLoadingStep(null);
                  }
                }}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-extrabold shrink-0"
              >
                Import YouTube
              </button>
            </div>
          )}

          {/* Topic Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Subject / Course Title
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Developmental Zoology, NCLEX, Calculus, Constitutional Law..."
              className={`w-full px-4 py-3.5 rounded-2xl border-2 text-sm font-semibold focus:outline-none focus:border-indigo-500 transition-colors ${
                settings.darkMode
                  ? 'bg-[#1B2236]/80 border-slate-700/80 text-white placeholder-slate-400'
                  : 'bg-stone-50 border-stone-200 text-slate-900 placeholder-slate-400'
              }`}
            />
          </div>

          {/* Beginner-Friendly Journey Structure Customizer */}
          <div
            className={`rounded-2xl border p-4 space-y-3.5 ${
              settings.darkMode
                ? 'bg-[#0F1422] border-slate-800'
                : 'bg-stone-50/80 border-stone-200/90'
            }`}
          >
            {/* Header + 1-Click Study Pace Presets */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Study Plan Size
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: '⚡ Quick Cram', u: 3, l: 2, q: 5 },
                  { label: '🎯 Balanced', u: 5, l: 3, q: 5 },
                  { label: '🏆 Deep Mastery', u: 8, l: 4, q: 10 },
                ].map((preset) => {
                  const isMatch =
                    unitCount === preset.u &&
                    tasksPerUnit === preset.l &&
                    questionsPerQuiz === preset.q;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        updateUnitCount(preset.u);
                        setTasksPerUnit(preset.l);
                        setQuestionsPerQuiz(preset.q);
                      }}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all ${
                        isMatch
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                          : settings.darkMode
                          ? 'bg-slate-800/80 border-slate-700 text-slate-300 hover:border-indigo-500'
                          : 'bg-white border-stone-200 text-slate-600 hover:border-indigo-300'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3 Clean, Distinct Stepper Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {/* Stepper 1: Units */}
              <div
                className={`rounded-2xl border p-3 flex flex-col justify-between gap-2 ${
                  settings.darkMode
                    ? 'bg-[#131826] border-slate-800'
                    : 'bg-white border-stone-200/90'
                }`}
              >
                <div>
                  <div className="text-xs font-extrabold">Units (Chapters)</div>
                  <div className="text-[10px] text-slate-400">
                    Stages on your map (1–12)
                  </div>
                </div>
                <div className="flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateUnitCount(unitCount - 1)}
                    disabled={unitCount <= 1}
                    aria-label="Decrease units"
                    className={`w-8 h-8 rounded-xl border flex items-center justify-center disabled:opacity-40 transition-colors ${
                      settings.darkMode
                        ? 'bg-slate-800 border-slate-700 hover:border-indigo-500'
                        : 'bg-stone-50 border-stone-200 hover:border-indigo-400'
                    }`}
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={unitCount}
                    onChange={(e) => updateUnitCount(Number(e.target.value))}
                    aria-label="Number of units"
                    className="w-12 text-center font-display font-extrabold text-base bg-transparent focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => updateUnitCount(unitCount + 1)}
                    disabled={unitCount >= 12}
                    aria-label="Increase units"
                    className={`w-8 h-8 rounded-xl border flex items-center justify-center disabled:opacity-40 transition-colors ${
                      settings.darkMode
                        ? 'bg-slate-800 border-slate-700 hover:border-indigo-500'
                        : 'bg-stone-50 border-stone-200 hover:border-indigo-400'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Stepper 2: Lessons per Unit */}
              <div
                className={`rounded-2xl border p-3 flex flex-col justify-between gap-2 ${
                  settings.darkMode
                    ? 'bg-[#131826] border-slate-800'
                    : 'bg-white border-stone-200/90'
                }`}
              >
                <div>
                  <div className="text-xs font-extrabold">Lessons per Unit</div>
                  <div className="text-[10px] text-slate-400">
                    {unitCount * tasksPerUnit} total lessons (1–6 each)
                  </div>
                </div>
                <div className="flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTasksPerUnit((t) => Math.max(1, t - 1))}
                    disabled={tasksPerUnit <= 1}
                    aria-label="Decrease lessons per unit"
                    className={`w-8 h-8 rounded-xl border flex items-center justify-center disabled:opacity-40 transition-colors ${
                      settings.darkMode
                        ? 'bg-slate-800 border-slate-700 hover:border-indigo-500'
                        : 'bg-stone-50 border-stone-200 hover:border-indigo-400'
                    }`}
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={tasksPerUnit}
                    onChange={(e) =>
                      setTasksPerUnit(
                        Math.max(1, Math.min(6, Number(e.target.value) || 1))
                      )
                    }
                    aria-label="Lessons per unit"
                    className="w-12 text-center font-display font-extrabold text-base bg-transparent focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setTasksPerUnit((t) => Math.min(6, t + 1))}
                    disabled={tasksPerUnit >= 6}
                    aria-label="Increase lessons per unit"
                    className={`w-8 h-8 rounded-xl border flex items-center justify-center disabled:opacity-40 transition-colors ${
                      settings.darkMode
                        ? 'bg-slate-800 border-slate-700 hover:border-indigo-500'
                        : 'bg-stone-50 border-stone-200 hover:border-indigo-400'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Stepper 3: Quiz Length */}
              <div
                className={`rounded-2xl border p-3 flex flex-col justify-between gap-2 ${
                  settings.darkMode
                    ? 'bg-[#131826] border-slate-800'
                    : 'bg-white border-stone-200/90'
                }`}
              >
                <div>
                  <div className="text-xs font-extrabold">Quiz Length</div>
                  <div className="text-[10px] text-slate-400">
                    Questions per quiz (3–25)
                  </div>
                </div>
                <div className="flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={() => setQuestionsPerQuiz((q) => Math.max(3, q - 1))}
                    disabled={questionsPerQuiz <= 3}
                    aria-label="Decrease quiz questions"
                    className={`w-8 h-8 rounded-xl border flex items-center justify-center disabled:opacity-40 transition-colors ${
                      settings.darkMode
                        ? 'bg-slate-800 border-slate-700 hover:border-indigo-500'
                        : 'bg-stone-50 border-stone-200 hover:border-indigo-400'
                    }`}
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min={3}
                    max={25}
                    value={questionsPerQuiz}
                    onChange={(e) =>
                      setQuestionsPerQuiz(
                        Math.max(3, Math.min(25, Number(e.target.value) || 5))
                      )
                    }
                    aria-label="Questions per quiz"
                    className="w-12 text-center font-display font-extrabold text-base bg-transparent focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setQuestionsPerQuiz((q) => Math.min(25, q + 1))}
                    disabled={questionsPerQuiz >= 25}
                    aria-label="Increase quiz questions"
                    className={`w-8 h-8 rounded-xl border flex items-center justify-center disabled:opacity-40 transition-colors ${
                      settings.darkMode
                        ? 'bg-slate-800 border-slate-700 hover:border-indigo-500'
                        : 'bg-stone-50 border-stone-200 hover:border-indigo-400'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Exam Date, Target Score & Daily Goal */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div
                className={`rounded-2xl border p-3 ${
                  settings.darkMode
                    ? 'bg-[#131826] border-slate-800'
                    : 'bg-white border-stone-200/90'
                }`}
              >
                <label className="text-[11px] font-extrabold block mb-1">
                  Exam Date
                </label>
                <input
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className={`w-full text-xs font-semibold px-2.5 py-1.5 rounded-xl border focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    settings.darkMode
                      ? 'bg-slate-800 border-slate-700 text-slate-100'
                      : 'bg-stone-50 border-stone-200 text-slate-800'
                  }`}
                />
              </div>

              <div
                className={`rounded-2xl border p-3 ${
                  settings.darkMode
                    ? 'bg-[#131826] border-slate-800'
                    : 'bg-white border-stone-200/90'
                }`}
              >
                <label className="text-[11px] font-extrabold block mb-1">
                  Target Score
                </label>
                <input
                  type="text"
                  value={targetScore}
                  onChange={(e) => setTargetScore(e.target.value)}
                  placeholder="e.g., 90%+ or Topnotcher"
                  className={`w-full text-xs font-semibold px-2.5 py-1.5 rounded-xl border focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    settings.darkMode
                      ? 'bg-slate-800 border-slate-700 text-slate-100'
                      : 'bg-stone-50 border-stone-200 text-slate-800'
                  }`}
                />
              </div>

              <div
                className={`rounded-2xl border p-3 ${
                  settings.darkMode
                    ? 'bg-[#131826] border-slate-800'
                    : 'bg-white border-stone-200/90'
                }`}
              >
                <label className="text-[11px] font-extrabold block mb-1">
                  Daily Study Goal
                </label>
                <select
                  value={dailyMinutes}
                  onChange={(e) => setDailyMinutes(Number(e.target.value))}
                  className={`w-full text-xs font-semibold px-2.5 py-1.5 rounded-xl border focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    settings.darkMode
                      ? 'bg-slate-800 border-slate-700 text-slate-100'
                      : 'bg-stone-50 border-stone-200 text-slate-800'
                  }`}
                >
                  <option value={15}>15 min / day (Light)</option>
                  <option value={30}>30 min / day (Balanced)</option>
                  <option value={45}>45 min / day (Board Prep)</option>
                  <option value={60}>60 min / day (Intensive)</option>
                  <option value={90}>90 min / day (Lock-In)</option>
                </select>
              </div>
            </div>

            {/* Collapsible Per-Unit Specific Topics Drawer */}
            <div className="pt-2 border-t border-stone-200/70 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowUnitTopics((s) => !s)}
                className="w-full flex items-center justify-between text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                <span>
                  Choose specific topic for each unit (optional —{' '}
                  {customUnitTopics.filter((t) => t.trim()).length}/{unitCount} set)
                </span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${
                    showUnitTopics ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showUnitTopics && (
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                  {Array.from({ length: unitCount }, (_, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="text-[11px] font-extrabold text-indigo-500 w-12 shrink-0">
                        Unit {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={customUnitTopics[idx] || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCustomUnitTopics((prev) => {
                            const next = [...prev];
                            next[idx] = val;
                            return next;
                          });
                        }}
                        placeholder="Auto-fill by AI"
                        className={`flex-1 min-w-0 px-3 py-1.5 rounded-xl border text-xs focus:outline-none focus:border-indigo-500 ${
                          settings.darkMode
                            ? 'bg-[#1B2236]/80 border-slate-700/80 text-white placeholder-slate-500'
                            : 'bg-white border-stone-200 text-slate-900 placeholder-slate-400'
                        }`}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Attitude + Language Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Voxa&apos;s Attitude
              </label>
              <select
                value={attitude}
                onChange={(e) => setAttitude(e.target.value as TutorAttitudeId)}
                className={`w-full px-3.5 py-2.5 rounded-xl border-2 text-xs font-bold focus:outline-none focus:border-indigo-500 ${
                  settings.darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-stone-50 border-stone-200 text-slate-800'
                }`}
              >
                {TUTOR_ATTITUDES.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.emoji} {a.label} — {a.shortDesc}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Language / Slang
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as TutorLanguageId)}
                className={`w-full px-3.5 py-2.5 rounded-xl border-2 text-xs font-bold focus:outline-none focus:border-indigo-500 ${
                  settings.darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-stone-50 border-stone-200 text-slate-800'
                }`}
              >
                {TUTOR_LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.emoji} {l.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {attitude === 'custom' && (
            <input
              type="text"
              value={customAttitude}
              onChange={(e) => setCustomAttitude(e.target.value)}
              placeholder="Describe Voxa's custom vibe (e.g., Funny Taglish kuya reviewing for boards)..."
              className={`w-full px-3.5 py-2.5 rounded-xl border-2 text-xs focus:outline-none focus:border-indigo-500 ${
                settings.darkMode
                  ? 'bg-slate-800 border-slate-700 text-white'
                  : 'bg-stone-50 border-stone-200 text-slate-900'
              }`}
            />
          )}

          {error && (
            <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={Boolean(loadingStep)}
            className="btn-3d w-full py-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-display font-extrabold text-base border-b-4 border-indigo-800 flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/25"
          >
            <span>Build My Biome Journey</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </form>

        {/* RIGHT COLUMN (4 cols): 1-Click Instant Exam Packs + Saved Courses */}
        <div className="lg:col-span-4 space-y-4">
          {/* Instant Exam Packs */}
          <div className={`rounded-3xl border-2 p-5 space-y-3.5 ${cardClass}`}>
            <div className="flex items-center justify-between">
              <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                <Zap className="w-4 h-4 fill-current" />
                PRC TOS &amp; Exam Directory
              </div>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                0ms Start
              </span>
            </div>

            <input
              type="search"
              value={packQuery}
              onChange={(e) => setPackQuery(e.target.value)}
              placeholder="Search PNLE, LET, PLE, NMAT, CPALE, CLE..."
              className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                settings.darkMode
                  ? 'bg-slate-900 border-slate-700 text-white placeholder-slate-500'
                  : 'bg-stone-50 border-stone-200 text-slate-900 placeholder-slate-400'
              }`}
            />

            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {EXAM_PACKS.filter((p) => {
                const q = packQuery.trim().toLowerCase();
                if (!q) return true;
                return (
                  p.title.toLowerCase().includes(q) ||
                  p.subtitle.toLowerCase().includes(q) ||
                  p.plan.examName.toLowerCase().includes(q)
                );
              }).map((pack) => (
                <button
                  key={pack.id}
                  type="button"
                  disabled={Boolean(loadingStep)}
                  onClick={() => handleLoadInstantPack(pack)}
                  className={`btn-3d w-full p-3.5 rounded-2xl border-2 border-b-4 text-left flex items-center gap-3.5 transition-all ${
                    settings.darkMode
                      ? 'bg-slate-800/70 border-slate-700 hover:border-indigo-500'
                      : 'bg-stone-50/70 border-stone-200 hover:border-indigo-400 hover:bg-indigo-50/30'
                  }`}
                >
                  <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 flex items-center justify-center shrink-0 shadow-2xs p-1.5">
                    <img
                      src={resolveCourseLogo(pack.title).url}
                      alt={pack.title}
                      className="w-9 h-9 object-contain drop-shadow-sm"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-extrabold truncate">
                      {pack.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {pack.subtitle}
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          </div>

          {/* Resume Previous Saved Courses */}
          {savedCourses.length > 0 && onSwitchCourse && (
            <div className={`rounded-3xl border-2 p-5 space-y-3 ${cardClass}`}>
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <FolderOpen className="w-4 h-4 text-indigo-500" />
                Or Resume a Previous Course
              </div>
              <div className="space-y-2">
                {savedCourses.slice(0, 4).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onSwitchCourse(c.id);
                      onCancel?.();
                    }}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                      settings.darkMode
                        ? 'bg-slate-800/50 border-slate-700 hover:border-indigo-500'
                        : 'bg-stone-50 border-stone-200 hover:border-indigo-400'
                    }`}
                  >
                    <span className="text-xs font-bold truncate">{c.examName}</span>
                    <span className="text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400 shrink-0">
                      Open →
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
