import type { Anim, Pose } from '../../lib/figure';
import { A, P, T } from './kit';

// Kniend auf den Fersen (Knie bei x=6)
const HEEL_SIT: Pose = {
  p: [-28, 24], t: 90, h: 90,
  an: T(-2, 30, -1), af: T(-4, 30, -1),
  ln: P([6, 6], [-34, 6], 180), lf: P([4, 6], [-36, 6], 180),
};

// Tiefer Ausfallschritt, hinteres Knie am Boden
const LUNGE: Pose = {
  p: [-8, 38], t: 25, h: 25,
  an: T(52, 4, -1), af: T(50, 4, -1),
  ln: T(40, 5, 1, 0), lf: P([-40, 6], [-80, 6], 180),
};

export const MOBILITY: Record<string, Anim> = {
  calf_stretch: {
    props: [{ k: 'wall', x: 70 }],
    breathe: true,
    frames: [
      {
        pose: { p: [-2, 76], t: 65, h: 68, an: T(66, 138, -1), af: T(66, 146, -1), ln: T(30, 5, 1, 0), lf: T(-50, 5, 1, 0) },
        hold: 1800, dur: 1600, contacts: ['ankleN', 'ankleF', 'handN:wall'],
      },
      {
        pose: { p: [3, 73], t: 62, h: 66, an: T(66, 138, -1), af: T(66, 146, -1), ln: T(30, 5, 1, 0), lf: T(-50, 5, 1, 0) },
        hold: 1800, dur: 1600, contacts: ['ankleN', 'ankleF'],
      },
    ],
  },

  runners_lunge: {
    props: [{ k: 'mat' }],
    breathe: true,
    frames: [
      { pose: LUNGE, hold: 1200, dur: 2200, contacts: ['ankleN', 'kneeF', 'handN'] },
      { pose: { ...LUNGE, p: [-8, 34], t: 22, h: 22, lf: P([-40, 6], [-80, 6], 180) }, hold: 1800, dur: 2200, contacts: ['ankleN', 'kneeF', 'handN'] },
    ],
  },

  downward_dog_twist: {
    props: [{ k: 'mat' }],
    still: 3,
    frames: [
      {
        pose: { p: [-12, 82], t: -47.3, h: -50, an: T(60, 4, -1), af: T(58, 4, -1), ln: T(-48, 7, 1, -10), lf: T(-52, 11, 1, -35) },
        hold: 100, dur: 700, contacts: ['handN', 'toeN'],
      },
      {
        pose: { p: [-12, 82], t: -47.3, h: -50, an: T(60, 4, -1), af: T(58, 4, -1), ln: T(-50, 11, 1, -35), lf: T(-48, 7, 1, -10) },
        hold: 100, dur: 700, contacts: ['handN', 'toeF'],
      },
      {
        pose: { p: [-12, 82], t: -47.3, h: -50, an: T(60, 4, -1), af: T(58, 4, -1), ln: T(-48, 7, 1, -10), lf: T(-52, 11, 1, -35) },
        hold: 100, dur: 1100, contacts: ['handN', 'toeN'],
      },
      {
        pose: { p: [-10, 84], t: -48, h: -50, an: T(60, 4, -1), af: T(58, 4, -1), ln: A(142, 232, 300), lf: T(-50, 9, 1, -25) },
        hold: 900, dur: 1100, contacts: ['handN', 'toeF'],
      },
    ],
  },

  couch_stretch: {
    props: [{ k: 'mat' }, { k: 'wall', x: -62 }],
    breathe: true,
    frames: [
      {
        pose: { p: [-30, 45], t: 93, h: 92, an: T(10, 54, -1), af: T(8, 54, -1), ln: T(8, 5, 1, 0), lf: P([-52, 6], [-56, 47], 90) },
        hold: 4000, dur: 0, contacts: ['ankleN', 'kneeF'],
      },
    ],
  },

  pigeon: {
    props: [{ k: 'mat' }],
    breathe: true,
    frames: [
      {
        pose: { p: [0, 16], t: 80, h: 86, an: T(16, 7, -1), af: T(14, 7, -1), ln: P([40, 7], [25, 6], 90), lf: A(-178, -178, 180) },
        hold: 2000, dur: 1800, contacts: ['kneeN', 'ankleF'],
      },
      {
        pose: { p: [0, 16], t: 15, h: 8, an: P([60, 6], [88, 5]), af: P([58, 6], [86, 5]), ln: P([40, 7], [25, 6], 90), lf: A(-178, -178, 180) },
        hold: 2500, dur: 1800, contacts: ['kneeN', 'ankleF', 'handN'],
      },
    ],
  },

  ninety_ninety_switches: {
    view: 'front',
    still: 1,
    props: [{ k: 'mat' }],
    frames: [
      {
        pose: { p: [0, 14], t: 90, h: 90, an: A(-80, -80), af: A(-100, -100), ln: A(55, -75, -90), lf: A(125, -105, -90) },
        hold: 150, dur: 1000,
      },
      {
        pose: { p: [0, 14], t: 92, h: 92, an: A(-80, -80), af: A(-100, -100), ln: A(-5, 190, 180, 0.85), lf: A(20, -140, 180, 0.8) },
        hold: 600, dur: 1000,
      },
      {
        pose: { p: [0, 14], t: 90, h: 90, an: A(-80, -80), af: A(-100, -100), ln: A(55, -75, -90), lf: A(125, -105, -90) },
        hold: 150, dur: 1000,
      },
      {
        pose: { p: [0, 14], t: 88, h: 88, an: A(-80, -80), af: A(-100, -100), ln: A(160, -40, 0, 0.8), lf: A(185, -10, 0, 0.85) },
        hold: 600, dur: 1000,
      },
    ],
  },

  malasana_sway: {
    view: 'front',
    props: [{ k: 'mat' }],
    frames: [
      {
        pose: { p: [7, 20], t: 86, h: 88, an: A(-115, 100), af: A(-65, 80), ln: T(35.4, 9, 1, -80), lf: T(-35.4, 9, -1, -100) },
        hold: 300, dur: 1600, contacts: ['ankleN', 'ankleF'],
      },
      {
        pose: { p: [-7, 20], t: 94, h: 92, an: A(-115, 100), af: A(-65, 80), ln: T(35.4, 9, 1, -80), lf: T(-35.4, 9, -1, -100) },
        hold: 300, dur: 1600, contacts: ['ankleN', 'ankleF'],
      },
    ],
  },

  pancake: {
    view: 'front',
    props: [{ k: 'mat' }],
    breathe: true,
    frames: [
      {
        pose: { p: [0, 12], t: 90, h: 90, an: A(-72, -74), af: A(-108, -106), ln: A(-3, -3, 90), lf: A(183, 183, 90) },
        hold: 800, dur: 1800,
      },
      {
        pose: { p: [0, 12], t: 90, h: 88, fsT: 0.55, an: A(-70, -72, undefined, 0.65), af: A(-110, -108, undefined, 0.65), ln: A(-3, -3, 90), lf: A(183, 183, 90) },
        hold: 2500, dur: 1800,
      },
    ],
  },

  lunge_twist: {
    props: [{ k: 'mat' }],
    frames: [
      { pose: LUNGE, hold: 300, dur: 1200, contacts: ['ankleN', 'kneeF', 'handF'] },
      {
        pose: { ...LUNGE, t: 28, h: 55, sp: -6, an: A(88, 90), af: T(48, 5, -1) },
        hold: 2000, dur: 1200, contacts: ['ankleN', 'kneeF', 'handF'],
      },
    ],
  },

  gomukhasana_arms: {
    props: [{ k: 'mat' }, { k: 'band', from: 'handF', to: 'handN' }],
    breathe: true,
    frames: [
      { pose: { ...HEEL_SIT, h: 80, an: A(115, -100), af: A(-110, 95) }, hold: 4000, dur: 0 },
    ],
  },

  frog_stretch: {
    props: [{ k: 'mat' }],
    frames: [
      {
        pose: { p: [0, 30], t: 5, h: 5, an: P([55, 6], [80, 5]), af: P([53, 6], [78, 5]), ln: P([0, 6], [-8, 6], 180), lf: P([-2, 6], [-10, 6], 180) },
        hold: 600, dur: 1800, contacts: ['kneeN', 'elbowN'],
      },
      {
        pose: { p: [-15, 28], t: 2.4, h: 2, an: P([55, 6], [80, 5]), af: P([53, 6], [78, 5]), ln: P([0, 6], [-8, 6], 180), lf: P([-2, 6], [-10, 6], 180) },
        hold: 1500, dur: 1800, contacts: ['kneeN', 'elbowN'],
      },
    ],
  },

  toe_sit: {
    props: [{ k: 'mat' }],
    breathe: true,
    frames: [
      {
        pose: { p: [-30, 32], t: 90, h: 90, an: T(-2, 36, -1), af: T(-4, 36, -1), ln: P([6, 6], [-34, 17], -115), lf: P([4, 6], [-36, 17], -115) },
        hold: 4000, dur: 0, contacts: ['kneeN', 'toeN'],
      },
    ],
  },

  heel_sit: {
    props: [{ k: 'mat' }],
    breathe: true,
    frames: [{ pose: HEEL_SIT, hold: 4000, dur: 0, contacts: ['kneeN', 'ankleN'] }],
  },

  quad_sit: {
    props: [{ k: 'mat' }],
    frames: [
      { pose: HEEL_SIT, hold: 600, dur: 1600, contacts: ['kneeN', 'ankleN'] },
      {
        pose: { ...HEEL_SIT, p: [-28, 22], t: 125, h: 115, sp: -8, an: T(-62, 4, 1), af: T(-64, 4, 1) },
        hold: 3000, dur: 1600, contacts: ['kneeN', 'ankleN', 'handN'],
      },
    ],
  },
};
