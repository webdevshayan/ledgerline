import { helper } from '@ember/component/helper';

/** $12,345.67 from integer cents. Plain JS, shared logic with demo store. */
export function formatCurrency([cents]) {
  const value = Number.isFinite(cents) ? cents : 0;
  const sign = value < 0 ? '-' : '';
  const dollars = Math.floor(Math.abs(value) / 100);
  const remainder = String(Math.abs(value) % 100).padStart(2, '0');
  const grouped = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}$${grouped}.${remainder}`;
}

export default helper(formatCurrency);
