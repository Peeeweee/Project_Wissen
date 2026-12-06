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
  {
    id: 'ple-medicine',
    emoji: '⚕️',
    title: 'PLE Physician Licensure (PRC TOS)',
    subtitle: 'Biochem, Patho, Pharma, IM, OB-Gyn & Surgery',
    plan: {
      id: 'pack-ple',
      examName: 'PLE — Physician Licensure Exam (PRC TOS)',
      targetScore: '85%+ (No subject < 60%)',
      examDate: futureDate(30),
      dailyMinutes: 60,
      createdAt: nowIso(),
      summary:
        'PRC Table of Specifications aligned board review spanning Basic Sciences (Anatomy, Biochem, Physio, Patho, Micro, Pharma) and Clinical Sciences (IM, Surgery, Pedia, OB-Gyn, PrevMed, Legal Med).',
      days: [
        {
          id: 'ple-d1',
          dayNumber: 1,
          label: 'Unit 1 — Pharmacology & Pathology High-Yield',
          focusTopic: 'Autonomic Drugs & Cell Injury',
          tasks: [
            {
              id: 'ple-t1',
              title: 'Autonomic & Cardiovascular Pharmacology Drill',
              topic: 'Pharmacology',
              durationMinutes: 20,
              type: 'quiz',
              completed: false,
            },
            {
              id: 'ple-t2',
              title: 'Pathognomonic Findings Flashcards',
              topic: 'Pathology',
              durationMinutes: 15,
              type: 'flashcards',
              completed: false,
            },
          ],
        },
        {
          id: 'ple-d2',
          dayNumber: 2,
          label: 'Unit 2 — Internal Medicine & OB-Gyn',
          focusTopic: 'Cardiology, Endocrine & Maternal Emergencies',
          tasks: [
            {
              id: 'ple-t3',
              title: 'Internal Medicine Clinical Vignettes',
              topic: 'Internal Medicine',
              durationMinutes: 25,
              type: 'quiz',
              completed: false,
            },
          ],
        },
      ],
    },
    questions: [
      {
        id: 'ple-q1',
        topic: 'Pharmacology',
        difficulty: 'hard',
        question:
          'A 62-year-old male with hypertension and benign prostatic hyperplasia (BPH) is started on an antihypertensive that relaxes both vascular smooth muscle and prostatic stroma. Which drug fits this profile?',
        options: ['Prazosin', 'Propranolol', 'Losartan', 'Amlodipine'],
        correctIndex: 0,
        explanation:
          'Prazosin is a selective $\\alpha_1$-adrenergic antagonist that causes vasodilation (lowering BP) and relaxes smooth muscle in the bladder neck/prostate.',
        optionRationales: [
          'Correct: Selective alpha-1 blockade lowers BP and relieves BPH urinary obstruction.',
          'Non-selective beta-blocker; does not relax prostatic smooth muscle.',
          'ARB; lowers BP via AT1 blockade without direct BPH relief.',
          'Dihydropyridine CCB; dilates arterioles but does not target alpha-1 receptors in the prostate.',
        ],
        hint: 'Think of selective $\\alpha_1$-blockers ending in "-zosin".',
      },
      {
        id: 'ple-q2',
        topic: 'Pathology',
        difficulty: 'medium',
        question:
          'Which histologic finding is pathognomonic for Rheumatic Heart Disease?',
        options: [
          'Aschoff bodies with Anitschkow cells',
          'Negri bodies in Purkinje cells',
          'Councilman bodies in hepatocytes',
          'Lewy bodies in substantia nigra',
        ],
        correctIndex: 0,
        explanation:
          'Aschoff bodies (foci of fibrinoid necrosis surrounded by lymphocytes and caterpillar-like Anitschkow macrophages) are pathognomonic for rheumatic fever/heart disease.',
        optionRationales: [
          'Correct: Classic granulomatous myocardial lesion of Rheumatic Heart Disease.',
          'Pathognomonic for Rabies viral infection.',
          'Apoptotic hepatocytes seen in Yellow Fever and viral hepatitis.',
          'Alpha-synuclein inclusions seen in Parkinson disease.',
        ],
      },
      {
        id: 'ple-q3',
        topic: 'Internal Medicine',
        difficulty: 'hard',
        question:
          'A patient presents with severe tearing chest pain radiating to the back, BP 190/110 mmHg in the right arm and 145/85 mmHg in the left arm. What is the FIRST-LINE IV medication to reduce aortic wall shear stress?',
        options: [
          'IV Esmolol (beta-blocker)',
          'IV Nitroprusside alone',
          'IV Heparin infusion',
          'Sublingual nitroglycerin',
        ],
        correctIndex: 0,
        explanation:
          'In acute aortic dissection, always administer an IV beta-blocker (esmolol or labetalol) FIRST to reduce heart rate ($<60$ bpm) and $dP/dt$ shear stress before adding vasodilators.',
        optionRationales: [
          'Correct: Lowers HR and shear stress first; prevents reflex tachycardia.',
          'Vasodilator alone triggers reflex tachycardia, worsening aortic tearing.',
          'Anticoagulation is contraindicated in acute aortic dissection.',
          'Does not adequately control heart rate or shear stress.',
        ],
      },
    ],
    flashcards: [
      mkCard(
        'ple-fc1',
        'Internal Medicine',
        'What is the classic triad of Cardiac Tamponade (Beck’s Triad)?',
        'Hypotension, Jugular Venous Distension (JVD), and Muffled Heart Sounds.',
        '3 Ds: Distant heart sounds, Distended neck veins, Decreased BP!'
      ),
    ],
  },
  {
    id: 'nmat-med',
    emoji: '🔬',
    title: 'NMAT Medical Admission (PH)',
    subtitle: 'Quantitative, Physics, Chemistry, Bio & Social Sci',
    plan: {
      id: 'pack-nmat',
      examName: 'NMAT — National Medical Admission Test',
      targetScore: '90+ Percentile Rank',
      examDate: futureDate(28),
      dailyMinutes: 45,
      createdAt: nowIso(),
      summary:
        'High-speed NMAT prep targeting 90+ PR across Part 1 (Verbal, Inductive, Quantitative, Perceptual) and Part 2 (Biology, Physics, Social Science, Chemistry).',
      days: [
        {
          id: 'nmat-d1',
          dayNumber: 1,
          label: 'Unit 1 — Physics & Quantitative Speed',
          focusTopic: 'Kinematics, Circuits & Algebra',
          tasks: [
            {
              id: 'nmat-t1',
              title: 'Physics Formulas & Circuits Speed Drill',
              topic: 'Physics',
              durationMinutes: 15,
              type: 'quiz',
              completed: false,
            },
            {
              id: 'nmat-t2',
              title: 'High-Yield NMAT Equations Cards',
              topic: 'Physics & Chemistry',
              durationMinutes: 12,
              type: 'flashcards',
              completed: false,
            },
          ],
        },
      ],
    },
    questions: [
      {
        id: 'nmat-q1',
        topic: 'Physics',
        difficulty: 'medium',
        question:
          'Two resistors of $R_1 = 6\\,\\Omega$ and $R_2 = 3\\,\\Omega$ are connected in parallel across a $12\\,\\text{V}$ battery. What is the total current drawn from the battery?',
        options: ['$2\\,\\text{A}$', '$4\\,\\text{A}$', '$6\\,\\text{A}$', '$9\\,\\text{A}$'],
        correctIndex: 2,
        explanation:
          'For parallel resistors, $R_{\\text{eq}} = \\frac{6 \\times 3}{6 + 3} = 2\\,\\Omega$. By Ohm’s law, $I = \\frac{V}{R_{\\text{eq}}} = \\frac{12}{2} = 6\\,\\text{A}$.',
        optionRationales: [
          'This is the equivalent resistance ($2\\,\\Omega$), not the current.',
          'This is only the current through the $3\\,\\Omega$ resistor ($12/3$).',
          'Correct: $R_{\\text{eq}} = 2\\,\\Omega$, so $I = 12/2 = 6\\,\\text{A}$.',
          'This adds the resistors in series ($9\\,\\Omega$) instead of parallel.',
        ],
        hint: 'Product over sum gives parallel resistance: $R_{\\text{eq}} = \\frac{R_1 R_2}{R_1 + R_2}$.',
      },
      {
        id: 'nmat-q2',
        topic: 'Chemistry',
        difficulty: 'medium',
        question:
          'What is the pH of a $0.001\\,\\text{M}$ aqueous solution of $\\text{HCl}$ (a strong monoprotic acid) at $25^\\circ\\text{C}$?',
        options: ['$1$', '$2$', '$3$', '$11$'],
        correctIndex: 2,
        explanation:
          'Since $\\text{HCl}$ dissociates completely, $[\\text{H}^+] = 10^{-3}\\,\\text{M}$, so $\\text{pH} = -\\log(10^{-3}) = 3$.',
        optionRationales: [
          'Corresponds to $0.1\\,\\text{M}$ HCl.',
          'Corresponds to $0.01\\,\\text{M}$ HCl.',
          'Correct: $-\\log(10^{-3}) = 3$.',
          'This is the pOH ($14 - 3 = 11$), not the pH.',
        ],
      },
    ],
    flashcards: [
      mkCard(
        'nmat-fc1',
        'Physics & Chemistry',
        'Ideal Gas Law formula and the relationship between $P$, $V$, and $T$?',
        '$PV = nRT$. At constant $n$, $\\frac{P_1 V_1}{T_1} = \\frac{P_2 V_2}{T_2}$ (with $T$ in Kelvin).',
        'PivNert! Always convert Celsius to Kelvin ($K = ^\\circ C + 273.15$).'
      ),
    ],
  },
  {
    id: 'cpale-accounting',
    emoji: '📊',
    title: 'CPALE Accountancy (PRC TOS)',
    subtitle: 'FAR, AFAR, RFBT, Taxation, Auditing & MS',
    plan: {
      id: 'pack-cpale',
      examName: 'CPALE — Certified Public Accountant Board Exam',
      targetScore: '80%+ General Average',
      examDate: futureDate(30),
      dailyMinutes: 50,
      createdAt: nowIso(),
      summary:
        'PRC TOS-structured review covering Financial Accounting & Reporting (FAR), RFBT (Obligations, Corps, Negotiable Instruments), Philippine Taxation (TRAIN/CREATE), and Management Services.',
      days: [
        {
          id: 'cpa-d1',
          dayNumber: 1,
          label: 'Unit 1 — FAR & Philippine Taxation',
          focusTopic: 'PFRS Standards & Income Tax',
          tasks: [
            {
              id: 'cpa-t1',
              title: 'FAR & CREATE Law Taxation Drill',
              topic: 'Taxation & FAR',
              durationMinutes: 20,
              type: 'quiz',
              completed: false,
            },
            {
              id: 'cpa-t2',
              title: 'RFBT & Accounting Ratios Flashcards',
              topic: 'RFBT & FAR',
              durationMinutes: 15,
              type: 'flashcards',
              completed: false,
            },
          ],
        },
      ],
    },
    questions: [
      {
        id: 'cpa-q1',
        topic: 'Taxation',
        difficulty: 'medium',
        question:
          'Under the Philippine CREATE Law (RA 11534), what is the regular corporate income tax (RCIT) rate for domestic corporations with net taxable income NOT exceeding ₱5,000,000 and total assets (excluding land) NOT exceeding ₱100,000,000?',
        options: ['15%', '20%', '25%', '30%'],
        correctIndex: 1,
        explanation:
          'Under CREATE (RA 11534), MSME domestic corporations meeting both the ₱5M net income and ₱100M asset thresholds enjoy a reduced 20% RCIT rate (vs. 25% for other domestic corporations).',
        optionRationales: [
          'Not the statutory domestic RCIT tier under CREATE.',
          'Correct: 20% RCIT for qualifying MSME domestic corporations.',
          'Standard RCIT rate for larger domestic corporations.',
          'Old pre-CREATE corporate income tax rate.',
        ],
      },
      {
        id: 'cpa-q2',
        topic: 'FAR',
        difficulty: 'medium',
        question:
          'Under PAS 2 (Inventories), inventories shall be measured at:',
        options: [
          'Cost only',
          'Lower of cost and net realizable value (NRV)',
          'Fair value less costs to sell',
          'Historical cost plus borrowing costs',
        ],
        correctIndex: 1,
        explanation:
          'PAS 2 requires inventories to be measured at the lower of cost and net realizable value (LCNRV), ensuring assets are not carried above recoverable sale value.',
        optionRationales: [
          'Ignores write-downs when inventory is damaged or obsolete.',
          'Correct: Core measurement rule of PAS 2.',
          'Applies to biological assets under PAS 41, not general inventories.',
          'Borrowing costs are generally excluded from standard inventory cost.',
        ],
      },
    ],
    flashcards: [
      mkCard(
        'cpa-fc1',
        'RFBT',
        'What are the 3 essential requisites of a valid contract under the Philippine Civil Code (Art. 1318)?',
        '1) Consent of the contracting parties, 2) Object certain which is the subject matter, 3) Cause of the obligation.',
        'C-O-C: Consent, Object, Cause!'
      ),
    ],
  },
  {
    id: 'cle-criminology',
    emoji: '⚖️',
    title: 'CLE Criminology Board (PRC TOS)',
    subtitle: 'CLJ, LEA, Forensics, CDI, Corrections & Ethics',
    plan: {
      id: 'pack-cle',
      examName: 'CLE — Criminologist Licensure Exam (PRC TOS)',
      targetScore: '82%+',
      examDate: futureDate(25),
      dailyMinutes: 40,
      createdAt: nowIso(),
      summary:
        'PRC TOS-aligned review across Criminal Jurisprudence (CLJ), Law Enforcement Administration (LEA), Crime Detection & Investigation (CDI), Forensic Science, and Correctional Administration.',
      days: [
        {
          id: 'cle-d1',
          dayNumber: 1,
          label: 'Unit 1 — Criminal Jurisprudence & LEA',
          focusTopic: 'Revised Penal Code & Miranda Rights',
          tasks: [
            {
              id: 'cle-t1',
              title: 'CLJ & Constitutional Rights Drill',
              topic: 'Criminal Jurisprudence',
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
        id: 'cle-q1',
        topic: 'Criminal Jurisprudence',
        difficulty: 'easy',
        question:
          'Under the Revised Penal Code of the Philippines, which stage of execution occurs when the offender performs ALL acts of execution which would produce the felony, but does NOT produce it due to causes independent of the perpetrator’s will?',
        options: ['Attempted felony', 'Frustrated felony', 'Consummated felony', 'Impossible crime'],
        correctIndex: 1,
        explanation:
          'Article 6 of the Revised Penal Code defines a frustrated felony as one where all acts of execution are performed, yet the felony is not produced by reason of causes independent of the will of the perpetrator.',
        optionRationales: [
          'In attempted, the offender does NOT perform all acts of execution.',
          'Correct: All acts performed, but result prevented by independent cause.',
          'In consummated, all elements necessary for execution and accomplishment are present.',
          'Occurs when the act would be an offense against persons/property were it not for inherent impossibility.',
        ],
      },
    ],
    flashcards: [
      mkCard(
        'cle-fc1',
        'Criminal Jurisprudence',
        'What is the RA number for the Custodial Investigation Law in the Philippines?',
        'RA 7438 — Defines certain rights of persons arrested, detained, or under custodial investigation.',
        '7438 = Custodial Rights!'
      ),
    ],
  },
];
