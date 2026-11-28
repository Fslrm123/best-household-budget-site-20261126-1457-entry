// envelopes.js — the cash-envelope method, digitised.
// Each category is an envelope stuffed with its monthly budget on the 1st.
// Spending draws it down; what is left is what the house may still spend.
// Budgets are editable in place.

import { getState, envelopeStatus, setCategoryBudget } from './state.js';
import { progressBar } from './charts.js';
import { fmtMoney, fmtPct, esc } from './format.js';

function envelopeCard(cat, status) {
  const leftText = status.over
    ? `${fmtMoney(-status.left)} over the envelope`
    : `${fmtMoney(status.left)} still in the envelope`;
  const fillNote = status.usedRatio >= 1
    ? 'Envelope empty — every further dollar comes out of another envelope.'
    : status.usedRatio >= 0.85
      ? 'Nearly empty. Spend with care for the rest of the month.'
      : status.usedRatio >= 0.5
        ? 'Half gone, half to go.'
        : 'Comfortably full.';
  return `<article class="envelope ${status.over ? 'is-over' : ''}" data-cat="${cat.id}">
    <div class="envelope-flap" style="--cat:${cat.color}"></div>
    <div class="envelope-body">
      <div class="envelope-head">
        <h3><span class="dot" style="background:${cat.color}"></span>${esc(cat.name)}</h3>
        <span class="kind-tag">${cat.kind === 'need' ? 'Need' : 'Want'}</span>
      </div>
      <div class="envelope-figures">
        <span class="env-spent">${fmtMoney(status.spent, true)}</span>
        <span class="env-of">of <span class="env-budget">${fmtMoney(status.budget)}</span></span>
      </div>
      ${progressBar(status.usedRatio, { color: cat.color, height: 10 })}
      <div class="envelope-meta">
        <span class="${status.over ? 'neg' : 'pos'}">${esc(leftText)}</span>
        <span class="env-pct">${fmtPct(status.usedRatio)} used</span>
      </div>
      <p class="env-note">${esc(fillNote)}</p>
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

export function renderEnvelopes(root) {
  const state = getState();
  const month = state.month;
  const cards = state.categories.map((cat) => envelopeCard(cat, envelopeStatus(cat, month))).join('');
  const totalBudget = state.categories.reduce((sum, c) => sum + c.budget, 0);
  const totalSpent = state.categories.reduce((sum, c) => sum + envelopeStatus(c, month).spent, 0);

  root.innerHTML = `
  <section class="page-head">
    <div>
      <p class="eyebrow">The envelope method</p>
      <h1>Cash envelopes</h1>
      <p class="lede">On the 1st, the house stuffs ${fmtMoney(totalBudget)} into nine envelopes.
      ${fmtMoney(totalSpent)} has been spent from them so far; an empty envelope means that kind of spending stops until next month.</p>
    </div>
  </section>
  <section class="envelope-grid">${cards}</section>
  <p class="footnote">Tip from the CFO desk: when an envelope runs dry early two months in a row, the budget is wrong, not the family — raise it and trim a “Want” envelope to pay for it.</p>`;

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
