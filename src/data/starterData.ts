import type {
  AppSettings,
  ChatMessage,
  Flashcard,
  QuizAttempt,
  QuizQuestion,
  StudyMaterial,
  StudyPlan,
} from '../types';

const nowIso = () => new Date().toISOString();
const futureDate = (daysAhead: number) => {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
};

export const DEFAULT_SETTINGS: AppSettings = {
  aiProvider: 'auto',
  aiModel: 'auto',
  adminKeys: {},
  ollamaUrl: 'http://localhost:11434',
  kaggleTtsUrl: '',
  geminiApiKey: '',
  geminiModel: 'gemini-3-flash-preview',
  darkMode: false,
  voiceEnabled: true,
  autoSpeakOnMiss: true,
  allowSpicyBanter: false,
  voxaVoice: 'Zephyr',
  tutorLanguage: 'english',
  tutorAttitude: 'encouraging',
  customAttitude: '',
  studentName: 'Scholar',
  activeExam: 'General Biology & Human Physiology',
  hasOnboarded: false,
};

export const STARTER_STUDY_PLAN: StudyPlan = {
  id: 'starter-plan-1',
  examName: 'General Biology & Human Physiology',
  targetScore: '92%+',
  examDate: futureDate(14),
  dailyMinutes: 45,
  createdAt: nowIso(),
  summary:
    'A balanced 5-day high-yield sprint focusing on Cellular Bioenergetics, Genetics, Neurobiology, and Cardiovascular Physiology using active recall and spaced repetition.',
  days: [
    {
      id: 'sday-1',
      dayNumber: 1,
      label: 'Day 1 — Cellular Bioenergetics',
      focusTopic: 'Cellular Respiration & ATP',
      tasks: [
        {
          id: 'st-1',
          title: 'Review Glycolysis vs. Oxidative Phosphorylation',
          topic: 'Cellular Respiration',
          durationMinutes: 15,
          type: 'reading',
          completed: true,
          description: 'Focus on net ATP yield, electron carriers (NADH, FADH2), and cellular locations.',
        },
        {
          id: 'st-2',
          title: 'Complete 5-question Bioenergetics Drill',
          topic: 'Cellular Respiration',
          durationMinutes: 15,
          type: 'quiz',
          completed: false,
          description: 'Test your understanding of chemiosmosis and fermentation pathways.',
        },
        {
          id: 'st-3',
          title: 'Clear due Cell Biology flashcards',
          topic: 'Cell Biology',
          durationMinutes: 15,
          type: 'flashcards',
          completed: false,
          description: 'Use Honest Rating (Again / Hard / Good / Easy) to train your memory curve.',
        },
      ],
    },
    {
      id: 'sday-2',
      dayNumber: 2,
      label: 'Day 2 — Molecular Genetics',
      focusTopic: 'DNA Replication & Transcription',
      tasks: [
        {
          id: 'st-4',
          title: 'Map leading vs. lagging strand enzymes',
          topic: 'Molecular Genetics',
          durationMinutes: 15,
          type: 'reading',
          completed: false,
          description: 'Distinguish Helicase, Primase, DNA Pol III, and Ligase roles.',
        },
        {
          id: 'st-5',
          title: 'Ask Voxa to quiz you on RNA processing',
          topic: 'Molecular Genetics',
          durationMinutes: 15,
          type: 'review',
          completed: false,
          description: 'Cover 5-prime cap, poly-A tail, and intron splicing.',
        },
        {
          id: 'st-6',
          title: 'Genetics practice quiz',
          topic: 'Molecular Genetics',
          durationMinutes: 15,
          type: 'quiz',
          completed: false,
          description: 'Aim for 80%+ accuracy on mutation impact questions.',
        },
      ],
    },
    {
      id: 'sday-3',
      dayNumber: 3,
      label: 'Day 3 — Neurobiology & Action Potentials',
      focusTopic: 'Membrane Potential & Synapses',
      tasks: [
        {
          id: 'st-7',
          title: 'Trace Na+/K+ channel phases of an action potential',
          topic: 'Neurobiology',
          durationMinutes: 20,
          type: 'reading',
          completed: false,
          description: 'Depolarization, repolarization, hyperpolarization, and refractory periods.',
        },
        {
          id: 'st-8',
          title: 'Neurobiology spaced repetition sprint',
          topic: 'Neurobiology',
          durationMinutes: 10,
          type: 'flashcards',
          completed: false,
          description: 'Lock in threshold voltages and neurotransmitter mechanisms.',
        },
        {
          id: 'st-9',
          title: 'Weak-area targeted review',
          topic: 'Weak Areas',
          durationMinutes: 15,
          type: 'review',
          completed: false,
          description: 'Re-test any questions missed during Days 1 and 2.',
        },
      ],
    },
  ],
};

export const STARTER_QUESTIONS: QuizQuestion[] = [
  {
    id: 'sq-1',
    topic: 'Cellular Respiration',
    difficulty: 'medium',
    question:
      'Where does the proton (H+) gradient directly responsible for ATP synthase activity accumulate during aerobic respiration in eukaryotes?',
    options: [
      'Mitochondrial intermembrane space',
      'Cytosol outside the outer mitochondrial membrane',
      'Mitochondrial matrix',
      'Lumen of the smooth endoplasmic reticulum',
    ],
    correctIndex: 0,
    explanation:
      'Complexes I, III, and IV of the electron transport chain pump H+ ions from the mitochondrial matrix into the intermembrane space. Protons then flow back down their electrochemical gradient through ATP synthase into the matrix to phosphorylate ADP into ATP.',
    hint: 'Protons are pumped outward across the inner mitochondrial membrane.',
  },
  {
    id: 'sq-2',
    topic: 'Molecular Genetics',
    difficulty: 'medium',
    question:
      'Which enzyme is responsible for joining Okazaki fragments together on the lagging strand during DNA replication?',
    options: ['DNA Helicase', 'RNA Primase', 'DNA Ligase', 'Topoisomerase II'],
    correctIndex: 2,
    explanation:
      'DNA Ligase seals the phosphodiester backbone nicks between adjacent Okazaki fragments after DNA Polymerase I replaces the RNA primers with DNA.',
    hint: 'Think of the enzyme that "ligates" or seals sugar-phosphate bonds.',
  },
  {
    id: 'sq-3',
    topic: 'Neurobiology',
    difficulty: 'hard',
    question:
      'During the rising (depolarization) phase of a neuronal action potential, which event directly causes the membrane potential to shoot toward +30 mV?',
    options: [
      'Opening of voltage-gated potassium (K+) channels allowing K+ efflux',
      'Opening of voltage-gated sodium (Na+) channels allowing rapid Na+ influx',
      'Increased activity of the Na+/K+ ATPase pump',
      'Opening of ligand-gated chloride (Cl-) channels',
    ],
    correctIndex: 1,
    explanation:
      'Once threshold (~ -55 mV) is reached, voltage-gated Na+ channels open rapidly. Because Na+ is concentrated outside the cell and the inside is negative, Na+ rushes inward, depolarizing the membrane.',
    hint: 'Which ion has a positive equilibrium potential around +60 mV?',
  },
  {
    id: 'sq-4',
    topic: 'Cardiovascular Physiology',
    difficulty: 'easy',
    question:
      'Which blood vessels carry oxygenated blood from the lungs back to the left atrium of the heart?',
    options: [
      'Pulmonary arteries',
      'Superior vena cava',
      'Pulmonary veins',
      'Coronary sinus',
    ],
    correctIndex: 2,
    explanation:
      'Veins always carry blood TOWARD the heart. The pulmonary veins are the notable exception that carry oxygen-rich blood from the lungs into the left atrium.',
    hint: 'Remember: Arteries Away, Veins Visit (return to) the heart.',
  },
  {
    id: 'sq-5',
    topic: 'Cellular Respiration',
    difficulty: 'hard',
    question:
      'What is the primary purpose of fermentation (e.g., lactic acid fermentation) under anaerobic conditions?',
    options: [
      'To generate 32 ATP directly inside the mitochondria',
      'To regenerate NAD+ so glycolysis can continue producing ATP',
      'To convert pyruvate directly into acetyl-CoA',
      'To synthesize oxygen gas for the electron transport chain',
    ],
    correctIndex: 1,
    explanation:
      'Without oxygen as the final electron acceptor, the ETC halts and NADH accumulates. Fermentation oxidizes NADH back into NAD+, which glycolysis requires to keep generating a net 2 ATP per glucose.',
    hint: 'Glycolysis stalls if a crucial electron carrier runs out.',
  },
  {
    id: 'sq-6',
    topic: 'Molecular Genetics',
    difficulty: 'easy',
    question:
      'In eukaryotic cells, which post-transcriptional modification removes non-coding introns from pre-mRNA?',
    options: [
      'Spliceosome-mediated splicing',
      '5-prime guanosine capping',
      'Polyadenylation',
      'Ribosomal translocation',
    ],
    correctIndex: 0,
    explanation:
      'The spliceosome excises introns (intervening sequences) and joins exons (expressed sequences) together to form mature mRNA ready for translation.',
    hint: 'Exons are EXpressed; introns stay IN the nucleus.',
  },
];

export const STARTER_FLASHCARDS: Flashcard[] = [
  {
    id: 'sfc-1',
    topic: 'Cellular Respiration',
    front: 'What is the net ATP, NADH, and pyruvate output of Glycolysis per glucose molecule?',
    back: 'Net 2 ATP, 2 NADH, and 2 Pyruvate molecules (occurs in the cytosol and does not require oxygen).',
    mnemonic: 'Glycolysis = 2-2-2 in the Cytoplasm.',
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    nextReviewAt: nowIso(),
  },
  {
    id: 'sfc-2',
    topic: 'Neurobiology',
    front: 'What maintains the resting membrane potential (~ -70 mV) of a neuron?',
    back: 'The Na+/K+ ATPase pump (pumps 3 Na+ out, 2 K+ in) combined with K+ leak channels that allow K+ to diffuse outward.',
    mnemonic: '3-2-1 NOKIA: 3 Na+ Out, 2 K+ In, 1 ATP.',
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    nextReviewAt: nowIso(),
  },
  {
    id: 'sfc-3',
    topic: 'Molecular Genetics',
    front: 'In which direction do DNA Polymerase and RNA Polymerase always synthesize new nucleic acid strands?',
    back: 'Always 5′ → 3′ (reading the template strand in the 3′ → 5′ direction).',
    mnemonic: 'Read UP (3→5), Write DOWN (5→3).',
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    nextReviewAt: nowIso(),
  },
  {
    id: 'sfc-4',
    topic: 'Cardiovascular Physiology',
    front: 'What is the formula for Cardiac Output (CO)?',
    back: 'CO = Heart Rate (HR) × Stroke Volume (SV). Typical resting CO is ~5 L/min.',
    mnemonic: 'Output = Beats × Volume per beat.',
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    nextReviewAt: nowIso(),
  },
];

export const STARTER_ATTEMPTS: QuizAttempt[] = [
  {
    id: 'att-1',
    title: 'Diagnostic Biology Check',
    mode: 'practice',
    topic: 'Cellular Respiration',
    totalQuestions: 5,
    correctCount: 4,
    scorePercent: 80,
    durationSeconds: 185,
    missedTopics: ['Neurobiology'],
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
];

export const STARTER_MATERIALS: StudyMaterial[] = [
  {
    id: 'mat-1',
    title: 'High-Yield Cellular Respiration Notes',
    fileName: 'bioenergetics-summary.md',
    fileType: 'md',
    content:
      'Cellular respiration converts biochemical energy from nutrients into ATP. Glycolysis occurs in the cytosol, yielding 2 pyruvate, 2 NADH, and a net 2 ATP. Pyruvate oxidation links glycolysis to the Citric Acid Cycle in the mitochondrial matrix. Finally, oxidative phosphorylation along the inner mitochondrial membrane uses the electron transport chain to establish a proton-motive force across the intermembrane space, driving ATP synthase to yield ~26-28 ATP.',
    wordCount: 68,
    summary:
      'Covers the 4 stages of aerobic respiration—Glycolysis, Pyruvate Oxidation, Citric Acid Cycle, and Oxidative Phosphorylation—highlighting ATP yields and mitochondrial compartments.',
    keyTopics: [
      'Glycolysis',
      'Citric Acid Cycle',
      'Electron Transport Chain',
      'Chemiosmosis & ATP Synthase',
    ],
    uploadedAt: nowIso(),
  },
];

export const STARTER_CHAT: ChatMessage[] = [
  {
    id: 'chat-welcome',
    role: 'assistant',
    content:
      "Hi! I'm **Voxa**, your Wissavox AI Tutor. Ask me to explain any tough concept step by step, break down a missed quiz question, or give you a quick spoken weak-topic recap. What are we mastering today?",
    timestamp: nowIso(),
  },
];
