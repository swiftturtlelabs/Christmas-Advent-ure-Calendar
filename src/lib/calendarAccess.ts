import type { Calendar } from './types';

export const MAX_CALENDAR_COLLABORATORS = 5;

export function isCalendarOwner(calendar: Calendar, uid: string | null | undefined): boolean {
  return Boolean(uid && calendar.ownerUid === uid);
}

export function isCalendarCollaborator(calendar: Calendar, uid: string | null | undefined): boolean {
  if (!uid) return false;
  return (calendar.collaboratorUids ?? []).includes(uid);
}

export function canEditCalendar(calendar: Calendar, uid: string | null | undefined): boolean {
  return isCalendarOwner(calendar, uid) || isCalendarCollaborator(calendar, uid);
}

export function mergeCalendarsBySlug(...lists: Calendar[][]): Calendar[] {
  const bySlug = new Map<string, Calendar>();
  for (const list of lists) {
    for (const cal of list) {
      bySlug.set(cal.slug, cal);
    }
  }
  return [...bySlug.values()].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );
}

export function buildInviteUrl(token: string, origin = window.location.origin): string {
  return `${origin}/invite/${token}`;
}