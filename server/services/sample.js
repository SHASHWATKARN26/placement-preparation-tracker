import { TOPICS } from '../content/topics.js';
import { ROLE_BY_ID } from '../content/roles.js';
import { QUESTION_BY_ID } from '../content/questions/index.js';
import { expectedScore } from '../engine/mastery.js';
import { addDays, dayOf, DAY_MS } from '../lib/dates.js';
import { newToken } from '../lib/security.js';
import { createServices } from './index.js';

/** Small seeded generator (mulberry32), so every sample account tells the same story. */
function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PROBLEMS = {
  arrays: ['Best time to buy and sell stock', 'Container with most water', 'Rotate an array in place', 'Longest substring without repeats'],
  hashing: ['Two sum', 'Group anagrams', 'Subarray sum equals K'],
  sorting: ['Search in a rotated array', 'Merge intervals', 'Smallest ship capacity'],
  'linked-lists': ['Reverse a linked list', 'Detect a cycle', 'Merge two sorted lists'],
  'stacks-queues': ['Valid parentheses', 'Daily temperatures', 'Next greater element'],
  recursion: ['Generate all subsets', 'Letter combinations', 'N-Queens'],
  trees: ['Level order traversal', 'Validate a BST', 'Lowest common ancestor'],
  dp: ['Coin change', 'House robber'],
  sql: ['Second highest salary', 'Departments with no employees'],
  quant: ['Time and work, set 3', 'Percentages, set 2'],
};

const APPLICATIONS = [
  ['Northlight Systems', 'Software engineer', 'interview', '14 LPA', 'Technical round 2', 3, 'Round 1 covered trees and SQL joins.'],
  ['Kaveri Cloud', 'Backend engineer', 'test', '11 LPA', 'Online test, 90 minutes', 6, ''],
  ['Finstack Labs', 'SDE intern + PPO', 'applied', '45k per month', '', null, 'Referred by a senior.'],
  ['Meridian Analytics', 'Graduate engineer', 'applied', '8 LPA', 'Pre-placement talk', 9, ''],
  ['Orbit Payments', 'Software engineer', 'wishlist', '16 LPA', 'Registration closes', 12, ''],
  ['Tarang Mobility', 'Software engineer', 'offer', '9 LPA', '', null, 'Reply within two weeks.'],
  ['Bluepine Software', 'Associate developer', 'closed', '7 LPA', '', null, 'Rejected after the aptitude round.'],
];

/**
 * Creates a disposable account with ten weeks of invented history. It replays the
 * history through the real services with a simulated clock, so every number on screen
 * comes from the same code that serves a real account.
 */
export function createSampleAccount({ db, config, timeZone, now }) {
  const random = seededRandom(20);
  const clock = { time: now - 70 * DAY_MS, now() { return this.time; } };
  const services = createServices({ db, config, clock, random });
  const today = dayOf(now, timeZone);

  return db.transaction(() => {
    const userId = services.users.insert({
      name: 'Asha Verma', email: `sample-${newToken().slice(0, 12)}@example.com`, passwordHash: 'disabled$$', college: 'Sample Institute of Technology',
      roleId: 'sde', targetDate: addDays(today, 63), weeklyHours: 12, isSample: true,
    });
    const user = services.users.get(userId);
    const role = ROLE_BY_ID.get(user.roleId);
    const topicIds = TOPICS.filter((topic) => role.weights[topic.id]).map((topic) => topic.id);
    const strength = new Map(topicIds.map((id) => [id, -0.9 + random() * 1.6 + (['graphs', 'dp', 'os', 'heaps'].includes(id) ? -1.1 : 0.5)]));

    // Two assessments a week, answered with the chance the model predicts for a slowly improving student.
    const queue = ['arrays', 'sorting', 'hashing', 'linked-lists', 'stacks-queues', 'recursion', 'oop', 'dbms', 'sql', 'trees', 'quant', 'logical', 'os', 'verbal', 'networks', 'git', 'dp', 'heaps'];
    for (let test = 0; test < 21; test += 1) {
      const dayOffset = Math.round(69 - test * 3.4);
      clock.time = now - dayOffset * DAY_MS - Math.floor(random() * 3) * 3_600_000;
      const focus = [0, 1, 2].map((step) => queue[(test * 2 + step) % queue.length]);
      let view = services.assessments.start(user, timeZone, { topicIds: focus, length: test % 4 === 3 ? 15 : 10 });
      while (view.status === 'active') {
        const { position } = view.current;
        const row = db.get('SELECT question_id, option_order FROM assessment_items WHERE assessment_id = ? AND position = ?', view.id, position);
        const question = QUESTION_BY_ID.get(row.question_id);
        const ability = strength.get(question.topicId) + test * 0.1;
        const correct = random() < expectedScore(ability, question.difficulty);
        const order = JSON.parse(row.option_order);
        const option = correct ? order.indexOf(0) : random() < 0.2 ? null : order.findIndex((id) => id !== 0);
        clock.time += 1000 * Math.round(14 + question.difficulty * 12 + random() * 20);
        view = services.assessments.answer(user, timeZone, view.id, { position, option });
      }
    }

    // Practice becomes more regular over the ten weeks.
    const practised = Object.keys(PROBLEMS);
    for (let offset = 68; offset >= 0; offset -= 1) {
      const chance = offset < 6 ? 1 : 0.35 + (68 - offset) / 160;
      if (random() > chance) continue;
      clock.time = now - offset * DAY_MS;
      const topicId = practised[Math.floor(random() * practised.length)];
      const title = PROBLEMS[topicId][Math.floor(random() * PROBLEMS[topicId].length)];
      const roll = random();
      services.journal.addPractice(userId, {
        topicId, title, url: '', difficulty: 1 + Math.floor(random() * 3), minutes: 15 + Math.floor(random() * 10) * 5,
        outcome: roll < 0.6 ? 'solved' : roll < 0.85 ? 'hint' : 'unsolved', notes: '', day: addDays(today, -offset),
      });
    }

    // A roadmap built two weeks ago and partly worked through.
    clock.time = now - 15 * DAY_MS;
    const roadmap = services.roadmaps.generate(user, timeZone);
    clock.time = now;
    const { currentWeek } = services.roadmaps.view(user, timeZone);
    for (const week of roadmap.weeks.slice(0, currentWeek)) {
      const share = week.number < currentWeek ? 0.9 : 0.35;
      week.tasks.slice(0, Math.floor(week.tasks.length * share)).forEach((task, index) => {
        clock.time = Math.min(now, now - (currentWeek - week.number) * 7 * DAY_MS - DAY_MS + (index % 2) * 3_600_000);
        services.roadmaps.setTaskDone(user, task.id, true);
      });
    }

    clock.time = now;
    for (const [company, position, stage, pay, nextStep, inDays, notes] of APPLICATIONS) {
      services.journal.addApplication(userId, {
        company, position, stage, package: pay, nextStep, nextDay: inDays === null ? null : addDays(today, inDays), notes,
      });
    }
    services.skills.snapshot(user, timeZone);
    return userId;
  });
}

