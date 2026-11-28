// export.js — taking the books elsewhere.
// CSV download of the whole ledger via a Blob, so the household's numbers
// can live in a spreadsheet too. No network: the file is made in the tab.

import { getState, categoryById, memberById } from './state.js';

function csvCell(value) {
  const s = String(value);
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

export function transactionsCsv() {
  const state = getState();
  const header = 'date,description,type,envelope,member,amount_usd';
  const lines = state.transactions
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .map((t) => {
      const cat = t.category === 'income' ? null : categoryById(t.category);
      const member = memberById(t.member);
      return [
        t.date,
        csvCell(t.desc),
        t.type,
        csvCell(cat ? cat.name : 'Income'),
        csvCell(member ? member.name : ''),
        t.amount.toFixed(2),
      ].join(',');
    });
  return [header, ...lines].join('\n') + '\n';
}

export function downloadCsv() {
  const blob = new Blob([transactionsCsv()], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'hearth-ledger-transactions.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
