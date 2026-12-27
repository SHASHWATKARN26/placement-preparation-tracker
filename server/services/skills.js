import { TOPICS, TOPIC_BY_ID } from '../content/topics.js';
import { ROLE_BY_ID } from '../content/roles.js';
import { notFound } from '../lib/errors.js';
import { addDays, dayOf, toUtc, DAY_MS } from '../lib/dates.js';
import { initialState, mastery, rawMastery, retention, confidence, readiness } from '../engine/mastery.js';

export function createSkillService({ db, clock }) {
  /** Topic id -> model state. Practice resets the forgetting clock but does not raise ability. */
  function states(userId) {
    const result = new Map(TOPICS.map((topic) => [topic.id, initialState()]));
    for (const row of db.all('SELECT * FROM skill_ratings WHERE user_id = ?', userId)) {
      result.set(row.topic_id, { ability: row.ability, answered: row.answered, lastSeenAt: row.last_assessed_at });
    }
    for (const row of db.all('SELECT topic_id, MAX(day) AS day FROM practice_logs WHERE user_id = ? GROUP BY topic_id', userId)) {
      const state = result.get(row.topic_id);
      const practisedAt = Math.min(toUtc(row.day) + DAY_MS / 2, clock.now());
      if (state?.lastSeenAt) state.lastSeenAt = Math.max(state.lastSeenAt, practisedAt);
    }
    return result;
  }

  const masteryMap = (userId) => new Map([...states(userId)].map(([id, state]) => [id, mastery(state, clock.now())]));

  function overview(user) {
    const role = ROLE_BY_ID.get(user.roleId);
    const now = clock.now();
    const current = states(user.id);
    const skills = TOPICS.map((topic) => {
      const state = current.get(topic.id);
      return {
        id: topic.id, name: topic.name, category: topic.category, weight: role.weights[topic.id] ?? 0,
        mastery: mastery(state, now), peak: rawMastery(state), retention: retention(state, now),
        answered: state.answered, confidence: confidence(state), lastSeenAt: state.lastSeenAt,
      };
    });
    const byId = new Map(skills.map((skill) => [skill.id, skill.mastery]));
    return { target: role.target, readiness: readiness(role, byId), skills };
  }

  return {
    states,
    masteryMap,
    overview,
    detail(user, topicId) {
      const topic = TOPIC_BY_ID.get(topicId);
      if (!topic) throw notFound('This topic');
      const view = overview(user);
      return {
        ...view.skills.find((skill) => skill.id === topicId),
        target: view.target, focus: topic.focus, requires: topic.requires, hours: topic.hours,
        history: db.all('SELECT mastery, recorded_at AS at FROM rating_history WHERE user_id = ? AND topic_id = ? ORDER BY recorded_at', user.id, topicId),
        practice: db.all('SELECT id, title, url, difficulty, outcome, minutes, day FROM practice_logs WHERE user_id = ? AND topic_id = ? ORDER BY day DESC, id DESC LIMIT 8', user.id, topicId),
      };
    },
    /** Records today's readiness; a later value on the same day replaces the earlier one. */
    snapshot(user, timeZone) {
      const { readiness: score } = overview(user);
      db.run(
        'INSERT INTO readiness_snapshots (user_id, day, score) VALUES (?, ?, ?) ON CONFLICT (user_id, day) DO UPDATE SET score = excluded.score',
        user.id, dayOf(clock.now(), timeZone), score,
      );
      return score;
    },
    readinessHistory: (userId, today, days = 90) =>
      db.all('SELECT day, score FROM readiness_snapshots WHERE user_id = ? AND day >= ? ORDER BY day', userId, addDays(today, -days)),
  };
}
