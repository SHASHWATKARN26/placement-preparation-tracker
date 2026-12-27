import { createRouter } from '../lib/router.js';
import { HttpError } from '../lib/errors.js';
import { parse, text, password, email, integer, oneOf, day, link, optional } from '../lib/validate.js';
import { dayOf } from '../lib/dates.js';
import { TOPICS, TOPIC_BY_ID, CATEGORIES } from '../content/topics.js';
import { ROLES } from '../content/roles.js';
import { QUESTIONS } from '../content/questions/index.js';
import { createSampleAccount } from '../services/sample.js';

const profile = {
  name: text({ min: 1, max: 80, label: 'Your name' }),
  college: text({ max: 120, label: 'College' }),
  roleId: oneOf(ROLES.map((role) => role.id)),
  targetDate: day,
  weeklyHours: integer({ min: 2, max: 60 }),
};
const practice = {
  topicId: oneOf([...TOPIC_BY_ID.keys()]),
  title: text({ min: 1, max: 160, label: 'The problem name' }),
  url: link,
  difficulty: integer({ min: 1, max: 3 }),
  outcome: oneOf(['solved', 'hint', 'unsolved']),
  minutes: integer({ min: 1, max: 600 }),
  notes: text({ max: 1000, label: 'Notes' }),
  day,
};
const application = {
  company: text({ min: 1, max: 100, label: 'The company' }),
  position: text({ min: 1, max: 100, label: 'The role' }),
  stage: oneOf(['wishlist', 'applied', 'test', 'interview', 'offer', 'closed']),
  package: text({ max: 60, label: 'Package' }),
  nextStep: text({ max: 120, label: 'Next step' }),
  nextDay: optional(day),
  notes: text({ max: 1000, label: 'Notes' }),
};
const topicList = (value) => {
  if (!Array.isArray(value) || value.length === 0) throw 'Choose at least one topic.';
  const unique = [...new Set(value)];
  if (unique.some((id) => !TOPIC_BY_ID.has(id))) throw 'Choose topics from the list.';
  return unique;
};
const id = (params) => {
  const value = Number(params.id);
  if (!Number.isSafeInteger(value) || value < 1) throw new HttpError(404, 'This page was not found.');
  return value;
};

/**
 * Every handler gets { user, body, params, timeZone, session } and returns the JSON
 * response. Routes need a signed-in user unless they are marked public.
 */
export function createApi({ db, config, services }) {
  const { users, skills, assessments, roadmaps, journal, insights, clock } = services;
  const router = createRouter();
  const open = { public: true };
  const guarded = { public: true, limited: true };

  router.add('GET', '/api/health', () => ({ status: 'ok' }), open);
  router.add('GET', '/api/catalog', () => ({
    categories: CATEGORIES,
    topics: TOPICS.map(({ id: topicId, name, category }) => ({ id: topicId, name, category })),
    roles: ROLES.map(({ id: roleId, name, weights }) => ({ id: roleId, name, topicIds: Object.keys(weights) })),
    questionCount: QUESTIONS.length, sampleAccounts: config.sampleAccounts, demoServer: Boolean(config.demoServer),
  }), open);

  // Accounts
  router.add('POST', '/api/auth/register', async ({ body, session }) => {
    const userId = await users.register(parse({ ...profile, email, password }, body));
    session.start(users.startSession(userId));
    return users.get(userId);
  }, guarded);
  router.add('POST', '/api/auth/login', async ({ body, session }) => {
    const input = parse({ email }, body);
    const userId = await users.authenticate(input.email, typeof body.password === 'string' ? body.password.slice(0, 128) : '');
    session.start(users.startSession(userId));
    return users.get(userId);
  }, guarded);
  router.add('POST', '/api/auth/sample', ({ session, timeZone }) => {
    if (!config.sampleAccounts) throw new HttpError(404, 'Sample accounts are turned off on this server.');
    users.removeOldSamples();
    const userId = createSampleAccount({ db, config, timeZone, now: clock.now() });
    session.start(users.startSession(userId));
    return users.get(userId);
  }, guarded);
  router.add('POST', '/api/auth/logout', ({ session }) => { users.endSession(session.token); session.end(); return { ok: true }; }, open);
  router.add('GET', '/api/me', ({ user }) => ({ user }), open);
  router.add('PATCH', '/api/me', ({ user, body }) => users.update(user.id, parse(profile, body, { partial: true })));
  router.add('POST', '/api/me/password', async ({ user, body, session }) => {
    const input = parse({ newPassword: password }, body);
    await users.changePassword(user.id, String(body.currentPassword ?? '').slice(0, 128), input.newPassword, session.token);
    return { ok: true };
  }, { limited: true });
  router.add('DELETE', '/api/me', ({ user, session }) => { users.remove(user.id); session.end(); return { ok: true }; });
  router.add('GET', '/api/me/export', ({ user, timeZone }) => ({
    exportedAt: new Date(clock.now()).toISOString(), profile: user, skills: skills.overview(user).skills,
    assessments: assessments.list(user, timeZone, 10_000), roadmap: roadmaps.view(user, timeZone),
    practice: journal.listPractice(user.id), applications: journal.listApplications(user.id),
  }));

  // Overview pages
  router.add('GET', '/api/dashboard', ({ user, timeZone }) => {
    const recent = assessments.list(user, timeZone, 5);
    skills.snapshot(user, timeZone);
    const today = dayOf(clock.now(), timeZone);
    const roadmap = roadmaps.view(user, timeZone);
    return {
      today, ...skills.overview(user), assessments: recent, activity: insights.activity(user.id, timeZone),
      readinessHistory: skills.readinessHistory(user.id, today),
      week: roadmap && !roadmap.isOver ? roadmap.weeks[roadmap.currentWeek - 1] : null, hasRoadmap: Boolean(roadmap),
      upcoming: journal.listApplications(user.id).filter((entry) => entry.nextDay && entry.nextDay >= today && entry.stage !== 'closed').slice(0, 4),
    };
  });
  router.add('GET', '/api/skills', ({ user }) => skills.overview(user));
  router.add('GET', '/api/skills/:topicId', ({ user, params }) => skills.detail(user, params.topicId));
  router.add('GET', '/api/analytics', ({ user, timeZone }) => ({
    ...insights.analytics(user.id, timeZone), ...skills.overview(user),
    readinessHistory: skills.readinessHistory(user.id, dayOf(clock.now(), timeZone)),
  }));

  // Assessments
  router.add('GET', '/api/assessments', ({ user, timeZone }) => ({ assessments: assessments.list(user, timeZone) }));
  router.add('POST', '/api/assessments', ({ user, timeZone, body }) =>
    assessments.start(user, timeZone, parse({ topicIds: topicList, length: integer({ min: 5, max: 30 }) }, body)));
  router.add('GET', '/api/assessments/:id', ({ user, timeZone, params }) => assessments.get(user, timeZone, id(params)));
  router.add('POST', '/api/assessments/:id/answers', ({ user, timeZone, params, body }) =>
    assessments.answer(user, timeZone, id(params), parse({
      position: integer({ min: 1, max: 30 }), option: optional(integer({ min: 0, max: 3 })),
    }, body)));
  router.add('POST', '/api/assessments/:id/finish', ({ user, timeZone, params }) => assessments.finish(user, timeZone, id(params)));

  // Roadmap
  router.add('GET', '/api/roadmap', ({ user, timeZone }) => ({ roadmap: roadmaps.view(user, timeZone) }));
  router.add('POST', '/api/roadmap', ({ user, timeZone }) => ({ roadmap: roadmaps.generate(user, timeZone) }));
  router.add('PATCH', '/api/roadmap/tasks/:id', ({ user, params, body }) => roadmaps.setTaskDone(user, id(params), parse({ done: oneOf([true, false]) }, body).done));

  // Practice log and applications
  router.add('GET', '/api/practice', ({ user, timeZone }) => ({ entries: journal.listPractice(user.id), today: dayOf(clock.now(), timeZone) }));
  router.add('POST', '/api/practice', ({ user, body, timeZone }) => {
    const entry = parse(practice, body);
    if (entry.day > dayOf(clock.now(), timeZone)) throw new HttpError(422, 'Check the highlighted fields.', { day: 'Choose today or an earlier day.' });
    return journal.addPractice(user.id, entry);
  });
  router.add('DELETE', '/api/practice/:id', ({ user, params }) => { journal.removePractice(user.id, id(params)); return { ok: true }; });
  router.add('GET', '/api/applications', ({ user }) => ({ applications: journal.listApplications(user.id) }));
  router.add('POST', '/api/applications', ({ user, body }) => journal.addApplication(user.id, parse(application, body)));
  router.add('PATCH', '/api/applications/:id', ({ user, params, body }) => journal.updateApplication(user.id, id(params), parse(application, body, { partial: true })));
  router.add('DELETE', '/api/applications/:id', ({ user, params }) => { journal.removeApplication(user.id, id(params)); return { ok: true }; });

  return router;
}
