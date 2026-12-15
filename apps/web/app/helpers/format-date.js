import { helper } from '@ember/component/helper';

/** "2026-12-01T00:00:00.000Z" -> "Dec 1, 2026" (vanilla JS date formatting). */
export function formatDate([iso]) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

export default helper(formatDate);
