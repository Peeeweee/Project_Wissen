import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  BrainCircuit,
  FileText,
  FileUp,
  Layers,
  Loader2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { extractTextFromFile } from '../services/fileParser';
import { analyzeStudyMaterial } from '../services/aiService';
import type { AppSettings, StudyMaterial } from '../types';

interface MaterialsViewProps {
  materials: StudyMaterial[];
  settings: AppSettings;
  darkMode: boolean;
  onAddMaterial: (material: StudyMaterial) => void;
  onDeleteMaterial: (id: string) => void;
  onGenerateQuizFromMaterial: (material: StudyMaterial) => void;
  onGenerateCardsFromMaterial: (material: StudyMaterial) => void;
  onAskTutorFromMaterial: (material: StudyMaterial) => void;
}

export const MaterialsView: React.FC<MaterialsViewProps> = ({
  materials,
  settings,
  darkMode,
  onAddMaterial,
  onDeleteMaterial,
  onGenerateQuizFromMaterial,
  onGenerateCardsFromMaterial,
  onAskTutorFromMaterial,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'upload' | 'paste'>('upload');
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cardClass = darkMode
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200/80 shadow-xs';

  const inputClass = darkMode
    ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500'
    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400';

  const processContent = async (
    title: string,
    fileName: string,
    fileType: 'pdf' | 'txt' | 'md' | 'paste',
    text: string
  ) => {
    setProcessing(true);
    setError(null);
    try {
      const analysis = await analyzeStudyMaterial({
        settings,
        title,
        content: text,
      });

      const wordCount = text.split(/\s+/).filter(Boolean).length;
      onAddMaterial({
        id: `mat-${Date.now()}`,
        title,
        fileName,
        fileType,
        content: text,
        wordCount,
        summary: analysis.data.summary,
        keyTopics: analysis.data.keyTopics,
        uploadedAt: new Date().toISOString(),
      });
      setPasteTitle('');
      setPasteText('');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to analyze study material.'
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessing(true);
    setError(null);
    try {
      const { text, fileType } = await extractTextFromFile(file);
      const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      await processContent(cleanTitle, file.name, fileType, text);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read file.');
      setProcessing(false);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePasteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pasteText.trim()) return;
    const title = pasteTitle.trim() || 'Pasted Study Notes';
    await processContent(title, 'pasted-notes.txt', 'paste', pasteText.trim());
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
          Notes, PDFs & Syllabus Library
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Upload lecture PDFs, markdown notes, or paste your syllabus to auto-generate quizzes, flashcards, and tutor sessions.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Upload / Paste Card */}
      <div className={`rounded-2xl border p-5 sm:p-6 ${cardClass}`}>
        <div className="flex items-center gap-2 mb-5">
          <button
            onClick={() => setMode('upload')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
              mode === 'upload'
                ? 'bg-indigo-600 text-white'
                : darkMode
                ? 'bg-slate-800 text-slate-300'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            Upload PDF / TXT / MD
          </button>
          <button
            onClick={() => setMode('paste')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
              mode === 'paste'
                ? 'bg-indigo-600 text-white'
                : darkMode
                ? 'bg-slate-800 text-slate-300'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            Paste Notes or Syllabus
          </button>
        </div>

        {mode === 'upload' ? (
          <div
            onClick={() => !processing && fileInputRef.current?.click()}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
              darkMode
                ? 'border-slate-700 hover:border-indigo-500 bg-slate-800/40'
                : 'border-slate-300 hover:border-indigo-400 bg-slate-50/70'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
              onChange={handleFileChange}
              className="hidden"
            />
            {processing ? (
              <div className="flex flex-col items-center gap-3">
                <Loader2 className="w-9 h-9 text-indigo-600 animate-spin" />
                <div className="text-sm font-semibold">
                  Extracting text & summarizing with AI...
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <div className="w-12 h-12 rounded-2xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <FileUp className="w-6 h-6" />
                </div>
                <div className="font-display font-bold text-base mt-1">
                  Click to upload a study file
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
                  Supports PDF slides, textbooks, .txt, and .md notes. Parsed securely right in your browser.
                </p>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handlePasteSubmit} className="space-y-3.5">
            <input
              type="text"
              value={pasteTitle}
              onChange={(e) => setPasteTitle(e.target.value)}
              placeholder="Title (e.g., Chapter 4 — Thermodynamics Syllabus)"
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
            />
            <textarea
              rows={5}
              required
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="Paste your lecture notes, syllabus bullet points, or textbook excerpt here..."
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
            />
            <button
              type="submit"
              disabled={processing || !pasteText.trim()}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center gap-2"
            >
              {processing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Analyzing Notes...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Analyze & Save Notes
                </>
              )}
            </button>
          </form>
        )}
      </div>

      {/* Saved Materials List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {materials.map((mat) => (
          <div
            key={mat.id}
            className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${cardClass}`}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-base truncate">
                      {mat.title}
                    </h3>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {mat.fileType.toUpperCase()} • {mat.wordCount.toLocaleString()} words
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => onDeleteMaterial(mat.id)}
                  title="Delete note"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {mat.summary && (
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {mat.summary}
                </p>
              )}

              {mat.keyTopics.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {mat.keyTopics.map((topic) => (
                    <span
                      key={topic}
                      className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                    >
                      {topic}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* One-Click AI Generators */}
            <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap gap-2">
              <button
                onClick={() => onGenerateQuizFromMaterial(mat)}
                className="flex-1 min-w-[110px] px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Quiz Me
              </button>
              <button
                onClick={() => onGenerateCardsFromMaterial(mat)}
                className="flex-1 min-w-[110px] px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Layers className="w-3.5 h-3.5" />
                Flashcards
              </button>
              <button
                onClick={() => onAskTutorFromMaterial(mat)}
                className="px-3 py-2 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 text-violet-700 dark:text-violet-300 text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <BrainCircuit className="w-3.5 h-3.5" />
                Voxa
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
