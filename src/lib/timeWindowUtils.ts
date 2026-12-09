/**
 * Shared time-window formatting & duration helpers for flexible From / To
 * slot selection in Activity Provider Account and Tutor Account.
 */

export function time24ToMinutes(time24: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec((time24 || '').trim());
  if (!match) return -1;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (
    Number.isNaN(hours) ||
    Number.isNaN(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return -1;
  }
  return hours * 60 + minutes;
}

export function formatTime24To12(time24: string): string {
  const totalMins = time24ToMinutes(time24);
  if (totalMins < 0) return time24;
  const hours24 = Math.floor(totalMins / 60);
  const minutes = totalMins % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${String(hours12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${period}`;
}

export function formatTimeWindowRange(
  fromTime24: string,
  toTime24: string
): string {
  const fromMin = time24ToMinutes(fromTime24);
  const toMin = time24ToMinutes(toTime24);
  if (fromMin < 0 || toMin < 0) return '';
  return `${formatTime24To12(fromTime24)} – ${formatTime24To12(toTime24)}`;
}

export function formatDurationLabel(
  fromTime24: string,
  toTime24: string
): string | null {
  const fromMin = time24ToMinutes(fromTime24);
  const toMin = time24ToMinutes(toTime24);
  if (fromMin < 0 || toMin < 0 || toMin <= fromMin) return null;
  const diff = toMin - fromMin;
  const hrs = Math.floor(diff / 60);
  const mins = diff % 60;
  if (hrs > 0 && mins > 0) {
    return `${hrs} hr${hrs === 1 ? '' : 's'} ${mins} min`;
  }
  if (hrs > 0) {
    return `${hrs} hr${hrs === 1 ? '' : 's'}`;
  }
  return `${mins} min`;
}

export function deriveTutorTimingBucket(
  fromTime24: string,
  days: string[]
): 'Morning' | 'Afternoon' | 'Evening' | 'Weekend' {
  const isWeekendOnly =
    days.length > 0 && days.every((d) => d === 'Sat' || d === 'Sun');
  if (isWeekendOnly) return 'Weekend';
  const fromMin = time24ToMinutes(fromTime24);
  if (fromMin < 0) return 'Evening';
  const hour = Math.floor(fromMin / 60);
  if (hour < 12) return 'Morning';
  if (hour < 16) return 'Afternoon';
  return 'Evening';
}
