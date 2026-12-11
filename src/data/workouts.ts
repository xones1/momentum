/**
 * Vorinstallierte Workouts. Item-IDs sind stabil, damit Fortschritt beim
 * Wechsel Normal ↔ Minimal erhalten bleibt (gleiche ID = gleiche Zeile).
 */
import type { BlockType, I18n, Workout, WorkoutBlock, WorkoutItem, WorkoutTarget, WorkoutVariant } from '../lib/types';
import { SEED_TIMESTAMP } from './exercises';

const t = (de: string, en: string): I18n => ({ de, en });

function item(id: string, exerciseId: string | undefined, sets: number, target: WorkoutTarget, opts: Partial<WorkoutItem> = {}): WorkoutItem {
  return { id, exerciseId, sets, target, ...opts };
}

function block(id: string, title: I18n, type: BlockType, items: WorkoutItem[], rounds?: number): WorkoutBlock {
  return { id, title, type, items, rounds };
}

/** Gleicher Block mit weniger Sätzen/Runden (für Minimalversionen). */
function withSets(b: WorkoutBlock, sets: number): WorkoutBlock {
  return { ...b, rounds: b.rounds ? sets : undefined, items: b.items.map((i) => ({ ...i, sets })) };
}

function workout(w: Omit<Workout, 'createdAt' | 'updatedAt' | 'isCustom'>): Workout {
  return { ...w, isCustom: false, createdAt: SEED_TIMESTAMP, updatedAt: SEED_TIMESTAMP };
}

const WARMUP = t('Aufwärmen', 'Warm-up');
const pair = (n: number) => t(`Paar ${n}`, `Pair ${n}`);

// ───────────────────────── Kraft A ─────────────────────────
const kaWarm = block('ka-b0', WARMUP, 'single', [item('ka-0', 'spiderman_plank', 1, { reps: 5 }, { perSide: true })]);
const kaP1 = block('ka-b1', pair(1), 'superset', [
  item('ka-1a', 'bulgarian_split_squat', 3, { reps: [8, 12] }, { perSide: true }),
  item('ka-1b', 'band_row', 3, { reps: [12, 15] }, { restSeconds: 60 }),
], 3);
const kaP2 = block('ka-b2', pair(2), 'superset', [
  item('ka-2a', 'single_leg_rdl', 3, { reps: [8, 10] }, { perSide: true }),
  item('ka-2b', 'push_up', 3, { reps: [8, 15] }, { restSeconds: 60 }),
], 3);
const kaP3 = block('ka-b3', pair(3), 'superset', [
  item('ka-3a', 'single_leg_calf_raise', 3, { reps: [10, 15] }, { perSide: true, note: t('3 s absenken', 'Lower for 3 s') }),
  item('ka-3b', 'pallof_press', 3, { reps: 10 }, { perSide: true, restSeconds: 60 }),
], 3);
const kaP4 = block('ka-b4', pair(4), 'superset', [
  item('ka-4a', 'rocking_plank', 3, { seconds: 45 }, { note: t('30–45 s', '30–45 s') }),
  item('ka-4b', 'flutter_kicks', 3, { seconds: 30 }, { restSeconds: 60 }),
], 3);

// ───────────────────────── Kraft B ─────────────────────────
const kbP1 = block('kb-b1', pair(1), 'superset', [
  item('kb-1a', 'single_leg_glute_bridge', 3, { reps: [10, 12] }, { perSide: true }),
  item('kb-1b', 'band_pulldown', 3, { reps: [12, 15] }, { restSeconds: 60 }),
], 3);
const kbP2 = block('kb-b2', pair(2), 'superset', [
  item('kb-2a', 'reverse_lunge', 3, { reps: 10 }, { perSide: true }),
  item('kb-2b', 'band_external_rotation', 3, { reps: [12, 15] }, { perSide: true, restSeconds: 60 }),
], 3);
const kbP3 = block('kb-b3', pair(3), 'superset', [
  item('kb-3a', 'side_plank_abduction', 3, { reps: [8, 10] }, { perSide: true }),
  item('kb-3b', 'hip_hike', 3, { reps: 10 }, { perSide: true, restSeconds: 60 }),
], 3);
const kbP4 = block('kb-b4', pair(4), 'superset', [
  item('kb-4a', 'tibialis_raise', 3, { reps: [15, 20] }),
  item('kb-4b', 'seated_leg_raise', 3, { reps: [10, 15] }, { perSide: true, restSeconds: 60 }),
], 3);

// ───────────────────────── Haltung ─────────────────────────
const postureItems = {
  catCow: item('po-1', 'cat_cow', 1, { reps: 8 }, { guidedSeconds: 60 }),
  wallAngels: item('po-2', 'wall_angels', 1, { reps: 10 }, { guidedSeconds: 50 }),
  scapPush: item('po-3', 'scapular_push_up', 1, { reps: 10 }, { guidedSeconds: 40 }),
  pullApart: item('po-4', 'band_pull_apart', 1, { reps: 15 }, { guidedSeconds: 45 }),
  facePull: item('po-5', 'face_pull', 1, { reps: 15 }, { guidedSeconds: 45 }),
  pullAround: item('po-6', 'band_pull_around', 1, { reps: 8 }, { guidedSeconds: 40 }),
  streamline: item('po-7', 'ninety_ninety_streamline', 1, { reps: 8 }, { guidedSeconds: 50 }),
  tableTop: item('po-8', 'reverse_table_top', 3, { seconds: 20 }, { restSeconds: 15 }),
  latStretch: item('po-9', 'seated_lat_stretch', 1, { seconds: 30 }, { perSide: true }),
};

// ───────────────────────── Schwimmen ─────────────────────────
type MainSet = { sets: number; meters: number; rest?: number; label?: I18n };

/** Kraul-Hauptserie je Stufe (Abschnitt 16.6). */
const SWIM_MAIN: Record<'A' | 'B' | 'C', Record<number, MainSet[]>> = {
  A: {
    1: [{ sets: 8, meters: 25, rest: 30 }],
    2: [{ sets: 10, meters: 25, rest: 20 }],
    3: [{ sets: 6, meters: 50, rest: 20 }],
    4: [{ sets: 4, meters: 75, rest: 30 }],
    5: [{ sets: 4, meters: 100, rest: 20 }],
    6: [{ sets: 3, meters: 150, rest: 30 }],
  },
  B: {
    1: [{ sets: 10, meters: 25, rest: 30 }],
    2: [{ sets: 6, meters: 50, rest: 30 }],
    3: [{ sets: 8, meters: 50, rest: 20 }],
    4: [{ sets: 4, meters: 100, rest: 30 }],
    5: [{ sets: 3, meters: 150, rest: 30 }],
    6: [{ sets: 2, meters: 200, rest: 45 }],
  },
  C: {
    1: [{ sets: 12, meters: 25, rest: 30 }],
    2: [{ sets: 8, meters: 50, rest: 30 }],
    3: [{ sets: 4, meters: 75, rest: 30 }, { sets: 4, meters: 50, rest: 20 }],
    4: [{ sets: 3, meters: 100, rest: 30 }, { sets: 1, meters: 150 }],
    5: [{ sets: 2, meters: 200, rest: 45 }],
    6: [{ sets: 1, meters: 350, label: t('300–400 m Kraul am Stück (Test)', '300–400 m freestyle non-stop (test)') }],
  },
};

const CRAWL_NOTE = t('Langsam und entspannt, Fokus Ausatmen', 'Slow and relaxed, focus on breathing out');
const DRILL_NOTE = t('Im Wechsel: Blubbern · Seitlage-Beinschlag · Abschlagschwimmen', 'Alternate: bubbles · side kick · catch-up');

function mainSetItems(prefix: string, sets: MainSet[]): WorkoutItem[] {
  return sets.map((s, i) => item(`${prefix}-main${i + 1}`, 'freestyle', s.sets, { meters: s.meters }, {
    restSeconds: s.rest, label: s.label, note: CRAWL_NOTE,
  }));
}

function longestCrawl(variant: 'C', level: number): number {
  return Math.max(...SWIM_MAIN[variant][level].map((s) => (level === 6 ? 300 : s.meters)));
}

function swimMinimal(prefix: string, crawl: WorkoutItem): WorkoutBlock[] {
  return [
    block(`${prefix}-mb1`, t('Einschwimmen', 'Warm-up'), 'single', [
      item(`${prefix}-min-warm`, undefined, 1, { meters: 100 }, { label: t('100 m locker einschwimmen', '100 m easy warm-up') }),
    ]),
    block(`${prefix}-mb2`, t('Drills mit Flossen', 'Drills with fins'), 'single', [
      item(`${prefix}-drills`, undefined, 4, { meters: 25 }, { label: t('Drills (mit Flossen)', 'Drills (with fins)'), note: DRILL_NOTE, restSeconds: 20 }),
    ]),
    block(`${prefix}-mb3`, t('Kraul', 'Freestyle'), 'single', [crawl]),
  ];
}

function swimA(level: number): WorkoutVariant {
  return {
    blocks: [
      block('sa-b1', t('Einschwimmen', 'Warm-up'), 'single', [
        item('sa-warm', undefined, 1, { meters: 300 }, { label: t('300 m Brust/Rücken locker', '300 m breaststroke/backstroke, easy') }),
      ]),
      block('sa-b2', t('Drills mit Flossen', 'Drills with fins'), 'single', [
        item('sa-drills', undefined, 8, { meters: 25 }, { label: t('Drills (mit Flossen)', 'Drills (with fins)'), note: DRILL_NOTE, restSeconds: 20 }),
      ]),
      block('sa-b3', t('Kraul (ohne Flossen)', 'Freestyle (no fins)'), 'single', mainSetItems('sa', SWIM_MAIN.A[level])),
      block('sa-b4', t('Pullbuoy', 'Pull buoy'), 'single', [
        item('sa-pull', 'freestyle_pullbuoy', 4, { meters: 50 }, { restSeconds: 20 }),
      ]),
      block('sa-b5', t('Brust', 'Breaststroke'), 'single', [
        item('sa-breast', 'breaststroke', 1, { meters: 500 }, { label: t('400–600 m Brust locker', '400–600 m breaststroke, easy') }),
      ]),
      block('sa-b6', t('Ausschwimmen', 'Cool-down'), 'single', [
        item('sa-cool', undefined, 1, { meters: 100 }, { label: t('100 m ausschwimmen', '100 m cool-down') }),
      ]),
    ],
    minimalBlocks: swimMinimal('sa', item('sa-min-crawl', 'freestyle', 4, { meters: 25 }, { restSeconds: 30, note: CRAWL_NOTE })),
  };
}

function swimB(level: number): WorkoutVariant {
  return {
    blocks: [
      block('sb-b1', t('Einschwimmen', 'Warm-up'), 'single', [
        item('sb-warm', undefined, 1, { meters: 300 }, { label: t('300 m locker einschwimmen', '300 m easy warm-up') }),
      ]),
      block('sb-b2', t('Drills mit Flossen', 'Drills with fins'), 'single', [
        item('sb-drills', undefined, 6, { meters: 25 }, { label: t('Drills (mit Flossen)', 'Drills (with fins)'), note: DRILL_NOTE, restSeconds: 20 }),
      ]),
      block('sb-b3', t('Kraul-Hauptserie', 'Freestyle main set'), 'single', mainSetItems('sb', SWIM_MAIN.B[level])),
      block('sb-b4', t('Pullbuoy', 'Pull buoy'), 'single', [
        item('sb-pull', 'freestyle_pullbuoy', 4, { meters: 50 }, { restSeconds: 20 }),
      ]),
      block('sb-b5', t('Brust', 'Breaststroke'), 'single', [
        item('sb-breast', 'breaststroke', 1, { meters: 400 }, { label: t('400 m Brust locker', '400 m breaststroke, easy') }),
      ]),
      block('sb-b6', t('Ausschwimmen', 'Cool-down'), 'single', [
        item('sb-cool', undefined, 1, { meters: 100 }, { label: t('100 m ausschwimmen', '100 m cool-down') }),
      ]),
    ],
    minimalBlocks: swimMinimal('sb', item('sb-min-crawl', 'freestyle', 4, { meters: 25 }, { restSeconds: 30, note: CRAWL_NOTE })),
  };
}

function swimC(level: number): WorkoutVariant {
  const longest = longestCrawl('C', level);
  return {
    blocks: [
      block('sc-b1', t('Einschwimmen', 'Warm-up'), 'single', [
        item('sc-warm', undefined, 1, { meters: 400 }, { label: t('400 m locker einschwimmen', '400 m easy warm-up') }),
      ]),
      block('sc-b2', t('Drills mit Flossen', 'Drills with fins'), 'single', [
        item('sc-drills', undefined, 4, { meters: 25 }, { label: t('Drills (mit Flossen)', 'Drills (with fins)'), note: DRILL_NOTE, restSeconds: 20 }),
      ]),
      block('sc-b3', t('Kraul-Hauptserie', 'Freestyle main set'), 'single', mainSetItems('sc', SWIM_MAIN.C[level])),
      block('sc-b4', t('Brust / gemischt', 'Breaststroke / mixed'), 'single', [
        item('sc-breast', 'breaststroke', 1, { meters: 700 }, { label: t('600–800 m Brust/gemischt', '600–800 m breaststroke/mixed') }),
      ]),
      block('sc-b5', t('Ausschwimmen', 'Cool-down'), 'single', [
        item('sc-cool', undefined, 1, { meters: 100 }, { label: t('100 m ausschwimmen', '100 m cool-down') }),
      ]),
    ],
    minimalBlocks: swimMinimal('sc', item('sc-min-crawl', 'freestyle', 2, { meters: longest }, { restSeconds: 45, note: CRAWL_NOTE })),
  };
}

const LEVELS = [1, 2, 3, 4, 5, 6];
const byLevel = (fn: (l: number) => WorkoutVariant) => Object.fromEntries(LEVELS.map((l) => [l, fn(l)])) as Record<number, WorkoutVariant>;

const SWIM_TIPS: I18n[] = [
  t('Langsam kraulen ist richtig.', 'Swimming freestyle slowly is the right way.'),
  t('Beinschlag klein und aus der Hüfte.', 'Keep the kick small and from the hip.'),
  t('Unter Wasser immer ausatmen.', 'Always breathe out underwater.'),
  t('Lass dich mal filmen.', 'Get someone to film you once in a while.'),
  t('Ein Kraulkurs für Erwachsene beschleunigt alles.', 'An adult freestyle course speeds everything up.'),
  t('Blubbern: in Bauchlage kontinuierlich durch Mund/Nase ausatmen, nie Luft anhalten.', 'Bubbles: face down, breathe out continuously through mouth and nose – never hold your breath.'),
  t('Seitlage-Beinschlag: ein Arm vorne, Ohr auf dem Arm, zum Atmen nur Kopf drehen.', 'Side kick: one arm forward, ear on the arm, rotate only your head to breathe.'),
  t('Abschlagschwimmen: eine Hand wartet vorne, bis die andere ankommt.', 'Catch-up: one hand waits in front until the other arrives.'),
];

const RUN_TIP = t('Gesprächstempo – du kannst in ganzen Sätzen reden. Etwa 6:15–6:45 min/km, langsamer ist okay.',
  'Conversational pace – you can talk in full sentences. Roughly 6:15–6:45 min/km; slower is fine.');

// ───────────────────────── Mobility ─────────────────────────
const mob = {
  calf: item('mo-calf', 'calf_stretch', 1, { seconds: 40 }, { perSide: true, note: t('30–45 s pro Seite', '30–45 s per side') }),
  lunge: item('mo-lunge', 'runners_lunge', 1, { seconds: 40 }, { perSide: true, note: t('30–45 s pro Seite', '30–45 s per side') }),
  dog: item('mo-dog', 'downward_dog_twist', 1, { seconds: 45 }),
};

const SEED_WORKOUTS_LIST: Workout[] = [
  workout({
    id: 'strength_a', category: 'strength',
    name: t('Kraft A', 'Strength A'),
    description: t('Aufwärmen, dann 4 Supersatz-Paare à 3 Runden. Equipment: Band, Stuhl/Sofa, Stufe, optional Rucksack.',
      'Warm-up, then 4 superset pairs of 3 rounds each. Equipment: band, chair/sofa, step, optional backpack.'),
    durationMin: [30, 35], minimalDurationMin: [12, 15],
    blocks: [kaWarm, kaP1, kaP2, kaP3, kaP4],
    minimalBlocks: [withSets(kaP1, 2), withSets(kaP3, 2)],
  }),
  workout({
    id: 'strength_b', category: 'strength',
    name: t('Kraft B', 'Strength B'),
    description: t('4 Supersatz-Paare à 3 Runden. Equipment: Band, Wand, Stufe.',
      '4 superset pairs of 3 rounds each. Equipment: band, wall, step.'),
    durationMin: [30, 35], minimalDurationMin: [12, 15],
    blocks: [kbP1, kbP2, kbP3, kbP4],
    minimalBlocks: [withSets(kbP1, 2), withSets(kbP3, 2)],
  }),
  workout({
    id: 'posture', category: 'posture',
    name: t('Haltung', 'Posture'),
    description: t('Ideal direkt vor dem Schwimmen. Öffnet Brust und Schultern für die Kraul-Armbewegung.',
      'Ideal right before swimming. Opens up your chest and shoulders for the freestyle arm stroke.'),
    durationMin: [12, 12], minimalDurationMin: [5, 5],
    guidedRecommended: true,
    blocks: [block('po-b1', t('Ablauf', 'Sequence'), 'single', Object.values(postureItems))],
    minimalBlocks: [block('po-b1', t('Ablauf', 'Sequence'), 'single', [postureItems.catCow, postureItems.wallAngels, postureItems.pullApart, postureItems.streamline])],
  }),
  workout({
    id: 'swim_a', category: 'swim',
    name: t('Schwimmen A – Technik', 'Swim A – Technique'), shortName: t('Schwimmen A', 'Swim A'),
    description: t('Technik-Fokus: Drills, kurze Kraul-Strecken, dann locker Brust.', 'Technique focus: drills, short freestyle repeats, then easy breaststroke.'),
    tips: SWIM_TIPS, durationMin: [60, 60], minimalDurationMin: [20, 20], autoRule: 'swimLevel',
    ...swimA(1), variantsByLevel: byLevel(swimA),
  }),
  workout({
    id: 'swim_b', category: 'swim',
    name: t('Schwimmen B – Technik + Kraul-Serien', 'Swim B – Technique + Freestyle Sets'), shortName: t('Schwimmen B', 'Swim B'),
    description: t('Etwas mehr Kraul als bei A, aber immer locker.', 'A bit more freestyle than A, but always easy.'),
    tips: SWIM_TIPS, durationMin: [60, 60], minimalDurationMin: [20, 20], autoRule: 'swimLevel',
    ...swimB(1), variantsByLevel: byLevel(swimB),
  }),
  workout({
    id: 'swim_c', category: 'swim',
    name: t('Schwimmen C – Hauptschwimmtag', 'Swim C – Main Swim Day'), shortName: t('Schwimmen C', 'Swim C'),
    description: t('Fester Termin, höchste Priorität. Längste Kraul-Anteile der Woche.', 'Fixed slot, top priority. The longest freestyle sections of the week.'),
    tips: SWIM_TIPS, durationMin: [60, 70], minimalDurationMin: [20, 20], autoRule: 'swimLevel',
    ...swimC(1), variantsByLevel: byLevel(swimC),
  }),
  workout({
    id: 'run_easy', category: 'run',
    name: t('Lauf locker', 'Easy Run'),
    description: RUN_TIP, durationMin: [35, 45], minimalDurationMin: [20, 20], autoRule: 'easyRun',
    blocks: [block('re-b1', t('Lauf', 'Run'), 'single', [item('re-run', undefined, 1, { minutes: [35, 45] }, { label: t('Lauf locker', 'Easy run'), note: t('Gesprächstempo', 'Conversational pace') })])],
    minimalBlocks: [block('re-b1', t('Lauf', 'Run'), 'single', [item('re-run-min', undefined, 1, { minutes: [20, 20] }, { label: t('Lauf locker', 'Easy run'), note: t('Gesprächstempo', 'Conversational pace') })])],
  }),
  workout({
    id: 'run_long', category: 'run',
    name: t('Langer Lauf', 'Long Run'),
    description: RUN_TIP, durationMin: [60, 60], minimalDurationMin: [30, 30], autoRule: 'longRun',
    blocks: [block('rl-b1', t('Lauf', 'Run'), 'single', [item('rl-run', undefined, 1, { minutes: [60, 60] }, { label: t('Langer Lauf', 'Long run'), note: t('Gesprächstempo', 'Conversational pace') })])],
    minimalBlocks: [block('rl-b1', t('Lauf', 'Run'), 'single', [item('rl-run-min', undefined, 1, { minutes: [30, 30] }, { label: t('Lauf locker', 'Easy run'), note: t('Gesprächstempo', 'Conversational pace') })])],
  }),
  workout({
    id: 'post_run_short', category: 'mobility',
    name: t('Nach dem Lauf (kurz)', 'Post-Run (short)'), shortName: t('Nach dem Lauf', 'Post-run'),
    durationMin: [5, 5], minimalDurationMin: [3, 3], guidedRecommended: true,
    blocks: [block('pr-b1', t('Dehnen', 'Stretch'), 'single', [mob.calf, mob.lunge, mob.dog])],
    minimalBlocks: [block('pr-b1', t('Dehnen', 'Stretch'), 'single', [mob.calf, mob.lunge])],
  }),
  workout({
    id: 'post_run_sunday', category: 'mobility',
    name: t('Nach dem Lauf (Sonntag)', 'Post-Run (Sunday)'), shortName: t('Nach dem Lauf', 'Post-run'),
    durationMin: [15, 15], minimalDurationMin: [3, 3], guidedRecommended: true,
    blocks: [block('ps-b1', t('Dehnen', 'Stretch'), 'single', [
      mob.calf, mob.lunge, mob.dog,
      item('ps-couch', 'couch_stretch', 1, { seconds: 60 }, { perSide: true }),
      item('ps-pigeon', 'pigeon', 1, { seconds: 60 }, { perSide: true }),
      item('ps-9090', 'ninety_ninety_switches', 1, { seconds: 60 }),
    ])],
    minimalBlocks: [block('ps-b1', t('Dehnen', 'Stretch'), 'single', [mob.calf, mob.lunge])],
  }),
  workout({
    id: 'deep_stretch', category: 'mobility',
    name: t('Deep Stretch', 'Deep Stretch'),
    description: t('Ganz in Ruhe, gern mit Musik.', 'Take your time – music welcome.'),
    durationMin: [20, 25], minimalDurationMin: [5, 6], guidedRecommended: true,
    blocks: [block('ds-b1', t('Ablauf', 'Sequence'), 'single', [
      item('ds-toe', 'toe_sit', 1, { seconds: 45 }),
      item('ds-heel', 'heel_sit', 1, { seconds: 45 }),
      item('ds-quad', 'quad_sit', 1, { seconds: 45 }, { note: t('Knie nur so weit es angenehm ist', 'Only as far as is comfortable for your knees') }),
      item('ds-couch', 'couch_stretch', 1, { seconds: 75 }, { perSide: true, note: t('60–90 s pro Seite', '60–90 s per side') }),
      item('ds-pigeon', 'pigeon', 1, { seconds: 75 }, { perSide: true, note: t('60–90 s pro Seite', '60–90 s per side') }),
      item('ds-9090', 'ninety_ninety_switches', 1, { seconds: 120 }),
      item('ds-malasana', 'malasana_sway', 1, { seconds: 60 }),
      item('ds-pancake', 'pancake', 1, { seconds: 60 }),
      item('ds-twist', 'lunge_twist', 1, { seconds: 30 }, { perSide: true }),
      item('ds-gomukh', 'gomukhasana_arms', 1, { seconds: 45 }, { perSide: true }),
      item('ds-lat', 'seated_lat_stretch', 1, { seconds: 30 }, { perSide: true }),
      item('ds-frog', 'frog_stretch', 1, { seconds: 60 }, { optional: true }),
    ])],
    minimalBlocks: [block('ds-b1', t('Ablauf', 'Sequence'), 'single', [
      item('ds-couch', 'couch_stretch', 1, { seconds: 75 }, { perSide: true, note: t('60–90 s pro Seite', '60–90 s per side') }),
      item('ds-pigeon', 'pigeon', 1, { seconds: 75 }, { perSide: true, note: t('60–90 s pro Seite', '60–90 s per side') }),
      item('ds-9090', 'ninety_ninety_switches', 1, { seconds: 120 }),
    ])],
  }),
  workout({
    id: 'evening', category: 'evening',
    name: t('Abendroutine', 'Evening Routine'),
    description: t('Langsam. 4 s ein, 6–8 s aus. Handy danach weglegen.', 'Slowly. Breathe in for 4 s, out for 6–8 s. Put your phone away afterwards.'),
    tips: [t('Die Wirkung kommt vor allem vom festen Ritual und der langen Ausatmung. Am meisten hilft eine regelmäßige Zubettgehzeit und 1–2 h Abstand zur letzten großen Mahlzeit.',
      'Most of the effect comes from the fixed ritual and the long exhale. A regular bedtime and 1–2 hours between your last big meal and bed help the most.')],
    durationMin: [8, 10], minimalDurationMin: [3, 3], guidedRecommended: true, habit: true,
    blocks: [block('ev-b1', t('Ablauf', 'Sequence'), 'single', [
      item('ev-catcow', 'cat_cow', 1, { reps: 6 }, { guidedSeconds: 60, note: t('Sehr langsam', 'Very slowly') }),
      item('ev-child', 'childs_pose', 1, { seconds: 60 }),
      item('ev-sphinx', 'sphinx', 1, { seconds: 60 }),
      item('ev-fig4', 'supine_figure_four', 1, { seconds: 45 }, { perSide: true }),
      item('ev-butterfly', 'supine_butterfly', 1, { seconds: 60 }),
      item('ev-ragdoll', 'ragdoll', 1, { seconds: 60 }),
      item('ev-legs', 'legs_up_the_wall', 1, { seconds: 240 }, { note: t('3–5 min, nur atmen', '3–5 min, just breathe') }),
    ])],
    minimalBlocks: [block('ev-b1', t('Ablauf', 'Sequence'), 'single', [
      item('ev-legs-min', 'legs_up_the_wall', 1, { seconds: 180 }, { note: t('Nur atmen: 4 s ein, 6–8 s aus', 'Just breathe: 4 s in, 6–8 s out') }),
    ])],
  }),
  workout({
    id: 'balance', category: 'other',
    name: t('Einbeinstand', 'Single-Leg Balance'),
    description: t('Mini-Gewohnheit beim Zähneputzen. Schwerer: Augen schließen.', 'A mini habit while brushing your teeth. Harder: close your eyes.'),
    durationMin: [2, 2], habit: true,
    blocks: [block('ba-b1', t('Gewohnheit', 'Habit'), 'single', [item('ba-1', 'single_leg_balance', 1, { seconds: 60 }, { perSide: true })])],
    minimalBlocks: [block('ba-b1', t('Gewohnheit', 'Habit'), 'single', [item('ba-1', 'single_leg_balance', 1, { seconds: 60 }, { perSide: true })])],
  }),
];

export const SEED_WORKOUTS: Workout[] = SEED_WORKOUTS_LIST;
