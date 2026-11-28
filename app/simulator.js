// simulator.js — the what-if desk.
// Four levers — income, rent, groceries, extra debt payment — and every
// headline number recomputes as they move: savings rate, debt-free date,
// and the liquid balance a year from now.

import { getState } from './state.js';
import { whatIfProjection } from './finance.js';
import { lineChart } from './charts.js';
import { fmtMoney, fmtPct, fmtSigned, esc } from './format.js';

const levers = { incomePct: 0, rentDelta: 0, groceryCutPct: 0, extraDebt: null };

function leverRow(id, label, min, max, step, value, display) {
  return `<div class="lever">
    <div class="lever-head"><label for="${id}">${esc(label)}</label><span class="lever-value" id="${id}-value">${esc(display)}</span></div>
    <input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}">
    <div class="slider-scale"><span>${min}</span><span>${max}</span></div>
  </div>`;
}

export function renderSimulator(root) {
  const state = getState();
  if (levers.extraDebt === null) levers.extraDebt = state.settings.extraDebtPayment;
  const base = whatIfProjection(state, { incomePct: 0, rentDelta: 0, groceryCutPct: 0, extraDebt: state.settings.extraDebtPayment });
  const proj = whatIfProjection(state, levers);
  const labels = proj.balances.map((_, i) => (i === 0 ? 'now' : `+${i}mo`));
  const balanceIn12 = proj.balances[proj.balances.length - 1];
  const baseIn12 = base.balances[base.balances.length - 1];

  root.innerHTML = `
  <section class="page-head">
    <div>
      <p class="eyebrow">What-if simulator</p>
      <h1>Pull a lever, watch the year change</h1>
      <p class="lede">Baselines are the last three months' real averages. Move anything and the savings rate,
      the debt-free date and the twelve-month balance follow instantly.</p>
    </div>
  </section>

  <section class="grid-2">
    <div class="panel">
      <div class="panel-head"><h2>The levers</h2><button class="btn btn-small" id="sim-reset" type="button">Reset to today</button></div>
      ${leverRow('sim-income', 'Income change', -20, 30, 1, levers.incomePct, `${levers.incomePct > 0 ? '+' : ''}${levers.incomePct}%`)}
      ${leverRow('sim-rent', 'Rent change ($ / month)', -300, 300, 25, levers.rentDelta, fmtSigned(levers.rentDelta))}
      ${leverRow('sim-grocery', 'Grocery cut', 0, 40, 1, levers.groceryCutPct, `${levers.groceryCutPct}%`)}
      ${leverRow('sim-extra', 'Extra debt payment ($ / month)', 0, 800, 25, levers.extraDebt, fmtMoney(levers.extraDebt))}
    </div>
    <div class="panel">
      <div class="panel-head"><h2>Projected year</h2><span class="panel-figure">vs today</span></div>
      <div class="forecast-figures">
        <div><span class="fig-label">Savings rate</span><span class="fig-value">${fmtPct(proj.savingsRate)}</span><span class="fig-delta">${fmtSigned((proj.savingsRate - base.savingsRate) * 100)} pts</span></div>
        <div><span class="fig-label">Kept / month</span><span class="fig-value">${fmtMoney(proj.kept)}</span><span class="fig-delta">${fmtSigned(proj.kept - base.kept)}</span></div>
        <div><span class="fig-label">Debt-free</span><span class="fig-value">${esc(proj.sim.debtFreeDate)}</span><span class="fig-delta">${proj.sim.months} months · ${fmtMoney(proj.sim.totalInterest)} interest</span></div>
      </div>
      <div class="forecast-figures">
        <div><span class="fig-label">Balance in 12 months</span><span class="fig-value">${fmtMoney(balanceIn12)}</span><span class="fig-delta">${fmtSigned(balanceIn12 - baseIn12)} vs no change</span></div>
        <div><span class="fig-label">Projected income / mo</span><span class="fig-value">${fmtMoney(proj.income)}</span></div>
        <div><span class="fig-label">Projected spend / mo</span><span class="fig-value">${fmtMoney(proj.expenses)}</span></div>
      </div>
      <p class="panel-note">The balance line assumes the levers hold for twelve months, minimums stay inside spending, and freed minimums stay in the account once the debts clear.</p>
    </div>
  </section>

  <section class="panel">
    <div class="panel-head"><h2>Liquid balance, next twelve months</h2></div>
    ${lineChart([
      { label: 'With your levers', color: '#c9a45c', values: proj.balances },
      { label: 'No change', color: '#9aa1b1', values: base.balances },
    ], { labels, height: 240 })}
  </section>`;

  const bind = (id, key, format) => {
    const input = root.querySelector(`#${id}`);
    input.addEventListener('input', (e) => {
      levers[key] = Number(e.target.value);
      renderSimulator(root);
      const el = root.querySelector(`#${id}`);
      el.focus();
    });
  };
  bind('sim-income', 'incomePct');
  bind('sim-rent', 'rentDelta');
  bind('sim-grocery', 'groceryCutPct');
  bind('sim-extra', 'extraDebt');
  root.querySelector('#sim-reset').addEventListener('click', () => {
    levers.incomePct = 0; levers.rentDelta = 0; levers.groceryCutPct = 0;
    levers.extraDebt = getState().settings.extraDebtPayment;
    renderSimulator(root);
  });
}
