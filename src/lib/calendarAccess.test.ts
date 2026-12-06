import { describe, expect, it } from 'vitest';
import {
  canEditCalendar,
  isCalendarCollaborator,
  isCalendarOwner,
  mergeCalendarsBySlug,
} from './calendarAccess';
import type { Calendar } from './types';

function cal(overrides: Partial<Calendar> = {}): Calendar {
  return {
    slug: 'abc',
    ownerUid: 'owner1',
    title: 'Test',
    year: 2026,
    lockMode: 'open',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    ...overrides,
  };
}

describe('calendarAccess', () => {
  it('identifies owner and collaborator edit access', () => {
    const calendar = cal({ collaboratorUids: ['friend1'] });
    expect(isCalendarOwner(calendar, 'owner1')).toBe(true);
    expect(isCalendarCollaborator(calendar, 'friend1')).toBe(true);
    expect(canEditCalendar(calendar, 'friend1')).toBe(true);
    expect(canEditCalendar(calendar, 'stranger')).toBe(false);
  });

  it('merges owned and shared calendars without duplicates', () => {
    const owned = [cal({ slug: 'a', updatedAt: '2026-01-03T00:00:00.000Z' })];
    const shared = [
      cal({ slug: 'b', ownerUid: 'other', collaboratorUids: ['owner1'], updatedAt: '2026-01-04T00:00:00.000Z' }),
      cal({ slug: 'a', ownerUid: 'other', updatedAt: '2026-01-01T00:00:00.000Z' }),
    ];
    const merged = mergeCalendarsBySlug(owned, shared);
    expect(merged.map((c) => c.slug)).toEqual(['b', 'a']);
  });
});