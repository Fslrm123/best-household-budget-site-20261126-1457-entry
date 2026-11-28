// runway.js — the emergency fund runway.
// Liquid savings divided by what the essentials actually cost each month:
// how long the house could keep the lights on with no income at all.

import { getState, spendByCategory, addGoalContribution } from './state.js';
import { emergencyRunway, lastMonths } from './finance.js';
import { gaugeChart, progressBar } from './charts.js';
import { fmtMoney, fmtPct, esc } from './format.js';

function essentialRows(state) {
  const months = lastMonths(state, 3);
  return state.categories
    .filter((c) => c.kind === 'need')
    .map((cat) => {
      const avg = months.reduce((s, mk) => s + (spendByCategory(mk).get(cat.id) || 0), 0) / months.length;
      return { cat, avg };
    })
    .sort((a, b) => b.avg - a.avg)
    .map(({ cat, avg }) => `<div class="mini-row">
      <span><span class="dot" style="background:${cat.color}"></span> ${esc(cat.name)}</span>
      <span class="mini-amt">${fmtMoney(avg)} / mo</span>
    </div>`).join('');
}

export function renderRunway(root) {
  const state = getState();
  const r = emergencyRunway(state);
  const goal = state.goals.find((g) => g.id === 'g-emergency');
  const verdict = r.months >= 6
    ? 'Past the six-month line. A job loss would be a bad season, not a catastrophe.'
    : r.months >= 3
      ? 'Past the three-month floor, short of the six-month comfort line. The emergency goal is doing its job.'
      : 'Below the three-month floor. This is the number to fix first.';

  root.innerHTML = `
  <section class="page-head">
    <div>
      <p class="eyebrow">Emergency runway</p>
      <h1>${r.months.toFixed(1)} months of essentials, covered</h1>
      <p class="lede">${fmtMoney(r.liquid)} of liquid savings against ${fmtMoney(r.essentials)} a month of true essentials —
      the average of the last three months' Need envelopes. ${esc(verdict)}</p>
    </div>
  </section>

  <section class="grid-2">
    <div class="panel">
      <div class="panel-head"><h2>The gauge</h2><span class="panel-figure">scale: 0–9 months</span></div>
      ${gaugeChart(r.months, 9, { markers: [{ value: 3, label: '3 mo floor' }, { value: 6, label: '6 mo comfort' }] })}
      <div class="forecast-figures">
        <div><span class="fig-label">Liquid savings</span><span class="fig-value">${fmtMoney(r.liquid)}</span></div>
        <div><span class="fig-label">Essentials / month</span><span class="fig-value">${fmtMoney(r.essentials)}</span></div>
        <div><span class="fig-label">Still to 6 months</span><span class="fig-value">${fmtMoney(r.shortfall6)}</span></div>
      </div>
    </div>
    <div class="panel">
      <div class="panel-head"><h2>What counts as essential</h2><span class="panel-figure">3-month average</span></div>
      ${essentialRows(state)}
      <p class="panel-note">Only the Need envelopes count — housing, groceries, transport, utilities, health and the kids.
      Dining out and shopping would stop on day one of a real emergency, so they do not shorten the runway.</p>
    </div>
  </section>

  <section class="panel">
    <div class="panel-head"><h2>Targets</h2></div>
    <div class="rule-row">
      <div class="rule-head"><span class="rule-name">Three-month floor — ${fmtMoney(r.target3)}</span><span class="rule-fig">${fmtPct(Math.min(1, r.liquid / r.target3))}</span></div>
      ${progressBar(r.liquid / r.target3, { color: '#4cc38a', height: 8 })}
    </div>
    <div class="rule-row">
      <div class="rule-head"><span class="rule-name">Six-month comfort — ${fmtMoney(r.target6)}</span><span class="rule-fig">${fmtPct(Math.min(1, r.liquid / r.target6))}</span></div>
      ${progressBar(r.liquid / r.target6, { color: '#c9a45c', height: 8 })}
      <p class="rule-note">At the emergency goal's ${fmtMoney(goal ? goal.monthly : 0)} a month, the gap closes in about ${goal && goal.monthly > 0 ? Math.ceil(r.shortfall6 / goal.monthly) : '—'} months.</p>
    </div>
    ${goal ? `<form class="contribute" id="runway-topup">
      <label>Top up the emergency fund $ <input type="number" name="amount" min="1" step="1" value="100" required></label>
      <button class="btn btn-gold btn-small" type="submit">Add to fund</button>
      <span class="goal-figures">fund holds <strong>${fmtMoney(goal.saved)}</strong> of ${fmtMoney(goal.target)}</span>
    </form>` : ''}
  </section>`;

  const form = root.querySelector('#runway-topup');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      addGoalContribution('g-emergency', Number(new FormData(form).get('amount')));
    });
  }
}
