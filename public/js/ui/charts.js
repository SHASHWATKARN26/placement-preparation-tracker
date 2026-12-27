import { html, setHtml } from '../html.js';

/** Redraws at the real pixel width, so text and strokes never scale with the page. */
function responsive(container, draw) {
  const chart = document.createElement('div');
  chart.className = 'chart';
  container.prepend(chart);
  let width = 0;
  const observer = new ResizeObserver(() => {
    if (!chart.isConnected) { observer.disconnect(); return; }
    if (chart.clientWidth === width || chart.clientWidth === 0) return;
    width = chart.clientWidth;
    draw(chart, width);
  });
  observer.observe(chart);
}

function tooltip(chart) {
  const tip = document.createElement('div');
  tip.className = 'chart-tip';
  tip.hidden = true;
  chart.append(tip);
  return {
    show(text, x, y) {
      tip.textContent = text;
      tip.hidden = false;
      tip.style.left = `${Math.min(Math.max(0, x - tip.offsetWidth / 2), chart.clientWidth - tip.offsetWidth)}px`;
      tip.style.top = `${y - tip.offsetHeight - 10}px`;
    },
    hide() { tip.hidden = true; },
  };
}

/** The same numbers as text, for screen readers and for anyone who prefers a table. */
export const dataTable = (headings, rows) => html`<details class="chart-data"><summary>Show as a table</summary><div class="table-wrap"><table>
  <thead><tr>${headings.map((heading) => html`<th scope="col">${heading}</th>`)}</tr></thead>
  <tbody>${rows.map((row) => html`<tr>${row.map((cell) => html`<td>${cell}</td>`)}</tr>`)}</tbody></table></div></details>`;

/** points: [{ x: number, y: 0..1, label }]. One series on a percentage axis. */
export function lineChart(container, { points, target, summary, height = 230 }) {
  responsive(container, (chart, width) => {
    const box = { left: 40, right: 46, top: 12, bottom: 26 };
    const plotWidth = width - box.left - box.right;
    const plotHeight = height - box.top - box.bottom;
    const [first, last] = [points[0].x, points.at(-1).x];
    const px = (x) => box.left + (last === first ? plotWidth : ((x - first) / (last - first)) * plotWidth);
    const py = (y) => box.top + (1 - y) * plotHeight;
    const end = points.at(-1);
    setHtml(chart, html`<svg height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${summary}">
      ${[0, 0.25, 0.5, 0.75, 1].map((tick) => html`<line class="grid" x1="${box.left}" x2="${width - box.right}" y1="${py(tick)}" y2="${py(tick)}"/>
        <text x="${box.left - 8}" y="${py(tick) + 4}" text-anchor="end">${tick * 100}%</text>`)}
      ${target && html`<line class="target" x1="${box.left}" x2="${width - box.right}" y1="${py(target)}" y2="${py(target)}"/>
        <text class="target-label" x="${box.left + 4}" y="${py(target) + 16}">Target</text>`}
      <path class="line" d="${points.map((point, index) => `${index ? 'L' : 'M'}${px(point.x).toFixed(1)} ${py(point.y).toFixed(1)}`).join('')}"/>
      <line class="guide" y1="${box.top}" y2="${box.top + plotHeight}" visibility="hidden"/>
      <circle class="dot" r="5" cx="${px(end.x)}" cy="${py(end.y)}"/>
      <text class="value-label" x="${px(end.x) + 9}" y="${py(end.y) + 4}">${Math.round(end.y * 100)}%</text>
      <text x="${px(first)}" y="${height - 6}">${points[0].label}</text>
      ${last !== first && html`<text x="${px(last)}" y="${height - 6}" text-anchor="end">${end.label}</text>`}
      <rect class="hit" x="${box.left - 10}" y="0" width="${plotWidth + 20}" height="${height}"/></svg>`);
    const tip = tooltip(chart);
    const svg = chart.querySelector('svg');
    const [guide, dot] = [svg.querySelector('.guide'), svg.querySelector('.dot')];
    const mark = (point) => { dot.setAttribute('cx', px(point.x)); dot.setAttribute('cy', py(point.y)); };
    svg.addEventListener('pointermove', (event) => {
      const x = event.clientX - svg.getBoundingClientRect().left;
      const near = points.reduce((best, point) => (Math.abs(px(point.x) - x) < Math.abs(px(best.x) - x) ? point : best));
      mark(near);
      guide.setAttribute('x1', px(near.x));
      guide.setAttribute('x2', px(near.x));
      guide.setAttribute('visibility', 'visible');
      tip.show(`${near.label}: ${Math.round(near.y * 100)}%`, px(near.x), py(near.y));
    });
    svg.addEventListener('pointerleave', () => { mark(end); guide.setAttribute('visibility', 'hidden'); tip.hide(); });
  });
}

/** bars: [{ label, value, tip }]. Columns that start at zero. */
export function columnChart(container, { bars, format, summary, height = 230 }) {
  responsive(container, (chart, width) => {
    const box = { left: 4, right: 4, top: 26, bottom: 26 };
    const max = Math.max(1, ...bars.map((bar) => bar.value));
    const slot = (width - box.left - box.right) / bars.length;
    const barWidth = Math.min(34, slot - 6);
    const base = height - box.bottom;
    const every = Math.ceil(56 / slot);
    const peak = bars.findIndex((bar) => bar.value === max);
    setHtml(chart, html`<svg height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${summary}">
      <line class="grid" x1="0" x2="${width}" y1="${base}" y2="${base}"/>
      ${bars.map((bar, index) => {
        const size = (bar.value / max) * (base - box.top);
        const x = box.left + index * slot + (slot - barWidth) / 2;
        const curve = Math.min(4, size);
        const middle = x + barWidth / 2;
        const fromEnd = bars.length - 1 - index;
        return html`<rect class="hit" data-index="${index}" x="${box.left + index * slot}" y="0" width="${slot}" height="${base}"/>
          ${size > 0 && html`<path class="bar" data-index="${index}" d="M${x} ${base}V${base - size + curve}q0 ${-curve} ${curve} ${-curve}h${barWidth - 2 * curve}q${curve} 0 ${curve} ${curve}V${base}Z"/>`}
          ${(index === peak || fromEnd === 0) && bar.value > 0 && html`<text class="value-label" x="${middle}" y="${base - size - 7}" text-anchor="middle">${format(bar.value)}</text>`}
          ${fromEnd % every === 0 && html`<text x="${middle}" y="${height - 6}" text-anchor="middle">${bar.label}</text>`}`;
      })}</svg>`);
    const tip = tooltip(chart);
    chart.addEventListener('pointerover', (event) => {
      const { index } = event.target.dataset ?? {};
      if (index === undefined) return tip.hide();
      const bar = bars[index];
      tip.show(bar.tip, box.left + (Number(index) + 0.5) * slot, base - (bar.value / max) * (base - box.top));
    });
    chart.addEventListener('pointerleave', tip.hide);
  });
}

/** days: [{ day, minutes }] from a Monday to today. One column per week. */
export function heatmap(container, { days, describe, monthOf, summary }) {
  responsive(container, (chart, width) => {
    const weeks = Math.ceil(days.length / 7);
    const left = 34;
    const cell = Math.min(24, (width - left) / weeks);
    const height = cell * 7 + 22;
    const level = (minutes) => (minutes === 0 ? 0 : minutes < 30 ? 1 : minutes < 60 ? 2 : minutes < 120 ? 3 : 4);
    let previous = '';
    let labelEnd = -Infinity;
    setHtml(chart, html`<svg height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${summary}">
      ${['Mon', 'Wed', 'Fri'].map((name, index) => html`<text x="0" y="${20 + cell * (index * 2 + 0.5) + 5}">${name}</text>`)}
      ${days.map((entry, index) => {
        const x = left + Math.floor(index / 7) * cell;
        const month = monthOf(entry.day);
        const starts = index % 7 === 0 && month !== previous && x > labelEnd;
        if (starts) { previous = month; labelEnd = x + 34; }
        return html`${starts && html`<text x="${x}" y="12">${month}</text>`}
          <rect class="h${level(entry.minutes)}" data-index="${index}" x="${x + 1}" y="${20 + (index % 7) * cell + 1}" width="${cell - 2}" height="${cell - 2}" rx="2"/>`;
      })}</svg>`);
    const tip = tooltip(chart);
    chart.addEventListener('pointerover', (event) => {
      const { index } = event.target.dataset ?? {};
      if (index === undefined) return tip.hide();
      const at = event.target;
      tip.show(describe(days[index]), Number(at.getAttribute('x')) + cell / 2, Number(at.getAttribute('y')));
    });
    chart.addEventListener('pointerleave', tip.hide);
  });
}
