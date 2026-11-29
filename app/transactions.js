// transactions.js — the household ledger.
// Every entry in and out, filterable by month, envelope and member, with
// search. Entries can be added, edited and deleted; changes persist.

import {
  getState, addTransaction, updateTransaction, deleteTransaction,
  categoryById, memberById, monthsPresent,
} from './state.js';
import { fmtMoney, fmtDate, monthShort, monthKeyOf, esc } from './format.js';
import { downloadCsv } from './export.js';

let filter = { month: 'all', category: 'all', member: 'all', query: '' };
let editingId = null;

function categoryOptions(selected) {
  const state = getState();
  const opts = state.categories.map((c) =>
    `<option value="${c.id}" ${selected === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
  return `<option value="income" ${selected === 'income' ? 'selected' : ''}>Income</option>${opts}`;
}

function memberOptions(selected) {
  return getState().members.map((m) =>
    `<option value="${m.id}" ${selected === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('');
}

function filteredTransactions() {
  const state = getState();
  return state.transactions
    .filter((t) => filter.month === 'all' || monthKeyOf(t.date) === filter.month)
    .filter((t) => filter.category === 'all' || t.category === filter.category)
    .filter((t) => filter.member === 'all' || t.member === filter.member)
    .filter((t) => !filter.query || t.desc.toLowerCase().includes(filter.query.toLowerCase()))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

function entryForm() {
  const editing = editingId ? getState().transactions.find((t) => t.id === editingId) : null;
  const d = editing || { date: '2026-11-28', desc: '', category: 'groceries', member: 'shared', type: 'expense', amount: '' };
  return `<form class="entry-form" id="tx-form">
    <h3>${editing ? 'Edit entry' : 'Add an entry'}</h3>
    <div class="form-grid">
      <label>Date <input type="date" name="date" value="${d.date}" required></label>
      <label class="wide">Description <input type="text" name="desc" value="${esc(d.desc)}" placeholder="e.g. Weekly groceries — FreshMart" required></label>
      <label>Type
        <select name="type">
          <option value="expense" ${d.type === 'expense' ? 'selected' : ''}>Money out</option>
          <option value="income" ${d.type === 'income' ? 'selected' : ''}>Money in</option>
        </select>
      </label>
      <label>Envelope <select name="category">${categoryOptions(d.category)}</select></label>
      <label>Member <select name="member">${memberOptions(d.member)}</select></label>
      <label>Amount $ <input type="number" name="amount" min="0.01" step="0.01" value="${d.amount}" required></label>
    </div>
    <div class="form-actions">
      <button class="btn btn-gold" type="submit">${editing ? 'Save changes' : 'Add to ledger'}</button>
      ${editing ? '<button class="btn" type="button" id="tx-cancel-edit">Cancel edit</button>' : ''}
    </div>
  </form>`;
}

function ledgerRows(rows) {
  if (!rows.length) return '<p class="empty-note">No entries match those filters. Loosen one and the ledger will fill up again.</p>';
  return rows.map((t) => {
    const cat = t.category === 'income' ? null : categoryById(t.category);
    const member = memberById(t.member);
    const color = t.type === 'income' ? '#4cc38a' : (cat ? cat.color : '#9aa1b1');
    return `<div class="ledger-row ${editingId === t.id ? 'is-editing' : ''}">
      <span class="tx-dot" style="background:${color}"></span>
      <span class="ledger-main">
        <span class="tx-desc">${esc(t.desc)}</span>
        <span class="tx-meta">${fmtDate(t.date)} · ${esc(cat ? cat.name : 'Income')} · ${esc(member ? member.name : '')}</span>
      </span>
      <span class="tx-amt ${t.type === 'income' ? 'pos' : ''}">${t.type === 'income' ? '+' : '−'}${fmtMoney(t.amount, true)}</span>
      <span class="ledger-actions">
        <button class="icon-btn" data-edit="${t.id}" title="Edit entry" aria-label="Edit entry">✎</button>
        <button class="icon-btn danger" data-delete="${t.id}" title="Delete entry" aria-label="Delete entry">✕</button>
      </span>
    </div>`;
  }).join('');
}

export function renderTransactions(root) {
  // Deep link from an envelope card: #/transactions?cat=groceries opens the
  // ledger already filtered to that envelope for the current month.
  const catParam = new URLSearchParams(location.hash.split('?')[1] || '').get('cat');
  if (catParam && categoryById(catParam)) {
    filter = { ...filter, category: catParam, month: getState().month };
  }
  const rows = filteredTransactions();
  const inSum = rows.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const outSum = rows.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const monthOpts = ['all', ...monthsPresent()].map((m) =>
    `<option value="${m}" ${filter.month === m ? 'selected' : ''}>${m === 'all' ? 'All months' : monthShort(m)}</option>`).join('');
  const catOpts = `<option value="all" ${filter.category === 'all' ? 'selected' : ''}>All envelopes</option>` + categoryOptions(filter.category);
  const memOpts = `<option value="all" ${filter.member === 'all' ? 'selected' : ''}>Everyone</option>` + memberOptions(filter.member);

  root.innerHTML = `
  <section class="page-head">
    <div>
      <p class="eyebrow">The ledger</p>
      <h1>Every dollar, accounted for</h1>
      <p class="lede">Showing ${rows.length} entries: <strong class="pos">+${fmtMoney(inSum)}</strong> in,
      <strong>${fmtMoney(outSum)}</strong> out. Add, edit or remove entries — the whole house updates instantly.</p>
    </div>
    <button class="btn" id="export-csv" type="button">Export CSV</button>
  </section>
  <section class="panel">${entryForm()}</section>
  <section class="panel">
    <div class="filter-bar">
      <label>Month <select id="f-month">${monthOpts}</select></label>
      <label>Envelope <select id="f-category">${catOpts}</select></label>
      <label>Member <select id="f-member">${memOpts}</select></label>
      <label class="grow">Search <input type="search" id="f-query" value="${esc(filter.query)}" placeholder="groceries, salary, dentist…"></label>
    </div>
    <div class="ledger">${ledgerRows(rows)}</div>
  </section>`;

  root.querySelector('#export-csv').addEventListener('click', downloadCsv);

  const rerender = () => renderTransactions(root);
  root.querySelector('#f-month').addEventListener('change', (e) => { filter.month = e.target.value; rerender(); });
  root.querySelector('#f-category').addEventListener('change', (e) => { filter.category = e.target.value; rerender(); });
  root.querySelector('#f-member').addEventListener('change', (e) => { filter.member = e.target.value; rerender(); });
  root.querySelector('#f-query').addEventListener('input', (e) => {
    filter.query = e.target.value;
    const pos = e.target.selectionStart;
    rerender();
    const input = root.querySelector('#f-query');
    input.focus();
    input.setSelectionRange(pos, pos);
  });

  root.querySelector('#tx-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = new FormData(event.target);
    const type = form.get('type');
    const data = {
      date: String(form.get('date')),
      desc: String(form.get('desc')).trim(),
      type,
      category: type === 'income' ? 'income' : String(form.get('category')),
      member: String(form.get('member')),
      amount: Math.abs(Number(form.get('amount'))),
    };
    if (!data.desc || !(data.amount > 0)) return;
    if (editingId) { updateTransaction(editingId, data); editingId = null; }
    else addTransaction(data);
  });

  const cancelBtn = root.querySelector('#tx-cancel-edit');
  if (cancelBtn) cancelBtn.addEventListener('click', () => { editingId = null; rerender(); });

  root.querySelectorAll('[data-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      editingId = btn.getAttribute('data-edit');
      rerender();
      root.querySelector('#tx-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  });
  root.querySelectorAll('[data-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-delete');
      if (editingId === id) editingId = null;
      deleteTransaction(id);
    });
  });
}
