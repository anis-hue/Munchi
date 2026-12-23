// Turns a deal's expiry date (YYYY-MM-DD) into a friendly urgency label.
// The database stores only the date, not a time, so labels are day-based.
// A deal is treated as ending at the end of its expiry day.

function parseLocalDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function expiryLabel(expiryDate, today = new Date()) {
  const target = parseLocalDate(expiryDate);
  if (!target) return null;

  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((target - startOfToday) / 86400000);

  if (days < 0) return { text: 'Expired', tone: 'expired' };
  if (days === 0) return { text: 'Ends today', tone: 'urgent' };
  if (days === 1) return { text: 'Ends tomorrow', tone: 'soon' };
  if (days <= 7) return { text: `${days} days left`, tone: 'soon' };
  return { text: 'More than a week left', tone: 'calm' };
}
