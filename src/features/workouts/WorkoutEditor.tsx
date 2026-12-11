/**
 * Workout-Editor (Baukasten): Blöcke (Einzeln/Supersatz/Zirkel), Zeilen aus der
 * Bibliothek oder als Freitext, Drag-Sortierung, Normal- und Minimalversion,
 * Kraul-Stufen, Speichern/Duplizieren/Löschen/Einplanen/Standard wiederherstellen.
 */
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { DndContext, PointerSensor, KeyboardSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CalendarPlus, CaretDown, Copy, DotsSixVertical, Plus, TextT, Trash, ArrowCounterClockwise } from '@phosphor-icons/react';
import { db } from '../../lib/db';
import { useExerciseMap, useExercises, useLang, useToday } from '../../lib/hooks';
import { deleteWorkout, duplicateWorkout, newId, restoreDefaultWorkout, saveWorkout } from '../../lib/actions';
import { useUI } from '../../lib/ui';
import { fmtSetsTarget, itemName, tr } from '../../lib/format';
import { nowISO } from '../../lib/dates';
import { MAX_SWIM_LEVEL } from '../../lib/program';
import { SEED_WORKOUTS } from '../../data/workouts';
import { CATEGORIES, type BlockType, type Category, type Exercise, type I18n, type Workout, type WorkoutBlock, type WorkoutItem } from '../../lib/types';
import { Button, CategoryIcon, Chip, Chips, Group, IconButton, Page, PageHeader, Row, Segmented, Stepper, Switch, uiStyles as u } from '../../components/ui';
import { Sheet } from '../../components/Sheet';
import { SearchField, SessionFormSheet } from '../../components/SessionSheets';
import s from './Workouts.module.css';

type Version = 'normal' | 'minimal';
type TargetKind = 'reps' | 'seconds' | 'meters' | 'minutes';

function emptyWorkout(): Workout {
  const now = nowISO();
  return {
    id: newId('w'), name: { de: '', en: '' }, category: 'strength', durationMin: [20, 30], blocks: [], minimalBlocks: [],
    isCustom: true, createdAt: now, updatedAt: now,
  };
}

function targetKind(i: WorkoutItem): TargetKind {
  if (i.target.seconds !== undefined) return 'seconds';
  if (i.target.meters !== undefined) return 'meters';
  if (i.target.minutes !== undefined) return 'minutes';
  return 'reps';
}

/** Text in der aktuellen Sprache setzen; die andere Sprache übernimmt ihn, solange sie leer/gleich war. */
function setText(prev: I18n | undefined, lang: 'de' | 'en', value: string): I18n {
  const other = lang === 'de' ? 'en' : 'de';
  const p = prev ?? { de: '', en: '' };
  const mirror = !p[other] || p[other] === p[lang];
  return { ...p, [lang]: value, ...(mirror ? { [other]: value } : {}) } as I18n;
}

export function WorkoutEditor() {
  const { t } = useTranslation();
  const lang = useLang();
  const nav = useNavigate();
  const { id } = useParams();
  const toast = useUI((st) => st.showToast);
  const today = useToday();
  const exercises = useExerciseMap();
  const [draft, setDraft] = useState<Workout | null>(null);
  const [version, setVersion] = useState<Version>('normal');
  const [level, setLevel] = useState(1);
  const [dirty, setDirty] = useState(false);
  const [picker, setPicker] = useState<{ blockId: string } | null>(null);
  const [scheduling, setScheduling] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      if (id === 'new') setDraft(emptyWorkout());
      else {
        const w = await db.workouts.get(id!);
        if (w) setDraft(structuredClone(w));
      }
    })();
  }, [id]);

  if (!draft) return null;
  const isNew = id === 'new';
  const levelMode = draft.autoRule === 'swimLevel' && !!draft.variantsByLevel;
  const variant = levelMode ? draft.variantsByLevel![level] : { blocks: draft.blocks, minimalBlocks: draft.minimalBlocks };
  const blocks = version === 'normal' ? variant.blocks : variant.minimalBlocks;

  const update = (patch: Partial<Workout>) => {
    setDraft({ ...draft, ...patch });
    setDirty(true);
  };

  const setBlocks = (next: WorkoutBlock[]) => {
    const key = version === 'normal' ? 'blocks' : 'minimalBlocks';
    if (levelMode) {
      const v = { ...draft.variantsByLevel![level], [key]: next };
      const variants = { ...draft.variantsByLevel!, [level]: v };
      update({ variantsByLevel: variants, ...(level === 1 ? { [key]: next } : {}) });
    } else update({ [key]: next } as Partial<Workout>);
  };

  const updateBlock = (bid: string, patch: Partial<WorkoutBlock>) => setBlocks(blocks.map((b) => (b.id === bid ? { ...b, ...patch } : b)));
  const updateItem = (bid: string, iid: string, patch: Partial<WorkoutItem>) =>
    setBlocks(blocks.map((b) => (b.id === bid ? { ...b, items: b.items.map((i) => (i.id === iid ? { ...i, ...patch } : i)) } : b)));

  const addBlock = (type: BlockType) => {
    const n = blocks.length + 1;
    const title: I18n = type === 'single' ? { de: `Block ${n}`, en: `Block ${n}` } : type === 'superset' ? { de: `Paar ${n}`, en: `Pair ${n}` } : { de: `Zirkel ${n}`, en: `Circuit ${n}` };
    setBlocks([...blocks, { id: newId('b'), title, type, rounds: type === 'single' ? undefined : 3, items: [] }]);
  };

  const addItem = (bid: string, item: WorkoutItem) => {
    const b = blocks.find((x) => x.id === bid);
    if (!b) return;
    const withSets = b.type !== 'single' ? { ...item, sets: b.rounds ?? 3 } : item;
    updateBlock(bid, { items: [...b.items, withSets] });
  };

  const derive = () => {
    // Vorschlag: bei Supersätzen/Zirkeln jeder zweite Block (z. B. Paar 1 + Paar 3),
    // sonst die erste Hälfte der Übungen – jeweils mit weniger Runden/Sätzen.
    const source = variant.blocks;
    const multi = source.filter((b) => b.type !== 'single');
    const picked = multi.length >= 2
      ? multi.filter((_, i) => i % 2 === 0).slice(0, 2)
      : source.slice(0, 2).map((b) => ({ ...b, items: b.items.slice(0, Math.max(1, Math.ceil(b.items.length / 2))) }));
    const next = structuredClone(picked).map((b) => ({
      ...b,
      rounds: b.rounds ? Math.max(1, b.rounds - 1) : undefined,
      items: b.items.map((i) => ({ ...i, sets: Math.max(1, i.sets > 2 ? i.sets - 1 : i.sets) })),
    }));
    setBlocks(next);
  };

  const save = async () => {
    if (!draft.name.de.trim() && !draft.name.en.trim()) {
      setError(t('workouts.nameRequired'));
      return;
    }
    const name = { de: draft.name.de.trim() || draft.name.en.trim(), en: draft.name.en.trim() || draft.name.de.trim() };
    await saveWorkout({ ...draft, name });
    setDirty(false);
    toast(t('session.saved'));
    if (isNew) nav(`/workouts/w/${draft.id}`, { replace: true });
  };

  const remove = async () => {
    const undo = await deleteWorkout(draft);
    nav('/workouts', { replace: true });
    toast(t('workouts.deleted'), { label: t('common.undo'), run: undo });
  };

  const duplicate = async () => {
    const copy = await duplicateWorkout(draft);
    toast(t('workouts.duplicated'));
    nav(`/workouts/w/${copy.id}`);
  };

  const restore = async () => {
    await restoreDefaultWorkout(draft.id);
    const fresh = SEED_WORKOUTS.find((w) => w.id === draft.id);
    if (fresh) setDraft(structuredClone(fresh));
    setDirty(false);
    toast(t('workouts.restored'));
  };

  return (
    <Page>
      <PageHeader
        back={{ label: t('tabs.workouts'), to: '/workouts' }}
        title={isNew ? t('workouts.newWorkout') : tr(draft.name, lang) || t('workouts.editWorkout')}
        actions={<Button variant="primary" size="small" disabled={!dirty && !isNew} onClick={save}>{t('common.save')}</Button>}
      />

      <div className={u.formStack}>
        <div className={u.fieldRow}>
          <div>
            <label className="label" htmlFor="we-de">{t('workouts.nameDe')}</label>
            <input id="we-de" className="field" value={draft.name.de} onChange={(e) => { setError(''); update({ name: { ...draft.name, de: e.target.value } }); }} />
          </div>
          <div>
            <label className="label" htmlFor="we-en">{t('workouts.nameEn')}</label>
            <input id="we-en" className="field" value={draft.name.en} onChange={(e) => { setError(''); update({ name: { ...draft.name, en: e.target.value } }); }} />
          </div>
        </div>
        {error && <p className={s.error}>{error}</p>}

        <div>
          <span className="label">{t('workouts.category')}</span>
          <Chips>
            {CATEGORIES.map((c) => (
              <Chip key={c} active={draft.category === c} onClick={() => update({ category: c as Category })}>{t(`cat.${c}`)}</Chip>
            ))}
          </Chips>
        </div>

        <div>
          <label className="label" htmlFor="we-desc">{t('workouts.description')}</label>
          <textarea id="we-desc" className="field" rows={2} value={tr(draft.description, lang)} onChange={(e) => update({ description: setText(draft.description, lang, e.target.value) })} />
        </div>

        <div className={u.fieldRow}>
          <div>
            <label className="label" htmlFor="we-d1">{t('workouts.durationFrom')}</label>
            <input id="we-d1" className="field num" type="number" inputMode="numeric" min={1} value={draft.durationMin[0]}
              onChange={(e) => update({ durationMin: [Number(e.target.value), Math.max(Number(e.target.value), draft.durationMin[1])] })} />
          </div>
          <div>
            <label className="label" htmlFor="we-d2">{t('workouts.durationTo')}</label>
            <input id="we-d2" className="field num" type="number" inputMode="numeric" min={1} value={draft.durationMin[1]}
              onChange={(e) => update({ durationMin: [draft.durationMin[0], Number(e.target.value)] })} />
          </div>
        </div>
        {(draft.autoRule === 'easyRun' || draft.autoRule === 'longRun') && <p className="caption" style={{ margin: 0 }}>{t('workouts.autoDuration')}</p>}
        <Group>
          <Row title={t('workouts.habit')} subtitle={t('workouts.habitHint')}
            trailing={<Switch checked={!!draft.habit} onChange={(v) => update({ habit: v || undefined })} label={t('workouts.habit')} />} />
          <Row title={t('train.guided')} subtitle={t('train.guidedHint')}
            trailing={<Switch checked={!!draft.guidedRecommended} onChange={(v) => update({ guidedRecommended: v || undefined })} label={t('train.guided')} />} />
        </Group>
      </div>

      {levelMode && (
        <div className={s.levelPick}>
          <span className="label">{t('workouts.editLevel')}</span>
          <Segmented value={level} onChange={setLevel} options={Array.from({ length: MAX_SWIM_LEVEL }, (_, i) => ({ value: i + 1, label: String(i + 1) }))} />
        </div>
      )}

      <div className={s.versionTabs}>
        <Segmented value={version} onChange={setVersion} options={[{ value: 'normal', label: t('workouts.normal') }, { value: 'minimal', label: t('workouts.minimal') }]} />
      </div>

      {version === 'minimal' && (
        <div className={s.deriveRow}>
          <Button variant="secondary" size="small" onClick={derive} disabled={!variant.blocks.length}>{t('workouts.derive')}</Button>
          <span className="caption">{t('workouts.deriveHint')}</span>
        </div>
      )}

      <BlocksEditor
        blocks={blocks}
        exercises={exercises}
        onChange={setBlocks}
        onUpdateBlock={updateBlock}
        onUpdateItem={updateItem}
        onAddExercise={(bid) => setPicker({ blockId: bid })}
        onAddText={(bid) => addItem(bid, { id: newId('i'), label: { de: '', en: '' }, sets: 1, target: { meters: 100 } })}
      />

      <div className={s.addBlock}>
        <span className="label">{t('workouts.addBlock')}</span>
        <div className={s.addBlockBtns}>
          {(['single', 'superset', 'circuit'] as BlockType[]).map((bt) => (
            <Button key={bt} variant="secondary" size="small" icon={<Plus size={16} />} onClick={() => addBlock(bt)}>{t(`workouts.${bt}`)}</Button>
          ))}
        </div>
      </div>

      {!isNew && (
        <Group className={s.actions}>
          <Row leading={<CalendarPlus size={22} />} title={t('workouts.schedule')} onClick={() => setScheduling(true)} />
          <Row leading={<Copy size={22} />} title={t('workouts.duplicate')} onClick={duplicate} />
          {!draft.isCustom && <Row leading={<ArrowCounterClockwise size={22} />} title={t('workouts.restore')} onClick={restore} />}
          <Row leading={<Trash size={22} />} title={t('common.delete')} onClick={remove} />
        </Group>
      )}

      <ExercisePickerSheet
        open={!!picker}
        onClose={() => setPicker(null)}
        onPick={(ex) => {
          if (!picker) return;
          const target = ex.measure === 'time' || ex.measure === 'timePerSide' ? { seconds: 30 } : ex.measure === 'distance' ? { meters: 50 } : { reps: [8, 12] as [number, number] };
          addItem(picker.blockId, { id: newId('i'), exerciseId: ex.id, sets: 3, target, perSide: ex.measure === 'repsPerSide' || ex.measure === 'timePerSide' });
          setPicker(null);
        }}
      />
      {scheduling && <SessionFormSheet open initial={{ date: today, workoutId: draft.id }} onClose={() => setScheduling(false)} />}
    </Page>
  );
}

// ───────────────────────── Blöcke ─────────────────────────

function BlocksEditor({
  blocks, exercises, onChange, onUpdateBlock, onUpdateItem, onAddExercise, onAddText,
}: {
  blocks: WorkoutBlock[]; exercises: Map<string, Exercise>; onChange: (b: WorkoutBlock[]) => void;
  onUpdateBlock: (id: string, p: Partial<WorkoutBlock>) => void; onUpdateItem: (bid: string, iid: string, p: Partial<WorkoutItem>) => void;
  onAddExercise: (bid: string) => void; onAddText: (bid: string) => void;
}) {
  const { t } = useTranslation();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = (e: DragEndEvent) => {
    const a = String(e.active.id);
    const o = e.over ? String(e.over.id) : null;
    if (!o || a === o) return;
    if (a.startsWith('block:') && o.startsWith('block:')) {
      const from = blocks.findIndex((b) => `block:${b.id}` === a);
      const to = blocks.findIndex((b) => `block:${b.id}` === o);
      onChange(arrayMove(blocks, from, to));
      return;
    }
    if (a.startsWith('item:') && o.startsWith('item:')) {
      const [, ab, ai] = a.split(':');
      const [, ob, oi] = o.split(':');
      if (ab !== ob) return;
      const b = blocks.find((x) => x.id === ab)!;
      const from = b.items.findIndex((i) => i.id === ai);
      const to = b.items.findIndex((i) => i.id === oi);
      onUpdateBlock(ab, { items: arrayMove(b.items, from, to) });
    }
  };

  if (!blocks.length) return <p className="muted">{t('workouts.noBlocks')}</p>;
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={blocks.map((b) => `block:${b.id}`)} strategy={verticalListSortingStrategy}>
        <div className={s.blocks}>
          {blocks.map((b) => (
            <BlockCard key={b.id} block={b} exercises={exercises}
              onUpdate={(p) => onUpdateBlock(b.id, p)}
              onRemove={() => onChange(blocks.filter((x) => x.id !== b.id))}
              onUpdateItem={(iid, p) => onUpdateItem(b.id, iid, p)}
              onAddExercise={() => onAddExercise(b.id)}
              onAddText={() => onAddText(b.id)} />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

function BlockCard({
  block, exercises, onUpdate, onRemove, onUpdateItem, onAddExercise, onAddText,
}: {
  block: WorkoutBlock; exercises: Map<string, Exercise>; onUpdate: (p: Partial<WorkoutBlock>) => void; onRemove: () => void;
  onUpdateItem: (iid: string, p: Partial<WorkoutItem>) => void; onAddExercise: () => void; onAddText: () => void;
}) {
  const { t } = useTranslation();
  const lang = useLang();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: `block:${block.id}` });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.6 : 1 };
  const rounds = block.rounds ?? Math.max(1, ...block.items.map((i) => i.sets));

  const setType = (type: BlockType) => {
    if (type === 'single') onUpdate({ type, rounds: undefined });
    else onUpdate({ type, rounds, items: block.items.map((i) => ({ ...i, sets: rounds })) });
  };

  return (
    <section ref={setNodeRef} style={style} className={s.blockCard}>
      <div className={s.blockTop}>
        <button type="button" className={s.handle} aria-label={t('workouts.dragHandle')} {...attributes} {...listeners}>
          <DotsSixVertical size={20} weight="bold" />
        </button>
        <input className={`field ${s.blockTitleInput}`} aria-label={t('workouts.blockTitle')} value={tr(block.title, lang)}
          onChange={(e) => onUpdate({ title: setText(block.title, lang, e.target.value) })} />
        <IconButton label={t('workouts.removeBlock')} onClick={onRemove}><Trash size={20} /></IconButton>
      </div>
      <div className={s.blockMeta}>
        <Segmented value={block.type} onChange={setType} options={[
          { value: 'single', label: t('workouts.single') },
          { value: 'superset', label: t('workouts.superset') },
          { value: 'circuit', label: t('workouts.circuit') },
        ]} />
        {block.type !== 'single' && (
          <div className={s.roundsRow}>
            <span>{t('workouts.rounds')}</span>
            <Stepper value={rounds} min={1} max={10} label={t('workouts.rounds')}
              onChange={(v) => onUpdate({ rounds: v, items: block.items.map((i) => ({ ...i, sets: v })) })} />
          </div>
        )}
      </div>

      <SortableContext items={block.items.map((i) => `item:${block.id}:${i.id}`)} strategy={verticalListSortingStrategy}>
        <div className={s.itemList}>
          {block.items.map((i) => (
            <ItemEditor key={i.id} blockId={block.id} item={i} single={block.type === 'single'} exercises={exercises}
              onChange={(p) => onUpdateItem(i.id, p)}
              onRemove={() => onUpdate({ items: block.items.filter((x) => x.id !== i.id) })} />
          ))}
        </div>
      </SortableContext>

      <div className={s.addItem}>
        <Button variant="plain" size="small" icon={<Plus size={16} />} onClick={onAddExercise}>{t('workouts.addExercise')}</Button>
        <Button variant="plain" size="small" icon={<TextT size={16} />} onClick={onAddText}>{t('workouts.addFreeText')}</Button>
      </div>
    </section>
  );
}

function ItemEditor({
  blockId, item, single, exercises, onChange, onRemove,
}: {
  blockId: string; item: WorkoutItem; single: boolean; exercises: Map<string, Exercise>;
  onChange: (p: Partial<WorkoutItem>) => void; onRemove: () => void;
}) {
  const { t } = useTranslation();
  const lang = useLang();
  const isText = !item.exerciseId;
  const [open, setOpen] = useState(isText && !tr(item.label, lang));
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: `item:${blockId}:${item.id}` });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.6 : 1 };
  const kind = targetKind(item);
  const ex = item.exerciseId ? exercises.get(item.exerciseId) : undefined;
  const reps = item.target.reps;
  const [rFrom, rTo] = Array.isArray(reps) ? reps : [reps ?? 10, reps ?? 10];
  const [mFrom, mTo] = item.target.minutes ?? [30, 30];

  const setKind = (k: TargetKind) => {
    const target = k === 'reps' ? { reps: 10 } : k === 'seconds' ? { seconds: 30 } : k === 'meters' ? { meters: 50 } : { minutes: [30, 30] as [number, number] };
    onChange({ target });
  };

  return (
    <div ref={setNodeRef} style={style} className={s.itemCard}>
      <div className={s.itemTop}>
        <button type="button" className={s.handle} aria-label={t('workouts.dragHandle')} {...attributes} {...listeners}>
          <DotsSixVertical size={18} weight="bold" />
        </button>
        <button type="button" className={s.itemSummary} onClick={() => setOpen(!open)} aria-expanded={open}>
          {ex && <CategoryIcon category={ex.category} size={26} />}
          <span className={s.itemSummaryText}>
            <span className={s.itemName}>{itemName(item, exercises, lang) || t('workouts.freeTextPlaceholder')}</span>
            <span className="caption num">{fmtSetsTarget(item)}</span>
          </span>
          <CaretDown size={16} className={open ? s.chevOpen : s.chev} />
        </button>
      </div>
      {open && (
        <div className={s.itemBody}>
          {isText && (
            <div>
              <label className="label">{t('workouts.addFreeText')}</label>
              <input className="field" placeholder={t('workouts.freeTextPlaceholder')} value={tr(item.label, lang)}
                onChange={(e) => onChange({ label: setText(item.label, lang, e.target.value) })} />
            </div>
          )}
          <div>
            <span className="label">{t('workouts.target')}</span>
            <Segmented value={kind} onChange={setKind} options={[
              { value: 'reps', label: t('workouts.reps') },
              { value: 'seconds', label: t('workouts.seconds') },
              { value: 'meters', label: t('workouts.meters') },
              { value: 'minutes', label: t('workouts.minutes') },
            ]} />
          </div>
          <div className={s.itemGrid}>
            {single && (
              <NumField label={t('workouts.sets')} value={item.sets} min={1} onChange={(v) => onChange({ sets: Math.max(1, v) })} />
            )}
            {kind === 'reps' && (
              <>
                <NumField label={t('workouts.reps')} value={rFrom} min={1} onChange={(v) => onChange({ target: { reps: v === rTo ? v : [v, Math.max(v, rTo)] } })} />
                <NumField label={t('workouts.repsTo')} value={rTo} min={1} onChange={(v) => onChange({ target: { reps: v === rFrom ? v : [rFrom, Math.max(rFrom, v)] } })} />
              </>
            )}
            {kind === 'seconds' && <NumField label={t('workouts.seconds')} value={item.target.seconds ?? 30} min={1} onChange={(v) => onChange({ target: { seconds: v } })} />}
            {kind === 'meters' && <NumField label={t('workouts.meters')} value={item.target.meters ?? 50} min={1} onChange={(v) => onChange({ target: { meters: v } })} />}
            {kind === 'minutes' && (
              <>
                <NumField label={t('workouts.minutes')} value={mFrom} min={1} onChange={(v) => onChange({ target: { minutes: [v, Math.max(v, mTo)] } })} />
                <NumField label={t('workouts.repsTo')} value={mTo} min={1} onChange={(v) => onChange({ target: { minutes: [mFrom, Math.max(mFrom, v)] } })} />
              </>
            )}
            <NumField label={t('workouts.rest')} value={item.restSeconds ?? 0} min={0} onChange={(v) => onChange({ restSeconds: v || undefined })} />
          </div>
          <div className={s.switchRow}>
            <span>{t('workouts.perSide')}</span>
            <Switch checked={!!item.perSide} onChange={(v) => onChange({ perSide: v || undefined })} label={t('workouts.perSide')} />
          </div>
          <div className={s.switchRow}>
            <span>{t('workouts.optionalItem')}</span>
            <Switch checked={!!item.optional} onChange={(v) => onChange({ optional: v || undefined })} label={t('workouts.optionalItem')} />
          </div>
          <div>
            <label className="label">{t('workouts.note')}</label>
            <input className="field" value={tr(item.note, lang)} onChange={(e) => onChange({ note: e.target.value ? setText(item.note, lang, e.target.value) : undefined })} />
          </div>
          <Button variant="quiet" size="small" icon={<Trash size={16} />} onClick={onRemove}>{t('workouts.removeRow')}</Button>
        </div>
      )}
    </div>
  );
}

function NumField({ label, value, min, onChange }: { label: string; value: number; min: number; onChange: (v: number) => void }) {
  return (
    <label className={s.numField}>
      <span className="label">{label}</span>
      <input className="field num" type="number" inputMode="numeric" min={min} value={value} onChange={(e) => onChange(Number(e.target.value) || 0)} />
    </label>
  );
}

// ───────────────────────── Übungsauswahl ─────────────────────────

export function ExercisePickerSheet({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (e: Exercise) => void }) {
  const { t } = useTranslation();
  const lang = useLang();
  const exercises = useExercises();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<Category | 'all'>('all');
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (exercises ?? [])
      .filter((e) => cat === 'all' || e.category === cat)
      .filter((e) => !needle || tr(e.name, 'de').toLowerCase().includes(needle) || tr(e.name, 'en').toLowerCase().includes(needle))
      .sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) || tr(a.name, lang).localeCompare(tr(b.name, lang)));
  }, [exercises, q, cat, lang]);
  return (
    <Sheet open={open} onClose={onClose} title={t('workouts.pickExercise')}>
      <div className={u.formStack}>
        <SearchField value={q} onChange={setQ} placeholder={t('common.search')} />
        <Chips scroll>
          <Chip active={cat === 'all'} onClick={() => setCat('all')}>{t('common.all')}</Chip>
          {CATEGORIES.map((c) => <Chip key={c} active={cat === c} onClick={() => setCat(c)}>{t(`cat.${c}`)}</Chip>)}
        </Chips>
        <Group>
          {list.map((e) => (
            <Row key={e.id} leading={<CategoryIcon category={e.category} />} title={tr(e.name, lang)} subtitle={tr(e.cue, lang)} onClick={() => onPick(e)} />
          ))}
          {!list.length && <Row title={<span className="muted">{t('train.noResults')}</span>} />}
        </Group>
      </div>
    </Sheet>
  );
}
