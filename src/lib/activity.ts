import { addDoc, collection } from 'firebase/firestore';
import { db } from './firebase';
import type { ActivityEvent, ActivityType } from './types';

export type { ActivityEvent, ActivityType };

export interface PublicActivityInput {
  type: ActivityType;
  slug: string;
  path: string;
  ownerUid?: string;
  dayNumber?: number;
  /** True when the visitor saw the locked/early-unlock gate instead of content. */
  locked?: boolean;
  /** Creator preview dates should not pollute usage data. */
  preview?: boolean;
}

const SESSION_ID_KEY = 'cac:activitySessionId';

export function getOrCreateActivitySessionId(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null | undefined = defaultSessionStorage(),
): string {
  if (!storage) return 'anonymous';
  const existing = storage.getItem(SESSION_ID_KEY);
  if (existing) return existing;
  const id =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  storage.setItem(SESSION_ID_KEY, id);
  return id;
}

export function activityDedupeKey(input: PublicActivityInput): string {
  const day = input.dayNumber ?? '';
  const locked = input.locked ? '1' : '0';
  return `cac:activity:${input.type}:${input.slug}:${day}:${locked}`;
}

export function shouldRecordPublicActivity(input: PublicActivityInput): boolean {
  if (input.preview) return false;
  const slug = input.slug.trim();
  if (!slug) return false;
  if (input.type !== 'calendar_view' && input.type !== 'day_view') return false;
  if (input.type === 'day_view' && (input.dayNumber == null || input.dayNumber < 1 || input.dayNumber > 25)) {
    return false;
  }
  return true;
}

export function buildActivityEvent(
  input: PublicActivityInput,
  at: string,
  sessionId: string,
): ActivityEvent {
  const event: ActivityEvent = {
    type: input.type,
    slug: input.slug.trim(),
    path: input.path,
    at,
    sessionId,
  };
  if (input.ownerUid) event.ownerUid = input.ownerUid;
  if (input.dayNumber != null) event.dayNumber = input.dayNumber;
  if (input.locked) event.locked = true;
  return event;
}

function defaultSessionStorage(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Best-effort public usage beacon. Never throws to callers.
 * Dedupes once per browser tab session per event key.
 */
export async function recordPublicActivity(input: PublicActivityInput): Promise<void> {
  if (!shouldRecordPublicActivity(input)) return;

  const storage = defaultSessionStorage();
  const dedupeKey = activityDedupeKey(input);
  try {
    if (storage?.getItem(dedupeKey)) return;
    storage?.setItem(dedupeKey, '1');
  } catch {
    // Continue without dedupe if storage is unavailable.
  }

  const event = buildActivityEvent(
    input,
    new Date().toISOString(),
    getOrCreateActivitySessionId(storage),
  );

  try {
    await addDoc(collection(db, 'activityEvents'), event);
  } catch {
    // Analytics must never break the public experience.
  }
}
