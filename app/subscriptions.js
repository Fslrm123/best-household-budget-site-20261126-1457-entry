// subscriptions.js — the subscription audit.
// Recurring charges are detected from the ledger itself: the same
// description, in at least two months, at a steady amount. Known problems
// (unused, duplicated) are flagged, and the house can mark each one
// keep-or-cancel; the decision persists.

import { getState, setSubscriptionDecision } from './state.js';
import { detectSubscriptions } from './finance.js';
import { fmtMoney, fmtDateShort, esc } from './format.js';

const FLAG_LABEL = {
  unused: 'Cancel candidate — unused',
  duplicate: 'Cancel candidate — duplicated',
  review: 'Worth a review',
};

function subRow(sub) {
  const flagged = sub.flag === 'unused' || sub.flag === 'duplicate';
  const decision = sub.decision;
  return `<div class="sub-row ${flagged && decision !== 'keep' ? 'is-flagged' : ''}">
    <span class="sub-main">
      <span class="sub-name">${esc(sub.name)}</span>
      <span class="sub-meta">${sub.charges} charges over ${sub.monthsSeen} months · last ${fmtDateShort(sub.lastCharged)}</span>
      ${sub.note ? `<span class="sub-note">${esc(sub.note)}</span>` : ''}
    </span>
    ${sub.flag ? `<span class="sub-flag flag-${sub.flag}">${esc(FLAG_LABEL[sub.flag])}</span>` : '<span class="sub-flag flag-ok">Looks fine</span>'}
    <span class="sub-figs">
      <span class="sub-monthly">${fmtMoney(sub.monthly, true)}<small>/mo</small></span>
      <span class="sub-annual">${fmtMoney(sub.annual)} / year</span>
    </span>
    <span class="sub-actions">
      ${decision === 'cancel'
        ? `<span class="sub-decision cancel">Marked to cancel</span><button class="btn btn-small" data-decide="keep" data-key="${esc(sub.key)}" type="button">Keep instead</button>`
        : decision === 'keep'
          ? `<span class="sub-decision keep">Keeping</span><button class="btn btn-small" data-decide="cancel" data-key="${esc(sub.key)}" type="button">Cancel instead</button>`
          : `<button class="btn btn-small" data-decide="cancel" data-key="${esc(sub.key)}" type="button">Cancel</button>
             <button class="btn btn-small" data-decide="keep" data-key="${esc(sub.key)}" type="button">Keep</button>`}
    </span>
  </div>`;
}

export function renderSubscriptions(root) {
  const state = getState();
  const audit = detectSubscriptions(state);
  const toCancel = audit.subs.filter((s) => s.decision === 'cancel');
  const cancelSaving = toCancel.reduce((s, x) => s + x.annual, 0);

  root.innerHTML = `
  <section class="page-head">
    <div>
      <p class="eyebrow">Subscription audit</p>
      <h1>${audit.subs.length} recurring charges, ${fmtMoney(audit.leakageAnnual)} leaking a year</h1>
      <p class="lede">Detected from the ledger: ${fmtMoney(audit.monthlyTotal, true)} a month, ${fmtMoney(audit.annualTotal)} a year, in charges that repeat like clockwork.
      ${audit.flaggedCount} look unused or duplicated.${cancelSaving > 0 ? ` Marked to cancel so far: <strong class="pos">${fmtMoney(cancelSaving)} a year</strong> back.` : ''}</p>
    </div>
  </section>

  <section class="panel">
    <div class="panel-head"><h2>Every recurring charge</h2><span class="panel-figure">largest first</span></div>
    ${audit.subs.map(subRow).join('') || '<p class="empty-note">No recurring charges detected yet.</p>'}
    <p class="panel-note">Detection needs the same description in at least two months at a steady amount — salaries and rent qualify too, which is why they are not flagged: the flags come from the household's own notes on each service.</p>
  </section>`;

  root.querySelectorAll('[data-decide]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setSubscriptionDecision(btn.getAttribute('data-key'), btn.getAttribute('data-decide'));
    });
  });
}
