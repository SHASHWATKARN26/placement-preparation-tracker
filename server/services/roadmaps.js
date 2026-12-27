import { TOPICS } from '../content/topics.js';
import { ROLE_BY_ID } from '../content/roles.js';
import { generateRoadmap, MAX_WEEKS } from '../engine/roadmap.js';
import { HttpError, notFound } from '../lib/errors.js';
import { addDays, dayOf, daysBetween, weekStart } from '../lib/dates.js';

export function createRoadmapService({ db, clock, skills }) {
  const currentRow = (userId) => db.get('SELECT * FROM roadmaps WHERE user_id = ? AND is_current = 1', userId);

  /** Study done since a topic was last assessed is not yet visible in its mastery, so it is credited here. */
  function studyCredit(userId) {
    const rows = db.all(
      `SELECT task.topic_id, SUM(task.minutes) AS minutes
       FROM roadmap_tasks AS task
       JOIN roadmaps ON roadmaps.id = task.roadmap_id
       LEFT JOIN skill_ratings AS rating ON rating.user_id = roadmaps.user_id AND rating.topic_id = task.topic_id
       WHERE roadmaps.user_id = ? AND task.kind IN ('learn', 'practise') AND task.done_at > COALESCE(rating.last_assessed_at, 0)
       GROUP BY task.topic_id`, userId,
    );
    return new Map(rows.map((row) => [row.topic_id, row.minutes]));
  }

  function view(user, timeZone) {
    const roadmap = currentRow(user.id);
    if (!roadmap) return null;
    const tasks = db.all('SELECT id, week, topic_id AS topicId, kind, title, minutes, done_at AS doneAt FROM roadmap_tasks WHERE roadmap_id = ? ORDER BY week, position', roadmap.id);
    const elapsed = Math.floor(daysBetween(roadmap.start_day, dayOf(clock.now(), timeZone)) / 7) + 1;
    return {
      id: roadmap.id, startDay: roadmap.start_day, createdAt: roadmap.created_at,
      currentWeek: Math.min(Math.max(1, elapsed), roadmap.weeks), isOver: elapsed > roadmap.weeks,
      summary: JSON.parse(roadmap.summary),
      weeks: Array.from({ length: roadmap.weeks }, (_, index) => ({
        number: index + 1,
        startDay: addDays(roadmap.start_day, index * 7),
        endDay: addDays(roadmap.start_day, index * 7 + 6),
        tasks: tasks.filter((task) => task.week === index + 1),
      })),
    };
  }

  return {
    view,
    generate(user, timeZone) {
      const today = dayOf(clock.now(), timeZone);
      if (user.targetDate <= today) {
        throw new HttpError(422, 'Your placement date has passed. Set a later date in Settings, then build the roadmap.');
      }
      const role = ROLE_BY_ID.get(user.roleId);
      const startDay = weekStart(today);
      const weeks = Math.min(MAX_WEEKS, Math.ceil(daysBetween(startDay, user.targetDate) / 7));
      const plan = generateRoadmap({
        topics: TOPICS.filter((topic) => role.weights[topic.id]), role, mastery: skills.masteryMap(user.id),
        weeks, weeklyMinutes: user.weeklyHours * 60, credit: studyCredit(user.id),
      });
      db.transaction(() => {
        db.run('UPDATE roadmaps SET is_current = 0 WHERE user_id = ?', user.id);
        const { lastInsertRowid } = db.run(
          'INSERT INTO roadmaps (user_id, start_day, weeks, summary, created_at) VALUES (?, ?, ?, ?, ?)',
          user.id, startDay, plan.weeks, JSON.stringify(plan.summary), clock.now(),
        );
        for (const task of plan.tasks) {
          db.run(
            'INSERT INTO roadmap_tasks (roadmap_id, week, position, topic_id, kind, title, minutes) VALUES (?, ?, ?, ?, ?, ?, ?)',
            lastInsertRowid, task.week, task.position, task.topicId, task.kind, task.title, task.minutes,
          );
        }
      });
      return view(user, timeZone);
    },
    setTaskDone(user, taskId, done) {
      const { changes } = db.run(
        `UPDATE roadmap_tasks SET done_at = ? WHERE id = ?
         AND roadmap_id IN (SELECT id FROM roadmaps WHERE user_id = ? AND is_current = 1)`,
        done ? clock.now() : null, taskId, user.id,
      );
      if (changes === 0) throw notFound('This task');
      return { id: taskId, doneAt: done ? clock.now() : null };
    },
  };
}
