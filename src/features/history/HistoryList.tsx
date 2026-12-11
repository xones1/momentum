/**
 * Tab "Verlauf": aufgezeichnete Workouts nach Woche gruppiert, mit Wochenquote.
 */
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ClockCounterClockwise, Plus } from '@phosphor-icons/react';
import { useAllSessions, useLang, useLogs, useWorkoutMap } from '../../lib/hooks';
import { useSettings } from '../../lib/settings';
import { weekStartISO } from '../../lib/dates';
import { countableSessions, weekStat } from '../../lib/stats';
import { fmtDate, fmtDistance, fmtPace, workoutName } from '../../lib/format';
import type { WorkoutLog } from '../../lib/types';
import { CategoryIcon, Empty, Group, IconButton, Page, PageHeader, Row, Segmented } from '../../components/ui';
import { NutritionList } from '../nutrition/NutritionList';
import { TrendsView } from '../trends/TrendsView';
import s from './History.module.css';

type HistoryTab = 'workouts' | 'trends' | 'nutrition';

/** Tab "Verlauf" mit Segment Workouts · Trends · Ernährung (Abschnitt 11.1). */
export function HistoryList() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab');
  const tab: HistoryTab = raw === 'trends' || raw === 'nutrition' ? raw : 'workouts';
  return (
    <Page>
      <PageHeader
        title={t('history.title')}
        actions={<IconButton label={t('import.manualEntry')} onClick={() => nav('/import')}><Plus size={22} weight="bold" /></IconButton>}
      />
      <div className={s.segment}>
        <Segmented<HistoryTab>
          value={tab}
          label={t('history.title')}
          options={[
            { value: 'workouts', label: t('history.tabWorkouts') },
            { value: 'trends', label: t('history.tabTrends') },
            { value: 'nutrition', label: t('history.tabNutrition') },
          ]}
          onChange={(v) => setParams(v === 'workouts' ? {} : { tab: v }, { replace: true })}
        />
      </div>
      {tab === 'workouts' && <WorkoutHistory />}
      {tab === 'trends' && <TrendsView />}
      {tab === 'nutrition' && <NutritionList />}
    </Page>
  );
}

function WorkoutHistory() {
  const { t } = useTranslation();
  const lang = useLang();
  const nav = useNavigate();
  const settings = useSettings();
  const logs = useLogs();
  const sessions = useAllSessions();
  const workouts = useWorkoutMap();

  const weeks = useMemo(() => {
    if (!logs || !settings) return [];
    const map = new Map<string, WorkoutLog[]>();
    const sorted = [...logs].sort((a, b) => (b.date + b.finishedAt).localeCompare(a.date + a.finishedAt));
    for (const l of sorted) {
      const ws = weekStartISO(l.date, settings.weekStartsOn);
      if (!map.has(ws)) map.set(ws, []);
      map.get(ws)!.push(l);
    }
    return [...map.entries()];
  }, [logs, settings]);

  if (!settings || !logs || !sessions) return null;

  return (
    <>
      {weeks.length === 0 && <Empty icon={<ClockCounterClockwise size={40} />}>{t('history.empty')}</Empty>}
      {weeks.map(([ws, list]) => {
        const st = weekStat(countableSessions(sessions, workouts), ws, settings.quotaGoal, settings.pauseWeeks);
        const pct = st.quota === null ? null : Math.round(st.quota * 100);
        return (
          <section key={ws} className={s.week}>
            <div className={s.weekHead}>
              <span>{t('history.weekOf', { date: fmtDate(ws, lang === 'de' ? 'd. MMM' : 'd MMM', lang) })}</span>
              {st.isPause ? (
                <span className={s.weekQuota}>{t('calendar.pauseBadge')}</span>
              ) : pct !== null && (
                <span className={`${s.weekQuota} num`} style={{ color: st.achieved ? 'var(--success)' : undefined }}>
                  {st.done}/{st.planned} · {pct} %
                </span>
              )}
            </div>
            <Group>
              {list.map((l) => {
                const w = l.workoutSnapshot;
                const parts = [fmtDate(l.date, lang === 'de' ? 'EEE, d. MMM' : 'EEE, d MMM', lang)];
                if (l.result === 'minimal') parts.push(t('status.minimal'));
                if (l.metrics?.distanceM) parts.push(fmtDistance(l.metrics.distanceM));
                if (l.metrics?.avgPaceSPerKm) parts.push(fmtPace(l.metrics.avgPaceSPerKm));
                return (
                  <Row
                    key={l.id}
                    leading={<CategoryIcon category={w.category} filled />}
                    title={workoutName(w, lang)}
                    subtitle={parts.join(' · ')}
                    value={l.rating?.rpe ? <span className="num">{t('history.rpe', { value: l.rating.rpe })}</span> : undefined}
                    chevron
                    onClick={() => nav(`/history/${l.id}`)}
                  />
                );
              })}
            </Group>
          </section>
        );
      })}
    </>
  );
}
