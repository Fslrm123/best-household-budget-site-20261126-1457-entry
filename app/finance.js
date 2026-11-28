// finance.js — the CFO's heavier arithmetic.
// Balance sheet, debt payoff simulation (avalanche vs snowball), emergency
// runway, subscription detection, the 90-day cash forecast, and the what-if
// projection. Pure functions over the state object; views render the results.

import { monthKeyOf, dayOf, daysInMonth, monthShort } from './format.js';
import { CURRENT_MONTH, TODAY } from './seed-data.js';

// ---------- balance sheet ----------

export function totalAssets(state) {
  return state.assets.reduce((sum, a) => sum + a.value, 0);
}

export function totalLiabilities(state) {
  return state.debts.reduce((sum, d) => sum + d.balance, 0);
}

export function liquidSavings(state) {
  return state.assets.filter((a) => a.kind === 'liquid').reduce((sum, a) => sum + a.value, 0);
}

export function netWorthNow(state) {
  const assets = totalAssets(state);
  const liabilities = totalLiabilities(state);
  const history = state.netWorthHistory;
  const prev = history.length > 1 ? history[history.length - 2] : null;
  const prevNet = prev ? prev.assets - prev.liabilities : 0;
  const net = assets - liabilities;
  return { assets, liabilities, net, delta: net - prevNet, prevNet };
}

// ---------- month helpers ----------

export function lastMonths(state, count = 3) {
  const keys = [...new Set(state.transactions.map((t) => monthKeyOf(t.date)))].sort().reverse();
  return keys.slice(0, count);
}

export function avgMonthly(state, predicate, months) {
  if (!months.length) return 0;
  let total = 0;
  for (const t of state.transactions) {
    if (months.includes(monthKeyOf(t.date)) && predicate(t)) total += t.amount;
  }
  return total / months.length;
}

export function essentialMonthlyAvg(state) {
  const needIds = new Set(state.categories.filter((c) => c.kind === 'need').map((c) => c.id));
  return avgMonthly(state, (t) => t.type === 'expense' && needIds.has(t.category), lastMonths(state, 3));
}

export function incomeMonthlyAvg(state) {
  return avgMonthly(state, (t) => t.type === 'income', lastMonths(state, 3));
}

export function expenseMonthlyAvg(state) {
  return avgMonthly(state, (t) => t.type === 'expense', lastMonths(state, 3));
}

// ---------- emergency runway ----------

export function emergencyRunway(state) {
  const liquid = liquidSavings(state);
  const essentials = essentialMonthlyAvg(state);
  const months = essentials > 0 ? liquid / essentials : 0;
  return {
    liquid,
    essentials,
    months,
    target3: essentials * 3,
    target6: essentials * 6,
    shortfall6: Math.max(0, essentials * 6 - liquid),
  };
}

// ---------- debt payoff simulation ----------

function addMonths(monthKey, n) {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function debtFreeDate(monthsFromNow) {
  return monthShort(addMonths(CURRENT_MONTH, monthsFromNow));
}

// Simulate paying every debt: minimums on all, the extra pool aimed at one
// target debt. strategy: 'avalanche' (highest APR first) or 'snowball'
// (smallest balance first). Freed minimums roll into the pool.
export function simulateDebts(debts, extraMonthly, strategy = 'avalanche') {
  const work = debts.map((d) => ({ ...d, balance: d.balance, paidOffMonth: null }));
  const series = [work.reduce((s, d) => s + d.balance, 0)];
  let totalInterest = 0;
  let month = 0;
  const MAX_MONTHS = 600;
  while (work.some((d) => d.balance > 0.005) && month < MAX_MONTHS) {
    month += 1;
    let pool = extraMonthly;
    // minimums first
    for (const d of work) {
      if (d.balance <= 0) { pool += d.minimum; continue; }
      const interest = d.balance * (d.apr / 100 / 12);
      totalInterest += interest;
      d.balance += interest;
      const pay = Math.min(d.minimum, d.balance);
      d.balance -= pay;
      if (d.balance <= 0.005 && d.paidOffMonth === null) { d.balance = 0; d.paidOffMonth = month; }
    }
    // aim the pool at the target debt, cascading if it clears
    let guard = 0;
    while (pool > 0.005 && guard < 50) {
      guard += 1;
      const open = work.filter((d) => d.balance > 0.005);
      if (!open.length) break;
      const target = strategy === 'avalanche'
        ? open.reduce((a, b) => (b.apr > a.apr ? b : a))
        : open.reduce((a, b) => (b.balance < a.balance ? b : a));
      const pay = Math.min(pool, target.balance);
      target.balance -= pay;
      pool -= pay;
      if (target.balance <= 0.005 && target.paidOffMonth === null) {
        target.balance = 0;
        target.paidOffMonth = month;
        pool += target.minimum;
      }
    }
    series.push(work.reduce((s, d) => s + d.balance, 0));
  }
  return {
    months: month,
    totalInterest,
    series,
    payoffOrder: work
      .slice()
      .sort((a, b) => (a.paidOffMonth ?? 9999) - (b.paidOffMonth ?? 9999))
      .map((d) => ({ id: d.id, name: d.name, month: d.paidOffMonth, date: d.paidOffMonth ? debtFreeDate(d.paidOffMonth) : '—' })),
    debtFreeDate: debtFreeDate(month),
  };
}

// ---------- subscription detection ----------

function subKey(desc) {
  return desc.toLowerCase().replace(/\s+/g, ' ').trim();
}

// A charge counts as a subscription when the same description shows up in at
// least two different months at a near-identical amount.
export function detectSubscriptions(state) {
  const groups = new Map();
  for (const t of state.transactions) {
    if (t.type !== 'expense') continue;
    const key = subKey(t.desc);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(t);
  }
  const subs = [];
  for (const [key, rows] of groups) {
    const months = new Set(rows.map((t) => monthKeyOf(t.date)));
    if (months.size < 2) continue;
    // A subscription bills once (twice at most) a month; weekly groceries
    // repeat too, but nobody subscribes to FreshMart.
    const perMonth = new Map();
    for (const t of rows) perMonth.set(monthKeyOf(t.date), (perMonth.get(monthKeyOf(t.date)) || 0) + 1);
    if (Math.max(...perMonth.values()) > 2) continue;
    const amounts = rows.map((t) => t.amount).sort((a, b) => a - b);
    const median = amounts[Math.floor(amounts.length / 2)];
    const steady = amounts.every((a) => Math.abs(a - median) <= Math.max(1, median * 0.15));
    if (!steady) continue;
    const note = state.subscriptionNotes[key] || null;
    const decision = state.subscriptionDecisions[key] || null;
    subs.push({
      key,
      name: rows[0].desc,
      monthly: median,
      annual: median * 12,
      charges: rows.length,
      monthsSeen: months.size,
      lastCharged: rows.map((t) => t.date).sort().reverse()[0],
      category: rows[0].category,
      flag: note ? note.flag : null,
      note: note ? note.note : null,
      decision,
    });
  }
  subs.sort((a, b) => b.monthly - a.monthly);
  const flagged = subs.filter((s) => (s.flag === 'unused' || s.flag === 'duplicate') && s.decision !== 'keep');
  return {
    subs,
    monthlyTotal: subs.reduce((s, x) => s + x.monthly, 0),
    annualTotal: subs.reduce((s, x) => s + x.annual, 0),
    leakageAnnual: flagged.reduce((s, x) => s + x.annual, 0),
    flaggedCount: flagged.length,
  };
}

// ---------- 90-day cash forecast ----------

export function cashForecast90(state) {
  const startBalance = liquidSavings(state);
  const months = lastMonths(state, 3);
  const billNames = new Set(state.bills.map((b) => b.name.toLowerCase()));
  // Variable spend: everything that is not a named bill, averaged per day.
  let variableTotal = 0;
  let variableDays = 0;
  for (const mk of months) variableDays += daysInMonth(mk);
  for (const t of state.transactions) {
    if (t.type !== 'expense' || !months.includes(monthKeyOf(t.date))) continue;
    if (billNames.has(t.desc.toLowerCase())) continue;
    variableTotal += t.amount;
  }
  const dailyVariable = variableDays > 0 ? variableTotal / variableDays : 0;

  const salaries = [
    { day: 1, amount: 4850, label: 'Raka salary' },
    { day: 5, amount: 3200, label: 'Sinta salary' },
  ];

  const series = [];
  let balance = startBalance;
  let low = { balance, date: TODAY };
  const start = new Date(TODAY + 'T00:00:00');
  for (let i = 1; i <= 90; i += 1) {
    const d = new Date(start.getTime() + i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    const day = d.getDate();
    let inflow = 0;
    let outflow = dailyVariable;
    for (const s of salaries) if (s.day === day) inflow += s.amount;
    for (const b of state.bills) if (b.dueDay === day) outflow += b.amount;
    balance += inflow - outflow;
    series.push({ date: iso, balance, inflow, outflow });
    if (balance < low.balance) low = { balance, date: iso };
  }
  return { startBalance, dailyVariable, series, low, end: series[series.length - 1] };
}

// ---------- what-if projection ----------

export function whatIfProjection(state, { incomePct = 0, rentDelta = 0, groceryCutPct = 0, extraDebt = 200 } = {}) {
  const months = lastMonths(state, 3);
  const income = incomeMonthlyAvg(state) * (1 + incomePct / 100);
  const groceryAvg = avgMonthly(state, (t) => t.type === 'expense' && t.category === 'groceries', months);
  const expenses = expenseMonthlyAvg(state) + rentDelta - groceryAvg * (groceryCutPct / 100);
  const kept = income - expenses;
  const savingsRate = income > 0 ? kept / income : 0;
  const sim = simulateDebts(state.debts, extraDebt, 'avalanche');
  const minsTotal = state.debts.reduce((s, d) => s + d.minimum, 0);
  // Project the liquid balance. The debt minimums already sit inside
  // average expenses, so while debts remain only the extra payment is new
  // money out; once debt-free, the freed minimums stay in the account.
  const balances = [liquidSavings(state)];
  let bal = balances[0];
  for (let m = 1; m <= 12; m += 1) {
    bal += m <= sim.months ? kept - extraDebt : kept + minsTotal;
    balances.push(bal);
  }
  return { income, expenses, kept, savingsRate, sim, balances, groceryAvg };
}
