import type { Anim } from '../../lib/figure';
import { A, P, T, stand, standFront } from './kit';

// Vierfüßlerstand: Knie bei x=0, Hände unter den Schultern
const ALL_FOURS = {
  p: [0, 49] as [number, number], t: 15.5,
  an: T(46.8, 4, -1), af: T(44.8, 4, -1),
  ln: P([0, 5], [-42, 5], 180), lf: P([-2, 5], [-44, 5], 180),
};

const PLANK = {
  p: [4.2, 45.8] as [number, number], t: 19.5, h: 19.5,
  an: T(50, 4, -1), af: T(48, 4, -1),
  ln: T(-76.9, 17.1, 1, -70), lf: T(-78, 17.1, 1, -70),
};

export const POSTURE: Record<string, Anim> = {
  cat_cow: {
    props: [{ k: 'mat' }],
    frames: [
      { pose: { ...ALL_FOURS, sp: 38, h: -70 }, hold: 400, dur: 1500, contacts: ['kneeN', 'handN'] },
      { pose: { ...ALL_FOURS, sp: -28, h: 45 }, hold: 400, dur: 1500, contacts: ['kneeN', 'handN'] },
    ],
  },

  wall_angels: {
    view: 'front',
    props: [{ k: 'wallBack' }],
    frames: [
      { pose: standFront({ an: A(-2, 90), af: A(182, 90) }), hold: 200, dur: 1300 },
      { pose: standFront({ an: A(68, 80), af: A(112, 100) }), hold: 200, dur: 1300 },
    ],
  },

  scapular_push_up: {
    props: [{ k: 'mat' }],
    frames: [
      { pose: { ...PLANK, sp: 14 }, hold: 300, dur: 700, contacts: ['handN', 'toeN'] },
      { pose: { ...PLANK, p: [4.2, 44.2], t: 18, sp: -10, h: 18 }, hold: 300, dur: 700, contacts: ['handN', 'toeN'] },
    ],
  },

  band_pull_apart: {
    view: 'front',
    props: [{ k: 'band', from: 'handF', to: 'handN' }],
    frames: [
      { pose: standFront({ an: A(-8, -8, undefined, 0.12), af: A(188, 188, undefined, 0.12) }), hold: 200, dur: 900 },
      { pose: standFront({ an: A(-2, -2), af: A(182, 182) }), hold: 400, dur: 900 },
    ],
  },

  face_pull: {
    props: [{ k: 'wall', x: 112 }, { k: 'anchor', at: [110, 165] }, { k: 'band', from: [110, 165], to: 'handN' }],
    frames: [
      { pose: stand({ an: T(56, 160, -1), af: T(54, 159, -1) }), hold: 200, dur: 900 },
      { pose: stand({ h: 92, an: P([-14, 158], [6, 174]), af: P([-16, 157], [4, 173]) }), hold: 500, dur: 900 },
    ],
  },

  band_pull_around: {
    still: 2,
    props: [{ k: 'band', from: 'handF', to: 'handN' }],
    frames: [
      { pose: stand({ an: A(-62, -62), af: A(-60, -60) }), hold: 200, dur: 900 },
      { pose: stand({ an: A(92, 92), af: A(94, 94) }), hold: 0, dur: 900 },
      { pose: stand({ an: A(-160, -160), af: A(-158, -158) }), hold: 300, dur: 900 },
      { pose: stand({ an: A(92, 92), af: A(94, 94) }), hold: 0, dur: 900 },
    ],
  },

  ninety_ninety_streamline: {
    view: 'top',
    props: [{ k: 'mat' }],
    frames: [
      {
        pose: { p: [30, 105], t: 180, h: 180, an: A(90, 180), af: A(-90, -180), ln: A(0, 0, 0, 0.45), lf: A(0, 0, 0, 0.45) },
        hold: 300, dur: 1300,
      },
      {
        pose: { p: [30, 105], t: 180, h: 180, an: A(172, 178), af: A(-172, -178), ln: A(0, 0, 0, 0.45), lf: A(0, 0, 0, 0.45) },
        hold: 300, dur: 1300,
      },
    ],
  },

  reverse_table_top: {
    props: [{ k: 'mat' }],
    frames: [
      {
        pose: { p: [5, 10], t: 120, h: 105, an: T(-28.8, 4, 1), af: T(-30.8, 4, 1), ln: T(62, 7, 1, 0), lf: T(60, 7, 1, 0) },
        hold: 300, dur: 1000, contacts: ['handN', 'ankleN'],
      },
      {
        pose: { p: [18, 49], t: 164.5, h: 168, sp: -10, an: T(-28.8, 4, 1), af: T(-30.8, 4, 1), ln: T(62, 7, 1, 0), lf: T(60, 7, 1, 0) },
        hold: 1500, dur: 1000, contacts: ['handN', 'ankleN'],
      },
    ],
  },

  seated_lat_stretch: {
    view: 'front',
    props: [{ k: 'mat' }],
    breathe: true,
    frames: [
      {
        pose: { p: [0, 14], t: 90, h: 90, an: A(92, 96), af: A(-102, -96), ln: A(5, 195, 180), lf: A(175, -15, 0) },
        hold: 600, dur: 1400,
      },
      {
        pose: { p: [0, 14], t: 106, h: 112, sp: 8, pt: -16, an: A(138, 150), af: A(-118, -104), ln: A(5, 195, 180), lf: A(175, -15, 0) },
        hold: 2500, dur: 1400,
      },
    ],
  },
};
