export type NavTab = 'journey' | 'review' | 'tutor';

export interface StudyTask {
  id: string;
  title: string;
  topic: string;
  durationMinutes: number;
  type: 'reading' | 'quiz' | 'flashcards' | 'review';
  completed: boolean;
  description?: string;
}

export interface StudyDay {
  id: string;
  dayNumber: number;
  label: string;
  focusTopic: string;
  tasks: StudyTask[];
}

export interface StudyPlan {
  id: string;
  examName: string;
  iconId?: string;
  materialId?: string;
  questionsPerQuiz?: number;
  targetScore: string;
  examDate: string; // YYYY-MM-DD
  dailyMinutes: number;
  createdAt: string;
  days: StudyDay[];
  summary: string;
}

export type MistakeTag =
  | 'content-gap'
  | 'misread'
  | 'changed-answer'
  | 'time-pressure';

export interface QuizQuestion {
  id: string;
  courseId?: string;
  taskId?: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  optionRationales?: string[];
  sourceQuote?: string;
  sourcePageOrSection?: string;
  hint?: string;
}

export interface QuizAttempt {
  id: string;
  title: string;
  mode: 'practice' | 'mock';
  topic: string;
  totalQuestions: number;
  correctCount: number;
  scorePercent: number;
  durationSeconds: number;
  missedTopics: string[];
  flaggedQuestionIds?: string[];
  mistakeBreakdown?: Partial<Record<MistakeTag, number>>;
  createdAt: string;
}

export interface FeynmanAttempt {
  id: string;
  courseId?: string;
  topic: string;
  score: number;
  verdict: string;
  nailedPoints: string[];
  missedPoints: string[];
  createdAt: string;
}

export interface Flashcard {
  id: string;
  courseId?: string;
  topic: string;
  front: string;
  back: string;
  mnemonic?: string;
  // Optional real multiple-choice options (e.g. imported from MCQ quiz PDFs)
  choices?: string[];
  correctChoiceIndex?: number;
  // SM-2 Spaced Repetition fields
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: string; // ISO date string
  lastRating?: 'again' | 'hard' | 'good' | 'easy';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  topic?: string;
  isError?: boolean;
}

export interface StudyMaterial {
  id: string;
  title: string;
  fileName: string;
  fileType: 'pdf' | 'txt' | 'md' | 'paste';
  content: string;
  wordCount: number;
  summary?: string;
  keyTopics: string[];
  uploadedAt: string;
}

export interface WeakArea {
  topic: string;
  misses: number;
  attempts: number;
  accuracy: number;
  lastPracticed: string;
}

export type AiProviderId =
  | 'auto'
  | 'free-cloud'
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'groq'
  | 'openrouter'
  | 'ollama';

export interface AiModelOption {
  id: string;
  provider: AiProviderId;
  name: string;
  tagline: string;
  badge?: string;
}

export type TutorAttitudeId =
  | 'encouraging'
  | 'buddy'
  | 'playful'
  | 'savage'
  | 'strict'
  | 'socratic'
  | 'hype'
  | 'custom';

export type VoxaVoiceId =
  | 'Rosa'
  | 'James'
  | 'Blessica'
  | 'Angelo'
  | 'Zephyr'
  | 'Aoede'
  | 'Puck'
  | 'Fenrir'
  | 'Kore'
  | 'Natasha';

export type TutorLanguageId = 'english' | 'taglish' | 'tagalog' | 'conyo';

export interface AppSettings {
  aiProvider: AiProviderId;
  aiModel: string;
  adminKeys: Record<string, string>;
  ollamaUrl: string;
  kaggleTtsUrl: string;
  // Legacy fields kept for safe localStorage migration
  geminiApiKey: string;
  geminiModel: string;
  darkMode: boolean;
  voiceEnabled: boolean;
  autoSpeakOnMiss: boolean;
  allowSpicyBanter: boolean;
  voxaVoice: VoxaVoiceId;
  tutorLanguage: TutorLanguageId;
  tutorAttitude: TutorAttitudeId;
  customAttitude: string;
  studentName: string;
  activeExam: string;
  hasOnboarded: boolean;
}
