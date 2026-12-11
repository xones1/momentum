/**
 * Animationen je Übungs-ID. Neue Übungen können bestehende Posen wiederverwenden
 * (z. B. `{ ...STRENGTH.push_up }`). Korrekturen: Werte hier anpassen und mit
 * `npm test` (figure.test.ts) prüfen.
 */
import type { Anim } from '../../lib/figure';
import { STRENGTH } from './strength';
import { POSTURE } from './posture';
import { MOBILITY } from './mobility';
import { EVENING } from './evening';

export const POSES: Record<string, Anim> = { ...STRENGTH, ...POSTURE, ...MOBILITY, ...EVENING };

export function animFor(exerciseId: string | undefined, basedOn?: string): Anim | undefined {
  if (!exerciseId) return undefined;
  return POSES[exerciseId] ?? (basedOn ? POSES[basedOn] : undefined);
}
