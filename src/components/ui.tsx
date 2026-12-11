/**
 * Kleine, wiederverwendbare UI-Bausteine im Apple/Strava-Stil.
 */
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Barbell, CaretLeft, CaretRight, DotsThreeCircle, Minus, MoonStars, PersonArmsSpread, PersonSimpleRun,
  PersonSimpleTaiChi, Plus, Waves, type Icon,
} from '@phosphor-icons/react';
import type { Category } from '../lib/types';
import s from './ui.module.css';

const cx = (...c: (string | false | undefined | null)[]) => c.filter(Boolean).join(' ');
export { cx };

// ───────────── Button ─────────────
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'plain' | 'quiet';
  size?: 'small' | 'normal' | 'large';
  block?: boolean;
  icon?: ReactNode;
};

export function Button({ variant = 'secondary', size = 'normal', block, icon, className, children, ...rest }: BtnProps) {
  return (
    <button
      type="button"
      className={cx(s.btn, s[variant], size !== 'normal' && s[size], block && s.block, className)}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}

export function IconButton({ label, children, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} className={cx(s.iconBtn, className)} {...rest}>
      {children}
    </button>
  );
}

// ───────────── Segmented ─────────────
export function Segmented<T extends string | number>({
  value, options, onChange, label,
}: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label?: string }) {
  return (
    <div className={s.segmented} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          className={cx(s.segment, o.value === value && s.segmentActive)}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ───────────── Chip ─────────────
export function Chip({
  active, children, onClick, style, ariaLabel,
}: { active?: boolean; children: ReactNode; onClick?: () => void; style?: React.CSSProperties; ariaLabel?: string }) {
  return (
    <button
      type="button"
      className={cx(s.chip, active && s.chipActive)}
      aria-pressed={active}
      aria-label={ariaLabel}
      onClick={onClick}
      style={style}
    >
      {children}
    </button>
  );
}

export function Chips({ children, scroll }: { children: ReactNode; scroll?: boolean }) {
  return <div className={scroll ? s.chipsScroll : s.chips}>{children}</div>;
}

// ───────────── Switch ─────────────
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={cx(s.switch, checked && s.switchOn)}
      onClick={() => onChange(!checked)}
    />
  );
}

// ───────────── Stepper ─────────────
export function Stepper({
  value, min = 0, max = 99, step = 1, onChange, label, format,
}: { value: number; min?: number; max?: number; step?: number; onChange: (v: number) => void; label: string; format?: (v: number) => string }) {
  return (
    <div className={s.stepper} role="group" aria-label={label}>
      <button type="button" aria-label="−" disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}>
        <Minus size={16} weight="bold" />
      </button>
      <span className={s.stepperValue} aria-live="polite">{format ? format(value) : value}</span>
      <button type="button" aria-label="+" disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}>
        <Plus size={16} weight="bold" />
      </button>
    </div>
  );
}

// ───────────── Progress ─────────────
export function ProgressBar({ value, mark, color, label }: { value: number; mark?: number; color?: string; label?: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className={s.progress} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label={label}>
      <div className={s.progressFill} style={{ width: `${pct}%`, background: color }} />
      {mark !== undefined && <div className={s.progressMark} style={{ left: `calc(${mark * 100}% - 1px)` }} />}
    </div>
  );
}

// ───────────── Page & Header ─────────────
export function Page({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return <div className={cx(s.page, wide && s.pageWide)}>{children}</div>;
}

export function PageHeader({
  title, subtitle, actions, back,
}: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: { label: string; to?: string } }) {
  const nav = useNavigate();
  return (
    <>
      {back && (
        <button type="button" className={s.backLink} onClick={() => (back.to ? nav(back.to) : nav(-1))}>
          <CaretLeft size={20} weight="bold" />
          {back.label}
        </button>
      )}
      <header className={s.header}>
        <h1 className={s.largeTitle}>
          {subtitle && <span className={s.headerSub}>{subtitle}</span>}
          {title}
        </h1>
        {actions && <div className={s.headerActions}>{actions}</div>}
      </header>
    </>
  );
}

// ───────────── Grouped list ─────────────
export function Group({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx(s.group, className)}>{children}</div>;
}

export function Row({
  title, subtitle, value, leading, trailing, onClick, chevron, className,
}: {
  title: ReactNode; subtitle?: ReactNode; value?: ReactNode; leading?: ReactNode; trailing?: ReactNode;
  onClick?: () => void; chevron?: boolean; className?: string;
}) {
  const content = (
    <>
      {leading}
      <div className={s.rowMain}>
        <div className={s.rowTitle}>{title}</div>
        {subtitle && <div className={s.rowSub}>{subtitle}</div>}
      </div>
      {value !== undefined && <div className={s.rowValue}>{value}</div>}
      {trailing}
      {chevron && <CaretRight size={16} weight="bold" className={s.rowChevron} />}
    </>
  );
  return onClick ? (
    <button type="button" className={cx(s.row, className)} onClick={onClick}>{content}</button>
  ) : (
    <div className={cx(s.row, className)}>{content}</div>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="section-title">{children}</h2>;
}

export function Empty({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <div className={s.empty}>
      {icon && <div className={s.emptyIcon}>{icon}</div>}
      {children}
    </div>
  );
}

// ───────────── Kategorie ─────────────
export const CATEGORY_ICONS: Record<Category, Icon> = {
  swim: Waves,
  run: PersonSimpleRun,
  strength: Barbell,
  posture: PersonArmsSpread,
  mobility: PersonSimpleTaiChi,
  evening: MoonStars,
  other: DotsThreeCircle,
};

export const catColor = (c: Category) => `var(--cat-${c})`;
export const onCatColor = (c: Category) => `var(--on-cat-${c})`;

export function CategoryIcon({ category, size = 32, filled }: { category: Category; size?: number; filled?: boolean }) {
  const I = CATEGORY_ICONS[category];
  return (
    <span
      className={s.catIcon}
      style={{
        width: size,
        height: size,
        background: filled ? catColor(category) : `color-mix(in srgb, ${catColor(category)} 18%, transparent)`,
        color: filled ? onCatColor(category) : catColor(category),
      }}
      aria-hidden
    >
      <I size={Math.round(size * 0.56)} weight={filled ? 'fill' : 'regular'} />
    </span>
  );
}

export function Dot({ color }: { color: string }) {
  return <span className={s.dot} style={{ background: color }} />;
}

export const uiStyles = s;
