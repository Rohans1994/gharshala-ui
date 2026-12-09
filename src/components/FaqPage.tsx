import React, { useState } from 'react';
import {
  HelpCircle,
  Search,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  BookOpen,
  Scale,
  GraduationCap,
  Users,
} from 'lucide-react';

export type FaqCategory =
  | 'ALL'
  | 'Legal & Registration'
  | 'Colleges & Boards (NIOS)'
  | 'Getting Started & Costs'
  | 'Socialisation, Pods & Working Parents';

export interface ComprehensiveFaqItem {
  id: string;
  number: string;
  category: Exclude<FaqCategory, 'ALL'>;
  question: string;
  shortAnswer: string;
  detailedPoints: string[];
  actionTip: string;
}

export const INDIA_HOMESCHOOL_FAQS_2025: ComprehensiveFaqItem[] = [
  {
    id: 'legal',
    number: '01',
    category: 'Legal & Registration',
    question: 'Is homeschooling legal in India?',
    shortAnswer:
      'Yes, homeschooling is completely legal in India. While the Right to Education (RTE) Act guarantees every child the right to education, it does not mandate that learning must take place inside a physical school building.',
    detailedPoints: [
      'Article 21A of the Indian Constitution and the RTE Act (2009) place a duty on the government to provide free and compulsory schooling, while central government affidavits and legal consensus affirm parents’ right to educate their children at home.',
      'There is no law in India that criminalizes or prohibits parents from teaching their children at home.',
      'Families across Mumbai, Delhi, Bengaluru, Pune, and tier-2/3 regions legally homeschool thousands of children every year.',
    ],
    actionTip:
      'Keep a structured folder of your child’s yearly curriculum plan, reading logs, and work samples as good practice.',
  },
  {
    id: 'registration',
    number: '02',
    category: 'Legal & Registration',
    question: 'Do I need to register with the government or get a license to start homeschooling?',
    shortAnswer:
      'No. There is no formal government registration, NOC, or special license required to begin homeschooling your child in India.',
    detailedPoints: [
      'If your child is starting homeschooling directly from age 5, you can begin teaching at home immediately without filing any government permit.',
      'If your child is transitioning out of a regular school, you simply notify the school and request their Transfer Certificate (TC) or withdrawal record for your personal file.',
      'Official registration is only required later when your child enrolls in an open schooling board (such as NIOS at age 14+ for Class 10 Secondary exams) to earn a formal board certificate.',
    ],
    actionTip:
      'Maintain a simple portfolio of projects and completed NCERT/NIOS chapters so any future board registration is effortless.',
  },
  {
    id: 'nios-certificate',
    number: '03',
    category: 'Colleges & Boards (NIOS)',
    question: 'Do Indian colleges and universities accept homeschooled students?',
    shortAnswer:
      'Yes, 100%. Universities and entrance authorities in India care about a recognized Class 10 and Class 12 board certificate—not the physical classroom where your child studied.',
    detailedPoints: [
      'Once a homeschooled student passes Secondary (Class 10) and Senior Secondary (Class 12) through a recognized board like NIOS (National Institute of Open Schooling) or Cambridge IGCSE/A-Levels, they hold full legal equivalence with CBSE, ICSE, and State Boards.',
      'Homeschooled students are 100% eligible for central and state universities (including Mumbai University, Delhi University, JNU, IITs, and AIIMS).',
      'They are fully eligible to sit for national competitive entrance exams including CUET, JEE (Main & Advanced), NEET, CLAT, and NDA, as well as apply to international and Ivy League universities abroad.',
    ],
    actionTip:
      'Check subject prerequisites early (e.g., Physics, Chemistry, Biology/Maths in NIOS Class 12 for NEET/JEE).',
  },
  {
    id: 'boards-available',
    number: '04',
    category: 'Colleges & Boards (NIOS)',
    question: 'Which education boards can homeschooled students in India use for certification?',
    shortAnswer:
      'Indian homeschoolers primarily choose NIOS (Ministry of Education, Govt. of India) for national affordability and flexibility, or Cambridge IGCSE (as private candidates) for an international track.',
    detailedPoints: [
      'NIOS (National Institute of Open Schooling): The largest open schooling board in the world, run by the Government of India. Offers Open Basic Education (OBE Levels A, B, C equivalent to Classes 3, 5, 8) and Secondary (Class 10) & Senior Secondary (Class 12) certificates.',
      'Flexible NIOS Features: Students can mix STEM, humanities, and vocational subjects, take exams in April/October cycles or via On-Demand Examinations (ODE), and accumulate credits over 5 years.',
      'GharShalaHub Focus: GharShalaHub is built specifically around the NIOS pathway for Mumbai families. (Note: GharShalaHub is a planning platform, not a school; NIOS issues all certificates.)',
    ],
    actionTip:
      'Minimum age for NIOS Secondary (Class 10) registration is 14 years. Younger learners follow NCERT/NIOS OBE foundations without board exam pressure.',
  },
  {
    id: 'how-to-start',
    number: '05',
    category: 'Getting Started & Costs',
    question: 'How do you start homeschooling in India step-by-step?',
    shortAnswer:
      'Starting homeschooling involves four practical steps: holding an open family discussion, selecting a learning style/curriculum, establishing a realistic daily timetable, and plugging into a local community.',
    detailedPoints: [
      '1. Family Alignment: Talk openly with your child and co-parent about learning goals, curiosity areas, and daily work schedules.',
      '2. Choose Your Approach: Decide between structured syllabus pacing (NCERT / NIOS), Montessori/Waldorf, project-based learning, or a hybrid model.',
      '3. Design a Sustainable Routine: Use a 15-minute slot timetable that places core Mathematics and Language in calm morning windows and reserves weekends for hands-on projects.',
      '4. Connect with Communities & Digital Tools: Pair free digital platforms (Khan Academy, NCERT ePathshala, DIKSHA) with neighbourhood sports batches and parent groups.',
    ],
    actionTip:
      'Use GharShalaHub’s 10-question check to generate your conflict-free weekly timetable in under 10 minutes.',
  },
  {
    id: 'time-needed',
    number: '06',
    category: 'Socialisation, Pods & Working Parents',
    question: 'Can working parents in India realistically homeschool their child?',
    shortAnswer:
      'Yes. Because 1-on-1 home learning eliminates school bus commutes, assemblies, and 40-student crowd management, focused academic study takes only 1.5 to 4.5 hours a day depending on age.',
    detailedPoints: [
      'Age 5–7: 1.5–2 hours/day (70% parent-led, max 45-minute blocks).',
      'Age 8–10: 2–3 hours/day (50% parent-led, max 45-minute blocks).',
      'Age 11–13: 3–4 hours/day (30% parent-led; 70% independent & helper-supervised practice).',
      'Age 14–16: 4–5 hours/day (15% parent-led mentoring; 85% self-paced NIOS exam prep & tutor labs).',
    ],
    actionTip:
      'Stagger morning and evening 45-minute blocks between Parent A and Parent B, and place independent practice inside grandparent or tutor-covered hours.',
  },
  {
    id: 'socialisation',
    number: '07',
    category: 'Socialisation, Pods & Working Parents',
    question: 'How will my child socialise and build friendships without going to school?',
    shortAnswer:
      'Homeschooled children socialise intentionally through evening sports coaching, music/art classes, neighbourhood co-ops, and community learning pods across mixed age groups.',
    detailedPoints: [
      'In traditional classrooms, much of the day is spent sitting quietly at desks sorted strictly by birth year.',
      'Homeschoolers have the time and energy for regular sports batches (football, cricket, swimming), performing arts, nature walks, and maker workshops.',
      'Active parent communities across Mumbai (Andheri, Bandra, Powai, Dadar, Thane, Navi Mumbai) host weekly park meetups and group science labs.',
    ],
    actionTip:
      'In the activities question of our quiz, pick the sports and hobby classes you want your child to attend—GharShalaHub’s planner books those activity slots first.',
  },
  {
    id: 'hybrid-and-pods',
    number: '08',
    category: 'Socialisation, Pods & Working Parents',
    question: 'What are Microschools, Learning Pods, and Hybrid Homeschooling in India?',
    shortAnswer:
      'One of the biggest trends in India is Hybrid Homeschooling and Microschools—small, community-led learning pods of 5 to 15 children that blend home flexibility with peer collaboration.',
    detailedPoints: [
      'Microschools & Learning Pods: Small neighbourhood cohorts where children meet a few days a week for collaborative projects, science experiments, and digital skill-building guided by a mentor.',
      'Hybrid Homeschooling: Combines parent-led morning fundamentals at home with structured community pod sessions or online mentor check-ins.',
      'Ideal for working parents who want weekday daytime continuity without the rigidity or high cost of conventional private schools.',
    ],
    actionTip:
      'Add a Local Pod or Tutor window in the helpers question of the quiz to see how a hybrid schedule fits your family week.',
  },
  {
    id: 'cost-in-india',
    number: '09',
    category: 'Getting Started & Costs',
    question: 'How much does homeschooling cost per month in India?',
    shortAnswer:
      'Homeschooling is highly adaptable to your family budget—ranging from under ₹3,000/month using open NCERT/NIOS resources to ₹15,000+/month with specialist tutors or learning pods.',
    detailedPoints: [
      'Low Budget Band (Under ₹5,000/mo): Direct NIOS registration (approx. ₹1,800–₹2,500 for exam registration), free NCERT/NIOS digital books, parent-led lessons, and peer book swaps.',
      'Mid Budget Band (₹5,000–₹15,000/mo): Adds 1–2 part-time subject tutors (e.g., Mathematics or Science) plus an evening sports or music batch.',
      'High Budget Band (₹15,000+/mo): Covers weekday microschool/pod membership, dedicated home mentors during office hours, and hands-on lab kits.',
    ],
    actionTip:
      'Compare this against urban private schools where fees plus private coaching often exceed ₹1.5–₹3 lakh per year.',
  },
  {
    id: 'curriculum-methods',
    number: '10',
    category: 'Getting Started & Costs',
    question: 'Do I have to follow a strict school-like syllabus at home?',
    shortAnswer:
      'No. Until your child registers for their Class 10 board exam, you have complete freedom to blend structured NCERT/NIOS fundamentals with project-based learning, Montessori, or unschooling.',
    detailedPoints: [
      'Structured / Board-Aligned: Following NCERT and NIOS OBE chapters at your child’s mastery pace.',
      'Eclectic / Project-Based: Teaching core Mathematics and Language through structured morning blocks while exploring Science, History, and Art through hands-on weekend projects and field trips.',
      'Unschooling / Child-Led: Allowing curiosity and real-world problem solving to drive daily exploration before transitioning to formal exam prep in middle/high school.',
    ],
    actionTip:
      'GharShalaHub keeps weekends for projects, not drills, plus a Sunday Buffer Half-Day so learning stays joyful.',
  },
  {
    id: 'return-to-school',
    number: '11',
    category: 'Legal & Registration',
    question: 'Can a homeschooled child transition back to a regular school later if needed?',
    shortAnswer:
      'Yes. Homeschooling is not a one-way door—children can re-enter regular schools at an age-appropriate class level.',
    detailedPoints: [
      'Under the RTE Act, children up to age 14 are entitled to age-appropriate admission in neighbourhood schools.',
      'Completing NIOS Open Basic Education (OBE Level A for Class 3, Level B for Class 5, Level C for Class 8) or NIOS Secondary (Class 10 for Junior College / Class 11 entry) provides an official government mark sheet for smooth transitions.',
      'Keeping a clean portfolio of completed textbooks, assignments, and reading logs helps schools assess grade readiness quickly.',
    ],
    actionTip:
      'Many Mumbai students homeschool through Class 10 via NIOS and then join regular Junior Colleges (FYJC) for Class 11–12.',
  },
  {
    id: 'tracking-progress',
    number: '12',
    category: 'Colleges & Boards (NIOS)',
    question: 'How do parents evaluate progress without constant school exams and rank pressure?',
    shortAnswer:
      'Through mastery-based topic checklists, NIOS Tutor Marked Assignments (TMAs), project portfolios, and stress-free diagnostic reviews.',
    detailedPoints: [
      'Instead of ranking your child against 40 classmates (which NCERT data shows causes anxiety in 81% of secondary students), you only move to the next chapter once your child has mastered the current concept.',
      'NIOS includes Tutor Marked Assignments (TMAs) that carry 20% internal weightage toward the final board score, encouraging steady portfolio work.',
      'Parents can audit weekly hours and completed topics in under 60 seconds using a structured progress log.',
    ],
    actionTip:
      'Homeschooling can match or beat school when parents stay engaged and maintain a consistent weekly rhythm.',
  },
];

interface FaqPageProps {
  onStartCheck: () => void;
  onBackToLanding: () => void;
  initialOpenFaqId?: string | null;
}

export const FaqPage: React.FC<FaqPageProps> = ({
  onStartCheck,
  onBackToLanding,
  initialOpenFaqId,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<FaqCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [openIds, setOpenIds] = useState<Record<string, boolean>>(() => {
    if (initialOpenFaqId) {
      return { [initialOpenFaqId]: true, legal: true };
    }
    return {
      legal: true,
      registration: true,
      'nios-certificate': true,
    };
  });

  const categories: { id: FaqCategory; label: string; icon: React.ReactNode }[] = [
    { id: 'ALL', label: 'All 12 FAQs', icon: <HelpCircle className="w-3.5 h-3.5" /> },
    {
      id: 'Legal & Registration',
      label: 'Legal & Registration',
      icon: <Scale className="w-3.5 h-3.5" />,
    },
    {
      id: 'Colleges & Boards (NIOS)',
      label: 'Colleges & NIOS Board',
      icon: <GraduationCap className="w-3.5 h-3.5" />,
    },
    {
      id: 'Getting Started & Costs',
      label: 'How to Start & Costs',
      icon: <BookOpen className="w-3.5 h-3.5" />,
    },
    {
      id: 'Socialisation, Pods & Working Parents',
      label: 'Pods, Socialisation & Work',
      icon: <Users className="w-3.5 h-3.5" />,
    },
  ];

  const filteredFaqs = INDIA_HOMESCHOOL_FAQS_2025.filter((faq) => {
    if (selectedCategory !== 'ALL' && faq.category !== selectedCategory) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        faq.question.toLowerCase().includes(q) ||
        faq.shortAnswer.toLowerCase().includes(q) ||
        faq.detailedPoints.some((pt) => pt.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const toggleFaq = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAll = () => {
    const all: Record<string, boolean> = {};
    for (const f of filteredFaqs) all[f.id] = true;
    setOpenIds(all);
  };

  const collapseAll = () => {
    setOpenIds({});
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Top Breadcrumb & Reference Header */}
        <div className="gs-card rounded-2xl p-6 sm:p-9">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={onBackToLanding}
              className="text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--accent-teal)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to GharShalaHub Overview</span>
            </button>
          </div>

          <div className="pt-6 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-3xl">
              <p className="text-xs font-mono font-semibold text-[var(--accent-amber)] uppercase tracking-wider mb-1.5">
                Comprehensive Reference Guide · Indian Homeschooling Edition
              </p>
              <h1 className="font-display text-2xl sm:text-4xl font-bold text-[var(--text-main)] leading-tight">
                FAQs on Homeschooling in India
              </h1>
              <p className="text-sm sm:text-base text-[var(--text-muted)] mt-2.5 leading-relaxed">
                Clear, evidence-backed answers covering Indian legality under the RTE Act, zero-registration requirements, 100% college &amp; JEE/NEET/CUET eligibility via NIOS, hybrid microschool pods, monthly budgets, and working-parent routines.
              </p>
            </div>

            <button
              type="button"
              onClick={onStartCheck}
              className="gs-btn-primary min-h-[48px] px-6 py-3 rounded-xl font-semibold text-sm flex items-center gap-2 shrink-0 cursor-pointer"
            >
              <span>Take the 10-minute check</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Search & Category Filter Bar */}
          <div className="mt-7 pt-6 border-t border-[var(--border-subtle)] space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search FAQs (e.g., legal, college, JEE, registration, pods, cost)..."
                  className="gs-input w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl text-sm"
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={expandAll}
                  className="gs-btn-outline min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Expand All
                </button>
                <button
                  type="button"
                  onClick={collapseAll}
                  className="gs-btn-outline min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Collapse All
                </button>
              </div>
            </div>

            {/* Category Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              {categories.map((cat) => {
                const active = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                      active
                        ? 'bg-[var(--accent-teal)] text-white shadow-xs'
                        : 'gs-btn-outline text-[var(--text-main)]'
                    }`}
                  >
                    {cat.icon}
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Accordion List of All 12 FAQs */}
        <div className="space-y-4">
          {filteredFaqs.length === 0 ? (
            <div className="gs-card rounded-2xl p-8 text-center text-sm text-[var(--text-muted)]">
              No FAQs matched "{searchQuery}". Try clearing the search filter.
            </div>
          ) : (
            filteredFaqs.map((faq) => {
              const isOpen = Boolean(openIds[faq.id]);
              return (
                <article
                  key={faq.id}
                  id={`faq-item-${faq.id}`}
                  className="gs-card rounded-2xl overflow-hidden transition-all"
                >
                  <button
                    type="button"
                    onClick={() => toggleFaq(faq.id)}
                    aria-expanded={isOpen}
                    className="w-full p-5 sm:p-6 text-left flex items-start justify-between gap-4 cursor-pointer hover:bg-[var(--bg-canvas)]/50 transition-colors"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                        <span className="font-bold text-[var(--accent-teal)]">
                          FAQ {faq.number}
                        </span>
                        <span aria-hidden="true" className="text-[var(--text-muted)]">
                          ·
                        </span>
                        <span className="font-semibold text-[var(--accent-amber)]">
                          {faq.category}
                        </span>
                      </div>
                      <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--text-main)] leading-snug">
                        {faq.question}
                      </h2>
                      <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                        {faq.shortAnswer}
                      </p>
                    </div>

                    <span className="mt-1 p-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-main)] shrink-0">
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-[var(--accent-teal)]" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-5 sm:px-6 pb-6 pt-3 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/40 space-y-4">
                      <ul className="space-y-2.5 text-xs sm:text-sm text-[var(--text-main)] leading-relaxed">
                        {faq.detailedPoints.map((pt, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0 mt-1" />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="p-3.5 rounded-xl bg-[var(--accent-teal-soft)] border border-[var(--accent-teal)]/25 text-xs">
                        <p className="text-[var(--text-main)]">
                          <strong className="text-[var(--accent-teal)]">
                            Practical Takeaway:
                          </strong>{' '}
                          {faq.actionTip}
                        </p>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>

        {/* Bottom CTA Card */}
        <div className="gs-card rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] uppercase tracking-wider mb-1">
              Ready to see your family’s weekly schedule?
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)]">
              Build your child’s conflict-free NIOS timetable in 10 minutes
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
              Homeschooling can match or beat school when parents stay engaged. Test how your work hours, helpers, and desired classes fit together.
            </p>
          </div>

          <button
            type="button"
            onClick={onStartCheck}
            className="gs-btn-primary min-h-[48px] px-6 py-3 rounded-xl font-semibold text-sm flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <span>Take the 10-minute check</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
