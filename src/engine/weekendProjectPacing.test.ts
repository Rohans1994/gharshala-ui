/**
 * Weekend project allocation rules (selectDynamicWeekendProjectsForWeek):
 *  - lesson-synced: a project is never scheduled before its lesson is reached in the weekday pacing
 *  - each lesson's project is offered once that lesson is reached
 *  - fair: every subject gets a weekend project regularly; no duplicate project within a weekend
 *  - custom subjects get their own projects with no NIOS PDF
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  NIOS_SUBJECT_PROJECTS_CATALOG,
  getAssignedSubjectCodesForStage,
  getTaughtLessonNumberForWeek,
  getProgressiveWeekdayTopicForSlot,
  resolveTargetSyllabusWeeks,
  selectDynamicWeekendProjectsForWeek,
  type CatalogStageCode,
  type NiosSubjectProjectItem,
} from '../data/niosSubjectProjectsCatalog.ts';

const STAGES: CatalogStageCode[] = ['LEVEL_A', 'LEVEL_B', 'LEVEL_C', 'SECONDARY_10'];

const picksFor = (stageCode: CatalogStageCode, weekNumber: number, customSubjects: string[] = []) => {
  const r = selectDynamicWeekendProjectsForWeek({ stageCode, weekNumber, customSubjects });
  return [r.saturdayPrimary, r.sundayPrimary, r.saturdaySecondary];
};

const maxLessonInPool = (stageCode: CatalogStageCode, code: string) =>
  Math.max(
    1,
    ...NIOS_SUBJECT_PROJECTS_CATALOG.filter(
      (p) => p.stageCode === stageCode && p.subjectCode === code
    ).map((p) => p.lessonNumber)
  );

describe('weekend project pacing', () => {
  for (const stage of STAGES) {
    const targetWeeks = resolveTargetSyllabusWeeks(stage, undefined, 0);
    const { assignedCodes } = getAssignedSubjectCodesForStage(stage, [], []);

    it(`${stage}: never schedules a project before its lesson is taught`, () => {
      for (let week = 1; week <= targetWeeks + 2; week++) {
        for (const p of picksFor(stage, week)) {
          const taught = getTaughtLessonNumberForWeek(
            p.subjectCode,
            week,
            targetWeeks,
            maxLessonInPool(stage, p.subjectCode)
          );
          assert.ok(
            p.lessonNumber <= taught,
            `week ${week}: ${p.id} (lesson ${p.lessonNumber}) scheduled before lesson ${taught}`
          );
        }
      }
    });

    it(`${stage}: has no duplicate project within a weekend and gives every subject regular turns`, () => {
      // A subject with a new (unscheduled, unlocked) project waits at most this many weeks.
      const window = Math.ceil(assignedCodes.length / 3) + 1;
      const scheduledIds = new Set<string>();
      const lastTurn = new Map<string, number>();
      for (let week = 1; week <= targetWeeks; week++) {
        const picks = picksFor(stage, week);
        if (assignedCodes.length >= 3) {
          assert.equal(new Set(picks.map((p) => p.id)).size, 3, `week ${week} repeats a project`);
        }
        for (const p of picks) {
          lastTurn.set(p.subjectCode, week);
          scheduledIds.add(p.id);
        }
        for (const code of assignedCodes) {
          const taught = getTaughtLessonNumberForWeek(code, week, targetWeeks, maxLessonInPool(stage, code));
          const hasNew = NIOS_SUBJECT_PROJECTS_CATALOG.some(
            (p) => p.stageCode === stage && p.subjectCode === code && p.lessonNumber <= taught && !scheduledIds.has(p.id)
          );
          if (hasNew) {
            assert.ok(week - (lastTurn.get(code) ?? 0) <= window, `${code} waited too long in week ${week}`);
          }
        }
      }
      for (const code of assignedCodes) assert.ok(lastTurn.has(code), `${code} never got a weekend project`);
    });

    it(`${stage}: fills the weekends with new lesson projects`, () => {
      const weeks = targetWeeks + 2;
      const firstSeen = new Set<string>();
      for (let week = 1; week <= weeks; week++) for (const p of picksFor(stage, week)) firstSeen.add(p.id);
      const reachable = NIOS_SUBJECT_PROJECTS_CATALOG.filter(
        (p) => p.stageCode === stage && assignedCodes.includes(p.subjectCode)
      );
      // Capacity is 3 slots per weekend; when there are more lesson projects than slots, older
      // projects are superseded by the newer lesson's project.
      const capacity = Math.min(reachable.length, weeks * 3);
      assert.ok(
        firstSeen.size >= 0.9 * capacity,
        `only ${firstSeen.size} distinct projects for ${capacity} weekend slots`
      );
    });
  }

  it('matches the weekday lesson pacing', () => {
    const targetWeeks = 16;
    for (let week = 1; week <= targetWeeks; week++) {
      const weekday = getProgressiveWeekdayTopicForSlot({
        obeCode: 'A102',
        fallbackSubjectName: 'EVS',
        weekNumber: week,
        targetSyllabusWeeks: targetWeeks,
        dayIndex: 0,
        slotOrderInWeek: 0,
      });
      assert.equal(getTaughtLessonNumberForWeek('A102', week, targetWeeks), weekday.lessonIndex);
    }
  });

  it('gives custom subjects their own projects without a NIOS PDF', () => {
    const seen: NiosSubjectProjectItem[] = [];
    for (let week = 1; week <= 4; week++) seen.push(...picksFor('LEVEL_B', week, ['Chess']));
    const chess = seen.filter((p) => p.subjectCode === 'CUSTOM');
    assert.ok(chess.length > 0, 'custom subject never scheduled');
    assert.ok(chess.every((p) => p.pdfUrl === '' && p.subjectName === 'Chess'));
  });

  it('is deterministic for the same inputs', () => {
    assert.deepEqual(picksFor('LEVEL_C', 9), picksFor('LEVEL_C', 9));
  });
});
