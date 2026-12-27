import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { openDatabase } from '../server/db/database.js';
import { createServices } from '../server/services/index.js';
import { createApp } from '../server/app.js';
import { addDays } from '../server/lib/dates.js';

const config = { sessionDays: 14, sampleAccounts: true, publicDir: path.resolve(import.meta.dirname, '../public'), signInLimit: 1000 };
const clock = { offset: 0, now() { return Date.now() + this.offset; } };
const today = new Date().toISOString().slice(0, 10);
let db; let server; let base;

before(async () => {
  db = openDatabase(':memory:');
  server = createApp({ db, config, services: createServices({ db, config, clock }) });
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.closeAllConnections(); server.close(); db.close(); });

function client() {
  let cookie = '';
  return async (method, url, body, headers = {}) => {
    const response = await fetch(base + url, {
      method, headers: { cookie, ...(body ? { 'content-type': 'application/json' } : {}), ...headers }, body: body && JSON.stringify(body),
    });
    const set = response.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    return { status: response.status, headers: response.headers, data: await response.json() };
  };
}
let counter = 0;
async function signedUp(overrides = {}) {
  const call = client();
  counter += 1;
  const { status, data } = await call('POST', '/api/auth/register', {
    name: 'Test User', email: `user${counter}@example.com`, password: 'correct horse', roleId: 'sde', targetDate: addDays(today, 60), weeklyHours: 10, ...overrides,
  });
  assert.equal(status, 200, JSON.stringify(data));
  return Object.assign(call, { user: data });
}
const rightOption = (id) => {
  const row = db.get('SELECT option_order FROM assessment_items WHERE assessment_id = ? ORDER BY position DESC LIMIT 1', id);
  return JSON.parse(row.option_order).indexOf(0);
};

test('registration validates input and reports each field', async () => {
  const { status, data } = await client()('POST', '/api/auth/register', { email: 'nope', password: 'short', roleId: 'x', targetDate: '2026-02-31', weeklyHours: 0 });
  assert.equal(status, 422);
  assert.deepEqual(Object.keys(data.fields).sort(), ['email', 'name', 'password', 'roleId', 'targetDate', 'weeklyHours']);
});

test('sign in, sign out and duplicate emails', async () => {
  const call = await signedUp({ email: 'Mixed@Example.com' });
  assert.equal((await call('POST', '/api/auth/logout')).status, 200);
  assert.equal((await call('GET', '/api/dashboard')).status, 401);
  assert.equal((await call('POST', '/api/auth/login', { email: 'mixed@example.com', password: 'wrong password' })).status, 401);
  assert.equal((await call('POST', '/api/auth/login', { email: 'mixed@example.com', password: 'correct horse' })).status, 200);
  assert.equal((await call('GET', '/api/dashboard')).status, 200);
  await assert.rejects(signedUp({ email: 'mixed@example.com' }), /already has an account/);
});

test('passwords and session tokens are not stored in readable form', async () => {
  await signedUp();
  assert.ok(db.all('SELECT password_hash FROM users').every((row) => !row.password_hash.includes('correct horse')));
  assert.ok(db.all('SELECT token_hash FROM sessions').every((row) => /^[0-9a-f]{64}$/.test(row.token_hash)));
});

test('requests from another origin are refused', async () => {
  const call = await signedUp();
  assert.equal((await call('POST', '/api/roadmap', {}, { origin: 'https://evil.example' })).status, 403);
});

test('an assessment hides answers, scores on the server and moves mastery', async () => {
  const call = await signedUp();
  let { data: view } = await call('POST', '/api/assessments', { topicIds: ['arrays', 'sql'], length: 6 });
  assert.equal((await call('POST', '/api/assessments', { topicIds: ['arrays'], length: 5 })).status, 409);
  const { id } = view;
  while (view.status === 'active') {
    assert.ok(!JSON.stringify(view).includes('explanation'));
    ({ data: view } = await call('POST', `/api/assessments/${id}/answers`, { position: view.current.position, option: rightOption(id) }));
  }
  assert.equal(view.correct, 6);
  assert.equal(view.items.length, 6);
  assert.ok(view.items.every((item) => item.answerIndex === item.chosenIndex && item.explanation));
  const { data: skills } = await call('GET', '/api/skills');
  assert.ok(skills.skills.find((skill) => skill.id === 'arrays').mastery > 0.4);
  assert.ok(skills.readiness > 0);
});

test('a repeated answer does not count for the next question', async () => {
  const call = await signedUp();
  const { data: first } = await call('POST', '/api/assessments', { topicIds: ['os'], length: 5 });
  const answer = { position: 1, option: 0 };
  await call('POST', `/api/assessments/${first.id}/answers`, answer);
  const { data: again } = await call('POST', `/api/assessments/${first.id}/answers`, answer);
  assert.equal(again.current.position, 2);
});

test('an expired assessment closes itself, and unreached questions do not affect mastery', async () => {
  const call = await signedUp();
  const { data: started } = await call('POST', '/api/assessments', { topicIds: ['dbms'], length: 5 });
  clock.offset = 3_600_000;
  const { data: result } = await call('GET', `/api/assessments/${started.id}`);
  clock.offset = 0;
  assert.equal(result.status, 'finished');
  assert.equal(result.finishedAt, started.deadlineAt);
  assert.deepEqual(result.changes, []);
});

test('users cannot reach each other\'s records', async () => {
  const [one, two] = [await signedUp(), await signedUp()];
  const { data: application } = await one('POST', '/api/applications', { company: 'Acme', position: 'SDE', stage: 'applied' });
  const { data: assessment } = await one('POST', '/api/assessments', { topicIds: ['git'], length: 5 });
  const { data: entry } = await one('POST', '/api/practice', { topicId: 'dp', title: 'Coin change', difficulty: 2, outcome: 'solved', minutes: 30, day: addDays(today, -1) });
  const { data: { roadmap } } = await one('POST', '/api/roadmap', {});
  const task = roadmap.weeks[0].tasks[0].id;
  assert.equal((await two('PATCH', `/api/applications/${application.id}`, { stage: 'offer' })).status, 404);
  assert.equal((await two('DELETE', `/api/applications/${application.id}`)).status, 404);
  assert.equal((await two('GET', `/api/assessments/${assessment.id}`)).status, 404);
  assert.equal((await two('DELETE', `/api/practice/${entry.id}`)).status, 404);
  assert.equal((await two('PATCH', `/api/roadmap/tasks/${task}`, { done: true })).status, 404);
  assert.equal((await one('PATCH', `/api/roadmap/tasks/${task}`, { done: true })).status, 200);
});

test('practice links must be http or https', async () => {
  const call = await signedUp();
  const { status, data } = await call('POST', '/api/practice', { topicId: 'dp', title: 'X', url: 'javascript:alert(1)', difficulty: 2, outcome: 'solved', minutes: 5, day: today });
  assert.equal(status, 422);
  assert.ok(data.fields.url);
});

test('a roadmap needs a future date', async () => {
  const call = await signedUp();
  await call('PATCH', '/api/me', { targetDate: '2020-01-01' });
  assert.equal((await call('POST', '/api/roadmap', {})).status, 422);
});

test('changing the password signs out other devices', async () => {
  const [phone, laptop] = [await signedUp({ email: 'two@example.com' }), client()];
  await laptop('POST', '/api/auth/login', { email: 'two@example.com', password: 'correct horse' });
  assert.equal((await laptop('POST', '/api/me/password', { currentPassword: 'wrong', newPassword: 'battery staple' })).status, 422);
  assert.equal((await laptop('POST', '/api/me/password', { currentPassword: 'correct horse', newPassword: 'battery staple' })).status, 200);
  assert.equal((await phone('GET', '/api/dashboard')).status, 401);
  assert.equal((await laptop('GET', '/api/dashboard')).status, 200);
});

test('deleting an account removes every related row', async () => {
  const call = client();
  const { data: user } = await call('POST', '/api/auth/sample');
  assert.ok(user.isSample);
  const tables = ['sessions', 'skill_ratings', 'assessments', 'roadmaps', 'practice_logs', 'applications', 'readiness_snapshots'];
  const count = (table) => db.get(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ?`, user.id).n;
  for (const table of tables) assert.ok(count(table) > 0, table);
  await call('DELETE', '/api/me');
  for (const table of tables) assert.equal(count(table), 0, table);
});

test('sample accounts expire after a day', async () => {
  const call = client();
  const { data: user } = await call('POST', '/api/auth/sample');
  clock.offset = 25 * 3_600_000;
  await client()('POST', '/api/auth/sample');
  clock.offset = 0;
  assert.equal(db.get('SELECT COUNT(*) AS n FROM users WHERE email = ?', user.email).n, 0);
});

test('the sign-in limit is per visitor when the host supplies their address', async () => {
  const limited = createApp({ db, config: { ...config, signInLimit: 2, clientIpHeader: 'x-visitor' } });
  await new Promise((resolve) => { limited.listen(0, '127.0.0.1', resolve); });
  const attempt = async (visitor) => (await fetch(`http://127.0.0.1:${limited.address().port}/api/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-visitor': visitor }, body: '{}',
  })).status;
  assert.deepEqual([await attempt('a'), await attempt('a'), await attempt('a'), await attempt('b')], [422, 422, 429, 422]);
  limited.closeAllConnections();
  limited.close();
});

test('static files: app shell for pages, 404 for missing files, no path traversal', async () => {
  const get = (url) => fetch(base + url);
  assert.match(await (await get('/skills/arrays')).text(), /<div id="app">/);
  assert.equal((await get('/missing.js')).status, 404);
  assert.equal((await get('/..%2fpackage.json')).status, 404);
  assert.match((await get('/')).headers.get('content-security-policy'), /default-src 'self'/);
});

test('bad requests get clear statuses', async () => {
  const call = await signedUp();
  assert.equal((await call('GET', '/api/nothing')).status, 404);
  assert.equal((await call('PUT', '/api/me', {})).status, 405);
  assert.equal((await call('GET', '/api/skills/unknown')).status, 404);
  assert.equal((await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' })).status, 400);
});
