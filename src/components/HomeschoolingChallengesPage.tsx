import React from 'react';
import {
  AlertTriangle,
  Scale,
  Clock,
  HeartCrack,
  Wallet,
  BookOpen,
  Users,
  FileCheck2,
  ShieldAlert,
} from 'lucide-react';

interface HomeschoolingChallengesPageProps {
  onBackToLanding: () => void;
  onOpenWhyHomeschooling?: () => void;
}

interface SubChallengePoint {
  heading: string;
  detail: string;
}

interface ChallengeSectionItem {
  id: string;
  index: string;
  dimension: string;
  shortLabel: string;
  title: string;
  summaryTagline: string;
  keyMetricOrSignal: string;
  icon: React.ComponentType<{ className?: string }>;
  points: SubChallengePoint[];
  householdSafeguard: string;
}

const HOMESCHOOLING_CHALLENGES: ChallengeSectionItem[] = [
  {
    id: 'challenge-01-workload-burnout',
    index: '01',
    dimension: 'Operational & Emotional Load',
    shortLabel: 'Parental Workload & Burnout',
    title: 'Heavy Parental Workload and Burnout',
    summaryTagline:
      'Role overload, clinical exhaustion, and relational friction from uninterrupted daily proximity.',
    keyMetricOrSignal: '6+ concurrent roles assumed by the primary teaching parent',
    icon: Clock,
    points: [
      {
        heading: '1.1 Multiple Demanding Roles',
        detail:
          'Parents shift from being just domestic caregivers to serving as teachers, curriculum planners, tutors, administrators, evaluators, and counselors. Preparing daily lesson plans across various subjects requires considerable time and effort.',
      },
      {
        heading: '1.2 Severe Personal Burnout',
        detail:
          'Parents often end up with very little personal time for self-care or rest. Psychologists observe clinical burnout among homeschooling parents, marked by emotional exhaustion, irritability, and guilt over their own unmet needs.',
      },
      {
        heading: '1.3 "Too Much Togetherness"',
        detail:
          'Spending every hour of the day together can cause friction, emotional confinement, and frustration between parents and children or among siblings.',
      },
    ],
    householdSafeguard:
      'Distribute teaching hours across both parents or a verified helper/tutor, cap parent-led blocks to max 2 per day, and schedule mandatory non-teaching personal rest blocks every week.',
  },
  {
    id: 'challenge-02-family-dynamics',
    index: '02',
    dimension: 'Psychological & Relational Dynamics',
    shortLabel: 'Family Dynamics & Child Burden',
    title: 'Family Dynamics and Emotional Burden on the Child',
    summaryTagline:
      'Internalized pressure to justify parental career sacrifices and reduced exposure to everyday institutional friction.',
    keyMetricOrSignal: 'Risk of perfectionism & lower tolerance for external authority',
    icon: HeartCrack,
    points: [
      {
        heading: '2.1 Shifting Anxiety onto the Family',
        detail:
          "When parents sacrifice their careers or personal identities, children often internalize it as an obligation to perform. Learning can stop being driven by curiosity and turn into a burden to justify the parent's sacrifice, sometimes leading to compulsive perfectionism or resentment toward the parents' unfulfilled ambitions.",
      },
      {
        heading: '2.2 Lack of Coping Mechanisms for Adult Life',
        detail:
          "Traditional schools inadvertently teach children how to handle routine boredom, external authority, interpersonal friction, and disappointment. When an environment is entirely tailored to a child's preferences, students may struggle to cope when entering higher education or the workplace where external demands and social friction are unavoidable.",
      },
    ],
    householdSafeguard:
      'Preserve parental career identity through work-window scheduling, and enroll children in externally coached cohorts where they answer to non-parental mentors and deadlines.',
  },
  {
    id: 'challenge-03-financial-costs',
    index: '03',
    dimension: 'Economic & Career Impact',
    shortLabel: 'Financial Costs & Lost Income',
    title: 'Financial Costs and Inability to Work',
    summaryTagline:
      'Dual financial squeeze from reduced household income alongside recurring curriculum, tutor, and activity expenses.',
    keyMetricOrSignal: 'Opportunity cost of 1 parent reducing or pausing career hours',
    icon: Wallet,
    points: [
      {
        heading: '3.1 Lost Income',
        detail:
          'The extensive time commitment often prevents at least one parent from working outside the home or forces them to cut working hours, which can create significant financial strain.',
      },
      {
        heading: '3.2 Incidental Costs',
        detail:
          'While homeschooling eliminates conventional school tuition fees, it introduces other expenses—including online courses, subject tutors, test fees, hobby classes, books, co-op dues, and transportation.',
      },
    ],
    householdSafeguard:
      'Use 15-minute slot scheduling around office hours so both parents can continue working, and share lab/workshop costs through neighbourhood micro-pods.',
  },
  {
    id: 'challenge-04-curriculum-gaps',
    index: '04',
    dimension: 'Academic & Infrastructure Limits',
    shortLabel: 'Curriculum & Lab Limitations',
    title: 'Curriculum Gaps and Advanced Subject Limitations',
    summaryTagline:
      'Subject-matter blind spots in higher grades and lack of physical laboratory, library, and athletic facilities.',
    keyMetricOrSignal: '40%+ of parents cite specialized instruction as their top challenge',
    icon: BookOpen,
    points: [
      {
        heading: '4.1 Instructional Blind Spots',
        detail:
          'Parents naturally gravitate toward their preferred subjects and may under-teach difficult areas, such as advanced mathematics, laboratory sciences, or foreign languages. Data indicates that over 40% of homeschooling parents cite the ability to provide specialized instruction as their primary instructional challenge.',
      },
      {
        heading: '4.2 Missing Specialized Facilities',
        detail:
          'Home settings struggle to match the infrastructure of traditional schools, such as fully equipped science laboratories, workshops, libraries, and athletic spaces.',
      },
    ],
    householdSafeguard:
      'Follow a structured board syllabus (NIOS OBE & Secondary Class X) with week-by-week lesson tracking, paired with weekend hands-on lab workshops and specialist tutors.',
  },
  {
    id: 'challenge-05-socialization',
    index: '05',
    dimension: 'Social & Community Exposure',
    shortLabel: 'Socialization & Peer Exposure',
    title: 'Socialization Concerns and Peer Exposure',
    summaryTagline:
      'Absence of automatic daily peer groups, risk of ideological echo chambers, and missed collective school traditions.',
    keyMetricOrSignal: 'Requires deliberate weekly scheduling for diverse peer interaction',
    icon: Users,
    points: [
      {
        heading: '5.1 Risk of Social Narrowing',
        detail:
          "While everyday peer interaction is built into traditional schools, homeschool families must intentionally plan activities through clubs, sports, and co-ops. If not actively managed, children may interact only with narrow peer groups that mirror their own family's worldview.",
      },
      {
        heading: '5.2 Missing School Milestones',
        detail:
          'Children miss out on shared school-wide events, such as large assemblies, school dances, and everyday group partner work.',
      },
    ],
    householdSafeguard:
      'Join PIN-code matched neighbourhood pods for recurring Saturday group projects, sports, and collaborative milestones with diverse peers.',
  },
  {
    id: 'challenge-06-social-pressure-compliance',
    index: '06',
    dimension: 'Societal & Administrative Friction',
    shortLabel: 'Social Pressure & Legal Records',
    title: 'Social Pressure, Judgment, and Legal Compliance',
    summaryTagline:
      'Navigating skepticism from extended family alongside continuous academic portfolio and board documentation.',
    keyMetricOrSignal: 'Continuous multi-year recordkeeping required for college or school re-entry',
    icon: FileCheck2,
    points: [
      {
        heading: '6.1 Societal Biases and Family Skepticism',
        detail:
          'Homeschooling families frequently face misunderstanding, skepticism, and intense criticism from extended relatives and neighbors who worry children will become unadjusted or unemployed.',
      },
      {
        heading: '6.2 Documentation and Regulation',
        detail:
          'Families must navigate local legal regulations, which may require notices of intent, detailed course descriptions, standardized test results, or portfolio reviews. Preparing credible documentation for university admissions or school re-entry demands continuous recordkeeping.',
      },
    ],
    householdSafeguard:
      'Maintain a timestamped portfolio of completed NIOS lessons, Tutor Marked Assignments (TMAs), and official Govt. of India board registration records.',
  },
];

export const HomeschoolingChallengesPage: React.FC<HomeschoolingChallengesPageProps> = ({
  onBackToLanding,
  onOpenWhyHomeschooling,
}) => {
  const scrollToChallenge = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-main)] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Page Header & Strictly Ordered 01–06 Quick Index Strip */}
        <div className="gs-card rounded-2xl p-6 sm:p-9">
          <div className="pb-6 border-b border-[var(--border-subtle)]">
            <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] tracking-wide mb-2">
              An honest look at the trade-offs
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-[var(--text-main)]">
              Homeschooling Challenges &amp; Trade-Offs
            </h1>
            <p className="text-base text-[var(--text-muted)] mt-2.5 leading-relaxed max-w-4xl">
              Homeschooling presents{' '}
              <strong className="text-[var(--text-main)] font-semibold">
                significant academic, emotional, logistical, and social challenges
              </strong>{' '}
              for families. Understanding all six challenges in order helps parents evaluate whether their household has the time, emotional bandwidth, financial runway, and academic support system required.
            </p>
          </div>

          {/* Sequential 01 to 06 Quick-Jump Overview Grid */}
          <div className="pt-6">
            <p className="text-xs font-mono font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-3">
              The 6 challenges — tap one to jump to it
            </p>
            <div className="gs-tint-cycle grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {HOMESCHOOLING_CHALLENGES.map((item) => {
                const IconComponent = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToChallenge(item.id)}
                    className="gs-subcard rounded-xl p-4 border border-[var(--border-subtle)] text-left hover:border-[var(--accent-teal)] transition-colors cursor-pointer flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs font-mono text-[var(--accent-teal)] font-semibold mb-1.5">
                        <span className="inline-flex items-center gap-1.5">
                          <IconComponent className="w-3.5 h-3.5 shrink-0" />
                          <span>Challenge {item.index}</span>
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {item.dimension}
                        </span>
                      </div>
                      <h2 className="font-display text-sm sm:text-base font-bold text-[var(--text-main)] mb-1">
                        {item.title}
                      </h2>
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed line-clamp-2">
                        {item.summaryTagline}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* SECTION 01: The 6 Core Challenges in Detail (Ordered 01 to 06) */}
        <section
          aria-labelledby="six-challenges-heading"
          className="gs-card rounded-2xl p-6 sm:p-9"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
            <div>
              <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
                Section 01 · The challenges in detail
              </p>
              <h2
                id="six-challenges-heading"
                className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)]"
              >
                What Families Must Weigh Before Leaving Conventional School
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1 max-w-3xl">
                Each challenge below examines the day-to-day operational reality inside a homeschooling household, its specific sub-factors, and the safeguard required to address it.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-6">
            {HOMESCHOOLING_CHALLENGES.map((challenge) => (
              <article
                key={challenge.id}
                id={challenge.id}
                className="gs-subcard rounded-xl p-6 border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col justify-between scroll-mt-24"
              >
                <div>
                  {/* Kicker & Metric */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
                    <span className="font-mono font-semibold text-[var(--accent-teal)]">
                      Challenge {challenge.index} · {challenge.dimension}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      {challenge.keyMetricOrSignal}
                    </span>
                  </div>

                  {/* Title & Tagline */}
                  <h3 className="font-display text-xl font-bold text-[var(--text-main)]">
                    {challenge.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1 pb-4 border-b border-[var(--border-subtle)]">
                    {challenge.summaryTagline}
                  </p>

                  {/* Sub-points */}
                  <div className="space-y-3.5 pt-4">
                    {challenge.points.map((pt) => (
                      <div key={pt.heading} className="space-y-1">
                        <h4 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
                          <AlertTriangle className="w-3.5 h-3.5 text-[var(--accent-amber)] shrink-0" />
                          <span>{pt.heading}</span>
                        </h4>
                        <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed pl-5.5">
                          {pt.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Structural Safeguard Footer */}
                <div className="mt-6 pt-4 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 -mx-6 -mb-6 p-5 rounded-b-xl">
                  <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-[var(--accent-teal)] mb-1">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    <span>GharShalaHub Safeguard for Challenge {challenge.index}</span>
                  </div>
                  <p className="text-xs text-[var(--text-main)] leading-relaxed">
                    {challenge.householdSafeguard}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* SECTION 02: Pre-Transition Readiness & Risk Audit Table (Ordered 01 to 06) */}
        <section
          aria-labelledby="audit-matrix-heading"
          className="gs-card rounded-2xl p-6 sm:p-9"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
                Section 02 · Household readiness
              </p>
              <h2
                id="audit-matrix-heading"
                className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)]"
              >
                Before you decide: a quick checklist
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
                Each challenge, and the question to ask yourselves first.
              </p>
            </div>
            <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] flex items-center gap-1.5 shrink-0">
              <Scale className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
              <span>Balanced decision framework</span>
            </div>
          </div>

          <div className="border border-[var(--border-subtle)] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    <th className="py-3.5 px-4 w-60">Challenge</th>
                    <th className="py-3.5 px-4">Primary Pressure on Parent</th>
                    <th className="py-3.5 px-4">Primary Risk to Child</th>
                    <th className="py-3.5 px-4 w-64">Pre-Transition Question to Ask</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-xs sm:text-sm bg-[var(--bg-surface)]">
                  <tr className="hover:bg-[var(--bg-canvas)]/70 transition-colors">
                    <td className="py-3.5 px-4 align-top font-semibold text-[var(--text-main)]">
                      Heavy Parental Workload and Burnout
                    </td>
                    <td className="py-3.5 px-4 align-top text-[var(--text-muted)]">
                      Serving simultaneously as teacher, planner, evaluator &amp; counselor with zero personal downtime.
                    </td>
                    <td className="py-3.5 px-4 align-top text-[var(--text-muted)]">
                      Daily sibling/parent friction and emotional confinement from "too much togetherness."
                    </td>
                    <td className="py-3.5 px-4 align-top font-medium text-[var(--text-main)]">
                      Do we have at least 2 adults or helpers sharing the weekly teaching schedule?
                    </td>
                  </tr>

                  <tr className="hover:bg-[var(--bg-canvas)]/70 transition-colors">
                    <td className="py-3.5 px-4 align-top font-semibold text-[var(--text-main)]">
                      Family Dynamics and Emotional Burden on the Child
                    </td>
                    <td className="py-3.5 px-4 align-top text-[var(--text-muted)]">
                      Unfulfilled career ambitions projected onto the child’s academic performance.
                    </td>
                    <td className="py-3.5 px-4 align-top text-[var(--text-muted)]">
                      Compulsive perfectionism, guilt over parent sacrifice, and low resilience to external authority or boredom.
                    </td>
                    <td className="py-3.5 px-4 align-top font-medium text-[var(--text-main)]">
                      Where will our child experience external rules, deadlines, and non-family authority?
                    </td>
                  </tr>

                  <tr className="hover:bg-[var(--bg-canvas)]/70 transition-colors">
                    <td className="py-3.5 px-4 align-top font-semibold text-[var(--text-main)]">
                      Financial Costs and Inability to Work
                    </td>
                    <td className="py-3.5 px-4 align-top text-[var(--text-muted)]">
                      One parent pausing employment or cutting working hours to manage daily instruction.
                    </td>
                    <td className="py-3.5 px-4 align-top text-[var(--text-muted)]">
                      Household financial stress plus recurring out-of-pocket costs for tutors, courses, books &amp; co-ops.
                    </td>
                    <td className="py-3.5 px-4 align-top font-medium text-[var(--text-main)]">
                      Have we budgeted for specialist tutors, hobby classes, exam fees, and transit without school tuition?
                    </td>
                  </tr>

                  <tr className="hover:bg-[var(--bg-canvas)]/70 transition-colors">
                    <td className="py-3.5 px-4 align-top font-semibold text-[var(--text-main)]">
                      Curriculum Gaps and Advanced Subject Limitations
                    </td>
                    <td className="py-3.5 px-4 align-top text-[var(--text-muted)]">
                      Over 40% of parents struggle to teach advanced math, lab sciences, or foreign languages.
                    </td>
                    <td className="py-3.5 px-4 align-top text-[var(--text-muted)]">
                      Under-taught STEM/language areas and lack of science laboratories, libraries &amp; athletic facilities.
                    </td>
                    <td className="py-3.5 px-4 align-top font-medium text-[var(--text-main)]">
                      Which accredited study centre, lab workshop, or specialist tutor will cover our subject blind spots?
                    </td>
                  </tr>

                  <tr className="hover:bg-[var(--bg-canvas)]/70 transition-colors">
                    <td className="py-3.5 px-4 align-top font-semibold text-[var(--text-main)]">
                      Socialization Concerns and Peer Exposure
                    </td>
                    <td className="py-3.5 px-4 align-top text-[var(--text-muted)]">
                      Every peer interaction, sport, and group project must be manually organized and chauffeured.
                    </td>
                    <td className="py-3.5 px-4 align-top text-[var(--text-muted)]">
                      Narrow peer groups mirroring family worldview and missed assemblies, group work &amp; school milestones.
                    </td>
                    <td className="py-3.5 px-4 align-top font-medium text-[var(--text-main)]">
                      Are we committed to weekly clubs, sports, and diverse peer cohorts outside our home?
                    </td>
                  </tr>

                  <tr className="hover:bg-[var(--bg-canvas)]/70 transition-colors">
                    <td className="py-3.5 px-4 align-top font-semibold text-[var(--text-main)]">
                      Social Pressure, Judgment, and Legal Compliance
                    </td>
                    <td className="py-3.5 px-4 align-top text-[var(--text-muted)]">
                      Criticism from extended relatives/neighbors and continuous administrative recordkeeping.
                    </td>
                    <td className="py-3.5 px-4 align-top text-[var(--text-muted)]">
                      Complications during school re-entry or college admission if portfolios and exam records are incomplete.
                    </td>
                    <td className="py-3.5 px-4 align-top font-medium text-[var(--text-main)]">
                      Are we prepared to maintain formal course descriptions, portfolios, and board exam records year-round?
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Bottom Navigation Card */}
        <div className="gs-card rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <h3 className="font-display text-xl font-bold text-[var(--text-main)] mb-1.5">
              Weighing the benefits against the challenges
            </h3>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Homeschooling works best when families enter with clear eyes—combining the flexibility of open schooling with structured weekly timetables, external workshops, and shared teaching load.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {onOpenWhyHomeschooling && (
              <button
                type="button"
                onClick={onOpenWhyHomeschooling}
                className="gs-btn-outline min-h-[48px] px-4 py-2.5 rounded-xl font-semibold text-sm cursor-pointer"
              >
                Compare: Why Homeschooling →
              </button>
            )}
            <button
              type="button"
              onClick={onBackToLanding}
              className="gs-btn-outline min-h-[48px] px-4 py-2.5 rounded-xl font-semibold text-sm cursor-pointer"
            >
              ← Back to Overview
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
