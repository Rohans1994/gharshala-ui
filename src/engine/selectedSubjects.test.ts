import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  applyDynamicWeekProjectsToTimetable,
  buildSelectedSubjectPlan,
  evaluateHomeschoolReadiness,
  type QuizInput,
} from './timetableEngine.ts';

/**
 * Regression: a Level B child whose parents chose Marathi, Hindi, EVS, Maths, Basic Computer
 * Skills, Painting and a custom "Finance" must get exactly those subjects, each parent leading
 * the subjects they chose; nothing unselected (Yoga, Veda/Vijnana/Sanskrit) may appear.
 */
const QUIZ = {
  "helpers": [],
  "parentA": {
    "label": "Parent A",
    "enabled": true,
    "jobType": "hybrid_wfh",
    "workEnd": "18:00",
    "isParent": true,
    "sleepEnd": "08:00",
    "workDays": [
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri"
    ],
    "workStart": "09:30",
    "isGuardian": false,
    "isRelative": false,
    "sleepStart": "23:30",
    "isAccountUser": true,
    "commuteMinutes": 40,
    "subjectsComfortable": [
      "Environmental Studies (B102)",
      "Marathi (B111)",
      "Mathematics (B103)",
      "Finance"
    ]
  },
  "parentB": {
    "label": "Parent B",
    "enabled": true,
    "jobType": "hybrid_wfh",
    "workEnd": "18:30",
    "isParent": true,
    "sleepEnd": "08:30",
    "workDays": [
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri"
    ],
    "workStart": "11:00",
    "isGuardian": false,
    "isRelative": false,
    "sleepStart": "23:30",
    "isAccountUser": false,
    "commuteMinutes": 0,
    "subjectsComfortable": [
      "Basic Computer Skills (B104)",
      "Hindi (B101)",
      "Painting (B132)"
    ]
  },
  "childName": "Child",
  "budgetBand": "mid",
  "childAgeYears": 10,
  "customSubjects": [
    "Finance"
  ],
  "learningRhythm": "steady_daily",
  "targetNiosYear": 2031,
  "childActivities": [
    {
      "id": "act-1796724609129",
      "days": [
        "Mon",
        "Wed",
        "Fri",
        "Sun"
      ],
      "title": "MMA",
      "endTime": "20:30",
      "startTime": "18:30"
    }
  ],
  "childClassLevel": "NIOS OBE Level B (Equivalent to Class 4 – 5 · Ages 8–10)",
  "startingPathway": "direct_start",
  "childDateOfBirth": "2016-01-31",
  "peakEnergyWindow": "morning"
} as unknown as QuizInput;

const SELECTED_CODES = ['B101', 'B102', 'B103', 'B104', 'B111', 'B132', 'CUSTOM'];
const NOT_SELECTED = /^B1(4[5-9]|16)/;

const weekdayAcademic = <T extends { day: string; type: string; obeCode?: string }>(slots: T[]): T[] =>
  slots.filter((s) => !['Sat', 'Sun'].includes(s.day) && s.type !== 'activity' && s.type !== 'buffer');

describe('selected subject plan', () => {
  test('contains exactly the selected subjects, with each parent\'s comfort', () => {
    const plan = buildSelectedSubjectPlan('LEVEL_B', QUIZ);
    assert.deepEqual(plan.map((p) => p.code).sort(), [...SELECTED_CODES].sort());
    const byCode = new Map(plan.map((p) => [p.code, p]));
    assert.equal(byCode.get('B103')?.comfortA, true);
    assert.equal(byCode.get('B103')?.comfortB, false);
    assert.equal(byCode.get('B101')?.comfortB, true);
    assert.equal(byCode.get('B132')?.group, 'GROUP_3');
    assert.equal(byCode.get('B132')?.shortBlock, true);
    assert.match(byCode.get('B111')?.blueprints[0].dailyTopics[0] ?? '', /^Marathi: /);
  });

  test('is empty when nothing was selected (stage defaults are used instead)', () => {
    const empty = { ...QUIZ, customSubjects: [], parentA: { ...QUIZ.parentA, subjectsComfortable: [] }, parentB: { ...QUIZ.parentB, subjectsComfortable: [] } };
    assert.deepEqual(buildSelectedSubjectPlan('LEVEL_B', empty), []);
  });

  test('drops English at Level B (English is a Level C subject)', () => {
    const withEnglish = { ...QUIZ, parentA: { ...QUIZ.parentA, subjectsComfortable: ['English', ...QUIZ.parentA.subjectsComfortable] } };
    assert.ok(!buildSelectedSubjectPlan('LEVEL_B', withEnglish).some((p) => /english/i.test(p.label)));
  });
});

describe('generated timetable uses only the selected subjects', () => {
  const result = evaluateHomeschoolReadiness(QUIZ);

  test('weekday sessions cover selected subjects only, with no rule violations', () => {
    assert.equal(result.ruleViolations.length, 0);
    const codes = new Set(weekdayAcademic(result.weeklyTimetable).map((s) => s.obeCode));
    for (const c of codes) assert.ok(SELECTED_CODES.includes(String(c)), `unexpected weekday subject ${c}`);
    for (const c of ['B103', 'B111', 'B132', 'B104', 'CUSTOM']) assert.ok(codes.has(c), `missing ${c}`);
  });

  test('parents lead subjects they chose: Maths by Parent A, never by Parent B', () => {
    const mathsLeads = result.weeklyTimetable.filter((s) => s.obeCode === 'B103' && s.type === 'drill').map((s) => s.role);
    assert.ok(mathsLeads.length > 0);
    assert.ok(mathsLeads.every((r) => r === 'parent_a'));
  });

  for (const week of [1, 2, 3, 4]) {
    test(`dashboard view week ${week}: every selected subject appears, nothing unselected`, () => {
      const { updatedSlots } = applyDynamicWeekProjectsToTimetable({
        slots: result.weeklyTimetable,
        stageCode: 'LEVEL_B',
        quizInput: QUIZ,
        weekNumber: week,
      });
      const weekday = weekdayAcademic(updatedSlots);
      const codes = new Set(weekday.map((s) => String(s.obeCode)));
      assert.deepEqual([...codes].sort(), [...SELECTED_CODES].sort());
      assert.ok(!updatedSlots.some((s) => NOT_SELECTED.test(String(s.obeCode))), 'IKT / Yoga subject that was not selected');
      // Parent-led weekday slots only carry subjects that parent chose.
      const plan = buildSelectedSubjectPlan('LEVEL_B', QUIZ);
      const comfort = (code: string, role: string) => plan.some((p) => p.code === code && (role === 'parent_a' ? p.comfortA : p.comfortB));
      for (const s of weekday.filter((x) => x.role === 'parent_a' || x.role === 'parent_b')) {
        assert.ok(comfort(String(s.obeCode), s.role), `${s.role} leads ${s.obeCode} without choosing it`);
      }
      // No generic "Lesson N/M" placeholders for subjects without NIOS lesson lists.
      for (const s of weekday.filter((x) => ['B101', 'B111', 'B132', 'CUSTOM'].includes(String(x.obeCode)))) {
        assert.doesNotMatch(s.subject, /Lesson \d+\/\d+/);
      }
    });
  }
});

describe('language study books (picker notes and links)', () => {
  test('notes say which languages have a NIOS book, and in which language', async () => {
    const { getStageSubjectGroups } = await import('./timetableEngine.ts');
    const { NIOS_SUBJECT_PDF_URLS } = await import('../data/niosSubjectProjectsCatalog.ts');
    for (const stage of ['LEVEL_A', 'LEVEL_B', 'LEVEL_C'] as const) {
      const langs = getStageSubjectGroups(stage).find((g) => g.key === 'GROUP_1')!;
      const all = [...langs.subjects, ...(langs.moreSubjects || [])];
      const note = (name: string) => all.find((s) => s.name === name)?.bookNote;
      assert.equal(note('Hindi'), 'NIOS book in Hindi');
      assert.equal(note('Sanskrit'), 'NIOS book in Sanskrit');
      assert.equal(note('Marathi'), 'No NIOS book · use your own material');
      assert.ok(all.every((s) => s.bookNote), 'every language has a note');
      const prefix = stage === 'LEVEL_A' ? 'A' : stage === 'LEVEL_B' ? 'B' : 'C';
      assert.match(NIOS_SUBJECT_PDF_URLS[`${prefix}101`], /^https:\/\/nios\.ac\.in\/media\/documents\/OBE_SLM\/.+Hindi.*\.pdf$/);
    }
    const levelC = getStageSubjectGroups('LEVEL_C').find((g) => g.key === 'GROUP_1')!;
    assert.equal([...levelC.subjects, ...(levelC.moreSubjects || [])].find((s) => s.name === 'English')?.bookNote, 'NIOS book in English');
  });
});
