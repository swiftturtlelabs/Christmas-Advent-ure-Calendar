import { getFunctions, httpsCallable } from 'firebase/functions';
import { app } from './firebase';

const functions = getFunctions(app, 'us-central1');

export async function acceptCalendarInvite(inviteToken: string): Promise<{ slug: string }> {
  const call = httpsCallable<{ token: string }, { slug: string }>(functions, 'acceptCalendarInvite');
  const result = await call({ token: inviteToken });
  return result.data;
}