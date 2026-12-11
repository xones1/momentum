/**
 * Schlanke SVG-Diagramme für die Trends (keine externe Bibliothek).
 * - Einzelne Datenreihe pro Diagramm (Kategorien als kleine Mehrfach-Diagramme,
 *   damit Identität nie nur an der Farbe hängt).
 * - Säulen ≤ 24 px, 4 px gerundete Datenenden, Linien 2 px, Gitter haarfein.
 * - Tooltip mit Fadenkreuz bei Zeiger/Tipp, Pfeiltasten bei Fokus.
 * - Jede Karte hat eine Tabellenansicht als Alternative.
 */
import { useEffect, useId, useRef, useState, type ReactNode, type KeyboardEvent, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Table } from '@phosphor-icons/react';
import s from './Trends.module.css';

export type Series = (number | null)[];

interface Common {
  values: Series;
  /** Beschriftung je Punkt (z. B. „KW 50“ oder „7. Dez.“) */
  labels: string[];
  /** Längere Beschriftung im Tooltip (z. B. „Woche ab 7. Dez.“) */
  tipLabels?: string[];
  color: string;
  format: (v: number) => string;
  height?: number;
  /** Feste y-Achse; sonst 0 … max (aufgerundet). */
  domain?: [number, number];
  /** Bezugslinie, z. B. das 80-%-Ziel. */
  refLine?: { value: number; label: string };
  ariaLabel: string;
}

const PAD = { top: 10, right: 8, bottom: 20, left: 32 };

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** Saubere Achsenobergrenze: 1, 2, 2.5, 5, 10 … */
function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const m = v / p;
  const nice = m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10;
  return nice * p;
}

function domainOf(values: Series, domain?: [number, number], ref?: number): [number, number] {
  if (domain) return domain;
  const max = Math.max(0, ref ?? 0, ...values.filter((v): v is number => v !== null));
  return [0, niceMax(max)];
}

function Chart({
  kind, values, labels, tipLabels, color, format, height = 140, domain, refLine, ariaLabel,
}: Common & { kind: 'column' | 'line' }) {
  const [wrap, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const [lo, hi] = domainOf(values, domain, refLine?.value);
  const n = values.length;
  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = height - PAD.top - PAD.bottom;
  const band = n ? innerW / n : 0;
  const x = (i: number) => PAD.left + band * i + band / 2;
  const y = (v: number) => PAD.top + innerH - ((v - lo) / (hi - lo || 1)) * innerH;
  // Mittelmarke nur, wenn sie ehrlich beschriftbar ist (z. B. nicht 3,5 → „4“)
  const mid = (lo + hi) / 2;
  const ticks = Number.isInteger(mid) || hi <= 1 ? [lo, mid, hi] : [lo, hi];
  const barW = Math.min(24, Math.max(2, band - 2));

  const indexAt = (clientX: number, el: Element) => {
    const r = el.getBoundingClientRect();
    const i = Math.floor((clientX - r.left - PAD.left) / (band || 1));
    return Math.max(0, Math.min(n - 1, i));
  };
  const onPointer = (e: PointerEvent<SVGSVGElement>) => setHover(indexAt(e.clientX, e.currentTarget));
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); setHover((h) => Math.max(0, (h ?? n) - 1)); }
    if (e.key === 'ArrowRight') { e.preventDefault(); setHover((h) => Math.min(n - 1, (h ?? -1) + 1)); }
    if (e.key === 'Escape') setHover(null);
  };

  // Linie mit Lücken: Segmente nur zwischen benachbarten vorhandenen Werten
  const segments: string[] = [];
  if (kind === 'line') {
    let cur = '';
    values.forEach((v, i) => {
      if (v === null) { if (cur) segments.push(cur); cur = ''; return; }
      cur += `${cur ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
    });
    if (cur) segments.push(cur);
  }
  const lastIdx = values.reduce<number>((acc, v, i) => (v !== null ? i : acc), -1);
  const labelEvery = Math.ceil(n / Math.max(1, Math.floor(innerW / 56)));

  return (
    <div ref={wrap} className={s.chartWrap}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={ariaLabel}
          tabIndex={0}
          className={s.svg}
          onPointerMove={onPointer}
          onPointerDown={onPointer}
          onPointerLeave={(e) => { if (e.pointerType === 'mouse') setHover(null); }}
          onKeyDown={onKey}
          onBlur={() => setHover(null)}
        >
          {/* Gitter + y-Achse */}
          {ticks.map((tv) => (
            <g key={tv}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(tv)} y2={y(tv)} className={s.grid} />
              <text x={PAD.left - 6} y={y(tv)} className={s.tick} textAnchor="end" dominantBaseline="middle">{format(tv)}</text>
            </g>
          ))}
          {/* x-Achse: nur jede k-te Beschriftung, letzte immer */}
          {labels.map((l, i) => ((i % labelEvery === 0 && i < n - labelEvery / 2) || i === n - 1) && (
            <text key={i} x={x(i)} y={height - 4} className={s.tick} textAnchor={i === n - 1 ? 'end' : 'middle'}>{l}</text>
          ))}

          {kind === 'column' && values.map((v, i) => {
            if (v === null || v <= lo) return null;
            const top = y(v);
            const h = PAD.top + innerH - top;
            const r = Math.min(4, h, barW / 2);
            const x0 = x(i) - barW / 2;
            const base = PAD.top + innerH;
            // oben gerundet, an der Basis eckig
            const d = `M${x0},${base}V${top + r}Q${x0},${top} ${x0 + r},${top}H${x0 + barW - r}Q${x0 + barW},${top} ${x0 + barW},${top + r}V${base}Z`;
            return <path key={i} d={d} fill={color} opacity={hover === null || hover === i ? 1 : 0.55} />;
          })}

          {refLine && (
            <g>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(refLine.value)} y2={y(refLine.value)} className={s.ref} />
              <text x={width - PAD.right} y={y(refLine.value) - 4} className={s.refLabel} textAnchor="end">{refLine.label}</text>
            </g>
          )}

          {kind === 'line' && (
            <>
              {segments.map((d, i) => <path key={i} d={d} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />)}
              {/* Einzelpunkte ohne Nachbarn sichtbar machen */}
              {values.map((v, i) => v !== null && values[i - 1] == null && values[i + 1] == null && i !== lastIdx && (
                <circle key={i} cx={x(i)} cy={y(v)} r={3} fill={color} />
              ))}
              {lastIdx >= 0 && <circle cx={x(lastIdx)} cy={y(values[lastIdx]!)} r={4} fill={color} className={s.dotRing} />}
            </>
          )}

          {hover !== null && (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + innerH} className={s.crosshair} />
              {kind === 'line' && values[hover] !== null && (
                <circle cx={x(hover)} cy={y(values[hover]!)} r={4} fill={color} className={s.dotRing} />
              )}
            </g>
          )}
        </svg>
      )}
      {hover !== null && width > 0 && (
        <div
          className={s.tooltip}
          style={{ left: Math.min(Math.max(x(hover), 60), width - 60) }}
          role="status"
        >
          <strong className="num">{values[hover] === null ? '–' : format(values[hover]!)}</strong>
          <span>{tipLabels?.[hover] ?? labels[hover]}</span>
        </div>
      )}
    </div>
  );
}

export const ColumnChart = (p: Common) => <Chart kind="column" {...p} />;
export const LineChart = (p: Common) => <Chart kind="line" {...p} />;

/** Karte mit Titel, optionalem Kennwert und Umschalter auf Tabellenansicht. */
export function ChartCard({
  title, subtitle, value, table, children,
}: {
  title: string;
  subtitle?: string;
  value?: ReactNode;
  /** Zeilen für die Tabellenansicht: [Beschriftung, Wert] */
  table: [string, string][];
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const [asTable, setAsTable] = useState(false);
  const id = useId();
  return (
    <section className={s.card} aria-labelledby={id}>
      <div className={s.cardHead}>
        <div>
          <h3 id={id} className={s.cardTitle}>{title}</h3>
          {subtitle && <div className={s.cardSub}>{subtitle}</div>}
        </div>
        <div className={s.cardRight}>
          {value !== undefined && <div className={s.cardValue}>{value}</div>}
          <button
            type="button"
            className={`${s.tableBtn} ${asTable ? s.tableBtnOn : ''}`}
            onClick={() => setAsTable((v) => !v)}
            aria-pressed={asTable}
            aria-label={t('trends.showTable')}
            title={t('trends.showTable')}
          >
            <Table size={18} />
          </button>
        </div>
      </div>
      {asTable ? (
        <table className={s.table}>
          <tbody>
            {table.map(([k, v], i) => (
              <tr key={i}><th scope="row">{k}</th><td className="num">{v}</td></tr>
            ))}
          </tbody>
        </table>
      ) : children}
    </section>
  );
}

/** Waagerechte Balken für Häufigkeiten (z. B. Schmerzregionen). */
export function HBars({ rows, color, format }: { rows: { label: string; value: number }[]; color: string; format: (v: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className={s.hbars}>
      {rows.map((r) => (
        <div key={r.label} className={s.hbarRow}>
          <span className={s.hbarLabel}>{r.label}</span>
          <span className={s.hbarTrack}>
            <span className={s.hbarFill} style={{ width: `${(r.value / max) * 100}%`, background: color }} />
          </span>
          <span className={`${s.hbarValue} num`}>{format(r.value)}</span>
        </div>
      ))}
    </div>
  );
}
