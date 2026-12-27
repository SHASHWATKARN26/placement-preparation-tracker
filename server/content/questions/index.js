import dsa from './dsa.js';
import core from './core.js';
import dev from './dev.js';
import aptitude from './aptitude.js';

/**
 * Questions are authored as [difficulty 1-3, prompt, options, explanation, code?].
 * The FIRST option is always the correct one; options are shuffled when served.
 */
export const QUESTIONS = Object.entries({ ...dsa, ...core, ...dev, ...aptitude }).flatMap(([topicId, rows]) =>
  rows.map(([difficulty, prompt, options, explanation, code = null], index) => ({
    id: `${topicId}-${index + 1}`, topicId, difficulty, prompt, options, explanation, code,
  })));

export const QUESTION_BY_ID = new Map(QUESTIONS.map((question) => [question.id, question]));
export const QUESTIONS_BY_TOPIC = Map.groupBy(QUESTIONS, (question) => question.topicId);
