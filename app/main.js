// main.js — boot and routing for HEARTH & LEDGER.
// A tiny hash router: each view module loads on first visit, renders into
// #app, and re-renders whenever the books change.

import { subscribe, resetToSeed } from './state.js';

const ROUTES = {
  dashboard: () => import('./dashboard.js').then((m) => m.renderDashboard),
  envelopes: () => import('./envelopes.js').then((m) => m.renderEnvelopes),
  transactions: () => import('./transactions.js').then((m) => m.renderTransactions),
  members: () => import('./members.js').then((m) => m.renderMembers),
  goals: () => import('./goals.js').then((m) => m.renderGoals),
  bills: () => import('./bills.js').then((m) => m.renderBills),
  calendar: () => import('./calendar.js').then((m) => m.renderCalendar),
  reports: () => import('./reports.js').then((m) => m.renderReports),
  networth: () => import('./networth.js').then((m) => m.renderNetWorth),
  debts: () => import('./debts.js').then((m) => m.renderDebts),
  runway: () => import('./runway.js').then((m) => m.renderRunway),
  subscriptions: () => import('./subscriptions.js').then((m) => m.renderSubscriptions),
  simulator: () => import('./simulator.js').then((m) => m.renderSimulator),
  forecast: () => import('./forecast.js').then((m) => m.renderForecast),
  statement: () => import('./statement.js').then((m) => m.renderStatement),
};

const app = document.getElementById('app');
let currentRoute = 'dashboard';
let currentRender = null;

function routeFromHash() {
  const name = location.hash.replace(/^#\/?/, '').split(/[/?]/)[0];
  return ROUTES[name] ? name : 'dashboard';
}

function markNav(route) {
  document.querySelectorAll('[data-nav]').forEach((link) => {
    link.classList.toggle('is-active', link.getAttribute('data-nav') === route);
  });
}

async function show(route) {
  currentRoute = route;
  markNav(route);
  closeMobileNav();
  const render = await ROUTES[route]();
  if (currentRoute !== route) return; // a newer navigation won the race
  currentRender = render;
  render(app);
  window.scrollTo({ top: 0 });
}

window.addEventListener('hashchange', () => show(routeFromHash()));

// Any edit to the books re-renders the view on screen, in place.
subscribe(() => {
  if (currentRender) currentRender(app);
});

// Mobile menu: the top-bar button folds the sidebar nav open and shut.
const menuBtn = document.getElementById('menu-toggle');
const mainNav = document.getElementById('main-nav');
function closeMobileNav() {
  if (mainNav) mainNav.classList.remove('is-open');
  if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
}
if (menuBtn && mainNav) {
  menuBtn.addEventListener('click', () => {
    const open = mainNav.classList.toggle('is-open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });
}

// Footer: restore the demo household's books.
const resetBtn = document.getElementById('reset-demo');
if (resetBtn) {
  resetBtn.addEventListener('click', () => {
    resetToSeed();
    show(currentRoute);
  });
}

show(routeFromHash());
