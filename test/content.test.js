import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOPICS, TOPIC_BY_ID, CATEGORIES } from '../server/content/topics.js';
import { ROLES } from '../server/content/roles.js';
import { QUESTIONS, QUESTIONS_BY_TOPIC } from '../server/content/questions/index.js';

test('every topic has a category, known prerequisites and questions at all three levels', () => {
  for (const topic of TOPICS) {
    assert.ok(CATEGORIES[topic.category], topic.id);
    for (const id of topic.requires) assert.ok(TOPIC_BY_ID.has(id), `${topic.id} requires ${id}`);
    const levels = new Set(QUESTIONS_BY_TOPIC.get(topic.id)?.map((question) => question.difficulty));
    assert.deepEqual([...levels].sort(), [1, 2, 3], topic.id);
  }
});

test('every question has four different options and an explanation', () => {
  for (const question of QUESTIONS) {
    assert.equal(new Set(question.options).size, 4, question.id);
    assert.ok(question.explanation.length > 10, question.id);
    assert.ok(TOPIC_BY_ID.has(question.topicId), question.id);
  }
});

test('prerequisites contain no cycle', () => {
  const visit = (id, path) => {
    assert.ok(!path.includes(id), `cycle: ${[...path, id].join(' > ')}`);
    for (const next of TOPIC_BY_ID.get(id).requires) visit(next, [...path, id]);
  };
  for (const topic of TOPICS) visit(topic.id, []);
});

test('roles weigh only known topics, from 1 to 5', () => {
  for (const role of ROLES) {
    for (const [id, weight] of Object.entries(role.weights)) {
      assert.ok(TOPIC_BY_ID.has(id), `${role.id}: ${id}`);
      assert.ok(weight >= 1 && weight <= 5);
    }
  }
});
