// forecast.js — the 90-day cash forecast.
// Starting from today's liquid balance, salaries land on their days, bills
// leave on theirs, and everyday spending drips out at the three-month
// average rate. The low point is the number that matters.

import { getState } from './state.js';
import { cashForecast90 } from './finance.js';
import { lineChart } from './charts.js';
import { fmtMoney, fmtDate, fmtDateShort, esc } from './format.js';

export function renderForecast(root) {
  const state = getState();
  const fc = cashForecast90(state);
  const labels = fc.series.map((p, i) => (i % 15 === 0 || i === fc.series.length - 1 ? fmtDateShort(p.date) : ''));
  const lowTone = fc.low.balance < 0 ? 'neg' : fc.low.balance < 1000 ? 'warn' : 'pos';
  const warning = fc.low.balance < 0
    ? `The projection dips ${fmtMoney(-fc.low.balance)} below zero on ${fmtDate(fc.low.date)} — a bill would bounce. Something has to move: a bill date, a Want envelope, or the extra debt payment.`
    : fc.low.balance < 1000
      ? `The thinnest day is ${fmtDate(fc.low.date)} at ${fmtMoney(fc.low.balance)} — above water, but one surprise repair from trouble.`
      : `Even the thinnest day (${fmtDate(fc.low.date)}, ${fmtMoney(fc.low.balance)}) stays comfortably clear. The rhythm of salaries and bills works.`;

  const billRows = state.bills
    .slice()
    .sort((a, b) => a.dueDay - b.dueDay)
    .map((b) => `<div class="mini-row"><span>${esc(b.name)} · day ${b.dueDay}</span><span class="mini-amt">${fmtMoney(b.amount, true)}</span></div>`)
    .join('');

  root.innerHTML = `
  <section class="page-head">
    <div>
      <p class="eyebrow">Cash forecast · next 90 days</p>
      <h1>Low point: <span class="${lowTone}">${fmtMoney(fc.low.balance)}</span> on ${esc(fmtDate(fc.low.date))}</h1>
      <p class="lede">From ${fmtMoney(fc.startBalance)} liquid today, salaries on the 1st and 5th, ${state.bills.length} bills on their due days,
      and everyday spending at ${fmtMoney(fc.dailyVariable, true)} a day (the three-month average). ${esc(warning)}</p>
    </div>
  </section>

  <section class="panel">
    <div class="panel-head"><h2>90-day projected cash</h2><span class="panel-figure">ends at ${fmtMoney(fc.end.balance)} on ${esc(fmtDate(fc.end.date))}</span></div>
    ${lineChart([{ label: 'Projected balance', color: '#c9a45c', values: fc.series.map((p) => p.balance) }], { labels, height: 260 })}
    <p class="panel-note">The saw-teeth are the monthly rhythm: salaries refill, rent and the loan payments drain. The forecast repeats the known bills exactly and treats everything else as a steady drip — a planning picture, not a prophecy.</p>
  </section>

  <section class="grid-2">
    <div class="panel">
      <div class="panel-head"><h2>The fixed outflows in the model</h2></div>
      ${billRows}
    </div>
    <div class="panel">
      <div class="panel-head"><h2>How to read this</h2></div>
      <p class="panel-note">If the low point ever turns red, the fixes in order of kindness: move a bill's due day to just after a salary,
      pause the extra debt payment for one month, or trim a Want envelope. The <a href="#/simulator">what-if simulator</a> prices each of those.</p>
      <div class="forecast-figures">
        <div><span class="fig-label">Start (today)</span><span class="fig-value">${fmtMoney(fc.startBalance)}</span></div>
        <div><span class="fig-label">Daily variable spend</span><span class="fig-value">${fmtMoney(fc.dailyVariable, true)}</span></div>
        <div><span class="fig-label">In 90 days</span><span class="fig-value">${fmtMoney(fc.end.balance)}</span></div>
      </div>
    </div>
  </section>`;
}
