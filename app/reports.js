// reports.js — the CFO's monthly review.
// Month-over-month movement, the heaviest envelopes, a pace forecast for
// month end, and the 50/30/20 rule checked against real figures.

import {
  getState, monthTotals, spendByCategory, forecast, fiftyThirtyTwenty,
  previousMonthKey,
} from './state.js';
import { compareBars, progressBar } from './charts.js';
import { fmtMoney, fmtPct, monthName, monthShort, esc } from './format.js';

function deltaChip(current, previous, invert = false) {
  if (previous === 0) return '<span class="delta flat">new</span>';
  const change = (current - previous) / previous;
  const good = invert ? change < 0 : change > 0;
  const arrow = change > 0 ? '▲' : change < 0 ? '▼' : '■';
  const cls = change === 0 ? 'flat' : good ? 'good' : 'bad';
  return `<span class="delta ${cls}">${arrow} ${fmtPct(Math.abs(change))}</span>`;
}

function ruleRow(label, ratio, target, amount, note) {
  const over = ratio > target;
  return `<div class="rule-row">
    <div class="rule-head">
      <span class="rule-name">${esc(label)}</span>
      <span class="rule-fig">${fmtPct(ratio)} <small>of income · target ${fmtPct(target)}</small></span>
    </div>
    ${progressBar(ratio / target, { color: over ? '#e5a54b' : '#4cc38a', overColor: '#e5534b', height: 8 })}
    <p class="rule-note">${esc(note)} (${fmtMoney(amount)})</p>
  </div>`;
}

export function renderReports(root) {
  const state = getState();
  const month = state.month;
  const prevKey = previousMonthKey(month);
  const now = monthTotals(month);
  const prev = monthTotals(prevKey);
  const nowByCat = spendByCategory(month);
  const prevByCat = spendByCategory(prevKey);
  const fc = forecast(month);
  const rule = fiftyThirtyTwenty(month);

  const compareRows = state.categories
    .map((cat) => ({
      label: cat.name,
      current: nowByCat.get(cat.id) || 0,
      previous: prevByCat.get(cat.id) || 0,
      color: cat.color,
    }))
    .sort((a, b) => b.current - a.current);

  const topRows = compareRows.slice(0, 5).map((row, i) => `<div class="top-row">
    <span class="top-rank">${i + 1}</span>
    <span class="top-name"><span class="dot" style="background:${row.color}"></span>${esc(row.label)}</span>
    <span class="top-amt">${fmtMoney(row.current)}</span>
    ${deltaChip(row.current, row.previous, true)}
  </div>`).join('');

  const verdict = fc.projectedNet >= 0
    ? `At the current pace of ${fmtMoney(fc.dailyBurn, true)} a day, the house ends the month about ${fmtMoney(fc.projectedNet)} ahead.`
    : `At the current pace of ${fmtMoney(fc.dailyBurn, true)} a day, spending would outrun income by ${fmtMoney(-fc.projectedNet)} — time to close a Want envelope or two.`;

  root.innerHTML = `
  <section class="page-head">
    <div>
      <p class="eyebrow">Monthly review</p>
      <h1>${esc(monthName(month))} vs ${esc(monthName(prevKey))}</h1>
      <p class="lede">Income ${fmtMoney(now.income)} ${deltaChip(now.income, prev.income)} · spending ${fmtMoney(now.expenses)} ${deltaChip(now.expenses, prev.expenses, true)} ·
      kept ${fmtMoney(now.net)} ${deltaChip(now.net, prev.net)}.</p>
    </div>
  </section>

  <section class="grid-2">
    <div class="panel">
      <div class="panel-head"><h2>Envelope by envelope</h2><span class="panel-figure">${esc(monthShort(month))} vs ${esc(monthShort(prevKey))}</span></div>
      ${compareBars(compareRows, { currentLabel: monthShort(month), previousLabel: monthShort(prevKey) })}
      <p class="panel-note">Bright bar: this month. Pale bar: last month. Groceries and dining are the two to watch.</p>
    </div>
    <div class="panel">
      <div class="panel-head"><h2>Heaviest envelopes</h2></div>
      ${topRows}
      <div class="panel-head sub"><h3>Pace forecast</h3></div>
      <div class="forecast-figures">
        <div><span class="fig-label">Spent in ${fc.elapsed} days</span><span class="fig-value">${fmtMoney(now.expenses)}</span></div>
        <div><span class="fig-label">Projected month-end spend</span><span class="fig-value">${fmtMoney(fc.projectedSpend)}</span></div>
        <div><span class="fig-label">Projected kept</span><span class="fig-value ${fc.projectedNet >= 0 ? 'pos' : 'neg'}">${fmtMoney(fc.projectedNet)}</span></div>
      </div>
      <p class="panel-note">${esc(verdict)}</p>
    </div>
  </section>

  <section class="panel">
    <div class="panel-head"><h2>The 50/30/20 check</h2><span class="panel-figure">against ${fmtMoney(rule.income)} of income</span></div>
    ${ruleRow('Needs — housing, food, transport, health, kids', rule.needsRatio, 0.5, rule.needs,
      rule.needsRatio <= 0.5 ? 'Inside the 50% line. The essentials are under control.' : 'Over the 50% line — the fixed costs are squeezing everything else.')}
    ${ruleRow('Wants — dining out, entertainment, shopping', rule.wantsRatio, 0.3, rule.wants,
      rule.wantsRatio <= 0.3 ? 'Inside the 30% line. Fun is funded, not leaking.' : 'Over the 30% line — the Want envelopes are eating the savings.')}
    ${ruleRow('Saved — what the house kept', Math.max(0, rule.savedRatio), 0.2, rule.saved,
      rule.savedRatio >= 0.2 ? 'At or above the 20% line. The future is being paid first.' : 'Below the 20% line — every Want dollar trimmed lands here.')}
  </section>`;
}
