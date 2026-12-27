export const DAY_MS = 86_400_000;

const formatters = new Map();
function formatter(timeZone) {
  if (!formatters.has(timeZone)) {
    formatters.set(timeZone, new Intl.DateTimeFormat('en-CA', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    }));
  }
  return formatters.get(timeZone);
}

export function safeTimeZone(name) {
  if (!name) return 'UTC';
  try { formatter(name); return name; } catch { return 'UTC'; }
}

/** Calendar day of a timestamp, as the user's own clock would show it. */
export const dayOf = (timestamp, timeZone) => formatter(timeZone).format(timestamp);

export const toUtc = (day) => Date.parse(`${day}T00:00:00Z`);
export const addDays = (day, count) => new Date(toUtc(day) + count * DAY_MS).toISOString().slice(0, 10);
export const daysBetween = (from, to) => Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
/** Monday of the week that contains the day. */
export const weekStart = (day) => addDays(day, -((new Date(toUtc(day)).getUTCDay() + 6) % 7));
