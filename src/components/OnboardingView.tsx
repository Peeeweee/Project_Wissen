import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  FileUp,
  Loader2,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { EXAM_PACKS, type ExamPack } from '../data/examPacks';
import { TUTOR_ATTITUDES } from '../data/tutorAttitudes';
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
} from '../types';
import { Loading3DOverlay } from './Loading3DOverlay';
import { VoxaMascot } from './VoxaMascot';

interface OnboardingViewProps {
  settings: AppSettings;
  canCancel?: boolean;
  onCancel?: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onComplete: (result: {
    plan?: StudyPlan;
    questions?: QuizQuestion[];
    flashcards?: Flashcard[];
    material?: StudyMaterial;
  }) => void;
}

const POPULAR_SUBJECTS = [
  { emoji: '🧬', label: 'Biology & Physiology' },
  { emoji: '🩺', label: 'Nursing / NCLEX' },
  { emoji: '💻', label: 'Computer Science' },
  { emoji: '📐', label: 'Math & Calculus' },
  { emoji: '⚖️', label: 'Board Licensure Exam' },
  { emoji: '🌍', label: 'World History' },
];

export const OnboardingView: React.FC<OnboardingViewProps> = ({
  settings,
  canCancel,
  onCancel,
  onUpdateSettings,
  onComplete,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const [topic, setTopic] = useState('');
  const [attitude, setAttitude] = useState<TutorAttitudeId>(
    settings.tutorAttitude || 'encouraging'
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

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setLoadingStep('Reading your file...');
    try {
      const { text, fileType } = await extractTextFromFile(file);
      const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      setUploadedFile({ title: cleanTitle, fileName: file.name, fileType, text });
      if (!topic.trim()) setTopic(cleanTitle);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that file.');
    } finally {
      setLoadingStep(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handlePhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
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
      if (photoRef.current) photoRef.current.value = '';
    }
  };

  const handleLoadInstantPack = (pack: ExamPack) => {
    onUpdateSettings({
      tutorAttitude: attitude,
      customAttitude: customAttitude.trim(),
      activeExam: pack.plan.examName,
      hasOnboarded: true,
    });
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
      setError('Pick a subject or type what you want to study!');
      return;
    }

    setError(null);
    const updatedSettings: AppSettings = {
      ...settings,
      tutorAttitude: attitude,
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

      setLoadingStep(`Building your ${finalTopic} journey...`);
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
      // Even if network hiccups, let user right into the app cleanly
      onComplete({});
    } finally {
      setLoadingStep(null);
    }
  };

  return (
    <div
      className={`min-h-screen flex items-center justify-center p-4 sm:p-6 ${
        settings.darkMode
          ? 'bg-[#11131C] text-slate-100'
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

      <div
        className={`w-full max-w-xl rounded-3xl border-2 p-5 sm:p-7 space-y-5 relative shadow-xl overflow-hidden ${
          settings.darkMode
            ? 'bg-slate-900 border-slate-800'
            : 'bg-white border-stone-200/90'
        }`}
      >
        {canCancel && onCancel && (
          <button
            onClick={onCancel}
            aria-label="Close"
            className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:bg-stone-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        {/* Mascot Greeting */}
        <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
          <VoxaMascot
            mood={loadingStep ? 'thinking' : 'happy'}
            attitude={attitude}
            size="lg"
          />
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs font-extrabold">
              <Sparkles className="w-3.5 h-3.5" />
              Wissavox AI Companion
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
              What are we mastering today?
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Type any subject or drop a PDF — I&apos;ll turn it into a step-by-step path and coach you out loud whenever you miss a question.
            </p>
          </div>
        </div>

        <form onSubmit={handleStart} className="space-y-5">
          {/* Step 1: Subject or PDF */}
          <div className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Cell Biology, NCLEX, Python, Physics..."
                className={`flex-1 px-4 py-3.5 rounded-2xl border-2 text-base font-medium focus:outline-none focus:border-indigo-500 transition-colors ${
                  settings.darkMode
                    ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500'
                    : 'bg-stone-50 border-stone-200 text-slate-900 placeholder-slate-400'
                }`}
              />
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.txt,.md"
                onChange={handleFilePick}
                className="hidden"
              />
              <input
                ref={photoRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoPick}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => photoRef.current?.click()}
                title="Snap a photo of notes or textbook"
                className={`px-3.5 py-3.5 rounded-2xl border-2 font-bold text-xs flex items-center gap-1.5 shrink-0 transition-colors ${
                  settings.darkMode
                    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:border-indigo-500'
                    : 'border-stone-200 bg-white text-slate-700 hover:border-indigo-400'
                }`}
              >
                <Camera className="w-4 h-4 text-indigo-500" />
                <span className="hidden sm:inline">Photo</span>
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                title="Upload PDF or Notes"
                className={`px-3.5 py-3.5 rounded-2xl border-2 font-bold text-xs flex items-center gap-1.5 shrink-0 transition-colors ${
                  uploadedFile
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                    : settings.darkMode
                    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:border-indigo-500'
                    : 'border-stone-200 bg-white text-slate-700 hover:border-indigo-400'
                }`}
              >
                {uploadedFile ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <FileUp className="w-4 h-4" />
                )}
                <span className="hidden sm:inline">
                  {uploadedFile ? 'Added' : 'PDF'}
                </span>
              </button>
            </div>

            {uploadedFile && (
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40">
                <span className="truncate">📄 {uploadedFile.fileName}</span>
                <button
                  type="button"
                  onClick={() => setUploadedFile(null)}
                  className="text-xs underline ml-2"
                >
                  Remove
                </button>
              </div>
            )}

            {/* 1-Click Instant Exam Packs (0ms Start!) */}
            <div className="space-y-2 pt-1">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 fill-current" />
                1-Click Instant Exam Packs (Zero Wait!)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {EXAM_PACKS.map((pack) => (
                  <button
                    key={pack.id}
                    type="button"
                    disabled={Boolean(loadingStep)}
                    onClick={() => handleLoadInstantPack(pack)}
                    className={`p-3 rounded-2xl border-2 text-left transition-all hover:scale-[1.01] ${
                      settings.darkMode
                        ? 'bg-slate-800/70 border-slate-700 hover:border-indigo-500'
                        : 'bg-stone-50/80 border-stone-200 hover:border-indigo-400 hover:bg-indigo-50/40'
                    }`}
                  >
                    <div className="text-xs font-extrabold flex items-center gap-1.5">
                      <span>{pack.emoji}</span>
                      <span>{pack.title}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {pack.subtitle}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Step 2: Pick Voxa's Attitude */}
          <div className="space-y-2">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              How should Voxa talk to you?
            </div>
            <div className="flex flex-wrap gap-2">
              {TUTOR_ATTITUDES.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setAttitude(a.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border-2 transition-all ${
                    attitude === a.id
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200'
                      : settings.darkMode
                      ? 'border-slate-800 bg-slate-800/50 text-slate-300 hover:border-slate-700'
                      : 'border-stone-200 bg-white text-slate-700 hover:border-stone-300'
                  }`}
                >
                  {a.emoji} {a.label}
                </button>
              ))}
            </div>
            {attitude === 'custom' && (
              <input
                type="text"
                value={customAttitude}
                onChange={(e) => setCustomAttitude(e.target.value)}
                placeholder="e.g., Talk in friendly Taglish like an encouraging kuya/ate..."
                className={`w-full px-3.5 py-2.5 rounded-xl border-2 text-xs focus:outline-none focus:border-indigo-500 ${
                  settings.darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-stone-50 border-stone-200 text-slate-900'
                }`}
              />
            )}
          </div>

          {error && (
            <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          {/* Giant Tactile 3D CTA */}
          <button
            type="submit"
            disabled={Boolean(loadingStep)}
            className="btn-3d w-full py-3.5 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-70 text-white font-display font-extrabold text-base border-b-4 border-indigo-800 flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20"
          >
            {loadingStep ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                <span className="truncate">Building your journey...</span>
              </>
            ) : (
              <>
                <span>Build My Journey</span>
                <ArrowRight className="w-5 h-5 shrink-0" />
              </>
            )}
          </button>

          {!canCancel && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => {
                  onUpdateSettings({
                    tutorAttitude: attitude,
                    customAttitude: customAttitude.trim(),
                    hasOnboarded: true,
                  });
                  onComplete({});
                }}
                className="text-xs font-semibold text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
              >
                Or explore the starter Biology course first →
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
