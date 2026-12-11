/**
 * Bausteine für Posen. Siehe src/lib/figure.ts für Koordinaten und Winkel.
 * Faustwerte: Knöchel bei flachem Fuß y = 5, Hand/Knie am Boden y = 4–6,
 * gestrecktes Bein: Hüfte 86 über dem Knöchel, gestreckter Arm: 58.
 */
import type { LimbSpec, Pose, Vec } from '../../lib/figure';

/** Winkel Ober-/Unterteil (+ Fußwinkel) */
export const A = (upper: number, lower: number, foot?: number, fs?: number): LimbSpec => ({ k: 'A', a: [upper, lower], foot, fs });
/** IK-Ziel für Hand/Knöchel; bend +1 = Gelenk gegen den Uhrzeigersinn (Knie nach vorn beim Stehen), −1 = im Uhrzeigersinn (Ellbogen nach hinten) */
export const T = (x: number, y: number, bend: 1 | -1 = 1, foot?: number, fs?: number): LimbSpec => ({ k: 'T', to: [x, y], bend, foot, fs });
/** Feste Punkte: Ellbogen/Knie, Hand/Knöchel */
export const P = (mid: Vec, end: Vec, foot?: number): LimbSpec => ({ k: 'P', mid, end, foot });

/** Aufrecht stehen, nach rechts schauend */
export const stand = (o: Partial<Pose> = {}): Pose => ({
  p: [0, 90.5], t: 90, h: 90,
  an: A(-95, -84), af: A(-86, -80),
  ln: T(2, 5, 1, 0), lf: T(-4, 5, 1, 0),
  ...o,
});

/** Frontansicht stehen */
export const standFront = (o: Partial<Pose> = {}): Pose => ({
  p: [0, 94.5], t: 90, h: 90,
  an: A(-84, -88), af: A(-96, -92),
  // Frontansicht: Füße zeigen zum Betrachter → kurzer Strich nach unten
  ln: T(10, 9, 1, -80), lf: T(-10, 9, -1, -100),
  ...o,
});
