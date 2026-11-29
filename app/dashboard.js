// dashboard.js — the CFO briefing: the household's month at a glance.
// Cash position, where the money went, who spent it, what is coming due,
// and the latest entries in the ledger.

import {
  getState, monthTotals, spendByCategory, spendByMember, envelopeStatus,
  envelopeReconciliation, billsSummary, transactionsInMonth, categoryById,
  memberById, dailyCashFlow,
} from './state.js';
import { donutChart, progressBar, cashFlowChart } from './charts.js';
import { netWorthNow, emergencyRunway, simulateDebts, detectSubscriptions, cashForecast90, lastMonths } from './finance.js';
import { fmtMoney, fmtPct, fmtSigned, fmtDateShort, monthName, monthShort, esc } from './format.js';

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

function kpiCards(state) {
  const nw = netWorthNow(state);
  const runway = emergencyRunway(state);
  const sim = simulateDebts(state.debts, state.settings.extraDebtPayment, state.settings.debtMethod || 'avalanche');
  const audit = detectSubscriptions(state);
  const fc = cashForecast90(state);
  return `
  <section class="stat-grid stat-grid-5">
    ${statCard('Net worth', fmtMoney(nw.net), `${fmtSigned(nw.delta)} this month`, nw.delta >= 0 ? 'tone-good' : 'tone-bad')}
    ${statCard('Emergency runway', `${runway.months.toFixed(1)} mo`, `${fmtMoney(runway.liquid)} liquid ÷ essentials`, runway.months >= 3 ? 'tone-good' : 'tone-bad')}
    ${statCard('Debt-free by', sim.debtFreeDate, `${sim.months} months at +${fmtMoney(state.settings.extraDebtPayment)}/mo`)}
    ${statCard('Subscription leakage', `${fmtMoney(audit.leakageAnnual)}/yr`, `${audit.flaggedCount} flagged of ${audit.subs.length} recurring`, audit.leakageAnnual > 0 ? 'tone-bad' : 'tone-good')}
    ${statCard('90-day projected low', fmtMoney(fc.low.balance), `projected cash, ${fmtDateShort(fc.low.date)} · forecast, not history`, fc.low.balance < 0 ? 'tone-bad' : fc.low.balance < 1000 ? '' : 'tone-good')}
  </section>`;
}

function allNumbersTable(state) {
  const months = lastMonths(state, 3).slice().reverse();
  const byCatMonths = months.map((mk) => spendByCategory(mk));
  const totalsMonths = months.map((mk) => monthTotals(mk));
  const head = `<tr><th>Envelope</th>${months.map((mk) => `<th class="num">${esc(monthShort(mk))}</th>`).join('')}<th class="num">3-mo avg</th><th class="num">Budget</th></tr>`;
  const catRows = state.categories.map((cat) => {
    const vals = byCatMonths.map((m) => m.get(cat.id) || 0);
    const avg = vals.reduce((s, v) => s + v, 0) / vals.length;
    return `<tr><td><span class="dot" style="background:${cat.color}"></span> ${esc(cat.name)}</td>${vals.map((v) => `<td class="num">${fmtMoney(v)}</td>`).join('')}<td class="num">${fmtMoney(avg)}</td><td class="num">${fmtMoney(cat.budget)}</td></tr>`;
  }).join('');
  const totalRow = (label, pick) => `<tr class="total-row"><td>${esc(label)}</td>${totalsMonths.map((t) => `<td class="num">${fmtMoney(pick(t))}</td>`).join('')}<td class="num">${fmtMoney(totalsMonths.reduce((s, t) => s + pick(t), 0) / totalsMonths.length)}</td><td></td></tr>`;
  const nw = netWorthNow(state);
  return `<section class="panel">
    <div class="panel-head"><h2>All the numbers</h2><span class="panel-figure">every envelope, three months, one table</span></div>
    <div class="table-scroll"><table class="dense-table">
      <thead>${head}</thead>
      <tbody>
        ${catRows}
        ${totalRow('Money in', (t) => t.income)}
        ${totalRow('Money out', (t) => t.expenses)}
        ${totalRow('Kept', (t) => t.net)}
        <tr class="total-row"><td>Net worth (now)</td><td class="num" colspan="${months.length + 2}">${fmtMoney(nw.net)} · assets ${fmtMoney(nw.assets)} · liabilities ${fmtMoney(nw.liabilities)}</td></tr>
      </tbody>
    </table></div>
    <p class="panel-note">The same figures the <a href="#/statement">monthly statement</a> prints, with the balance sheet underneath.</p>
  </section>`;
}

export function renderDashboard(root) {
  const state = getState();
  const month = state.month;
  const totals = monthTotals(month);
  const byCat = spendByCategory(month);
  const byMember = spendByMember(month);
  const bills = billsSummary();
  const flow = dailyCashFlow(month);
  const rec = envelopeReconciliation(month);
  const overspendLine = rec.netOverspend > 0
    ? ` ${rec.overCats.length} envelope${rec.overCats.length === 1 ? '' : 's'} ran over budget; net of the under-spent ones, ${fmtMoney(rec.netOverspend)} came out of the month’s ${fmtMoney(rec.buffer)} buffer, and the rate above is what is actually left after it.`
    : ' Every envelope is inside its budget.';

  const segments = state.categories.map((cat) => ({
    label: cat.name, value: byCat.get(cat.id) || 0, color: cat.color,
  }));

  root.innerHTML = `
  <section class="page-head">
    <div>
      <p class="eyebrow">The CFO briefing · ${esc(monthName(month))}</p>
      <h1>Good evening, Hartono household.</h1>
      <p class="lede">Here is where the house stands: <strong>${fmtMoney(totals.net)}</strong> kept so far this month,
      a savings rate of <strong>${fmtPct(totals.savingsRate)}</strong>, and ${bills.unpaidCount} bill${bills.unpaidCount === 1 ? '' : 's'} still to go out.${esc(overspendLine)}</p>
    </div>
    <a class="btn btn-gold" href="#/transactions">+ Add entry</a>
  </section>

  <section class="stat-grid">
    ${statCard('Money in', fmtMoney(totals.income), 'salaries, freelance, interest')}
    ${statCard('Money out', fmtMoney(totals.expenses), 'across 9 envelopes')}
    ${statCard('Kept', fmtMoney(totals.net), 'income minus spending', totals.net >= 0 ? 'tone-good' : 'tone-bad')}
    ${statCard('Savings rate', fmtPct(totals.savingsRate), 'kept ÷ income, overspend included · target 20%+', totals.savingsRate >= 0.2 ? 'tone-good' : '')}
  </section>

  ${kpiCards(state)}

  <section class="grid-2">
    <div class="panel">
      <div class="panel-head"><h2>Where the money went</h2><a href="#/envelopes">Envelopes →</a></div>
      <div class="donut-wrap">
        ${donutChart(segments, { centerTop: fmtMoney(totals.expenses), centerBottom: 'spent' })}
        <ul class="legend">${categoryLegend(state, byCat, totals.expenses)}</ul>
      </div>
    </div>
    <div class="panel">
      <div class="panel-head"><h2>30-day cash flow — actual</h2><a href="#/calendar">Calendar →</a></div>
      ${cashFlowChart(flow, { paydays: [1, 5], monthLabel: monthShort(month).split(' ')[0] })}
      <p class="panel-note">History, not a forecast: the running balance after each day’s entries this month. Salaries land on the 1st and 5th (green markers); the slope after that is the house living within its means. The forward-looking picture is the <a href="#/forecast">90-day projected cash</a> forecast.</p>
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
  </section>

  ${allNumbersTable(state)}`;
}
