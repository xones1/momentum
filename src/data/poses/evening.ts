import type { Anim } from '../../lib/figure';
import { A, P, T, stand } from './kit';

export const EVENING: Record<string, Anim> = {
  childs_pose: {
    props: [{ k: 'mat' }],
    breathe: true,
    frames: [
      {
        pose: { p: [-24, 22], t: 5, h: -35, sp: 14, an: T(80, 5, -1), af: T(78, 5, -1), ln: P([10, 6], [-32, 6], 180), lf: P([8, 6], [-34, 6], 180) },
        hold: 4000, dur: 0, contacts: ['kneeN', 'ankleN', 'handN'],
      },
    ],
  },

  sphinx: {
    props: [{ k: 'mat' }],
    breathe: true,
    frames: [
      {
        pose: { p: [0, 7], t: 31, h: 45, sp: -12, an: P([44, 6], [72, 5]), af: P([42, 6], [70, 5]), ln: A(180, 180, 180), lf: A(179, 179, 180) },
        hold: 4000, dur: 0, contacts: ['elbowN', 'handN'],
      },
    ],
  },

  supine_figure_four: {
    props: [{ k: 'mat' }],
    breathe: true,
    frames: [
      {
        pose: { p: [0, 10], t: 180, h: 180, an: T(-16, 42, -1), af: T(-14, 40, -1), ln: A(110, 10), lf: P([18, 36], [-12, 50], 60) },
        hold: 4000, dur: 0, contacts: ['head'],
      },
    ],
  },

  supine_butterfly: {
    view: 'top',
    props: [{ k: 'mat' }],
    breathe: true,
    frames: [
      {
        pose: { p: [20, 105], t: 180, h: 180, an: A(-20, -10), af: A(20, 10), ln: A(25, -75, 0, 0.75), lf: A(-25, 75, 0, 0.75) },
        hold: 600, dur: 2400,
      },
      {
        pose: { p: [20, 105], t: 180, h: 180, an: A(-20, -10), af: A(20, 10), ln: A(48, -62, 0), lf: A(-48, 62, 0) },
        hold: 3000, dur: 2400,
      },
    ],
  },

  ragdoll: {
    breathe: true,
    frames: [
      {
        pose: { p: [-8, 84], t: -70, h: -96, sp: 10, an: A(-96, 10), af: A(-84, 170), ln: T(0, 5, 1, 0), lf: T(-3, 5, 1, 0) },
        hold: 4000, dur: 0, contacts: ['ankleN'],
      },
    ],
  },

  legs_up_the_wall: {
    props: [{ k: 'mat' }, { k: 'wall', x: 52 }],
    breathe: true,
    frames: [
      {
        pose: { p: [44, 10], t: 180, h: 180, an: A(-2, -2, undefined, 0.5), af: A(2, 2, undefined, 0.5), ln: A(90, 90, 160), lf: A(91, 91, 160) },
        hold: 4000, dur: 0, contacts: ['head'],
      },
    ],
  },

  single_leg_balance: {
    breathe: true,
    frames: [
      { pose: stand({ ln: T(0, 5, 1, 0), lf: A(-25, -100, -20), an: A(-100, -88), af: A(-80, -78) }), hold: 4000, dur: 0, contacts: ['ankleN'] },
    ],
  },
};
