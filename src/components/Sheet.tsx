/**
 * Sheet: auf dem iPhone als Bottom-Sheet, ab 700 px als zentrierter Dialog.
 * Esc schließt, Fokus wird ins Sheet gesetzt.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from '@phosphor-icons/react';
import { useTranslation } from 'react-i18next';
import s from './Sheet.module.css';

const sheetStack: symbol[] = [];

/** Ist gerade ein Sheet offen? (z. B. um Tastaturkürzel zu unterdrücken) */
export const isSheetOpen = () => sheetStack.length > 0;

export function Sheet({
  open, onClose, title, children, footer, size = 'normal',
}: {
  open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; footer?: ReactNode; size?: 'normal' | 'large';
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);

  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const token = Symbol('sheet');
    sheetStack.push(token);
    const onKey = (e: KeyboardEvent) => {
      // Nur das oberste Sheet reagiert auf Esc.
      if (e.key === 'Escape' && sheetStack[sheetStack.length - 1] === token) {
        e.preventDefault();
        closeRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      sheetStack.splice(sheetStack.indexOf(token), 1);
      if (!sheetStack.length) document.body.style.overflow = '';
      prev?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className={s.backdrop} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        className={`${s.sheet} ${size === 'large' ? s.large : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        tabIndex={-1}
      >
        <div className={s.grabber} aria-hidden />
        <div className={s.head}>
          <div className={s.title}>{title}</div>
          <button type="button" className={s.close} onClick={onClose} aria-label={t('common.close')}>
            <X size={18} weight="bold" />
          </button>
        </div>
        <div className={s.body}>{children}</div>
        {footer && <div className={s.footer}>{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
