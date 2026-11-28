// networth.js — the balance sheet.
// What the house owns, what it owes, and the twelve-month climb between
// them. Asset values and debt balances are editable; the history's current
// month follows the books.

import { getState, updateAssetValue, updateDebtBalance } from './state.js';
import { netWorthNow, totalAssets, totalLiabilities } from './finance.js';
import { lineChart, donutChart } from './charts.js';
import { fmtMoney, fmtSigned, monthShort, esc } from './format.js';

const ASSET_COLORS = ['#c9a45c', '#4cc38a', '#5b8def', '#9b7ede', '#e5a54b'];

function assetRows(state) {
  return state.assets.map((a, i) => `<div class="nw-row">
    <span class="dot" style="background:${ASSET_COLORS[i % ASSET_COLORS.length]}"></span>
    <span class="nw-name">${esc(a.name)}<small>${esc(a.kind)}</small></span>
    <form class="nw-edit" data-asset="${a.id}">
      <input type="number" name="value" min="0" step="1" value="${a.value}" aria-label="${esc(a.name)} value">
      <button class="btn btn-small" type="submit">Set</button>
    </form>
  </div>`).join('');
}

function liabilityRows(state) {
  return state.debts.map((d) => `<div class="nw-row">
    <span class="dot" style="background:#e5534b"></span>
    <span class="nw-name">${esc(d.name)}<small>${d.apr}% APR · min ${fmtMoney(d.minimum)}</small></span>
    <form class="nw-edit" data-debt="${d.id}">
      <input type="number" name="value" min="0" step="1" value="${d.balance}" aria-label="${esc(d.name)} balance">
      <button class="btn btn-small" type="submit">Set</button>
    </form>
  </div>`).join('');
}

export function renderNetWorth(root) {
  const state = getState();
  const nw = netWorthNow(state);
  const history = state.netWorthHistory;
  const labels = history.map((h) => monthShort(h.month));
  const segments = state.assets.map((a, i) => ({
    label: a.name, value: a.value, color: ASSET_COLORS[i % ASSET_COLORS.length],
  }));
  const bestMonth = history.reduce((best, h, i) => {
    if (i === 0) return best;
    const gain = (h.assets - h.liabilities) - (history[i - 1].assets - history[i - 1].liabilities);
    return !best || gain > best.gain ? { month: h.month, gain } : best;
  }, null);

  root.innerHTML = `
  <section class="page-head">
    <div>
      <p class="eyebrow">Balance sheet</p>
      <h1>Net worth: ${fmtMoney(nw.net)}</h1>
      <p class="lede">The house owns <strong>${fmtMoney(nw.assets)}</strong> and owes <strong>${fmtMoney(nw.liabilities)}</strong>.
      This month the needle moved <strong class="${nw.delta >= 0 ? 'pos' : 'neg'}">${fmtSigned(nw.delta)}</strong>${bestMonth ? `; the best month of the year was ${esc(monthShort(bestMonth.month))} at ${fmtSigned(bestMonth.gain)}` : ''}.</p>
    </div>
  </section>

  <section class="panel">
    <div class="panel-head"><h2>Twelve months of the climb</h2><span class="panel-figure">${esc(labels[0])} → ${esc(labels[labels.length - 1])}</span></div>
    ${lineChart([
      { label: 'Net worth', color: '#c9a45c', values: history.map((h) => h.assets - h.liabilities) },
      { label: 'Assets', color: '#4cc38a', values: history.map((h) => h.assets) },
      { label: 'Liabilities', color: '#e5534b', values: history.map((h) => h.liabilities) },
    ], { labels })}
    <p class="panel-note">Assets inch up most months; liabilities shrink every month the minimums go out. The March dip was a market wobble in the index fund — the house kept paying anyway.</p>
  </section>

  <section class="grid-2">
    <div class="panel">
      <div class="panel-head"><h2>What we own</h2><span class="panel-figure">${fmtMoney(totalAssets(state))}</span></div>
      <div class="donut-wrap">
        ${donutChart(segments, { size: 150, thickness: 20, centerTop: fmtMoney(totalAssets(state)), centerBottom: 'assets' })}
        <div class="nw-list">${assetRows(state)}</div>
      </div>
      <p class="panel-note">Edit any value and the whole balance sheet — trend included — follows.</p>
    </div>
    <div class="panel">
      <div class="panel-head"><h2>What we owe</h2><span class="panel-figure">${fmtMoney(totalLiabilities(state))}</span></div>
      <div class="nw-list">${liabilityRows(state)}</div>
      <p class="panel-note">Five debts, five due days. The <a href="#/debts">debt plan</a> works out the fastest honest way out of them.</p>
    </div>
  </section>`;

  root.querySelectorAll('[data-asset]').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      updateAssetValue(form.getAttribute('data-asset'), Number(new FormData(form).get('value')));
    });
  });
  root.querySelectorAll('[data-debt]').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      updateDebtBalance(form.getAttribute('data-debt'), Number(new FormData(form).get('value')));
    });
  });
}
