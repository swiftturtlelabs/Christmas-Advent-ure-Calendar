import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { PhoneFrame } from '../components/PhoneFrame';
import { FitText } from '../components/FitText';
import { Snowfall } from '../components/Snowfall';
import { recordPublicActivity } from '../lib/activity';
import { getAppNow } from '../lib/appDate';
import { getDayByToken } from '../lib/calendarService';
import { calendarHasEarlyUnlock, calendarLocksFutureDates } from '../lib/calendarLock';
import {
  DEFAULT_CHRISTMAS_DAY_TITLE,
  displayChristmasMessage,
  isChristmasDay,
  withNoRedirect25,
} from '../lib/christmasDay';
import { christmasCountdownLabel, isDayUnlocked } from '../lib/dateLock';
import { parsePreviewDate, withPreviewDate } from '../lib/previewDate';
import type { Calendar, DayContent } from '../lib/types';

function framed(children: ReactNode) {
  return <PhoneFrame>{children}</PhoneFrame>;
}

export function PublicDayPage() {
  const { token } = useParams<{ token: string }>();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const previewDate = parsePreviewDate(`?${searchParams.toString()}`);
  const [calendar, setCalendar] = useState<Calendar | null>(null);
  const [day, setDay] = useState<DayContent | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    (async () => {
      const result = await getDayByToken(token);
      if (result) {
        setCalendar(result.calendar);
        setDay(result.day);
      }
      setLoading(false);
    })();
  }, [token]);

  useEffect(() => {
    if (!calendar || !day || !token) return;

    const christmas = isChristmasDay(day.dayNumber);
    const lockFutureDates = calendarLocksFutureDates(calendar);
    const unlocked = isDayUnlocked(day.dayNumber, getAppNow(previewDate), calendar.year);
    const earlyUnlocked = (location.state as { riddleUnlocked?: boolean } | null)?.riddleUnlocked === true;
    const canView =
      christmas ||
      !lockFutureDates ||
      unlocked ||
      (calendarHasEarlyUnlock(calendar) && earlyUnlocked);

    void recordPublicActivity({
      type: 'day_view',
      slug: calendar.slug,
      dayNumber: day.dayNumber,
      path: `/d/${token}`,
      ownerUid: calendar.ownerUid,
      locked: !canView,
      preview: Boolean(previewDate),
    });
  }, [calendar, day, token, previewDate, location.state]);

  if (loading) {
    return framed(<div className="page loading public">Loading adventure…</div>);
  }

  if (!calendar || !day) {
    return framed(<div className="page public">Adventure not found.</div>);
  }

  const christmas = isChristmasDay(day.dayNumber);
  const lockFutureDates = calendarLocksFutureDates(calendar);
  const unlocked = isDayUnlocked(day.dayNumber, getAppNow(previewDate), calendar.year);
  const earlyUnlocked = (location.state as { riddleUnlocked?: boolean } | null)?.riddleUnlocked === true;
  // Day 25 never honors calendar date-lock / early-unlock gates.
  const canView =
    christmas ||
    !lockFutureDates ||
    unlocked ||
    (calendarHasEarlyUnlock(calendar) && earlyUnlocked);
  const calendarPath = withPreviewDate(
    christmas ? withNoRedirect25(`/c/${calendar.slug}`) : `/c/${calendar.slug}`,
    previewDate,
  );
  const countdownLabel = christmasCountdownLabel(getAppNow(previewDate), calendar.year);

  if (!canView) {
    return framed(
      <div className="page public-day locked-view">
        <Snowfall />
        <div className="card day-card">
          <h1>Day {day.dayNumber}</h1>
          <p>Not yet! This adventure opens on December {day.dayNumber}.</p>
          <Link to={calendarPath}>← Back to calendar</Link>
        </div>
      </div>,
    );
  }

  if (christmas) {
    return framed(
      <div className="page public-day public-day--christmas">
        <Snowfall />
        <div className="christmas-day-scene card">
          <p className="day-countdown">{countdownLabel}</p>
          <p className="christmas-day-number" aria-hidden="true">
            #25
          </p>
          <h1>{day.title || DEFAULT_CHRISTMAS_DAY_TITLE}</h1>
          <FitText
            containerClassName="christmas-day-message-zone"
            className="christmas-day-message"
            text={displayChristmasMessage(day.message)}
          />
          {day.imageUrl && <img className="day-custom-image" src={day.imageUrl} alt="" />}
        </div>
        <p className="back-link">
          <Link to={calendarPath}>← Back to the 24-day calendar</Link>
        </p>
      </div>,
    );
  }

  return framed(
    <div className="page public-day">
      <Snowfall />
      <div className="day-scene card">
        <img
          className="tree-image"
          src="/tree.jpg"
          alt="Christmas tree"
          onError={(e) => {
            (e.target as HTMLImageElement).style.display = 'none';
          }}
        />
        <div className="day-overlay">
          <div className="day-overlay-top">
            <p className="day-countdown">{countdownLabel}</p>
            <h1>{day.title || `Day ${day.dayNumber}`}</h1>
          </div>
          <FitText
            containerClassName="day-message-zone"
            className="day-message"
            text={day.message || 'Your adventure awaits!'}
          />
          {day.imageUrl && <img className="day-custom-image" src={day.imageUrl} alt="" />}
        </div>
      </div>
      <p className="back-link">
        <Link to={calendarPath}>← Back to all days</Link>
      </p>
    </div>,
  );
}
