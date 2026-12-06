import type { Firestore } from 'firebase-admin/firestore';
import { FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { MAX_CALENDAR_COLLABORATORS } from './calendarAccess';

interface CalendarInviteRecord {
  slug: string;
  createdBy: string;
  createdAt: string;
  revoked?: boolean;
}

interface UserProfileRecord {
  displayName: string;
  email: string;
}

export function createAcceptCalendarInvite(db: Firestore) {
  return onCall({ region: 'us-central1', cors: true }, async (request) => {
    if (!request.auth?.uid) {
      throw new HttpsError('unauthenticated', 'Sign in to accept this invite.');
    }

    const token = typeof request.data?.token === 'string' ? request.data.token.trim() : '';
    if (!token) {
      throw new HttpsError('invalid-argument', 'Invite token is required.');
    }

    const uid = request.auth.uid;
    const inviteSnap = await db.doc(`calendarInvites/${token}`).get();
    if (!inviteSnap.exists) {
      throw new HttpsError('not-found', 'This invite link is invalid or has expired.');
    }

    const invite = inviteSnap.data() as CalendarInviteRecord;
    if (invite.revoked) {
      throw new HttpsError('failed-precondition', 'This invite link is no longer active.');
    }

    const calRef = db.doc(`calendars/${invite.slug}`);
    const calSnap = await calRef.get();
    if (!calSnap.exists) {
      throw new HttpsError('not-found', 'Calendar not found.');
    }

    const cal = calSnap.data() as {
      ownerUid: string;
      inviteToken?: string;
      collaboratorUids?: string[];
      collaboratorProfiles?: Record<string, UserProfileRecord>;
    };

    if (cal.inviteToken !== token) {
      throw new HttpsError('failed-precondition', 'This invite link is no longer active.');
    }

    if (cal.ownerUid === uid) {
      return { slug: invite.slug, alreadyMember: true };
    }

    const collaborators = cal.collaboratorUids ?? [];
    if (collaborators.includes(uid)) {
      return { slug: invite.slug, alreadyMember: true };
    }

    if (collaborators.length >= MAX_CALENDAR_COLLABORATORS) {
      throw new HttpsError(
        'resource-exhausted',
        `This calendar already has the maximum of ${MAX_CALENDAR_COLLABORATORS} collaborators.`,
      );
    }

    const userSnap = await db.doc(`users/${uid}`).get();
    const user = userSnap.exists
      ? (userSnap.data() as UserProfileRecord)
      : {
          displayName: request.auth.token.name ?? 'Creator',
          email: request.auth.token.email ?? '',
        };

    const profileKey = `collaboratorProfiles.${uid}`;
    await calRef.update({
      collaboratorUids: FieldValue.arrayUnion(uid),
      [profileKey]: {
        displayName: user.displayName,
        email: user.email,
      },
      updatedAt: new Date().toISOString(),
    });

    return { slug: invite.slug, alreadyMember: false };
  });
}