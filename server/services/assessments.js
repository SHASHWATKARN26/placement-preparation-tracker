import { QUESTION_BY_ID, QUESTIONS_BY_TOPIC } from '../content/questions/index.js';
import { TOPIC_BY_ID } from '../content/topics.js';
import { HttpError, notFound } from '../lib/errors.js';
import { applyAnswers, initialState, rawMastery } from '../engine/mastery.js';
import { pickQuestion, shuffle } from '../engine/adaptive.js';

const SECONDS_PER_QUESTION = 75;
const GRACE_MS = 3000; // allows for network delay at the deadline
const RECENT_QUESTIONS = 40;

export function createAssessmentService({ db, clock, skills, random = Math.random }) {
  const items = (id) => db.all('SELECT * FROM assessment_items WHERE assessment_id = ? ORDER BY position', id);
  const answersByTopic = (rows) => Map.groupBy(
    rows.filter((row) => row.answered_at !== null).map((row) => {
      const question = QUESTION_BY_ID.get(row.question_id);
      return { topicId: question.topicId, difficulty: question.difficulty, correct: Boolean(row.is_correct) };
    }),
    (answer) => answer.topicId,
  );

  function find(userId, id) {
    const row = db.get('SELECT * FROM assessments WHERE id = ? AND user_id = ?', id, userId);
    if (!row) throw notFound('This assessment');
    return row;
  }

  /** Serves the next question, or returns false when the assessment is complete. */
  function serveNext(assessment) {
    const served = items(assessment.id);
    if (served.length >= assessment.length) return false;
    const topicIds = JSON.parse(assessment.topic_ids);
    const base = skills.states(assessment.user_id);
    const answered = answersByTopic(served);
    const states = new Map(topicIds.map((id) => [id, applyAnswers(base.get(id), answered.get(id) ?? [])]));
    const recentIds = new Set(db.all(
      `SELECT question_id FROM assessment_items JOIN assessments ON assessments.id = assessment_id
       WHERE user_id = ? ORDER BY served_at DESC LIMIT ?`, assessment.user_id, RECENT_QUESTIONS,
    ).map((row) => row.question_id));

    const question = pickQuestion({
      topicIds, states, questionsByTopic: QUESTIONS_BY_TOPIC, usedIds: served.map((row) => row.question_id), recentIds, random,
    });
    if (!question) return false;
    db.run(
      'INSERT INTO assessment_items (assessment_id, position, question_id, option_order, served_at) VALUES (?, ?, ?, ?, ?)',
      assessment.id, served.length + 1, question.id, JSON.stringify(shuffle(question.options.map((_, index) => index), random)), clock.now(),
    );
    return true;
  }

  /** Closes an assessment and moves the ratings of every topic that was answered. */
  function finish(assessment, user, timeZone) {
    const rows = items(assessment.id);
    const now = Math.min(clock.now(), assessment.deadline_at);
    const before = skills.states(user.id);
    const changes = [];
    for (const [topicId, answers] of answersByTopic(rows)) {
      const previous = before.get(topicId) ?? initialState();
      const next = applyAnswers(previous, answers);
      db.run(
        `INSERT INTO skill_ratings (user_id, topic_id, ability, answered, last_assessed_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (user_id, topic_id) DO UPDATE SET ability = excluded.ability, answered = excluded.answered, last_assessed_at = excluded.last_assessed_at`,
        user.id, topicId, next.ability, next.answered, now,
      );
      db.run('INSERT INTO rating_history (user_id, topic_id, mastery, recorded_at) VALUES (?, ?, ?, ?)', user.id, topicId, rawMastery(next), now);
      changes.push({
        topicId, before: previous.answered ? rawMastery(previous) : null, after: rawMastery(next),
        correct: answers.filter((answer) => answer.correct).length, total: answers.length,
      });
    }
    db.run(
      "UPDATE assessments SET status = 'finished', finished_at = ?, correct = ?, changes = ? WHERE id = ?",
      now, rows.filter((row) => row.is_correct).length, JSON.stringify(changes), assessment.id,
    );
    skills.snapshot(user, timeZone);
  }

  const isExpired = (assessment) => assessment.status === 'active' && clock.now() > assessment.deadline_at + GRACE_MS;

  /** An assessment left open past its deadline is closed the next time anything looks at it. */
  function settleExpired(user, timeZone) {
    const active = db.get("SELECT * FROM assessments WHERE user_id = ? AND status = 'active'", user.id);
    if (active && isExpired(active)) db.transaction(() => finish(active, user, timeZone));
  }

  const card = (row) => ({
    id: row.id, topicIds: JSON.parse(row.topic_ids), length: row.length, status: row.status,
    startedAt: row.started_at, finishedAt: row.finished_at, correct: row.correct,
  });

  function view(assessment) {
    const rows = items(assessment.id);
    const base = { ...card(assessment), deadlineAt: assessment.deadline_at, serverNow: clock.now() };
    if (assessment.status === 'active') {
      const current = rows.at(-1);
      const question = QUESTION_BY_ID.get(current.question_id);
      // The answer and explanation stay on the server until the assessment is finished.
      return {
        ...base,
        current: {
          position: current.position, topicName: TOPIC_BY_ID.get(question.topicId).name, prompt: question.prompt, code: question.code,
          options: JSON.parse(current.option_order).map((index) => question.options[index]),
        },
      };
    }
    return {
      ...base,
      changes: JSON.parse(assessment.changes),
      items: rows.map((row) => {
        const question = QUESTION_BY_ID.get(row.question_id);
        const order = JSON.parse(row.option_order);
        return {
          position: row.position, topicId: question.topicId, difficulty: question.difficulty, prompt: question.prompt, code: question.code,
          options: order.map((id) => question.options[id]), answerIndex: order.indexOf(0),
          chosenIndex: row.chosen === null ? null : order.indexOf(row.chosen),
          correct: Boolean(row.is_correct), explanation: question.explanation,
          seconds: row.answered_at === null ? null : Math.round((row.answered_at - row.served_at) / 1000),
        };
      }),
    };
  }

  return {
    start(user, timeZone, { topicIds, length }) {
      settleExpired(user, timeZone);
      const active = db.get("SELECT id FROM assessments WHERE user_id = ? AND status = 'active'", user.id);
      if (active) throw new HttpError(409, 'You have an assessment in progress. Finish it before you start another.');
      const available = topicIds.reduce((sum, id) => sum + QUESTIONS_BY_TOPIC.get(id).length, 0);
      const size = Math.min(length, available);
      return db.transaction(() => {
        const now = clock.now();
        const { lastInsertRowid } = db.run(
          "INSERT INTO assessments (user_id, topic_ids, length, status, started_at, deadline_at) VALUES (?, ?, ?, 'active', ?, ?)",
          user.id, JSON.stringify(topicIds), size, now, now + size * SECONDS_PER_QUESTION * 1000,
        );
        const assessment = find(user.id, Number(lastInsertRowid));
        serveNext(assessment);
        return view(assessment);
      });
    },

    /** `option` is the position shown to the user, or null for "I don't know". */
    answer(user, timeZone, id, { position, option }) {
      const assessment = find(user.id, id);
      if (assessment.status === 'finished') return view(assessment);
      return db.transaction(() => {
        if (isExpired(assessment)) {
          finish(assessment, user, timeZone);
        } else {
          const current = items(id).at(-1);
          // A repeated or late click for an earlier question must not answer the current one.
          if (current.position !== position) return view(assessment);
          const chosen = option === null ? null : JSON.parse(current.option_order)[option];
          db.run(
            'UPDATE assessment_items SET answered_at = ?, chosen = ?, is_correct = ? WHERE assessment_id = ? AND position = ?',
            clock.now(), chosen, chosen === 0 ? 1 : 0, id, position,
          );
          if (!serveNext(assessment)) finish(assessment, user, timeZone);
        }
        return view(find(user.id, id));
      });
    },

    finish(user, timeZone, id) {
      const assessment = find(user.id, id);
      if (assessment.status === 'active') db.transaction(() => finish(assessment, user, timeZone));
      return view(find(user.id, id));
    },

    get(user, timeZone, id) {
      settleExpired(user, timeZone);
      return view(find(user.id, id));
    },

    list(user, timeZone, limit = 50) {
      settleExpired(user, timeZone);
      return db.all('SELECT * FROM assessments WHERE user_id = ? ORDER BY started_at DESC, id DESC LIMIT ?', user.id, limit).map(card);
    },
  };
}
