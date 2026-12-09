import React, { useState, useEffect, useMemo } from 'react';
import {
  Clock,
  Play,
  Pause,
  Square,
  CheckCircle2,
  XCircle,
  ChevronRight,
  Award,
  ExternalLink,
  X,
} from 'lucide-react';
import {
  LessonTestRecord,
  KidTestAttemptRecord,
  RetestMode,
  TestEndedBy,
} from '../engine/lessonTestEngine.ts';
import {
  fetchLessonTestById,
  evaluateAndSaveKidTestAttemptInSupabase,
} from '../lib/api/index.ts';
import { displayLessonTitle, displaySubjectName } from '../lib/displayText.ts';

interface StandaloneLessonTestWindowProps {
  testId: string;
  kidId: string;
  kidName: string;
  parentId?: string;
  retestMode: RetestMode;
  overrideDurationMinutes?: number;
  initialTestRecord?: LessonTestRecord | null;
  onCloseWindow?: (completedAttempt?: KidTestAttemptRecord | null) => void;
}

export const StandaloneLessonTestWindow: React.FC<
  StandaloneLessonTestWindowProps
> = ({
  testId,
  kidId,
  kidName,
  parentId,
  retestMode,
  overrideDurationMinutes,
  initialTestRecord = null,
  onCloseWindow,
}) => {
  const [testRecord, setTestRecord] = useState<LessonTestRecord | null>(
    initialTestRecord
  );
  const [loading, setLoading] = useState<boolean>(!initialTestRecord);
  const [testStartedAtIso] = useState<string>(() => new Date().toISOString());
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() => {
    const mins =
      overrideDurationMinutes || initialTestRecord?.durationMinutes || 30;
    return mins * 60;
  });
  const [timerPaused, setTimerPaused] = useState<boolean>(false);
  const [activeSection, setActiveSection] = useState<'mcq' | 'written'>('mcq');
  const [selectedMcqOptions, setSelectedMcqOptions] = useState<
    Record<string, number | null>
  >({});
  const [writtenResponses, setWrittenResponses] = useState<
    Record<string, string>
  >({});
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);
  const [evaluatedAttempt, setEvaluatedAttempt] =
    useState<KidTestAttemptRecord | null>(null);

  useEffect(() => {
    if (initialTestRecord) {
      const initMcq: Record<string, number | null> = {};
      initialTestRecord.mcqQuestions.forEach((q) => {
        initMcq[q.id] = null;
      });
      const initWritten: Record<string, string> = {};
      initialTestRecord.writtenQuestions.forEach((wq) => {
        initWritten[wq.id] = '';
      });
      setSelectedMcqOptions(initMcq);
      setWrittenResponses(initWritten);
      setRemainingSeconds(
        (overrideDurationMinutes || initialTestRecord.durationMinutes || 30) * 60
      );
      setLoading(false);
      return;
    }

    let mounted = true;
    setLoading(true);
    fetchLessonTestById(testId).then((loaded) => {
      if (!mounted) return;
      if (loaded) {
        const effectiveDuration =
          overrideDurationMinutes || loaded.durationMinutes || 30;
        const normalized: LessonTestRecord = {
          ...loaded,
          durationMinutes: effectiveDuration,
        };
        setTestRecord(normalized);
        const initMcq: Record<string, number | null> = {};
        normalized.mcqQuestions.forEach((q) => {
          initMcq[q.id] = null;
        });
        const initWritten: Record<string, string> = {};
        normalized.writtenQuestions.forEach((wq) => {
          initWritten[wq.id] = '';
        });
        setSelectedMcqOptions(initMcq);
        setWrittenResponses(initWritten);
        setRemainingSeconds(effectiveDuration * 60);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
    };
  }, [testId, initialTestRecord, overrideDurationMinutes]);

  // Countdown timer
  useEffect(() => {
    if (!testRecord || timerPaused || isEvaluating || evaluatedAttempt) return;

    const interval = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          handleFinishAndEvaluate('timer_expired');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [testRecord, timerPaused, isEvaluating, evaluatedAttempt]);

  const formatTimer = (totalSecs: number): string => {
    const mins = Math.floor(Math.max(0, totalSecs) / 60);
    const secs = Math.max(0, totalSecs) % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const answeredMcqCount = useMemo(() => {
    return Object.values(selectedMcqOptions).filter(
      (v) => typeof v === 'number'
    ).length;
  }, [selectedMcqOptions]);

  const answeredWrittenCount = useMemo(() => {
    return Object.values(writtenResponses).filter(
      (v) => v && v.trim().length > 0
    ).length;
  }, [writtenResponses]);

  const handleFinishAndEvaluate = async (endedBy: TestEndedBy) => {
    if (!testRecord || isEvaluating || evaluatedAttempt) return;
    setIsEvaluating(true);
    try {
      const totalAllowedSecs = (testRecord.durationMinutes || 30) * 60;
      const elapsedSecs = Math.max(1, totalAllowedSecs - remainingSeconds);

      const attempt = await evaluateAndSaveKidTestAttemptInSupabase({
        test: testRecord,
        kidId: kidId || testRecord.kidId || 'kid-default',
        parentId: parentId || testRecord.parentId,
        selectedMcqOptions,
        writtenResponses,
        startedAt: testStartedAtIso,
        timeSpentSeconds: elapsedSecs,
        endedBy,
        retestMode,
      });

      setEvaluatedAttempt(attempt);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleExitWindow = () => {
    if (onCloseWindow) {
      onCloseWindow(evaluatedAttempt);
      return;
    }
    try {
      window.close();
    } catch {
      // ignore
    }
    window.location.href = window.location.pathname;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] flex items-center justify-center p-6">
        <div className="gs-card rounded-2xl p-8 max-w-md w-full text-center space-y-3">
          <p className="text-xs font-mono font-semibold text-[var(--accent-teal)]">
            GharShalaHub Practice Test
          </p>
          <h2 className="font-display text-xl font-bold text-[var(--text-main)]">
            Loading Question Set...
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Preparing 20 Multiple-Choice Questions and 10 Written Prompts for{' '}
            {kidName}.
          </p>
        </div>
      </div>
    );
  }

  if (!testRecord) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] flex items-center justify-center p-6">
        <div className="gs-card rounded-2xl p-8 max-w-lg w-full text-center space-y-4">
          <p className="text-xs font-mono font-semibold text-red-600">
            Test Paper Not Found
          </p>
          <h2 className="font-display text-xl font-bold text-[var(--text-main)]">
            Could not load this Question Set
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-muted)]">
            This test may have been deleted or has not been created yet. Please
            return to the Lesson Tests dashboard and click &ldquo;Create Test for
            Lesson&rdquo;.
          </p>
          <button
            type="button"
            onClick={handleExitWindow}
            className="gs-btn-primary min-h-[42px] px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
          >
            Close Test Window
          </button>
        </div>
      </div>
    );
  }

  // ============================================================================
  // COMPLETED & EVALUATED REPORT INSIDE THE STANDALONE TEST WINDOW
  // ============================================================================
  if (evaluatedAttempt) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-main)] py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="gs-card rounded-2xl p-6 border-2 border-[var(--accent-teal)]">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
                  <span>Immediate Evaluation Complete</span>
                  <span>·</span>
                  <span>
                    Saved · Attempt #{evaluatedAttempt.attemptNumber} · Question Set #
                    {evaluatedAttempt.setNumber}
                  </span>
                </div>
                <h1 className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)]">
                  {displaySubjectName(evaluatedAttempt.subjectName)} — {displayLessonTitle(evaluatedAttempt.lessonTitle)}
                </h1>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Learner: <strong>{kidName}</strong> · Completed:{' '}
                  {new Date(evaluatedAttempt.completedAt).toLocaleString('en-IN')} ·
                  Results also appear in your dashboard
                </p>
              </div>

              <button
                type="button"
                onClick={handleExitWindow}
                className="gs-btn-primary min-h-[42px] px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer self-start"
              >
                <X className="w-4 h-4" />
                <span>Close Test Window &amp; Return to Dashboard</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5">
              <div className="gs-subcard rounded-xl p-4">
                <p className="text-xs font-mono text-[var(--text-muted)]">
                  Total Marks
                </p>
                <p className="font-mono tabular-nums text-2xl font-bold text-[var(--accent-teal)] mt-1">
                  {evaluatedAttempt.totalScore} / {evaluatedAttempt.maxScore}
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {evaluatedAttempt.percentage}% Overall
                </p>
              </div>

              <div className="gs-subcard rounded-xl p-4">
                <p className="text-xs font-mono text-[var(--text-muted)]">
                  Part A: 20 MCQs
                </p>
                <p className="font-mono tabular-nums text-2xl font-bold text-[var(--text-main)] mt-1">
                  {evaluatedAttempt.mcqScore} / 20
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  1 mark per MCQ
                </p>
              </div>

              <div className="gs-subcard rounded-xl p-4">
                <p className="text-xs font-mono text-[var(--text-muted)]">
                  Part B: 10 Written
                </p>
                <p className="font-mono tabular-nums text-2xl font-bold text-[var(--text-main)] mt-1">
                  {evaluatedAttempt.writtenScore} / 20
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Up to 2 marks each
                </p>
              </div>

              <div className="gs-subcard rounded-xl p-4">
                <p className="text-xs font-mono text-[var(--text-muted)]">
                  Evaluated Grade
                </p>
                <p className="font-display text-xl font-bold text-[var(--accent-amber)] mt-1">
                  {evaluatedAttempt.grade}
                </p>
                <p className="text-xs font-mono text-[var(--text-muted)] mt-0.5">
                  Time:{' '}
                  {Math.max(1, Math.round(evaluatedAttempt.timeSpentSeconds / 60))}{' '}
                  mins
                </p>
              </div>
            </div>

            <div className="mt-5 p-4 rounded-xl bg-[var(--accent-teal-soft)] border border-[var(--accent-teal)]/25 text-xs sm:text-sm text-[var(--text-main)]">
              <strong className="text-[var(--accent-teal)]">
                Evaluator Summary:
              </strong>{' '}
              {evaluatedAttempt.overallFeedback}
            </div>
          </div>

          {/* Part B Written Evaluation */}
          <div className="gs-card rounded-2xl p-6">
            <h2 className="font-display text-lg font-bold text-[var(--text-main)] mb-4">
              Part B Evaluation · 10 Written Reflections (
              {evaluatedAttempt.writtenScore} / 20 Marks)
            </h2>
            <div className="space-y-4">
              {evaluatedAttempt.writtenAnswers.map((wa, idx) => {
                const promptText =
                  testRecord.writtenQuestions[idx]?.prompt ||
                  `Q${wa.questionNumber}. Written Reflection Question`;
                return (
                  <div
                    key={wa.questionId}
                    className="gs-subcard rounded-xl p-4 border border-[var(--border-subtle)] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-display text-sm font-bold text-[var(--text-main)]">
                        {promptText}
                      </p>
                      <span className="font-mono text-xs font-bold text-[var(--accent-teal)] shrink-0">
                        {wa.marksAwarded} / {wa.maxMarks} Marks
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-[var(--bg-canvas)] text-xs text-[var(--text-main)]">
                      <strong className="text-[var(--text-muted)] block mb-0.5">
                        {kidName}’s Answer:
                      </strong>
                      {wa.writtenResponse ? (
                        <span>{wa.writtenResponse}</span>
                      ) : (
                        <span className="italic text-[var(--text-muted)]">
                          No written answer provided.
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--accent-teal)] font-medium">
                      <strong>Feedback:</strong> {wa.evaluatorFeedback}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      <strong>Model Reference Answer:</strong> {wa.modelAnswer}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Part A MCQ Evaluation */}
          <div className="gs-card rounded-2xl p-6">
            <h2 className="font-display text-lg font-bold text-[var(--text-main)] mb-4">
              Part A Evaluation · 20 Multiple-Choice Questions (
              {evaluatedAttempt.mcqScore} / 20 Marks)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {evaluatedAttempt.mcqAnswers.map((ma, idx) => {
                const qObj = testRecord.mcqQuestions[idx];
                const letters = ['A', 'B', 'C', 'D'];
                const kidPick =
                  ma.selectedOptionIndex !== null
                    ? `${letters[ma.selectedOptionIndex]} (${qObj?.options[ma.selectedOptionIndex] || ''})`
                    : 'Not Answered';
                const correctPick = `${letters[ma.correctOptionIndex]} (${qObj?.options[ma.correctOptionIndex] || ''})`;

                return (
                  <div
                    key={ma.questionId}
                    className={`p-4 rounded-xl border text-xs space-y-1.5 ${
                      ma.isCorrect
                        ? 'bg-emerald-50/50 border-emerald-200'
                        : 'bg-red-50/40 border-red-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-[var(--text-main)]">
                        {qObj?.question || `Q${ma.questionNumber}`}
                      </p>
                      {ma.isCorrect ? (
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-emerald-700 shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" /> 1/1
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-red-700 shrink-0">
                          <XCircle className="w-3.5 h-3.5" /> 0/1
                        </span>
                      )}
                    </div>
                    <p className="text-[var(--text-muted)]">
                      <strong>Your Choice:</strong> {kidPick}
                    </p>
                    {!ma.isCorrect && (
                      <p className="text-[var(--accent-teal)] font-medium">
                        <strong>Correct Answer:</strong> {correctPick}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // LIVE EXAM TAKING WINDOW (20 MCQs + 10 Written + Countdown Timer)
  // ============================================================================
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-main)] pb-16">
      {/* Top Sticky Exam Bar */}
      <header className="sticky top-0 z-30 bg-[var(--bg-surface)] border-b-2 border-[var(--accent-teal)] shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono font-semibold text-[var(--accent-teal)]">
              <span className="inline-flex items-center gap-1">
                <ExternalLink className="w-3.5 h-3.5" />
                <span>GharShalaHub Practice Test</span>
              </span>
              <span>·</span>
              <span>
                {displaySubjectName(testRecord.subjectName)} · Question Set #{testRecord.setNumber}
              </span>
              <span>·</span>
              <span>
                {retestMode === 'same_set'
                  ? 'Retest (Previous Question Set)'
                  : retestMode === 'new_set'
                    ? 'Retest (New Question Set)'
                    : 'Standard Assessment'}
              </span>
            </div>
            <h1 className="font-display text-base sm:text-xl font-bold text-[var(--text-main)] mt-0.5">
              {displayLessonTitle(testRecord.lessonTitle)}
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Learner: <strong className="text-[var(--text-main)]">{kidName}</strong> ·
              Part A MCQs:{' '}
              <strong className="font-mono tabular-nums">{answeredMcqCount}/20</strong>{' '}
              · Part B Written:{' '}
              <strong className="font-mono tabular-nums">
                {answeredWrittenCount}/10
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className={`px-3.5 py-2 rounded-xl border font-mono tabular-nums text-base sm:text-lg font-bold flex items-center gap-2 ${
                remainingSeconds <= 300
                  ? 'bg-red-50 border-red-300 text-red-700'
                  : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-main)]'
              }`}
            >
              <Clock className="w-4 h-4 text-[var(--accent-teal)]" />
              <span>{formatTimer(remainingSeconds)}</span>
              <span className="text-[11px] font-sans font-normal text-[var(--text-muted)]">
                ({testRecord.durationMinutes}m)
              </span>
            </div>

            <button
              type="button"
              onClick={() => setTimerPaused((p) => !p)}
              className="gs-btn-outline min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {timerPaused ? (
                <>
                  <Play className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                  <span>Resume Timer</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
                  <span>Pause Timer</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={isEvaluating}
              onClick={() => handleFinishAndEvaluate('parent_ended')}
              className="gs-btn-outline min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold text-amber-800 border-amber-300 hover:bg-amber-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
              <span>Parent: End Test</span>
            </button>

            <button
              type="button"
              disabled={isEvaluating}
              onClick={() => handleFinishAndEvaluate('kid_submitted')}
              className="gs-btn-primary min-h-[38px] px-4 py-1.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {isEvaluating
                  ? 'Evaluating...'
                  : 'Submit & Evaluate Test (40 Marks)'}
              </span>
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveSection('mcq')}
              className={`min-h-[36px] px-4 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeSection === 'mcq'
                  ? 'bg-[var(--accent-teal)] text-white shadow-xs'
                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)] border border-[var(--border-subtle)]'
              }`}
            >
              Part A: 20 Multiple-Choice Questions ({answeredMcqCount}/20 · 20 Marks)
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('written')}
              className={`min-h-[36px] px-4 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeSection === 'written'
                  ? 'bg-[var(--accent-teal)] text-white shadow-xs'
                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)] border border-[var(--border-subtle)]'
              }`}
            >
              Part B: 10 Written Questions ({answeredWrittenCount}/10 · 20 Marks)
            </button>
          </div>

          <button
            type="button"
            onClick={handleExitWindow}
            className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] underline cursor-pointer"
          >
            Close Window Without Submitting
          </button>
        </div>
      </header>

      {/* Main Question Area */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {activeSection === 'mcq' ? (
          <div className="space-y-4">
            <div className="gs-card rounded-2xl p-5 bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-[var(--text-main)]">
                  Part A · 20 Multiple-Choice Questions (1 Mark Each = 20 Marks)
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Click the best option (A, B, C, or D) for each question below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveSection('written');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="gs-btn-outline min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer self-start"
              >
                <span>Next: Part B (10 Written Questions)</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {testRecord.mcqQuestions.map((q) => {
              const selectedIdx = selectedMcqOptions[q.id];
              return (
                <div
                  key={q.id}
                  className="gs-card rounded-2xl p-5 bg-[var(--bg-surface)]"
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <p className="font-display text-sm sm:text-base font-bold text-[var(--text-main)] leading-snug">
                      {q.question}
                    </p>
                    <span className="font-mono text-xs text-[var(--accent-teal)] font-semibold shrink-0">
                      1 Mark
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {q.options.map((optText, optIdx) => {
                      const optionLetter = ['A', 'B', 'C', 'D'][optIdx];
                      const isChosen = selectedIdx === optIdx;
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() =>
                            setSelectedMcqOptions((prev) => ({
                              ...prev,
                              [q.id]: optIdx,
                            }))
                          }
                          className={`p-3.5 rounded-xl border text-left text-xs sm:text-sm transition-all cursor-pointer flex items-start gap-2.5 ${
                            isChosen
                              ? 'bg-[var(--accent-teal-soft)] border-[var(--accent-teal)] text-[var(--text-main)] font-semibold shadow-xs'
                              : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-main)] hover:border-[var(--accent-teal)]/50'
                          }`}
                        >
                          <span
                            className={`w-6 h-6 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 ${
                              isChosen
                                ? 'bg-[var(--accent-teal)] text-white'
                                : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]'
                            }`}
                          >
                            {optionLetter}
                          </span>
                          <span className="leading-snug">{optText}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => {
                  setActiveSection('written');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="gs-btn-primary min-h-[44px] px-6 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <span>Proceed to Part B: 10 Written Questions</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="gs-card rounded-2xl p-5 bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-[var(--text-main)]">
                  Part B · 10 Open-Ended Written Questions (2 Marks Each = 20 Marks)
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Write what you feel and understand in your own words (2–3 sentences
                  per question).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('mcq')}
                className="gs-btn-outline min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold cursor-pointer self-start"
              >
                ← Back to Part A (20 MCQs)
              </button>
            </div>

            {testRecord.writtenQuestions.map((wq) => {
              const currentText = writtenResponses[wq.id] || '';
              return (
                <div
                  key={wq.id}
                  className="gs-card rounded-2xl p-5 bg-[var(--bg-surface)] space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-display text-sm sm:text-base font-bold text-[var(--text-main)] leading-snug">
                        {wq.prompt}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] mt-1">
                        Hint: {wq.hintOrGuideline}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-[var(--accent-teal)] font-semibold shrink-0">
                      {wq.maxMarks} Marks
                    </span>
                  </div>

                  <textarea
                    rows={3}
                    value={currentText}
                    onChange={(e) =>
                      setWrittenResponses((prev) => ({
                        ...prev,
                        [wq.id]: e.target.value,
                      }))
                    }
                    placeholder="Write your thoughts, explanation, or real-life example here in your own words..."
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                  />
                </div>
              );
            })}

            <div className="gs-card rounded-2xl p-5 bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="text-xs text-[var(--text-muted)]">
                Answered <strong className="text-[var(--text-main)]">{answeredMcqCount}/20</strong> MCQs and{' '}
                <strong className="text-[var(--text-main)]">{answeredWrittenCount}/10</strong> Written
                Questions.
              </div>
              <button
                type="button"
                disabled={isEvaluating}
                onClick={() => handleFinishAndEvaluate('kid_submitted')}
                className="gs-btn-primary min-h-[44px] px-6 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <Award className="w-4 h-4" />
                <span>
                  {isEvaluating
                    ? 'Evaluating Answers...'
                    : 'Submit & Evaluate Test Immediately (40 Marks)'}
                </span>
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
