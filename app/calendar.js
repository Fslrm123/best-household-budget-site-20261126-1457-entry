// calendar.js — the cash-flow calendar.
// A month grid that shows, day by day, when money lands and when it leaves,
// with the running balance underneath. Payday clusters and bill clusters
// stop being surprises.

import { getState, dailyCashFlow } from './state.js';
import { cashFlowChart } from './charts.js';
import { fmtMoney, monthName, esc } from './format.js';
import { TODAY } from './seed-data.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function dayCell(cell, todayDay) {
  const classes = ['cal-day'];
  if (cell.day === todayDay) classes.push('is-today');
  if (cell.inflow > 0) classes.push('has-in');
  if (cell.outflow > 0) classes.push('has-out');
  const flows = [];
  if (cell.inflow > 0) flows.push(`<span class="flow-in">+${fmtMoney(cell.inflow)}</span>`);
  if (cell.outflow > 0) flows.push(`<span class="flow-out">−${fmtMoney(cell.outflow)}</span>`);
  return `<div class="${classes.join(' ')}" title="Day ${cell.day}: in ${fmtMoney(cell.inflow, true)}, out ${fmtMoney(cell.outflow, true)}, balance ${fmtMoney(cell.balance, true)}">
    <span class="cal-num">${cell.day}</span>
    <span class="cal-flows">${flows.join('')}</span>
  </div>`;
}

export function renderCalendar(root) {
  const state = getState();
  const month = state.month;
  const days = dailyCashFlow(month);
  const [year, mon] = month.split('-').map(Number);
  const firstWeekday = new Date(year, mon - 1, 1).getDay();
  const todayDay = month === TODAY.slice(0, 7) ? Number(TODAY.slice(8, 10)) : -1;

  const blanks = Array.from({ length: firstWeekday }, () => '<div class="cal-day is-blank"></div>').join('');
  const cells = days.map((cell) => dayCell(cell, todayDay)).join('');
  const biggestIn = days.reduce((best, d) => (d.inflow > (best?.inflow || 0) ? d : best), null);
  const biggestOut = days.reduce((best, d) => (d.outflow > (best?.outflow || 0) ? d : best), null);
  const endBalance = days.length ? days[days.length - 1].balance : 0;

  root.innerHTML = `
  <section class="page-head">
    <div>
      <p class="eyebrow">Cash-flow calendar</p>
      <h1>${esc(monthName(month))}, day by day</h1>
      <p class="lede">Green days pay the house; red days the house pays. The month ends
      <strong>${fmtMoney(endBalance)}</strong> to the good. The biggest inflow was
      <strong>${fmtMoney(biggestIn.inflow)}</strong> on the ${biggestIn.day}th; the heaviest outflow
      <strong>${fmtMoney(biggestOut.outflow)}</strong> on the ${biggestOut.day}th (rent day, as always).</p>
    </div>
  </section>
  <section class="panel">
    <div class="cal-head">${WEEKDAYS.map((d) => `<span>${d}</span>`).join('')}</div>
    <div class="cal-grid">${blanks}${cells}</div>
    <div class="cal-legend">
      <span><span class="flow-in">+in</span> money in</span>
      <span><span class="flow-out">−out</span> money out</span>
      <span class="cal-today-key">today</span>
    </div>
  </section>
  <section class="panel">
    <div class="panel-head"><h2>Running balance</h2><span class="panel-figure">${fmtMoney(endBalance)} by month end</span></div>
    ${cashFlowChart(days, { width: 760, height: 220 })}
    <p class="panel-note">The balance climbs on salary days (1st and 5th) and steps down on rent and bill days. A healthy month never crosses below zero — this one does not come close.</p>
  </section>`;
}
