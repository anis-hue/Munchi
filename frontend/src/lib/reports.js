// Helpers for the admin dashboard and reports (data from GET /admin/overview).
import { colors } from '../theme';

export const RANGE_OPTIONS = [
  { value: 7, label: 'Last 7 days' },
  { value: 30, label: 'Last 30 days' },
  { value: 90, label: 'Last 90 days' },
];

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "2026-12-28" is a Malaysian calendar day; read it as a plain local date.
function dayOf(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function shortDate(isoDate) {
  const day = dayOf(isoDate);
  return `${day.getDate()} ${MONTH[day.getMonth()]}`;
}

// Series from the server -> bars for <BarChart>. Weekly bars show their date range.
export function toBars(series, bucket) {
  return series.map((point) => {
    const first = dayOf(point.start);
    return {
      key: point.start,
      value: point.value,
      axisLabel: bucket === 'week' ? String(first.getDate()) : WEEKDAY[first.getDay()].slice(0, 2),
      title:
        bucket === 'week'
          ? `${shortDate(point.start)} – ${shortDate(point.end)}`
          : `${WEEKDAY[first.getDay()]} ${shortDate(point.start)}`,
    };
  });
}

// Roles. Every chart row also shows its name and number, so colour is never the only cue.
export const ROLE_ITEMS = [
  { key: 'student', label: 'Students', color: '#D98E7F' },
  { key: 'vendor', label: 'Vendors', color: colors.primary },
  { key: 'admin', label: 'Administrators', color: colors.textMuted },
];

// Order statuses use the same colours as their status badges.
export const ORDER_STATUS_ITEMS = [
  { key: 'completed', label: 'Completed', color: colors.success },
  { key: 'reserved', label: 'Reserved', color: colors.info },
  { key: 'cancelled', label: 'Cancelled', color: colors.error },
  { key: 'expired', label: 'Expired', color: '#9CA3AF' },
];

export const DEAL_STATUS_ITEMS = [
  { key: 'active', label: 'Active', color: colors.success },
  { key: 'paused', label: 'Paused', color: '#D97706' },
  { key: 'sold_out', label: 'Sold out', color: colors.error },
  { key: 'expired', label: 'Expired', color: '#9CA3AF' },
];

export function withValues(items, counts) {
  return items.map((item) => ({ ...item, value: counts[item.key] ?? 0 }));
}

export function percent(rate) {
  return rate == null ? '–' : `${Math.round(rate * 100)}%`;
}
