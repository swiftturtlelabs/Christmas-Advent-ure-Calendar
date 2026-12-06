import type { DayContent } from './types';

export const ADVENT_DAY_COUNT = 24;
export const CHRISTMAS_DAY_NUMBER = 25;
export const TOTAL_DAY_COUNT = CHRISTMAS_DAY_NUMBER;
export const NO_REDIRECT_25_PARAM = 'noredirect25';

export const DEFAULT_CHRISTMAS_DAY_TITLE = 'Merry Christmas!';
export const DEFAULT_CHRISTMAS_DAY_MESSAGE =
  'I hope your Christmas Season was filled with Joy and Adventure!';

/** Prior default copy — treated as unset so we can refresh to the new wording. */
export const LEGACY_DEFAULT_CHRISTMAS_DAY_MESSAGE =
  'I Hope your Christmas Season was with Joy and Adventure!';

export function isChristmasDay(dayNumber: number): boolean {
  return dayNumber === CHRISTMAS_DAY_NUMBER;
}

/** True only on Dec 25 of the calendar year (preview date aware via `now`). */
export function isChristmasDayDate(now: Date, year: number): boolean {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const christmas = new Date(year, 11, CHRISTMAS_DAY_NUMBER);
  return today.getTime() === christmas.getTime();
}

export function parseNoRedirect25(search: string): boolean {
  const value = new URLSearchParams(search).get(NO_REDIRECT_25_PARAM);
  return value === 'true' || value === '1';
}

export function withNoRedirect25(path: string): string {
  const [pathname, search = ''] = path.split('?');
  const params = new URLSearchParams(search);
  params.set(NO_REDIRECT_25_PARAM, 'true');
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export function isAdventDay(dayNumber: number): boolean {
  return dayNumber >= 1 && dayNumber <= ADVENT_DAY_COUNT;
}

export function isValidDayNumber(dayNumber: number): boolean {
  return Number.isInteger(dayNumber) && dayNumber >= 1 && dayNumber <= TOTAL_DAY_COUNT;
}

export function adventDays(days: DayContent[]): DayContent[] {
  return days.filter((day) => isAdventDay(day.dayNumber));
}

export function findChristmasDay(days: DayContent[]): DayContent | undefined {
  return days.find((day) => isChristmasDay(day.dayNumber));
}

export function createChristmasDayContent(token: string, updatedAt: string): DayContent {
  return {
    dayNumber: CHRISTMAS_DAY_NUMBER,
    title: DEFAULT_CHRISTMAS_DAY_TITLE,
    message: DEFAULT_CHRISTMAS_DAY_MESSAGE,
    token,
    updatedAt,
  };
}

export function displayChristmasMessage(message?: string): string {
  const trimmed = message?.trim() ?? '';
  if (!trimmed || trimmed === LEGACY_DEFAULT_CHRISTMAS_DAY_MESSAGE) {
    return DEFAULT_CHRISTMAS_DAY_MESSAGE;
  }
  return trimmed;
}

export function dayLabel(dayNumber: number): string {
  return isChristmasDay(dayNumber) ? 'Christmas Day' : `Day ${dayNumber}`;
}
