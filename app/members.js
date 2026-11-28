// members.js — one page per person at the table.
// The household CFO does not just track envelopes; it knows who spent what,
// so the family can talk about habits, not blame.

import {
  getState, spendByMember, memberTopCategory, monthTotals, categoryById,
  transactionsInMonth,
} from './state.js';
import { progressBar } from './charts.js';
import { fmtMoney, fmtPct, fmtDateShort, esc } from './format.js';

function memberCard(member, row, totalSpent, month) {
  const share = totalSpent > 0 ? row.spent / totalSpent : 0;
  const top = memberTopCategory(member.id, month);
  const topCat = top ? categoryById(top.id) : null;
  const net = row.earned - row.spent;
  const recent = transactionsInMonth(month)
    .filter((t) => t.member === member.id && t.type === 'expense')
    .slice(0, 3);
  const recentHtml = recent.length
    ? recent.map((t) => `<div class="mini-row"><span>${esc(t.desc)}</span><span class="mini-amt">${fmtMoney(t.amount, true)}</span></div>`).join('')
    : '<p class="empty-note">No spending recorded this month.</p>';
  return `<article class="member-card">
    <div class="member-head">
      <span class="avatar avatar-lg" style="background:${member.color}">${esc(member.initials)}</span>
      <div>
        <h3>${esc(member.name)}</h3>
        <p class="member-role">${esc(member.role)}</p>
      </div>
      <span class="member-share">${fmtPct(share)}<small>of house spend</small></span>
    </div>
    ${progressBar(share, { color: member.color, height: 8 })}
    <div class="member-figures">
      <div><span class="fig-label">Brought in</span><span class="fig-value pos">${fmtMoney(row.earned)}</span></div>
      <div><span class="fig-label">Spent</span><span class="fig-value">${fmtMoney(row.spent)}</span></div>
      <div><span class="fig-label">Net</span><span class="fig-value ${net >= 0 ? 'pos' : 'neg'}">${fmtMoney(net)}</span></div>
      <div><span class="fig-label">Entries</span><span class="fig-value">${row.count}</span></div>
    </div>
    <p class="member-top">${topCat
      ? `Biggest envelope: <strong style="color:${topCat.color}">${esc(topCat.name)}</strong> at ${fmtMoney(top.amount)}.`
      : 'No envelope spending yet this month.'}</p>
    <div class="member-recent"><h4>Latest spending</h4>${recentHtml}</div>
  </article>`;
}

export function renderMembers(root) {
  const state = getState();
  const month = state.month;
  const byMember = spendByMember(month);
  const totals = monthTotals(month);
  const cards = state.members
    .map((member) => memberCard(member, byMember.get(member.id) || { spent: 0, earned: 0, count: 0 }, totals.expenses, month))
    .join('');

  root.innerHTML = `
  <section class="page-head">
    <div>
      <p class="eyebrow">The household</p>
      <h1>Four chairs, one ledger</h1>
      <p class="lede">Every entry is signed by the person who made it. Shared spending — rent, utilities,
      family dinners — sits in its own chair so nobody is blamed for the roof.</p>
    </div>
  </section>
  <section class="member-grid">${cards}</section>
  <p class="footnote">House rule, agreed at the kitchen table: personal “Want” spending over $75 gets a mention at the Sunday money chat — not permission, just daylight.</p>`;
}
