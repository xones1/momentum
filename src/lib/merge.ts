/**
 * Zusammenführen von Datensätzen (Backup-Import, später Gist-Sync).
 * Pro Datensatz gewinnt die neuere Version (updatedAt); Löschungen sind Tombstones
 * und werden dadurch ebenfalls übertragen. Bei identischem Zeitstempel entscheidet
 * ein deterministischer Tie-Breaker, damit alle Geräte zum gleichen Ergebnis kommen.
 */
import type { SyncMeta } from './types';

export interface MergeResult<T> {
  merged: T[];
  /** Datensätze, die lokal neu/aktualisiert werden müssen. */
  changedLocal: T[];
}

/** Standard-Tie-Breaker: Tombstone gewinnt, sonst der lexikografisch größere JSON-Inhalt. */
export function defaultTieBreak<T extends SyncMeta>(a: T, b: T): T {
  if (!!a.deleted !== !!b.deleted) return a.deleted ? a : b;
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
}

export function mergeRecords<T extends SyncMeta>(
  local: T[],
  remote: T[],
  tieBreak: (a: T, b: T) => T = defaultTieBreak,
): MergeResult<T> {
  const map = new Map<string, T>();
  for (const r of local) map.set(r.id, r);
  const changedLocal: T[] = [];
  for (const r of remote) {
    const l = map.get(r.id);
    if (!l) {
      map.set(r.id, r);
      changedLocal.push(r);
      continue;
    }
    let winner: T;
    if (r.updatedAt > l.updatedAt) winner = r;
    else if (r.updatedAt < l.updatedAt) winner = l;
    else winner = tieBreak(l, r);
    if (winner !== l) {
      map.set(r.id, winner);
      changedLocal.push(winner);
    }
  }
  return { merged: [...map.values()], changedLocal };
}
