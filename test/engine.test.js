import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyAnswer, applyAnswers, confidence, initialState, mastery, rawMastery, readiness, retention } from '../server/engine/mastery.js';
import { pickQuestion, shuffle } from '../server/engine/adaptive.js';
import { generateRoadmap } from '../server/engine/roadmap.js';
import { TOPICS, TOPIC_BY_ID } from '../server/content/topics.js';
import { ROLES } from '../server/content/roles.js';
import { QUESTIONS_BY_TOPIC } from '../server/content/questions/index.js';

const DAY = 86_400_000;
const answers = (count, difficulty, correct) => Array.from({ length: count }, () => ({ difficulty, correct }));

test('a right answer raises ability and a wrong one lowers it', () => {
  const start = initialState();
  assert.ok(applyAnswer(start, { difficulty: 2, correct: true }).ability > start.ability);
  assert.ok(applyAnswer(start, { difficulty: 2, correct: false }).ability < start.ability);
});

test('a hard question earns more than an easy one, and missing an easy one costs more', () => {
  const start = initialState();
  const after = (difficulty, correct) => applyAnswer(start, { difficulty, correct }).ability;
  assert.ok(after(3, true) > after(1, true));
  assert.ok(after(1, false) < after(3, false));
});

test('ability updates get smaller as evidence grows', () => {
  const jump = (answered) => applyAnswer({ ability: 0, answered }, { difficulty: 2, correct: true }).ability;
  assert.ok(jump(20) < jump(0));
});

test('ability stays inside its bounds', () => {
  assert.ok(applyAnswers(initialState(), answers(200, 3, true)).ability <= 4);
  assert.ok(applyAnswers(initialState(), answers(200, 1, false)).ability >= -4);
});

test('untested topics have no mastery and no confidence', () => {
  assert.equal(rawMastery(initialState()), 0);
  assert.equal(confidence(initialState()), 'none');
});

test('mastery fades with time, never below the floor, and slower with more evidence', () => {
  const state = { ability: 1, answered: 5, lastSeenAt: DAY };
  assert.equal(retention(state, DAY), 1);
  assert.ok(mastery(state, 31 * DAY) < mastery(state, DAY));
  assert.ok(retention(state, 5000 * DAY) >= 0.6);
  assert.ok(retention({ ...state, answered: 20 }, 30 * DAY) > retention(state, 30 * DAY));
});

test('readiness is capped per topic, so one strength cannot hide a gap', () => {
  const role = { target: 0.5, weights: { a: 1, b: 1 } };
  assert.equal(readiness(role, new Map([['a', 1], ['b', 0]])), 0.5);
  assert.equal(readiness(role, new Map([['a', 0.5], ['b', 0.5]])), 1);
});

test('the adaptive picker matches difficulty to ability and never repeats', () => {
  const pick = (ability, usedIds = []) => pickQuestion({
    topicIds: ['arrays'], states: new Map([['arrays', { ability, answered: 3 }]]),
    questionsByTopic: QUESTIONS_BY_TOPIC, usedIds, recentIds: new Set(), random: () => 0.5,
  });
  assert.equal(pick(-2).difficulty, 1);
  assert.equal(pick(2).difficulty, 3);
  const used = [];
  for (let next = pick(0); next; next = pick(0, used)) { assert.ok(!used.includes(next.id)); used.push(next.id); }
  assert.equal(used.length, QUESTIONS_BY_TOPIC.get('arrays').length);
});

test('the adaptive picker spreads questions across topics', () => {
  const topicIds = ['arrays', 'sql', 'os'];
  const states = new Map(topicIds.map((id) => [id, { ability: 0, answered: 0 }]));
  const usedIds = [];
  const counts = { arrays: 0, sql: 0, os: 0 };
  for (let i = 0; i < 9; i += 1) {
    const question = pickQuestion({ topicIds, states, questionsByTopic: QUESTIONS_BY_TOPIC, usedIds, recentIds: new Set() });
    usedIds.push(question.id);
    counts[question.topicId] += 1;
  }
  assert.deepEqual(counts, { arrays: 3, sql: 3, os: 3 });
});

test('shuffle keeps every element and leaves the input alone', () => {
  const input = [0, 1, 2, 3];
  assert.deepEqual(shuffle(input).sort(), input);
  assert.deepEqual(input, [0, 1, 2, 3]);
});

const plan = (role, overrides = {}) => generateRoadmap({
  topics: TOPICS.filter((topic) => role.weights[topic.id]), role, mastery: new Map(), weeks: 10, weeklyMinutes: 600, ...overrides,
});

test('roadmap invariants hold for every role, length and budget', () => {
  for (const role of ROLES) for (const weeks of [1, 2, 6, 13, 26]) for (const hours of [2, 5, 12, 30, 60]) {
    const label = `${role.id}, ${weeks} weeks, ${hours} h`;
    const { tasks, summary } = plan(role, { weeks, weeklyMinutes: hours * 60 });
    const planned = new Set(summary.planned.map((entry) => entry.topicId));

    const perWeek = new Map();
    for (const task of tasks) perWeek.set(task.week, (perWeek.get(task.week) ?? 0) + task.minutes);
    for (const [week, minutes] of perWeek) {
      assert.ok(week >= 1 && week <= weeks, label);
      assert.ok(minutes <= hours * 60, `${label}: week ${week} has ${minutes} min`);
    }

    // Every topic is accounted for exactly once.
    const listed = [...planned, ...summary.deferred.map((entry) => entry.topicId), ...summary.onTarget];
    assert.deepEqual(listed.sort(), Object.keys(role.weights).sort(), label);

    // Prerequisites are planned too, and finish before the topic starts.
    const order = new Map(tasks.map((task, index) => [task, index]));
    const study = (id) => tasks.filter((task) => task.topicId === id && task.kind !== 'review').map((task) => order.get(task));
    for (const id of planned) {
      assert.equal(tasks.filter((task) => task.topicId === id && task.kind === 'checkpoint').length, 1, `${label}: ${id}`);
      for (const required of TOPIC_BY_ID.get(id).requires.filter((entry) => role.weights[entry])) {
        assert.ok(planned.has(required), `${label}: ${id} without ${required}`);
        assert.ok(Math.max(...study(required)) < Math.min(...study(id)), `${label}: ${id} before ${required}`);
      }
    }
  }
});

test('topics on target are left out, and study credit shortens a topic', () => {
  const role = ROLES[0];
  const { summary } = plan(role, { mastery: new Map([['arrays', 0.9]]) });
  assert.ok(summary.onTarget.includes('arrays'));
  const minutes = (credit) => plan(role, { weeks: 26, credit }).summary.planned.find((entry) => entry.topicId === 'arrays').minutes;
  assert.ok(minutes(new Map([['arrays', 240]])) < minutes(new Map()));
});
