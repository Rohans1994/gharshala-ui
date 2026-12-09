/**
 * Unit Tests for GharShala 6-Step 15-Minute Slot Timetable Engine
 * Tests all 6 Mumbai family archetypes & verifies every hard constraint:
 *  1. Both office 9-6
 *  2. Both hybrid IT
 *  3. One US-shift parent
 *  4. Doctor couple on rotating duty
 *  5. Self-employed parent
 *  6. Single parent
 *
 * Run via: `npx tsx src/engine/timetableEngine.test.ts`
 */

import {
  evaluateHomeschoolReadiness,
  buildSevenDayFifteenMinGrid,
  getAgeBandConfig,
  validateTimetableRules,
  isParentFreeInSlot,
  timeToMinutes,
  minutesToTime,
  QuizInput,
  DAYS_OF_WEEK,
} from './timetableEngine.ts';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

function verifyHardRulesForFamily(
  familyLabel: string,
  input: QuizInput,
  childName: string,
  childDob: string
): string {
  const result = evaluateHomeschoolReadiness(input, childName, childDob);

  // 1. Zero rule violations after Step 6
  assert(
    result.ruleViolations.length === 0,
    `[${familyLabel}] Expected 0 rule violations, found: ${result.ruleViolations.join('; ')}`
  );

  // 2. Check every generated block against work/commute/sleep, max 2/day, under-10 45m cap, and weekend rules
  for (const day of DAYS_OF_WEEK) {
    const dayBlocks = result.weeklyTimetable.filter((b) => b.day === day);
    let paCount = 0;
    let pbCount = 0;

    for (const block of dayBlocks) {
      const sMin = timeToMinutes(block.start);
      const eMin = timeToMinutes(block.end);
      const duration = eMin - sMin;

      // Output format fields check
      assert(Boolean(block.day && block.start && block.end && block.subject && block.ledBy && block.type), `[${familyLabel}] Block missing required output fields`);

      if (block.role === 'parent_a') {
        paCount++;
        for (let m = sMin; m < eMin; m += 15) {
          assert(
            isParentFreeInSlot(input.parentA, day, m, m + 15),
            `[${familyLabel}] Parent A block on ${day} ${block.start}-${block.end} falls in work/commute/sleep`
          );
        }
      }
      if (block.role === 'parent_b') {
        pbCount++;
        for (let m = sMin; m < eMin; m += 15) {
          assert(
            isParentFreeInSlot(input.parentB, day, m, m + 15),
            `[${familyLabel}] Parent B block on ${day} ${block.start}-${block.end} falls in work/commute/sleep`
          );
        }
      }

      // Max 45 minutes per academic block for under-10s
      if (
        result.childAgeYears < 10 &&
        (block.type === 'drill' || block.type === 'independent' || block.type === 'project')
      ) {
        assert(
          duration <= 45,
          `[${familyLabel}] Under-10 child (age ${result.childAgeYears}) has ${duration}m block (${block.subject}) > 45m`
        );
      }

      // Weekends hold projects/buffer/activities, never drills
      if (day === 'Sat' || day === 'Sun') {
        assert(
          block.type !== 'drill',
          `[${familyLabel}] Weekend (${day}) contains a drill block: ${block.subject}`
        );
      }
    }

    assert(paCount <= 2, `[${familyLabel}] Parent A exceeded max 2 blocks on ${day}: ${paCount}`);
    assert(pbCount <= 2, `[${familyLabel}] Parent B exceeded max 2 blocks on ${day}: ${pbCount}`);
  }

  // Verify weekend has at least one project and one buffer half-day
  const hasWeekendProject = result.weeklyTimetable.some(
    (b) => (b.day === 'Sat' || b.day === 'Sun') && b.type === 'project'
  );
  const hasWeekendBuffer = result.weeklyTimetable.some(
    (b) => (b.day === 'Sat' || b.day === 'Sun') && b.type === 'buffer'
  );
  assert(hasWeekendProject, `[${familyLabel}] Missing weekend project block`);
  assert(hasWeekendBuffer, `[${familyLabel}] Missing weekend buffer half-day block`);

  // Verify one-line summary of hours per person is non-empty
  assert(
    result.oneLineSummary.includes('h/wk') && result.oneLineSummary.includes('Total:'),
    `[${familyLabel}] Missing valid one-line hours summary: ${result.oneLineSummary}`
  );

  return `${familyLabel} (Age ${result.childAgeYears}, Band ${result.ageBandConfig.band}): ${result.oneLineSummary}`;
}

export function runTimetableEngineTests(): { passed: number; assertions: string[] } {
  const assertions: string[] = [];

  // Test 0: Age Table & 15-minute grid verification
  assert(timeToMinutes('09:30') === 570 && minutesToTime(570) === '09:30', 'Time helpers work');
  const band6 = getAgeBandConfig(6);
  const band9 = getAgeBandConfig(9);
  const band12 = getAgeBandConfig(12);
  const band15 = getAgeBandConfig(15);
  assert(band6.parentLedShare === 0.7 && band6.maxBlockMinutes === 45, '5-7 age band 70% & 45m cap');
  assert(band9.parentLedShare === 0.5 && band9.maxBlockMinutes === 45, '8-10 age band 50% & 45m cap for age 9');
  assert(band12.parentLedShare === 0.3 && band12.maxBlockMinutes === 60, '11-13 age band 30%');
  assert(band15.parentLedShare === 0.15 && band15.maxBlockMinutes === 60, '14-16 age band 15%');
  assertions.push('Age Band Table (5-7: 70%, 8-10: 50%, 11-13: 30%, 14-16: 15%) & under-10 45m cap verified.');

  // ============================================================================
  // FAMILY 1: Both Office 9–6 (Age 8 · Under-10 45m block cap)
  // ============================================================================
  const family1BothOffice: QuizInput = {
    parentA: {
      enabled: true,
      label: 'Neha (Office 9-6 Nariman Pt)',
      jobType: 'office_fixed',
      workDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      workStart: '09:00',
      workEnd: '18:00',
      commuteMinutes: 30,
      sleepStart: '22:30',
      sleepEnd: '06:30',
      subjectsComfortable: ['Mathematics', 'English', 'Social Science'],
    },
    parentB: {
      enabled: true,
      label: 'Vikram (Office 9-6 BKC)',
      jobType: 'office_fixed',
      workDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      workStart: '09:00',
      workEnd: '18:00',
      commuteMinutes: 30,
      sleepStart: '23:00',
      sleepEnd: '06:30',
      subjectsComfortable: ['Mathematics', 'Science & Technology', 'Hindi / Marathi'],
    },
    helpers: [
      {
        id: 'h-office-1',
        role: 'grandparent',
        label: 'Dadi (Grandmother)',
        days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
        startTime: '10:30',
        endTime: '13:00',
        subjectsSupported: ['Hindi / Marathi', 'English'],
      },
    ],
    childActivities: [
      {
        id: 'act-swim-1',
        title: 'Swimming Batch (Dadar)',
        days: ['Tue', 'Thu'],
        startTime: '17:00',
        endTime: '18:00',
      },
    ],
    targetNiosYear: 2032,
    budgetBand: 'mid',
    childAgeYears: 8,
  };
  const grid1 = buildSevenDayFifteenMinGrid(family1BothOffice);
  assert(grid1.Mon.length === 96, '7-day grid must have 96 15-minute slots per day');
  assertions.push(verifyHardRulesForFamily('1. Both Office 9-6', family1BothOffice, 'Kabir', '2018-05-10'));

  // ============================================================================
  // FAMILY 2: Both Hybrid IT (Age 6 · 5-7 Band: 1.5-2h, 70% parent-led, max 45m)
  // ============================================================================
  const family2BothHybridIT: QuizInput = {
    parentA: {
      enabled: true,
      label: 'Priya (Hybrid IT Powai)',
      jobType: 'hybrid_wfh',
      workDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      workStart: '10:30',
      workEnd: '18:30',
      commuteMinutes: 25,
      sleepStart: '23:00',
      sleepEnd: '06:30',
      subjectsComfortable: ['Mathematics', 'English', 'Art & Culture'],
    },
    parentB: {
      enabled: true,
      label: 'Siddharth (Hybrid IT Goregaon)',
      jobType: 'hybrid_wfh',
      workDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      workStart: '11:00',
      workEnd: '19:00',
      commuteMinutes: 25,
      sleepStart: '23:30',
      sleepEnd: '07:00',
      subjectsComfortable: ['Mathematics', 'Science & Technology', 'Data Entry / Coding'],
    },
    helpers: [
      {
        id: 'h-it-1',
        role: 'tutor',
        label: 'Phonics & Marathi Mentor',
        days: ['Mon', 'Wed', 'Fri'],
        startTime: '15:00',
        endTime: '16:30',
        subjectsSupported: ['Hindi / Marathi', 'English'],
      },
    ],
    childActivities: [],
    targetNiosYear: 2034,
    budgetBand: 'mid',
    childAgeYears: 6,
  };
  assertions.push(verifyHardRulesForFamily('2. Both Hybrid IT', family2BothHybridIT, 'Meera', '2020-03-15'));

  // ============================================================================
  // FAMILY 3: One US-Shift Parent (Overnight work 18:00-02:30, sleep 03:00-11:00)
  // ============================================================================
  const family3UsShift: QuizInput = {
    parentA: {
      enabled: true,
      label: 'Karan (US Shift 18:00-02:30)',
      jobType: 'shift',
      workDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      workStart: '18:00',
      workEnd: '02:30',
      commuteMinutes: 15,
      sleepStart: '03:00',
      sleepEnd: '11:00',
      subjectsComfortable: ['Mathematics', 'Science & Technology', 'Data Entry / Coding'],
    },
    parentB: {
      enabled: true,
      label: 'Anjali (Day Office 09:30-17:30)',
      jobType: 'office_fixed',
      workDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      workStart: '09:30',
      workEnd: '17:30',
      commuteMinutes: 30,
      sleepStart: '22:30',
      sleepEnd: '06:30',
      subjectsComfortable: ['English', 'Hindi / Marathi', 'Social Science'],
    },
    helpers: [],
    childActivities: [
      {
        id: 'act-skating-3',
        title: 'Roller Skating Club',
        days: ['Mon', 'Wed', 'Fri'],
        startTime: '17:30',
        endTime: '18:30',
      },
    ],
    targetNiosYear: 2030,
    budgetBand: 'mid',
    childAgeYears: 10,
  };
  assertions.push(verifyHardRulesForFamily('3. One US-Shift Parent', family3UsShift, 'Riaan', '2016-07-20'));

  // ============================================================================
  // FAMILY 4: Doctor Couple on Rotating Duty (Age 12 · 11-13 Band: 3-4h, 30% parent)
  // ============================================================================
  const family4DoctorCouple: QuizInput = {
    parentA: {
      enabled: true,
      label: 'Dr. Aditi (KEM Hospital Duty)',
      jobType: 'rotating_duty',
      workDays: ['Mon', 'Tue', 'Thu', 'Fri'],
      workStart: '08:30',
      workEnd: '17:00',
      commuteMinutes: 30,
      sleepStart: '22:30',
      sleepEnd: '06:00',
      subjectsComfortable: ['Science & Technology', 'English'],
    },
    parentB: {
      enabled: true,
      label: 'Dr. Sameer (Surgical Shift)',
      jobType: 'rotating_duty',
      workDays: ['Mon', 'Wed', 'Thu', 'Sat'],
      workStart: '10:00',
      workEnd: '19:00',
      commuteMinutes: 30,
      sleepStart: '23:00',
      sleepEnd: '06:30',
      subjectsComfortable: ['Mathematics', 'Science & Technology'],
    },
    helpers: [
      {
        id: 'h-doc-pod',
        role: 'pod',
        label: 'Matunga NIOS Study Pod',
        days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
        startTime: '10:30',
        endTime: '13:30',
        subjectsSupported: ['Mathematics', 'Social Science', 'Hindi / Marathi'],
      },
    ],
    childActivities: [],
    targetNiosYear: 2028,
    budgetBand: 'high',
    childAgeYears: 12,
  };
  assertions.push(verifyHardRulesForFamily('4. Doctor Couple Rotating Duty', family4DoctorCouple, 'Dev', '2014-02-11'));

  // ============================================================================
  // FAMILY 5: Self-Employed Parent (Age 15 · 14-16 Band: 4-5h, 15% parent-led)
  // ============================================================================
  const family5SelfEmployed: QuizInput = {
    parentA: {
      enabled: true,
      label: 'farah (Self-Employed Architect)',
      jobType: 'self_employed',
      workDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      workStart: '11:00',
      workEnd: '17:30',
      commuteMinutes: 15,
      sleepStart: '23:00',
      sleepEnd: '06:30',
      subjectsComfortable: ['Mathematics', 'English', 'Art & Culture', 'Business / Economics'],
    },
    parentB: {
      enabled: true,
      label: 'Imran (Senior Consultant)',
      jobType: 'hybrid_wfh',
      workDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      workStart: '10:00',
      workEnd: '18:30',
      commuteMinutes: 30,
      sleepStart: '23:00',
      sleepEnd: '06:30',
      subjectsComfortable: ['Science & Technology', 'Social Science', 'Data Entry / Coding'],
    },
    helpers: [
      {
        id: 'h-se-tutor',
        role: 'tutor',
        label: 'NIOS Class 10 Maths/Science Mentor',
        days: ['Tue', 'Thu'],
        startTime: '14:00',
        endTime: '16:00',
        subjectsSupported: ['Mathematics', 'Science & Technology'],
      },
    ],
    childActivities: [],
    targetNiosYear: 2027,
    budgetBand: 'mid',
    childAgeYears: 15,
  };
  assertions.push(verifyHardRulesForFamily('5. Self-Employed Parent', family5SelfEmployed, 'Zoya', '2011-09-05'));

  // ============================================================================
  // FAMILY 6: Single Parent (Age 9 · Under-10 45m block cap)
  // ============================================================================
  const family6SingleParent: QuizInput = {
    parentA: {
      enabled: true,
      label: 'kavita (Single Mother · Andheri)',
      jobType: 'hybrid_wfh',
      workDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      workStart: '10:00',
      workEnd: '18:00',
      commuteMinutes: 20,
      sleepStart: '22:45',
      sleepEnd: '06:15',
      subjectsComfortable: ['Mathematics', 'English', 'Hindi / Marathi', 'Social Science'],
    },
    parentB: {
      enabled: false,
      label: 'Not Applicable',
      jobType: 'not_working',
      workDays: [],
      workStart: '09:00',
      workEnd: '17:00',
      commuteMinutes: 0,
      sleepStart: '22:30',
      sleepEnd: '06:30',
      subjectsComfortable: [],
    },
    helpers: [
      {
        id: 'h-single-nani',
        role: 'grandparent',
        label: 'Nani (Grandmother)',
        days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
        startTime: '11:00',
        endTime: '14:00',
        subjectsSupported: ['Hindi / Marathi', 'English', 'Social Science'],
      },
    ],
    childActivities: [
      {
        id: 'act-music-6',
        title: 'Flute & Vocal Class',
        days: ['Sat'],
        startTime: '16:00',
        endTime: '17:00',
      },
    ],
    targetNiosYear: 2031,
    budgetBand: 'low',
    childAgeYears: 9,
  };
  assertions.push(verifyHardRulesForFamily('6. Single Parent', family6SingleParent, 'Ishaan', '2017-11-19'));

  // ============================================================================
  // Test 7: Verify Conflict Detection when a block is dragged into a work window
  // ============================================================================
  const eval6 = evaluateHomeschoolReadiness(family6SingleParent, 'Ishaan', '2017-11-19');
  const firstParentBlockIdx = eval6.weeklyTimetable.findIndex((b) => b.role === 'parent_a' && b.day === 'Mon');
  assert(firstParentBlockIdx >= 0, 'Should have a Monday Parent A block');
  const mutatedBlocks = eval6.weeklyTimetable.map((b, idx) =>
    idx === firstParentBlockIdx
      ? { ...b, start: '11:00', end: '11:45', startTime: '11:00', endTime: '11:45' } // Inside Kavita's 10:00-18:00 work shift!
      : b
  );
  const conflictCheck = validateTimetableRules(mutatedBlocks, family6SingleParent, 9);
  assert(
    conflictCheck.violations.length > 0 &&
      Boolean(conflictCheck.annotatedBlocks[firstParentBlockIdx].hasConflict),
    'Conflict validator must flag red conflict when Parent A block is dragged into work shift'
  );
  assertions.push('Conflict validator verified for drag-to-move red outline detection.');

  // ============================================================================
  // Test 8: Q10 Short Focus Sprints — every weekday academic block <= 30 min
  // ============================================================================
  const sprintInput: QuizInput = {
    ...family5SelfEmployed,
    learningRhythm: 'short_sprints',
    peakEnergyWindow: 'morning',
  };
  assertions.push(verifyHardRulesForFamily('8. Q10 Short Focus Sprints (Age 15)', sprintInput, 'Zoya', '2011-09-05'));
  const sprintEval = evaluateHomeschoolReadiness(sprintInput, 'Zoya', '2011-09-05');
  const weekdayAcademicSprints = sprintEval.weeklyTimetable.filter(
    (b) => b.day !== 'Sat' && b.day !== 'Sun' && (b.type === 'drill' || b.type === 'independent')
  );
  assert(weekdayAcademicSprints.length > 0, 'Short sprints must produce weekday academic blocks');
  for (const blk of weekdayAcademicSprints) {
    assert(
      blk.durationMinutes <= 30,
      `Short Focus Sprints expected <=30m block, got ${blk.durationMinutes}m (${blk.day} ${blk.subject})`
    );
  }
  assertions.push('Q10 Short Focus Sprints verified: all weekday academic blocks strictly <= 30 min.');

  // ============================================================================
  // Test 9: Q10 Project & Weekend-Heavy — lighter weekdays + expanded weekend projects
  // ============================================================================
  const steadyEval6 = evaluateHomeschoolReadiness(
    { ...family6SingleParent, learningRhythm: 'steady_daily', peakEnergyWindow: 'morning' },
    'Ishaan',
    '2017-11-19'
  );
  const weekendHeavyInput: QuizInput = {
    ...family6SingleParent,
    learningRhythm: 'project_weekend',
    peakEnergyWindow: 'morning',
  };
  assertions.push(verifyHardRulesForFamily('9. Q10 Project & Weekend-Heavy (Single Parent)', weekendHeavyInput, 'Ishaan', '2017-11-19'));
  const weekendHeavyEval = evaluateHomeschoolReadiness(weekendHeavyInput, 'Ishaan', '2017-11-19');
  const steadyWkndProjects = steadyEval6.weeklyTimetable.filter(
    (b) => (b.day === 'Sat' || b.day === 'Sun') && b.type === 'project'
  ).length;
  const heavyWkndProjects = weekendHeavyEval.weeklyTimetable.filter(
    (b) => (b.day === 'Sat' || b.day === 'Sun') && b.type === 'project'
  ).length;
  assert(
    heavyWkndProjects > steadyWkndProjects,
    `Project & Weekend-Heavy should schedule more weekend projects than Steady Daily (${heavyWkndProjects} vs ${steadyWkndProjects})`
  );
  assertions.push(
    `Q10 Project & Weekend-Heavy verified: ${heavyWkndProjects} weekend project blocks (vs ${steadyWkndProjects} in steady daily) with 0 violations.`
  );

  // ============================================================================
  // Test 10: Q10 Peak Energy Windows (Afternoon & Evening) across all family types
  // ============================================================================
  const eveningOfficeInput: QuizInput = {
    ...family1BothOffice,
    learningRhythm: 'steady_daily',
    peakEnergyWindow: 'evening',
  };
  assertions.push(verifyHardRulesForFamily('10A. Q10 Evening Peak (Both Office 9-6)', eveningOfficeInput, 'Kabir', '2018-05-10'));
  const eveningEval = evaluateHomeschoolReadiness(eveningOfficeInput, 'Kabir', '2018-05-10');
  const monEveningMath = eveningEval.weeklyTimetable.find(
    (b) => b.day === 'Mon' && b.type === 'drill' && b.subject.toLowerCase().includes('math')
  );
  assert(
    Boolean(monEveningMath && timeToMinutes(monEveningMath.start) >= 16 * 60 + 30),
    `Evening Peak should prioritize Monday Mathematics in evening window (>=16:30), got ${monEveningMath?.start || 'none'}`
  );

  const afternoonUsShiftInput: QuizInput = {
    ...family3UsShift,
    learningRhythm: 'short_sprints',
    peakEnergyWindow: 'afternoon',
  };
  assertions.push(verifyHardRulesForFamily('10B. Q10 Afternoon Peak + Short Sprints (US Shift)', afternoonUsShiftInput, 'Riaan', '2016-07-20'));
  const afternoonEval = evaluateHomeschoolReadiness(afternoonUsShiftInput, 'Riaan', '2016-07-20');
  const monAfternoonMath = afternoonEval.weeklyTimetable.find(
    (b) => b.day === 'Mon' && b.type === 'drill' && b.subject.toLowerCase().includes('math')
  );
  assert(
    Boolean(
      monAfternoonMath &&
        timeToMinutes(monAfternoonMath.start) >= 12 * 60 &&
        timeToMinutes(monAfternoonMath.start) < 16 * 60 + 30
    ),
    `Afternoon Peak should prioritize Monday Mathematics in 12:00-16:30 when a parent is free, got ${monAfternoonMath?.start || 'none'}`
  );
  assertions.push('Q10 Peak Energy Windows (Afternoon & Evening) verified: core Maths prioritized inside peak window with 0 interlock.');

  // ============================================================================
  // Test 11: Exhaustive 54-combination Matrix (6 families x 3 rhythms x 3 peaks)
  // ============================================================================
  const allFamilies: Array<{ label: string; input: QuizInput; child: string; dob: string }> = [
    { label: 'Office 9-6', input: family1BothOffice, child: 'Kabir', dob: '2018-05-10' },
    { label: 'Hybrid IT', input: family2BothHybridIT, child: 'Meera', dob: '2020-03-15' },
    { label: 'US-Shift', input: family3UsShift, child: 'Riaan', dob: '2016-07-20' },
    { label: 'Doctor Duty', input: family4DoctorCouple, child: 'Dev', dob: '2014-02-11' },
    { label: 'Self-Employed', input: family5SelfEmployed, child: 'Zoya', dob: '2011-09-05' },
    { label: 'Single Parent', input: family6SingleParent, child: 'Ishaan', dob: '2017-11-19' },
  ];
  const allRhythms = ['steady_daily', 'short_sprints', 'project_weekend'] as const;
  const allPeaks = ['morning', 'afternoon', 'evening'] as const;
  let matrixCount = 0;
  for (const fam of allFamilies) {
    for (const rhythm of allRhythms) {
      for (const peak of allPeaks) {
        matrixCount++;
        const comboInput: QuizInput = {
          ...fam.input,
          learningRhythm: rhythm,
          peakEnergyWindow: peak,
        };
        verifyHardRulesForFamily(
          `Matrix[${fam.label}/${rhythm}/${peak}]`,
          comboInput,
          fam.child,
          fam.dob
        );
        if (rhythm === 'short_sprints') {
          const comboEval = evaluateHomeschoolReadiness(comboInput, fam.child, fam.dob);
          const over30 = comboEval.weeklyTimetable.filter(
            (b) =>
              b.day !== 'Sat' &&
              b.day !== 'Sun' &&
              (b.type === 'drill' || b.type === 'independent') &&
              b.durationMinutes > 30
          );
          assert(
            over30.length === 0,
            `Matrix[${fam.label}/${rhythm}/${peak}] had weekday academic blocks > 30m: ${over30.map((b) => `${b.day} ${b.subject} (${b.durationMinutes}m)`).join(', ')}`
          );
        }
      }
    }
  }
  assertions.push(`Q10 Exhaustive Matrix verified: all ${matrixCount} (6 families × 3 rhythms × 3 peaks) combinations passed with 0 rule violations.`);

  return { passed: assertions.length, assertions };
}

// Allow direct CLI execution via `npx tsx src/engine/timetableEngine.test.ts`
const isDirectRun =
  typeof process !== 'undefined' &&
  process.argv &&
  process.argv[1] &&
  process.argv[1].includes('timetableEngine.test');

if (isDirectRun) {
  const res = runTimetableEngineTests();
  console.log(`\n✅ All ${res.passed} test suites passed:\n`);
  for (const line of res.assertions) {
    console.log(`  • ${line}`);
  }
}
