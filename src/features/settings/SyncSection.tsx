/**
 * Einstellungen → „Sync mit GitHub“ (Abschnitt 14).
 * Einrichten mit Token + Passphrase, Status „Zuletzt synchronisiert vor …“,
 * manueller Sync und Trennen. Zugangsdaten bleiben nur auf diesem Gerät.
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDistanceToNowStrict } from 'date-fns';
import { de, enGB } from 'date-fns/locale';
import { ArrowsClockwise, CloudCheck, CloudSlash, Eye, EyeSlash, LinkBreak } from '@phosphor-icons/react';
import { connectSync, disconnectSync, SyncError, syncNow, useSyncStatus, type SyncErrorCode } from '../../lib/sync';
import { useLang } from '../../lib/hooks';
import { useUI } from '../../lib/ui';
import { Button, Group, Row, SectionTitle } from '../../components/ui';
import { Sheet } from '../../components/Sheet';
import s from './Settings.module.css';

export function SyncSection() {
  const { t } = useTranslation();
  const lang = useLang();
  const status = useSyncStatus();
  const toast = useUI((st) => st.showToast);
  const [setup, setSetup] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  const [, tick] = useState(0);

  // „vor 3 Minuten“ aktuell halten
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const ago = !status.lastSyncAt
    ? null
    : Date.now() - new Date(status.lastSyncAt).getTime() < 60_000
      ? t('sync.justNow')
      : formatDistanceToNowStrict(new Date(status.lastSyncAt), { addSuffix: true, locale: lang === 'de' ? de : enGB });

  const runNow = async () => {
    try {
      await syncNow();
      toast(t('sync.done'));
    } catch (e) {
      toast(errorText(t, e instanceof SyncError ? e.code : 'network'));
    }
  };

  return (
    <>
      <SectionTitle>{t('sync.title')}</SectionTitle>
      {status.configured ? (
        <Group>
          <Row
            leading={status.error ? <CloudSlash size={20} /> : <CloudCheck size={20} style={{ color: 'var(--success)' }} />}
            title={status.running ? t('sync.running') : ago ? t('sync.last', { ago }) : t('sync.never')}
            subtitle={status.error ? errorText(t, status.error) : t('sync.auto')}
          />
          <Row
            leading={<ArrowsClockwise size={20} className={status.running ? s.spin : undefined} />}
            title={<span style={{ color: 'var(--accent)' }}>{t('sync.now')}</span>}
            onClick={status.running ? undefined : runNow}
          />
          <Row leading={<LinkBreak size={20} />} title={t('sync.disconnect')} onClick={() => setConfirmOff(true)} />
        </Group>
      ) : (
        <Group>
          <Row
            leading={<CloudSlash size={20} />}
            title={t('sync.off')}
            subtitle={t('sync.offHint')}
          />
          <Row title={<span style={{ color: 'var(--accent)' }}>{t('sync.setup')}</span>} onClick={() => setSetup(true)} />
        </Group>
      )}
      <p className="caption">{t('sync.privacy')}</p>

      {setup && <SetupSheet onClose={() => setSetup(false)} />}

      <Sheet
        open={confirmOff}
        onClose={() => setConfirmOff(false)}
        title={t('sync.disconnect')}
        footer={<>
          <Button block onClick={() => setConfirmOff(false)}>{t('common.cancel')}</Button>
          <Button variant="primary" block onClick={() => { disconnectSync(); setConfirmOff(false); toast(t('sync.disconnected')); }}>
            {t('sync.disconnectConfirm')}
          </Button>
        </>}
      >
        <p className="muted" style={{ marginTop: 0 }}>{t('sync.disconnectText')}</p>
      </Sheet>
    </>
  );
}

function SetupSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useUI((st) => st.showToast);
  const [token, setToken] = useState('');
  const [pass, setPass] = useState('');
  const [pass2, setPass2] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tooShort = pass.length > 0 && pass.length < 8;
  const mismatch = pass2.length > 0 && pass !== pass2;
  const valid = token.trim().length >= 20 && pass.length >= 8 && pass === pass2;

  const connect = async () => {
    setBusy(true);
    setError(null);
    try {
      await connectSync(token, pass);
      toast(t('sync.connected'));
      onClose();
    } catch (e) {
      setError(errorText(t, e instanceof SyncError ? e.code : 'network'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open
      onClose={busy ? () => undefined : onClose}
      title={t('sync.setup')}
      footer={<>
        <Button block onClick={onClose} disabled={busy}>{t('common.cancel')}</Button>
        <Button variant="primary" block onClick={connect} disabled={!valid || busy}>
          {busy ? t('sync.connecting') : t('sync.connect')}
        </Button>
      </>}
    >
      <p className="muted" style={{ marginTop: 0 }}>{t('sync.setupIntro')}</p>
      <form className={s.syncForm} onSubmit={(e) => { e.preventDefault(); if (valid && !busy) connect(); }}>
        <label className="label" htmlFor="sync-token">{t('sync.token')}</label>
        <input
          id="sync-token"
          className="field"
          type={show ? 'text' : 'password'}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={token}
          placeholder="github_pat_… / ghp_…"
          onChange={(e) => setToken(e.target.value)}
        />
        <p className="caption">{t('sync.tokenHint')}</p>

        <label className="label" htmlFor="sync-pass">{t('sync.passphrase')}</label>
        <div className={s.passRow}>
          <input
            id="sync-pass"
            className="field"
            type={show ? 'text' : 'password'}
            autoComplete="new-password"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
          />
          <button type="button" className={s.eye} onClick={() => setShow((v) => !v)} aria-label={t(show ? 'sync.hide' : 'sync.show')}>
            {show ? <EyeSlash size={20} /> : <Eye size={20} />}
          </button>
        </div>
        <label className="label" htmlFor="sync-pass2">{t('sync.passphraseRepeat')}</label>
        <input
          id="sync-pass2"
          className="field"
          type={show ? 'text' : 'password'}
          autoComplete="new-password"
          value={pass2}
          onChange={(e) => setPass2(e.target.value)}
        />
        <p className="caption">
          {tooShort ? t('sync.passTooShort') : mismatch ? t('sync.passMismatch') : t('sync.passHint')}
        </p>
        {error && <p className={s.syncError} role="alert">{error}</p>}
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

/** Passphrase abfragen (verschlüsseltes Backup). `onSubmit` liefert eine Fehlermeldung oder null. */
export function PassphraseSheet({ title, text, confirm, onSubmit, onClose }: {
  title: string;
  text: string;
  confirm: boolean;
  onSubmit: (pass: string) => Promise<string | null>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [pass, setPass] = useState('');
  const [pass2, setPass2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = confirm ? pass.length >= 8 && pass === pass2 : pass.length > 0;

  const submit = async () => {
    setBusy(true);
    setError(null);
    const err = await onSubmit(pass);
    setBusy(false);
    if (err) setError(err);
    else onClose();
  };

  return (
    <Sheet
      open
      onClose={busy ? () => undefined : onClose}
      title={title}
      footer={<>
        <Button block onClick={onClose} disabled={busy}>{t('common.cancel')}</Button>
        <Button variant="primary" block onClick={submit} disabled={!valid || busy}>{t('common.next')}</Button>
      </>}
    >
      <p className="muted" style={{ marginTop: 0 }}>{text}</p>
      <form className={s.syncForm} onSubmit={(e) => { e.preventDefault(); if (valid && !busy) submit(); }}>
        <label className="label" htmlFor="bk-pass">{t('sync.passphrase')}</label>
        <input id="bk-pass" className="field" type="password" autoComplete={confirm ? 'new-password' : 'current-password'}
          value={pass} onChange={(e) => setPass(e.target.value)} />
        {confirm && <>
          <label className="label" htmlFor="bk-pass2">{t('sync.passphraseRepeat')}</label>
          <input id="bk-pass2" className="field" type="password" autoComplete="new-password"
            value={pass2} onChange={(e) => setPass2(e.target.value)} />
          <p className="caption">
            {pass.length > 0 && pass.length < 8 ? t('sync.passTooShort') : pass2 && pass !== pass2 ? t('sync.passMismatch') : t('sync.passHint')}
          </p>
        </>}
        {error && <p className={s.syncError} role="alert">{error}</p>}
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

function errorText(t: (k: string) => string, code: SyncErrorCode): string {
  return t(`sync.err.${code}`);
}
