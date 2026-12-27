const locale = 'en-IN';
const parseDay = (day) => new Date(`${day}T00:00:00`);

export const percent = (value) => `${Math.round(value * 100)}%`;
export const shortDay = (day) => parseDay(day).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
export const longDay = (day) => parseDay(day).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
export const shortStamp = (stamp) => new Date(stamp).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
export const daysUntil = (day, today) => Math.round((Date.parse(day) - Date.parse(today)) / 86_400_000);

export function duration(minutes) {
  const total = Math.round(minutes);
  if (total < 60) return `${total} min`;
  const rest = total % 60;
  return rest === 0 ? `${Math.floor(total / 60)} h` : `${Math.floor(total / 60)} h ${rest} min`;
}

export function ago(stamp) {
  if (!stamp) return 'Not tested yet';
  const days = Math.floor((Date.now() - stamp) / 86_400_000);
  if (days <= 0) return 'Seen today';
  return days === 1 ? 'Seen yesterday' : `Seen ${days} days ago`;
}

export const localToday = () => new Date().toLocaleDateString('en-CA');
export const DIFFICULTY = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };
export const OUTCOME = { solved: 'Solved', hint: 'Solved with a hint', unsolved: 'Not solved' };
export const STAGES = { wishlist: 'Wishlist', applied: 'Applied', test: 'Online test', interview: 'Interview', offer: 'Offer', closed: 'Closed' };
