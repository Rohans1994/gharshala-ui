/**
 * Regression test: the dashboard "Projects" tab must list exactly the weekend projects that are
 * scheduled on Saturday/Sunday in the same week's timetable (no extra, unscheduled projects).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyDynamicWeekProjectsToTimetable,
  evaluateHomeschoolReadiness,
  listScheduledWeekendProjects,
  type QuizInput,
} from './timetableEngine.ts';
import {
  NIOS_SUBJECT_PROJECTS_CATALOG,
  mapSelectedSubjectToStageCode,
} from '../data/niosSubjectProjectsCatalog.ts';
import { displayLessonTitle, displayLessonTopic } from '../lib/displayText.ts';

const parent = (label: string, subjects: string[], enabled = true) => ({
  enabled,
  label,
  jobType: 'office_fixed' as const,
  workDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
  workStart: '09:00',
  workEnd: '18:00',
  commuteMinutes: 30,
  sleepStart: '22:30',
  sleepEnd: '06:30',
  subjectsComfortable: subjects,
});

const families: Array<{ name: string; dob: string; classLevel: string; quiz: QuizInput }> = [
  {
    name: 'Level B, two parents',
    dob: '2017-05-10',
    classLevel: 'NIOS OBE Level B',
    quiz: {
      parentA: parent('Neha', ['Mathematics', 'English', 'Social Science']),
      parentB: parent('Vikram', ['Mathematics', 'Science & Technology', 'Hindi / Marathi']),
      helpers: [],
      childActivities: [],
      targetNiosYear: 2032,
      budgetBand: 'mid',
      childAgeYears: 9,
    } as QuizInput,
  },
  {
    name: 'Level A, single parent',
    dob: '2020-02-01',
    classLevel: 'NIOS OBE Level A',
    quiz: {
      parentA: parent('Asha', ['Mathematics', 'English']),
      parentB: parent('—', [], false),
      helpers: [],
      childActivities: [],
      targetNiosYear: 2036,
      budgetBand: 'low',
      childAgeYears: 6,
    } as QuizInput,
  },
  {
    name: 'Level C, custom subjects',
    dob: '2014-08-15',
    classLevel: 'NIOS OBE Level C',
    quiz: {
      parentA: parent('Ravi', ['Science & Technology', 'Mathematics']),
      parentB: parent('Meera', ['English', 'Social Science']),
      helpers: [],
      childActivities: [],
      customSubjects: ['Robotics', 'Music Theory'],
      targetNiosYear: 2029,
      budgetBand: 'mid',
      childAgeYears: 12,
    } as QuizInput,
  },
  {
    name: 'Secondary, one subject each',
    dob: '2011-03-03',
    classLevel: 'NIOS Secondary (Class 10)',
    quiz: {
      parentA: parent('Priya', ['Mathematics']),
      parentB: parent('Sam', ['English']),
      helpers: [],
      childActivities: [],
      targetNiosYear: 2027,
      budgetBand: 'high',
      childAgeYears: 15,
    } as QuizInput,
  },
  {
    name: 'Level B, no subjects chosen',
    dob: '2016-11-20',
    classLevel: 'NIOS OBE Level B',
    quiz: {
      parentA: parent('Kiran', []),
      parentB: parent('Dev', [], false),
      helpers: [],
      childActivities: [],
      targetNiosYear: 2032,
      budgetBand: 'mid',
      childAgeYears: 10,
    } as QuizInput,
  },
  {
    name: 'Level C, weekend activities',
    dob: '2013-06-06',
    classLevel: 'NIOS OBE Level C',
    quiz: {
      parentA: parent('Lata', ['Mathematics', 'Science & Technology', 'English']),
      parentB: parent('Om', ['Social Science', 'Hindi / Marathi']),
      helpers: [],
      childActivities: [
        { id: 'a1', title: 'Football', days: ['Sat'], startTime: '07:00', endTime: '08:00' },
        { id: 'a2', title: 'Art Class', days: ['Sun'], startTime: '10:00', endTime: '11:30' },
      ],
      targetNiosYear: 2029,
      budgetBand: 'mid',
      childAgeYears: 13,
    } as QuizInput,
  },
];

describe('Projects tab matches the weekend projects in the timetable', () => {
  for (const fam of families) {
    it(fam.name, () => {
      const evaluation = evaluateHomeschoolReadiness(fam.quiz, 'Kid', fam.dob, fam.classLevel);
      for (let week = 1; week <= 12; week++) {
        const { updatedSlots, weekendProjectSlotIds } = applyDynamicWeekProjectsToTimetable({
          slots: evaluation.weeklyTimetable,
          stageCode: evaluation.obeStageCode,
          quizInput: { ...fam.quiz, activeWeekNumber: week },
          weekNumber: week,
        });

        // What the Timetable tab shows on Sat/Sun as projects this week
        const timetableProjects = updatedSlots.filter((s) => weekendProjectSlotIds.includes(s.id));
        assert.ok(timetableProjects.every((s) => s.day === 'Sat' || s.day === 'Sun'), `week ${week}: only weekend slots`);

        // What the Projects tab shows
        const listed = listScheduledWeekendProjects(updatedSlots, weekendProjectSlotIds);

        const ttTitles = [...new Set(timetableProjects.map((s) => s.subject.trim().toLowerCase()))].sort();
        const listedTitles = listed.map((e) => e.title.toLowerCase()).sort();
        assert.deepEqual(listedTitles, ttTitles, `week ${week}: same projects as the timetable`);

        // Every listed window is a real timetable session of that project
        for (const entry of listed) {
          const sessions = timetableProjects
            .filter((s) => s.subject.trim().toLowerCase() === entry.title.toLowerCase())
            .map((s) => `${s.day === 'Sat' ? 'Saturday' : 'Sunday'} · ${s.start} – ${s.end}`);
          for (const w of sessions) assert.ok(entry.windowLabel.includes(w), `week ${week}: window ${w} listed`);
        }
      }
    });
  }

  it('changes with the week (projects follow the selected week)', () => {
    const fam = families[0];
    const evaluation = evaluateHomeschoolReadiness(fam.quiz, 'Kid', fam.dob, fam.classLevel);
    const titlesFor = (week: number) => {
      const r = applyDynamicWeekProjectsToTimetable({
        slots: evaluation.weeklyTimetable,
        stageCode: evaluation.obeStageCode,
        quizInput: { ...fam.quiz, activeWeekNumber: week },
        weekNumber: week,
      });
      return listScheduledWeekendProjects(r.updatedSlots, r.weekendProjectSlotIds).map((e) => e.title);
    };
    assert.notDeepEqual(titlesFor(1), titlesFor(2));
  });

  it('shows the same project name in the timetable, the Projects tab and the projects table', () => {
    for (const fam of families) {
      const evaluation = evaluateHomeschoolReadiness(fam.quiz, 'Kid', fam.dob, fam.classLevel);
      for (let week = 1; week <= 8; week++) {
        const quizInput = { ...fam.quiz, activeWeekNumber: week, customSubjects: ['Chess'] };
        const { updatedSlots, weekendProjectSlotIds } = applyDynamicWeekProjectsToTimetable({
          slots: evaluation.weeklyTimetable,
          stageCode: evaluation.obeStageCode,
          quizInput,
          weekNumber: week,
        });
        const listed = listScheduledWeekendProjects(updatedSlots, weekendProjectSlotIds);
        // Timetable cell (TimetableGrid: displayLessonTitle) === Projects tab (displayLessonTopic)
        for (const slot of updatedSlots.filter((s) => weekendProjectSlotIds.includes(s.id))) {
          const entry = listed.find((e) => e.title === slot.subject.trim());
          assert.ok(entry, `week ${week}: ${slot.subject} listed`);
          assert.equal(displayLessonTopic(entry.title), displayLessonTitle(slot.subject));
        }
        // Projects table rows are matched by exact title; NIOS projects must exist in the catalog
        // with exactly the timetable wording, custom ones are listed from the timetable itself.
        for (const entry of listed) {
          if (entry.subjectCode === 'CUSTOM') continue;
          assert.ok(
            NIOS_SUBJECT_PROJECTS_CATALOG.some((p) => p.projectTitle === entry.title),
            `week ${week}: "${entry.title}" has a catalog row with the same title`
          );
        }
      }
    }
  });

  it('maps Science to EVS at Levels A and B (no stray custom science projects)', () => {
    assert.equal(mapSelectedSubjectToStageCode('LEVEL_A', 'Science & Technology'), 'A102');
    assert.equal(mapSelectedSubjectToStageCode('LEVEL_B', 'Science'), 'B102');
    assert.equal(mapSelectedSubjectToStageCode('LEVEL_C', 'Science & Technology'), 'C105');
    assert.equal(mapSelectedSubjectToStageCode('LEVEL_C', 'Social Science'), 'C102');
  });
});
