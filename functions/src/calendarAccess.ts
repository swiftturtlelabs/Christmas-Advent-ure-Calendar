import type { CalendarRecord } from './calendarOps';

export const MAX_CALENDAR_COLLABORATORS = 5;

export function isCalendarOwner(calendar: CalendarRecord, uid: string): boolean {
  return calendar.ownerUid === uid;
}

export function isCalendarCollaborator(calendar: CalendarRecord, uid: string): boolean {
  return (calendar.collaboratorUids ?? []).includes(uid);
}

export function canEditCalendar(calendar: CalendarRecord, uid: string): boolean {
  return isCalendarOwner(calendar, uid) || isCalendarCollaborator(calendar, uid);
}