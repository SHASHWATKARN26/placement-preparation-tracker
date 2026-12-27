/**
 * Mastery model. See docs/ALGORITHMS.md for the reasoning and worked examples.
 *
 * Ability and difficulty share one logit scale, as in item response theory. Ability
 * is updated online after each answer, in the style of an Elo rating.
 */
import { DAY_MS } from '../lib/dates.js';

export const DIFFICULTY = { 1: -1, 2: 0.2, 3: 1.4 };
const GUESS = 0.25;             // four options
const INITIAL_ABILITY = -0.8;
const INTERVIEW_LEVEL = 0.6;    // a question between medium and hard
const BASE_HALF_LIFE_DAYS = 30;
const RETENTION_FLOOR = 0.6;

const sigmoid = (x) => 1 / (1 + Math.exp(-x));

export const initialState = () => ({ ability: INITIAL_ABILITY, answered: 0, lastSeenAt: null });

/** Chance of a correct answer, including a lucky guess. */
export const expectedScore = (ability, difficulty) =>
  GUESS + (1 - GUESS) * sigmoid(ability - DIFFICULTY[difficulty]);

/** Moves ability by the surprise in the answer. Steps shrink as evidence builds up. */
export function applyAnswer(state, { difficulty, correct }) {
  const step = Math.max(0.35, 1.3 / (1 + 0.12 * state.answered));
  const surprise = (correct ? 1 : 0) - expectedScore(state.ability, difficulty);
  const ability = Math.min(4, Math.max(-4, state.ability + step * surprise));
  return { ...state, ability, answered: state.answered + 1 };
}

export const applyAnswers = (state, answers) => answers.reduce(applyAnswer, state);

/** Probability of knowing the answer to an interview-level question: 0 to 1. */
export const rawMastery = (state) => (state.answered === 0 ? 0 : sigmoid(state.ability - INTERVIEW_LEVEL));

/** Share of mastery kept since the topic was last seen. Well-tested topics fade more slowly. */
export function retention(state, now) {
  if (!state.lastSeenAt) return 1;
  const days = Math.max(0, (now - state.lastSeenAt) / DAY_MS);
  const halfLife = BASE_HALF_LIFE_DAYS * (1 + Math.min(state.answered, 20) * 0.1);
  return RETENTION_FLOOR + (1 - RETENTION_FLOOR) * 2 ** (-days / halfLife);
}

export const mastery = (state, now) => rawMastery(state) * retention(state, now);

export function confidence(state) {
  if (state.answered === 0) return 'none';
  if (state.answered < 4) return 'low';
  return state.answered < 10 ? 'medium' : 'high';
}

/** Weighted share of each target reached. Exceeding one target cannot hide a gap in another. */
export function readiness(role, masteryByTopic) {
  let earned = 0;
  let possible = 0;
  for (const [topicId, weight] of Object.entries(role.weights)) {
    earned += weight * Math.min(1, (masteryByTopic.get(topicId) ?? 0) / role.target);
    possible += weight;
  }
  return possible === 0 ? 0 : earned / possible;
}
