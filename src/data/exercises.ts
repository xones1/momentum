/**
 * Übungsbibliothek (vorinstalliert, in der App bearbeitbar).
 * Texte immer auf Deutsch und Englisch.
 */
import type { Category, Equipment, Exercise, I18n, Measure } from '../lib/types';

export const SEED_TIMESTAMP = '2026-01-01T00:00:00.000Z';

export const STRENGTH_PROGRESSION: I18n = {
  de: 'Wenn du die obere Wiederholungszahl in allen Sätzen sauber schaffst → schwerer machen (Rucksack, langsameres Tempo, Band kürzer greifen).',
  en: 'Once you hit the top of the rep range cleanly in every set, make it harder (backpack, slower tempo, shorter grip on the band).',
};

interface Def {
  id: string;
  category: Category;
  measure: Measure;
  name: I18n;
  cue: I18n;
  equipment?: Equipment[];
  tips?: I18n[];
  progression?: I18n;
}

const t = (de: string, en: string): I18n => ({ de, en });

const defs: Def[] = [
  // ───────────── Kraft ─────────────
  {
    id: 'spiderman_plank', category: 'strength', measure: 'repsPerSide',
    name: t('Spiderman Plank', 'Spiderman Plank'),
    cue: t('Aus der hohen Plank einen Fuß neben die gleichseitige Hand setzen, kurz halten, zurück. Hüfte tief.',
      'From a high plank, step one foot next to the same-side hand, pause briefly, step back. Keep your hips low.'),
  },
  {
    id: 'bulgarian_split_squat', category: 'strength', measure: 'repsPerSide',
    name: t('Bulgarian Split Squat', 'Bulgarian Split Squat'),
    cue: t('Hinterer Fuß auf Stuhl/Sofa, vorderes Knie über dem Mittelfuß, langsam absenken bis das hintere Knie fast den Boden berührt.',
      'Rear foot on a chair or sofa, front knee over the midfoot. Lower slowly until the back knee almost touches the floor.'),
    equipment: ['chair', 'backpack'],
    tips: [t('Oberkörper leicht nach vorn geneigt ist in Ordnung.', 'A slight forward lean of the torso is fine.'),
      t('Vorderer Fuß weit genug vorn, damit die Ferse am Boden bleibt.', 'Place the front foot far enough forward to keep the heel down.')],
    progression: STRENGTH_PROGRESSION,
  },
  {
    id: 'band_row', category: 'strength', measure: 'reps',
    name: t('Rudern mit Band', 'Band Row'),
    cue: t('Band auf Brusthöhe in der Tür verankern, Ellbogen eng am Körper nach hinten ziehen, Schulterblätter zusammen.',
      'Anchor the band in the door at chest height. Pull your elbows back close to your body and squeeze your shoulder blades together.'),
    equipment: ['band'],
    tips: [t('Schultern bleiben unten, weg von den Ohren.', 'Keep your shoulders down, away from your ears.')],
    progression: STRENGTH_PROGRESSION,
  },
  {
    id: 'single_leg_rdl', category: 'strength', measure: 'repsPerSide',
    name: t('Einbeiniges Kreuzheben', 'Single-Leg Romanian Deadlift'),
    cue: t('Hüfte nach hinten schieben, Rücken gerade, Standbein leicht gebeugt, freies Bein streckt nach hinten, bis der Oberkörper fast waagerecht ist.',
      'Push your hips back with a flat back and a soft standing knee. The free leg extends behind you until your torso is almost horizontal.'),
    equipment: ['backpack'],
    tips: [t('Hüfte bleibt parallel zum Boden – nicht aufdrehen.', 'Keep your hips square to the floor – don’t let them open up.')],
    progression: STRENGTH_PROGRESSION,
  },
  {
    id: 'push_up', category: 'strength', measure: 'reps',
    name: t('Liegestütze', 'Push-ups'),
    cue: t('Körper eine Linie, Ellbogen ca. 45° zum Körper. Zu schwer → Hände erhöht.',
      'Body in one straight line, elbows at about 45° to your torso. Too hard? Put your hands on something raised.'),
    progression: STRENGTH_PROGRESSION,
  },
  {
    id: 'single_leg_calf_raise', category: 'strength', measure: 'repsPerSide',
    name: t('Einbeiniges Wadenheben (exzentrisch)', 'Single-Leg Calf Raise (eccentric)'),
    cue: t('Auf einer Stufe einbeinig hochdrücken, in 3 s bis unter Stufenniveau absenken.',
      'On a step, rise up on one leg, then lower for 3 seconds until the heel drops below the step.'),
    equipment: ['step'],
    progression: STRENGTH_PROGRESSION,
  },
  {
    id: 'pallof_press', category: 'strength', measure: 'repsPerSide',
    name: t('Pallof Press', 'Pallof Press'),
    cue: t('Band seitlich auf Brusthöhe verankert, Hände vor der Brust, gerade nach vorn drücken, Rumpf gegen die Drehung stabil halten.',
      'Band anchored to your side at chest height, hands at your chest. Press straight forward and resist the rotation with your core.'),
    equipment: ['band'],
    progression: STRENGTH_PROGRESSION,
  },
  {
    id: 'rocking_plank', category: 'strength', measure: 'time',
    name: t('Rocking Plank', 'Rocking Plank'),
    cue: t('Unterarmstütz, Körper langsam über die Zehen vor und zurück schaukeln, unterer Rücken bleibt neutral.',
      'Forearm plank. Slowly rock your body forward and back over your toes while your lower back stays neutral.'),
  },
  {
    id: 'flutter_kicks', category: 'strength', measure: 'time',
    name: t('Flutter Kicks', 'Flutter Kicks'),
    cue: t('Rückenlage, unterer Rücken an den Boden drücken, gestreckte Beine knapp über dem Boden in kleinen schnellen Wechselschlägen.',
      'Lie on your back, press your lower back into the floor and make small, quick alternating kicks with straight legs just above the floor.'),
    tips: [t('Wie der Kraulbeinschlag: klein und aus der Hüfte.', 'Like the freestyle kick: small and from the hip.')],
  },
  {
    id: 'single_leg_glute_bridge', category: 'strength', measure: 'repsPerSide',
    name: t('Einbeinige Glute Bridge', 'Single-Leg Glute Bridge'),
    cue: t('Rückenlage, ein Fuß aufgestellt, anderes Bein gestreckt; Hüfte hochdrücken, oben 1 s halten.',
      'Lie on your back, one foot planted, the other leg straight. Drive your hips up and hold for 1 second at the top.'),
    progression: STRENGTH_PROGRESSION,
  },
  {
    id: 'band_pulldown', category: 'strength', measure: 'reps',
    name: t('Band Pull-Down', 'Band Pull-Down'),
    cue: t('Band oben in der Tür verankern, kniend Ellbogen Richtung Hüfte ziehen, Brust raus.',
      'Anchor the band high in the door. Kneeling, pull your elbows down toward your hips, chest up.'),
    equipment: ['band'],
    progression: STRENGTH_PROGRESSION,
  },
  {
    id: 'reverse_lunge', category: 'strength', measure: 'repsPerSide',
    name: t('Reverse Lunges', 'Reverse Lunges'),
    cue: t('Großer Schritt nach hinten, hinteres Knie Richtung Boden, über die vordere Ferse zurückdrücken.',
      'Take a big step back, lower the back knee toward the floor and drive back up through the front heel.'),
    equipment: ['backpack'],
    progression: STRENGTH_PROGRESSION,
  },
  {
    id: 'side_plank_abduction', category: 'strength', measure: 'repsPerSide',
    name: t('Seitstütz mit Abduktion', 'Side Plank with Leg Lift'),
    cue: t('Seitstütz auf dem Unterarm, oberes gestrecktes Bein langsam anheben und senken.',
      'Side plank on your forearm. Slowly raise and lower the straight top leg.'),
    tips: [t('Zu schwer → unteres Knie am Boden lassen.', 'Too hard? Keep the bottom knee on the floor.')],
    progression: STRENGTH_PROGRESSION,
  },
  {
    id: 'hip_hike', category: 'strength', measure: 'repsPerSide',
    name: t('Hip Hike (erhöht)', 'Hip Hike (on a step)'),
    cue: t('Seitlich auf einer Stufe stehen, freies Bein hängt; Becken auf der freien Seite absenken und wieder anheben, beide Knie gestreckt.',
      'Stand sideways on a step with the free leg hanging. Drop the pelvis on the free side, then lift it back up, both knees straight.'),
    equipment: ['step'],
    progression: STRENGTH_PROGRESSION,
  },
  {
    id: 'band_external_rotation', category: 'strength', measure: 'repsPerSide',
    name: t('Außenrotation mit Band', 'Band External Rotation'),
    cue: t('Ellbogen 90° am Körper (Handtuch dazwischen), Unterarm gegen das Band nach außen drehen.',
      'Elbow bent 90° at your side (towel tucked in between), rotate the forearm outward against the band.'),
    equipment: ['band'],
    progression: STRENGTH_PROGRESSION,
  },
  {
    id: 'tibialis_raise', category: 'strength', measure: 'reps',
    name: t('Tibialis Raises', 'Tibialis Raises'),
    cue: t('Rücken an der Wand, Fersen ca. 30 cm vor der Wand, Fußspitzen so hoch wie möglich ziehen.',
      'Back against the wall, heels about 30 cm in front of it. Pull your toes up as high as you can.'),
    equipment: ['wall'],
    progression: STRENGTH_PROGRESSION,
  },
  {
    id: 'seated_leg_raise', category: 'strength', measure: 'repsPerSide',
    name: t('Sitzendes Beinheben', 'Seated Leg Raise'),
    cue: t('Langsitz, Hände neben den Knien, gestrecktes Bein einige Zentimeter anheben, kurz halten.',
      'Sit with legs straight, hands beside your knees. Lift one straight leg a few centimetres and hold briefly.'),
    progression: STRENGTH_PROGRESSION,
  },

  // ───────────── Haltung ─────────────
  {
    id: 'cat_cow', category: 'posture', measure: 'reps',
    name: t('Cat/Cow', 'Cat-Cow'),
    cue: t('Vierfüßlerstand, Rücken abwechselnd rund machen und durchhängen lassen, mit dem Atem.',
      'On all fours, alternate between rounding and arching your back, moving with your breath.'),
  },
  {
    id: 'wall_angels', category: 'posture', measure: 'reps',
    name: t('Wall Angels', 'Wall Angels'),
    cue: t('Rücken, Hinterkopf und Arme an der Wand, Arme wie beim Schneeengel hoch und runter schieben ohne Kontakt zu verlieren.',
      'Back, head and arms against the wall. Slide your arms up and down like a snow angel without losing contact.'),
    equipment: ['wall'],
  },
  {
    id: 'scapular_push_up', category: 'posture', measure: 'reps',
    name: t('Scapular Push-ups', 'Scapular Push-ups'),
    cue: t('Hohe Plank, Arme gestreckt; nur die Schulterblätter zusammen- und auseinanderziehen.',
      'High plank with straight arms. Only move your shoulder blades together and apart.'),
  },
  {
    id: 'band_pull_apart', category: 'posture', measure: 'reps',
    name: t('Band Pull-Aparts', 'Band Pull-Aparts'),
    cue: t('Band schulterbreit vor der Brust, gestreckte Arme seitlich auseinanderziehen bis zur Brust.',
      'Hold the band shoulder-width in front of your chest and pull it apart with straight arms until it touches your chest.'),
    equipment: ['band'],
  },
  {
    id: 'face_pull', category: 'posture', measure: 'reps',
    name: t('Face Pulls', 'Face Pulls'),
    cue: t('Band auf Kopfhöhe verankert, zum Gesicht ziehen, Ellbogen hoch und außen, am Ende Hände nach hinten drehen.',
      'Band anchored at head height. Pull toward your face with elbows high and wide, rotating your hands back at the end.'),
    equipment: ['band'],
  },
  {
    id: 'band_pull_around', category: 'posture', measure: 'reps',
    name: t('Pull Around mit Band', 'Band Pass-Through'),
    cue: t('Band weit greifen, mit gestreckten Armen über den Kopf nach hinten und zurück führen. Griff breit genug, ohne Schmerz.',
      'Take a wide grip on the band and move it over your head and behind you with straight arms, then back. Grip wide enough to stay pain-free.'),
    equipment: ['band'],
  },
  {
    id: 'ninety_ninety_streamline', category: 'posture', measure: 'reps',
    name: t('90/90 to Streamline', '90/90 to Streamline'),
    cue: t('Rückenlage, Knie angewinkelt, Arme in 90/90-Position am Boden; über den Kopf in die Stromlinie schieben und zurück, unterer Rücken bleibt am Boden.',
      'Lie on your back with knees bent and arms in a 90/90 position on the floor. Slide them overhead into a streamline and back, keeping your lower back down.'),
  },
  {
    id: 'reverse_table_top', category: 'posture', measure: 'time',
    name: t('Reverse Table Top', 'Reverse Tabletop'),
    cue: t('Aus dem Sitz Hüfte hochdrücken bis der Körper einen Tisch bildet, Brust öffnen, Kopf neutral.',
      'From sitting, push your hips up until your body forms a tabletop. Open your chest, head neutral.'),
  },
  {
    id: 'seated_lat_stretch', category: 'posture', measure: 'timePerSide',
    name: t('Seated Lat Stretch', 'Seated Lat Stretch'),
    cue: t('Im Sitzen einen Arm über den Kopf, zur Gegenseite neigen, Dehnung seitlich am Rumpf.',
      'Seated, reach one arm overhead and lean to the opposite side. Feel the stretch along the side of your torso.'),
  },

  // ───────────── Mobility / Stretching ─────────────
  {
    id: 'calf_stretch', category: 'mobility', measure: 'timePerSide',
    name: t('Calf Stretch', 'Calf Stretch'),
    cue: t('An der Wand, hinteres Bein gestreckt, Ferse am Boden.', 'At the wall, back leg straight, heel on the floor.'),
    equipment: ['wall'],
  },
  {
    id: 'runners_lunge', category: 'mobility', measure: 'timePerSide',
    name: t('Runner’s Lunge', 'Runner’s Lunge'),
    cue: t('Tiefer Ausfallschritt, Hände neben dem vorderen Fuß, Hüfte sinken lassen.',
      'Deep lunge with your hands beside the front foot. Let your hips sink.'),
  },
  {
    id: 'downward_dog_twist', category: 'mobility', measure: 'time',
    name: t('Downward Dog mit Leg Twist', 'Downward Dog with Leg Twist'),
    cue: t('Herabschauender Hund, Fersen abwechselnd Richtung Boden, ein Bein anheben und Hüfte öffnen.',
      'Downward dog, pedalling your heels toward the floor. Lift one leg and open the hip.'),
  },
  {
    id: 'couch_stretch', category: 'mobility', measure: 'timePerSide',
    name: t('Couch Stretch', 'Couch Stretch'),
    cue: t('Hinteres Knie an der Sofa-/Wandkante, Fußrücken an der Wand/Lehne, aufrecht, Gesäß anspannen.',
      'Back knee at the edge of the sofa or wall, top of the foot against the wall or backrest. Stay upright and squeeze your glutes.'),
    equipment: ['wall'],
  },
  {
    id: 'pigeon', category: 'mobility', measure: 'timePerSide',
    name: t('Pigeon', 'Pigeon Pose'),
    cue: t('Vorderes Bein angewinkelt vor dem Körper, hinteres Bein gestreckt, Oberkörper aufrecht oder nach vorn ablegen.',
      'Front leg bent in front of you, back leg extended. Keep your torso upright or fold forward.'),
  },
  {
    id: 'ninety_ninety_switches', category: 'mobility', measure: 'time',
    name: t('90/90 Switches', '90/90 Switches'),
    cue: t('Im Sitz beide Beine 90° gebeugt, Knie kontrolliert von einer Seite zur anderen kippen.',
      'Seated with both legs bent at 90°, tip your knees from one side to the other with control.'),
  },
  {
    id: 'malasana_sway', category: 'mobility', measure: 'time',
    name: t('Malasana + Sway', 'Deep Squat Sway'),
    cue: t('Tiefe Hocke, Fersen am Boden (ggf. unterlegen), langsam von Seite zu Seite wiegen.',
      'Deep squat with heels down (prop them up if needed). Slowly sway from side to side.'),
  },
  {
    id: 'pancake', category: 'mobility', measure: 'time',
    name: t('Pancake', 'Pancake Stretch'),
    cue: t('Grätschsitz, mit geradem Rücken aus der Hüfte nach vorn lehnen.',
      'Sit with legs wide apart and hinge forward from the hips with a straight back.'),
  },
  {
    id: 'lunge_twist', category: 'mobility', measure: 'timePerSide',
    name: t('Lunge Twist', 'Lunge Twist'),
    cue: t('Tiefer Ausfallschritt, Oberkörper zur Seite des vorderen Beins aufdrehen, Arm nach oben.',
      'Deep lunge. Rotate your torso toward the front leg and reach that arm up.'),
  },
  {
    id: 'gomukhasana_arms', category: 'mobility', measure: 'timePerSide',
    name: t('Gomukhasana (Arme)', 'Cow Face Arms'),
    cue: t('Ein Arm von oben, einer von unten hinter den Rücken, Hände greifen sich (oder Band dazwischen).',
      'One arm reaches down from above, the other up from below behind your back. Clasp your hands, or hold a band between them.'),
    equipment: ['band'],
  },
  {
    id: 'frog_stretch', category: 'mobility', measure: 'time',
    name: t('Frog Stretch', 'Frog Stretch'),
    cue: t('Vierfüßler, Knie weit auseinander, Unterschenkel parallel, Hüfte langsam nach hinten.',
      'On all fours with knees wide and shins parallel, slowly shift your hips back.'),
  },
  {
    id: 'toe_sit', category: 'mobility', measure: 'time',
    name: t('Toe Sit', 'Toe Sit'),
    cue: t('Kniend auf den aufgestellten Zehen sitzen.', 'Kneel and sit back on your tucked toes.'),
  },
  {
    id: 'heel_sit', category: 'mobility', measure: 'time',
    name: t('Heel Sit (Seiza)', 'Heel Sit (Seiza)'),
    cue: t('Kniend auf den Fersen sitzen, Fußrücken am Boden.', 'Kneel and sit on your heels with the tops of your feet on the floor.'),
  },
  {
    id: 'quad_sit', category: 'mobility', measure: 'time',
    name: t('Quad Sit', 'Reclined Quad Stretch'),
    cue: t('Aus dem Fersensitz Hände hinter dem Körper aufstützen und zurücklehnen.',
      'From the heel sit, place your hands behind you and lean back.'),
    tips: [t('Knie nur so weit beugen, wie es angenehm ist.', 'Only bend your knees as far as feels comfortable.')],
  },

  // ───────────── Abend ─────────────
  {
    id: 'childs_pose', category: 'evening', measure: 'time',
    name: t('Child’s Pose', 'Child’s Pose'),
    cue: t('Kniend auf die Fersen, Oberkörper nach vorn ablegen, Arme lang.',
      'Kneel, sit back on your heels and fold forward with your arms stretched out.'),
  },
  {
    id: 'sphinx', category: 'evening', measure: 'time',
    name: t('Sphinx', 'Sphinx Pose'),
    cue: t('Bauchlage, auf die Unterarme stützen, Brust sanft heben.', 'Lie on your stomach, prop yourself on your forearms and gently lift your chest.'),
  },
  {
    id: 'supine_figure_four', category: 'evening', measure: 'timePerSide',
    name: t('Figure 4 im Liegen', 'Supine Figure Four'),
    cue: t('Rückenlage, Knöchel auf das gegenüberliegende Knie, Oberschenkel zur Brust ziehen.',
      'On your back, cross one ankle over the opposite knee and draw that thigh toward your chest.'),
  },
  {
    id: 'supine_butterfly', category: 'evening', measure: 'time',
    name: t('Butterfly im Liegen', 'Reclined Butterfly'),
    cue: t('Rückenlage, Fußsohlen zusammen, Knie nach außen fallen lassen.', 'On your back, soles of the feet together, let your knees fall open.'),
  },
  {
    id: 'ragdoll', category: 'evening', measure: 'time',
    name: t('Forward Fold (Ragdoll)', 'Ragdoll Forward Fold'),
    cue: t('Stehend mit weichen Knien nach vorn hängen lassen, Ellbogen greifen, Kopf locker.',
      'Standing with soft knees, hang forward, hold your elbows and let your head relax.'),
  },
  {
    id: 'legs_up_the_wall', category: 'evening', measure: 'time',
    name: t('Legs up the Wall', 'Legs Up the Wall'),
    cue: t('Rückenlage, Gesäß nah an der Wand, Beine gestreckt an die Wand. Nur atmen.',
      'Lie on your back with your hips close to the wall and your legs straight up the wall. Just breathe.'),
    equipment: ['wall'],
  },
  {
    id: 'single_leg_balance', category: 'evening', measure: 'timePerSide',
    name: t('Einbeinstand', 'Single-Leg Balance'),
    cue: t('Auf einem Bein stehen (z. B. beim Zähneputzen).', 'Stand on one leg (for example while brushing your teeth).'),
    progression: t('Schwerer: Augen schließen.', 'Harder: close your eyes.'),
  },

  // ───────────── Schwimmen ─────────────
  {
    id: 'drill_bubbles', category: 'swim', measure: 'distance',
    name: t('Blubbern', 'Bubble Drill'),
    cue: t('In Bauchlage kontinuierlich durch Mund/Nase ausatmen, nie Luft anhalten.',
      'Face down, breathe out continuously through your mouth and nose – never hold your breath.'),
    equipment: ['fins'],
  },
  {
    id: 'drill_side_kick', category: 'swim', measure: 'distance',
    name: t('Seitlage-Beinschlag', 'Side Kick'),
    cue: t('Ein Arm vorne, Ohr auf dem Arm, zum Atmen nur Kopf drehen.',
      'One arm extended, ear resting on that arm; rotate only your head to breathe.'),
    equipment: ['fins'],
  },
  {
    id: 'drill_catch_up', category: 'swim', measure: 'distance',
    name: t('Abschlagschwimmen', 'Catch-Up Drill'),
    cue: t('Eine Hand wartet vorne, bis die andere ankommt.', 'One hand waits in front until the other one arrives.'),
    equipment: ['fins'],
  },
  {
    id: 'freestyle', category: 'swim', measure: 'distance',
    name: t('Kraul', 'Freestyle'),
    cue: t('Langsam und entspannt, Fokus Ausatmen.', 'Slow and relaxed, focus on breathing out.'),
  },
  {
    id: 'freestyle_pullbuoy', category: 'swim', measure: 'distance',
    name: t('Kraul mit Pullbuoy', 'Freestyle with Pull Buoy'),
    cue: t('Beine aus, Wasserlage und Armzug spüren.', 'Legs off – feel your body position and your pull.'),
    equipment: ['pullbuoy'],
  },
  {
    id: 'breaststroke', category: 'swim', measure: 'distance',
    name: t('Brust', 'Breaststroke'),
    cue: t('Locker und gleichmäßig.', 'Easy and steady.'),
  },
  {
    id: 'backstroke', category: 'swim', measure: 'distance',
    name: t('Rücken', 'Backstroke'),
    cue: t('Locker, Blick zur Decke.', 'Easy, eyes on the ceiling.'),
  },
];

export const SEED_EXERCISES: Exercise[] = defs.map((d) => ({
  ...d,
  isCustom: false,
  createdAt: SEED_TIMESTAMP,
  updatedAt: SEED_TIMESTAMP,
}));
