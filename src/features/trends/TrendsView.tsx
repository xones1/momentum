/**
 * Verlauf → Trends (Abschnitt 11.1). Zeitraum 4 Wochen / 3 Monate / 1 Jahr,
 * jede Woche ein Datenpunkt. Vor ca. zwei Wochen Daten nur ein freundlicher Hinweis.
 */
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAllSessions, useLang, useLogs, useToday, useWorkoutMap } from '../../lib/hooks';
import { useSettings } from '../../lib/settings';
import { useNutritionDays } from '../../lib/nutrition';
import { computeTrends, hasEnoughData, type TrendRange } from '../../lib/trends';
import { fmtDate, fmtPace } from '../../lib/format';
import type { Category } from '../../lib/types';
import { CategoryIcon, Segmented, catColor } from '../../components/ui';
import { ChartCard, ColumnChart, HBars, LineChart, type Series } from './Charts';
import s from './Trends.module.css';

const ACCENT = 'var(--accent)';

export function TrendsView() {
  const { t } = useTranslation();
  const lang = useLang();
  const today = useToday();
  const settings = useSettings();
  const logs = useLogs();
  const sessions = useAllSessions();
  const nutrition = useNutritionDays();
  const workouts = useWorkoutMap();
  const [range, setRange] = useState<TrendRange>('3m');

  const trends = useMemo(() => {
    if (!settings || !logs || !sessions || !nutrition) return null;
    return computeTrends({
      today, range, weekStartsOn: settings.weekStartsOn, goal: settings.quotaGoal, pauseWeeks: settings.pauseWeeks,
      logs, sessions, workouts, nutrition,
    });
  }, [settings, logs, sessions, nutrition, workouts, today, range]);

  if (!settings || !logs || !trends) return null;

  if (!hasEnoughData(logs, today)) {
    return <p className={s.hint}>{t('trends.notEnough')}</p>;
  }

  const nf = (d: number) => new Intl.NumberFormat(lang === 'de' ? 'de-DE' : 'en-GB', { maximumFractionDigits: d });
  const f0 = nf(0).format;
  const f1 = nf(1).format;
  const pct = (v: number) => `${Math.round(v * 100)} %`;
  const labels = trends.weeks.map((w) => fmtDate(w, lang === 'de' ? 'd. MMM' : 'd MMM', lang));
  const weekLabel = (i: number) => t('history.weekOf', { date: labels[i] });
  const tips = labels.map((_, i) => weekLabel(i));
  const table = (values: Series, fmt: (v: number) => string): [string, string][] =>
    values.map((v, i) => [weekLabel(i), v === null ? '–' : fmt(v)] as [string, string]).reverse();
  const last = (values: Series) => [...values].reverse().find((v) => v !== null) ?? null;

  const wellbeing: { key: keyof typeof trends.wellbeing; label: string }[] = [
    { key: 'energy', label: t('rating.energy') },
    { key: 'mood', label: t('rating.mood') },
    { key: 'motivation', label: t('rating.motivation') },
    { key: 'sleep', label: t('trends.sleep') },
  ];

  const paces = trends.easyPace.filter((v): v is number => v !== null);
  const paceDomain: [number, number] | undefined = paces.length
    ? [Math.floor(Math.min(...paces) / 30) * 30 - 30, Math.ceil(Math.max(...paces) / 30) * 30 + 30]
    : undefined;
  const hasRun = trends.runKm.some((v) => v > 0);
  const hasSwim = trends.swimM.some((v) => v > 0) || trends.swimTechnique.some((v) => v !== null);
  const hasNutrition = trends.breakfastDays.some((v) => v > 0) || trends.proteinAvg.some((v) => v !== null);
  const anyFuel = trends.fuel.some((g) => g.n > 0);
  const avgKm = trends.runKm.reduce((a, b) => a + b, 0) / trends.runKm.length;
  const avgSwim = trends.swimM.reduce((a, b) => a + b, 0) / trends.swimM.length;

  return (
    <div>
      <div className={s.range}>
        <Segmented<TrendRange>
          value={range}
          label={t('trends.range')}
          options={[
            { value: '4w', label: t('trends.r4w') },
            { value: '3m', label: t('trends.r3m') },
            { value: '1y', label: t('trends.r1y') },
          ]}
          onChange={setRange}
        />
      </div>

      {/* ───── Konsistenz ───── */}
      <ChartCard
        title={t('trends.quota')}
        subtitle={trends.countedWeeks ? t('home.achieved', { x: trends.achievedCount, y: trends.countedWeeks }) : undefined}
        value={last(trends.quota) !== null ? <span className="num">{pct(last(trends.quota)!)}</span> : undefined}
        table={table(trends.quota, pct)}
      >
        <ColumnChart
          values={trends.quota}
          labels={labels}
          color={ACCENT}
          format={pct}
          domain={[0, 1]}
          refLine={{ value: settings.quotaGoal, label: t('trends.goal', { pct: Math.round(settings.quotaGoal * 100) }) }}
          ariaLabel={t('trends.quota')}
        />
      </ChartCard>

      {/* ───── Anstrengung je Kategorie ───── */}
      {trends.rpeByCategory.length > 0 && (
        <>
          <h2 className={s.sectionTitle}>{t('trends.rpe')}</h2>
          <div className={s.grid2}>
            {trends.rpeByCategory.map(({ category, values }) => (
              <CategoryCard key={category} category={category} values={values} labels={labels} tipLabels={tips}table={table(values, f1)} last={last(values)} f1={f1} />
            ))}
          </div>
        </>
      )}

      {/* ───── Befinden ───── */}
      {wellbeing.some((w) => trends.wellbeing[w.key].some((v) => v !== null)) && (
        <>
          <h2 className={s.sectionTitle}>{t('trends.wellbeing')}</h2>
          <div className={s.grid2}>
            {wellbeing.map(({ key, label }) => {
              const values = trends.wellbeing[key];
              const l = last(values);
              return (
                <ChartCard key={key} title={label} value={l !== null ? <span className="num">{f1(l)}</span> : undefined} table={table(values, f1)}>
                  <LineChart values={values} labels={labels} tipLabels={tips}color={ACCENT} format={f1} domain={[1, 5]} height={96} ariaLabel={label} />
                </ChartCard>
              );
            })}
          </div>
        </>
      )}

      {/* ───── Vorher gegessen ───── */}
      {anyFuel && (
        <>
          <h2 className={s.sectionTitle}>{t('trends.fuel')}</h2>
          <section className={s.card}>
            <table className={s.compare}>
              <thead>
                <tr>
                  <th scope="col">{t('rating.fueled')}</th>
                  <th scope="col">{t('trends.avgEnergy')}</th>
                  <th scope="col">{t('trends.avgRpe')}</th>
                  <th scope="col">{t('trends.count')}</th>
                </tr>
              </thead>
              <tbody>
                {trends.fuel.map((g) => (
                  <tr key={g.key}>
                    <th scope="row">{t(`rating.fueled${g.key === 'yes' ? 'Yes' : g.key === 'some' ? 'Some' : 'No'}`)}</th>
                    <td className="num">{g.energy === null ? '–' : f1(g.energy)}</td>
                    <td className="num">{g.rpe === null ? '–' : f1(g.rpe)}</td>
                    <td className="num">{g.n}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className={s.muted}>{t('trends.fuelHint')}</p>
          </section>
        </>
      )}

      {/* ───── Laufen ───── */}
      {hasRun && (
        <>
          <h2 className={s.sectionTitle}>{t('cat.run')}</h2>
          <div className={s.grid2}>
            <ChartCard
              title={t('trends.runKm')}
              subtitle={t('trends.avgPerWeek', { value: `${f1(avgKm)} km` })}
              table={table(trends.runKm, (v) => `${f1(v)} km`)}
            >
              <ColumnChart values={trends.runKm} labels={labels} tipLabels={tips}color={catColor('run')} format={(v) => `${f0(v)}`} height={120} ariaLabel={t('trends.runKm')} />
            </ChartCard>
            {paces.length > 0 && (
              <ChartCard
                title={t('trends.easyPace')}
                subtitle={t('trends.paceHint')}
                value={<span className="num">{fmtPace(last(trends.easyPace)!)}</span>}
                table={table(trends.easyPace, fmtPace)}
              >
                <LineChart values={trends.easyPace} labels={labels} tipLabels={tips}color={catColor('run')} format={(v) => fmtPace(v).replace(/\s*\/\s*km$/, '')} domain={paceDomain} height={120} ariaLabel={t('trends.easyPace')} />
              </ChartCard>
            )}
          </div>
        </>
      )}

      {/* ───── Schwimmen ───── */}
      {hasSwim && (
        <>
          <h2 className={s.sectionTitle}>{t('cat.swim')}</h2>
          <div className={s.grid2}>
            <ChartCard
              title={t('trends.swimM')}
              subtitle={t('trends.avgPerWeek', { value: `${f0(avgSwim)} m` })}
              value={<span className={s.levelStat}><span className={s.muted}>{t('trends.level')}</span><span className="num">{settings.swimLevel}</span></span>}
              table={table(trends.swimM, (v) => `${f0(v)} m`)}
            >
              <ColumnChart values={trends.swimM} labels={labels} tipLabels={tips}color={catColor('swim')} format={(v) => f0(v)} height={120} ariaLabel={t('trends.swimM')} />
            </ChartCard>
            {trends.swimTechnique.some((v) => v !== null) && (
              <ChartCard
                title={t('rating.swimTechnique')}
                value={<span className="num">{f1(last(trends.swimTechnique)!)}</span>}
                table={table(trends.swimTechnique, f1)}
              >
                <LineChart values={trends.swimTechnique} labels={labels} tipLabels={tips}color={catColor('swim')} format={f1} domain={[1, 5]} height={120} ariaLabel={t('rating.swimTechnique')} />
              </ChartCard>
            )}
          </div>
        </>
      )}

      {/* ───── Ernährung ───── */}
      {hasNutrition && (
        <>
          <h2 className={s.sectionTitle}>{t('nutrition.title')}</h2>
          <div className={s.grid2}>
            <ChartCard title={t('trends.breakfastDays')} table={table(trends.breakfastDays, (v) => `${v}/7`)}>
              <ColumnChart values={trends.breakfastDays} labels={labels} tipLabels={tips}color={ACCENT} format={f0} domain={[0, 7]} height={120} ariaLabel={t('trends.breakfastDays')} />
            </ChartCard>
            <ChartCard title={t('trends.protein')} table={table(trends.proteinAvg, f1)}>
              <LineChart values={trends.proteinAvg} labels={labels} tipLabels={tips}color={ACCENT} format={f1} domain={[0, 4]} height={120} ariaLabel={t('trends.protein')} />
            </ChartCard>
          </div>
        </>
      )}

      {/* ───── Schmerzen ───── */}
      <h2 className={s.sectionTitle}>{t('trends.pain')}</h2>
      <ChartCard
        title={t('trends.painByRegion')}
        subtitle={t('trends.painHint')}
        table={trends.pain.map((p) => [t(`rating.regions.${p.region}`), String(p.count)] as [string, string])}
      >
        {trends.pain.length ? (
          <HBars rows={trends.pain.map((p) => ({ label: t(`rating.regions.${p.region}`), value: p.count }))} color="var(--text-2)" format={f0} />
        ) : (
          <p className={s.muted}>{t('trends.noPain')}</p>
        )}
      </ChartCard>
    </div>
  );
}

function CategoryCard({
  category, values, labels, tipLabels: tips, table, last, f1,
}: { category: Category; values: Series; labels: string[]; tipLabels: string[]; table: [string, string][]; last: number | null; f1: (v: number) => string }) {
  const { t } = useTranslation();
  const name = t(`cat.${category}`);
  return (
    <ChartCard
      title={name}
      value={last !== null ? <span className="num">{f1(last)}</span> : undefined}
      table={table}
    >
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
        <CategoryIcon category={category} size={24} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <LineChart values={values} labels={labels} tipLabels={tips}color={catColor(category)} format={f1} domain={[0, 10]} height={96} ariaLabel={t('trends.rpeFor', { name })} />
        </div>
      </div>
    </ChartCard>
  );
}
