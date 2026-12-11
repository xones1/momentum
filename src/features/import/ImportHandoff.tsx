/**
 * Wird gezeigt, wenn ein Import-Link in einer Momentum-Instanz ohne Daten landet –
 * typischerweise in Safari, während die App auf dem Home-Bildschirm installiert ist
 * (iOS trennt den Speicher von Safari und Home-Bildschirm-App).
 * Erklärt den Weg über die Zwischenablage und kann den Link erneut kopieren.
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ClipboardText, DeviceMobile } from '@phosphor-icons/react';
import { hashParams, parseImportParams, toMetrics } from '../../lib/healthImport';
import { fmtClock, fmtDistance, fmtPace } from '../../lib/format';
import { Button, Page } from '../../components/ui';
import s from './Import.module.css';

export function ImportHandoff() {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const parsed = parseImportParams(hashParams(window.location.hash));
  const d = parsed.ok ? parsed.data : undefined;
  const m = d ? toMetrics(d) : undefined;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Page>
      <div className={s.handoff}>
        <DeviceMobile size={48} weight="duotone" className={s.handoffIcon} />
        <h1 className={s.handoffTitle}>{t('import.handoffTitle')}</h1>
        {d && (
          <p className={`${s.handoffValues} num`}>
            {[t(`cat.${d.type}`), d.distanceM && fmtDistance(d.distanceM), d.durationS && fmtClock(d.durationS),
              m?.avgPaceSPerKm && fmtPace(m.avgPaceSPerKm)].filter(Boolean).join(' · ')}
          </p>
        )}
        <ol className={s.handoffSteps}>
          <li>{t('import.handoff1')}</li>
          <li>{t('import.handoff2')}</li>
          <li>{t('import.handoff3')}</li>
        </ol>
        <Button icon={<ClipboardText size={20} />} block onClick={copy}>
          {copied ? t('import.copied') : t('import.copyAgain')}
        </Button>
        <p className="caption">{t('import.handoffHint')}</p>
      </div>
    </Page>
  );
}
