import type { Flashcard, QuizQuestion, StudyPlan } from '../types';

export interface ExamPack {
  id: string;
  emoji: string;
  title: string;
  subtitle: string;
  plan: StudyPlan;
  questions: QuizQuestion[];
  flashcards: Flashcard[];
}

const futureDate = (daysAhead: number) => {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
};

const nowIso = () => new Date().toISOString();

function mkCard(
  id: string,
  topic: string,
  front: string,
  back: string,
  mnemonic?: string
): Flashcard {
  return {
    id,
    topic,
    front,
    back,
    mnemonic,
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    nextReviewAt: nowIso(),
  };
}

export const EXAM_PACKS: ExamPack[] = [
  {
    id: 'pnle-nclex',
    emoji: '🩺',
    title: 'PNLE / NCLEX Nursing',
    subtitle: 'Med-Surg, Pharma, Maternal & Prioritization',
    plan: {
      id: 'pack-pnle',
      examName: 'PNLE / NCLEX Nursing Board Exam',
      targetScore: '90%+',
      examDate: futureDate(21),
      dailyMinutes: 45,
      createdAt: nowIso(),
      summary:
        'High-yield board review covering ABCs prioritization, critical pharmacology antidotes, maternal-child emergencies, and acid-base balance.',
      days: [
        {
          id: 'pnle-d1',
          dayNumber: 1,
          label: 'Unit 1 — Clinical Prioritization & ABCs',
          focusTopic: 'Prioritization & Triage',
          tasks: [
            {
              id: 'pnle-t1',
              title: 'Airway, Breathing & Circulation Triage Drill',
              topic: 'Prioritization & ABCs',
              durationMinutes: 12,
              type: 'quiz',
              completed: false,
            },
            {
              id: 'pnle-t2',
              title: 'Critical Antidotes & Lab Values Cards',
              topic: 'Pharmacology',
              durationMinutes: 10,
              type: 'flashcards',
              completed: false,
            },
          ],
        },
        {
          id: 'pnle-d2',
          dayNumber: 2,
          label: 'Unit 2 — Pharmacology & Med-Surg',
          focusTopic: 'High-Alert Meds & Acid-Base',
          tasks: [
            {
              id: 'pnle-t3',
              title: 'High-Alert Medication Safety Quiz',
              topic: 'Pharmacology',
              durationMinutes: 15,
              type: 'quiz',
              completed: false,
            },
            {
              id: 'pnle-t4',
              title: 'ABG Interpretation & Electrolytes',
              topic: 'Med-Surg',
              durationMinutes: 15,
              type: 'quiz',
              completed: false,
            },
          ],
        },
      ],
    },
    questions: [
      {
        id: 'pnle-q1',
        topic: 'Pharmacology',
        difficulty: 'medium',
        question:
          'A client receiving IV heparin develops severe bleeding and an aPTT of 110 seconds. Which antidote should the nurse prepare to administer?',
        options: [
          'Vitamin K (Phytonadione)',
          'Protamine sulfate',
          'Flumazenil',
          'Naloxone',
        ],
        correctIndex: 1,
        explanation:
          'Protamine sulfate reverses heparin toxicity. Vitamin K reverses warfarin, flumazenil reverses benzodiazepines, and naloxone reverses opioids.',
        hint: 'Remember: Heparin → Protamine; Warfarin → Vitamin K.',
      },
      {
        id: 'pnle-q2',
        topic: 'Prioritization & ABCs',
        difficulty: 'hard',
        question:
          'Which client should the nurse assess FIRST after receiving shift report?',
        options: [
          'A client with COPD whose SpO2 is 90% on 2L nasal cannula',
          'A post-thyroidectomy client reporting tingling around the lips and stridor',
          'A diabetic client with a fasting blood glucose of 185 mg/dL',
          'A client 2 days post-op requesting pain medication rated 7/10',
        ],
        correctIndex: 1,
        explanation:
          'Stridor after thyroidectomy signals acute airway obstruction (laryngeal edema/hypocalcemic laryngospasm)—an immediate Airway emergency.',
        hint: 'Always look for acute Airway compromise first!',
      },
      {
        id: 'pnle-q3',
        topic: 'Med-Surg',
        difficulty: 'medium',
        question:
          'A client has pH 7.28, PaCO2 54 mmHg, and HCO3- 24 mEq/L. How should the nurse interpret this ABG?',
        options: [
          'Uncompensated respiratory acidosis',
          'Uncompensated metabolic acidosis',
          'Compensated respiratory alkalosis',
          'Partially compensated metabolic alkalosis',
        ],
        correctIndex: 0,
        explanation:
          'pH < 7.35 is acidotic, PaCO2 > 45 is elevated (respiratory cause), and normal HCO3- (22–26) shows no renal compensation yet.',
        hint: 'Use ROME: Respiratory Opposite, Metabolic Equal.',
      },
      {
        id: 'pnle-q4',
        topic: 'Pharmacology',
        difficulty: 'medium',
        question:
          'Before administering digoxin to an adult client, which assessment finding requires the nurse to HOLD the dose and notify the provider?',
        options: [
          'Blood pressure 128/76 mmHg',
          'Apical pulse of 52 beats/minute',
          'Serum potassium of 4.1 mEq/L',
          'Respiratory rate of 18 breaths/minute',
        ],
        correctIndex: 1,
        explanation:
          'Digoxin slows AV node conduction. Hold digoxin in adults if the apical pulse is below 60 bpm (and watch for hypokalemia < 3.5, which increases toxicity).',
        hint: 'Always check the apical pulse for a full minute before digoxin.',
      },
      {
        id: 'pnle-q5',
        topic: 'Maternal & Child',
        difficulty: 'hard',
        question:
          'A pregnant client receiving magnesium sulfate for severe preeclampsia has absent deep tendon reflexes and a respiratory rate of 10/min. What is the priority antidote?',
        options: [
          'Calcium gluconate',
          'Atropine sulfate',
          'Potassium chloride',
          'Acetylcysteine',
        ],
        correctIndex: 0,
        explanation:
          'Absent DTRs and RR < 12 indicate magnesium toxicity. Stop the infusion immediately and administer Calcium gluconate.',
        hint: 'Calcium competes directly with magnesium at neuromuscular junctions.',
      },
    ],
    flashcards: [
      mkCard(
        'pnle-fc1',
        'Pharmacology',
        'What are the antidotes for Heparin, Warfarin, Opioids, and Magnesium Sulfate?',
        'Heparin → Protamine sulfate; Warfarin → Vitamin K; Opioids → Naloxone; Magnesium → Calcium gluconate.',
        'HeP (Heparin-Protamine), War-K (Warfarin-Vit K), Mag-Cal!'
      ),
      mkCard(
        'pnle-fc2',
        'Med-Surg',
        'Normal adult ABG values for pH, PaCO2, and HCO3-?',
        'pH: 7.35–7.45 | PaCO2: 35–45 mmHg | HCO3-: 22–26 mEq/L.',
        'Notice 35–45 appears in BOTH pH (.35–.45) and PaCO2 (35–45)!'
      ),
    ],
  },
  {
    id: 'let-teachers',
    emoji: '📚',
    title: 'LET Board Exam',
    subtitle: 'ProfEd, GenEd, Pedagogy & Assessment',
    plan: {
      id: 'pack-let',
      examName: 'LET Licensure Exam for Teachers',
      targetScore: '88%+',
      examDate: futureDate(21),
      dailyMinutes: 40,
      createdAt: nowIso(),
      summary:
        'Focused review of Child & Adolescent Development, Assessment of Learning, Curriculum Development, and Philippine Education Laws.',
      days: [
        {
          id: 'let-d1',
          dayNumber: 1,
          label: 'Unit 1 — Learning Theories & Pedagogy',
          focusTopic: 'Piaget, Vygotsky & Bloom',
          tasks: [
            {
              id: 'let-t1',
              title: 'Educational Psychology & Theories Drill',
              topic: 'Learning Theories',
              durationMinutes: 12,
              type: 'quiz',
              completed: false,
            },
            {
              id: 'let-t2',
              title: 'Key Theorists Flashcards',
              topic: 'Learning Theories',
              durationMinutes: 10,
              type: 'flashcards',
              completed: false,
            },
          ],
        },
        {
          id: 'let-d2',
          dayNumber: 2,
          label: 'Unit 2 — Assessment & Education Laws',
          focusTopic: 'Validity, Reliability & RA 7836',
          tasks: [
            {
              id: 'let-t3',
              title: 'Assessment & Rubrics Practice',
              topic: 'Assessment of Learning',
              durationMinutes: 15,
              type: 'quiz',
              completed: false,
            },
          ],
        },
      ],
    },
    questions: [
      {
        id: 'let-q1',
        topic: 'Learning Theories',
        difficulty: 'easy',
        question:
          'According to Vygotsky, what is the gap between what a learner can do independently and what they can achieve with guidance?',
        options: [
          'Schema accommodation',
          'Zone of Proximal Development (ZPD)',
          'Operant conditioning',
          'Classical extinction',
        ],
        correctIndex: 1,
        explanation:
          'Vygotsky defined the Zone of Proximal Development (ZPD) as the range of tasks a learner can complete with scaffolding from a More Knowledgeable Other (MKO).',
      },
      {
        id: 'let-q2',
        topic: 'Assessment of Learning',
        difficulty: 'medium',
        question:
          'A teacher gives a short ungraded diagnostic quiz before starting a new unit to adjust instruction. What type of assessment is this?',
        options: [
          'Summative assessment',
          'Assessment FOR learning (Formative)',
          'Norm-referenced grading',
          'High-stakes certification',
        ],
        correctIndex: 1,
        explanation:
          'Assessment FOR learning (formative/diagnostic) guides and improves ongoing teaching and learning, whereas Assessment OF learning is summative.',
      },
      {
        id: 'let-q3',
        topic: 'Learning Theories',
        difficulty: 'medium',
        question:
          'In Revised Bloom’s Taxonomy, which cognitive level is the HIGHEST?',
        options: ['Evaluating', 'Analyzing', 'Creating', 'Applying'],
        correctIndex: 2,
        explanation:
          'Anderson & Krathwohl’s Revised Bloom’s Taxonomy order from lowest to highest: Remembering → Understanding → Applying → Analyzing → Evaluating → Creating.',
      },
      {
        id: 'let-q4',
        topic: 'Assessment of Learning',
        difficulty: 'hard',
        question:
          'A test produces very consistent scores across repeated administrations, yet fails to measure the intended learning objectives. The test is:',
        options: [
          'Valid but not reliable',
          'Reliable but not valid',
          'Both valid and reliable',
          'Neither valid nor reliable',
        ],
        correctIndex: 1,
        explanation:
          'Reliability is consistency; validity is accuracy in measuring the target objective. A test can be reliable without being valid, but a valid test must be reliable.',
      },
    ],
    flashcards: [
      mkCard(
        'let-fc1',
        'Learning Theories',
        'Revised Bloom’s Taxonomy levels (lowest to highest)?',
        'Remembering, Understanding, Applying, Analyzing, Evaluating, Creating.',
        'R-U-A-A-E-C ("Really Useful Apples Always Eat Cake").'
      ),
      mkCard(
        'let-fc2',
        'Assessment of Learning',
        'Difference between Assessment FOR, OF, and AS learning?',
        'FOR = formative (guides teaching); OF = summative (grades mastery); AS = self-assessment (metacognition).',
        'FOR teaching, OF results, AS self-reflection.'
      ),
    ],
  },
  {
    id: 'civil-service',
    emoji: '🏛️',
    title: 'PH Civil Service Exam',
    subtitle: 'Numerical, Verbal, Constitution & Logic',
    plan: {
      id: 'pack-cse',
      examName: 'Philippine Civil Service Exam (Professional)',
      targetScore: '85%+',
      examDate: futureDate(21),
      dailyMinutes: 35,
      createdAt: nowIso(),
      summary:
        'High-speed drills on Quantitative Reasoning, Verbal Analogy, 1987 Philippine Constitution, and RA 6713 Code of Conduct.',
      days: [
        {
          id: 'cse-d1',
          dayNumber: 1,
          label: 'Unit 1 — Constitution & RA 6713',
          focusTopic: 'General Information & Ethics',
          tasks: [
            {
              id: 'cse-t1',
              title: '1987 Constitution & RA 6713 Drill',
              topic: 'Philippine Constitution',
              durationMinutes: 12,
              type: 'quiz',
              completed: false,
            },
            {
              id: 'cse-t2',
              title: 'Numerical & Word Problem Sprint',
              topic: 'Numerical Reasoning',
              durationMinutes: 15,
              type: 'quiz',
              completed: false,
            },
          ],
        },
      ],
    },
    questions: [
      {
        id: 'cse-q1',
        topic: 'Philippine Constitution',
        difficulty: 'easy',
        question:
          'Under the 1987 Philippine Constitution, which branch of government has the sole power to declare the existence of a state of war?',
        options: [
          'The President',
          'The Supreme Court',
          'Congress (by 2/3 vote of both Houses voting separately)',
          'The Department of National Defense',
        ],
        correctIndex: 2,
        explanation:
          'Article VI, Section 23 grants Congress, by a vote of two-thirds of both Houses in joint session assembled, voting separately, the sole power to declare a state of war.',
      },
      {
        id: 'cse-q2',
        topic: 'Numerical Reasoning',
        difficulty: 'medium',
        question:
          'A jacket originally priced at ₱2,000 is discounted by 20%, and then an additional 10% off the sale price is applied. What is the final price?',
        options: ['₱1,400', '₱1,440', '₱1,500', '₱1,460'],
        correctIndex: 1,
        explanation:
          '20% off ₱2,000 = ₱1,600. Then 10% off ₱1,600 = ₱160 discount → ₱1,600 - ₱160 = ₱1,440. Successive discounts multiply (0.8 × 0.9 = 0.72), not add!',
      },
      {
        id: 'cse-q3',
        topic: 'RA 6713 Ethics',
        difficulty: 'medium',
        question:
          'Under RA 6713 (Code of Conduct for Public Officials), within how many working days must public officials act on letters and requests from the public?',
        options: ['5 working days', '10 working days', '15 working days', '30 working days'],
        correctIndex: 2,
        explanation:
          'Section 5(a) of RA 6713 requires public officials and employees to respond to letters, telegrams, or other means of communication within 15 working days from receipt.',
      },
      {
        id: 'cse-q4',
        topic: 'Verbal Logic',
        difficulty: 'easy',
        question:
          'Choose the word that completes the analogy: ARCHITECT : BLUEPRINT :: COMPOSER : ____',
        options: ['Symphony', 'Score', 'Orchestra', 'Violin'],
        correctIndex: 1,
        explanation:
          'An architect creates a blueprint as the written plan for a building; a composer creates a musical score as the written plan for a performance.',
      },
    ],
    flashcards: [
      mkCard(
        'cse-fc1',
        'RA 6713 Ethics',
        'What is the 15-working-day rule under RA 6713?',
        'Public officials must respond to all letters and requests from the public within 15 working days from receipt.',
        'RA 6713 = 15 working days!'
      ),
    ],
  },
  {
    id: 'computer-science',
    emoji: '💻',
    title: 'Computer Science & DSA',
    subtitle: 'Big-O, Trees, Graphs, OS & Networks',
    plan: {
      id: 'pack-cs',
      examName: 'Computer Science & Algorithms',
      targetScore: '92%+',
      examDate: futureDate(14),
      dailyMinutes: 35,
      createdAt: nowIso(),
      summary:
        'Master time/space complexity, core data structures, graph traversals, OS deadlocks, and TCP/HTTP fundamentals.',
      days: [
        {
          id: 'cs-d1',
          dayNumber: 1,
          label: 'Unit 1 — Big-O & Data Structures',
          focusTopic: 'Complexity & Trees',
          tasks: [
            {
              id: 'cs-t1',
              title: 'Big-O & Data Structures Speed Drill',
              topic: 'Algorithms & Complexity',
              durationMinutes: 12,
              type: 'quiz',
              completed: false,
            },
            {
              id: 'cs-t2',
              title: 'Core CS Flashcards',
              topic: 'Data Structures',
              durationMinutes: 10,
              type: 'flashcards',
              completed: false,
            },
          ],
        },
      ],
    },
    questions: [
      {
        id: 'cs-q1',
        topic: 'Algorithms & Complexity',
        difficulty: 'easy',
        question:
          'What is the average-case time complexity of looking up a key in a well-implemented Hash Table?',
        options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
        correctIndex: 0,
        explanation:
          'A hash function maps keys directly to bucket indices in constant O(1) average time (worst case O(n) only if all keys collide).',
      },
      {
        id: 'cs-q2',
        topic: 'Data Structures',
        difficulty: 'medium',
        question:
          'Which graph traversal algorithm guarantees finding the shortest path (fewest edges) in an UNWEIGHTED graph?',
        options: [
          'Depth-First Search (DFS)',
          'Breadth-First Search (BFS)',
          'Post-order traversal',
          'Topological sort',
        ],
        correctIndex: 1,
        explanation:
          'BFS explores nodes level by level using a Queue, guaranteeing the first time you reach a node is via the minimum number of edges.',
      },
      {
        id: 'cs-q3',
        topic: 'Operating Systems',
        difficulty: 'hard',
        question:
          'Which of the following is NOT one of the 4 Coffman necessary conditions for a deadlock?',
        options: [
          'Mutual exclusion',
          'Hold and wait',
          'Circular wait',
          'Preemptive scheduling',
        ],
        correctIndex: 3,
        explanation:
          'The 4 Coffman conditions are Mutual Exclusion, Hold and Wait, NO Preemption, and Circular Wait. Allowing preemption actually prevents deadlock!',
      },
      {
        id: 'cs-q4',
        topic: 'Algorithms & Complexity',
        difficulty: 'medium',
        question:
          'What is the worst-case time complexity of Merge Sort?',
        options: ['O(n)', 'O(n log n)', 'O(n²)', 'O(log n)'],
        correctIndex: 1,
        explanation:
          'Merge Sort always splits the array in half (log n levels) and merges n elements per level → guaranteed O(n log n) even in the worst case.',
      },
    ],
    flashcards: [
      mkCard(
        'cs-fc1',
        'Operating Systems',
        'What are the 4 Coffman conditions required for Deadlock?',
        '1) Mutual Exclusion, 2) Hold & Wait, 3) No Preemption, 4) Circular Wait.',
        'M-H-N-C: "My House Needs Chairs".'
      ),
    ],
  },
];
