/**
 * Darstellung eines Termins im Status-Stil (Abschnitt 4.4):
 * Kategorie und Status sind gleichzeitig erkennbar.
 */
import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Check } from '@phosphor-icons/react';
import type { Category, ScheduledSession } from '../lib/types';
import { CATEGORY_ICONS, catColor, onCatColor } from './ui';
import s from './SessionEntry.module.css';

export function sessionVisual(category: Category, status: ScheduledSession['status']): CSSProperties {
  const c = catColor(category);
  switch (status) {
    case 'done':
    case 'minimal':
      return { background: c, color: onCatColor(category), borderColor: c };
    case 'skipped':
      return {};
    default:
      return { background: `color-mix(in srgb, ${c} 17%, var(--surface))`, borderColor: c, color: 'var(--text)' };
  }
}

export function SessionEntry({
  session, category, name, shortName, meta, onClick, style, compact, inline, className, children, dragHandleProps,
}: {
  session: ScheduledSession;
  category: Category;
  name: string;
  shortName?: string;
  meta?: string;
  onClick?: () => void;
  style?: CSSProperties;
  compact?: boolean;
  /** Name und Zeit in einer Zeile (kurze Termine). */
  inline?: boolean;
  className?: string;
  children?: ReactNode;
  dragHandleProps?: Record<string, unknown>;
}) {
  const { t } = useTranslation();
  const I = CATEGORY_ICONS[category];
  const st = session.status;
  const done = st === 'done' || st === 'minimal';
  const label = `${name}${meta ? `, ${meta}` : ''}, ${t(`status.${st}`)}`;
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={label}
      title={name}
      className={[s.entry, s[st], compact && s.compact, inline && s.inline, className].filter(Boolean).join(' ')}
      style={{ ...sessionVisual(category, st), ...style }}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick?.();
        }
      }}
      {...dragHandleProps}
    >
      {st === 'minimal' && <span className={`${s.stripes} stripes`} aria-hidden />}
      <span className={s.icon} aria-hidden>
        {done ? <Check size={14} weight="bold" /> : <I size={14} weight={st === 'skipped' ? 'regular' : 'fill'} style={{ color: st === 'skipped' ? undefined : catColor(category) }} />}
      </span>
      <span className={s.text}>
        <span className={s.name}>
          <span className={s.full}>{name}</span>
          <span className={s.short}>{shortName ?? name}</span>
        </span>
        {meta && <span className={s.meta}>{meta}{st === 'minimal' ? ` · ${t('status.minimal')}` : ''}</span>}
      </span>
      {st === 'inProgress' && <span className={s.pulse} aria-hidden />}
      {children}
    </div>
  );
}
