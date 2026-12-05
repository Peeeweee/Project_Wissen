import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  FileUp,
  FolderOpen,
  Sparkles,
  UploadCloud,
  Zap,
} from 'lucide-react';
import { resolveCourseLogo } from '../data/courseLogos';
import { EXAM_PACKS, type ExamPack } from '../data/examPacks';
import { TUTOR_ATTITUDES, TUTOR_LANGUAGES } from '../data/tutorAttitudes';
import {
  analyzeStudyMaterial,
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
      customAttitude: customAttitude.trim(),
      activeExam: pack.plan.examName,
      hasOnboarded: true,
    };
    if (
      (language === 'taglish' || language === 'tagalog' || language === 'conyo') &&
      settings.voxaVoice !== 'Blessica' &&
      settings.voxaVoice !== 'Angelo'
    ) {
      patch.voxaVoice = 'Blessica';
    }
    onUpdateSettings(patch);
    onComplete({
      plan: pack.plan,
      questions: pack.questions,
      flashcards: pack.flashcards,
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
      voxaVoice:
        (language === 'taglish' || language === 'tagalog' || language === 'conyo') &&
        settings.voxaVoice !== 'Blessica' &&
        settings.voxaVoice !== 'Angelo'
          ? 'Blessica'
          : settings.voxaVoice,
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

      setLoadingStep(`Creating your ${finalTopic} biome map...`);
      const examDate = new Date(Date.now() + 14 * 86400000)
        .toISOString()
        .slice(0, 10);

      const [planRes, quizRes] = await Promise.all([
        generateStudyPlan({
          settings: updatedSettings,
          examName: finalTopic,
          targetScore: '90%+',
          examDate,
          dailyMinutes: 30,
          materialContext: uploadedFile?.text,
        }),
        generateQuizQuestions({
          settings: updatedSettings,
          examName: finalTopic,
          topic: finalTopic,
          difficulty: 'adaptive',
          count: 5,
          materialContext: uploadedFile?.text,
        }).catch(() => null),
      ]);

      onComplete({
        plan: planRes.data,
        questions: quizRes?.data,
        material: savedMaterial,
      });
    } catch {
      onComplete({});
    } finally {
      setLoadingStep(null);
    }
  };

  const cardClass = settings.darkMode
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-stone-200/90 shadow-sm';

  return (
    <div
      className={`min-h-screen transition-colors ${
        settings.darkMode
          ? 'bg-[#0E1019] text-slate-100'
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

      {/* Top Studio Header */}
      <header className="max-w-5xl mx-auto px-5 pt-6 pb-2 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 border-b-2 border-indigo-800 flex items-center justify-center text-white">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="font-display font-extrabold text-lg leading-none">
              Wissavox Studio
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
                ? 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                : 'bg-white border-stone-200 text-slate-600 hover:bg-stone-100'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Journey
          </button>
        )}
      </header>

      {/* Spacious 2-Column Studio Grid */}
      <main className="max-w-5xl mx-auto px-5 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (7 cols): Drag-Drop Upload + Custom Topic + Voxa Setup */}
        <form
          onSubmit={handleStart}
          className={`lg:col-span-7 rounded-3xl border-2 p-6 sm:p-7 space-y-6 ${cardClass}`}
        >
          <div className="flex items-center gap-4">
            <VoxaMascot mood="happy" attitude={attitude} size="md" />
            <div>
              <h1 className="font-display font-extrabold text-2xl tracking-tight">
                Drop your material or pick a topic
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                PDFs, lecture slides, handwritten notebook photos, or just type any subject!
              </p>
            </div>
          </div>

          {/* Interactive Drag-and-Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`rounded-2xl border-2 border-dashed p-6 text-center transition-all ${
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
              accept=".pdf,.txt,.md"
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
                    Drag &amp; drop your PDF or Photo here
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Supports PDF, TXT, Markdown, or photos of textbook/handwritten notes
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="btn-3d px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border-2 border-b-3 border-stone-200 dark:border-slate-700 text-xs font-extrabold flex items-center gap-1.5 hover:border-indigo-400"
                  >
                    <FileUp className="w-3.5 h-3.5 text-indigo-500" />
                    Browse PDF / Notes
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
                  ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500'
                  : 'bg-stone-50 border-stone-200 text-slate-900 placeholder-slate-400'
              }`}
            />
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

        {/* RIGHT COLUMN (5 cols): 1-Click Instant Exam Packs + Saved Courses */}
        <div className="lg:col-span-5 space-y-5">
          {/* Instant Exam Packs */}
          <div className={`rounded-3xl border-2 p-5 space-y-3.5 ${cardClass}`}>
            <div className="flex items-center justify-between">
              <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                <Zap className="w-4 h-4 fill-current" />
                1-Click Instant Exam Packs
              </div>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                0ms Start
              </span>
            </div>

            <div className="space-y-2.5">
              {EXAM_PACKS.map((pack) => (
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
