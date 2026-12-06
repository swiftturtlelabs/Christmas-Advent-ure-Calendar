import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { DayTile } from '../components/DayTile';
import { PhoneFrame } from '../components/PhoneFrame';
import { PublicCalendarFooter } from '../components/PublicCalendarFooter';
import { RiddleModal } from '../components/RiddleModal';
import { Snowfall } from '../components/Snowfall';
import { recordPublicActivity } from '../lib/activity';
import { getAppNow } from '../lib/appDate';
import { getCalendar, getDays } from '../lib/calendarService';
import { calendarHasEarlyUnlock, calendarLocksFutureDates } from '../lib/calendarLock';
import { calendarShowsYear, publicCalendarTitleFontSize } from '../lib/calendarTitle';
import {
  adventDays,
  findChristmasDay,
  isChristmasDayDate,
  parseNoRedirect25,
} from '../lib/christmasDay';
import { parsePreviewDate, withPreviewDate } from '../lib/previewDate';
import type { Calendar, DayContent } from '../lib/types';

function framed(children: ReactNode) {
  return <PhoneFrame>{children}</PhoneFrame>;
}

export function PublicCalendarPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const previewDate = parsePreviewDate(`?${searchParams.toString()}`);
  const noRedirect25 = parseNoRedirect25(searchParams.toString());
  const [calendar, setCalendar] = useState<Calendar | null>(null);
  const [days, setDays] = useState<DayContent[]>([]);
  const [unlockDay, setUnlockDay] = useState<DayContent | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    (async () => {
      const [cal, dayList] = await Promise.all([getCalendar(slug), getDays(slug)]);
      setCalendar(cal);
      setDays(dayList);
      setLoading(false);
    })();
  }, [slug]);

  useEffect(() => {
    if (loading || !slug || !calendar || noRedirect25) return;
    if (!isChristmasDayDate(getAppNow(previewDate), calendar.year)) return;

    const christmasDay = findChristmasDay(days);
    const target = christmasDay?.token
      ? `/d/${christmasDay.token}`
      : `/c/${slug}/christmas`;
    navigate(withPreviewDate(target, previewDate), { replace: true });
  }, [loading, slug, calendar, days, noRedirect25, previewDate, navigate]);

  useEffect(() => {
    if (loading || !slug || !calendar) return;
    const redirectingToChristmas =
      !noRedirect25 && isChristmasDayDate(getAppNow(previewDate), calendar.year);
    if (redirectingToChristmas) return;

    void recordPublicActivity({
      type: 'calendar_view',
      slug,
      path: `/c/${slug}`,
      ownerUid: calendar.ownerUid,
      preview: Boolean(previewDate),
    });
  }, [loading, slug, calendar, noRedirect25, previewDate]);

  const openDay = (day: DayContent) => {
    navigate(withPreviewDate(`/d/${day.token}`, previewDate));
  };

  if (loading) {
    return framed(<div className="page loading public">Loading calendar…</div>);
  }

  if (!calendar) {
    return framed(<div className="page public">Calendar not found.</div>);
  }

  const lockFutureDates = calendarLocksFutureDates(calendar);
  const earlyUnlockEnabled = calendarHasEarlyUnlock(calendar);
  const showYear = calendarShowsYear(calendar);
  const gridDays = adventDays(days);

  return framed(
    <div className="page public-calendar">
      <Snowfall />
      <header className={`public-header${showYear ? ' public-header--with-year' : ''}`}>
        <h1 style={{ fontSize: publicCalendarTitleFontSize(calendar.title, showYear) }}>{calendar.title}</h1>
        {showYear && <p className="public-header-year">{calendar.year}</p>}
      </header>
      <div className="public-day-grid">
        {gridDays.map((day) => (
          <DayTile
            key={day.dayNumber}
            day={day}
            previewDate={previewDate}
            year={calendar.year}
            lockFutureDates={lockFutureDates}
            earlyUnlockEnabled={earlyUnlockEnabled}
            onOpen={openDay}
            onLockedClick={setUnlockDay}
          />
        ))}
      </div>
      <PublicCalendarFooter />
      {earlyUnlockEnabled && unlockDay && (
        <RiddleModal
          prompt={calendar.unlockPrompt ?? ''}
          answerSalt={calendar.unlockAnswerSalt}
          answerHash={calendar.unlockAnswerHash}
          onClose={() => setUnlockDay(null)}
          onSuccess={() => {
            setUnlockDay(null);
            navigate(withPreviewDate(`/d/${unlockDay.token}`, previewDate), {
              state: { riddleUnlocked: true },
            });
          }}
        />
      )}
    </div>,
  );
}
