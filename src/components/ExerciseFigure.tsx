/**
 * Animierte Übungsfigur (Abschnitt 13). Zeichnet direkt per requestAnimationFrame
 * in das SVG (ohne React-Render pro Frame), pausiert außerhalb des Sichtbereichs und
 * zeigt bei „Bewegung reduzieren“ Start- und Endpose statisch nebeneinander.
 */
import { useEffect, useMemo, useRef } from 'react';
import {
  animBounds, figurePaths, GROUND_Y, LEN, poseAt, solvePose, sv, timeline,
  type Anim, type JointName, type Prop, type Solved, type Vec,
} from '../lib/figure';
import { useMediaQuery } from '../lib/hooks';
import type { Category } from '../lib/types';
import s from './ExerciseFigure.module.css';

const VB_W = 260;
type Frame = { x: number; y: number; vbTop: number; vbH: number };

interface Props {
  anim: Anim;
  category: Category;
  /** Abspielgeschwindigkeit (1 = normal) */
  speed?: number;
  /** Beschriftung für Screenreader */
  label: string;
  className?: string;
  /** Erzwingt statische Darstellung (z. B. kleine Vorschau) */
  still?: boolean;
  /** Einheitlicher Bildausschnitt (für Raster mit gleich hohen Kacheln) */
  fullFrame?: boolean;
}

export function ExerciseFigure({ anim, category, speed = 1, label, className, still, fullFrame }: Props) {
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const view = anim.view ?? 'side';
  const offset = useMemo(() => {
    const b = animBounds(anim);
    const cx = (b.minX + b.maxX) / 2;
    if (view === 'top') {
      const y = 100 - (b.minY + b.maxY) / 2;
      return fullFrame ? { x: -cx, y, vbTop: -14, vbH: 228 } : { x: -cx, y, vbTop: 30, vbH: 150 };
    }
    // Bildausschnitt an die Höhe der Übung anpassen (Bodenübungen ohne leeren Himmel)
    let top = b.maxY;
    for (const p of anim.props ?? []) if (p.k === 'anchor') top = Math.max(top, p.at[1]);
    const worldTop = fullFrame ? 219 : Math.min(219, Math.max(120, top + 16));
    return { x: -cx, y: 0, vbTop: GROUND_Y - worldTop, vbH: worldTop + 12 };
  }, [anim, view, fullFrame]);

  if (reduced || still) {
    const n = anim.frames.length;
    const last = n > 1 ? anim.frames[anim.still ?? (n === 2 ? 1 : n - 1)].pose : undefined;
    return (
      <div className={`${s.wrap} ${className ?? ''}`} role="img" aria-label={label} style={{ aspectRatio: `${VB_W} / ${offset.vbH}` }}>
        <div className={s.pair}>
          <StaticFigure anim={anim} category={category} solved={solvePose(anim.frames[0].pose, view)} offset={offset} />
          {last && !still && <StaticFigure anim={anim} category={category} solved={solvePose(last, view)} offset={offset} />}
        </div>
      </div>
    );
  }
  return <AnimatedFigure anim={anim} category={category} speed={speed} label={label} className={className} offset={offset} />;
}

function AnimatedFigure({ anim, category, speed, label, className, offset }: Props & { offset: Frame }) {
  const view = anim.view ?? 'side';
  const svgRef = useRef<SVGSVGElement>(null);
  const farRef = useRef<SVGPathElement>(null);
  const bodyRef = useRef<SVGPathElement>(null);
  const nearRef = useRef<SVGPathElement>(null);
  const headRef = useRef<SVGCircleElement>(null);
  const bandRefs = useRef<(SVGLineElement | null)[]>([]);
  const speedRef = useRef(speed ?? 1);
  speedRef.current = speed ?? 1;
  const tl = useMemo(() => timeline(anim), [anim]);
  const bands = (anim.props ?? []).filter((p): p is Extract<Prop, { k: 'band' }> => p.k === 'band');

  useEffect(() => {
    let raf = 0;
    let visible = true;
    let last = performance.now();
    let clock = 0;
    const draw = (sol: Solved) => {
      const p = figurePaths(sol, view);
      farRef.current?.setAttribute('d', p.far);
      bodyRef.current?.setAttribute('d', p.body);
      nearRef.current?.setAttribute('d', p.near);
      const [hx, hy] = sv(p.head).split(' ');
      headRef.current?.setAttribute('cx', hx);
      headRef.current?.setAttribute('cy', hy);
      bands.forEach((b, i) => {
        const el = bandRefs.current[i];
        if (!el) return;
        const from = typeof b.from === 'string' ? sol.j[b.from] : b.from;
        const to = sol.j[b.to];
        const [x1, y1] = sv(from).split(' ');
        const [x2, y2] = sv(to).split(' ');
        el.setAttribute('x1', x1); el.setAttribute('y1', y1); el.setAttribute('x2', x2); el.setAttribute('y2', y2);
      });
    };
    const tick = (now: number) => {
      const dt = Math.min(100, now - last);
      last = now;
      if (visible && document.visibilityState === 'visible') {
        clock += dt * speedRef.current;
        draw(solvePose(poseAt(anim, tl, clock), view));
      }
      raf = requestAnimationFrame(tick);
    };
    draw(solvePose(anim.frames[0].pose, view));
    raf = requestAnimationFrame(tick);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    if (svgRef.current) io.observe(svgRef.current);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anim, tl, view]);

  return (
    <div className={`${s.wrap} ${className ?? ''}`} role="img" aria-label={label} style={{ aspectRatio: `${VB_W} / ${offset.vbH}` }}>
      <svg ref={svgRef} viewBox={`${-VB_W / 2} ${offset.vbTop} ${VB_W} ${offset.vbH}`} className={s.svg} style={{ ['--fig' as string]: `var(--cat-${category})` }} aria-hidden="true">
        {view === 'top' && <TopMat anim={anim} />}
        <g transform={`translate(${offset.x} ${-offset.y})`}>
          <Props anim={anim} behind />
          <path ref={farRef} className={s.far} />
          <path ref={bodyRef} className={s.body} />
          <circle ref={headRef} r={LEN.headR} className={s.head} />
          <path ref={nearRef} className={s.body} />
          {bands.map((_, i) => <line key={i} ref={(el) => { bandRefs.current[i] = el; }} className={s.band} />)}
        </g>
        {view !== 'top' && <line x1={-VB_W / 2} x2={VB_W / 2} y1={GROUND_Y} y2={GROUND_Y} className={s.ground} />}
      </svg>
    </div>
  );
}

function StaticFigure({ anim, category, solved, offset }: { anim: Anim; category: Category; solved: Solved; offset: Frame }) {
  const view = anim.view ?? 'side';
  const p = figurePaths(solved, view);
  const [hx, hy] = sv(p.head).split(' ').map(Number);
  const bands = (anim.props ?? []).filter((x): x is Extract<Prop, { k: 'band' }> => x.k === 'band');
  return (
    <svg viewBox={`${-VB_W / 2} ${offset.vbTop} ${VB_W} ${offset.vbH}`} className={s.svg} style={{ ['--fig' as string]: `var(--cat-${category})` }} aria-hidden="true">
      {view === 'top' && <TopMat anim={anim} />}
      <g transform={`translate(${offset.x} ${-offset.y})`}>
        <Props anim={anim} behind />
        <path d={p.far} className={s.far} />
        <path d={p.body} className={s.body} />
        <circle cx={hx} cy={hy} r={LEN.headR} className={s.head} />
        <path d={p.near} className={s.body} />
        {bands.map((b, i) => {
          const from = typeof b.from === 'string' ? solved.j[b.from as JointName] : b.from;
          const [x1, y1] = sv(from).split(' ');
          const [x2, y2] = sv(solved.j[b.to]).split(' ');
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className={s.band} />;
        })}
      </g>
      {view !== 'top' && <line x1={-VB_W / 2} x2={VB_W / 2} y1={GROUND_Y} y2={GROUND_Y} className={s.ground} />}
    </svg>
  );
}

/** Requisiten als schlichte Formen */
function Props({ anim }: { anim: Anim; behind?: boolean }) {
  const view = anim.view ?? 'side';
  return (
    <>
      {(anim.props ?? []).map((p, i) => {
        switch (p.k) {
          case 'mat':
            return view === 'top' ? null : <rect key={i} x={-118} y={GROUND_Y - 2} width={236} height={4} rx={2} className={s.matSide} />;
          case 'wall':
            return <rect key={i} x={p.x} y={GROUND_Y - 214} width={8} height={214} className={s.prop} transform={p.x < 0 ? 'translate(-8 0)' : undefined} />;
          case 'wallBack':
            return <rect key={i} x={-70} y={GROUND_Y - 214} width={140} height={214} rx={4} className={s.wallBack} />;
          case 'box':
            return p.label === 'chair'
              ? (
                <g key={i}>
                  <rect x={p.x} y={GROUND_Y - p.h} width={p.w} height={6} rx={2} className={s.prop} />
                  <rect x={p.x + 2} y={GROUND_Y - p.h} width={4} height={p.h} className={s.prop} />
                  <rect x={p.x + p.w - 6} y={GROUND_Y - p.h} width={4} height={p.h} className={s.prop} />
                </g>
              )
              : <rect key={i} x={p.x} y={GROUND_Y - p.h} width={p.w} height={p.h} rx={3} className={s.prop} />;
          case 'anchor':
            return <circle key={i} cx={p.at[0]} cy={GROUND_Y - p.at[1]} r={4} className={s.anchor} />;
          default:
            return null;
        }
      })}
    </>
  );
}

function TopMat({ anim }: { anim: Anim }) {
  if (!(anim.props ?? []).some((p) => p.k === 'mat')) return null;
  return <rect x={-122} y={GROUND_Y - 160} width={244} height={120} rx={10} className={s.mat} />;
}

export type { Vec };
