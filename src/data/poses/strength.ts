import type { Anim } from '../../lib/figure';
import { A, P, T, stand, standFront } from './kit';

// Hohe Plank (Hände bei x=50): Schulter 58 über der Hand, Zehen am Boden
const PLANK = {
  p: [4.2, 45.8] as [number, number], t: 19.5, h: 19.5,
  an: T(50, 4, -1), af: T(48, 4, -1),
  ln: T(-76.9, 17.1, 1, -70), lf: T(-78, 17.1, 1, -70),
};

export const STRENGTH: Record<string, Anim> = {
  spiderman_plank: {
    props: [{ k: 'mat' }],
    frames: [
      { pose: PLANK, hold: 300, dur: 700, contacts: ['handN', 'toeN', 'toeF'] },
      {
        pose: { ...PLANK, p: [6, 44], t: 22, h: 22, ln: T(36, 6, 1, 0) },
        hold: 500, dur: 700, contacts: ['handN', 'ankleN', 'toeF'],
      },
    ],
  },

  bulgarian_split_squat: {
    props: [{ k: 'box', x: -96, w: 34, h: 42, label: 'chair' }],
    frames: [
      {
        pose: { p: [0, 86], t: 82, h: 85, an: A(-92, -86), af: A(-88, -84), ln: T(25, 5, 1, 0), lf: T(-62, 48, 1, -170) },
        hold: 300, dur: 1400, contacts: ['ankleN', 'toeF:42'],
      },
      {
        pose: { p: [-14, 50], t: 76, h: 82, an: A(-88, -82), af: A(-84, -80), ln: T(25, 5, 1, 0), lf: T(-62, 48, 1, -170) },
        hold: 200, dur: 900, contacts: ['ankleN', 'toeF:42'],
      },
    ],
  },

  band_row: {
    props: [{ k: 'wall', x: 112 }, { k: 'anchor', at: [110, 125] }, { k: 'band', from: [110, 125], to: 'handN' }],
    frames: [
      { pose: stand({ p: [0, 89], an: T(55, 128, -1), af: T(53, 127, -1), ln: T(8, 5, 1, 0), lf: T(-12, 5, 1, 0) }), hold: 200, dur: 800 },
      { pose: stand({ p: [0, 89], h: 92, sp: -6, an: T(8, 118, -1), af: T(6, 117, -1), ln: T(8, 5, 1, 0), lf: T(-12, 5, 1, 0) }), hold: 400, dur: 1000 },
    ],
  },

  single_leg_rdl: {
    frames: [
      {
        pose: { p: [0, 89], t: 88, h: 88, an: A(-92, -88), af: A(-88, -86), ln: T(0, 5, 1, 0), lf: T(-8, 16, 1, -40) },
        hold: 300, dur: 1300, contacts: ['ankleN'],
      },
      {
        pose: { p: [-10, 86], t: 8, h: 6, an: A(-90, -90), af: A(-88, -88), ln: T(0, 5, 1, 0), lf: A(-172, -172, -95) },
        hold: 300, dur: 1000, contacts: ['ankleN'],
      },
    ],
  },

  push_up: {
    props: [{ k: 'mat' }],
    frames: [
      { pose: PLANK, hold: 200, dur: 1000, contacts: ['handN', 'toeN'] },
      {
        pose: { ...PLANK, p: [9, 21.5], t: 2.9, h: 6 },
        hold: 150, dur: 800, contacts: ['handN', 'toeN'],
      },
    ],
  },

  single_leg_calf_raise: {
    props: [{ k: 'box', x: 10, w: 70, h: 18, label: 'step' }],
    frames: [
      {
        pose: { p: [1.8, 103], t: 90, h: 90, an: A(-90, -82), af: A(-84, -78), ln: T(1.8, 17.2, 1, 20), lf: A(-96, -150, -60) },
        hold: 300, dur: 700, contacts: ['toeN:18'],
      },
      {
        pose: { p: [5.1, 117.6], t: 90, h: 90, an: A(-90, -82), af: A(-84, -78), ln: T(5.1, 31.9, 1, -45), lf: A(-96, -150, -60) },
        hold: 300, dur: 3000, contacts: ['toeN:18'],
      },
    ],
  },

  pallof_press: {
    props: [{ k: 'anchor', at: [-26, 128] }, { k: 'band', from: [-26, 128], to: 'handN' }],
    frames: [
      { pose: stand({ p: [0, 86], an: T(16, 124, -1), af: T(14, 123, -1), ln: T(10, 5, 1, 0), lf: T(-10, 5, 1, 0) }), hold: 300, dur: 900 },
      { pose: stand({ p: [0, 86], an: T(56, 127, -1), af: T(54, 126, -1), ln: T(10, 5, 1, 0), lf: T(-10, 5, 1, 0) }), hold: 700, dur: 900 },
    ],
  },

  rocking_plank: {
    props: [{ k: 'mat' }],
    frames: [
      {
        pose: { p: [-6.9, 28], t: 8.2, h: 8, an: P([45, 6], [73, 5]), af: P([43, 6], [71, 5]), ln: T(-92, 15.5, 1, -55), lf: T(-93, 15.5, 1, -55) },
        hold: 200, dur: 1200, contacts: ['elbowN', 'handN', 'toeN'],
      },
      {
        pose: { p: [2.5, 28.8], t: 7.3, h: 7, an: P([45, 6], [73, 5]), af: P([43, 6], [71, 5]), ln: T(-82.8, 17.9, 1, -95), lf: T(-84, 17.9, 1, -95) },
        hold: 200, dur: 1200, contacts: ['elbowN', 'handN', 'toeN'],
      },
    ],
  },

  flutter_kicks: {
    props: [{ k: 'mat' }],
    frames: [
      { pose: { p: [0, 10], t: 180, h: 172, an: T(10, 5, 1), af: T(8, 5, 1), ln: A(14, 14, 14), lf: A(4, 4, 4) }, hold: 0, dur: 260 },
      { pose: { p: [0, 10], t: 180, h: 172, an: T(10, 5, 1), af: T(8, 5, 1), ln: A(4, 4, 4), lf: A(14, 14, 14) }, hold: 0, dur: 260 },
    ],
  },

  single_leg_glute_bridge: {
    props: [{ k: 'mat' }],
    frames: [
      {
        pose: { p: [5, 10], t: 180, h: 180, an: T(12, 4, 1), af: T(10, 4, 1), ln: T(40, 5, 1, 0), lf: A(50, 50, 50) },
        hold: 300, dur: 800, contacts: ['ankleN', 'head'],
      },
      {
        pose: { p: [5, 42], t: -146.3, h: 180, an: T(20, 4, 1), af: T(18, 4, 1), ln: T(40, 5, 1, 0), lf: A(5, 5, 5) },
        hold: 1000, dur: 1000, contacts: ['ankleN', 'head'],
      },
    ],
  },

  band_pulldown: {
    props: [{ k: 'mat' }, { k: 'anchor', at: [70, 196] }, { k: 'band', from: [70, 196], to: 'handN' }],
    frames: [
      {
        pose: { p: [0, 49], t: 92, h: 95, an: T(28, 147, -1), af: T(26, 146, -1), ln: P([0, 5], [-42, 5], 180), lf: P([-3, 5], [-45, 5], 180) },
        hold: 200, dur: 1000, contacts: ['kneeN'],
      },
      {
        pose: { p: [0, 49], t: 88, h: 92, sp: -8, an: T(10, 110, -1), af: T(8, 109, -1), ln: P([0, 5], [-42, 5], 180), lf: P([-3, 5], [-45, 5], 180) },
        hold: 300, dur: 1000, contacts: ['kneeN'],
      },
    ],
  },

  reverse_lunge: {
    frames: [
      { pose: stand({ ln: T(20, 5, 1, 0), lf: T(16, 5, 1, 0), p: [16, 90.5] }), hold: 300, dur: 1000, contacts: ['ankleN', 'ankleF'] },
      {
        pose: { p: [-14, 50], t: 84, h: 86, an: A(-92, -86), af: A(-86, -82), ln: T(20, 5, 1, 0), lf: T(-72, 17, 1, -60) },
        hold: 200, dur: 900, contacts: ['ankleN', 'toeF'],
      },
    ],
  },

  side_plank_abduction: {
    view: 'front',
    props: [{ k: 'mat' }],
    frames: [
      {
        pose: { p: [9.8, 37.6], t: 12, h: 14, an: P([60, 6], [72, 5]), af: P([38, 72], [16, 52]), ln: A(-168, -168, -100), lf: T(-75, 19, 1, -100) },
        hold: 300, dur: 900, contacts: ['elbowN', 'ankleN'],
      },
      {
        pose: { p: [9.8, 37.6], t: 12, h: 14, an: P([60, 6], [72, 5]), af: P([38, 72], [16, 52]), ln: A(-168, -168, -100), lf: A(160, 160, 70) },
        hold: 300, dur: 900, contacts: ['elbowN', 'ankleN'],
      },
    ],
  },

  hip_hike: {
    view: 'front',
    props: [{ k: 'box', x: 0, w: 46, h: 18, label: 'step' }],
    frames: [
      {
        pose: standFront({ p: [3, 113], ln: T(12, 27, 1, -80), lf: A(-90, -90, -100) }),
        hold: 200, dur: 900, contacts: ['toeN:18'],
      },
      {
        pose: standFront({ p: [3.4, 110.2], pt: 18, t: 92, ln: T(12, 27, 1, -80), lf: A(-90, -90, -100) }),
        hold: 300, dur: 900, contacts: ['toeN:18'],
      },
    ],
  },

  band_external_rotation: {
    view: 'front',
    still: 2,
    props: [{ k: 'anchor', at: [-100, 108] }, { k: 'band', from: [-100, 108], to: 'handN' }],
    frames: [
      { pose: standFront({ an: A(-92, 190, undefined, 0.92) }), hold: 200, dur: 500 },
      { pose: standFront({ an: A(-92, 255, undefined, 0.35) }), hold: 0, dur: 500 },
      { pose: standFront({ an: A(-92, 350, undefined, 0.92) }), hold: 400, dur: 900 },
    ],
  },

  tibialis_raise: {
    props: [{ k: 'wall', x: -44 }],
    frames: [
      {
        pose: { p: [-30, 81], t: 102, h: 98, an: A(-80, -80), af: A(-82, -82), ln: T(10, 5, 1, 0), lf: T(8, 5, 1, 0) },
        hold: 300, dur: 500, contacts: ['ankleN'],
      },
      {
        pose: { p: [-30, 81], t: 102, h: 98, an: A(-80, -80), af: A(-82, -82), ln: T(10, 5, 1, 40), lf: T(8, 5, 1, 40) },
        hold: 300, dur: 700, contacts: ['ankleN'],
      },
    ],
  },

  seated_leg_raise: {
    props: [{ k: 'mat' }],
    frames: [
      {
        pose: { p: [0, 10], t: 82, h: 80, an: T(32, 5, -1), af: T(30, 5, -1), ln: A(0, 0, 80), lf: A(0, 0, 80) },
        hold: 400, dur: 600, contacts: ['handN'],
      },
      {
        pose: { p: [0, 10], t: 82, h: 80, an: T(32, 5, -1), af: T(30, 5, -1), ln: A(12, 12, 92), lf: A(0, 0, 80) },
        hold: 800, dur: 600, contacts: ['handN'],
      },
    ],
  },
};
