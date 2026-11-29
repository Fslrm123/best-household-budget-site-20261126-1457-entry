// state.js — the household's books: loading, saving, derived figures and edits.
// One store object holds everything; views read from it and call the edit
// functions below, which save to localStorage and notify subscribers.

import { seedState, SEED_VERSION, CURRENT_MONTH, TODAY } from './seed-data.js';
import { daysInMonth, monthKeyOf, dayOf } from './format.js';

const STORAGE_KEY = 'hearth-ledger-v1';

let state = loadState();
const listeners = new Set();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === SEED_VERSION) return parsed;
    }
  } catch {
    // storage unavailable or corrupt — fall through to the seed
  }
  return seedState();
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // storage full or blocked: the in-memory state still works for this visit
  }
}

function notify() {
  save();
  for (const fn of listeners) fn(state);
}

export function getState() {
  return state;
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function resetToSeed() {
  state = seedState();
  notify();
}

// ---------- lookups ----------

export function categoryById(id) {
  return state.categories.find((c) => c.id === id) || null;
}

export function memberById(id) {
  return state.members.find((m) => m.id === id) || null;
}

export function monthsPresent() {
  const keys = new Set(state.transactions.map((t) => monthKeyOf(t.date)));
  keys.add(state.month);
  return [...keys].sort().reverse();
}

export function previousMonthKey(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const d = new Date(year, month - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// ---------- derived figures ----------

export function transactionsInMonth(monthKey) {
  return state.transactions
    .filter((t) => monthKeyOf(t.date) === monthKey)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export function monthTotals(monthKey) {
  let income = 0;
  let expenses = 0;
  for (const t of state.transactions) {
    if (monthKeyOf(t.date) !== monthKey) continue;
    if (t.type === 'income') income += t.amount;
    else expenses += t.amount;
  }
  const net = income - expenses;
  return { income, expenses, net, savingsRate: income > 0 ? net / income : 0 };
}

export function spendByCategory(monthKey) {
  const totals = new Map(state.categories.map((c) => [c.id, 0]));
  for (const t of state.transactions) {
    if (t.type !== 'expense' || monthKeyOf(t.date) !== monthKey) continue;
    totals.set(t.category, (totals.get(t.category) || 0) + t.amount);
  }
  return totals;
}

export function spendByMember(monthKey) {
  const totals = new Map(state.members.map((m) => [m.id, { spent: 0, earned: 0, count: 0 }]));
  for (const t of state.transactions) {
    if (monthKeyOf(t.date) !== monthKey) continue;
    const row = totals.get(t.member);
    if (!row) continue;
    if (t.type === 'income') row.earned += t.amount;
    else { row.spent += t.amount; row.count += 1; }
  }
  return totals;
}

export function memberTopCategory(memberId, monthKey) {
  const totals = new Map();
  for (const t of state.transactions) {
    if (t.type !== 'expense' || t.member !== memberId || monthKeyOf(t.date) !== monthKey) continue;
    totals.set(t.category, (totals.get(t.category) || 0) + t.amount);
  }
  let best = null;
  for (const [id, amount] of totals) {
    if (!best || amount > best.amount) best = { id, amount };
  }
  return best;
}

export function envelopeStatus(category, monthKey) {
  const spent = spendByCategory(monthKey).get(category.id) || 0;
  const budget = category.budget;
  return {
    spent,
    budget,
    left: budget - spent,
    usedRatio: budget > 0 ? spent / budget : 0,
    over: spent > budget,
  };
}

// How the envelopes reconcile with the month's income. The envelopes are
// stuffed with the budgeted total; income above that is the house's buffer
// (unallocated surplus). When a Need envelope overspends, the overage is
// drawn from that buffer, so the savings rate is always what is actually
// left: (income − all spending) ÷ income, overspend included.
export function envelopeReconciliation(monthKey) {
  const { income, expenses, net, savingsRate } = monthTotals(monthKey);
  let totalBudget = 0;
  let overspend = 0;
  let underspend = 0;
  const overCats = [];
  for (const cat of state.categories) {
    const status = envelopeStatus(cat, monthKey);
    totalBudget += status.budget;
    if (status.over) {
      overspend += status.spent - status.budget;
      overCats.push({ cat, overBy: status.spent - status.budget });
    } else {
      underspend += status.budget - status.spent;
    }
  }
  // Leftover cash in under-spent envelopes returns to the buffer, so the
  // amount actually drawn from it is the net overspend: total spent minus
  // total budgeted. Buffer after that draw equals what the house kept.
  const netOverspend = Math.max(0, expenses - totalBudget);
  const buffer = income - totalBudget;
  return {
    income, expenses, net, savingsRate,
    totalBudget, overspend, underspend, netOverspend, overCats,
    buffer,
    bufferAfterOverspend: buffer - netOverspend,
  };
}

export function dailyCashFlow(monthKey) {
  const totalDays = daysInMonth(monthKey);
  const days = Array.from({ length: totalDays }, (_, i) => ({ day: i + 1, inflow: 0, outflow: 0, balance: 0 }));
  for (const t of state.transactions) {
    if (monthKeyOf(t.date) !== monthKey) continue;
    const cell = days[dayOf(t.date) - 1];
    if (t.type === 'income') cell.inflow += t.amount;
    else cell.outflow += t.amount;
  }
  let running = 0;
  for (const cell of days) {
    running += cell.inflow - cell.outflow;
    cell.balance = running;
  }
  return days;
}

export function forecast(monthKey) {
  const { income, expenses } = monthTotals(monthKey);
  const totalDays = daysInMonth(monthKey);
  const elapsed = monthKey === CURRENT_MONTH ? dayOf(TODAY) : totalDays;
  const dailyBurn = elapsed > 0 ? expenses / elapsed : 0;
  const projectedSpend = dailyBurn * totalDays;
  return {
    elapsed,
    totalDays,
    dailyBurn,
    projectedSpend,
    projectedNet: income - projectedSpend,
  };
}

export function fiftyThirtyTwenty(monthKey) {
  const { income, expenses, net } = monthTotals(monthKey);
  const byCat = spendByCategory(monthKey);
  let needs = 0;
  let wants = 0;
  for (const cat of state.categories) {
    const amount = byCat.get(cat.id) || 0;
    if (cat.kind === 'need') needs += amount;
    else wants += amount;
  }
  const base = income > 0 ? income : 1;
  return {
    income,
    needs, wants, saved: net,
    needsRatio: needs / base,
    wantsRatio: wants / base,
    savedRatio: net / base,
    expenses,
  };
}

export function sinkingSetAside(fund) {
  const [ty, tm] = fund.dueDate.split('-').map(Number);
  const [cy, cm] = CURRENT_MONTH.split('-').map(Number);
  const monthsLeft = Math.max(1, (ty - cy) * 12 + (tm - cm));
  const remaining = Math.max(0, fund.target - fund.saved);
  return { monthsLeft, remaining, perMonth: remaining / monthsLeft };
}

export function billsSummary() {
  const total = state.bills.reduce((sum, b) => sum + b.amount, 0);
  const paid = state.bills.filter((b) => b.paid).reduce((sum, b) => sum + b.amount, 0);
  const unpaid = state.bills.filter((b) => !b.paid);
  const nextDue = unpaid.slice().sort((a, b) => a.dueDay - b.dueDay)[0] || null;
  return { total, paid, unpaidTotal: total - paid, unpaidCount: unpaid.length, nextDue };
}

// ---------- edits ----------

let idCounter = 0;
function newId(prefix) {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

export function addTransaction(data) {
  state.transactions.push({ id: newId('t'), ...data });
  notify();
}

export function updateTransaction(id, data) {
  const tx = state.transactions.find((t) => t.id === id);
  if (!tx) return;
  Object.assign(tx, data);
  notify();
}

export function deleteTransaction(id) {
  state.transactions = state.transactions.filter((t) => t.id !== id);
  notify();
}

export function setCategoryBudget(categoryId, budget) {
  const cat = categoryById(categoryId);
  if (!cat) return;
  cat.budget = Math.max(0, budget);
  notify();
}

// Cover an over-budget envelope from the month's buffer: the envelope's
// budget rises to what was actually spent, and the cover is logged so the
// card can show where the money came from. The buffer is the month's
// unallocated income (income − total budgeted), never another envelope's
// remaining cash, so no other envelope is silently drained.
export function coverEnvelopeFromBuffer(categoryId, monthKey) {
  const cat = categoryById(categoryId);
  if (!cat) return null;
  const status = envelopeStatus(cat, monthKey);
  if (!status.over) return null;
  const amount = status.spent - status.budget;
  cat.budget = status.spent;
  if (!Array.isArray(state.bufferCovers)) state.bufferCovers = [];
  state.bufferCovers.push({ category: categoryId, amount, month: monthKey });
  notify();
  return amount;
}

export function bufferCoverFor(categoryId, monthKey) {
  const covers = Array.isArray(state.bufferCovers) ? state.bufferCovers : [];
  return covers
    .filter((c) => c.category === categoryId && c.month === monthKey)
    .reduce((sum, c) => sum + c.amount, 0);
}

export function setDebtMethod(method) {
  if (method !== 'avalanche' && method !== 'snowball') return;
  state.settings.debtMethod = method;
  notify();
}

export function addGoalContribution(goalId, amount) {
  const goal = state.goals.find((g) => g.id === goalId);
  if (!goal || !(amount > 0)) return;
  goal.saved = Math.min(goal.target, goal.saved + amount);
  notify();
}

export function addSinkingContribution(fundId, amount) {
  const fund = state.sinkingFunds.find((f) => f.id === fundId);
  if (!fund || !(amount > 0)) return;
  fund.saved = Math.min(fund.target, fund.saved + amount);
  notify();
}

export function toggleBillPaid(billId) {
  const bill = state.bills.find((b) => b.id === billId);
  if (!bill) return;
  bill.paid = !bill.paid;
  notify();
}

export function updateAssetValue(assetId, value) {
  const asset = state.assets.find((a) => a.id === assetId);
  if (!asset || !(value >= 0)) return;
  asset.value = value;
  // keep the current month of the net-worth history in step with the books
  const last = state.netWorthHistory[state.netWorthHistory.length - 1];
  if (last) {
    last.assets = state.assets.reduce((s, a) => s + a.value, 0);
    last.liabilities = state.debts.reduce((s, d) => s + d.balance, 0);
  }
  notify();
}

export function updateDebtBalance(debtId, balance) {
  const debt = state.debts.find((d) => d.id === debtId);
  if (!debt || !(balance >= 0)) return;
  debt.balance = balance;
  const last = state.netWorthHistory[state.netWorthHistory.length - 1];
  if (last) last.liabilities = state.debts.reduce((s, d) => s + d.balance, 0);
  notify();
}

export function setExtraDebtPayment(amount) {
  state.settings.extraDebtPayment = Math.max(0, Math.round(amount));
  notify();
}

export function setSubscriptionDecision(key, decision) {
  if (decision) state.subscriptionDecisions[key] = decision;
  else delete state.subscriptionDecisions[key];
  notify();
}
