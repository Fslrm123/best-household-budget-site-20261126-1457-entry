// charts.js — small hand-drawn SVG charts. No library: each function returns
// an SVG string the views drop into the page.

import { fmtMoney, esc } from './format.js';

// A donut of category spending. segments: [{label, value, color}].
export function donutChart(segments, { size = 190, thickness = 26, centerTop = '', centerBottom = '' } = {}) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  let offset = 0;
  const arcs = segments
    .filter((s) => s.value > 0)
    .map((s) => {
      const share = total > 0 ? s.value / total : 0;
      const dash = Math.max(0, share * circumference - 1.5);
      const arc = `<circle cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="${s.color}" stroke-width="${thickness}" stroke-dasharray="${dash.toFixed(2)} ${circumference.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${center} ${center})"><title>${esc(s.label)}: ${fmtMoney(s.value)}</title></circle>`;
      offset += share * circumference;
      return arc;
    })
    .join('');
  const track = `<circle cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="#232936" stroke-width="${thickness}"/>`;
  const label = centerTop
    ? `<text x="${center}" y="${center - 4}" text-anchor="middle" class="donut-top">${esc(centerTop)}</text><text x="${center}" y="${center + 16}" text-anchor="middle" class="donut-bottom">${esc(centerBottom)}</text>`
    : '';
  return `<svg viewBox="0 0 ${size} ${size}" class="donut" role="img" aria-label="Spending by category">${track}${arcs}${label}</svg>`;
}

// Horizontal comparison bars: rows of {label, current, previous, color}.
export function compareBars(rows, { currentLabel = 'This month', previousLabel = 'Last month' } = {}) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.current, r.previous]));
  const body = rows.map((r) => {
    const curW = (r.current / max) * 100;
    const prevW = (r.previous / max) * 100;
    return `<div class="cmp-row">
      <div class="cmp-label">${esc(r.label)}</div>
      <div class="cmp-bars">
        <div class="cmp-bar cur" style="width:${curW.toFixed(1)}%;background:${r.color}" title="${esc(currentLabel)}: ${fmtMoney(r.current)}"></div>
        <div class="cmp-bar prev" style="width:${prevW.toFixed(1)}%" title="${esc(previousLabel)}: ${fmtMoney(r.previous)}"></div>
      </div>
      <div class="cmp-values"><span class="cmp-cur">${fmtMoney(r.current)}</span><span class="cmp-prev">${fmtMoney(r.previous)}</span></div>
    </div>`;
  }).join('');
  return `<div class="cmp-chart">${body}</div>`;
}

// Cumulative cash-flow line with a soft area fill. days: [{day, balance,
// inflow, outflow}]. Paydays get a marker on the curve; every day has a
// hover point whose tooltip names the date and balance; Y gridlines and
// axis captions keep the scale readable at a glance.
export function cashFlowChart(days, { width = 720, height = 216, paydays = [1, 5], monthLabel = '' } = {}) {
  if (!days.length) return '';
  const pad = { top: 26, right: 12, bottom: 34, left: 58 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const values = days.map((d) => d.balance);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const span = max - min || 1;
  const x = (i) => pad.left + (i / Math.max(1, days.length - 1)) * innerW;
  const y = (v) => pad.top + (1 - (v - min) / span) * innerH;
  const points = days.map((d, i) => `${x(i).toFixed(1)},${y(d.balance).toFixed(1)}`).join(' ');
  const area = `${pad.left},${y(0).toFixed(1)} ${points} ${x(days.length - 1).toFixed(1)},${y(0).toFixed(1)}`;
  const zeroY = y(0).toFixed(1);
  const last = days[days.length - 1];
  const ticks = [1, 8, 15, 22, days.length]
    .filter((d, i, arr) => d <= days.length && arr.indexOf(d) === i)
    .map((d) => `<text x="${x(d - 1).toFixed(1)}" y="${height - 20}" text-anchor="middle" class="axis-label">${d}</text>`)
    .join('');
  const mid = (min + max) / 2;
  const grid = [max, mid, min].map((v) => `
    <line x1="${pad.left}" y1="${y(v).toFixed(1)}" x2="${width - pad.right}" y2="${y(v).toFixed(1)}" stroke="#232936" stroke-width="1"/>
    <text x="${pad.left - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end" class="axis-label">${fmtMoney(v)}</text>`).join('');
  const paydayMarks = paydays
    .filter((d) => d >= 1 && d <= days.length)
    .map((d) => {
      const cell = days[d - 1];
      const px = x(d - 1).toFixed(1);
      const py = y(cell.balance).toFixed(1);
      return `<line x1="${px}" y1="${pad.top}" x2="${px}" y2="${(height - pad.bottom).toFixed(1)}" stroke="rgba(76,195,138,0.35)" stroke-width="1" stroke-dasharray="3 4"/>
      <circle cx="${px}" cy="${py}" r="4.5" fill="#4cc38a" stroke="#0c0e13" stroke-width="1.5"><title>Payday — day ${d}: balance ${fmtMoney(cell.balance)}</title></circle>
      <text x="${px}" y="${pad.top - 8}" text-anchor="middle" class="axis-label payday-label">payday ${d}</text>`;
    }).join('');
  const hoverPoints = days.map((d, i) => {
    const flow = d.inflow > 0 ? ` (+${fmtMoney(d.inflow)} in)` : d.outflow > 0 ? ` (−${fmtMoney(d.outflow)} out)` : '';
    const label = `${monthLabel ? monthLabel + ' ' : 'Day '}${d.day} — balance ${fmtMoney(d.balance)}${flow}`;
    return `<circle cx="${x(i).toFixed(1)}" cy="${y(d.balance).toFixed(1)}" r="7" fill="transparent" class="chart-hover"><title>${esc(label)}</title></circle>`;
  }).join('');
  return `<svg viewBox="0 0 ${width} ${height}" class="flow-chart" role="img" aria-label="Cumulative cash balance across the month">
    <polygon points="${area}" fill="rgba(201,164,92,0.14)"/>
    ${grid}
    <line x1="${pad.left}" y1="${zeroY}" x2="${width - pad.right}" y2="${zeroY}" stroke="#2c3345" stroke-width="1"/>
    <polyline points="${points}" fill="none" stroke="#c9a45c" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
    ${paydayMarks}
    <circle cx="${x(days.length - 1).toFixed(1)}" cy="${y(last.balance).toFixed(1)}" r="3.5" fill="#e3c07f"><title>Day ${last.day} — balance ${fmtMoney(last.balance)}</title></circle>
    ${hoverPoints}
    ${ticks}
    <text x="${pad.left + innerW / 2}" y="${height - 4}" text-anchor="middle" class="axis-label axis-caption">Day of month</text>
    <text x="12" y="${pad.top + innerH / 2}" text-anchor="middle" class="axis-label axis-caption" transform="rotate(-90 12 ${pad.top + innerH / 2})">Balance</text>
  </svg>`;
}

// Multi-series line chart with soft area fills. series: [{label, color,
// values: [number]}]; labels: x-axis captions aligned to values.
export function lineChart(series, { width = 720, height = 220, labels = [], area = true } = {}) {
  const clean = series.filter((s) => s.values.length > 1);
  if (!clean.length) return '';
  const pad = { top: 16, right: 12, bottom: 24, left: 56 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const all = clean.flatMap((s) => s.values);
  const min = Math.min(0, ...all);
  const max = Math.max(0, ...all);
  const span = max - min || 1;
  const n = Math.max(...clean.map((s) => s.values.length));
  const x = (i) => pad.left + (i / Math.max(1, n - 1)) * innerW;
  const y = (v) => pad.top + (1 - (v - min) / span) * innerH;
  const zeroY = y(0).toFixed(1);
  const paths = clean.map((s) => {
    const pts = s.values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    const fill = area
      ? `<polygon points="${pad.left},${zeroY} ${pts} ${x(s.values.length - 1).toFixed(1)},${zeroY}" fill="${s.color}" opacity="0.10"/>`
      : '';
    const last = s.values[s.values.length - 1];
    return `${fill}<polyline points="${pts}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${x(s.values.length - 1).toFixed(1)}" cy="${y(last).toFixed(1)}" r="3.5" fill="${s.color}"><title>${esc(s.label)}: ${fmtMoney(last)}</title></circle>`;
  }).join('');
  const tickIdx = [...new Set([0, Math.floor((n - 1) / 2), n - 1])];
  const ticks = tickIdx.map((i) => `<text x="${x(i).toFixed(1)}" y="${height - 6}" text-anchor="middle" class="axis-label">${esc(labels[i] || '')}</text>`).join('');
  const legend = clean.map((s) => `<span class="chart-legend-item"><span class="dot" style="background:${s.color}"></span>${esc(s.label)}</span>`).join('');
  return `<div class="chart-legend">${legend}</div><svg viewBox="0 0 ${width} ${height}" class="flow-chart" role="img" aria-label="Line chart">
    <line x1="${pad.left}" y1="${zeroY}" x2="${width - pad.right}" y2="${zeroY}" stroke="#2c3345" stroke-width="1"/>
    ${paths}
    <text x="${pad.left - 6}" y="${(y(max) + 4).toFixed(1)}" text-anchor="end" class="axis-label">${fmtMoney(max)}</text>
    <text x="${pad.left - 6}" y="${(y(min) + 4).toFixed(1)}" text-anchor="end" class="axis-label">${fmtMoney(min)}</text>
    ${ticks}
  </svg>`;
}

// Semicircle gauge: value on a 0..max scale with target markers.
export function gaugeChart(value, max, { markers = [], size = 260 } = {}) {
  const cx = size / 2;
  const cy = size / 2 + 10;
  const r = size / 2 - 26;
  const arcLen = Math.PI * r;
  const frac = Math.min(1, Math.max(0, value / max));
  const point = (f) => {
    const a = Math.PI * (1 - f);
    return [cx + r * Math.cos(a), cy - r * Math.sin(a)];
  };
  const [vx, vy] = point(frac);
  const markerSvg = markers.map((m) => {
    const [mx, my] = point(Math.min(1, m.value / max));
    const [tx, ty] = [cx + (r + 16) * Math.cos(Math.PI * (1 - Math.min(1, m.value / max))), cy - (r + 16) * Math.sin(Math.PI * (1 - Math.min(1, m.value / max)))];
    return `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="3" fill="#ece7db"/><text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" class="axis-label">${esc(m.label)}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${size} ${size / 2 + 34}" class="gauge" role="img" aria-label="Gauge showing ${value.toFixed(1)} of ${max}">
    <path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="#232936" stroke-width="16" stroke-linecap="round"/>
    <path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="#c9a45c" stroke-width="16" stroke-linecap="round" stroke-dasharray="${(frac * arcLen).toFixed(1)} ${arcLen.toFixed(1)}"/>
    ${markerSvg}
    <line x1="${cx}" y1="${cy}" x2="${vx.toFixed(1)}" y2="${vy.toFixed(1)}" stroke="#ece7db" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="${cx}" cy="${cy}" r="5" fill="#ece7db"/>
    <text x="${cx}" y="${cy + 26}" text-anchor="middle" class="gauge-value">${value.toFixed(1)} months</text>
  </svg>`;
}

// A single labelled progress bar (used for goals, envelopes, 50/30/20).
export function progressBar(ratio, { color = '#c9a45c', overColor = '#e5534b', height = 8 } = {}) {
  const pct = Math.min(100, Math.max(0, ratio * 100));
  const over = ratio > 1;
  return `<div class="pbar" style="height:${height}px"><div class="pbar-fill" style="width:${pct.toFixed(1)}%;background:${over ? overColor : color}"></div></div>`;
}
