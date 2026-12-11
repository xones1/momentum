/**
 * Parametrische Übungsfigur (Abschnitt 13).
 *
 * Weltkoordinaten: x nach rechts, y nach oben, Boden bei y = 0. In der Seitenansicht
 * schaut die Figur nach rechts. Winkel in Grad, absolut: 0° = rechts, 90° = oben,
 * -90° = unten, 180° = links.
 *
 * Eine Pose besteht aus Becken-Position, Rumpfwinkel (+ Krümmung), Kopfwinkel und
 * vier Gliedmaßen. Jede Gliedmaße wird beschrieben durch
 *   A – Winkel (Ober-/Unterarm bzw. Ober-/Unterschenkel),
 *   T – Ziel für Hand/Knöchel (2-Gelenk-IK, Knick-Richtung ±1) – bleibt beim
 *       Interpolieren am Ziel „kleben“ (Bodenkontakt),
 *   P – feste Punkte (Ellbogen/Knie und Hand/Knöchel).
 * „n“ = nahe Seite (vorn, kräftig), „f“ = ferne Seite (hinten, blasser). In der
 * Frontansicht ist „n“ die rechte Bildseite.
 */

export type Vec = [number, number];
export type View = 'side' | 'front' | 'top';

export const LEN = {
  torso: 54,
  neck: 20, // Hals-Ende bis Kopfmitte
  headR: 10,
  upperArm: 30,
  foreArm: 28,
  thigh: 44,
  shin: 42,
  foot: 14,
  footFront: 7,
  shoulderW: 13, // halbe Schulterbreite (Front/Draufsicht)
  hipW: 9, // halbe Hüftbreite
  shoulderAt: 0.9, // Schulter auf 90 % der Rumpflänge
} as const;

export type LimbSpec =
  | { k: 'A'; a: [number, number]; foot?: number; fs?: number }
  | { k: 'T'; to: Vec; bend: 1 | -1; foot?: number; fs?: number }
  | { k: 'P'; mid: Vec; end: Vec; foot?: number };

export interface Pose {
  /** Beckenmitte */
  p: Vec;
  /** Rumpfwinkel Becken → Hals */
  t: number;
  /** Wirbelsäulenkrümmung: + = Rundrücken (Buckel zur Rückseite), − = Hohlkreuz */
  sp?: number;
  /** Kopfwinkel Hals → Kopf (Standard: wie Rumpf) */
  h?: number;
  /** Becken-Neigung (Frontansicht, z. B. Hip Hike) */
  pt?: number;
  /** Rumpf-Verkürzung (Lehnen zum Betrachter, Frontansicht) */
  fsT?: number;
  an?: LimbSpec;
  af?: LimbSpec;
  ln?: LimbSpec;
  lf?: LimbSpec;
}

export interface Frame {
  pose: Pose;
  /** Haltezeit in dieser Pose (ms) */
  hold?: number;
  /** Übergangszeit zur nächsten Pose (ms) */
  dur?: number;
  /** Punkte, die den Boden/eine Fläche berühren müssen – nur für den Prüftest. Format „handN“ oder „ankleF:42“ (Flächenhöhe). */
  contacts?: string[];
}

export type Prop =
  | { k: 'mat' }
  | { k: 'wall'; x: number }
  | { k: 'wallBack' }
  | { k: 'box'; x: number; w: number; h: number; label?: 'chair' | 'step' }
  | { k: 'anchor'; at: Vec }
  | { k: 'band'; from: Vec | JointName; to: JointName };

export interface Anim {
  view?: View;
  props?: Prop[];
  frames: Frame[];
  /** Halteübung: leichtes „Atmen“ */
  breathe?: boolean;
  /** Keyframe für die zweite Standbild-Pose (Bewegung reduzieren) */
  still?: number;
}

export type JointName =
  | 'pelvis' | 'neck' | 'head'
  | 'shoulderN' | 'elbowN' | 'handN' | 'shoulderF' | 'elbowF' | 'handF'
  | 'hipN' | 'kneeN' | 'ankleN' | 'toeN' | 'hipF' | 'kneeF' | 'ankleF' | 'toeF';

export interface Solved {
  j: Record<JointName, Vec>;
  /** Kontrollpunkt der Rumpfkurve */
  ctrl: Vec;
  /** Wurde ein IK-Ziel nicht erreicht? (Abstand in Einheiten) */
  miss: Partial<Record<'an' | 'af' | 'ln' | 'lf', number>>;
}

// ───────────────────────── Mathe ─────────────────────────

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
export const dir = (a: number, l = 1): Vec => [Math.cos(rad(a)) * l, Math.sin(rad(a)) * l];
const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1]];
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]];
const len = (v: Vec) => Math.hypot(v[0], v[1]);
const angleOf = (v: Vec) => deg(Math.atan2(v[1], v[0]));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerpV = (a: Vec, b: Vec, k: number): Vec => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
/** Winkel auf kürzestem Weg interpolieren */
export function lerpAngle(a: number, b: number, k: number): number {
  let d = ((b - a) % 360 + 540) % 360 - 180;
  if (d === -180) d = 180;
  return a + d * k;
}

/** Quadratische Bézierkurve bei Parameter s */
function bez(p0: Vec, c: Vec, p2: Vec, s: number): Vec {
  const u = 1 - s;
  return [u * u * p0[0] + 2 * u * s * c[0] + s * s * p2[0], u * u * p0[1] + 2 * u * s * c[1] + s * s * p2[1]];
}

/** 2-Gelenk-IK: liefert Mittelgelenk und (ggf. begrenztes) Ende. */
function ik(root: Vec, target: Vec, l1: number, l2: number, bend: 1 | -1): { mid: Vec; end: Vec; miss: number } {
  const v = sub(target, root);
  const dRaw = len(v);
  const d = Math.min(Math.max(dRaw, Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
  const base = angleOf(v);
  const cos = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const off = deg(Math.acos(Math.min(1, Math.max(-1, cos))));
  const a1 = base + bend * off;
  const mid = add(root, dir(a1, l1));
  const end = add(root, dir(base, d));
  return { mid, end, miss: Math.max(0, dRaw - (l1 + l2)) };
}

// ───────────────────────── Pose lösen ─────────────────────────

export function solvePose(pose: Pose, view: View = 'side'): Solved {
  const P = pose.p;
  const tl = LEN.torso * (pose.fsT ?? 1);
  const neck = add(P, dir(pose.t, tl));
  const mid = lerpV(P, neck, 0.5);
  const ctrl = add(mid, dir(pose.t + 90, (pose.sp ?? 0) * 0.45));
  const shoulderBase = bez(P, ctrl, neck, LEN.shoulderAt);
  const head = add(neck, dir(pose.h ?? pose.t, LEN.neck));

  const wide = view !== 'side';
  const sOff = wide ? dir(pose.t - 90, LEN.shoulderW) : ([0, 0] as Vec);
  const hOff = wide ? dir(pose.t - 90 + (pose.pt ?? 0), LEN.hipW) : ([0, 0] as Vec);
  const shoulderN = add(shoulderBase, sOff);
  const shoulderF = sub(shoulderBase, sOff);
  const hipN = add(P, hOff);
  const hipF = sub(P, hOff);
  const footLen = wide ? LEN.footFront : LEN.foot;

  const miss: Solved['miss'] = {};
  const limb = (key: 'an' | 'af' | 'ln' | 'lf', root: Vec, spec: LimbSpec | undefined, l1: number, l2: number, defA: [number, number]) => {
    const s = spec ?? { k: 'A', a: defA };
    if (s.k === 'P') return { mid: s.mid, end: s.end };
    const fs = s.fs ?? 1;
    if (s.k === 'A') {
      const m = add(root, dir(s.a[0], l1 * fs));
      return { mid: m, end: add(m, dir(s.a[1], l2 * fs)) };
    }
    const r = ik(root, s.to, l1 * fs, l2 * fs, s.bend);
    if (r.miss > 0) miss[key] = r.miss;
    return r;
  };
  const footOf = (spec: LimbSpec | undefined, knee: Vec, ankle: Vec): Vec => {
    const a = spec?.foot ?? angleOf(sub(ankle, knee)) + 90;
    return add(ankle, dir(a, footLen));
  };

  const an = limb('an', shoulderN, pose.an, LEN.upperArm, LEN.foreArm, [-90, -90]);
  const af = limb('af', shoulderF, pose.af, LEN.upperArm, LEN.foreArm, [-90, -90]);
  const ln = limb('ln', hipN, pose.ln, LEN.thigh, LEN.shin, [-90, -90]);
  const lf = limb('lf', hipF, pose.lf, LEN.thigh, LEN.shin, [-90, -90]);

  return {
    j: {
      pelvis: P, neck, head,
      shoulderN, elbowN: an.mid, handN: an.end,
      shoulderF, elbowF: af.mid, handF: af.end,
      hipN, kneeN: ln.mid, ankleN: ln.end, toeN: footOf(pose.ln, ln.mid, ln.end),
      hipF, kneeF: lf.mid, ankleF: lf.end, toeF: footOf(pose.lf, lf.mid, lf.end),
    },
    ctrl,
    miss,
  };
}

// ───────────────────────── Interpolation ─────────────────────────

type LimbKey = 'an' | 'af' | 'ln' | 'lf';
const LIMBS: LimbKey[] = ['an', 'af', 'ln', 'lf'];

/** Gliedmaße als Winkel + Längen (für Übergänge zwischen verschiedenen Beschreibungen). */
function asAngles(s: Solved, key: LimbKey, spec: LimbSpec | undefined) {
  const side = key.endsWith('n') ? 'N' : 'F';
  const arm = key.startsWith('a');
  const root = s.j[(arm ? 'shoulder' : 'hip') + side as JointName];
  const mid = s.j[(arm ? 'elbow' : 'knee') + side as JointName];
  const end = s.j[(arm ? 'hand' : 'ankle') + side as JointName];
  const toe = s.j[('toe' + side) as JointName];
  return {
    a1: angleOf(sub(mid, root)), l1: len(sub(mid, root)),
    a2: angleOf(sub(end, mid)), l2: len(sub(end, mid)),
    foot: arm ? 0 : angleOf(sub(toe, end)),
    _spec: spec,
  };
}

/** Pose zwischen zwei Keyframes (k ∈ [0,1], bereits mit Easing). */
export function blend(a: Pose, b: Pose, k: number, view: View): Pose {
  const out: Pose = {
    p: lerpV(a.p, b.p, k),
    t: lerpAngle(a.t, b.t, k),
    sp: lerp(a.sp ?? 0, b.sp ?? 0, k),
    h: lerpAngle(a.h ?? a.t, b.h ?? b.t, k),
    pt: lerp(a.pt ?? 0, b.pt ?? 0, k),
    fsT: lerp(a.fsT ?? 1, b.fsT ?? 1, k),
  };
  let sa: Solved | undefined;
  let sb: Solved | undefined;
  for (const key of LIMBS) {
    const la = a[key];
    const lb = b[key];
    if (la?.k === 'T' && lb?.k === 'T') {
      out[key] = {
        k: 'T', to: lerpV(la.to, lb.to, k), bend: k < 0.5 ? la.bend : lb.bend,
        foot: la.foot != null || lb.foot != null ? lerpAngle(la.foot ?? lb.foot!, lb.foot ?? la.foot!, k) : undefined,
        fs: lerp(la.fs ?? 1, lb.fs ?? 1, k),
      };
      continue;
    }
    const fsOf = (l?: LimbSpec) => (l && l.k !== 'P' ? l.fs : undefined);
    if ((la?.k ?? 'A') === 'A' && (lb?.k ?? 'A') === 'A' && fsOf(la) == null && fsOf(lb) == null) {
      const aa = (la as { a: [number, number] } | undefined)?.a ?? [-90, -90];
      const ab = (lb as { a: [number, number] } | undefined)?.a ?? [-90, -90];
      const fa = la?.foot;
      const fb = lb?.foot;
      out[key] = {
        k: 'A',
        a: [lerpAngle(aa[0], ab[0], k), lerpAngle(aa[1], ab[1], k)],
        foot: fa != null || fb != null ? lerpAngle(fa ?? ab[1] + 90, fb ?? ab[1] + 90, k) : undefined,
      };
      continue;
    }
    // Gemischt: über gelöste Winkel und Längen interpolieren
    sa ??= solvePose(a, view);
    sb ??= solvePose(b, view);
    const A = asAngles(sa, key, la);
    const B = asAngles(sb, key, lb);
    const side = key.endsWith('n') ? 'N' : 'F';
    const arm = key.startsWith('a');
    const rootName = ((arm ? 'shoulder' : 'hip') + side) as JointName;
    // Wurzel der Zwischenpose bestimmen
    const root = solvePose({ ...out, an: undefined, af: undefined, ln: undefined, lf: undefined }, view).j[rootName];
    const a1 = lerpAngle(A.a1, B.a1, k);
    const a2 = lerpAngle(A.a2, B.a2, k);
    const mid = add(root, dir(a1, lerp(A.l1, B.l1, k)));
    const end = add(mid, dir(a2, lerp(A.l2, B.l2, k)));
    out[key] = { k: 'P', mid, end, foot: arm ? undefined : lerpAngle(A.foot, B.foot, k) };
  }
  return out;
}

export const ease = (k: number) => 0.5 - Math.cos(Math.PI * k) / 2;

export interface Timeline {
  total: number;
  /** Segmente: [Start, Ende, von-Index, nach-Index] (ohne Halte-Phasen) */
  at: (ms: number) => { i: number; j: number; k: number };
}

export function timeline(anim: Anim): Timeline {
  const fr = anim.frames;
  const segs: { start: number; hold: number; dur: number }[] = [];
  let t = 0;
  for (const f of fr) {
    const hold = f.hold ?? (fr.length === 1 ? 4000 : 300);
    const dur = fr.length === 1 ? 0 : f.dur ?? 900;
    segs.push({ start: t, hold, dur });
    t += hold + dur;
  }
  const total = Math.max(t, 1);
  return {
    total,
    at(ms) {
      const m = ((ms % total) + total) % total;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        if (m < s.start + s.hold) return { i, j: i, k: 0 };
        if (m < s.start + s.hold + s.dur) return { i, j: (i + 1) % fr.length, k: ease((m - s.start - s.hold) / s.dur) };
      }
      return { i: 0, j: 0, k: 0 };
    },
  };
}

/** Pose zum Zeitpunkt ms (inkl. Atmen bei Halteübungen). */
export function poseAt(anim: Anim, tl: Timeline, ms: number): Pose {
  const { i, j, k } = tl.at(ms);
  const view = anim.view ?? 'side';
  const base = i === j ? anim.frames[i].pose : blend(anim.frames[i].pose, anim.frames[j].pose, k, view);
  if (!anim.breathe) return base;
  const b = Math.sin((ms / 4200) * Math.PI * 2);
  return { ...base, t: base.t + b * 1.2, sp: (base.sp ?? 0) + b * 4 };
}

// ───────────────────────── Zeichnen ─────────────────────────

const f1 = (n: number) => Math.round(n * 10) / 10;
/** Welt → SVG (y nach unten) */
export const GROUND_Y = 205;
export const sv = (v: Vec): string => `${f1(v[0])} ${f1(GROUND_Y - v[1])}`;

export interface FigurePaths {
  far: string;
  body: string;
  near: string;
  head: Vec;
}

export function figurePaths(s: Solved, view: View): FigurePaths {
  const j = s.j;
  const chain = (...pts: Vec[]) => `M${pts.map(sv).join('L')}`;
  const farArm = chain(j.shoulderF, j.elbowF, j.handF);
  const farLeg = chain(j.hipF, j.kneeF, j.ankleF, j.toeF);
  const nearArm = chain(j.shoulderN, j.elbowN, j.handN);
  const nearLeg = chain(j.hipN, j.kneeN, j.ankleN, j.toeN);
  const torso = `M${sv(j.pelvis)}Q${sv(s.ctrl)} ${sv(j.neck)}`;
  const neckToHead = add(j.neck, dir(angleOf(sub(j.head, j.neck)), Math.max(0, LEN.neck - LEN.headR)));
  const neckLine = `M${sv(j.neck)}L${sv(neckToHead)}`;
  const wide = view !== 'side';
  const shoulders = wide ? `M${sv(j.shoulderF)}L${sv(j.shoulderN)}` : '';
  const hips = wide ? `M${sv(j.hipF)}L${sv(j.hipN)}` : '';
  return {
    far: wide ? '' : `${farArm}${farLeg}`,
    body: `${wide ? `${farArm}${farLeg}` : ''}${torso}${neckLine}${shoulders}${hips}`,
    near: `${nearLeg}${nearArm}`,
    head: j.head,
  };
}

/** Bounding-Box aller Keyframes (für Zentrierung). */
export function animBounds(anim: Anim): { minX: number; maxX: number; minY: number; maxY: number } {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const view = anim.view ?? 'side';
  const steps = anim.frames.length > 1 ? 4 : 1;
  for (let i = 0; i < anim.frames.length; i++) {
    const a = anim.frames[i].pose;
    const b = anim.frames[(i + 1) % anim.frames.length].pose;
    for (let st = 0; st < steps; st++) {
      const s = solvePose(steps > 1 ? blend(a, b, st / steps, view) : a, view);
      for (const p of Object.values(s.j)) {
        minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
        minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
      }
      minX = Math.min(minX, s.j.head[0] - LEN.headR); maxX = Math.max(maxX, s.j.head[0] + LEN.headR);
      maxY = Math.max(maxY, s.j.head[1] + LEN.headR);
    }
  }
  for (const p of anim.props ?? []) {
    if (p.k === 'wall') { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); }
    if (p.k === 'box') { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x + p.w); }
    if (p.k === 'anchor') { minX = Math.min(minX, p.at[0]); maxX = Math.max(maxX, p.at[0]); }
  }
  return { minX, maxX, minY, maxY };
}

export const segLen = (a: Vec, b: Vec) => len(sub(a, b));
