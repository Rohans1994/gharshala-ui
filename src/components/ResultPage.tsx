import React from 'react';
import {
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  HelpCircle,
  Award,
  Clock,
  Layers,
} from 'lucide-react';
import { TranslationStrings } from '../i18n/translations.ts';
import { ChildProfile } from '../lib/api/index.ts';
import { ReadinessEvaluationResult, QuizInput } from '../engine/timetableEngine.ts';
import { TimetableGrid } from './TimetableGrid.tsx';
import { stripSubjectCodes } from '../lib/displayText.ts';

interface ResultPageProps {
  t: TranslationStrings;
  child: ChildProfile;
  evaluation: ReadinessEvaluationResult;
  quizInput?: QuizInput;
  isLoggedIn?: boolean;
  onGoToDashboard: () => void;
  onRetakeQuiz: () => void;
  onJumpToFaq: (faqId: string) => void;
}

export const ResultPage: React.FC<ResultPageProps> = ({
  t,
  child,
  evaluation,
  quizInput,
  isLoggedIn = false,
  onGoToDashboard,
  onRetakeQuiz,
  onJumpToFaq,
}) => {
  const displayChildName =
    child.name?.trim() || quizInput?.childName?.trim() || 'Your Kid';
  const score = evaluation.readinessScore;
  const readinessStatusText =
    score >= 75
      ? 'High Academic & Schedule Readiness'
      : score >= 55
      ? 'Viable Fit with Structured Helper / Tutor Anchors'
      : 'Requires Additional Support Hours or Pod Anchoring';

  const scoreAccentClass =
    score >= 75
      ? 'text-[var(--accent-teal)]'
      : 'text-[var(--accent-amber)]';

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Top Summary Hero Card */}
        <div className="gs-card rounded-2xl p-6 sm:p-9">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-7 border-b border-[var(--border-subtle)]">
            <div>
              <p className="text-xs font-semibold text-[var(--accent-teal)] tracking-wide mb-1.5">
                {t.results.kicker} · Prepared for {displayChildName}
              </p>
              <h1 className="font-display text-2xl sm:text-4xl font-bold text-[var(--text-main)]">
                {t.results.title}
              </h1>
              <p className="text-sm text-[var(--text-muted)] mt-1.5">
                {child.currentClassLevel} · Mumbai NIOS Pathway
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onRetakeQuiz}
                className="gs-btn-outline min-h-[48px] px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{t.results.retakeQuizCta}</span>
              </button>
              {isLoggedIn ? (
                <button
                  type="button"
                  onClick={onGoToDashboard}
                  className="gs-btn-primary min-h-[48px] px-6 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <span>← Back to Family Dashboard</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onGoToDashboard}
                  className="gs-btn-primary min-h-[48px] px-6 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <span>{t.results.goToDashboardCta}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* 3-Column Core Metrics: Readiness Score, Delivery Model, Budget Tier */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-7">
            {/* 1. Readiness Score out of 100 */}
            <div className="gs-subcard p-6 rounded-xl flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)] mb-2">
                  <span>{t.results.scoreLabel}</span>
                  <Award className="w-4 h-4 text-[var(--accent-amber)]" />
                </div>
                <div className="flex items-baseline gap-2">
                  <span
                    className={`font-mono tabular-nums text-5xl font-bold ${scoreAccentClass}`}
                  >
                    {score}
                  </span>
                  <span className="font-mono tabular-nums text-xl text-[var(--text-muted)]">
                    / 100
                  </span>
                </div>
                {/* Progress Bar Indicator */}
                <div className="w-full h-2 bg-[var(--border-subtle)] rounded-full overflow-hidden mt-3 mb-2">
                  <div
                    className="h-full bg-[var(--accent-teal)] rounded-full"
                    style={{ width: `${score}%` }}
                  />
                </div>
                <p className="mt-1 font-display font-bold text-sm text-[var(--text-main)]">
                  {readinessStatusText}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)] font-mono tabular-nums">
                {evaluation.weeklyStats.totalLearningHours}h/wk total learning ·{' '}
                {evaluation.weeklyStats.coveredCoreSubjectsCount} parent subjects
              </div>
            </div>

            {/* 2. Recommended Delivery Model */}
            <div className="gs-subcard p-6 rounded-xl flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)] mb-2">
                  <span>{t.results.deliveryModelLabel}</span>
                  <Clock className="w-4 h-4 text-[var(--accent-teal)]" />
                </div>
                <h2 className="font-display text-xl font-bold text-[var(--text-main)] mb-2">
                  {evaluation.deliveryModelTitle}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                  {stripSubjectCodes(evaluation.deliveryModelDescription)}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)] font-mono tabular-nums">
                Parent A: {evaluation.weeklyStats.parentAHours}h ·{' '}
                {evaluation.nonInterlockAudit?.parentBEnabled === false
                  ? null
                  : `Parent B: ${evaluation.weeklyStats.parentBHours}h · `}
                Helpers: {evaluation.weeklyStats.helperHours}h
              </div>
            </div>

            {/* 3. Learning Rhythm & Peak Focus */}
            <div className="gs-subcard p-6 rounded-xl flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)] mb-2">
                  <span>Learning Rhythm &amp; Peak Focus</span>
                  <Layers className="w-4 h-4 text-[var(--accent-amber)]" />
                </div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--text-main)] mb-2">
                  {evaluation.rhythmSummaryTitle || 'Steady Daily Routine · Morning Focus'}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                  {evaluation.rhythmRecommendation || evaluation.budgetRecommendation}
                </p>
              </div>
            </div>
          </div>

          {/* 3 Concrete Reasons Behind the Readiness Score */}
          <div className="mt-8 pt-7 border-t border-[var(--border-subtle)]">
            <h2 className="font-display text-lg font-bold text-[var(--text-main)] mb-4">
              {t.results.reasonsTitle}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {evaluation.reasons.map((reason, idx) => (
                <div
                  key={idx}
                  className="gs-subcard p-5 rounded-xl flex items-start gap-3"
                >
                  <CheckCircle2 className="w-5 h-5 text-[var(--accent-teal)] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-mono font-semibold text-[var(--accent-amber)] mb-1">
                      0{idx + 1} · Assessment Factor
                    </p>
                    <p className="text-xs sm:text-sm text-[var(--text-main)] leading-relaxed">
                      {stripSubjectCodes(reason)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Personalised Weekly Timetable Preview (Always displayed immediately after taking the 10-Q Quiz) */}
        <div className="gs-card rounded-2xl p-6 sm:p-9">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-semibold text-[var(--accent-teal)] mb-1">
                Planned Around Your Work &amp; Sleep Hours
              </p>
              <h2 className="font-display text-2xl font-bold text-[var(--text-main)]">
                {t.results.timetablePreviewTitle} for {displayChildName}
              </h2>
              <p className="text-sm text-[var(--text-muted)] mt-1">
                {t.results.timetablePreviewSubtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={onGoToDashboard}
              className="gs-btn-outline min-h-[42px] px-4 py-2 rounded-xl font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap self-start sm:self-end"
            >
              <span>
                {isLoggedIn
                  ? 'Manage in Family Dashboard'
                  : 'Sign Up to Save Timetable'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <TimetableGrid
            slots={evaluation.weeklyTimetable}
            childName={displayChildName}
            oneLineSummary={evaluation.oneLineSummary}
            quizInput={quizInput}
            childAgeYears={evaluation.childAgeYears}
          />
        </div>

        {/* Links back to the 4 Essential FAQs (Public pre-login view only) */}
        {!isLoggedIn && (
          <div className="gs-card rounded-2xl p-6 sm:p-8">
            <div className="flex items-center gap-2 text-[var(--text-main)] mb-4">
              <HelpCircle className="w-5 h-5 text-[var(--accent-teal)]" />
              <h2 className="font-display text-lg font-bold">
                {t.results.faqReferenceTitle}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {t.landing.faqs.map((faq) => (
                <button
                  key={faq.id}
                  type="button"
                  onClick={() => onJumpToFaq(faq.id)}
                  className="gs-card-interactive p-4 rounded-xl text-left cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <p className="text-[11px] font-mono font-medium text-[var(--text-muted)] mb-1">
                      {faq.category}
                    </p>
                    <p className="font-display font-bold text-sm text-[var(--text-main)] leading-snug">
                      {faq.question}
                    </p>
                  </div>
                  <span className="mt-3 text-xs font-semibold text-[var(--accent-teal)] inline-flex items-center gap-1">
                    Review FAQ →
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
