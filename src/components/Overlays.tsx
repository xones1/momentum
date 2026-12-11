/**
 * Globale Overlays: Toast mit Rückgängig, Serien-Rückfrage, Update-Hinweis.
 */
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useUI } from '../lib/ui';
import { Sheet } from './Sheet';
import { Button, uiStyles as s } from './ui';

export function ToastHost() {
  const toast = useUI((st) => st.toast);
  const hide = useUI((st) => st.hideToast);
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(hide, toast.action ? 5000 : 2500);
    return () => window.clearTimeout(id);
  }, [toast, hide]);
  if (!toast) return null;
  return (
    <div className={s.toast} role="status" aria-live="polite" key={toast.id}>
      <span>{toast.message}</span>
      {toast.action && (
        <button
          type="button"
          className={s.toastAction}
          onClick={async () => {
            hide();
            await toast.action!.run();
          }}
        >
          {toast.action.label}
        </button>
      )}
    </div>
  );
}

export function ScopeDialog() {
  const { t } = useTranslation();
  const req = useUI((st) => st.scopeRequest);
  const answer = useUI((st) => st.answerScope);
  return (
    <Sheet open={!!req} onClose={() => answer(null)} title={t('session.scopeTitle')}>
      <p className="muted" style={{ marginTop: 0 }}>{t('session.scopeText')}</p>
      <div className={s.formStack}>
        <Button variant="secondary" block onClick={() => answer('single')}>{t('session.scopeSingle')}</Button>
        <Button variant="secondary" block onClick={() => answer('future')}>{t('session.scopeFuture')}</Button>
        <Button variant="quiet" block onClick={() => answer(null)}>{t('common.cancel')}</Button>
      </div>
    </Sheet>
  );
}

/** Hinweis "Neue Version verfügbar – neu laden" (Service-Worker-Update). */
export function UpdatePrompt() {
  const { t } = useTranslation();
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // Stündlich nach Updates schauen, solange die App offen ist.
      if (reg) window.setInterval(() => reg.update().catch(() => undefined), 60 * 60 * 1000);
    },
  });
  if (!needRefresh) return null;
  return (
    <div className={s.toast} role="status" style={{ zIndex: 70 }}>
      <span>{t('update.available')}</span>
      <button type="button" className={s.toastAction} onClick={() => updateServiceWorker(true)}>
        {t('update.reload')}
      </button>
    </div>
  );
}
