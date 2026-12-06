import { describe, expect, it } from 'vitest';
import {
  activityDedupeKey,
  buildActivityEvent,
  getOrCreateActivitySessionId,
  shouldRecordPublicActivity,
} from './activity';

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const map = new Map(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (index) => [...map.keys()][index] ?? null,
    removeItem: (key) => {
      map.delete(key);
    },
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

describe('shouldRecordPublicActivity', () => {
  it('skips preview traffic and invalid payloads', () => {
    expect(
      shouldRecordPublicActivity({
        type: 'calendar_view',
        slug: 'abc',
        path: '/c/abc',
        preview: true,
      }),
    ).toBe(false);
    expect(
      shouldRecordPublicActivity({
        type: 'calendar_view',
        slug: '  ',
        path: '/c/x',
      }),
    ).toBe(false);
    expect(
      shouldRecordPublicActivity({
        type: 'day_view',
        slug: 'abc',
        path: '/d/tok',
      }),
    ).toBe(false);
  });

  it('accepts calendar and day views', () => {
    expect(
      shouldRecordPublicActivity({
        type: 'calendar_view',
        slug: 'abc',
        path: '/c/abc',
      }),
    ).toBe(true);
    expect(
      shouldRecordPublicActivity({
        type: 'day_view',
        slug: 'abc',
        path: '/d/tok',
        dayNumber: 5,
      }),
    ).toBe(true);
  });
});

describe('activity helpers', () => {
  it('builds a stable dedupe key and event payload', () => {
    expect(
      activityDedupeKey({
        type: 'day_view',
        slug: 'abc',
        path: '/d/t',
        dayNumber: 3,
        locked: true,
      }),
    ).toBe('cac:activity:day_view:abc:3:1');

    expect(
      buildActivityEvent(
        {
          type: 'day_view',
          slug: ' abc ',
          path: '/d/t',
          dayNumber: 25,
          ownerUid: 'uid1',
          locked: true,
        },
        '2026-12-06T00:00:00.000Z',
        'sess',
      ),
    ).toEqual({
      type: 'day_view',
      slug: 'abc',
      path: '/d/t',
      dayNumber: 25,
      ownerUid: 'uid1',
      locked: true,
      at: '2026-12-06T00:00:00.000Z',
      sessionId: 'sess',
    });
  });

  it('reuses a session id from storage', () => {
    const storage = memoryStorage({ 'cac:activitySessionId': 'fixed-session' });
    expect(getOrCreateActivitySessionId(storage)).toBe('fixed-session');
    expect(getOrCreateActivitySessionId(storage)).toBe('fixed-session');
  });
});
