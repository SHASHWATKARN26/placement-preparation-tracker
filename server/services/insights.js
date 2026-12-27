import { QUESTION_BY_ID } from '../content/questions/index.js';
import { addDays, dayOf, weekStart } from '../lib/dates.js';

/** Read-only summaries for the dashboard and the analytics page. */
export function createInsightService({ db, clock }) {
  /**
   * Minutes of preparation per day: assessments, logged practice, and finished roadmap
   * tasks of the kinds that are not already counted by the other two.
   */
  function minutesByDay(userId, timeZone) {
    const totals = new Map();
    const add = (day, minutes) => totals.set(day, (totals.get(day) ?? 0) + minutes);
    for (const row of db.all("SELECT started_at, finished_at FROM assessments WHERE user_id = ? AND status = 'finished'", userId)) {
      add(dayOf(row.finished_at, timeZone), Math.max(1, Math.round((row.finished_at - row.started_at) / 60_000)));
    }
    for (const row of db.all('SELECT day, minutes FROM practice_logs WHERE user_id = ?', userId)) add(row.day, row.minutes);
    for (const row of db.all(
      `SELECT done_at, minutes FROM roadmap_tasks JOIN roadmaps ON roadmaps.id = roadmap_id
       WHERE user_id = ? AND done_at IS NOT NULL AND kind IN ('learn', 'review')`, userId,
    )) add(dayOf(row.done_at, timeZone), row.minutes);
    return totals;
  }

  /** Consecutive active days. Today does not break the streak until it is over. */
  function streak(totals, today) {
    let day = totals.has(today) ? today : addDays(today, -1);
    let length = 0;
    while (totals.has(day)) { length += 1; day = addDays(day, -1); }
    return length;
  }

  return {
    activity(userId, timeZone, weeks = 18) {
      const today = dayOf(clock.now(), timeZone);
      const totals = minutesByDay(userId, timeZone);
      const start = addDays(weekStart(today), -(weeks - 1) * 7);
      const days = [];
      for (let day = start; day <= today; day = addDays(day, 1)) days.push({ day, minutes: totals.get(day) ?? 0 });
      return { days, streak: streak(totals, today) };
    },

    analytics(userId, timeZone) {
      const today = dayOf(clock.now(), timeZone);
      const totals = minutesByDay(userId, timeZone);
      const weekly = Array.from({ length: 12 }, (_, index) => {
        const start = addDays(weekStart(today), (index - 11) * 7);
        let minutes = 0;
        for (let offset = 0; offset < 7; offset += 1) minutes += totals.get(addDays(start, offset)) ?? 0;
        return { start, minutes };
      });

      const byDifficulty = [1, 2, 3].map((difficulty) => ({ difficulty, correct: 0, total: 0, seconds: 0 }));
      for (const row of db.all(
        `SELECT question_id, is_correct, served_at, answered_at FROM assessment_items JOIN assessments ON assessments.id = assessment_id
         WHERE user_id = ? AND status = 'finished' AND answered_at IS NOT NULL`, userId,
      )) {
        const bucket = byDifficulty[QUESTION_BY_ID.get(row.question_id).difficulty - 1];
        bucket.total += 1;
        bucket.correct += row.is_correct;
        bucket.seconds += (row.answered_at - row.served_at) / 1000;
      }
      const outcomes = Object.fromEntries(db.all('SELECT outcome, COUNT(*) AS count FROM practice_logs WHERE user_id = ? GROUP BY outcome', userId).map((row) => [row.outcome, row.count]));
      return { weekly, byDifficulty, outcomes };
    },
  };
}
