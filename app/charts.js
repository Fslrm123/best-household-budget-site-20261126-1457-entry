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

// Cumulative cash-flow line with a soft area fill. days: [{day, balance}].
export function cashFlowChart(days, { width = 720, height = 200 } = {}) {
  if (!days.length) return '';
  const pad = { top: 14, right: 10, bottom: 22, left: 52 };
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
    .map((d) => `<text x="${x(d - 1).toFixed(1)}" y="${height - 6}" text-anchor="middle" class="axis-label">${d}</text>`)
    .join('');
  return `<svg viewBox="0 0 ${width} ${height}" class="flow-chart" role="img" aria-label="Cumulative cash balance across the month">
    <polygon points="${area}" fill="rgba(201,164,92,0.14)"/>
    <line x1="${pad.left}" y1="${zeroY}" x2="${width - pad.right}" y2="${zeroY}" stroke="#2c3345" stroke-width="1"/>
    <polyline points="${points}" fill="none" stroke="#c9a45c" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${x(days.length - 1).toFixed(1)}" cy="${y(last.balance).toFixed(1)}" r="3.5" fill="#e3c07f"/>
    <text x="${pad.left - 6}" y="${(y(max) + 4).toFixed(1)}" text-anchor="end" class="axis-label">${fmtMoney(max)}</text>
    <text x="${pad.left - 6}" y="${(y(min) + 4).toFixed(1)}" text-anchor="end" class="axis-label">${fmtMoney(min)}</text>
    ${ticks}
  </svg>`;
}

// A single labelled progress bar (used for goals, envelopes, 50/30/20).
export function progressBar(ratio, { color = '#c9a45c', overColor = '#e5534b', height = 8 } = {}) {
  const pct = Math.min(100, Math.max(0, ratio * 100));
  const over = ratio > 1;
  return `<div class="pbar" style="height:${height}px"><div class="pbar-fill" style="width:${pct.toFixed(1)}%;background:${over ? overColor : color}"></div></div>`;
}
