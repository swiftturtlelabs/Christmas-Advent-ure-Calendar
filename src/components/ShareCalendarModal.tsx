import { useCallback, useEffect, useState } from 'react';
import {
  createOrRegenerateInvite,
  getCalendar,
  leaveCalendar,
  removeCollaborator,
  revokeInvite,
} from '../lib/calendarService';
import { buildInviteUrl, isCalendarOwner, MAX_CALENDAR_COLLABORATORS } from '../lib/calendarAccess';
import type { Calendar } from '../lib/types';

interface ShareCalendarModalProps {
  calendar: Calendar;
  currentUid: string;
  onClose: () => void;
  onCalendarChange: (calendar: Calendar) => void;
  onLeft?: () => void;
}

export function ShareCalendarModal({
  calendar: initialCalendar,
  currentUid,
  onClose,
  onCalendarChange,
  onLeft,
}: ShareCalendarModalProps) {
  const [calendar, setCalendar] = useState(initialCalendar);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const owner = isCalendarOwner(calendar, currentUid);
  const collaboratorUids = calendar.collaboratorUids ?? [];
  const profiles = calendar.collaboratorProfiles ?? {};
  const inviteUrl = calendar.inviteToken ? buildInviteUrl(calendar.inviteToken) : '';

  const refresh = useCallback(async () => {
    const fresh = await getCalendar(calendar.slug);
    if (fresh) {
      setCalendar(fresh);
      onCalendarChange(fresh);
    }
  }, [calendar.slug, onCalendarChange]);

  useEffect(() => {
    setCalendar(initialCalendar);
  }, [initialCalendar]);

  const setErr = (err: unknown) => {
    const detail = err instanceof Error ? err.message : 'Something went wrong.';
    setError(detail);
  };

  const handleCreateLink = async () => {
    setBusy(true);
    setError('');
    try {
      await createOrRegenerateInvite(calendar.slug, currentUid);
      await refresh();
    } catch (err) {
      setErr(err);
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    if (!confirm('Turn off sharing? The current invite link will stop working.')) return;
    setBusy(true);
    setError('');
    try {
      await revokeInvite(calendar.slug, currentUid);
      await refresh();
    } catch (err) {
      setErr(err);
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Could not copy link. Select and copy it manually.');
    }
  };

  const handleRemove = async (uid: string) => {
    if (!confirm('Remove this co-creator? They will lose edit access.')) return;
    setBusy(true);
    setError('');
    try {
      await removeCollaborator(calendar.slug, currentUid, uid);
      await refresh();
    } catch (err) {
      setErr(err);
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    if (!confirm('Leave this calendar? You will no longer be able to edit it.')) return;
    setBusy(true);
    setError('');
    try {
      await leaveCalendar(calendar.slug, currentUid);
      onLeft?.();
      onClose();
    } catch (err) {
      setErr(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-calendar-title"
      onClick={onClose}
    >
      <div className="modal card calendar-settings-modal" onClick={(e) => e.stopPropagation()}>
        <h2 id="share-calendar-title">Share editing access</h2>
        <p className="muted calendar-settings-intro">
          Invite someone to help edit <strong>{calendar.title}</strong>. They sign in with Google after opening the
          link.
        </p>

        {owner ? (
          <>
            <section className="calendar-settings-section">
              <h3 className="calendar-settings-section-title">Invite link</h3>
              {inviteUrl ? (
                <div className="share-invite-row">
                  <input className="share-invite-url" readOnly value={inviteUrl} aria-label="Invite link" />
                  <button type="button" className="btn secondary" onClick={handleCopy} disabled={busy}>
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              ) : (
                <p className="muted">No active invite link yet.</p>
              )}
              <div className="share-invite-actions">
                <button type="button" className="btn primary" onClick={handleCreateLink} disabled={busy}>
                  {inviteUrl ? 'Regenerate link' : 'Create invite link'}
                </button>
                {inviteUrl && (
                  <button type="button" className="btn secondary" onClick={handleRevoke} disabled={busy}>
                    Turn off sharing
                  </button>
                )}
              </div>
              <p className="muted calendar-settings-hint">
                Anyone with the link can join as an editor (up to {MAX_CALENDAR_COLLABORATORS} co-creators). Regenerating
                invalidates the previous link.
              </p>
            </section>

            <section className="calendar-settings-section">
              <h3 className="calendar-settings-section-title">People with access</h3>
              <ul className="share-people-list">
                <li>
                  <span>
                    <strong>You</strong> <span className="muted">· Owner</span>
                  </span>
                </li>
                {collaboratorUids.map((uid) => {
                  const profile = profiles[uid];
                  return (
                    <li key={uid} className="share-people-row">
                      <span>
                        <strong>{profile?.displayName ?? 'Co-creator'}</strong>
                        {profile?.email ? <span className="muted"> · {profile.email}</span> : null}
                      </span>
                      <button
                        type="button"
                        className="btn linkish"
                        onClick={() => handleRemove(uid)}
                        disabled={busy}
                      >
                        Remove
                      </button>
                    </li>
                  );
                })}
                {collaboratorUids.length === 0 && (
                  <li className="muted">No co-creators yet. Send them the invite link.</li>
                )}
              </ul>
            </section>
          </>
        ) : (
          <section className="calendar-settings-section">
            <p className="muted">You are editing this calendar as a co-creator.</p>
            <button type="button" className="btn danger" onClick={handleLeave} disabled={busy}>
              Leave calendar
            </button>
          </section>
        )}

        {error && <p className="error">{error}</p>}

        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose} disabled={busy}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}