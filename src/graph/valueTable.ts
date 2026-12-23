import { sample } from './mathAnalyzer';
import type { Plot } from './types';
import './valueTable.css';

export type ValueRow = { x: number; f: number | null; g?: number | null };

export function valueRows(plot: Plot, hasG: boolean): ValueRow[] {
  const { xMin, xMax } = plot.bounds;
  const rows: ValueRow[] = [];
  for (let i = 0; i <= 8; i++) {
    const x = i === 8 ? xMax : xMin + i * (xMax - xMin) / 8;
    const row: ValueRow = { x, f: sample(plot, 'f', x) };
    if (hasG) row.g = sample(plot, 'g', x);
    rows.push(row);
  }
  return rows;
}

function formatValue(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return 'Outside view or undefined';
  const magnitude = Math.abs(value);
  if (magnitude !== 0 && (magnitude < 0.0005 || magnitude >= 1000000)) return value.toExponential(3);
  const fixed = value.toFixed(3);
  return fixed === '-0.000' ? '0.000' : fixed;
}

function xLabels(rows: ValueRow[]): string[] {
  const formatted = rows.map(row => formatValue(row.x));
  const collide = formatted.some((label, index) => index > 0 && label === formatted[index - 1]);
  return collide ? rows.map(row => String(row.x)) : formatted;
}

export function mountValueTable(host: HTMLElement): (plot: Plot, hasG: boolean) => void {
  const details = document.createElement('details');
  details.className = 'value-table';
  const summary = document.createElement('summary');
  summary.textContent = 'Sample values';
  const table = document.createElement('table');
  details.append(summary, table);
  host.append(details);
  let lastPlot: Plot | undefined;
  let lastHasG: boolean | undefined;
  return (plot, hasG) => {
    if (plot === lastPlot && hasG === lastHasG) return;
    lastPlot = plot;
    lastHasG = hasG;
    const rows = valueRows(plot, hasG);
    const labels = xLabels(rows);
    const caption = document.createElement('caption');
    caption.textContent = 'Last successful plot · Approximate visible samples';
    const head = document.createElement('thead');
    const headRow = document.createElement('tr');
    for (const name of ['x', 'f(x)', ...(hasG ? ['g(x)'] : [])]) {
      const cell = document.createElement('th');
      cell.scope = 'col';
      cell.textContent = name;
      headRow.append(cell);
    }
    head.append(headRow);
    const body = document.createElement('tbody');
    rows.forEach((row, index) => {
      const line = document.createElement('tr');
      const x = document.createElement('th');
      x.scope = 'row';
      x.textContent = labels[index];
      line.append(x);
      const f = document.createElement('td');
      f.textContent = formatValue(row.f);
      line.append(f);
      if (hasG) {
        const g = document.createElement('td');
        g.textContent = formatValue(row.g ?? null);
        line.append(g);
      }
      body.append(line);
    });
    table.replaceChildren(caption, head, body);
  };
}
