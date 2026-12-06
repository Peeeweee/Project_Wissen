import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BrainCircuit,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  FileUp,
  Filter,
  Gamepad2,
  Headphones,
  Layers,
  Lightbulb,
  Loader2,
  Pencil,
  Plus,
  RotateCw,
  Search,
  Share2,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { resolveCourseLogo } from '../data/courseLogos';
import {
  exportFlashcardsToAnkiTsv,
  exportFlashcardsToCsv,
} from '../services/exportService';
import { createShareableDeckLink } from '../services/shareService';
import { applySm2Rating } from '../store/useWissenStore';
import { TUTOR_LANGUAGES } from '../data/tutorAttitudes';
import {
  generateFlashcards,
  type FlashcardDepth,
  type FlashcardDifficulty,
  type FlashcardStyle,
} from '../services/aiService';
import {
  importStudyFileToFlashcards,
  type ImportedDeckResult,
} from '../services/quizImporter';
import { CommuteAudioMode } from './CommuteAudioMode';
import { ConfirmActionModal } from './ConfirmActionModal';
import { GamifiedArena } from './GamifiedArena';
import { RichContent } from './RichContent';
import type {
  AppSettings,
  Flashcard,
  StudyMaterial,
  StudyPlan,
  TutorLanguageId,
} from '../types';

const CARD_STYLE_OPTIONS: Array<{
  id: FlashcardStyle;
  label: string;
  desc: string;
}> = [
  { id: 'qa', label: 'Active Recall Q&A', desc: 'Question → Direct answer' },
  { id: 'term-def', label: 'Term & Definition', desc: 'Key terms & concepts' },
  { id: 'cloze', label: 'Cloze (Fill-in-Blank)', desc: 'Sentence with ____ blank' },
  { id: 'scenario', label: 'Exam Scenario', desc: 'Mini-case & reasoning' },
  { id: 'compare', label: 'Compare & Contrast', desc: 'X vs Y distinctions' },
];

const COUNT_PRESETS = [5, 10, 15, 20, 30];

interface FlashcardsViewProps {
  flashcards: Flashcard[];
  dueFlashcards: Flashcard[];
  settings: AppSettings;
  examName: string;
  activeCourseId?: string;
  savedCourses?: StudyPlan[];
  onSwitchCourse?: (courseId: string) => void;
  materials: StudyMaterial[];
  initialMaterialId?: string;
  darkMode: boolean;
  onAddFlashcards: (cards: Flashcard[]) => void;
  onRateFlashcard: (id: string, rating: 'again' | 'hard' | 'good' | 'easy') => void;
  onDeleteFlashcard: (id: string) => void;
  onUpdateFlashcard?: (
    id: string,
    patch: Partial<Pick<Flashcard, 'topic' | 'front' | 'back' | 'mnemonic'>>
  ) => void;
  onAskVoxaCard?: (prompt: string) => void;
  onClearInitialIntent: () => void;
}

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  flashcards,
  dueFlashcards,
  settings,
  examName,
  activeCourseId,
  savedCourses = [],
  onSwitchCourse,
  materials,
  initialMaterialId,
  darkMode,
  onAddFlashcards,
  onRateFlashcard,
  onDeleteFlashcard,
  onUpdateFlashcard,
  onAskVoxaCard,
  onClearInitialIntent,
}) => {
  const [subTab, setSubTab] = useState<'review' | 'mc' | 'game' | 'commute' | 'browse'>('review');
  const [flipped, setFlipped] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [sessionReviewed, setSessionReviewed] = useState(0);

  // Smart File / Quiz PDF / OCR Importer state
  const importFileRef = React.useRef<HTMLInputElement>(null);
  const importPhotoRef = React.useRef<HTMLInputElement>(null);
  const [showImporter, setShowImporter] = useState(false);
  const [importingFile, setImportingFile] = useState(false);
  const [importPreview, setImportPreview] = useState<ImportedDeckResult | null>(null);
  const [importDragging, setImportDragging] = useState(false);

  // Course, Topic & Search Filters
  const [courseFilter, setCourseFilter] = useState<string>('ALL');
  const [topicFilter, setTopicFilter] = useState<string>('ALL');
  const [browseSearch, setBrowseSearch] = useState('');
  const [openMenu, setOpenMenu] = useState<'course' | 'topic' | null>(null);
  const toolbarMenusRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onDocClick = (e: MouseEvent) => {
      if (
        toolbarMenusRef.current &&
        !toolbarMenusRef.current.contains(e.target as Node)
      ) {
        setOpenMenu(null);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onEsc);
    };
  }, [openMenu]);

  // Inline card editing & confirmation state
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [editTopic, setEditTopic] = useState('');
  const [editFront, setEditFront] = useState('');
  const [editBack, setEditBack] = useState('');
  const [editMnemonic, setEditMnemonic] = useState('');
  const [pendingSaveCardId, setPendingSaveCardId] = useState<string | null>(null);
  const [pendingDeleteCard, setPendingDeleteCard] = useState<Flashcard | null>(null);

  // Multiple-Choice Flashcard Quiz state
  const [mcIdx, setMcIdx] = useState(0);
  const [mcSelected, setMcSelected] = useState<number | null>(null);
  const [mcStreak, setMcStreak] = useState(0);
  const [mcCorrectTotal, setMcCorrectTotal] = useState(0);
  const [mcShuffleSeed, setMcShuffleSeed] = useState(0);
  const [showGenerator, setShowGenerator] = useState(false);
  const [showManualAdd, setShowManualAdd] = useState(false);

  // Generator state (full user liberty)
  const [genTopic, setGenTopic] = useState('');
  const [genCount, setGenCount] = useState(10);
  const [genMaterialId, setGenMaterialId] = useState(initialMaterialId || '');
  const [genPastedNotes, setGenPastedNotes] = useState('');
  const [genStyle, setGenStyle] = useState<FlashcardStyle>('qa');
  const [genDifficulty, setGenDifficulty] = useState<FlashcardDifficulty>('adaptive');
  const [genDepth, setGenDepth] = useState<FlashcardDepth>('concise');
  const [genIncludeMnemonics, setGenIncludeMnemonics] = useState(true);
  const [genLanguage, setGenLanguage] = useState<TutorLanguageId>(
    settings.tutorLanguage || 'english'
  );
  const [genCustomInstructions, setGenCustomInstructions] = useState('');
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Manual card state
  const [manualTopic, setManualTopic] = useState(examName);
  const [manualFront, setManualFront] = useState('');
  const [manualBack, setManualBack] = useState('');
  const [manualMnemonic, setManualMnemonic] = useState('');

  useEffect(() => {
    if (initialMaterialId) {
      setGenMaterialId(initialMaterialId);
      const mat = materials.find((m) => m.id === initialMaterialId);
      if (mat) setGenTopic(mat.title);
      setShowGenerator(true);
      onClearInitialIntent();
    }
  }, [initialMaterialId, materials, onClearInitialIntent]);

  // Helper to check whether a flashcard belongs to a given course
  const cardMatchesCourse = React.useCallback(
    (card: Flashcard, courseId: string) => {
      if (courseId === 'ALL') return true;
      if (card.courseId) return card.courseId === courseId;
      const course = savedCourses.find((c) => c.id === courseId);
      if (!course) return false;
      const topicLower = card.topic.trim().toLowerCase();
      const courseNameLower = course.examName.toLowerCase();
      if (
        courseNameLower.includes(topicLower) ||
        topicLower.includes(courseNameLower)
      ) {
        return true;
      }
      return course.days.some(
        (d) =>
          d.focusTopic.toLowerCase().includes(topicLower) ||
          d.tasks.some((t) => t.topic.toLowerCase().includes(topicLower))
      );
    },
    [savedCourses]
  );

  const courseScopedFlashcards = useMemo(
    () => flashcards.filter((c) => cardMatchesCourse(c, courseFilter)),
    [flashcards, courseFilter, cardMatchesCourse]
  );

  const courseScopedDueFlashcards = useMemo(
    () => dueFlashcards.filter((c) => cardMatchesCourse(c, courseFilter)),
    [dueFlashcards, courseFilter, cardMatchesCourse]
  );

  // Unique topics for deck filtering (scoped to selected course)
  const uniqueTopics = useMemo(() => {
    const set = new Set<string>();
    courseScopedFlashcards.forEach((c) => {
      if (c.topic?.trim()) set.add(c.topic.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [courseScopedFlashcards]);

  const filteredFlashcards = useMemo(() => {
    return courseScopedFlashcards.filter((c) => {
      if (topicFilter !== 'ALL' && c.topic.trim() !== topicFilter) return false;
      return true;
    });
  }, [courseScopedFlashcards, topicFilter]);

  const filteredDueFlashcards = useMemo(() => {
    return courseScopedDueFlashcards.filter((c) => {
      if (topicFilter !== 'ALL' && c.topic.trim() !== topicFilter) return false;
      return true;
    });
  }, [courseScopedDueFlashcards, topicFilter]);

  const selectedCourseObj = useMemo(
    () => savedCourses.find((c) => c.id === courseFilter) || null,
    [savedCourses, courseFilter]
  );

  const handleSelectCourseSource = (courseId: string) => {
    setCourseFilter(courseId);
    setTopicFilter('ALL');
    setMcIdx(0);
    setMcSelected(null);
    setFlipped(false);
    if (courseId !== 'ALL') {
      onSwitchCourse?.(courseId);
      const targetCourse = savedCourses.find((c) => c.id === courseId);
      if (targetCourse) {
        setGenTopic(targetCourse.examName);
        if (targetCourse.materialId) {
          setGenMaterialId(targetCourse.materialId);
        } else {
          setGenMaterialId('');
        }
      }
    }
  };

  const browseCards = useMemo(() => {
    const q = browseSearch.trim().toLowerCase();
    if (!q) return filteredFlashcards;
    return filteredFlashcards.filter(
      (c) =>
        c.front.toLowerCase().includes(q) ||
        c.back.toLowerCase().includes(q) ||
        c.topic.toLowerCase().includes(q) ||
        (c.mnemonic && c.mnemonic.toLowerCase().includes(q))
    );
  }, [filteredFlashcards, browseSearch]);

  const cardClass = darkMode
    ? 'bg-[#131826] border-slate-800/90 shadow-lg shadow-black/20'
    : 'bg-white border-slate-200/80 shadow-xs';

  const inputClass = darkMode
    ? 'bg-[#1B2236]/80 border-slate-700/80 text-slate-100 placeholder-slate-400'
    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400';

  const activeCard = filteredDueFlashcards[0];

  // Ordered or shuffled list for Multiple Choice mode
  const mcOrderedCards = useMemo(() => {
    if (mcShuffleSeed === 0) return filteredFlashcards;
    // Deterministic Fisher-Yates shuffle seeded by mcShuffleSeed
    const arr = [...filteredFlashcards];
    let seed = mcShuffleSeed * 9301 + 49297;
    for (let i = arr.length - 1; i > 0; i--) {
      seed = (seed * 9301 + 49297) % 233280;
      const j = Math.floor((seed / 233280) * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }, [filteredFlashcards, mcShuffleSeed]);

  // Build deterministic 4-option multiple choice choices for the current MC card
  const mcCard =
    mcOrderedCards.length > 0
      ? mcOrderedCards[mcIdx % mcOrderedCards.length]
      : undefined;
  const mcOptions = useMemo(() => {
    if (!mcCard) return [];
    // Use real A/B/C/D options when imported from a Quiz PDF!
    if (
      Array.isArray(mcCard.choices) &&
      mcCard.choices.length >= 2 &&
      typeof mcCard.correctChoiceIndex === 'number' &&
      mcCard.correctChoiceIndex >= 0 &&
      mcCard.correctChoiceIndex < mcCard.choices.length
    ) {
      const mapped = mcCard.choices.map((text, idx) => ({
        text,
        isCorrect: idx === mcCard.correctChoiceIndex,
      }));
      if (mcShuffleSeed > 0) {
        return [...mapped].sort(
          (a, b) =>
            ((a.text.length * 11 + (mcIdx + mcShuffleSeed) * 17) % 23) -
            ((b.text.length * 11 + (mcIdx + mcShuffleSeed) * 17) % 23)
        );
      }
      return mapped;
    }

    // Scope distractors strictly to the active course/topic deck so unrelated subjects never leak in
    const otherBacks = Array.from(
      new Set(
        filteredFlashcards
          .filter(
            (c) =>
              c.id !== mcCard.id &&
              c.back.trim().toLowerCase() !== mcCard.back.trim().toLowerCase()
          )
          .map((c) => c.back.trim())
      )
    );
    const distractors = otherBacks.slice(0, 3);
    const combined = [
      { text: mcCard.back, isCorrect: true },
      ...distractors.map((t) => ({ text: t, isCorrect: false })),
    ];
    // Deterministic shuffle per card index so options don't jump on re-render
    return combined.sort(
      (a, b) =>
        ((a.text.length * 7 + (mcIdx + mcShuffleSeed) * 13) % 19) -
        ((b.text.length * 7 + (mcIdx + mcShuffleSeed) * 13) % 19)
    );
  }, [mcCard, filteredFlashcards, mcIdx, mcShuffleSeed]);

  // Keyboard shortcuts in Review mode: Space to flip, 1-4 to rate
  useEffect(() => {
    if (subTab !== 'review' || !activeCard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (flipped) {
        if (e.key === '1') handleRate('again');
        else if (e.key === '2') handleRate('hard');
        else if (e.key === '3') handleRate('good');
        else if (e.key === '4') handleRate('easy');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subTab, activeCard, flipped]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const clampedCount = Math.max(1, Math.min(50, Number(genCount) || 5));
    setGenCount(clampedCount);
    setGenerating(true);
    setError(null);
    setNotice(null);
    try {
      const mat =
        genMaterialId && genMaterialId !== '__paste__'
          ? materials.find((m) => m.id === genMaterialId)
          : undefined;
      const contextText =
        genMaterialId === '__paste__'
          ? genPastedNotes.trim() || undefined
          : mat?.content;

      const res = await generateFlashcards({
        settings,
        topic: genTopic.trim() || mat?.title || examName,
        count: clampedCount,
        materialContext: contextText,
        style: genStyle,
        difficulty: genDifficulty,
        depth: genDepth,
        includeMnemonics: genIncludeMnemonics,
        language: genLanguage,
        customInstructions: genCustomInstructions.trim() || undefined,
      });
      const targetCourseId =
        courseFilter !== 'ALL' ? courseFilter : activeCourseId;
      const taggedCards = res.data.map((c) => ({
        ...c,
        ...(targetCourseId ? { courseId: targetCourseId } : {}),
      }));
      onAddFlashcards(taggedCards);
      setNotice(
        res.notice ||
          `Generated ${res.data.length} custom flashcard${res.data.length === 1 ? '' : 's'}!`
      );
      setTopicFilter('ALL');
      setShowGenerator(false);
      setSubTab('review');
      setFlipped(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to generate flashcards.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const startEditCard = (card: Flashcard) => {
    setEditingCardId(card.id);
    setEditTopic(card.topic);
    setEditFront(card.front);
    setEditBack(card.back);
    setEditMnemonic(card.mnemonic || '');
  };

  const saveEditCard = (cardId: string) => {
    if (!onUpdateFlashcard || !editFront.trim() || !editBack.trim()) return;
    setPendingSaveCardId(cardId);
  };

  const confirmSaveEditCard = () => {
    if (!onUpdateFlashcard || !pendingSaveCardId || !editFront.trim() || !editBack.trim()) return;
    onUpdateFlashcard(pendingSaveCardId, {
      topic: editTopic.trim() || examName,
      front: editFront.trim(),
      back: editBack.trim(),
      mnemonic: editMnemonic.trim() || undefined,
    });
    setPendingSaveCardId(null);
    setEditingCardId(null);
  };

  const handleImportFile = async (file: File) => {
    setImportingFile(true);
    setError(null);
    setNotice(null);
    setImportPreview(null);
    try {
      const targetCourseId =
        courseFilter !== 'ALL' ? courseFilter : activeCourseId;
      const result = await importStudyFileToFlashcards({
        file,
        settings,
        courseId: targetCourseId,
        fallbackCount: 15,
      });
      setImportPreview(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not transcribe that file into flashcards.'
      );
    } finally {
      setImportingFile(false);
    }
  };

  const confirmImportPreview = (launchArena: boolean) => {
    if (!importPreview || importPreview.cards.length === 0) return;
    onAddFlashcards(importPreview.cards);
    setNotice(
      `Imported ${importPreview.cards.length} cards from "${importPreview.title}" (${importPreview.topicsDetected.length} topic${
        importPreview.topicsDetected.length === 1 ? '' : 's'
      }${
        importPreview.method === 'mcq-parser'
          ? ` • ${importPreview.answerKeyMatched} matched with Answer Key`
          : ''
      })!`
    );
    setImportPreview(null);
    setShowImporter(false);
    setTopicFilter('ALL');
    setSubTab(launchArena ? 'game' : 'review');
    setFlipped(false);
  };

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualFront.trim() || !manualBack.trim()) return;
    const targetCourseId =
      courseFilter !== 'ALL' ? courseFilter : activeCourseId;
    onAddFlashcards([
      {
        id: `fc-m-${Date.now()}`,
        ...(targetCourseId ? { courseId: targetCourseId } : {}),
        topic: manualTopic.trim() || examName,
        front: manualFront.trim(),
        back: manualBack.trim(),
        mnemonic: manualMnemonic.trim() || undefined,
        easeFactor: 2.5,
        intervalDays: 0,
        repetitions: 0,
        nextReviewAt: new Date().toISOString(),
      },
    ]);
    setManualFront('');
    setManualBack('');
    setManualMnemonic('');
    setShowManualAdd(false);
    setSubTab('review');
  };

  const handleRate = (rating: 'again' | 'hard' | 'good' | 'easy') => {
    if (!activeCard) return;
    setFlipped(false);
    setSessionReviewed((c) => c + 1);
    onRateFlashcard(activeCard.id, rating);
  };

  const masteredCount = useMemo(
    () => flashcards.filter((c) => c.repetitions >= 2).length,
    [flashcards]
  );
  const retentionPct = flashcards.length
    ? Math.round((masteredCount / flashcards.length) * 100)
    : 0;
  const sessionTotal = sessionReviewed + filteredDueFlashcards.length;
  const sessionPct = sessionTotal
    ? Math.round((sessionReviewed / sessionTotal) * 100)
    : 100;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
            Spaced-Repetition Flashcards
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            SM-2 adaptive memory scheduling surfaces tough cards right before you forget them.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setShowImporter((s) => !s);
              setShowManualAdd(false);
              setShowGenerator(false);
            }}
            className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors ${
              showImporter
                ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                : darkMode
                ? 'border-slate-700 hover:bg-slate-800'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <FileUp className="w-4 h-4 text-indigo-500" />
            Import Quiz / OCR
          </button>
          {filteredFlashcards.length > 0 && (
            <>
              <button
                type="button"
                onClick={() =>
                  exportFlashcardsToAnkiTsv(
                    filteredFlashcards,
                    selectedCourseObj?.examName || examName
                  )
                }
                title="Download Anki-ready tab-separated deck (.txt)"
                className={`px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                  darkMode
                    ? 'border-slate-700 hover:bg-slate-800'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <Download className="w-3.5 h-3.5 text-emerald-500" />
                Anki
              </button>
              <button
                type="button"
                onClick={() =>
                  exportFlashcardsToCsv(
                    filteredFlashcards,
                    selectedCourseObj?.examName || examName
                  )
                }
                title="Download deck as CSV (Excel / Sheets / Quizlet)"
                className={`px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                  darkMode
                    ? 'border-slate-700 hover:bg-slate-800'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <Download className="w-3.5 h-3.5 text-sky-500" />
                CSV
              </button>
              <button
                type="button"
                onClick={async () => {
                  const res = await createShareableDeckLink({
                    creatorName: settings.studentName || 'Wissen Scholar',
                    title: selectedCourseObj?.examName || examName,
                    examName: selectedCourseObj?.examName || examName,
                    cards: filteredFlashcards,
                  });
                  try {
                    await navigator.clipboard.writeText(res.url);
                    setShareCopied(true);
                    window.setTimeout(() => setShareCopied(false), 2500);
                  } catch {
                    window.prompt('Copy this shareable deck link:', res.url);
                  }
                }}
                title="Copy 1-click shareable deck link for friends & study groups"
                className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors ${
                  shareCopied
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                    : darkMode
                    ? 'border-slate-700 hover:bg-slate-800'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                {shareCopied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    Link Copied!
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5 text-violet-500" />
                    Share Deck
                  </>
                )}
              </button>
            </>
          )}
          <button
            onClick={() => {
              setShowManualAdd((s) => !s);
              setShowGenerator(false);
              setShowImporter(false);
            }}
            className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
              darkMode
                ? 'border-slate-700 hover:bg-slate-800'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <Plus className="w-4 h-4" />
            Add Card
          </button>
          <button
            onClick={() => {
              setShowGenerator((s) => !s);
              setShowManualAdd(false);
              setShowImporter(false);
            }}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
          >
            <Sparkles className="w-4 h-4" />
            AI Generate Deck
          </button>
        </div>
      </div>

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

      {/* Smart File / Quiz PDF / Photo OCR Importer Panel */}
      {showImporter && (
        <div className={`rounded-2xl border-2 p-5 sm:p-6 space-y-4 ${cardClass}`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display font-extrabold text-base flex items-center gap-2">
                <UploadCloud className="w-4 h-4 text-indigo-500" />
                Import Quiz PDF, Notes, or Scanned Photo (OCR)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Upload a 200-question MCQ PDF with an Answer Key, a Q&amp;A sheet, lecture notes, or a photo — Wissen automatically transcribes it for Flashcards, Multiple Choice &amp; Game Arena!
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowImporter(false);
                setImportPreview(null);
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <input
            ref={importFileRef}
            type="file"
            accept=".pdf,.txt,.md,.csv"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportFile(f);
              if (importFileRef.current) importFileRef.current.value = '';
            }}
            className="hidden"
          />
          <input
            ref={importPhotoRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportFile(f);
              if (importPhotoRef.current) importPhotoRef.current.value = '';
            }}
            className="hidden"
          />

          {importingFile ? (
            <div className="py-10 text-center space-y-3">
              <Loader2 className="w-7 h-7 animate-spin text-indigo-500 mx-auto" />
              <div className="text-sm font-bold">
                Reading, OCR-scanning &amp; matching Answer Key...
              </div>
              <p className="text-xs text-slate-400">
                Extracting questions, A/B/C/D options, topics, and explanations.
              </p>
            </div>
          ) : importPreview ? (
            <div className="space-y-4">
              <div
                className={`rounded-2xl border p-4 space-y-2 ${
                  darkMode
                    ? 'bg-emerald-950/30 border-emerald-700/50'
                    : 'bg-emerald-50/70 border-emerald-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-display font-extrabold text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Ready to Import: {importPreview.cards.length} Cards
                  </div>
                  <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                    {importPreview.method === 'mcq-parser'
                      ? `MCQ Bank • ${importPreview.answerKeyMatched} Answer Key matches`
                      : importPreview.method === 'qa-parser'
                      ? 'Q&A Sheet'
                      : 'AI Transcribed'}
                  </span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  Source: <strong>{importPreview.title}</strong> • Topics:{' '}
                  {importPreview.topicsDetected.slice(0, 6).join(', ')}
                  {importPreview.topicsDetected.length > 6
                    ? ` +${importPreview.topicsDetected.length - 6} more`
                    : ''}
                </div>
                {importPreview.cards[0] && (
                  <div
                    className={`mt-2 p-3 rounded-xl border text-xs space-y-1 ${
                      darkMode
                        ? 'bg-[#131826] border-slate-800'
                        : 'bg-white border-stone-200'
                    }`}
                  >
                    <div className="text-[10px] font-extrabold uppercase text-slate-400">
                      Sample Card #1 Preview
                    </div>
                    <div className="font-bold">{importPreview.cards[0].front}</div>
                    <div className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      ✓ {importPreview.cards[0].back}
                    </div>
                    {importPreview.cards[0].mnemonic && (
                      <div className="text-[11px] text-amber-600 dark:text-amber-300">
                        💡 {importPreview.cards[0].mnemonic}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setImportPreview(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-stone-100 dark:hover:bg-slate-800"
                >
                  Pick Another File
                </button>
                <button
                  type="button"
                  onClick={() => confirmImportPreview(false)}
                  className="px-4 py-2.5 rounded-xl border border-indigo-300 dark:border-indigo-500/50 text-indigo-700 dark:text-indigo-300 text-xs font-extrabold hover:bg-indigo-50 dark:hover:bg-indigo-500/15"
                >
                  Import to Flashcards
                </button>
                <button
                  type="button"
                  onClick={() => confirmImportPreview(true)}
                  className="btn-3d px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 border-b-3 border-indigo-800 text-white text-xs font-extrabold flex items-center gap-1.5"
                >
                  <Gamepad2 className="w-4 h-4" />
                  Import &amp; Play Game Arena
                </button>
              </div>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setImportDragging(true);
              }}
              onDragLeave={() => setImportDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setImportDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) void handleImportFile(f);
              }}
              className={`rounded-2xl border-2 border-dashed p-6 text-center space-y-3 transition-all ${
                importDragging
                  ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/15'
                  : darkMode
                  ? 'border-slate-700 bg-slate-800/40 hover:border-indigo-500/70'
                  : 'border-stone-300 bg-stone-50/80 hover:border-indigo-400'
              }`}
            >
              <div className="font-display font-bold text-sm">
                Drag &amp; drop a Quiz PDF, TXT/MD notes, or a Photo here
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Supports numbered MCQ banks with Answer Keys (up to 60 pages!), Q&amp;A lists, or handwritten/printed photos via Gemini Vision OCR.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => importFileRef.current?.click()}
                  className="btn-3d px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 border-b-3 border-indigo-800 text-white text-xs font-extrabold flex items-center gap-1.5"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  Browse Quiz PDF / Notes
                </button>
                <button
                  type="button"
                  onClick={() => importPhotoRef.current?.click()}
                  className={`btn-3d px-4 py-2 rounded-xl border-2 border-b-3 text-xs font-extrabold flex items-center gap-1.5 ${
                    darkMode
                      ? 'bg-slate-800 border-slate-700 text-slate-200 hover:border-indigo-500'
                      : 'bg-white border-stone-200 text-slate-700 hover:border-indigo-400'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5 text-violet-500" />
                  Scan Photo (OCR)
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* AI Generator Panel — Full User Liberty */}
      {showGenerator && (
        <form
          onSubmit={handleGenerate}
          className={`rounded-2xl border p-5 sm:p-6 space-y-5 ${cardClass}`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-base flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-indigo-500" />
                Custom AI Flashcard Deck Studio
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Pick any card count (1–50), format, difficulty, depth, language, or paste your own notes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowGenerator(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Row 1: Topic + Source Material */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                Topic / Focus
              </label>
              <input
                type="text"
                value={genTopic}
                onChange={(e) => setGenTopic(e.target.value)}
                placeholder={`Topic (default: ${examName})`}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
              />
            </div>

            <div>
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                Knowledge Source
              </label>
              <select
                value={genMaterialId}
                onChange={(e) => setGenMaterialId(e.target.value)}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
              >
                <option value="">General topic knowledge</option>
                <option value="__paste__">Paste custom notes / excerpt...</option>
                {materials.map((m) => (
                  <option key={m.id} value={m.id}>
                    From Notes: {m.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Optional Paste Custom Notes Area */}
          {genMaterialId === '__paste__' && (
            <div>
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                Paste Your Notes, Slides, or Passage
              </label>
              <textarea
                rows={4}
                value={genPastedNotes}
                onChange={(e) => setGenPastedNotes(e.target.value)}
                placeholder="Paste any lecture notes, definitions, or textbook paragraphs here..."
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
              />
            </div>
          )}

          {/* Row 2: Card Count Presets + Custom Number Input */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Number of Flashcards (1 – 50)
              </label>
              {genCount > 15 && (
                <span className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                  Auto-batched for high quality
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {COUNT_PRESETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setGenCount(n)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                    genCount === n
                      ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                      : darkMode
                      ? 'bg-slate-800 border-slate-700 text-slate-300 hover:border-indigo-500'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-indigo-300'
                  }`}
                >
                  {n}
                </button>
              ))}
              <div className="flex items-center gap-1.5 ml-auto sm:ml-2">
                <span className="text-xs font-semibold text-slate-400">Custom:</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={genCount}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    setGenCount(Number.isNaN(val) ? 1 : Math.max(1, Math.min(50, val)));
                  }}
                  className={`w-20 px-3 py-2 rounded-xl border text-xs font-bold text-center focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
                />
              </div>
            </div>
          </div>

          {/* Row 3: Card Format / Style Pills */}
          <div>
            <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
              Card Format / Style
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              {CARD_STYLE_OPTIONS.map((opt) => {
                const active = genStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGenStyle(opt.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      active
                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-500/20 ring-1 ring-indigo-600'
                        : darkMode
                        ? 'border-slate-800 bg-slate-800/40 hover:border-slate-600'
                        : 'border-slate-200 bg-slate-50/70 hover:border-indigo-300'
                    }`}
                  >
                    <div className="text-xs font-bold leading-tight">{opt.label}</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 4: Difficulty, Answer Depth, Language */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                Difficulty
              </label>
              <select
                value={genDifficulty}
                onChange={(e) => setGenDifficulty(e.target.value as FlashcardDifficulty)}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
              >
                <option value="adaptive">Adaptive Mix</option>
                <option value="easy">Foundational (Easy)</option>
                <option value="medium">Exam Standard (Medium)</option>
                <option value="hard">Deep Dive / Challenge (Hard)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                Answer Detail
              </label>
              <select
                value={genDepth}
                onChange={(e) => setGenDepth(e.target.value as FlashcardDepth)}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
              >
                <option value="concise">Concise (1–2 sentences)</option>
                <option value="detailed">Detailed (with examples)</option>
                <option value="bullets">Scannable Bullet Points</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                Language / Style
              </label>
              <select
                value={genLanguage}
                onChange={(e) => setGenLanguage(e.target.value as TutorLanguageId)}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
              >
                {TUTOR_LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.emoji} {l.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 5: Custom Instructions + Mnemonics Toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-end">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                Custom Instructions (optional)
              </label>
              <input
                type="text"
                value={genCustomInstructions}
                onChange={(e) => setGenCustomInstructions(e.target.value)}
                placeholder="e.g., Focus on formulas & exceptions, include board-exam traps, use simple analogies..."
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
              />
            </div>

            <label
              className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border cursor-pointer select-none ${
                genIncludeMnemonics
                  ? 'border-amber-400/70 bg-amber-50/70 dark:bg-amber-500/10'
                  : darkMode
                  ? 'border-slate-700 bg-slate-800/50'
                  : 'border-slate-200 bg-slate-50'
              }`}
            >
              <span className="text-xs font-bold flex items-center gap-1.5">
                <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                Mnemonics
              </span>
              <input
                type="checkbox"
                checked={genIncludeMnemonics}
                onChange={(e) => setGenIncludeMnemonics(e.target.checked)}
                className="w-4 h-4 accent-indigo-600 rounded"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShowGenerator(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={generating}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-2 shadow-sm"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Creating {genCount} Cards...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Generate {genCount} Flashcard{genCount === 1 ? '' : 's'}
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Manual Add Panel */}
      {showManualAdd && (
        <form
          onSubmit={handleManualAdd}
          className={`rounded-2xl border p-5 space-y-3.5 ${cardClass}`}
        >
          <h2 className="font-display font-bold text-base">Create Custom Flashcard</h2>
          <input
            type="text"
            value={manualTopic}
            onChange={(e) => setManualTopic(e.target.value)}
            placeholder="Topic / Tag"
            className={`w-full px-3.5 py-2 rounded-xl border text-sm ${inputClass}`}
          />
          <textarea
            rows={2}
            required
            value={manualFront}
            onChange={(e) => setManualFront(e.target.value)}
            placeholder="Front — Question or term to recall"
            className={`w-full px-3.5 py-2 rounded-xl border text-sm ${inputClass}`}
          />
          <textarea
            rows={2}
            required
            value={manualBack}
            onChange={(e) => setManualBack(e.target.value)}
            placeholder="Back — Concise answer"
            className={`w-full px-3.5 py-2 rounded-xl border text-sm ${inputClass}`}
          />
          <input
            type="text"
            value={manualMnemonic}
            onChange={(e) => setManualMnemonic(e.target.value)}
            placeholder="Optional memory hook / mnemonic"
            className={`w-full px-3.5 py-2 rounded-xl border text-sm ${inputClass}`}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowManualAdd(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
            >
              Save Card
            </button>
          </div>
        </form>
      )}

      {/* Single Sleek Unified Top Toolbar: Mode Tabs + Course & Topic Selectors */}
      <div
        className={`rounded-2xl border-2 p-2.5 sm:p-3 flex flex-col md:flex-row md:items-center justify-between gap-3 ${cardClass}`}
      >
        {/* Left: Mode Switcher */}
        <div
          className={`inline-flex flex-wrap items-center gap-1 p-1 rounded-xl ${
            darkMode ? 'bg-slate-800/80' : 'bg-stone-100'
          }`}
        >
          <button
            onClick={() => setSubTab('review')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
              subTab === 'review'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Due Review ({filteredDueFlashcards.length})
          </button>
          <button
            onClick={() => {
              setSubTab('mc');
              setMcSelected(null);
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
              subTab === 'mc'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            🎯 Multiple Choice ({filteredFlashcards.length})
          </button>
          <button
            onClick={() => setSubTab('game')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-all flex items-center gap-1 ${
              subTab === 'game'
                ? 'bg-gradient-to-r from-indigo-600 to-fuchsia-600 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            Game Arena
          </button>
          <button
            onClick={() => setSubTab('commute')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-all flex items-center gap-1 ${
              subTab === 'commute'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Headphones className="w-3.5 h-3.5" />
            Commute Audio
          </button>
          <button
            onClick={() => setSubTab('browse')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
              subTab === 'browse'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            All Cards ({filteredFlashcards.length})
          </button>
        </div>

        {/* Right: Custom Wissen-Branded Course & Topic Dropdowns */}
        <div ref={toolbarMenusRef} className="flex flex-wrap items-center gap-2">
          {savedCourses.length > 0 && (
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenMenu((m) => (m === 'course' ? null : 'course'))
                }
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-all cursor-pointer max-w-[220px] ${
                  openMenu === 'course'
                    ? 'border-indigo-500 ring-2 ring-indigo-500/20'
                    : darkMode
                    ? 'border-slate-700/80 bg-[#1B2236]/80 text-slate-100 hover:border-indigo-500/70'
                    : 'border-stone-200 bg-stone-50 text-slate-800 hover:border-indigo-300'
                }`}
              >
                {selectedCourseObj ? (
                  <img
                    src={
                      resolveCourseLogo(
                        selectedCourseObj.examName,
                        selectedCourseObj.iconId
                      ).url
                    }
                    alt=""
                    className="w-4 h-4 object-contain shrink-0"
                  />
                ) : (
                  <Layers className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                )}
                <span className="truncate">
                  {selectedCourseObj
                    ? selectedCourseObj.examName
                    : 'All Courses'}
                </span>
                <span className="px-1.5 py-0.5 rounded-full bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 text-[10px] font-extrabold shrink-0">
                  {selectedCourseObj
                    ? courseScopedFlashcards.length
                    : flashcards.length}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${
                    openMenu === 'course' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openMenu === 'course' && (
                <div
                  className={`animate-modal-pop absolute right-0 mt-2 w-64 max-h-72 overflow-y-auto z-40 rounded-2xl border-2 p-1.5 shadow-xl space-y-1 ${
                    darkMode
                      ? 'bg-[#131826] border-slate-700/90 text-slate-100 shadow-black/50'
                      : 'bg-white border-stone-200 text-slate-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectCourseSource('ALL');
                      setOpenMenu(null);
                    }}
                    className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
                      courseFilter === 'ALL'
                        ? 'bg-indigo-600 text-white'
                        : darkMode
                        ? 'hover:bg-slate-800 text-slate-200'
                        : 'hover:bg-stone-100 text-slate-700'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Layers className="w-3.5 h-3.5 shrink-0" />
                      <span>All Courses</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="text-[10px] opacity-80">
                        {flashcards.length}
                      </span>
                      {courseFilter === 'ALL' && (
                        <Check className="w-3.5 h-3.5" />
                      )}
                    </span>
                  </button>

                  {savedCourses.map((c) => {
                    const cnt = flashcards.filter((card) =>
                      cardMatchesCourse(card, c.id)
                    ).length;
                    const active = courseFilter === c.id;
                    const logo = resolveCourseLogo(c.examName, c.iconId);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          handleSelectCourseSource(c.id);
                          setOpenMenu(null);
                        }}
                        className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
                          active
                            ? 'bg-indigo-600 text-white'
                            : darkMode
                            ? 'hover:bg-slate-800 text-slate-200'
                            : 'hover:bg-stone-100 text-slate-700'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <img
                            src={logo.url}
                            alt=""
                            className="w-4 h-4 object-contain shrink-0"
                          />
                          <span className="truncate">{c.examName}</span>
                        </span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[10px] opacity-80">{cnt}</span>
                          {active && <Check className="w-3.5 h-3.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {uniqueTopics.length > 1 && (
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenMenu((m) => (m === 'topic' ? null : 'topic'))
                }
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-all cursor-pointer max-w-[200px] ${
                  openMenu === 'topic'
                    ? 'border-indigo-500 ring-2 ring-indigo-500/20'
                    : darkMode
                    ? 'border-slate-700/80 bg-[#1B2236]/80 text-slate-100 hover:border-indigo-500/70'
                    : 'border-stone-200 bg-stone-50 text-slate-800 hover:border-indigo-300'
                }`}
              >
                <Filter className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                <span className="truncate">
                  {topicFilter === 'ALL' ? 'All Topics' : topicFilter}
                </span>
                <span className="px-1.5 py-0.5 rounded-full bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 text-[10px] font-extrabold shrink-0">
                  {filteredFlashcards.length}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${
                    openMenu === 'topic' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openMenu === 'topic' && (
                <div
                  className={`animate-modal-pop absolute right-0 mt-2 w-64 max-h-72 overflow-y-auto z-40 rounded-2xl border-2 p-1.5 shadow-xl space-y-1 ${
                    darkMode
                      ? 'bg-[#131826] border-slate-700/90 text-slate-100 shadow-black/50'
                      : 'bg-white border-stone-200 text-slate-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setTopicFilter('ALL');
                      setMcIdx(0);
                      setMcSelected(null);
                      setFlipped(false);
                      setOpenMenu(null);
                    }}
                    className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
                      topicFilter === 'ALL'
                        ? 'bg-indigo-600 text-white'
                        : darkMode
                        ? 'hover:bg-slate-800 text-slate-200'
                        : 'hover:bg-stone-100 text-slate-700'
                    }`}
                  >
                    <span>All Topics</span>
                    <span className="flex items-center gap-1.5">
                      <span className="text-[10px] opacity-80">
                        {courseScopedFlashcards.length}
                      </span>
                      {topicFilter === 'ALL' && (
                        <Check className="w-3.5 h-3.5" />
                      )}
                    </span>
                  </button>

                  {uniqueTopics.map((t) => {
                    const cnt = courseScopedFlashcards.filter(
                      (c) => c.topic.trim() === t
                    ).length;
                    const dueCnt = courseScopedDueFlashcards.filter(
                      (c) => c.topic.trim() === t
                    ).length;
                    const active = topicFilter === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setTopicFilter(t);
                          setMcIdx(0);
                          setMcSelected(null);
                          setFlipped(false);
                          setOpenMenu(null);
                        }}
                        className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
                          active
                            ? 'bg-indigo-600 text-white'
                            : darkMode
                            ? 'hover:bg-slate-800 text-slate-200'
                            : 'hover:bg-stone-100 text-slate-700'
                        }`}
                      >
                        <span className="truncate">{t}</span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          {dueCnt > 0 && (
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold ${
                                active
                                  ? 'bg-white/25 text-white'
                                  : 'bg-amber-400/20 text-amber-600 dark:text-amber-300'
                              }`}
                            >
                              {dueCnt} due
                            </span>
                          )}
                          <span className="text-[10px] opacity-80">{cnt}</span>
                          {active && <Check className="w-3.5 h-3.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Commute Hands-Free Audio Flashcard Drill */}
      {subTab === 'commute' && (
        <CommuteAudioMode
          cards={filteredFlashcards}
          examName={selectedCourseObj?.examName || examName}
          settings={settings}
          darkMode={darkMode}
          onRateFlashcard={onRateFlashcard}
        />
      )}

      {/* Gamified Study Arena Mode */}
      {subTab === 'game' && (
        <GamifiedArena
          cards={filteredFlashcards}
          courseName={selectedCourseObj?.examName || examName}
          settings={settings}
          darkMode={darkMode}
          onRateFlashcard={onRateFlashcard}
          onAskVoxa={onAskVoxaCard}
        />
      )}

      {/* Multiple Choice Flashcards Mode (Wide Centered Stage) */}
      {subTab === 'mc' && (
        <div className="max-w-3xl mx-auto">
          {!mcCard ? (
            <div className={`rounded-3xl border-2 p-10 text-center space-y-3 ${cardClass}`}>
              <p className="text-sm text-slate-500">
                Add or generate flashcards first to play Multiple Choice mode!
              </p>
            </div>
          ) : (
            <div className={`rounded-3xl border-2 overflow-hidden ${cardClass}`}>
              <div className="h-2 w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500" />
              <div className="p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
                  <span className="px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                    {mcCard.topic} • Card {(mcIdx % mcOrderedCards.length) + 1}/{mcOrderedCards.length}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMcShuffleSeed((s) => s + 1);
                        setMcIdx(0);
                        setMcSelected(null);
                      }}
                      title="Shuffle question & answer order"
                      className={`px-2.5 py-1 rounded-xl border text-[11px] font-extrabold flex items-center gap-1 transition-all ${
                        mcShuffleSeed > 0
                          ? 'border-indigo-500 bg-indigo-500/12 text-indigo-600 dark:text-indigo-300'
                          : darkMode
                          ? 'border-slate-700 bg-slate-800/60 text-slate-300 hover:border-indigo-500'
                          : 'border-stone-200 bg-stone-50 text-slate-600 hover:border-indigo-300'
                      }`}
                    >
                      <Shuffle className="w-3 h-3" />
                      {mcShuffleSeed > 0 ? 'Reshuffle' : 'Shuffle'}
                    </button>
                    <span className="text-orange-500">
                      🔥 Streak: {mcStreak} • ✓ {mcCorrectTotal}
                    </span>
                  </div>
                </div>

                <h2 className="font-display font-bold text-lg sm:text-xl leading-snug">
                  {mcCard.front}
                </h2>

                <div className="space-y-2.5">
                  {mcOptions.map((opt, idx) => {
                    const letter = String.fromCharCode(65 + idx);
                    const answered = mcSelected !== null;
                    const isPicked = mcSelected === idx;
                    let style = darkMode
                      ? 'border-slate-800 bg-slate-800/50 hover:border-indigo-500'
                      : 'border-stone-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/30';

                    if (answered) {
                      if (opt.isCorrect) {
                        style =
                          'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100';
                      } else if (isPicked) {
                        style =
                          'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100';
                      }
                    }

                    return (
                      <button
                        key={idx}
                        disabled={answered}
                        onClick={() => {
                          setMcSelected(idx);
                          if (opt.isCorrect) {
                            setMcStreak((s) => s + 1);
                            setMcCorrectTotal((c) => c + 1);
                            onRateFlashcard(mcCard.id, 'good');
                          } else {
                            setMcStreak(0);
                            onRateFlashcard(mcCard.id, 'again');
                          }
                        }}
                        className={`card-3d-interactive w-full p-4 rounded-2xl border-2 text-left flex items-start gap-3 transition-all ${style}`}
                      >
                        <span className="w-7 h-7 rounded-lg bg-stone-100 dark:bg-slate-800 shrink-0 flex items-center justify-center text-xs font-extrabold">
                          {letter}
                        </span>
                        <span className="text-sm font-medium leading-snug pt-0.5">
                          {opt.text}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {mcSelected !== null && (
                  <div className="pt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200/70 dark:border-slate-800">
                    {mcCard.mnemonic ? (
                      <span className="text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                        <Lightbulb className="w-4 h-4 text-amber-500 shrink-0" />
                        {mcCard.mnemonic}
                      </span>
                    ) : (
                      <span />
                    )}
                    <div className="flex items-center gap-2">
                      {onAskVoxaCard && (
                        <button
                          type="button"
                          onClick={() =>
                            onAskVoxaCard(
                              `Explain this flashcard simply: "${mcCard.front}" → "${mcCard.back}"`
                            )
                          }
                          className="px-3 py-2 rounded-xl border border-stone-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1"
                        >
                          <BrainCircuit className="w-3.5 h-3.5 text-indigo-500" />
                          Ask Voxa
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setMcIdx((i) => i + 1);
                          setMcSelected(null);
                        }}
                        className="btn-3d px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 border-b-3 border-indigo-800 text-white text-xs font-extrabold"
                      >
                        Next Card →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Review Mode — Full-Width Clean Centered Deck (No Sidebar!) */}
      {subTab === 'review' && (
        <div className="max-w-3xl mx-auto">
          {!activeCard ? (
            <div className={`rounded-3xl border-2 overflow-hidden text-center ${cardClass}`}>
              <div className="h-2 w-full bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-500" />
              <div className="p-10 space-y-3.5">
                <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                <h2 className="font-display font-extrabold text-xl">
                  {selectedCourseObj && courseScopedFlashcards.length === 0
                    ? `No flashcards yet for ${selectedCourseObj.examName}`
                    : 'All due flashcards cleared!'}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  {selectedCourseObj && courseScopedFlashcards.length === 0
                    ? 'Generate an AI deck tailored to this course (and its uploaded PDF) in one click!'
                    : 'Great memory retention. Generate a fresh custom AI deck, practice Multiple Choice, or browse your cards.'}
                </p>
                <div className="pt-2 flex flex-wrap justify-center gap-2.5">
                  <button
                    onClick={() => {
                      if (selectedCourseObj) {
                        setGenTopic(selectedCourseObj.examName);
                        if (selectedCourseObj.materialId) {
                          setGenMaterialId(selectedCourseObj.materialId);
                        }
                      }
                      setShowGenerator(true);
                    }}
                    className="btn-3d px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 border-b-4 border-indigo-800 text-white text-xs font-extrabold flex items-center gap-1.5"
                  >
                    <Sparkles className="w-4 h-4" />
                    {selectedCourseObj
                      ? `Generate Cards for ${selectedCourseObj.examName.slice(0, 24)}`
                      : 'Generate New Deck'}
                  </button>
                  <button
                    onClick={() => setSubTab('mc')}
                    className={`px-4 py-2.5 rounded-2xl border text-xs font-bold ${
                      darkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-stone-200 hover:bg-stone-50'
                    }`}
                  >
                    🎯 Play Multiple Choice
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Compact Session & Mastery Progress Strip */}
              <div className="space-y-1.5 px-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                  <span className="text-slate-500 dark:text-slate-400">
                    Session Progress • {sessionReviewed} reviewed • {retentionPct}% mastered
                  </span>
                  <span className="text-indigo-600 dark:text-indigo-400 font-extrabold">
                    {filteredDueFlashcards.length} remaining
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-stone-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500 transition-all duration-500"
                    style={{ width: `${Math.max(8, sessionPct)}%` }}
                  />
                </div>
              </div>

              {/* Layered 3D Stacked Deck Stage */}
              <div className="relative pb-3">
                {filteredDueFlashcards.length > 2 && (
                  <div
                    aria-hidden="true"
                    className={`absolute inset-x-8 bottom-0 h-8 rounded-b-3xl border-2 transition-colors ${
                      darkMode
                        ? 'bg-[#0F1422] border-slate-800/70'
                        : 'bg-stone-100/90 border-stone-200/70'
                    }`}
                  />
                )}
                {filteredDueFlashcards.length > 1 && (
                  <div
                    aria-hidden="true"
                    className={`absolute inset-x-4 bottom-1.5 h-8 rounded-b-3xl border-2 transition-colors ${
                      darkMode
                        ? 'bg-[#111726] border-slate-800'
                        : 'bg-stone-50 border-stone-200'
                    }`}
                  />
                )}

                {/* Active 3D Flip Card */}
                <div
                  onClick={() => setFlipped((f) => !f)}
                  className="relative z-10 perspective-1000 cursor-pointer select-none"
                >
                  <div
                    className={`relative w-full min-h-[340px] transition-transform duration-500 transform-style-3d ${
                      flipped ? 'rotate-y-180' : ''
                    }`}
                  >
                    {/* Front Face */}
                    <div
                      className={`absolute inset-0 backface-hidden rounded-3xl border-2 overflow-hidden flex flex-col ${cardClass}`}
                    >
                      <div className="h-2 w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 shrink-0" />
                      <div className="flex-1 p-7 sm:p-10 flex flex-col justify-between">
                        <div className="flex items-center justify-between gap-2 text-xs font-bold">
                          <span className="px-3 py-1 rounded-full bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 truncate">
                            {activeCard.topic}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider shrink-0 ${
                              activeCard.repetitions >= 2
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : activeCard.repetitions === 1
                                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                : 'bg-slate-500/15 text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {activeCard.repetitions >= 2
                              ? 'Mastered'
                              : activeCard.repetitions === 1
                              ? 'Learning'
                              : 'New Card'}
                          </span>
                        </div>

                        <div className="my-auto py-6 text-center">
                          <div className="font-display font-extrabold text-xl sm:text-2xl leading-snug">
                            <RichContent content={activeCard.front} />
                          </div>
                        </div>

                        <div className="text-center text-xs font-semibold text-slate-400 flex items-center justify-center gap-1.5">
                          <RotateCw className="w-3.5 h-3.5" />
                          Tap card or press Space to flip
                        </div>
                      </div>
                    </div>

                    {/* Back Face */}
                    <div
                      className={`absolute inset-0 backface-hidden rotate-y-180 rounded-3xl border-2 overflow-hidden flex flex-col ${
                        darkMode
                          ? 'bg-[#131826] border-emerald-500/50 shadow-xl shadow-black/30'
                          : 'bg-white border-emerald-300 shadow-md'
                      }`}
                    >
                      <div className="h-2 w-full bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-500 shrink-0" />
                      <div className="flex-1 p-7 sm:p-10 flex flex-col justify-between">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="px-3 py-1 rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                            Answer
                          </span>
                          <span className="text-slate-400 truncate ml-2">
                            {activeCard.topic}
                          </span>
                        </div>

                        <div className="my-auto py-4 space-y-4 text-center">
                          <div className="text-base sm:text-lg font-semibold leading-relaxed">
                            <RichContent content={activeCard.back} />
                          </div>
                          {activeCard.mnemonic && (
                            <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-100/80 dark:bg-amber-500/15 border border-amber-200/80 dark:border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs font-semibold">
                              <Lightbulb className="w-4 h-4 shrink-0 text-amber-500" />
                              <RichContent content={activeCard.mnemonic} inline />
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between text-xs text-slate-400">
                          <span>Rate your recall below</span>
                          {onAskVoxaCard && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onAskVoxaCard(
                                  `Let's talk about this flashcard! Question: "${activeCard.front}" — Answer: "${activeCard.back}". Explain this to me simply with a memorable analogy and quiz me on it!`
                                );
                              }}
                              className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-[11px] font-bold flex items-center gap-1 hover:bg-indigo-500"
                            >
                              <BrainCircuit className="w-3.5 h-3.5" />
                              Discuss with Voxa
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Tactile 3D Reveal / SM-2 Rating Controls */}
              {flipped ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(
                      [
                        {
                          rating: 'again' as const,
                          label: '1 • Again',
                          cls: 'bg-rose-500/15 hover:bg-rose-500/25 border-rose-500/30 text-rose-700 dark:text-rose-300',
                        },
                        {
                          rating: 'hard' as const,
                          label: '2 • Hard',
                          cls: 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/30 text-amber-800 dark:text-amber-300',
                        },
                        {
                          rating: 'good' as const,
                          label: '3 • Good',
                          cls: 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/30 text-emerald-700 dark:text-emerald-300',
                        },
                        {
                          rating: 'easy' as const,
                          label: '4 • Easy',
                          cls: 'bg-indigo-500/15 hover:bg-indigo-500/25 border-indigo-500/30 text-indigo-700 dark:text-indigo-300',
                        },
                      ]
                    ).map(({ rating, label, cls }) => {
                      const preview = applySm2Rating(activeCard, rating);
                      const intervalText =
                        preview.intervalDays === 0
                          ? '10 min'
                          : preview.intervalDays === 1
                          ? '1 day'
                          : `${preview.intervalDays} days`;
                      return (
                        <button
                          key={rating}
                          onClick={() => handleRate(rating)}
                          className={`btn-3d p-3 rounded-2xl border-2 border-b-4 font-extrabold text-xs flex flex-col items-center gap-0.5 transition-all ${cls}`}
                        >
                          <span>{label}</span>
                          <span className="text-[10px] opacity-75 font-semibold">
                            {intervalText}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="text-center text-[11px] text-slate-400 hidden sm:block">
                    Shortcuts: Space to flip • 1 Again • 2 Hard • 3 Good • 4 Easy
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setFlipped(true)}
                  className="btn-3d w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 border-b-4 border-indigo-800 text-white font-display font-extrabold text-sm shadow-md shadow-indigo-600/20 transition-all"
                >
                  Reveal Answer
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Browse All Cards (Full-Width Clean Grid) */}
      {subTab === 'browse' && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={browseSearch}
              onChange={(e) => setBrowseSearch(e.target.value)}
              placeholder="Search cards by question, answer, topic, or mnemonic..."
              className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {browseCards.map((card) => {
              const isEditing = editingCardId === card.id;
              return (
                <div
                  key={card.id}
                  className={`rounded-2xl border p-5 flex flex-col justify-between gap-3 ${cardClass}`}
                >
                  {isEditing ? (
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={editTopic}
                        onChange={(e) => setEditTopic(e.target.value)}
                        placeholder="Topic"
                        className={`w-full px-3 py-1.5 rounded-lg border text-xs font-semibold ${inputClass}`}
                      />
                      <textarea
                        rows={2}
                        value={editFront}
                        onChange={(e) => setEditFront(e.target.value)}
                        placeholder="Front"
                        className={`w-full px-3 py-1.5 rounded-lg border text-xs ${inputClass}`}
                      />
                      <textarea
                        rows={3}
                        value={editBack}
                        onChange={(e) => setEditBack(e.target.value)}
                        placeholder="Back"
                        className={`w-full px-3 py-1.5 rounded-lg border text-xs ${inputClass}`}
                      />
                      <input
                        type="text"
                        value={editMnemonic}
                        onChange={(e) => setEditMnemonic(e.target.value)}
                        placeholder="Optional mnemonic"
                        className={`w-full px-3 py-1.5 rounded-lg border text-xs ${inputClass}`}
                      />
                      <div className="flex justify-end gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingCardId(null)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => saveEditCard(card.id)}
                          className="px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 truncate">
                            {card.topic}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {onUpdateFlashcard && (
                              <button
                                onClick={() => startEditCard(card)}
                                className="p-1 text-slate-400 hover:text-indigo-500"
                                title="Edit card"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              onClick={() => setPendingDeleteCard(card)}
                              className="p-1 text-slate-400 hover:text-rose-500"
                              title="Delete card"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="font-semibold text-sm">{card.front}</div>
                        <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-200/70 dark:border-slate-800 pt-2">
                          {card.back}
                        </div>
                        {card.mnemonic && (
                          <div className="text-[11px] text-amber-700 dark:text-amber-300 flex items-start gap-1.5 pt-1">
                            <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                            <span>{card.mnemonic}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span className="flex items-center gap-1">
                          <Layers className="w-3 h-3" />
                          Reps: {card.repetitions}
                        </span>
                        <span>
                          Next review:{' '}
                          {new Date(card.nextReviewAt).getTime() <= Date.now()
                            ? 'Due now'
                            : new Date(card.nextReviewAt).toLocaleDateString()}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
      {/* Branded Confirmation Card: Delete Flashcard */}
      <ConfirmActionModal
        open={Boolean(pendingDeleteCard)}
        variant="delete"
        title="Delete this flashcard?"
        subtitle="Double-check before removing this card and its spaced-repetition history."
        itemName={pendingDeleteCard?.front || ''}
        itemMeta={
          pendingDeleteCard
            ? `Topic: ${pendingDeleteCard.topic} • ${pendingDeleteCard.repetitions} review${pendingDeleteCard.repetitions === 1 ? '' : 's'}`
            : undefined
        }
        warningText="This permanently removes the flashcard and its SM-2 memory schedule. You cannot undo this action."
        confirmLabel="Yes, Delete Card"
        cancelLabel="Keep Card"
        attitude={settings.tutorAttitude}
        darkMode={darkMode}
        onCancel={() => setPendingDeleteCard(null)}
        onConfirm={() => {
          if (pendingDeleteCard) {
            onDeleteFlashcard(pendingDeleteCard.id);
          }
          setPendingDeleteCard(null);
        }}
      />

      {/* Branded Confirmation Card: Save Flashcard Edits */}
      <ConfirmActionModal
        open={Boolean(pendingSaveCardId)}
        variant="save"
        title="Save flashcard edits?"
        subtitle="Double-check your updated question and answer before saving."
        itemName={editFront.trim() || 'Updated Flashcard'}
        itemMeta={`Topic: ${editTopic.trim() || examName}`}
        details={[
          { label: 'Front', value: editFront.trim() },
          { label: 'Back', value: editBack.trim() },
          ...(editMnemonic.trim()
            ? [{ label: 'Mnemonic', value: editMnemonic.trim() }]
            : []),
        ]}
        warningText="Make sure the answer and memory hook look right before updating."
        confirmLabel="Yes, Save Card"
        cancelLabel="Go Back & Edit"
        attitude={settings.tutorAttitude}
        darkMode={darkMode}
        onCancel={() => setPendingSaveCardId(null)}
        onConfirm={confirmSaveEditCard}
      />
    </div>
  );
};
