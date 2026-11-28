// dashboard.js — the CFO briefing: the household's month at a glance.
// Cash position, where the money went, who spent it, what is coming due,
// and the latest entries in the ledger.

import {
  getState, monthTotals, spendByCategory, spendByMember, envelopeStatus,
  billsSummary, transactionsInMonth, categoryById, memberById, dailyCashFlow,
} from './state.js';
import { donutChart, progressBar, cashFlowChart } from './charts.js';
import { fmtMoney, fmtPct, fmtDateShort, monthName, esc } from './format.js';

function statCard(label, value, sub, tone = '') {
  return `<div class="stat-card ${tone}">
    <div class="stat-label">${esc(label)}</div>
    <div class="stat-value">${esc(value)}</div>
    <div class="stat-sub">${esc(sub)}</div>
  </div>`;
}

function categoryLegend(state, byCat, total) {
  return state.categories
    .map((cat) => ({ cat, amount: byCat.get(cat.id) || 0 }))
    .filter((row) => row.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .map(({ cat, amount }) => `<li>
      <span class="dot" style="background:${cat.color}"></span>
      <span class="legend-name">${esc(cat.name)}</span>
      <span class="legend-amount">${fmtMoney(amount)}</span>
      <span class="legend-share">${total > 0 ? fmtPct(amount / total) : '0%'}</span>
    </li>`)
    .join('');
}

function memberChips(state, byMember, totalSpent) {
  return state.members.map((member) => {
    const row = byMember.get(member.id) || { spent: 0, earned: 0, count: 0 };
    const share = totalSpent > 0 ? row.spent / totalSpent : 0;
    return `<a class="member-chip" href="#/members">
      <span class="avatar" style="background:${member.color}">${esc(member.initials)}</span>
      <span class="member-chip-body">
        <span class="member-chip-name">${esc(member.name)}</span>
        <span class="member-chip-meta">${fmtMoney(row.spent)} spent · ${fmtPct(share)} of house</span>
      </span>
    </a>`;
  }).join('');
}

function envelopeSnapshot(state, month) {
  const rows = state.categories
    .map((cat) => ({ cat, status: envelopeStatus(cat, month) }))
    .sort((a, b) => b.status.usedRatio - a.status.usedRatio)
    .slice(0, 4);
  return rows.map(({ cat, status }) => `<a class="snap-row" href="#/envelopes">
    <span class="snap-name"><span class="dot" style="background:${cat.color}"></span>${esc(cat.name)}</span>
    <span class="snap-bar">${progressBar(status.usedRatio, { color: cat.color, height: 6 })}</span>
    <span class="snap-amt ${status.over ? 'neg' : ''}">${status.over ? fmtMoney(-status.left) + ' over' : fmtMoney(status.left) + ' left'}</span>
  </a>`).join('');
}

function upcomingBills(state) {
  const unpaid = state.bills.filter((b) => !b.paid).sort((a, b) => a.dueDay - b.dueDay);
  if (!unpaid.length) return '<p class="empty-note">Every bill this month is paid. The desk is clear.</p>';
  return unpaid.map((bill) => `<a class="bill-mini" href="#/bills">
    <span class="bill-mini-name">${esc(bill.name)}</span>
    <span class="bill-mini-due">due ${bill.dueDay}</span>
    <span class="bill-mini-amt">${fmtMoney(bill.amount, true)}</span>
  </a>`).join('');
}

function recentEntries(month) {
  const recent = transactionsInMonth(month).slice(0, 6);
  return recent.map((t) => {
    const cat = t.category === 'income' ? null : categoryById(t.category);
    const member = memberById(t.member);
    const color = t.type === 'income' ? '#4cc38a' : (cat ? cat.color : '#9aa1b1');
    return `<div class="tx-row">
      <span class="tx-dot" style="background:${color}"></span>
      <span class="tx-main">
        <span class="tx-desc">${esc(t.desc)}</span>
        <span class="tx-meta">${fmtDateShort(t.date)} · ${esc(cat ? cat.name : 'Income')} · ${esc(member ? member.name : '')}</span>
      </span>
      <span class="tx-amt ${t.type === 'income' ? 'pos' : ''}">${t.type === 'income' ? '+' : '−'}${fmtMoney(t.amount, true)}</span>
    </div>`;
  }).join('');
}

export function renderDashboard(root) {
  const state = getState();
  const month = state.month;
  const totals = monthTotals(month);
  const byCat = spendByCategory(month);
  const byMember = spendByMember(month);
  const bills = billsSummary();
  const flow = dailyCashFlow(month);

  const segments = state.categories.map((cat) => ({
    label: cat.name, value: byCat.get(cat.id) || 0, color: cat.color,
  }));

  root.innerHTML = `
  <section class="page-head">
    <div>
      <p class="eyebrow">The CFO briefing · ${esc(monthName(month))}</p>
      <h1>Good evening, Hartono household.</h1>
      <p class="lede">Here is where the house stands: <strong>${fmtMoney(totals.net)}</strong> kept so far this month,
      a savings rate of <strong>${fmtPct(totals.savingsRate)}</strong>, and ${bills.unpaidCount} bill${bills.unpaidCount === 1 ? '' : 's'} still to go out.</p>
    </div>
    <a class="btn btn-gold" href="#/transactions">+ Add entry</a>
  </section>

  <section class="stat-grid">
    ${statCard('Money in', fmtMoney(totals.income), 'salaries, freelance, interest')}
    ${statCard('Money out', fmtMoney(totals.expenses), 'across 9 envelopes')}
    ${statCard('Kept', fmtMoney(totals.net), 'income minus spending', totals.net >= 0 ? 'tone-good' : 'tone-bad')}
    ${statCard('Savings rate', fmtPct(totals.savingsRate), 'target: 20% or better', totals.savingsRate >= 0.2 ? 'tone-good' : '')}
  </section>

  <section class="grid-2">
    <div class="panel">
      <div class="panel-head"><h2>Where the money went</h2><a href="#/envelopes">Envelopes →</a></div>
      <div class="donut-wrap">
        ${donutChart(segments, { centerTop: fmtMoney(totals.expenses), centerBottom: 'spent' })}
        <ul class="legend">${categoryLegend(state, byCat, totals.expenses)}</ul>
      </div>
    </div>
    <div class="panel">
      <div class="panel-head"><h2>Cash through the month</h2><a href="#/calendar">Calendar →</a></div>
      ${cashFlowChart(flow)}
      <p class="panel-note">Running balance after each day's entries. Salaries land on the 1st and 5th; the slope after that is the house living within its means.</p>
    </div>
  </section>

  <section class="grid-2">
    <div class="panel">
      <div class="panel-head"><h2>The household</h2><a href="#/members">Member views →</a></div>
      <div class="member-chips">${memberChips(state, byMember, totals.expenses)}</div>
      <div class="panel-head sub"><h3>Envelopes under pressure</h3></div>
      ${envelopeSnapshot(state, month)}
    </div>
    <div class="panel">
      <div class="panel-head"><h2>Latest entries</h2><a href="#/transactions">Full ledger →</a></div>
      ${recentEntries(month)}
      <div class="panel-head sub"><h3>Still to pay</h3></div>
      ${upcomingBills(state)}
    </div>
  </section>`;
}
