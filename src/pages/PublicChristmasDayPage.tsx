import { useEffect, useState, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { FitText } from '../components/FitText';
import { PhoneFrame } from '../components/PhoneFrame';
import { Snowfall } from '../components/Snowfall';
import { recordPublicActivity } from '../lib/activity';
import { getAppNow } from '../lib/appDate';
import { getCalendar, getDays } from '../lib/calendarService';
import {
  CHRISTMAS_DAY_NUMBER,
  DEFAULT_CHRISTMAS_DAY_MESSAGE,
  DEFAULT_CHRISTMAS_DAY_TITLE,
  displayChristmasMessage,
  findChristmasDay,
  withNoRedirect25,
} from '../lib/christmasDay';
import { christmasCountdownLabel } from '../lib/dateLock';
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

  useEffect(() => {
    if (!slug || !calendar || !day) return;
    void recordPublicActivity({
      type: 'day_view',
      slug,
      dayNumber: CHRISTMAS_DAY_NUMBER,
      path: `/c/${slug}/christmas`,
      ownerUid: calendar.ownerUid,
      preview: Boolean(previewDate),
    });
  }, [slug, calendar, day, previewDate]);

  if (loading) {
    return framed(<div className="page loading public">Loading adventure…</div>);
  }

  if (!calendar || !day) {
    return framed(<div className="page public">Calendar not found.</div>);
  }

  // Day 25 never honors calendar date-lock / early-unlock gates.
  const calendarPath = withPreviewDate(withNoRedirect25(`/c/${calendar.slug}`), previewDate);
  const countdownLabel = christmasCountdownLabel(getAppNow(previewDate), calendar.year);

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
