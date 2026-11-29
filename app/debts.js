// debts.js — the debt payoff planner.
// Every debt with its balance, APR and minimum; avalanche against snowball
// simulated month by month; one slider for the extra payment that aims the
// whole plan. The chosen extra amount persists in the books.

import { getState, setExtraDebtPayment, setDebtMethod } from './state.js';
import { simulateDebts, totalLiabilities } from './finance.js';
import { lineChart } from './charts.js';
import { fmtMoney, esc } from './format.js';

let extra = null; // slider position; seeded from the books on first render

function debtRows(state) {
  return state.debts.map((d) => `<div class="debt-row">
    <span class="debt-main">
      <span class="debt-name">${esc(d.name)}</span>
      <span class="debt-meta">${d.apr}% APR · minimum ${fmtMoney(d.minimum)} · due on the ${d.dueDay}th</span>
    </span>
    <span class="debt-balance">${fmtMoney(d.balance)}</span>
  </div>`).join('');
}

function planCard(title, sim, total, accent, chosen) {
  const first = sim.payoffOrder[0];
  const order = sim.payoffOrder.map((p, i) => `<div class="mini-row ${i === 0 ? 'is-first-clear' : ''}">
    <span>${i + 1}. ${esc(p.name)}${i === 0 ? ' <span class="first-clear-tag">clears first</span>' : ''}</span><span class="mini-amt">${esc(p.date)}</span>
  </div>`).join('');
  return `<div class="plan-card ${chosen ? 'is-chosen' : ''}" style="border-top:3px solid ${accent}">
    <h3>${esc(title)}${chosen ? ' <span class="chosen-tag">your plan</span>' : ''}</h3>
    <div class="plan-figures">
      <div><span class="fig-label">Debt-free</span><span class="fig-value">${esc(sim.debtFreeDate)}</span></div>
      <div><span class="fig-label">Months</span><span class="fig-value">${sim.months}</span></div>
      <div><span class="fig-label">Interest paid</span><span class="fig-value">${fmtMoney(sim.totalInterest)}</span></div>
      <div><span class="fig-label">Total repaid</span><span class="fig-value">${fmtMoney(total + sim.totalInterest)}</span></div>
    </div>
    <p class="plan-first">First debt gone: <strong>${esc(first.name)}</strong> in ${esc(first.date)} (month ${first.month}).</p>
    <h4 class="plan-order-head">Payoff order</h4>
    ${order}
  </div>`;
}

function methodToggle(method) {
  return `<div class="method-toggle" role="group" aria-label="Payoff method">
    <span class="method-toggle-label">Your plan</span>
    <button class="btn btn-small ${method === 'avalanche' ? 'is-on' : ''}" data-method="avalanche" aria-pressed="${method === 'avalanche'}">Avalanche — highest APR first</button>
    <button class="btn btn-small ${method === 'snowball' ? 'is-on' : ''}" data-method="snowball" aria-pressed="${method === 'snowball'}">Snowball — smallest balance first</button>
  </div>`;
}

export function renderDebts(root) {
  const state = getState();
  if (extra === null) extra = state.settings.extraDebtPayment;
  const total = totalLiabilities(state);
  const minsTotal = state.debts.reduce((s, d) => s + d.minimum, 0);
  const method = state.settings.debtMethod || 'avalanche';
  const avalanche = simulateDebts(state.debts, extra, 'avalanche');
  const snowball = simulateDebts(state.debts, extra, 'snowball');
  const chosen = method === 'avalanche' ? avalanche : snowball;
  const minimumsOnly = simulateDebts(state.debts, 0, 'avalanche');
  const savedVsMinimums = minimumsOnly.totalInterest - chosen.totalInterest;
  const interestGap = Math.abs(snowball.totalInterest - avalanche.totalInterest);
  const firstGap = Math.abs(snowball.payoffOrder[0].month - avalanche.payoffOrder[0].month);
  const verdict = `Avalanche attacks the TechWorld store card (29.99% APR) and the Everyday Card (22.99%) first and pays ${fmtMoney(interestGap)} less interest overall. Snowball clears its first debt ${firstGap === 0 ? 'in the same month' : `${firstGap} month${firstGap === 1 ? '' : 's'} ${snowball.payoffOrder[0].month < avalanche.payoffOrder[0].month ? 'sooner' : 'later'}`} — a quicker win, at a higher total cost. The dashboard countdown follows whichever plan you pick.`;
  const labels = avalanche.series.map((_, i) => (i % 6 === 0 ? `+${i}mo` : ''));

  root.innerHTML = `
  <section class="page-head">
    <div>
      <p class="eyebrow">Debt plan</p>
      <h1>${fmtMoney(total)} of debt, one honest way out</h1>
      <p class="lede">Five debts, ${fmtMoney(minsTotal)} of minimums a month. Aim an extra
      <strong>${fmtMoney(extra)}</strong> at them with the <strong>${method}</strong> method and the house is debt-free by <strong>${esc(chosen.debtFreeDate)}</strong> —
      saving <strong class="pos">${fmtMoney(savedVsMinimums)}</strong> of interest against minimums alone.</p>
    </div>
  </section>

  <section class="panel">
    <div class="panel-head"><h2>The debts</h2><span class="panel-figure">sorted by due day in the bills view</span></div>
    ${debtRows(state)}
  </section>

  <section class="panel">
    <div class="panel-head"><h2>Extra payment</h2><span class="panel-figure" id="extra-figure">${fmtMoney(extra)} / month on top of minimums</span></div>
    ${methodToggle(method)}
    <input type="range" id="extra-slider" min="0" max="1000" step="25" value="${extra}" aria-label="Extra monthly debt payment">
    <div class="slider-scale"><span>$0 — minimums only</span><span>$1,000</span></div>
    <p class="panel-note">Drag and both plans recompute live. The amount is saved to the books and drives the dashboard countdown and the what-if simulator.</p>
    <p class="panel-note">${esc(verdict)}</p>
  </section>

  <section class="grid-2">
    ${planCard('Avalanche — highest APR first', avalanche, total, '#c9a45c', method === 'avalanche')}
    ${planCard('Snowball — smallest balance first', snowball, total, '#5b8def', method === 'snowball')}
  </section>

  <section class="panel">
    <div class="panel-head"><h2>Balance over time</h2><span class="panel-figure">with ${fmtMoney(extra)} extra</span></div>
    ${lineChart([
      { label: 'Avalanche', color: '#c9a45c', values: avalanche.series },
      { label: 'Snowball', color: '#5b8def', values: snowball.series },
      { label: 'Minimums only', color: '#e5534b', values: minimumsOnly.series },
    ], { labels, height: 240 })}
    <p class="panel-note">Avalanche wins on interest (${fmtMoney(snowball.totalInterest - avalanche.totalInterest)} less than snowball here);
    snowball clears the first debt sooner, which some households find easier to stick with. Either beats minimums-only by years.</p>
  </section>`;

  const slider = root.querySelector('#extra-slider');
  slider.addEventListener('input', (e) => {
    extra = Number(e.target.value);
    renderDebts(root);
    const s = root.querySelector('#extra-slider');
    s.focus();
  });
  slider.addEventListener('change', (e) => {
    setExtraDebtPayment(Number(e.target.value));
  });
  root.querySelectorAll('[data-method]').forEach((btn) => {
    btn.addEventListener('click', () => setDebtMethod(btn.getAttribute('data-method')));
  });
}
