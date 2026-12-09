import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  countdownTo,
  isComingSoonActive,
  launchMonthLabel,
  parseComingSoonMode,
  parseLaunchDate,
} from './launch.ts';

describe('launch settings', () => {
  it('parses the launch day as midnight India time, defaulting to 1 March 2027', () => {
    assert.equal(parseLaunchDate('2027-03-15').toISOString(), '2027-03-14T18:30:00.000Z');
    assert.equal(parseLaunchDate(undefined).toISOString(), '2027-02-28T18:30:00.000Z');
    assert.equal(parseLaunchDate('March').toISOString(), '2027-02-28T18:30:00.000Z');
    assert.equal(launchMonthLabel(parseLaunchDate('2027-03-01')), 'March 2027');
  });

  it('shows the Coming soon page until launch unless switched on/off', () => {
    const launch = parseLaunchDate('2027-03-01');
    const before = new Date('2027-02-28T18:29:59Z');
    const after = new Date('2027-02-28T18:30:00Z');
    assert.equal(isComingSoonActive(before, launch, 'auto'), true);
    assert.equal(isComingSoonActive(after, launch, 'auto'), false);
    assert.equal(isComingSoonActive(after, launch, parseComingSoonMode('on')), true);
    assert.equal(isComingSoonActive(before, launch, parseComingSoonMode('OFF')), false);
    assert.equal(parseComingSoonMode('maybe'), 'auto');
  });

  it('counts down in days, hours, minutes and seconds', () => {
    const launch = parseLaunchDate('2027-03-01');
    const now = new Date(launch.getTime() - ((2 * 24 + 3) * 3600 + 4 * 60 + 5) * 1000);
    assert.deepEqual(countdownTo(launch, now), { days: 2, hours: 3, minutes: 4, seconds: 5, done: false });
    assert.deepEqual(countdownTo(launch, new Date(launch.getTime() + 1000)), {
      days: 0, hours: 0, minutes: 0, seconds: 0, done: true,
    });
  });
});
