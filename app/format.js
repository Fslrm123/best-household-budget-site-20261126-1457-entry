// format.js — number, money and date formatting helpers shared by every view.

const moneyWhole = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', maximumFractionDigits: 0,
});
const moneyCents = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2,
});
const plainWhole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export function fmtMoney(amount, cents = false) {
  return (cents ? moneyCents : moneyWhole).format(amount);
}

export function fmtSigned(amount, cents = false) {
  const sign = amount > 0 ? '+' : amount < 0 ? '−' : '';
  return sign + fmtMoney(Math.abs(amount), cents);
}

export function fmtNumber(n) {
  return plainWhole.format(n);
}

export function fmtPct(ratio, digits = 0) {
  return (ratio * 100).toFixed(digits) + '%';
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function monthName(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

export function monthShort(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  return `${MONTH_SHORT[month - 1]} ${year}`;
}

export function fmtDate(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  return `${MONTH_SHORT[month - 1]} ${day}, ${year}`;
}

export function fmtDateShort(isoDate) {
  const [, month, day] = isoDate.split('-').map(Number);
  return `${MONTH_SHORT[month - 1]} ${day}`;
}

export function daysInMonth(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  return new Date(year, month, 0).getDate();
}

export function monthKeyOf(isoDate) {
  return isoDate.slice(0, 7);
}

export function dayOf(isoDate) {
  return Number(isoDate.slice(8, 10));
}

export function esc(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
