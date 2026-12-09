import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Compass,
  IndianRupee,
  HelpCircle,
  ArrowRight,
  Clock,
  BookOpen,
  Scale,
} from 'lucide-react';

interface WhichBoardPageProps {
  onStartCheck: () => void;
  onBackToLanding: () => void;
  onOpenWhyHomeschooling?: () => void;
  onOpenCurriculumMap?: () => void;
}

type BoardId = 'ALL' | 'SSC' | 'CBSE' | 'ICSE' | 'IGCSE' | 'IB' | 'NIOS';

interface BoardSummaryRow {
  id: Exclude<BoardId, 'ALL'>;
  name: string;
  shortName: string;
  oneLine: string;
  whoItSuits: string;
  goodThings: string[];
  thingsToThinkAbout: string[];
  feeHeadline: string;
}

const BOARD_PROFILES: BoardSummaryRow[] = [
  {
    id: 'SSC',
    name: 'Maharashtra State Board (SSC)',
    shortName: 'State Board (SSC)',
    oneLine: 'Affordable, local, follows the state syllabus',
    whoItSuits: 'Families who want low cost and plan to study in Maharashtra',
    feeHeadline: '₹6 – 16 lakh (private, 13 yrs)',
    goodThings: [
      'Lowest fees; government and aided schools are nearly free.',
      'Syllabus is close to everyday life in Maharashtra; Marathi and English medium both available.',
      'Good for state college admissions.',
    ],
    thingsToThinkAbout: [
      'Quality varies a lot from school to school.',
      'Less common outside Maharashtra if you may relocate.',
      'Many families add tuition classes for JEE or NEET.',
    ],
  },
  {
    id: 'CBSE',
    name: 'CBSE',
    shortName: 'CBSE',
    oneLine: 'National board, strong in Maths and Science',
    whoItSuits: 'Families aiming for JEE, NEET or who may move cities',
    feeHeadline: '₹16 – 50 lakh (13 yrs)',
    goodThings: [
      'Follows NCERT books, the same base used for JEE and NEET, so many families pick it for engineering and medicine (Cognito).',
      'Same syllabus across India, so changing cities is easy.',
      'Lots of schools to choose from at different fee levels.',
    ],
    thingsToThinkAbout: [
      'Can become exam-focused and marks-driven in higher classes.',
      'Many students still take coaching on top of school.',
    ],
  },
  {
    id: 'ICSE',
    name: 'ICSE',
    shortName: 'ICSE',
    oneLine: 'Detailed syllabus, strong English and many subjects',
    whoItSuits: 'Children who enjoy reading, writing and a broad education',
    feeHeadline: '₹21 – 57 lakh (13 yrs)',
    goodThings: [
      'Very strong English, literature and writing.',
      'Covers many subjects in depth, giving a well-rounded education.',
    ],
    thingsToThinkAbout: [
      'Heavier syllabus with more subjects, which can feel demanding.',
      'Its syllabus does not map as directly onto JEE and NEET as CBSE does (Cognito).',
      'Fees are usually higher than CBSE.',
    ],
  },
  {
    id: 'IGCSE',
    name: 'Cambridge IGCSE',
    shortName: 'Cambridge IGCSE',
    oneLine: 'International, flexible, practical learning',
    whoItSuits: 'Families thinking about studying abroad',
    feeHeadline: '₹29 – 85 lakh (13 yrs)',
    goodThings: [
      'Practical, understanding-based learning with flexible subject choices.',
      'Recognised by universities worldwide, and accepted in India too.',
    ],
    thingsToThinkAbout: [
      'Not built with JEE or NEET in mind; students who switch to CBSE or state board for Class 11–12 usually need extra coaching (Cognito).',
      'Expensive, and Class 10 exam fees alone can be ₹80,000–1,20,000 (Panbai).',
    ],
  },
  {
    id: 'IB',
    name: 'IB (International Baccalaureate)',
    shortName: 'IB',
    oneLine: 'International, project-based, very expensive',
    whoItSuits: 'Families set on top universities abroad and a high budget',
    feeHeadline: '₹60 lakh – 2 crore (13 yrs)',
    goodThings: [
      'Builds research, thinking and independent learning skills.',
      'Highly valued by universities abroad.',
    ],
    thingsToThinkAbout: [
      'The most expensive option by far.',
      'Many IB schools in Mumbai use Cambridge IGCSE for Classes 9–10, so the Class 10 certificate is often IGCSE, not IB.',
      'Least aligned with Indian entrance exams.',
    ],
  },
  {
    id: 'NIOS',
    name: 'NIOS with homeschooling',
    shortName: 'NIOS (Homeschool)',
    oneLine: 'Government open board, learn at home at your own pace',
    whoItSuits: 'Families who want flexibility, lower cost and a personalised path',
    feeHeadline: '₹1.5 – 20 lakh (basic / tutors)',
    goodThings: [
      'Government of India board; certificates are treated as equal to CBSE, ICSE and state boards.',
      'Valid for JEE and NEET. The National Medical Commission confirmed in February 2025 that NIOS students are eligible for NEET, provided they study Physics, Chemistry, Biology and English (Allen, Careers360).',
      "Learn at your child's pace; no school fees, very low board fees.",
      'More time for sports, arts, projects and family.',
    ],
    thingsToThinkAbout: [
      'Needs steady parent involvement and planning (this is where GharShalaHub helps).',
      'Social life has to be planned through groups, classes and pods.',
      'Board registration starts at age 14; earlier years are your own plan, with optional NIOS checkpoints.',
    ],
  },
];

interface FutureGoalRow {
  id: string;
  goal: string;
  bestBoardsLabel: string;
  boardIds: Exclude<BoardId, 'ALL'>[];
  whyNote: string;
}

const FUTURE_MATCH_ROWS: FutureGoalRow[] = [
  {
    id: 'jee-neet',
    goal: 'Engineering or medicine in India (JEE, NEET)',
    bestBoardsLabel: 'CBSE, NIOS, State Board',
    boardIds: ['CBSE', 'NIOS', 'SSC'],
    whyNote:
      'CBSE uses NCERT directly; NIOS is Govt-recognised & NMC-confirmed for NEET (Feb 2025) with PCB + English; SSC families often add coaching.',
  },
  {
    id: 'study-abroad',
    goal: 'Studying abroad after Class 12',
    bestBoardsLabel: 'IGCSE, IB',
    boardIds: ['IGCSE', 'IB'],
    whyNote:
      'International curricula designed around inquiry, coursework, and global university admissions.',
  },
  {
    id: 'humanities-law',
    goal: 'Strong English, law, media, humanities',
    bestBoardsLabel: 'ICSE, IGCSE, NIOS with a reading-rich plan',
    boardIds: ['ICSE', 'IGCSE', 'NIOS'],
    whyNote:
      'ICSE builds broad writing depth; IGCSE fosters critical analysis; NIOS lets families curate reading-rich study tracks.',
  },
  {
    id: 'sports-arts',
    goal: 'Sports, arts or a child with a busy talent schedule',
    bestBoardsLabel: 'NIOS (flexible timings)',
    boardIds: ['NIOS'],
    whyNote:
      'No compulsory physical-school attendance requirements; academic hours wrap cleanly around training, practice, or travel.',
  },
  {
    id: 'lowest-cost',
    goal: 'Lowest cost with a recognised certificate',
    bestBoardsLabel: 'State Board, NIOS',
    boardIds: ['SSC', 'NIOS'],
    whyNote:
      'Government/aided SSC schools are nearly free; NIOS basic homeschooling keeps 13-year costs under ₹1.5–4 lakh.',
  },
  {
    id: 'unsure',
    goal: 'Not sure yet',
    bestBoardsLabel: 'CBSE or NIOS keep the most doors open in India',
    boardIds: ['CBSE', 'NIOS'],
    whyNote:
      'Preserves full eligibility across Indian universities, competitive exams, and lateral board switches at Class 9 or Class 11.',
  },
];

interface CostComparisonRow {
  path: string;
  schoolFeePerYear: string;
  otherCostsPerYear: string;
  total13Years: string;
  boardId: Exclude<BoardId, 'ALL'>;
}

const MUMBAI_13_YEAR_COSTS: CostComparisonRow[] = [
  {
    path: 'State Board (private school)',
    schoolFeePerYear: '₹20,000 – 60,000',
    otherCostsPerYear: '₹25,000 – 60,000',
    total13Years: '₹6 – 16 lakh',
    boardId: 'SSC',
  },
  {
    path: 'CBSE',
    schoolFeePerYear: '₹60,000 – 2.5 lakh',
    otherCostsPerYear: '₹65,000 – 1.4 lakh',
    total13Years: '₹16 – 50 lakh',
    boardId: 'CBSE',
  },
  {
    path: 'ICSE',
    schoolFeePerYear: '₹1 – 3 lakh',
    otherCostsPerYear: '₹65,000 – 1.4 lakh',
    total13Years: '₹21 – 57 lakh',
    boardId: 'ICSE',
  },
  {
    path: 'Cambridge IGCSE',
    schoolFeePerYear: '₹1.5 – 5 lakh',
    otherCostsPerYear: '₹65,000 – 1.4 lakh, plus ₹0.8–1.2 lakh Class 10 exam fees',
    total13Years: '₹29 – 85 lakh',
    boardId: 'IGCSE',
  },
  {
    path: 'IB',
    schoolFeePerYear: '₹3 – 12 lakh+',
    otherCostsPerYear: '₹1.5 – 3 lakh',
    total13Years: '₹60 lakh – 2 crore',
    boardId: 'IB',
  },
  {
    path: 'NIOS homeschool – basic',
    schoolFeePerYear: '₹10,000 – 30,000 all-in',
    otherCostsPerYear: 'Included',
    total13Years: '₹1.5 – 4 lakh',
    boardId: 'NIOS',
  },
  {
    path: 'NIOS homeschool – with tutors and classes',
    schoolFeePerYear: '₹50,000 – 1.5 lakh all-in',
    otherCostsPerYear: 'Included',
    total13Years: '₹7 – 20 lakh',
    boardId: 'NIOS',
  },
  {
    path: 'NIOS homeschool – online school or full-time tutor',
    schoolFeePerYear: '₹2 – 5 lakh all-in',
    otherCostsPerYear: 'Included',
    total13Years: '₹26 – 65 lakh',
    boardId: 'NIOS',
  },
];

const COST_CAVEATS = [
  {
    title: 'Fees go up every year',
    detail:
      'Mumbai schools often raise fees 8–10% a year. At 10% a year, the real 13-year total is close to double the figures above.',
  },
  {
    title: 'Tuition classes are extra',
    detail:
      'Nationally, 27% of students take private coaching, rising to about 38% in Classes 9–10 (Careers360, IDR).',
  },
  {
    title: 'One-time fees are extra',
    detail:
      'International schools often charge ₹1–5 lakh at admission (iSchoolAdvisor).',
  },
  {
    title: 'NIOS board fees are very small',
    detail:
      'Class 10 admission is ₹2,340 for boys and ₹1,890 for girls (general category, 5 subjects), plus ₹300 exam fee per subject, so about ₹4,000 in total (NIOS, Careers360).',
  },
  {
    title: "Homeschooling's real cost is time",
    detail:
      'Lower fees, but a parent, grandparent or tutor must give regular hours. Count that honestly.',
  },
];

const FIVE_QUESTIONS = [
  {
    num: '01',
    question:
      'Where do we see our child after Class 12? India or abroad? A specific field or still open?',
  },
  {
    num: '02',
    question:
      'How does our child learn best? Structured routine, projects and discussion, or their own pace?',
  },
  {
    num: '03',
    question:
      'Can we afford this for all 13 years, including yearly fee hikes, without stress?',
  },
  {
    num: '04',
    question:
      'How much time can we give? Daily homework help, or a few focused hours a week?',
  },
  {
    num: '05',
    question:
      'Will we stay in Mumbai? If you may move cities or countries, choose a board available there.',
  },
];

const HONEST_ADVICE_POINTS = [
  {
    label: 'Entrance Exams & Budget',
    text: "If you want India's entrance exams and a balanced budget, CBSE or NIOS keep the most options open.",
  },
  {
    label: 'Flexibility & Personalised Path',
    text: 'If you want flexibility, lower cost and a personalised path, NIOS homeschooling is a real, recognised choice, and GharShalaHub gives you the plan, community and support to do it well.',
  },
  {
    label: 'Global Universities',
    text: 'If you are planning to study abroad and have the budget, IGCSE or IB are built for it.',
  },
  {
    label: 'Nothing Is Locked Forever',
    text: 'Whatever you choose, you can change later. Children move between boards at Class 9 or Class 11 every year.',
  },
];

export const WhichBoardPage: React.FC<WhichBoardPageProps> = ({
  onStartCheck,
  onBackToLanding,
  onOpenWhyHomeschooling,
  onOpenCurriculumMap,
}) => {
  const [selectedBoard, setSelectedBoard] = useState<BoardId>('ALL');
  const [selectedGoalId, setSelectedGoalId] = useState<string>('ALL');

  const activeGoal = FUTURE_MATCH_ROWS.find((g) => g.id === selectedGoalId) || null;

  const visibleBoards =
    selectedBoard === 'ALL'
      ? BOARD_PROFILES
      : BOARD_PROFILES.filter((b) => b.id === selectedBoard);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-main)] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* HERO / START HERE */}
        <div className="gs-card rounded-2xl p-6 sm:p-9">
          <div className="pb-6 border-b border-[var(--border-subtle)]">
            <p className="text-xs font-mono text-[var(--accent-teal)] font-semibold mb-2">
              GharShalaHub Parent Decision Guide · Mumbai 2026 Approximate Figures
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-[var(--text-main)] text-balance max-w-3xl">
              Which board is right for my child?
            </h1>
            <p className="text-sm sm:text-base text-[var(--text-muted)] mt-2.5 leading-relaxed max-w-3xl">
              Simple-language guide for parents. Fees are approximate for Mumbai
              in 2026; always confirm with the school or board.
            </p>
          </div>

          <div className="pt-6 space-y-5">
            <div className="max-w-3xl">
              <p className="text-xs font-mono font-semibold text-[var(--accent-amber)] mb-1">
                Start here · Core Perspective
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)] mb-2">
                There is no &ldquo;best&rdquo; board
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-main)] leading-relaxed">
                Every board in India is recognised, and children from every
                board become doctors, engineers, designers and entrepreneurs.
                The right board depends on three things:
              </p>
            </div>

            <div className="gs-tint-cycle grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="gs-subcard rounded-xl p-4 border border-[var(--border-subtle)]">
                <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1.5">
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span>01 · Learning Style</span>
                </div>
                <p className="text-sm font-semibold text-[var(--text-main)]">
                  How your child learns
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                  Structured daily routine, deep reading and writing, practical
                  projects, or their own personalised pace.
                </p>
              </div>

              <div className="gs-subcard rounded-xl p-4 border border-[var(--border-subtle)]">
                <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1.5">
                  <Compass className="w-4 h-4 shrink-0" />
                  <span>02 · After Class 12</span>
                </div>
                <p className="text-sm font-semibold text-[var(--text-main)]">
                  What future you are aiming for
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                  Indian entrance exams (JEE, NEET), state colleges, sports &amp;
                  arts, or universities abroad.
                </p>
              </div>

              <div className="gs-subcard rounded-xl p-4 border border-[var(--border-subtle)]">
                <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1.5">
                  <IndianRupee className="w-4 h-4 shrink-0" />
                  <span>03 · 13-Year Budget</span>
                </div>
                <p className="text-sm font-semibold text-[var(--text-main)]">
                  What your family can comfortably afford for 13 years
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                  Nursery through Class 10, accounting for annual 8–10% school
                  fee increases and tuition classes.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 01: THE SIX OPTIONS IN ONE LINE EACH */}
        <section
          aria-labelledby="six-options-heading"
          className="gs-card rounded-2xl p-6 sm:p-9 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
            <div>
              <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
                01 · Quick Overview
              </p>
              <h2
                id="six-options-heading"
                className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)]"
              >
                The six options in one line each
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
                Compare all six school and open-board pathways side by side. Click
                any row to filter the detailed breakdown below.
              </p>
            </div>
            {selectedBoard !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedBoard('ALL')}
                className="text-xs font-mono font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer whitespace-nowrap shrink-0"
              >
                Show all 6 boards
              </button>
            )}
          </div>

          <div className="border border-[var(--border-subtle)] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-muted)]">
                    <th className="py-3.5 px-4">Board</th>
                    <th className="py-3.5 px-4">In one line</th>
                    <th className="py-3.5 px-4">Who it suits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-xs sm:text-sm bg-[var(--bg-surface)]">
                  {BOARD_PROFILES.map((board) => {
                    const isSelected = selectedBoard === board.id;
                    return (
                      <tr
                        key={board.id}
                        onClick={() =>
                          setSelectedBoard(isSelected ? 'ALL' : board.id)
                        }
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[var(--accent-teal-soft)]/50'
                            : 'hover:bg-[var(--bg-canvas)]/70'
                        }`}
                      >
                        <td className="py-3.5 px-4 font-semibold text-[var(--text-main)]">
                          <span>{board.name}</span>
                        </td>
                        <td className="py-3.5 px-4 text-[var(--text-main)]">
                          {board.oneLine}
                        </td>
                        <td className="py-3.5 px-4 text-[var(--text-muted)]">
                          {board.whoItSuits}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* SECTION 02: EACH BOARD EXPLAINED */}
        <section
          aria-labelledby="each-board-heading"
          className="gs-card rounded-2xl p-6 sm:p-9 space-y-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
            <div>
              <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
                02 · Strengths &amp; Trade-Offs
              </p>
              <h2
                id="each-board-heading"
                className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)]"
              >
                Each board explained
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1 max-w-2xl">
                Every board has real strengths and clear trade-offs. Filter by a
                single board or read all six together.
              </p>
            </div>

            {/* Segmented Filter Control */}
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] shrink-0">
              <button
                type="button"
                onClick={() => setSelectedBoard('ALL')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedBoard === 'ALL'
                    ? 'bg-[var(--accent-teal)] text-white font-semibold shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                All 6 Boards
              </button>
              {BOARD_PROFILES.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBoard(b.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedBoard === b.id
                      ? 'bg-[var(--accent-teal)] text-white font-semibold shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                  }`}
                >
                  {b.id}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {visibleBoards.map((board) => (
              <article
                key={board.id}
                className="gs-subcard rounded-xl p-6 border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col justify-between space-y-5"
              >
                <div className="space-y-4">
                  <div className="pb-3 border-b border-[var(--border-subtle)]">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[var(--text-muted)] mb-1">
                      <span className="font-semibold text-[var(--accent-teal)]">
                        Mumbai est. {board.feeHeadline}
                      </span>
                    </div>
                    <h3 className="font-display text-lg sm:text-xl font-bold text-[var(--text-main)]">
                      {board.name}
                    </h3>
                    <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
                      {board.oneLine}
                    </p>
                  </div>

                  {/* Good things */}
                  <div>
                    <h4 className="text-xs font-mono font-semibold text-emerald-700 mb-2 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Good things</span>
                    </h4>
                    <ul className="space-y-2 text-xs sm:text-sm text-[var(--text-main)] leading-relaxed">
                      {board.goodThings.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span
                            aria-hidden="true"
                            className="text-emerald-700 font-bold mt-0.5 shrink-0"
                          >
                            +
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Things to think about */}
                  <div className="pt-3 border-t border-[var(--border-subtle)]">
                    <h4 className="text-xs font-mono font-semibold text-[var(--accent-amber)] mb-2 flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>Things to think about</span>
                    </h4>
                    <ul className="space-y-2 text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                      {board.thingsToThinkAbout.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span
                            aria-hidden="true"
                            className="text-[var(--accent-amber)] font-bold mt-0.5 shrink-0"
                          >
                            –
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)] flex items-center justify-between gap-2">
                  <span>Best suited for: {board.whoItSuits}</span>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* SECTION 03: MATCH THE BOARD TO YOUR CHILD'S FUTURE */}
        <section
          aria-labelledby="match-future-heading"
          className="gs-card rounded-2xl p-6 sm:p-9 space-y-5"
        >
          <div className="pb-5 border-b border-[var(--border-subtle)]">
            <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
              03 · Future Goal Matching
            </p>
            <h2
              id="match-future-heading"
              className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)]"
            >
              Match the board to your child&apos;s future
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
              Select a priority below to highlight the best-fitting boards, or
              review the full matrix.
            </p>
          </div>

          {/* Interactive Goal Selector */}
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setSelectedGoalId('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedGoalId === 'ALL'
                  ? 'bg-[var(--accent-teal)] text-white font-semibold shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
              }`}
            >
              All Goals
            </button>
            {FUTURE_MATCH_ROWS.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() => setSelectedGoalId(row.id)}
                className={`max-w-full px-3 py-1.5 rounded-lg text-xs font-medium text-left transition-colors sm:whitespace-nowrap cursor-pointer ${
                  selectedGoalId === row.id
                    ? 'bg-[var(--accent-teal)] text-white font-semibold shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                {row.goal}
              </button>
            ))}
          </div>

          {activeGoal && (
            <div className="gs-subcard rounded-xl p-4 border border-[var(--accent-teal)]/30 bg-[var(--accent-teal-soft)]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-mono font-semibold text-[var(--accent-teal)]">
                  Recommended Fit · {activeGoal.bestBoardsLabel}
                </p>
                <p className="text-sm font-semibold text-[var(--text-main)] mt-0.5">
                  {activeGoal.goal}
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  {activeGoal.whyNote}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedBoard(activeGoal.boardIds[0]);
                  document
                    .getElementById('each-board-heading')
                    ?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="gs-btn-outline min-h-[38px] px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Inspect {activeGoal.boardIds[0]} details →
              </button>
            </div>
          )}

          <div className="border border-[var(--border-subtle)] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-muted)]">
                    <th className="py-3.5 px-4">
                      If you are thinking about...
                    </th>
                    <th className="py-3.5 px-4">Boards that fit best</th>
                    <th className="py-3.5 px-4">Practical context</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-xs sm:text-sm bg-[var(--bg-surface)]">
                  {FUTURE_MATCH_ROWS.map((row) => {
                    const isHighlighted = selectedGoalId === row.id;
                    return (
                      <tr
                        key={row.id}
                        onClick={() =>
                          setSelectedGoalId(isHighlighted ? 'ALL' : row.id)
                        }
                        className={`cursor-pointer transition-colors ${
                          isHighlighted
                            ? 'bg-[var(--accent-teal-soft)]/45'
                            : 'hover:bg-[var(--bg-canvas)]/70'
                        }`}
                      >
                        <td className="py-3.5 px-4 font-semibold text-[var(--text-main)]">
                          {row.goal}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-[var(--accent-teal)]">
                          {row.bestBoardsLabel}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[var(--text-muted)]">
                          {row.whyNote}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* SECTION 04: 13-YEAR COST COMPARISON (MUMBAI) */}
        <section
          aria-labelledby="cost-comparison-heading"
          className="gs-card rounded-2xl p-6 sm:p-9 space-y-6"
        >
          <div className="pb-5 border-b border-[var(--border-subtle)]">
            <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
              04 · 13-Year Financial Reality (Mumbai, 2026)
            </p>
            <h2
              id="cost-comparison-heading"
              className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)]"
            >
              How much does it cost from Nursery to Class 10?
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1 max-w-3xl">
              That is about 13 years (Nursery, Jr KG, Sr KG, then Class 1–10).
              Figures below are approximate for Mumbai at today&apos;s prices.
            </p>
          </div>

          <div className="border border-[var(--border-subtle)] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-muted)]">
                    <th className="py-3.5 px-4">Path</th>
                    <th className="py-3.5 px-4">School fee per year today</th>
                    <th className="py-3.5 px-4">
                      Other costs per year (transport, books, uniform,
                      activities)
                    </th>
                    <th className="py-3.5 px-4">
                      Approx. total for 13 years at today&apos;s prices
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-xs sm:text-sm bg-[var(--bg-surface)]">
                  {MUMBAI_13_YEAR_COSTS.map((row) => {
                    const isNios = row.boardId === 'NIOS';
                    return (
                      <tr
                        key={row.path}
                        className={`transition-colors ${
                          isNios
                            ? 'bg-[var(--accent-teal-soft)]/25 hover:bg-[var(--accent-teal-soft)]/45'
                            : 'hover:bg-[var(--bg-canvas)]/70'
                        }`}
                      >
                        <td className="py-3.5 px-4 font-semibold text-[var(--text-main)]">
                          {row.path}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-[var(--text-main)]">
                          {row.schoolFeePerYear}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-[var(--text-muted)]">
                          {row.otherCostsPerYear}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums font-bold text-[var(--accent-teal)]">
                          {row.total13Years}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Read this before you compare */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[var(--accent-amber)]">
              <Scale className="w-4 h-4 shrink-0" />
              <span>Read this before you compare</span>
            </div>

            <div className="gs-tint-cycle grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {COST_CAVEATS.map((caveat) => (
                <div
                  key={caveat.title}
                  className="gs-subcard rounded-xl p-4 border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50"
                >
                  <h3 className="font-display text-sm font-bold text-[var(--text-main)] mb-1">
                    {caveat.title}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    {caveat.detail}
                  </p>
                </div>
              ))}
            </div>

            <p className="text-xs text-[var(--text-muted)] pt-2">
              <strong className="text-[var(--text-main)]">Fee sources:</strong>{' '}
              SchoolsUniverse (State Board, CBSE ranges), NaviMumbai.com (ICSE
              and CBSE school examples), Panbai (Cambridge schools),
              iSchoolAdvisor and Tutopiya (IB and international).
            </p>
          </div>
        </section>

        {/* SECTION 05: FIVE QUESTIONS TO ASK YOURSELVES + OUR HONEST ADVICE */}
        <section
          aria-labelledby="questions-advice-heading"
          className="gs-card rounded-2xl p-6 sm:p-9 space-y-6"
        >
          <div className="pb-5 border-b border-[var(--border-subtle)]">
            <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
              05 · Parent Reflection &amp; Final Guidance
            </p>
            <h2
              id="questions-advice-heading"
              className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)]"
            >
              Five questions to ask yourselves &amp; our honest advice
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 5 Questions */}
            <div className="lg:col-span-6 space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
                <HelpCircle className="w-4 h-4 shrink-0" />
                <span>Five questions to ask yourselves</span>
              </div>
              <ol className="space-y-3">
                {FIVE_QUESTIONS.map((item) => (
                  <li
                    key={item.num}
                    className="gs-subcard rounded-xl p-4 border border-[var(--border-subtle)] flex items-start gap-3"
                  >
                    <span className="font-mono tabular-nums text-xs font-bold text-[var(--accent-teal)] mt-0.5 shrink-0">
                      {item.num}
                    </span>
                    <span className="text-xs sm:text-sm text-[var(--text-main)] leading-relaxed">
                      {item.question}
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Our honest advice */}
            <div className="lg:col-span-6 space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[var(--accent-amber)] mb-1">
                <Clock className="w-4 h-4 shrink-0" />
                <span>Our honest advice</span>
              </div>
              <div className="space-y-3">
                {HONEST_ADVICE_POINTS.map((adv) => (
                  <div
                    key={adv.label}
                    className="gs-subcard rounded-xl p-4 border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                  >
                    <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
                      {adv.label}
                    </p>
                    <p className="text-xs sm:text-sm text-[var(--text-main)] leading-relaxed">
                      {adv.text}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
            Fees and rules change often; always confirm with the school or board.
            This is not legal or financial advice.
          </div>
        </section>

        {/* Bottom Action Card */}
        <div className="gs-card rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <h3 className="font-display text-xl font-bold text-[var(--text-main)] mb-1.5">
              Considering NIOS homeschooling? Check your family&apos;s weekly
              capacity
            </h3>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              See whether your household schedule has the parent, grandparent, or
              tutor hours needed for NIOS homeschooling before deciding.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 lg:justify-end">
            <button
              type="button"
              onClick={onStartCheck}
              className="gs-btn-primary min-h-[48px] px-5 py-2.5 rounded-xl font-semibold text-sm inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Take the 10-Q Readiness Check</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            {onOpenWhyHomeschooling && (
              <button
                type="button"
                onClick={onOpenWhyHomeschooling}
                className="gs-btn-outline min-h-[48px] px-4 py-2.5 rounded-xl font-semibold text-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                Why Homeschooling
              </button>
            )}
            {onOpenCurriculumMap && (
              <button
                type="button"
                onClick={onOpenCurriculumMap}
                className="gs-btn-outline min-h-[48px] px-4 py-2.5 rounded-xl font-semibold text-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                NIOS Curriculum Map
              </button>
            )}
            <button
              type="button"
              onClick={onBackToLanding}
              className="gs-btn-outline min-h-[48px] px-4 py-2.5 rounded-xl font-semibold text-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              ← Back to Overview
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
