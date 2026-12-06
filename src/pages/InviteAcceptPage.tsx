import { FirebaseError } from 'firebase/app';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getCalendar, getCalendarInvite } from '../lib/calendarService';
import { acceptCalendarInvite } from '../lib/inviteService';

type InviteStatus = 'loading' | 'ready' | 'invalid' | 'accepting' | 'done' | 'error';

function formatCallableError(err: unknown): string {
  if (err instanceof FirebaseError) {
    return err.message;
  }
  return err instanceof Error ? err.message : 'Something went wrong.';
}

export function InviteAcceptPage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { user, signIn, signingIn, authError, clearAuthError } = useAuth();
  const [calendarTitle, setCalendarTitle] = useState('');
  const [status, setStatus] = useState<InviteStatus>('loading');
  const [message, setMessage] = useState('');
  const acceptStarted = useRef(false);

  useEffect(() => {
    if (!token) {
      setStatus('invalid');
      return;
    }

    (async () => {
      const invite = await getCalendarInvite(token);
      if (!invite) {
        setStatus('invalid');
        return;
      }
      const calendar = await getCalendar(invite.slug);
      if (!calendar) {
        setStatus('invalid');
        return;
      }
      setCalendarTitle(calendar.title);
      setStatus('ready');
    })();
  }, [token]);

  useEffect(() => {
    if (!token || !user || status !== 'ready' || acceptStarted.current) return;
    acceptStarted.current = true;

    (async () => {
      setStatus('accepting');
      try {
        const { slug } = await acceptCalendarInvite(token);
        setStatus('done');
        navigate(`/app/c/${slug}/edit`, { replace: true });
      } catch (err) {
        setMessage(formatCallableError(err));
        setStatus('error');
        acceptStarted.current = false;
      }
    })();
  }, [token, user, status, navigate]);

  const handleSignIn = async () => {
    clearAuthError();
    await signIn();
  };

  if (!token) {
    return (
      <div className="page">
        <div className="card">
          <h1>Invalid invite</h1>
          <p className="muted">This invite link is missing a token.</p>
          <Link className="btn secondary" to="/">
            Go home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="card invite-card">
        <h1>Edit calendar together</h1>
        {status === 'loading' && <p>Loading invite…</p>}

        {status === 'invalid' && (
          <>
            <p className="muted">This invite link is invalid, expired, or sharing was turned off.</p>
            <Link className="btn secondary" to="/">
              Go home
            </Link>
          </>
        )}

        {(status === 'ready' || status === 'accepting') && !user && (
          <>
            <p>
              You have been invited to help edit <strong>{calendarTitle}</strong>. Sign in with Google to continue.
            </p>
            <button type="button" className="btn primary" onClick={handleSignIn} disabled={signingIn}>
              {signingIn ? 'Signing in…' : 'Sign in with Google'}
            </button>
            {authError && <p className="error">{authError}</p>}
          </>
        )}

        {(status === 'accepting' || status === 'done') && user && (
          <p>Accepting invite for <strong>{calendarTitle}</strong>…</p>
        )}

        {status === 'error' && (
          <>
            <p className="error">{message}</p>
            {user ? (
              <Link className="btn secondary" to="/app">
                Go to dashboard
              </Link>
            ) : (
              <button type="button" className="btn secondary" onClick={handleSignIn} disabled={signingIn}>
                Sign in again
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}