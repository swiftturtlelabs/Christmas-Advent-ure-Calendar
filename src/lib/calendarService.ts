import {
  arrayRemove,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type UpdateData,
} from 'firebase/firestore';
import { db } from './firebase';
import { canEditCalendar, isCalendarOwner, mergeCalendarsBySlug } from './calendarAccess';
import {
  ADVENT_DAY_COUNT,
  CHRISTMAS_DAY_NUMBER,
  DEFAULT_CHRISTMAS_DAY_MESSAGE,
  DEFAULT_CHRISTMAS_DAY_TITLE,
  LEGACY_DEFAULT_CHRISTMAS_DAY_MESSAGE,
  createChristmasDayContent,
} from './christmasDay';
import { generateSalt, hashAnswer } from './riddle';
import { generateSlug, generateToken } from './tokens';
import { STOCK_ADVENTURES } from './stockAdventures';
import type {
  Calendar,
  CalendarAdminConfig,
  CalendarInvite,
  CalendarSettingsPatch,
  DayContent,
  DayDraft,
  UserProfile,
} from './types';

function assertCanEdit(cal: Calendar | null, uid: string): Calendar {
  if (!cal || !canEditCalendar(cal, uid)) throw new Error('Not authorized');
  return cal;
}

function assertOwner(cal: Calendar | null, uid: string): Calendar {
  if (!cal || !isCalendarOwner(cal, uid)) throw new Error('Not authorized');
  return cal;
}

export async function ensureUserProfile(user: {
  uid: string;
  displayName: string | null;
  email: string | null;
}): Promise<UserProfile> {
  const ref = doc(db, 'users', user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) return snap.data() as UserProfile;

  const profile: UserProfile = {
    uid: user.uid,
    displayName: user.displayName ?? 'Creator',
    email: user.email ?? '',
    createdAt: new Date().toISOString(),
  };
  await setDoc(ref, profile);
  return profile;
}

export async function listOwnedCalendars(uid: string): Promise<Calendar[]> {
  const q = query(collection(db, 'calendars'), where('ownerUid', '==', uid));
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as Calendar);
}

export async function listSharedCalendars(uid: string): Promise<Calendar[]> {
  const q = query(collection(db, 'calendars'), where('collaboratorUids', 'array-contains', uid));
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as Calendar);
}

export async function listCalendars(uid: string): Promise<Calendar[]> {
  const [owned, shared] = await Promise.all([listOwnedCalendars(uid), listSharedCalendars(uid)]);
  return mergeCalendarsBySlug(owned, shared);
}

export async function createCalendar(ownerUid: string, title: string, year: number): Promise<Calendar> {
  const slug = generateSlug();
  const now = new Date().toISOString();
  const calendar: Calendar = {
    slug,
    ownerUid,
    title,
    year,
    lockMode: 'open',
    createdAt: now,
    updatedAt: now,
  };

  // The calendar document must be committed before its days/dayLinks so the
  // Firestore ownership rules (which look up the parent calendar's ownerUid)
  // can validate the child writes.
  await setDoc(doc(db, 'calendars', slug), calendar);

  const batch = writeBatch(db);
  for (let dayNumber = 1; dayNumber <= ADVENT_DAY_COUNT; dayNumber += 1) {
    const token = generateToken();
    const day: DayContent = {
      dayNumber,
      title: `Day ${dayNumber}`,
      message: '',
      token,
      updatedAt: now,
    };
    batch.set(doc(db, 'calendars', slug, 'days', String(dayNumber)), day);
    batch.set(doc(db, 'dayLinks', token), { slug, dayNumber });
  }

  const christmasToken = generateToken();
  const christmasDay = createChristmasDayContent(christmasToken, now);
  batch.set(doc(db, 'calendars', slug, 'days', String(CHRISTMAS_DAY_NUMBER)), christmasDay);
  batch.set(doc(db, 'dayLinks', christmasToken), { slug, dayNumber: CHRISTMAS_DAY_NUMBER });

  await batch.commit();
  return calendar;
}

export async function deleteCalendar(slug: string, ownerUid: string): Promise<void> {
  const calRef = doc(db, 'calendars', slug);
  const calSnap = await getDoc(calRef);
  if (!calSnap.exists()) return;
  const cal = calSnap.data() as Calendar;
  assertOwner(cal, ownerUid);

  const daysSnap = await getDocs(collection(db, 'calendars', slug, 'days'));
  const batch = writeBatch(db);
  daysSnap.docs.forEach((d) => {
    const day = d.data() as DayContent;
    batch.delete(doc(db, 'dayLinks', day.token));
    batch.delete(d.ref);
  });
  if (cal.inviteToken) {
    batch.delete(doc(db, 'calendarInvites', cal.inviteToken));
  }
  batch.delete(calRef);
  await batch.commit();
}

export async function getCalendar(slug: string): Promise<Calendar | null> {
  const snap = await getDoc(doc(db, 'calendars', slug));
  return snap.exists() ? (snap.data() as Calendar) : null;
}

export async function getDays(slug: string): Promise<DayContent[]> {
  const snap = await getDocs(collection(db, 'calendars', slug, 'days'));
  return snap.docs
    .map((d) => d.data() as DayContent)
    .sort((a, b) => a.dayNumber - b.dayNumber);
}

/** Adds the default Christmas Day page for calendars created before Day 25 existed. */
export async function ensureChristmasDay(slug: string, editorUid: string): Promise<DayContent> {
  const cal = await getCalendar(slug);
  assertCanEdit(cal, editorUid);

  const dayRef = doc(db, 'calendars', slug, 'days', String(CHRISTMAS_DAY_NUMBER));
  const existing = await getDoc(dayRef);
  if (existing.exists()) {
    const day = existing.data() as DayContent;
    if (
      day.title === DEFAULT_CHRISTMAS_DAY_TITLE &&
      day.message === LEGACY_DEFAULT_CHRISTMAS_DAY_MESSAGE
    ) {
      const updated = {
        ...day,
        message: DEFAULT_CHRISTMAS_DAY_MESSAGE,
        updatedAt: new Date().toISOString(),
      };
      await setDoc(dayRef, updated, { merge: true });
      return updated;
    }
    return day;
  }

  const now = new Date().toISOString();
  const token = generateToken();
  const day = createChristmasDayContent(token, now);
  await setDoc(dayRef, day);
  await setDoc(doc(db, 'dayLinks', token), { slug, dayNumber: CHRISTMAS_DAY_NUMBER });
  return day;
}

export async function getDayByToken(token: string): Promise<{ calendar: Calendar; day: DayContent } | null> {
  const linkSnap = await getDoc(doc(db, 'dayLinks', token));
  if (!linkSnap.exists()) return null;
  const { slug, dayNumber } = linkSnap.data() as { slug: string; dayNumber: number };
  const [calendar, daySnap] = await Promise.all([
    getCalendar(slug),
    getDoc(doc(db, 'calendars', slug, 'days', String(dayNumber))),
  ]);
  if (!calendar || !daySnap.exists()) return null;
  return { calendar, day: daySnap.data() as DayContent };
}

export async function saveDay(
  slug: string,
  editorUid: string,
  dayNumber: number,
  draft: DayDraft,
): Promise<void> {
  const cal = await getCalendar(slug);
  assertCanEdit(cal, editorUid);

  const dayRef = doc(db, 'calendars', slug, 'days', String(dayNumber));
  const existing = (await getDoc(dayRef)).data() as DayContent | undefined;
  const token = existing?.token ?? generateToken();

  // Firestore rejects `undefined` field values, so optional fields are either
  // set to a real value or removed with deleteField() — never undefined.
  const updated: UpdateData<DayContent> = {
    dayNumber,
    title: draft.title,
    message: draft.message,
    token,
    updatedAt: new Date().toISOString(),
  };

  const sourceStockId = draft.sourceStockId?.trim();
  if (sourceStockId) {
    updated.sourceStockId = sourceStockId;
  } else if (existing?.sourceStockId) {
    updated.sourceStockId = deleteField();
  }

  await setDoc(dayRef, updated, { merge: true });

  // Days created outside createCalendar still need a QR lookup entry.
  if (!existing?.token) {
    await setDoc(doc(db, 'dayLinks', token), { slug, dayNumber });
  }
}

export async function importDayRows(
  slug: string,
  editorUid: string,
  rows: { dayNumber: number; title: string; message: string }[],
): Promise<void> {
  for (const row of rows) {
    await saveDay(slug, editorUid, row.dayNumber, {
      title: row.title,
      message: row.message,
    });
  }
}

export async function seedStockAdventuresIfEmpty(): Promise<void> {
  const col = collection(db, 'stockAdventures');
  const snap = await getDocs(col);
  if (!snap.empty) return;

  const batch = writeBatch(db);
  STOCK_ADVENTURES.forEach((s) => {
    batch.set(doc(db, 'stockAdventures', s.id), s);
  });
  await batch.commit();
}

export async function listStockAdventures() {
  const snap = await getDocs(collection(db, 'stockAdventures'));
  if (snap.empty) return STOCK_ADVENTURES;
  return snap.docs.map((d) => d.data() as DocumentData) as typeof STOCK_ADVENTURES;
}

export async function updateCalendarTitle(slug: string, editorUid: string, title: string): Promise<void> {
  const cal = await getCalendar(slug);
  assertCanEdit(cal, editorUid);
  await setDoc(doc(db, 'calendars', slug), { title, updatedAt: new Date().toISOString() }, { merge: true });
}

export async function getCalendarAdminConfig(
  slug: string,
  editorUid: string,
): Promise<CalendarAdminConfig | null> {
  const cal = await getCalendar(slug);
  assertCanEdit(cal, editorUid);

  const snap = await getDoc(doc(db, 'calendars', slug, 'adminConfig', 'lock'));
  return snap.exists() ? (snap.data() as CalendarAdminConfig) : null;
}

export async function updateCalendarSettings(
  slug: string,
  editorUid: string,
  patch: CalendarSettingsPatch,
): Promise<void> {
  const cal = await getCalendar(slug);
  assertCanEdit(cal, editorUid);

  const updated: UpdateData<Calendar> = {
    lockMode: patch.lockMode,
    updatedAt: new Date().toISOString(),
  };

  if (patch.unlockPrompt !== undefined) {
    const unlockPrompt = patch.unlockPrompt.trim();
    if (unlockPrompt) {
      updated.unlockPrompt = unlockPrompt;
    } else {
      updated.unlockPrompt = deleteField();
    }
  }

  if (patch.unlockAnswer?.trim()) {
    const unlockAnswerSalt = generateSalt();
    updated.unlockAnswerSalt = unlockAnswerSalt;
    updated.unlockAnswerHash = await hashAnswer(patch.unlockAnswer, unlockAnswerSalt);
    await setDoc(
      doc(db, 'calendars', slug, 'adminConfig', 'lock'),
      { unlockCode: patch.unlockAnswer.trim() },
      { merge: true },
    );
  }

  if (patch.showYear !== undefined) {
    if (patch.showYear) {
      updated.showYear = true;
    } else {
      updated.showYear = deleteField();
    }
  }

  await setDoc(doc(db, 'calendars', slug), updated, { merge: true });
}

export async function getCalendarInvite(token: string): Promise<CalendarInvite | null> {
  const snap = await getDoc(doc(db, 'calendarInvites', token));
  if (!snap.exists()) return null;
  const invite = snap.data() as CalendarInvite;
  if (invite.revoked) return null;
  return invite;
}

export async function createOrRegenerateInvite(slug: string, ownerUid: string): Promise<string> {
  const cal = await getCalendar(slug);
  assertOwner(cal, ownerUid);

  const now = new Date().toISOString();
  const token = generateToken();
  const batch = writeBatch(db);

  if (cal!.inviteToken) {
    batch.set(
      doc(db, 'calendarInvites', cal!.inviteToken),
      { revoked: true },
      { merge: true },
    );
  }

  const invite: CalendarInvite = {
    slug,
    createdBy: ownerUid,
    createdAt: now,
    revoked: false,
  };
  batch.set(doc(db, 'calendarInvites', token), invite);
  batch.set(
    doc(db, 'calendars', slug),
    { inviteToken: token, updatedAt: now },
    { merge: true },
  );
  await batch.commit();
  return token;
}

export async function revokeInvite(slug: string, ownerUid: string): Promise<void> {
  const cal = await getCalendar(slug);
  assertOwner(cal, ownerUid);
  if (!cal!.inviteToken) return;

  const batch = writeBatch(db);
  batch.set(doc(db, 'calendarInvites', cal!.inviteToken), { revoked: true }, { merge: true });
  batch.set(
    doc(db, 'calendars', slug),
    { inviteToken: deleteField(), updatedAt: new Date().toISOString() },
    { merge: true },
  );
  await batch.commit();
}

export async function removeCollaborator(
  slug: string,
  ownerUid: string,
  collaboratorUid: string,
): Promise<void> {
  const cal = await getCalendar(slug);
  assertOwner(cal, ownerUid);

  const profiles = { ...(cal!.collaboratorProfiles ?? {}) };
  delete profiles[collaboratorUid];

  await updateDoc(doc(db, 'calendars', slug), {
    collaboratorUids: arrayRemove(collaboratorUid),
    collaboratorProfiles: profiles,
    updatedAt: new Date().toISOString(),
  });
}

export async function leaveCalendar(slug: string, uid: string): Promise<void> {
  const cal = await getCalendar(slug);
  if (!cal || !canEditCalendar(cal, uid) || isCalendarOwner(cal, uid)) {
    throw new Error('Not authorized');
  }

  const profiles = { ...(cal.collaboratorProfiles ?? {}) };
  delete profiles[uid];

  await updateDoc(doc(db, 'calendars', slug), {
    collaboratorUids: arrayRemove(uid),
    collaboratorProfiles: profiles,
    updatedAt: new Date().toISOString(),
  });
}
