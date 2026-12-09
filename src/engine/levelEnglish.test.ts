/**
 * Regression test: English is not part of the NIOS OBE Level A / Level B timetable or curriculum.
 * It is offered at Level C (C109 · OBEEnglish_LevelC.pdf) and Secondary (202) only.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  evaluateHomeschoolReadiness,
  getDefaultParentSubjectsForStage,
  getStageSubjectGroups,
  OBE_STAGE_CURRICULUM_MAP,
  type QuizInput,
} from './timetableEngine.ts';
import {
  NIOS_SUBJECT_PDF_URLS,
  NIOS_SUBJECT_PROJECTS_CATALOG,
  getAssignedSubjectCodesForStage,
} from '../data/niosSubjectProjectsCatalog.ts';

const LEVEL_C_ENGLISH_PDF = 'https://www.nios.ac.in/media/documents/OBE_SLM/OBEEnglish_LevelC.pdf';

const parent = (subjects: string[]) => ({
  enabled: true,
  label: 'Parent',
  jobType: 'office_fixed' as const,
  workDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
  workStart: '09:00',
  workEnd: '18:00',
  commuteMinutes: 30,
  sleepStart: '22:30',
  sleepEnd: '06:30',
  subjectsComfortable: subjects,
});

// Includes legacy saved labels so old families are covered too.
const quizForAge = (childAgeYears: number): QuizInput =>
  ({
    parentA: parent(['Mathematics', 'English', 'English (A109)', 'English (B109)']),
    parentB: parent(['Science & Technology', 'Hindi / Marathi']),
    helpers: [],
    childActivities: [],
    targetNiosYear: 2032,
    budgetBand: 'mid',
    childAgeYears,
    customSubjects: ['English Phonics'],
  }) as QuizInput;

describe('English at NIOS OBE Levels A & B', () => {
  for (const [stage, age] of [
    ['LEVEL_A', 7],
    ['LEVEL_B', 9],
  ] as const) {
    it(`${stage}: timetable, subject pickers, projects and defaults have no English`, () => {
      const result = evaluateHomeschoolReadiness(quizForAge(age), 'Kid');
      assert.equal(result.obeStageCode, stage);
      assert.doesNotMatch(JSON.stringify(result), /English|Phonics|[AB]109/);

      const pickerLabels = getStageSubjectGroups(stage).flatMap((g) =>
        [...g.subjects, ...(g.moreSubjects || [])].map((s) => s.label)
      );
      assert.ok(!pickerLabels.some((l) => /English/.test(l)));

      assert.ok(
        !NIOS_SUBJECT_PROJECTS_CATALOG.some(
          (p) => p.stageCode === stage && /English|109/.test(`${p.subjectCode} ${p.subjectName}`)
        )
      );
      const { assignedCodes } = getAssignedSubjectCodesForStage(stage, ['English'], []);
      assert.ok(!assignedCodes.some((c) => c.endsWith('109')));
      assert.ok(!getDefaultParentSubjectsForStage(stage).parentA.some((s) => /English/.test(s)));
      assert.doesNotMatch(OBE_STAGE_CURRICULUM_MAP[stage].morningLangBlueprint.subjectName, /English/);
    });
  }

  it('LEVEL_C keeps English (C109) linked to OBEEnglish_LevelC.pdf', () => {
    assert.equal(NIOS_SUBJECT_PDF_URLS.C109, LEVEL_C_ENGLISH_PDF);
    const c109 = NIOS_SUBJECT_PROJECTS_CATALOG.filter((p) => p.subjectCode === 'C109');
    assert.ok(c109.length > 0);
    assert.ok(c109.every((p) => p.pdfUrl === LEVEL_C_ENGLISH_PDF));
    assert.equal(NIOS_SUBJECT_PDF_URLS.A109, undefined);
    assert.equal(NIOS_SUBJECT_PDF_URLS.B109, undefined);
  });
});
