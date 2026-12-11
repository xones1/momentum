/**
 * Onboarding: Sprache → Startdatum → optionale Standard-Uhrzeiten.
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { completeOnboarding } from '../../lib/actions';
import { updateSettings } from '../../lib/settings';
import { todayISO } from '../../lib/dates';
import type { Lang, Settings, Weekday } from '../../lib/types';
import { Button, Group, Row, Segmented, Switch } from '../../components/ui';
import s from './Onboarding.module.css';

const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 7];

export function Onboarding({ settings }: { settings: Settings }) {
  const { t, i18n } = useTranslation();
  const [step, setStep] = useState(0);
  const [lang, setLang] = useState<Lang>(settings.lang);
  const [startDate, setStartDate] = useState(todayISO());
  const [times, setTimes] = useState<Settings['defaultTimes']>({});
  const [busy, setBusy] = useState(false);

  const changeLang = (l: Lang) => {
    setLang(l);
    i18n.changeLanguage(l);
    updateSettings({ lang: l });
  };

  const finish = async (withTimes: boolean) => {
    setBusy(true);
    await completeOnboarding({ lang, startDate, defaultTimes: withTimes ? times : {} });
  };

  return (
    <div className={s.wrap}>
      <div className={s.card}>
        <div className={s.step}>{t('onboarding.step', { n: step + 1 })}</div>

        {step === 0 && (
          <>
            <img className={s.logo} src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width={72} height={72} />
            <h1 className={s.title}>{t('onboarding.welcome')}</h1>
            <p className={s.tagline}>{t('app.tagline')}</p>
            <p className={s.text}>{t('onboarding.intro')}</p>
            <span className="label">{t('onboarding.language')}</span>
            <Segmented value={lang} onChange={changeLang} options={[{ value: 'de', label: 'Deutsch' }, { value: 'en', label: 'English' }]} />
            <div className={s.actions}>
              <Button variant="primary" size="large" block onClick={() => setStep(1)}>{t('common.next')}</Button>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <h1 className={s.title}>{t('onboarding.startTitle')}</h1>
            <p className={s.text}>{t('onboarding.startText')}</p>
            <label className="label" htmlFor="ob-start">{t('onboarding.startDate')}</label>
            <input id="ob-start" className="field" type="date" value={startDate} onChange={(e) => e.target.value && setStartDate(e.target.value)} />
            <div className={s.actions}>
              <Button variant="secondary" size="large" onClick={() => setStep(0)}>{t('common.back')}</Button>
              <Button variant="primary" size="large" block onClick={() => setStep(2)}>{t('common.next')}</Button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h1 className={s.title}>{t('onboarding.timesTitle')}</h1>
            <p className={s.text}>{t('onboarding.timesText')}</p>
            <Group>
              {WEEKDAYS.map((wd) => {
                const value = times[wd];
                return (
                  <Row
                    key={wd}
                    title={t(`weekday.${wd}`)}
                    trailing={
                      <div className={s.timeCell}>
                        {value !== undefined && (
                          <input
                            className={`field ${s.timeInput}`}
                            type="time"
                            step={300}
                            value={value}
                            aria-label={t(`weekday.${wd}`)}
                            onChange={(e) => setTimes({ ...times, [wd]: e.target.value })}
                          />
                        )}
                        <Switch
                          label={t(`weekday.${wd}`)}
                          checked={value !== undefined}
                          onChange={(on) => {
                            const next = { ...times };
                            if (on) next[wd] = wd >= 6 ? '10:00' : '18:00';
                            else delete next[wd];
                            setTimes(next);
                          }}
                        />
                      </div>
                    }
                  />
                );
              })}
            </Group>
            <div className={s.actions}>
              <Button variant="secondary" size="large" disabled={busy} onClick={() => finish(false)}>{t('common.skip')}</Button>
              <Button variant="primary" size="large" block disabled={busy} onClick={() => finish(true)}>{t('onboarding.finish')}</Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
