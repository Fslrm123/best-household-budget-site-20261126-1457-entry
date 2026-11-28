// bills.js — bills and subscriptions, the money that leaves on schedule.
// Toggle a bill paid or unpaid; the totals and the dashboard follow.

import { getState, billsSummary, toggleBillPaid } from './state.js';
import { progressBar } from './charts.js';
import { fmtMoney, monthName, esc } from './format.js';
import { TODAY } from './seed-data.js';

function billRow(bill, todayDay) {
  const overdue = !bill.paid && bill.dueDay < todayDay;
  const dueToday = !bill.paid && bill.dueDay === todayDay;
  const status = bill.paid
    ? '<span class="bill-status paid">Paid</span>'
    : overdue
      ? '<span class="bill-status overdue">Overdue</span>'
      : dueToday
        ? '<span class="bill-status due">Due today</span>'
        : '<span class="bill-status upcoming">Upcoming</span>';
  return `<div class="bill-row ${bill.paid ? 'is-paid' : ''}">
    <span class="bill-day">${bill.dueDay}</span>
    <span class="bill-main">
      <span class="bill-name">${esc(bill.name)}</span>
      <span class="bill-meta">Due on the ${bill.dueDay}${bill.dueDay === 1 ? 'st' : bill.dueDay === 2 ? 'nd' : bill.dueDay === 3 ? 'rd' : 'th'} of each month</span>
    </span>
    ${status}
    <span class="bill-amt">${fmtMoney(bill.amount, true)}</span>
    <button class="btn btn-small ${bill.paid ? '' : 'btn-gold'}" data-toggle="${bill.id}">${bill.paid ? 'Mark unpaid' : 'Mark paid'}</button>
  </div>`;
}

export function renderBills(root) {
  const state = getState();
  const summary = billsSummary();
  const todayDay = Number(TODAY.slice(8, 10));
  const rows = state.bills.slice().sort((a, b) => a.dueDay - b.dueDay).map((b) => billRow(b, todayDay)).join('');
  const paidRatio = summary.total > 0 ? summary.paid / summary.total : 0;

  root.innerHTML = `
  <section class="page-head">
    <div>
      <p class="eyebrow">Bills & subscriptions</p>
      <h1>The scheduled outflows</h1>
      <p class="lede">${esc(monthName(state.month))} carries <strong>${fmtMoney(summary.total, true)}</strong> of scheduled bills.
      <strong>${fmtMoney(summary.paid, true)}</strong> is already out the door;
      <strong>${fmtMoney(summary.unpaidTotal, true)}</strong> remains${summary.nextDue ? `, next up <strong>${esc(summary.nextDue.name)}</strong> on the ${summary.nextDue.dueDay}th` : ''}.</p>
    </div>
  </section>
  <section class="panel">
    <div class="panel-head"><h2>Paid so far</h2><span class="panel-figure">${fmtMoney(summary.paid)} of ${fmtMoney(summary.total)}</span></div>
    ${progressBar(paidRatio, { color: '#4cc38a', height: 10 })}
    <div class="bill-list">${rows}</div>
  </section>
  <p class="footnote">Subscriptions hide in this list on purpose: anything that charges the house monthly must earn its line here, or it gets cancelled at the Sunday money chat.</p>`;

  root.querySelectorAll('[data-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => toggleBillPaid(btn.getAttribute('data-toggle')));
  });
}
