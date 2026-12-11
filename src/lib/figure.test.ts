import { describe, expect, it } from 'vitest';
import { animBounds, blend, LEN, lerpAngle, segLen, solvePose, timeline, type JointName } from './figure';
import { POSES } from '../data/poses';
import { SEED_EXERCISES } from '../data/exercises';

const ANIMATED = ['strength', 'posture', 'mobility', 'evening'];

describe('Figur-Engine', () => {
  it('Winkel werden auf dem kürzesten Weg interpoliert', () => {
    expect(lerpAngle(170, -170, 0.5)).toBeCloseTo(180);
    expect(lerpAngle(-90, 90, 0.25)).toBeCloseTo(-45); // 180°-Sprung: definiert gegen den Uhrzeigersinn
  });

  it('Stehen: Füße am Boden, Kopf oben', () => {
    const s = solvePose(POSES.single_leg_balance.frames[0].pose);
    expect(s.j.ankleN[1]).toBeCloseTo(5, 0);
    expect(s.j.head[1]).toBeGreaterThan(150);
  });

  it('IK hält Hände beim Übergang am Boden (Liegestütz)', () => {
    const a = POSES.push_up.frames[0].pose;
    const b = POSES.push_up.frames[1].pose;
    for (const k of [0, 0.25, 0.5, 0.75, 1]) {
      const s = solvePose(blend(a, b, k, 'side'));
      expect(Math.abs(s.j.handN[1] - 4)).toBeLessThan(2);
    }
  });

  it('Zeitachse läuft im Kreis', () => {
    const tl = timeline(POSES.push_up);
    expect(tl.at(0)).toEqual({ i: 0, j: 0, k: 0 });
    expect(tl.at(tl.total + 1).i).toBe(0);
  });
});

describe('Posen-Daten', () => {
  it('jede Kraft-, Haltungs-, Mobility- und Abendübung hat eine Animation', () => {
    const missing = SEED_EXERCISES.filter((e) => ANIMATED.includes(e.category) && !POSES[e.id]).map((e) => e.id);
    expect(missing).toEqual([]);
  });

  const problems: string[] = [];
  for (const [id, anim] of Object.entries(POSES)) {
    const view = anim.view ?? 'side';
    anim.frames.forEach((f, fi) => {
      const s = solvePose(f.pose, view);
      const tag = `${id}#${fi}`;
      // IK-Ziele erreichbar?
      for (const [k, d] of Object.entries(s.miss)) if (d! > 3) problems.push(`${tag}: ${k} erreicht Ziel nicht (${d!.toFixed(1)})`);
      // Bodenkontakte
      for (const c of f.contacts ?? []) {
        const [name, surf] = c.split(':');
        if (surf && Number.isNaN(Number(surf))) continue;
        const y = s.j[name as JointName][1] - (name === 'head' ? LEN.headR : 0);
        const surface = surf ? Number(surf) : 0;
        if (y < surface - 1 || y > surface + 13) problems.push(`${tag}: ${name} nicht am Boden/auf Fläche (y=${y.toFixed(1)}, Fläche ${surface})`);
      }
      // Nichts deutlich unter dem Boden (Seiten-/Frontansicht)
      if (view !== 'top') {
        for (const [name, p] of Object.entries(s.j)) if (p[1] < -2) problems.push(`${tag}: ${name} unter dem Boden (y=${p[1].toFixed(1)})`);
        if (s.j.head[1] - LEN.headR < -2) problems.push(`${tag}: Kopf unter dem Boden`);
      }
      // Punkt-Gliedmaßen: plausible Längen (±30 %), außer bewusst verkürzt
      const checks: [JointName, JointName, number][] = [
        ['shoulderN', 'elbowN', LEN.upperArm], ['elbowN', 'handN', LEN.foreArm],
        ['hipN', 'kneeN', LEN.thigh], ['kneeN', 'ankleN', LEN.shin],
      ];
      for (const [a, b, l] of checks) {
        const spec = a.startsWith('shoulder') || a.startsWith('elbow') ? f.pose.an : f.pose.ln;
        if (spec?.k !== 'P') continue;
        const d = segLen(s.j[a], s.j[b]);
        const shortOk = id === 'pigeon' || id === 'frog_stretch' || id === 'supine_figure_four' || id === 'side_plank_abduction';
        if (d > l * 1.3 || (!shortOk && d < l * 0.7)) problems.push(`${tag}: ${a}–${b} Länge ${d.toFixed(0)} statt ${l}`);
      }
    });
    const b = animBounds(anim);
    if (b.maxX - b.minX > 250) problems.push(`${id}: zu breit (${(b.maxX - b.minX).toFixed(0)})`);
    if (b.maxY > 212) problems.push(`${id}: zu hoch (${b.maxY.toFixed(0)})`);
  }

  it('Posen sind anatomisch plausibel (Kontakte, Reichweite, Längen, Bildbereich)', () => {
    expect(problems).toEqual([]);
  });
});
