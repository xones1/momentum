import { describe, expect, it } from 'vitest';
import { decryptText, encryptText, WrongPassphraseError } from './crypto';
import { GistClient, GIST_FILE, planMerge, SyncError, type LocalState, type SyncPayload } from './sync';
import { defaultTieBreak, mergeRecords } from './merge';
import { materializeSessions } from './recurrence';
import type { RecurringPlanEntry, ScheduledSession, Settings, SyncMeta } from './types';
import { SYNC_TABLES, type SyncTable } from './db';

const settings = (deviceId: string, updatedAt: string, extra: Partial<Settings> = {}): Settings => ({
  id: 'settings', updatedAt, onboarded: true, lang: 'de', theme: 'dark', accent: '#FF5A1F',
  categoryColors: { swim: '', run: '', strength: '', posture: '', mobility: '', evening: '', other: '' },
  weekStartsOn: 1, quotaGoal: 0.8, startDate: '2026-11-02', calendarStartHour: 6, calendarEndHour: 22,
  defaultTimes: {}, swimLevel: 1, longRunCapMin: 90, pauseWeeks: [], sound: true, speech: true, autoRest: true,
  icsWeeks: 8, icsAlarmMin: 30, deviceId, ...extra,
});

const emptyTables = () => Object.fromEntries(SYNC_TABLES.map((t) => [t, []])) as unknown as Record<SyncTable, SyncMeta[]>;

function local(deviceId: string, sessions: ScheduledSession[], st = settings(deviceId, '2026-12-01T00:00:00Z')): LocalState {
  return { settings: st, tables: { ...emptyTables(), sessions } };
}

function remoteFrom(state: LocalState): SyncPayload {
  return planMerge(state, null, true, '2026-12-01T00:00:00Z').payload;
}

const sess = (id: string, status: ScheduledSession['status'], updatedAt: string, extra: Partial<ScheduledSession> = {}): ScheduledSession => ({
  id, date: '2026-12-10', workoutId: 'strength_a', source: 'plan', status, createdAt: updatedAt, updatedAt, ...extra,
});

describe('Verschlüsselung', () => {
  it('ver- und entschlüsselt verlustfrei (inkl. gzip und Umlaute)', async () => {
    const text = JSON.stringify({ hallo: 'Grüße 🏊', n: Array.from({ length: 500 }, (_, i) => i) });
    const env = await encryptText(text, 'geheim', undefined);
    expect(env.data).not.toContain('Grüße');
    expect(await decryptText(env, 'geheim')).toBe(text);
  });

  it('erkennt eine falsche Passphrase', async () => {
    const env = await encryptText('x', 'richtig');
    await expect(decryptText(env, 'falsch')).rejects.toBeInstanceOf(WrongPassphraseError);
  });

  it('nutzt für jede Verschlüsselung einen neuen IV', async () => {
    const a = await encryptText('gleich', 'p');
    const b = await encryptText('gleich', 'p');
    expect(a.iv).not.toBe(b.iv);
    expect(a.data).not.toBe(b.data);
  });
});

describe('planMerge', () => {
  it('erster Sync ohne Gist: alles hochladen, nichts lokal ändern', () => {
    const plan = planMerge(local('A', [sess('s1', 'done', '2026-12-10T10:00:00Z')]), null, true, 'now');
    expect(plan.needsUpload).toBe(true);
    expect(plan.changedLocally).toBe(0);
    expect(plan.payload.tables.sessions).toHaveLength(1);
  });

  it('übernimmt neuere Änderungen vom anderen Gerät und lädt eigene neuere hoch', () => {
    const remote = remoteFrom(local('B', [sess('s1', 'done', '2026-12-10T10:00:00Z'), sess('s2', 'planned', '2026-12-01T00:00:00Z')]));
    const plan = planMerge(
      local('A', [sess('s1', 'planned', '2026-12-01T00:00:00Z'), sess('s2', 'skipped', '2026-12-10T12:00:00Z')]),
      remote, false, 'now',
    );
    expect(plan.writeLocal.sessions?.map((s) => [s.id, (s as ScheduledSession).status])).toEqual([['s1', 'done']]);
    expect(plan.needsUpload).toBe(true);
    const merged = plan.payload.tables.sessions as ScheduledSession[];
    expect(merged.find((s) => s.id === 's2')?.status).toBe('skipped');
  });

  it('Löschungen (Tombstones) werden übertragen', () => {
    const remote = remoteFrom(local('B', [sess('s1', 'planned', '2026-12-10T10:00:00Z', { deleted: true })]));
    const plan = planMerge(local('A', [sess('s1', 'planned', '2026-12-01T00:00:00Z')]), remote, false, 'now');
    expect((plan.writeLocal.sessions?.[0] as ScheduledSession).deleted).toBe(true);
  });

  it('identischer Stand: kein Upload nötig', () => {
    const state = local('A', [sess('s1', 'done', '2026-12-10T10:00:00Z')]);
    const plan = planMerge(state, remoteFrom(state), false, 'now');
    expect(plan.needsUpload).toBe(false);
    expect(plan.changedLocally).toBe(0);
  });

  it('neues Gerät übernimmt beim ersten Sync die Einstellungen (Startdatum) des Hauptgeräts', () => {
    const main = local('A', [], settings('A', '2026-11-01T00:00:00Z', { startDate: '2026-11-02' }));
    const fresh = local('B', [], settings('B', '2026-12-11T00:00:00Z', { startDate: '2026-12-14' }));
    const plan = planMerge(fresh, remoteFrom(main), true, 'now');
    expect(plan.applySettings?.startDate).toBe('2026-11-02');
    expect(plan.applySettings?.deviceId).toBe('B');
  });

  it('später gewinnen die neueren Einstellungen', () => {
    const remote = remoteFrom(local('A', [], settings('A', '2026-12-01T00:00:00Z', { quotaGoal: 0.7 })));
    const plan = planMerge(local('B', [], settings('B', '2026-12-05T00:00:00Z', { quotaGoal: 0.9 })), remote, false, 'now');
    expect(plan.applySettings).toBeUndefined();
    expect(plan.payload.settings?.quotaGoal).toBe(0.9);
    expect(plan.needsUpload).toBe(true);
  });
});

describe('Kein Datenverlust durch automatisch erzeugte Termine', () => {
  it('ein unberührter Termin vom zweiten Gerät überschreibt keinen abgehakten', () => {
    const entry: RecurringPlanEntry = {
      id: 'plan-mo', workoutId: 'strength_a', weekday: 4, validFrom: '2026-11-02',
      createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
    };
    const opts = { from: '2026-12-10', to: '2026-12-10', startDate: '2026-11-02', weekStartsOn: 1 as const };
    // Gerät A erzeugt den Termin und hakt ihn ab
    const [a] = materializeSessions([entry], [], { ...opts, now: '2026-12-01T00:00:00Z' });
    const doneOnA = { ...a, status: 'done' as const, updatedAt: '2026-12-10T18:00:00Z' };
    // Gerät B erzeugt denselben Termin erst viel später
    const [b] = materializeSessions([entry], [], { ...opts, now: '2026-12-11T09:00:00Z' });
    expect(b.updatedAt).toBe(entry.updatedAt);
    const { merged } = mergeRecords([b], [doneOnA]);
    expect(merged[0].status).toBe('done');
  });

  it('Geräte-ID entscheidet bei exakt gleichem Zeitstempel – auf beiden Geräten gleich', () => {
    const x = sess('s1', 'done', '2026-12-10T10:00:00Z', { updatedBy: 'dev-a' });
    const y = sess('s1', 'skipped', '2026-12-10T10:00:00Z', { updatedBy: 'dev-b' });
    expect(defaultTieBreak(x, y)).toBe(y);
    expect(defaultTieBreak(y, x)).toBe(y);
  });
});

describe('GistClient', () => {
  const fake = (handler: (url: string, init: RequestInit) => [number, unknown]) =>
    (async (url: string, init: RequestInit = {}) => {
      const [status, body] = handler(url, init);
      return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
    }) as unknown as typeof fetch;

  it('findet das Gist über den festen Dateinamen', async () => {
    const c = new GistClient('t', fake(() => [200, [{ id: 'x', files: { 'a.txt': {} } }, { id: 'y', files: { [GIST_FILE]: {} } }]]));
    expect(await c.find()).toBe('y');
  });

  it('lädt gekürzte Dateien über raw_url nach', async () => {
    const c = new GistClient('t', fake((url) => url.endsWith('/gists/y')
      ? [200, { files: { [GIST_FILE]: { truncated: true, content: '{"abg', raw_url: 'https://gist.githubusercontent.com/raw' } } }]
      : [200, 'VOLLSTÄNDIG']));
    expect(await c.read('y')).toBe('VOLLSTÄNDIG');
  });

  it('übersetzt HTTP-Fehler in verständliche Codes', async () => {
    await expect(new GistClient('t', fake(() => [401, {}])).find()).rejects.toMatchObject({ code: 'auth' });
    await expect(new GistClient('t', fake(() => [403, {}])).find()).rejects.toMatchObject({ code: 'scope' });
    await expect(new GistClient('t', fake(() => { throw new TypeError('net'); })).find()).rejects.toBeInstanceOf(SyncError);
  });

  it('legt ein privates Gist an und sendet den Token nur im Header', async () => {
    let sent: RequestInit | undefined;
    const c = new GistClient('geheim', fake((_u, init) => { sent = init; return [201, { id: 'neu' }]; }));
    expect(await c.create('{}')).toBe('neu');
    const body = JSON.parse(String(sent?.body));
    expect(body.public).toBe(false);
    expect(String(sent?.body)).not.toContain('geheim');
    expect((sent?.headers as Record<string, string>).Authorization).toBe('Bearer geheim');
  });
});
