import { describe, expect, it } from 'vitest';
import {
  createChristmasDayContent,
  DEFAULT_CHRISTMAS_DAY_MESSAGE,
  DEFAULT_CHRISTMAS_DAY_TITLE,
  dayLabel,
  displayChristmasMessage,
  isAdventDay,
  isChristmasDay,
  isChristmasDayDate,
  isValidDayNumber,
  LEGACY_DEFAULT_CHRISTMAS_DAY_MESSAGE,
  parseNoRedirect25,
  withNoRedirect25,
} from './christmasDay';

describe('christmasDay', () => {
  it('identifies advent and Christmas day numbers', () => {
    expect(isAdventDay(1)).toBe(true);
    expect(isAdventDay(24)).toBe(true);
    expect(isAdventDay(25)).toBe(false);
    expect(isChristmasDay(25)).toBe(true);
    expect(isValidDayNumber(25)).toBe(true);
    expect(isValidDayNumber(26)).toBe(false);
  });

  it('builds default Christmas Day content', () => {
    const day = createChristmasDayContent('tok', '2026-01-01T00:00:00.000Z');
    expect(day).toEqual({
      dayNumber: 25,
      title: DEFAULT_CHRISTMAS_DAY_TITLE,
      message: DEFAULT_CHRISTMAS_DAY_MESSAGE,
      token: 'tok',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    expect(dayLabel(25)).toBe('Christmas Day');
    expect(dayLabel(3)).toBe('Day 3');
  });

  it('detects only December 25 of the calendar year', () => {
    expect(isChristmasDayDate(new Date(2026, 11, 25), 2026)).toBe(true);
    expect(isChristmasDayDate(new Date(2026, 11, 24), 2026)).toBe(false);
    expect(isChristmasDayDate(new Date(2026, 11, 26), 2026)).toBe(false);
    expect(isChristmasDayDate(new Date(2025, 11, 25), 2026)).toBe(false);
  });

  it('parses and appends noredirect25', () => {
    expect(parseNoRedirect25('noredirect25=true')).toBe(true);
    expect(parseNoRedirect25('noredirect25=1')).toBe(true);
    expect(parseNoRedirect25('noredirect25=false')).toBe(false);
    expect(withNoRedirect25('/c/abc')).toBe('/c/abc?noredirect25=true');
    expect(withNoRedirect25('/c/abc?previewDate=2026-12-25')).toBe(
      '/c/abc?previewDate=2026-12-25&noredirect25=true',
    );
  });

  it('upgrades legacy default Christmas copy for display', () => {
    expect(displayChristmasMessage(LEGACY_DEFAULT_CHRISTMAS_DAY_MESSAGE)).toBe(
      DEFAULT_CHRISTMAS_DAY_MESSAGE,
    );
    expect(displayChristmasMessage('Custom note')).toBe('Custom note');
  });
});
