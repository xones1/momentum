/**
 * Tab "Start": Heute auf einen Blick.
 */
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { CaretRight, Flame, GearSix, Play } from '@phosphor-icons/react';
import { useSettings, updateSettings } from '../../lib/settings';
import { useActive, useAllSessions, useLang, useLogs, useNowMinutes, useToday, useWorkoutMap } from '../../lib/hooks';
import { useUI } from '../../lib/ui';
import { addDaysISO, programWeek, timeToMinutes, weekStartISO } from '../../lib/dates';
import { computeStreak, countableSessions, habitWeek, lastSessionWasSkipped } from '../../lib/stats';
import { isIntroPhase, shouldSuggestSwimLevelUp } from '../../lib/program';
import { resolveFor, setSwimLevel } from '../../lib/actions';
import { fmtDate, fmtDuration, fmtLongDay, workoutName } from '../../lib/format';
import { Button, CategoryIcon, IconButton, Page, PageHeader, ProgressBar, catColor } from '../../components/ui';
import { TimeGrid, sortSessions } from '../calendar/TimeGrid';
import { isTrainingDay } from '../../lib/nutrition';
import { NutritionCard } from '../nutrition/NutritionCard';
import s from './Home.module.css';

export function Home() {
  const { t } = useTranslation();
  const lang = useLang();
  const nav = useNavigate();
  const settings = useSettings();
  const today = useToday();
  const now = useNowMinutes();
  const sessions = useAllSessions();
  const logs = useLogs();
  const workouts = useWorkoutMap();
  const active = useActive();
  const openSession = useUI((st) => st.openSession);

  const live = useMemo(() => (sessions ?? []).filter((x) => !x.deleted), [sessions]);
  const todays = useMemo(() => sortSessions(live.filter((x) => x.date === today)), [live, today]);

  const next = useMemo(() => {
    const open = (x: (typeof live)[number]) => x.status === 'planned' || x.status === 'inProgress';
    const upcoming = sortSessions(live.filter((x) => x.date >= today && x.date <= addDaysISO(today, 7) && open(x)))
      .sort((a, b) => a.date.localeCompare(b.date));
    // Heute: zuerst die nächste getimte Einheit ab jetzt, sonst die erste offene.
    const todayOpen = upcoming.filter((x) => x.date === today);
    const timedSoon = todayOpen.find((x) => x.time && timeToMinutes(x.time) + (x.durationMin ?? 30) >= now);
    return timedSoon ?? todayOpen.find((x) => x.time) ?? todayOpen[0] ?? upcoming[0];
  }, [live, today, now]);

  if (!settings || !sessions) return null;

  const counted = countableSessions(live, workouts);
  const streak = computeStreak(counted, {
    today, startDate: settings.startDate, goal: settings.quotaGoal, weekStartsOn: settings.weekStartsOn, pauseWeeks: settings.pauseWeeks,
  });
  const week = streak.current;
  const pw = programWeek(settings.startDate, today, settings.weekStartsOn);
  const curWeekStart = weekStartISO(today, settings.weekStartsOn);
  const habits = habitWeek(live, workouts, curWeekStart);
  const todayIdx = Math.round((Date.parse(today) - Date.parse(curWeekStart)) / 86_400_000);
  const skippedLast =lastSessionWasSkipped(counted, today);
  const suggestSwim = shouldSuggestSwimLevelUp(logs ?? [], settings.swimLevel, settings.swimLevelChangedAt, settings.swimSuggestionDismissedAt);

  // Zeitbereich der Tageszeitleiste: frühester bis spätester Termin ± 1 h, mind. 6 h.
  const timed = todays.filter((x) => x.time);
  let startH = 0;
  let endH = 0;
  if (timed.length) {
    const starts = timed.map((x) => timeToMinutes(x.time!));
    const ends = timed.map((x) => timeToMinutes(x.time!) + (x.durationMin ?? 30));
    startH = Math.max(0, Math.floor(Math.min(...starts) / 60) - 1);
    endH = Math.min(24, Math.ceil(Math.max(...ends) / 60) + 1);
    if (now / 60 >= startH - 2 && now / 60 <= endH + 2) {
      startH = Math.max(0, Math.min(startH, Math.floor(now / 60)));
      endH = Math.min(24, Math.max(endH, Math.ceil(now / 60)));
    }
    while (endH - startH < 6) {
      if (endH < 24) endH++;
      if (endH - startH < 6 && startH > 0) startH--;
    }
  }

  const nextW = next ? workouts.get(next.workoutId) : undefined;
  const nextResolved = nextW ? resolveFor(nextW, settings, next!.date) : undefined;
  const isPause = settings.pauseWeeks.includes(weekStartISO(today, settings.weekStartsOn));
  const pct = week.quota === null ? 0 : Math.round(week.quota * 100);
  const activeW = active ? workouts.get(active.workoutId) : undefined;

  return (
    <Page>
      <PageHeader
        title={fmtLongDay(today, lang)}
        actions={
          <IconButton label={t('home.settings')} onClick={() => nav('/settings')}>
            <GearSix size={24} />
          </IconButton>
        }
      />

      {active && activeW && (
        <button type="button" className={s.resume} onClick={() => nav('/train/active')}>
          <span className={s.resumeDot} aria-hidden />
          <span className={s.resumeText}>
            <span className="caption">{t('home.resume')}</span>
            <strong>{workoutName(activeW, lang)}</strong>
          </span>
          <span className={s.resumeAction}>{t('home.resumeAction')}</span>
        </button>
      )}

      {/* Tageszeitleiste */}
      <section className={s.timeline} aria-label={t('common.today')}>
        {todays.length === 0 ? (
          <p className={s.emptyDay}>{t('home.nothingToday')} <span className="muted">{t('home.restDay')}</span></p>
        ) : (
          <TimeGrid
            days={[today]}
            sessions={todays}
            workouts={workouts}
            startHour={timed.length ? startH : 0}
            endHour={timed.length ? endH : 0}
            hourHeight={40}
            today={today}
            nowMinutes={now}
            onOpen={(x) => openSession(x.id)}
          />
        )}
      </section>

      {/* Nächste Einheit */}
      {next && nextW && nextResolved ? (
        <section className={s.nextCard} style={{ ['--cat' as string]: catColor(nextW.category) }}>
          <div className={s.nextLabel}>
            {t('home.next')}
            {next.date !== today && ` · ${next.date === addDaysISO(today, 1) ? t('common.tomorrow') : fmtDate(next.date, 'EEEE', lang)}`}
          </div>
          <div className={s.nextMain}>
            <CategoryIcon category={nextW.category} size={48} />
            <div className={s.nextText}>
              <h2 className={s.nextName}>{workoutName(nextW, lang)}</h2>
              <div className="caption num">
                {t(`cat.${nextW.category}`)} · {fmtDuration(nextResolved.durationMin)} · {next.time ?? t('common.allDay')}
              </div>
            </div>
          </div>
          {skippedLast && next.date === today && (
            <div className={s.minimalHint}>
              <span>{t('home.minimalHint')}</span>
              <Button variant="plain" size="small" onClick={() => nav(`/train/w/${next.workoutId}?session=${next.id}&v=minimal`)}>
                {t('home.startMinimal')}
              </Button>
            </div>
          )}
          <Button
            variant="primary"
            size="large"
            block
            icon={<Play size={18} weight="fill" />}
            onClick={() => nav(`/train/w/${next.workoutId}?session=${next.id}`)}
          >
            {t('common.start')}
          </Button>
        </section>
      ) : todays.length > 0 ? (
        <section className={s.nextCard}>
          <h2 className={s.nextName}>{t('home.allDone')}</h2>
          <p className="muted" style={{ margin: 0 }}>{t('home.allDoneText')}</p>
        </section>
      ) : null}

      {suggestSwim && (
        <section className={s.notice}>
          <p>{t('home.swimSuggest', { level: settings.swimLevel + 1 })}</p>
          <div className={s.noticeActions}>
            <Button variant="quiet" size="small" onClick={() => updateSettings({ swimSuggestionDismissedAt: new Date().toISOString() })}>
              {t('home.later')}
            </Button>
            <Button variant="secondary" size="small" onClick={() => setSwimLevel(settings.swimLevel + 1)}>{t('home.levelUp')}</Button>
          </div>
        </section>
      )}

      {/* Woche & Streak */}
      <section className={s.stats}>
        {isPause ? (
          <p className={s.pause}>{t('home.pauseWeek')}</p>
        ) : (
          <>
            <div className={s.weekLine}>
              <span>{t('home.week')}</span>
              <span className="num">{t('home.weekQuota', { done: week.done, planned: week.planned, pct })}</span>
            </div>
            <ProgressBar value={week.quota ?? 0} mark={settings.quotaGoal} label={t('home.week')} />
          </>
        )}
        <div className={s.streak}>
          <Flame size={16} weight="fill" className={s.streakIcon} aria-hidden />
          <span className="num">
            {streak.streak > 0 && <>{t('home.streak', { count: streak.streak })} · </>}
            {streak.consideredCount > 0
              ? t('home.achieved', { x: streak.achievedCount, y: streak.consideredCount })
              : t('home.noWeeksYet')}
            {streak.currentAchieved && <> · {t('home.currentAchieved')}</>}
          </span>
        </div>
        {isIntroPhase(pw) && <div className={s.intro}>{t('home.intro', { week: pw })}</div>}
      </section>

      {/* Gewohnheiten: sichtbar, aber außerhalb der Quote */}
      {habits.length > 0 && (
        <section className={s.habits} aria-label={t('home.habits')}>
          <div className={s.habitsTitle}>{t('home.habits')}</div>
          {habits.map((h) => {
            const w = workouts.get(h.workoutId)!;
            const todaySession = live.find((x) => x.workoutId === h.workoutId && x.date === today);
            return (
              <button
                key={h.workoutId}
                type="button"
                className={s.habitRow}
                style={{ ['--cat' as string]: catColor(w.category) }}
                onClick={() => todaySession && openSession(todaySession.id)}
                disabled={!todaySession}
                aria-label={t('home.habitLabel', { name: workoutName(w, lang), done: h.done, planned: h.planned })}
              >
                <span className={s.habitName}>{workoutName(w, lang)}</span>
                <span className={s.habitDots} aria-hidden>
                  {h.days.map((d, i) => (
                    <span
                      key={i}
                      className={[s.habitDot, d === true && s.habitDotDone, d === null && s.habitDotNone, i === todayIdx && s.habitDotToday].filter(Boolean).join(' ')}
                    />
                  ))}
                </span>
                <span className={`${s.habitCount} num`}>{h.done}/{h.planned}</span>
              </button>
            );
          })}
        </section>
      )}

      <NutritionCard date={today} trainingDay={isTrainingDay(live, workouts, today)} />

      <Link to="/rules" className={s.rulesLink}>
        {t('home.rules')}
        <CaretRight size={14} weight="bold" />
      </Link>
    </Page>
  );
}
