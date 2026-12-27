import { DIFFICULTY } from './mastery.js';

/**
 * Picks the next question of an adaptive assessment.
 *
 * 1. Topic: the one asked least in this assessment, so coverage stays even. Ties go to
 *    the topic with the least evidence overall.
 * 2. Question: the one whose difficulty is closest to the current ability estimate,
 *    because it tells us most. Questions seen in recent assessments are penalised.
 */
export function pickQuestion({ topicIds, states, questionsByTopic, usedIds, recentIds, random = Math.random }) {
  const used = new Set(usedIds);
  const candidates = topicIds
    .map((topicId) => {
      const all = questionsByTopic.get(topicId) ?? [];
      const unused = all.filter((question) => !used.has(question.id));
      return { topicId, unused, asked: all.length - unused.length };
    })
    .filter((candidate) => candidate.unused.length > 0);
  if (candidates.length === 0) return null;

  candidates.sort((a, b) => a.asked - b.asked || states.get(a.topicId).answered - states.get(b.topicId).answered);
  const { topicId, unused } = candidates[0];
  const { ability } = states.get(topicId);

  const cost = (question) =>
    Math.abs(DIFFICULTY[question.difficulty] - ability) + (recentIds.has(question.id) ? 1.5 : 0) + random() * 0.2;
  return unused.map((question) => ({ question, cost: cost(question) })).sort((a, b) => a.cost - b.cost)[0].question;
}

/** Fisher-Yates shuffle that returns a new array. */
export function shuffle(items, random = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
