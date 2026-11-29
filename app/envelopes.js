// envelopes.js — the cash-envelope method, digitised.
// Each category is an envelope stuffed with its monthly budget on the 1st.
// Spending draws it down; what is left is what the house may still spend.
// When a Need envelope overspends, the overage is drawn from the month's
// buffer — income the house never stuffed into an envelope — never from
// another envelope's cash. The reconciliation strip at the top proves the
// envelopes and the CFO briefing are telling the same story.

import {
  getState, envelopeStatus, envelopeReconciliation,
  setCategoryBudget, coverEnvelopeFromBuffer, bufferCoverFor,
} from './state.js';
import { progressBar } from './charts.js';
import { fmtMoney, fmtMoneyCents, fmtPct, esc } from './format.js';

// Functional status: colour belongs to the budget's health, not the
// category. Safe = green/teal, near the limit = amber, over = coral.
function statusOf(status) {
  if (status.over) return { key: 'over', label: 'Over', color: '#e5534b' };
  if (status.usedRatio >= 0.85) return { key: 'near', label: 'Near limit', color: '#e5a54b' };
  return { key: 'ok', label: 'On track', color: '#43c6c0' };
}

function envelopeCard(cat, status, month) {
  const st = statusOf(status);
  const covered = bufferCoverFor(cat.id, month);
  const leftText = status.over
    ? `${fmtMoney(-status.left)} over the envelope`
    : `${fmtMoney(status.left)} still in the envelope`;
  const fillNote = status.over
    ? 'Overspend is drawn from the month’s buffer (unallocated income), not from another envelope.'
    : status.usedRatio >= 0.85
      ? 'Nearly empty. Spend with care for the rest of the month.'
      : status.usedRatio >= 0.5
        ? 'Half gone, half to go.'
        : 'Comfortably full.';
  const coverNote = covered > 0
    ? `<p class="env-cover-note">Covered ${fmtMoneyCents(covered)} from the buffer this month.</p>`
    : '';
  const quickActions = status.over
    ? `<div class="env-actions">
        <button class="btn btn-small btn-cover" data-cover="${cat.id}">Cover from buffer</button>
        <a class="btn btn-small" href="#/transactions?cat=${cat.id}">View transactions</a>
      </div>`
    : '';
  return `<article class="envelope ${status.over ? 'is-over' : ''}" data-cat="${cat.id}">
    <div class="envelope-flap"></div>
    <div class="envelope-body">
      <div class="envelope-head">
        <h3><span class="dot" style="background:${cat.color}"></span>${esc(cat.name)}</h3>
        <span class="env-tags">
          <span class="status-badge status-${st.key}">${st.label}</span>
          <span class="kind-tag">${cat.kind === 'need' ? 'Need' : 'Want'}</span>
        </span>
      </div>
      <div class="envelope-figures">
        <span class="env-spent">${fmtMoneyCents(status.spent)}</span>
        <span class="env-of">of <span class="env-budget">${fmtMoney(status.budget)}</span></span>
      </div>
      ${progressBar(status.usedRatio, { color: st.color, height: 10 })}
      <div class="envelope-meta">
        <span class="${status.over ? 'neg' : 'pos'}">${esc(leftText)}</span>
        <span class="env-pct">${fmtPct(status.usedRatio)} used</span>
      </div>
      <p class="env-note">${esc(fillNote)}</p>
      ${coverNote}
      ${quickActions}
      <div class="env-edit">
        <button class="btn btn-small" data-edit="${cat.id}">Edit budget</button>
        <form class="env-form" data-form="${cat.id}" hidden>
          <label>Monthly budget $<input type="number" min="0" step="10" value="${status.budget}" required></label>
          <button class="btn btn-small btn-gold" type="submit">Save</button>
          <button class="btn btn-small" type="button" data-cancel="${cat.id}">Cancel</button>
        </form>
      </div>
    </div>
  </article>`;
}

function reconciliationStrip(rec) {
  const overNames = rec.overCats.map(({ cat }) => cat.name).join(', ');
  const overLine = rec.netOverspend > 0
    ? `<div class="recon-item recon-over">
        <span class="recon-label">Net overspend (from buffer)</span>
        <span class="recon-value neg">${fmtMoney(rec.netOverspend)}</span>
        <span class="recon-sub">${esc(overNames)} ${fmtMoney(rec.overspend)} over; others ${fmtMoney(rec.underspend)} under</span>
      </div>`
    : `<div class="recon-item">
        <span class="recon-label">Overspend</span>
        <span class="recon-value pos">$0</span>
        <span class="recon-sub">every envelope inside its budget</span>
      </div>`;
  return `<section class="recon-strip" aria-label="How the envelopes reconcile with the month">
    <div class="recon-item">
      <span class="recon-label">Stuffed on the 1st</span>
      <span class="recon-value">${fmtMoney(rec.totalBudget)}</span>
      <span class="recon-sub">nine envelopes</span>
    </div>
    <div class="recon-item">
      <span class="recon-label">Spent so far</span>
      <span class="recon-value">${fmtMoney(rec.expenses)}</span>
      <span class="recon-sub">the briefing’s “money out”</span>
    </div>
    ${overLine}
    <div class="recon-item">
      <span class="recon-label">Buffer (income − budgets)</span>
      <span class="recon-value">${fmtMoney(rec.buffer)}</span>
      <span class="recon-sub">${fmtMoney(rec.bufferAfterOverspend)} left after overspend</span>
    </div>
    <div class="recon-item">
      <span class="recon-label">Kept · savings rate</span>
      <span class="recon-value pos">${fmtMoney(rec.net)} · ${fmtPct(rec.savingsRate)}</span>
      <span class="recon-sub">actual, overspend included</span>
    </div>
  </section>`;
}

export function renderEnvelopes(root) {
  const state = getState();
  const month = state.month;
  const rec = envelopeReconciliation(month);
  const cards = state.categories.map((cat) => envelopeCard(cat, envelopeStatus(cat, month), month)).join('');
  const overCount = rec.overCats.length;

  root.innerHTML = `
  <section class="page-head">
    <div>
      <p class="eyebrow">The envelope method</p>
      <h1>Cash envelopes</h1>
      <p class="lede">On the 1st, the house stuffs ${fmtMoney(rec.totalBudget)} into nine envelopes and keeps the
      remaining ${fmtMoney(rec.buffer)} of its ${fmtMoney(rec.income)} income as a buffer.
      ${fmtMoney(rec.expenses)} has been spent so far${overCount ? `; ${overCount} envelope${overCount === 1 ? '' : 's'} ran over budget, and after the under-spent envelopes hand their leftovers back, ${fmtMoney(rec.netOverspend)} net was drawn from that buffer` : ''}.
      Even after the overspend, the house has kept <strong>${fmtMoney(rec.net)}</strong> — a savings rate of
      <strong>${fmtPct(rec.savingsRate)}</strong>, exactly as the CFO briefing reports.</p>
    </div>
  </section>
  ${reconciliationStrip(rec)}
  <section class="envelope-grid">${cards}</section>
  <p class="footnote">Tip from the CFO desk: when an envelope runs dry early two months in a row, the budget is wrong, not the family — raise it and trim a “Want” envelope to pay for it.</p>`;

  root.querySelectorAll('[data-cover]').forEach((btn) => {
    btn.addEventListener('click', () => {
      coverEnvelopeFromBuffer(btn.getAttribute('data-cover'), month);
    });
  });
  root.querySelectorAll('[data-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-edit');
      const form = root.querySelector(`[data-form="${id}"]`);
      form.hidden = false;
      btn.hidden = true;
      form.querySelector('input').focus();
      form.querySelector('input').select();
    });
  });
  root.querySelectorAll('[data-cancel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-cancel');
      root.querySelector(`[data-form="${id}"]`).hidden = true;
      root.querySelector(`[data-edit="${id}"]`).hidden = false;
    });
  });
  root.querySelectorAll('.env-form').forEach((form) => {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const id = form.getAttribute('data-form');
      const value = Number(form.querySelector('input').value);
      if (Number.isFinite(value) && value >= 0) setCategoryBudget(id, value);
    });
  });
}
