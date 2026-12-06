import type { StudyPlan } from '../types';

const FLUENT_3D =
  'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/';

export interface FinalExamTheme {
  id: string;
  title: string;
  badge: string;
  ctaLabel: string;
  ctaUnlockedLabel: string;
  iconUrl: string;
  keywords: string[];
  cardBg: string;
  cardBorder: string;
  topStrip: string;
  badgeClass: string;
  iconBg: string;
  iconBorder: string;
  titleColor: string;
  barGradient: string;
  buttonGradient: string;
  buttonBorder: string;
}

export const FINAL_EXAM_THEMES: FinalExamTheme[] = [
  {
    id: 'grand-archive',
    title: 'The Grand Archive Defense',
    badge: '📜 Master Defense • Timed Mock Exam',
    ctaLabel: 'Start Master Defense',
    ctaUnlockedLabel: 'Begin Final Defense',
    iconUrl: `${FLUENT_3D}Scroll/3D/scroll_3d.png`,
    keywords: [
      'writing', 'thesis', 'paper', 'guidelines', 'cmb', 'research', 'literature',
      'english', 'grammar', 'reading', 'essay', 'journalism', 'special problem',
      'format', 'bibliography', 'communication', 'filipino',
    ],
    cardBg: 'from-[#181020] via-[#271830] to-[#1A0F1E]',
    cardBorder: 'border-amber-400/40',
    topStrip: 'from-amber-400 via-orange-400 to-violet-500',
    badgeClass: 'bg-amber-400/15 border-amber-400/35 text-amber-200',
    iconBg: 'from-amber-300 via-orange-400 to-violet-500',
    iconBorder: 'border-amber-800',
    titleColor: 'text-amber-100',
    barGradient: 'from-amber-400 via-orange-400 to-violet-400',
    buttonGradient: 'from-amber-400 via-orange-500 to-violet-600',
    buttonBorder: 'border-amber-900',
  },
  {
    id: 'abyssal-biolume',
    title: 'Abyssal Biolume Challenge',
    badge: '🌊 Deep Mastery • Timed Mock Exam',
    ctaLabel: 'Start Deep Challenge',
    ctaUnlockedLabel: 'Enter Deep Challenge',
    iconUrl: `${FLUENT_3D}Microscope/3D/microscope_3d.png`,
    keywords: [
      'zoology', 'marine', 'ocean', 'aquatic', 'fish', 'water', 'ecology',
      'biodiversity', 'animal', 'species', 'developmental', 'embryo', 'bio', 'biology',
    ],
    cardBg: 'from-[#071A26] via-[#0C2B3B] to-[#061822]',
    cardBorder: 'border-cyan-400/40',
    topStrip: 'from-cyan-400 via-teal-400 to-emerald-400',
    badgeClass: 'bg-cyan-400/15 border-cyan-400/35 text-cyan-200',
    iconBg: 'from-cyan-300 via-teal-400 to-emerald-500',
    iconBorder: 'border-teal-800',
    titleColor: 'text-cyan-100',
    barGradient: 'from-cyan-400 via-teal-400 to-emerald-400',
    buttonGradient: 'from-cyan-500 via-teal-500 to-emerald-600',
    buttonBorder: 'border-teal-900',
  },
  {
    id: 'clinical-board',
    title: 'Clinical Board Simulation',
    badge: '🩺 Board Exam • Timed Simulation',
    ctaLabel: 'Start Board Simulation',
    ctaUnlockedLabel: 'Take Final Board Exam',
    iconUrl: `${FLUENT_3D}Stethoscope/3D/stethoscope_3d.png`,
    keywords: [
      'nursing', 'pnle', 'nclex', 'medical', 'medicine', 'clinical', 'anatomy',
      'physiology', 'patient', 'health', 'pharma', 'pathology', 'cell', 'neuro',
    ],
    cardBg: 'from-[#1F0B1E] via-[#32122E] to-[#1A0919]',
    cardBorder: 'border-rose-400/40',
    topStrip: 'from-rose-400 via-pink-400 to-fuchsia-500',
    badgeClass: 'bg-rose-400/15 border-rose-400/35 text-rose-200',
    iconBg: 'from-rose-400 via-pink-500 to-fuchsia-600',
    iconBorder: 'border-rose-900',
    titleColor: 'text-rose-100',
    barGradient: 'from-rose-400 via-pink-400 to-fuchsia-400',
    buttonGradient: 'from-rose-500 via-pink-500 to-fuchsia-600',
    buttonBorder: 'border-rose-900',
  },
  {
    id: 'mainframe-core',
    title: 'Mainframe Core Benchmark',
    badge: '⚡ System Trial • Timed Mock Exam',
    ctaLabel: 'Run Final Benchmark',
    ctaUnlockedLabel: 'Launch Core Benchmark',
    iconUrl: `${FLUENT_3D}Laptop/3D/laptop_3d.png`,
    keywords: [
      'code', 'coding', 'computer', 'algorithm', 'dsa', 'software', 'program',
      'database', 'sql', 'network', 'web', 'ai', 'machine', 'data', 'engineering',
      'system', 'music', 'htdemucs', 'detector', 'math', 'calculus', 'statistics',
    ],
    cardBg: 'from-[#091024] via-[#121E42] to-[#0B1128]',
    cardBorder: 'border-sky-400/40',
    topStrip: 'from-sky-400 via-indigo-400 to-violet-500',
    badgeClass: 'bg-sky-400/15 border-sky-400/35 text-sky-200',
    iconBg: 'from-sky-400 via-indigo-500 to-violet-600',
    iconBorder: 'border-indigo-900',
    titleColor: 'text-sky-100',
    barGradient: 'from-sky-400 via-indigo-400 to-violet-400',
    buttonGradient: 'from-sky-500 via-indigo-600 to-violet-600',
    buttonBorder: 'border-indigo-950',
  },
  {
    id: 'event-horizon',
    title: 'Event Horizon Gauntlet',
    badge: '🌌 Cosmic Trial • Timed Mock Exam',
    ctaLabel: 'Launch Cosmic Exam',
    ctaUnlockedLabel: 'Enter Event Horizon',
    iconUrl: `${FLUENT_3D}Rocket/3D/rocket_3d.png`,
    keywords: [
      'physics', 'astronomy', 'space', 'quantum', 'relativity', 'mechanics',
      'optics', 'thermodynamics', 'energy', 'gravity', 'cosmos', 'wave',
    ],
    cardBg: 'from-[#100C2E] via-[#1F1754] to-[#130D36]',
    cardBorder: 'border-violet-400/40',
    topStrip: 'from-violet-400 via-fuchsia-400 to-pink-500',
    badgeClass: 'bg-violet-400/15 border-violet-400/35 text-violet-200',
    iconBg: 'from-violet-400 via-fuchsia-500 to-pink-500',
    iconBorder: 'border-purple-900',
    titleColor: 'text-violet-100',
    barGradient: 'from-violet-400 via-fuchsia-400 to-pink-400',
    buttonGradient: 'from-violet-500 via-fuchsia-600 to-pink-600',
    buttonBorder: 'border-purple-950',
  },
  {
    id: 'synthesis-vault',
    title: 'The Synthesis Crucible',
    badge: '🧪 Lab Mastery • Timed Mock Exam',
    ctaLabel: 'Start Lab Crucible',
    ctaUnlockedLabel: 'Enter Synthesis Exam',
    iconUrl: `${FLUENT_3D}Test%20tube/3D/test_tube_3d.png`,
    keywords: [
      'chemistry', 'chem', 'organic', 'biochem', 'molecule', 'reaction',
      'acid', 'stoichiometry', 'lab', 'toxic', 'compound', 'enzyme', 'atp',
    ],
    cardBg: 'from-[#170C2E] via-[#2A154F] to-[#140B29]',
    cardBorder: 'border-purple-400/40',
    topStrip: 'from-purple-400 via-fuchsia-400 to-teal-400',
    badgeClass: 'bg-purple-400/15 border-purple-400/35 text-purple-200',
    iconBg: 'from-purple-400 via-violet-500 to-teal-500',
    iconBorder: 'border-purple-900',
    titleColor: 'text-purple-100',
    barGradient: 'from-purple-400 via-fuchsia-400 to-teal-400',
    buttonGradient: 'from-purple-500 via-violet-600 to-teal-600',
    buttonBorder: 'border-purple-950',
  },
  {
    id: 'hall-of-wisdom',
    title: 'Grand Tribunal Examination',
    badge: '⚖️ Final Verdict • Timed Mock Exam',
    ctaLabel: 'Face the Tribunal',
    ctaUnlockedLabel: 'Enter Final Verdict',
    iconUrl: `${FLUENT_3D}Balance%20scale/3D/balance_scale_3d.png`,
    keywords: [
      'law', 'legal', 'constitution', 'civics', 'civil', 'service', 'let',
      'education', 'pedagogy', 'philosophy', 'ethics', 'government', 'politics',
    ],
    cardBg: 'from-[#1E1308] via-[#35210C] to-[#1A1006]',
    cardBorder: 'border-amber-400/45',
    topStrip: 'from-amber-300 via-yellow-400 to-orange-500',
    badgeClass: 'bg-amber-400/15 border-amber-400/35 text-amber-200',
    iconBg: 'from-amber-300 via-yellow-500 to-orange-600',
    iconBorder: 'border-amber-900',
    titleColor: 'text-amber-100',
    barGradient: 'from-amber-300 via-yellow-400 to-orange-400',
    buttonGradient: 'from-amber-500 via-yellow-600 to-orange-600',
    buttonBorder: 'border-amber-950',
  },
  {
    id: 'aurora-summit',
    title: 'Aurora Summit Challenge',
    badge: '❄️ Peak Mastery • Timed Mock Exam',
    ctaLabel: 'Climb the Summit',
    ctaUnlockedLabel: 'Conquer the Summit',
    iconUrl: `${FLUENT_3D}Snow-capped%20mountain/3D/snow-capped_mountain_3d.png`,
    keywords: [
      'geography', 'geology', 'climate', 'earth', 'weather', 'environment',
      'architecture', 'geometry', 'forest', 'botany', 'agriculture',
    ],
    cardBg: 'from-[#071C26] via-[#0F3342] to-[#061822]',
    cardBorder: 'border-emerald-400/40',
    topStrip: 'from-emerald-400 via-cyan-400 to-sky-400',
    badgeClass: 'bg-emerald-400/15 border-emerald-400/35 text-emerald-200',
    iconBg: 'from-emerald-400 via-cyan-500 to-sky-500',
    iconBorder: 'border-cyan-900',
    titleColor: 'text-emerald-100',
    barGradient: 'from-emerald-400 via-cyan-400 to-sky-400',
    buttonGradient: 'from-emerald-500 via-cyan-500 to-sky-600',
    buttonBorder: 'border-cyan-950',
  },
  {
    id: 'executive-case',
    title: 'Executive Capstone Exam',
    badge: '💼 Capstone Trial • Timed Mock Exam',
    ctaLabel: 'Start Capstone Exam',
    ctaUnlockedLabel: 'Enter Executive Exam',
    iconUrl: `${FLUENT_3D}Crown/3D/crown_3d.png`,
    keywords: [
      'business', 'economics', 'finance', 'accounting', 'management', 'marketing',
      'commerce', 'strategy', 'leadership', 'entrepreneur', 'audit',
    ],
    cardBg: 'from-[#0A1C17] via-[#133329] to-[#081713]',
    cardBorder: 'border-emerald-400/40',
    topStrip: 'from-amber-400 via-emerald-400 to-teal-400',
    badgeClass: 'bg-emerald-400/15 border-emerald-400/35 text-emerald-200',
    iconBg: 'from-amber-400 via-emerald-500 to-teal-600',
    iconBorder: 'border-emerald-900',
    titleColor: 'text-emerald-100',
    barGradient: 'from-amber-400 via-emerald-400 to-teal-400',
    buttonGradient: 'from-amber-500 via-emerald-500 to-teal-600',
    buttonBorder: 'border-emerald-950',
  },
  {
    id: 'apex-finale',
    title: 'Apex Mastery Finale',
    badge: '🔥 Grand Finale • Timed Mock Exam',
    ctaLabel: 'Challenge Final Boss',
    ctaUnlockedLabel: 'Enter Final Boss',
    iconUrl: `${FLUENT_3D}Trophy/3D/trophy_3d.png`,
    keywords: ['history', 'war', 'general', 'review', 'exam', 'mock'],
    cardBg: 'from-[#160B24] via-[#261136] to-[#240F20]',
    cardBorder: 'border-amber-400/45',
    topStrip: 'from-amber-400 via-orange-500 to-rose-500',
    badgeClass: 'bg-amber-400/15 border-amber-400/35 text-amber-300',
    iconBg: 'from-amber-300 via-amber-500 to-orange-600',
    iconBorder: 'border-amber-800',
    titleColor: 'text-amber-100',
    barGradient: 'from-amber-400 via-orange-400 to-rose-500',
    buttonGradient: 'from-amber-400 via-orange-500 to-rose-500',
    buttonBorder: 'border-amber-900',
  },
];

function hashCourse(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function selectFinalExamTheme(studyPlan: StudyPlan): FinalExamTheme {
  const nameLower = studyPlan.examName.toLowerCase();
  const haystack = `${nameLower} ${(studyPlan.summary || '').toLowerCase()} ${studyPlan.days
    .map((d) => d.focusTopic.toLowerCase())
    .join(' ')}`;

  let best: FinalExamTheme | null = null;
  let bestScore = 0;

  for (const theme of FINAL_EXAM_THEMES) {
    let score = 0;
    for (const kw of theme.keywords) {
      if (nameLower.includes(kw)) score += 6;
      else if (haystack.includes(kw)) score += 2;
    }
    if (score > bestScore) {
      bestScore = score;
      best = theme;
    }
  }

  if (best && bestScore > 0) return best;
  return FINAL_EXAM_THEMES[hashCourse(studyPlan.examName) % FINAL_EXAM_THEMES.length];
}
