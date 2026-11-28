// goals.js — savings goals and sinking funds.
// Goals are the dreams; sinking funds are the irregular bills the CFO refuses
// to be surprised by. Each fund shows exactly what to set aside monthly.

import { getState, addGoalContribution, addSinkingContribution, sinkingSetAside } from './state.js';
import { progressBar } from './charts.js';
import { fmtMoney, fmtPct, fmtDate, esc } from './format.js';

function goalCard(goal) {
  const ratio = goal.target > 0 ? goal.saved / goal.target : 0;
  const remaining = Math.max(0, goal.target - goal.saved);
  const monthsAtPace = goal.monthly > 0 ? Math.ceil(remaining / goal.monthly) : 0;
  return `<article class="goal-card">
    <div class="goal-head">
      <h3>${esc(goal.name)}</h3>
      <span class="goal-pct">${fmtPct(ratio)}</span>
    </div>
    ${progressBar(ratio, { color: '#c9a45c', height: 10 })}
    <div class="goal-figures">
      <span><strong>${fmtMoney(goal.saved)}</strong> saved</span>
      <span>of ${fmtMoney(goal.target)}</span>
      <span>${fmtMoney(remaining)} to go</span>
    </div>
    <p class="goal-note">${esc(goal.note)} At ${fmtMoney(goal.monthly)}/month this lands in about ${monthsAtPace} month${monthsAtPace === 1 ? '' : 's'}.</p>
    <form class="contribute" data-goal="${goal.id}">
      <label>Add $ <input type="number" min="1" step="1" placeholder="50" required></label>
      <button class="btn btn-small btn-gold" type="submit">Contribute</button>
    </form>
  </article>`;
}

function sinkingCard(fund) {
  const ratio = fund.target > 0 ? fund.saved / fund.target : 0;
  const aside = sinkingSetAside(fund);
  return `<article class="goal-card sinking">
    <div class="goal-head">
      <h3>${esc(fund.name)}</h3>
      <span class="goal-pct">${fmtPct(ratio)}</span>
    </div>
    ${progressBar(ratio, { color: '#43c6c0', height: 10 })}
    <div class="goal-figures">
      <span><strong>${fmtMoney(fund.saved)}</strong> set aside</span>
      <span>of ${fmtMoney(fund.target)}</span>
      <span>needed by ${fmtDate(fund.dueDate)}</span>
    </div>
    <p class="goal-note">${esc(fund.note)}</p>
    <div class="set-aside">
      <span class="set-aside-amt">${fmtMoney(aside.perMonth, true)}/month</span>
      <span class="set-aside-text">for ${aside.monthsLeft} month${aside.monthsLeft === 1 ? '' : 's'} covers the remaining ${fmtMoney(aside.remaining)} — no surprise bill.</span>
    </div>
    <form class="contribute" data-fund="${fund.id}">
      <label>Add $ <input type="number" min="1" step="1" placeholder="50" required></label>
      <button class="btn btn-small btn-gold" type="submit">Set aside</button>
    </form>
  </article>`;
}

export function renderGoals(root) {
  const state = getState();
  const goalTotal = state.goals.reduce((s, g) => s + g.saved, 0);
  const fundTotal = state.sinkingFunds.reduce((s, f) => s + f.saved, 0);
  const monthlyAside = state.sinkingFunds.reduce((s, f) => s + sinkingSetAside(f).perMonth, 0);

  root.innerHTML = `
  <section class="page-head">
    <div>
      <p class="eyebrow">Goals & sinking funds</p>
      <h1>Money with a job to do</h1>
      <p class="lede">The house holds <strong>${fmtMoney(goalTotal)}</strong> toward its dreams and
      <strong>${fmtMoney(fundTotal)}</strong> against bills that have not arrived yet.
      Keeping every fund on schedule takes <strong>${fmtMoney(monthlyAside, true)}</strong> a month.</p>
    </div>
  </section>
  <h2 class="section-title">Savings goals</h2>
  <section class="goal-grid">${state.goals.map(goalCard).join('')}</section>
  <h2 class="section-title">Sinking funds — the irregular, made regular</h2>
  <section class="goal-grid">${state.sinkingFunds.map(sinkingCard).join('')}</section>`;

  root.querySelectorAll('[data-goal]').forEach((form) => {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const amount = Number(form.querySelector('input').value);
      if (amount > 0) addGoalContribution(form.getAttribute('data-goal'), amount);
    });
  });
  root.querySelectorAll('[data-fund]').forEach((form) => {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const amount = Number(form.querySelector('input').value);
      if (amount > 0) addSinkingContribution(form.getAttribute('data-fund'), amount);
    });
  });
}
