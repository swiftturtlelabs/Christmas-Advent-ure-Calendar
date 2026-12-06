import { ADVENT_DAY_COUNT, isAdventDay } from './christmasDay';
import type { DayContent } from './types';

export function isDaySetup(day: { title?: string; message?: string }): boolean {
  return Boolean(day.title?.trim() && day.message?.trim());
}

export function getSetupProgress(days: DayContent[]) {
  const advent = days.filter((day) => isAdventDay(day.dayNumber));
  const setupCount = advent.filter(isDaySetup).length;
  const percent = Math.round((setupCount / ADVENT_DAY_COUNT) * 100);
  return { setupCount, total: ADVENT_DAY_COUNT, percent };
}

export function getSetupStatus(percent: number): 'not-started' | 'in-progress' | 'complete' {
  if (percent >= 100) return 'complete';
  if (percent > 0) return 'in-progress';
  return 'not-started';
}

export function getSetupStatusLabel(status: ReturnType<typeof getSetupStatus>): string {
  switch (status) {
    case 'complete':
      return 'Complete';
    case 'in-progress':
      return 'In progress';
    default:
      return 'Not started';
  }
}
