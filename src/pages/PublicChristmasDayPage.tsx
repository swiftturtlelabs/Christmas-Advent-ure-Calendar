import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { FitText } from '../components/FitText';
import { PhoneFrame } from '../components/PhoneFrame';
import { Snowfall } from '../components/Snowfall';
import { getAppNow } from '../lib/appDate';
import { getCalendar, getDays } from '../lib/calendarService';
import { calendarHasEarlyUnlock, calendarLocksFutureDates } from '../lib/calendarLock';
import {
  CHRISTMAS_DAY_NUMBER,
  DEFAULT_CHRISTMAS_DAY_MESSAGE,
  DEFAULT_CHRISTMAS_DAY_TITLE,
  findChristmasDay,
  withNoRedirect25,
} from '../lib/christmasDay';
import { christmasCountdownLabel, isDayUnlocked } from '../lib/dateLock';
import { parsePreviewDate, withPreviewDate } from '../lib/previewDate';
import type { Calendar, DayContent } from '../lib/types';

function framed(children: ReactNode) {
  return <PhoneFrame>{children}</PhoneFrame>;
}

function defaultChristmasDay(): DayContent {
  return {
    dayNumber: CHRISTMAS_DAY_NUMBER,
    title: DEFAULT_CHRISTMAS_DAY_TITLE,
    message: DEFAULT_CHRISTMAS_DAY_MESSAGE,
    token: '',
    updatedAt: '',
  };
}

export function PublicChristmasDayPage() {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const previewDate = parsePreviewDate(`?${searchParams.toString()}`);
  const [calendar, setCalendar] = useState<Calendar | null>(null);
  const [day, setDay] = useState<DayContent | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    (async () => {
      const [cal, days] = await Promise.all([getCalendar(slug), getDays(slug)]);
      setCalendar(cal);
      setDay(findChristmasDay(days) ?? defaultChristmasDay());
      setLoading(false);
    })();
  }, [slug]);

  if (loading) {
    return framed(<div className="page loading public">Loading adventure…</div>);
  }

  if (!calendar || !day) {
    return framed(<div className="page public">Calendar not found.</div>);
  }

  const lockFutureDates = calendarLocksFutureDates(calendar);
  const unlocked = isDayUnlocked(CHRISTMAS_DAY_NUMBER, getAppNow(previewDate), calendar.year);
  const earlyUnlocked = (location.state as { riddleUnlocked?: boolean } | null)?.riddleUnlocked === true;
  const canView =
    !lockFutureDates ||
    unlocked ||
    (calendarHasEarlyUnlock(calendar) && earlyUnlocked);
  const calendarPath = withPreviewDate(withNoRedirect25(`/c/${calendar.slug}`), previewDate);
  const countdownLabel = christmasCountdownLabel(getAppNow(previewDate), calendar.year);

  if (!canView) {
    return framed(
      <div className="page public-day locked-view">
        <Snowfall />
        <div className="card day-card">
          <h1>Christmas Day</h1>
          <p>Not yet! This adventure opens on December 25 — Christmas Day.</p>
          <Link to={calendarPath}>← Back to calendar</Link>
        </div>
      </div>,
    );
  }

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
          text={day.message || DEFAULT_CHRISTMAS_DAY_MESSAGE}
        />
        {day.imageUrl && <img className="day-custom-image" src={day.imageUrl} alt="" />}
      </div>
      <p className="back-link">
        <Link to={calendarPath}>← Back to the 24-day calendar</Link>
      </p>
    </div>,
  );
}
