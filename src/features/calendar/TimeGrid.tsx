/**
 * Zeitraster für Tag/Woche (und die Tageszeitleiste auf Start).
 * Interaktiv: Drag & Drop (Maus ziehen, Touch: lange drücken und ziehen),
 * Dauer am unteren Rand ziehen, langes Drücken/Doppelklick auf freien Slot = neu.
 */
import { useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DndContext, DragOverlay, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragMoveEvent, type DragStartEvent,
} from '@dnd-kit/core';
import { SessionEntry } from '../../components/SessionEntry';
import { minutesToTime, timeToMinutes } from '../../lib/dates';
import { fmtDate, workoutName } from '../../lib/format';
import { useLang } from '../../lib/hooks';
import type { Lang, ScheduledSession, Workout } from '../../lib/types';
import s from './TimeGrid.module.css';

export interface GridProps {
  days: string[];
  sessions: ScheduledSession[];
  workouts: Map<string, Workout>;
  startHour: number;
  endHour: number;
  hourHeight: number;
  today: string;
  nowMinutes: number;
  onOpen: (s: ScheduledSession) => void;
  interactive?: boolean;
  showDayHeader?: boolean;
  onCreate?: (date: string, time?: string) => void;
  onMove?: (s: ScheduledSession, date: string, time: string | null) => void;
  onResize?: (s: ScheduledSession, durationMin: number) => void;
  onDayClick?: (date: string) => void;
}

const SNAP = 15;
const snap = (m: number) => Math.round(m / SNAP) * SNAP;

interface Placed { s: ScheduledSession; start: number; end: number; col: number; cols: number }

/** Überlappende Termine nebeneinander anordnen. */
function layoutDay(list: ScheduledSession[]): Placed[] {
  const items = list
    .map((x) => {
      const start = timeToMinutes(x.time!);
      return { s: x, start, end: start + Math.max(x.durationMin ?? 30, 20), col: 0, cols: 1 };
    })
    .sort((a, b) => a.start - b.start || b.end - a.end);
  const out: Placed[] = [];
  let cluster: Placed[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const cols = Math.max(1, ...cluster.map((c) => c.col + 1));
    cluster.forEach((c) => (c.cols = cols));
    out.push(...cluster);
    cluster = [];
  };
  for (const it of items) {
    if (it.start >= clusterEnd && cluster.length) flush();
    const used = new Set(cluster.filter((c) => c.end > it.start).map((c) => c.col));
    let col = 0;
    while (used.has(col)) col++;
    it.col = col;
    cluster.push(it);
    clusterEnd = Math.max(clusterEnd, it.end);
  }
  if (cluster.length) flush();
  return out;
}

export function sortSessions(list: ScheduledSession[]): ScheduledSession[] {
  return [...list].sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99') || (a.order ?? 0) - (b.order ?? 0));
}

function entryMeta(x: ScheduledSession): string | undefined {
  if (!x.time) return undefined;
  const end = timeToMinutes(x.time) + (x.durationMin ?? 30);
  return `${x.time}–${minutesToTime(end)}`;
}

export function TimeGrid(p: GridProps) {
  const { t } = useTranslation();
  const lang = useLang();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<ScheduledSession | null>(null);
  const [resize, setResize] = useState<{ id: string; delta: number } | null>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 350, tolerance: 8 } }),
  );

  const hours = useMemo(() => {
    const h: number[] = [];
    for (let i = p.startHour; i < p.endHour; i++) h.push(i);
    return h;
  }, [p.startHour, p.endHour]);
  const totalHeight = (p.endHour - p.startHour) * p.hourHeight;
  const minToPx = (m: number) => ((m - p.startHour * 60) / 60) * p.hourHeight;

  const byDay = useMemo(() => {
    const m = new Map<string, { allDay: ScheduledSession[]; timed: Placed[] }>();
    for (const d of p.days) {
      const list = p.sessions.filter((x) => x.date === d);
      m.set(d, {
        allDay: sortSessions(list.filter((x) => !x.time)),
        timed: layoutDay(list.filter((x) => x.time)),
      });
    }
    return m;
  }, [p.days, p.sessions]);

  const hasAllDay = [...byDay.values()].some((v) => v.allDay.length > 0);

  const onDragStart = (e: DragStartEvent) => {
    const data = e.active.data.current as { session: ScheduledSession; kind: 'move' | 'resize' } | undefined;
    if (data?.kind === 'move') setDragging(data.session);
  };
  const onDragMove = (e: DragMoveEvent) => {
    const data = e.active.data.current as { session: ScheduledSession; kind: string } | undefined;
    if (data?.kind === 'resize') setResize({ id: data.session.id, delta: e.delta.y });
  };
  const onDragEnd = (e: DragEndEvent) => {
    const data = e.active.data.current as { session: ScheduledSession; kind: 'move' | 'resize' } | undefined;
    setDragging(null);
    setResize(null);
    if (!data) return;
    const sess = data.session;
    if (data.kind === 'resize') {
      const base = sess.durationMin ?? 30;
      const next = Math.max(SNAP, snap(base + (e.delta.y / p.hourHeight) * 60));
      if (next !== base) p.onResize?.(sess, next);
      return;
    }
    const overId = e.over?.id ? String(e.over.id) : null;
    if (!overId) return;
    const [kind, date] = [overId.slice(0, overId.indexOf(':')), overId.slice(overId.indexOf(':') + 1)];
    if (kind === 'allday') {
      if (date !== sess.date || sess.time) p.onMove?.(sess, date, null);
      return;
    }
    const col = document.getElementById(`tg-col-${date}`);
    const rect = e.active.rect.current.translated;
    if (!col || !rect) return;
    const top = rect.top - col.getBoundingClientRect().top;
    let minutes = snap(p.startHour * 60 + (top / p.hourHeight) * 60);
    minutes = Math.max(p.startHour * 60, Math.min(p.endHour * 60 - SNAP, minutes));
    const time = minutesToTime(minutes);
    if (date !== sess.date || time !== sess.time) p.onMove?.(sess, date, time);
  };

  const content = (
    <div className={s.grid} style={{ ['--cols' as string]: p.days.length }}>
      {p.showDayHeader && (
        <div className={s.dayHeader}>
          <div className={s.gutter} />
          {p.days.map((d) => (
            <button key={d} type="button" className={`${s.dayHead} ${d === p.today ? s.isToday : ''}`} onClick={() => p.onDayClick?.(d)}>
              <span className={s.dayName}>{fmtDate(d, 'EEEEEE', lang)}</span>
              <span className={`${s.dayNum} num`}>{fmtDate(d, 'd', lang)}</span>
            </button>
          ))}
        </div>
      )}

      {(hasAllDay || p.interactive) && (
        <div className={s.allDayRow}>
          <div className={`${s.gutter} ${s.allDayLabel}`}>{t('calendar.allDayRow')}</div>
          {p.days.map((d) => (
            <AllDayCell key={d} date={d} interactive={!!p.interactive}>
              {byDay.get(d)!.allDay.map((x) => (
                <DraggableEntry key={x.id} session={x} workouts={p.workouts} lang={lang} onOpen={p.onOpen} interactive={!!p.interactive} compact />
              ))}
            </AllDayCell>
          ))}
        </div>
      )}

      <div className={s.scroll} ref={scrollRef}>
        <div className={s.body} style={{ height: totalHeight }}>
          <div className={s.gutter}>
            {hours.map((h) => (
              <div key={h} className={`${s.hourLabel} num`} style={{ top: minToPx(h * 60) }}>
                {h === p.startHour ? '' : `${String(h).padStart(2, '0')}:00`}
              </div>
            ))}
          </div>
          {p.days.map((d) => (
            <DayColumn
              key={d}
              date={d}
              interactive={!!p.interactive}
              hourHeight={p.hourHeight}
              startHour={p.startHour}
              onCreate={p.onCreate}
            >
              {hours.map((h) => (
                <div key={h} className={s.hourLine} style={{ top: minToPx(h * 60) }} />
              ))}
              {byDay.get(d)!.timed.map((pl) => {
                const extra = resize?.id === pl.s.id ? resize.delta : 0;
                const height = Math.max(22, ((pl.end - pl.start) / 60) * p.hourHeight + extra - 2);
                return (
                  <div
                    key={pl.s.id}
                    className={s.placed}
                    style={{
                      top: minToPx(pl.start) + 1,
                      height,
                      left: `calc(${(pl.col / pl.cols) * 100}% + 2px)`,
                      width: `calc(${100 / pl.cols}% - 4px)`,
                      opacity: dragging?.id === pl.s.id ? 0.35 : 1,
                    }}
                  >
                    <DraggableEntry session={pl.s} workouts={p.workouts} lang={lang} onOpen={p.onOpen} interactive={!!p.interactive} fill inline={height < 40} />
                    {p.interactive && <ResizeHandle session={pl.s} />}
                  </div>
                );
              })}
              {d === p.today && p.nowMinutes >= p.startHour * 60 && p.nowMinutes <= p.endHour * 60 && (
                <div className={s.now} style={{ top: minToPx(p.nowMinutes) }} aria-hidden />
              )}
            </DayColumn>
          ))}
        </div>
      </div>
    </div>
  );

  if (!p.interactive) return content;
  return (
    <DndContext sensors={sensors} onDragStart={onDragStart} onDragMove={onDragMove} onDragEnd={onDragEnd} onDragCancel={() => { setDragging(null); setResize(null); }}>
      {content}
      <DragOverlay dropAnimation={null}>
        {dragging && (() => {
          const w = p.workouts.get(dragging.workoutId);
          const h = dragging.time ? Math.max(28, ((dragging.durationMin ?? 30) / 60) * p.hourHeight) : 28;
          return w ? (
            <div style={{ height: h }} className={s.overlay}>
              <SessionEntry session={dragging} category={w.category} name={workoutName(w, lang)} shortName={workoutName(w, lang, true)} meta={entryMeta(dragging)} style={{ height: '100%' }} />
            </div>
          ) : null;
        })()}
      </DragOverlay>
    </DndContext>
  );
}

function DraggableEntry({
  session, workouts, lang, onOpen, interactive, compact, fill, inline,
}: {
  session: ScheduledSession; workouts: Map<string, Workout>; lang: Lang; onOpen: (s: ScheduledSession) => void;
  interactive: boolean; compact?: boolean; fill?: boolean; inline?: boolean;
}) {
  const { attributes, listeners, setNodeRef } = useDraggable({
    id: `move:${session.id}`, data: { session, kind: 'move' }, disabled: !interactive,
  });
  const w = workouts.get(session.workoutId);
  if (!w) return null;
  return (
    <div ref={setNodeRef} className={fill ? s.fill : undefined}>
      <SessionEntry
        session={session}
        category={w.category}
        name={workoutName(w, lang)}
        shortName={workoutName(w, lang, true)}
        meta={entryMeta(session)}
        compact={compact}
        inline={inline}
        onClick={() => onOpen(session)}
        style={fill ? { height: '100%' } : undefined}
        dragHandleProps={interactive ? { ...listeners, ...attributes, role: 'button', tabIndex: 0 } : undefined}
      />
    </div>
  );
}

function ResizeHandle({ session }: { session: ScheduledSession }) {
  const { listeners, setNodeRef } = useDraggable({ id: `resize:${session.id}`, data: { session, kind: 'resize' } });
  return <div ref={setNodeRef} className={s.resize} {...listeners} aria-hidden />;
}

function AllDayCell({ date, interactive, children }: { date: string; interactive: boolean; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: `allday:${date}`, disabled: !interactive });
  return (
    <div ref={interactive ? setNodeRef : undefined} className={`${s.allDayCell} ${isOver ? s.over : ''}`}>
      {children}
    </div>
  );
}

function DayColumn({
  date, interactive, hourHeight, startHour, onCreate, children,
}: {
  date: string; interactive: boolean; hourHeight: number; startHour: number;
  onCreate?: (date: string, time?: string) => void; children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${date}`, disabled: !interactive });
  const press = useRef<{ x: number; y: number; timer: number } | null>(null);

  const timeAt = (clientY: number, el: HTMLElement) => {
    const y = clientY - el.getBoundingClientRect().top;
    return minutesToTime(Math.floor((startHour * 60 + (y / hourHeight) * 60) / 30) * 30);
  };

  // Langes Drücken (Touch) auf freien Bereich → neuer Termin
  const onPointerDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (!interactive || !onCreate || e.target !== e.currentTarget || e.pointerType === 'mouse') return;
    const el = e.currentTarget;
    const y = e.clientY;
    press.current = {
      x: e.clientX, y,
      timer: window.setTimeout(() => {
        press.current = null;
        onCreate(date, timeAt(y, el));
      }, 500),
    };
  };
  const cancel = (e?: RPointerEvent) => {
    if (!press.current) return;
    if (e && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) < 8 && e.type === 'pointermove') return;
    window.clearTimeout(press.current.timer);
    press.current = null;
  };

  return (
    <div
      id={`tg-col-${date}`}
      ref={interactive ? setNodeRef : undefined}
      className={`${s.col} ${isOver ? s.over : ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={cancel}
      onPointerUp={() => cancel()}
      onPointerCancel={() => cancel()}
      onDoubleClick={(e) => {
        if (interactive && onCreate && e.target === e.currentTarget) onCreate(date, timeAt(e.clientY, e.currentTarget));
      }}
      onContextMenu={(e) => interactive && e.preventDefault()}
    >
      {children}
    </div>
  );
}
