/**
 * Info-Seite "Regeln & Prioritäten" (Abschnitt 11.3).
 */
import { useTranslation } from 'react-i18next';
import { Page, PageHeader } from '../../components/ui';
import s from './Rules.module.css';

export function RulesPage() {
  const { t } = useTranslation();
  const list = t('rules.r5list', { returnObjects: true }) as unknown as string[];
  return (
    <Page>
      <PageHeader back={{ label: t('common.back') }} title={t('rules.title')} />
      <ol className={s.rules}>
        <li>{t('rules.r1')}</li>
        <li>{t('rules.r2')}</li>
        <li>{t('rules.r3')}</li>
        <li>{t('rules.r4')}</li>
        <li>
          {t('rules.r5')}
          <ol className={s.priorities}>
            {list.map((x, i) => (
              <li key={i}><span className={`${s.rank} num`}>{i + 1}</span>{x}</li>
            ))}
          </ol>
        </li>
        <li>{t('rules.r6')}</li>
      </ol>
      <h2 className="section-title">{t('rules.quotaTitle')}</h2>
      <p className={s.text}>{t('rules.quotaText')}</p>
    </Page>
  );
}
