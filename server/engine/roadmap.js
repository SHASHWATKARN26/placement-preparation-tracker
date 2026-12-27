/**
 * Roadmap generator: turns skill gaps, prerequisites and available hours into a
 * week-by-week plan. Pure function, no I/O. See docs/ALGORITHMS.md.
 *
 *   gaps -> effort and priority -> selection within capacity -> ordered schedule -> reviews
 */
const REVIEW_SHARE = 0.15;      // time held back each week for spaced review and mocks
const CHECKPOINT_MINUTES = 20;
const MIN_TOPIC_MINUTES = 60;
const MAX_SESSION_MINUTES = 90;
const REVIEW_MINUTES = 30;
const REVIEW_AFTER_WEEKS = [1, 3];
const MOCK_MINUTES = 60;
const ACTIVE_TOPICS = 3;        // topics studied side by side
export const MAX_WEEKS = 26;

const round30 = (minutes) => Math.round(minutes / 30) * 30;

/**
 * @param topics    syllabus entries for the role: { id, name, category, hours, requires, focus }
 * @param role      { weights, target }
 * @param mastery   Map of topic id to mastery, 0 to 1
 * @param credit    Map of topic id to minutes already studied since its last assessment
 */
export function generateRoadmap({ topics, role, mastery, weeks, weeklyMinutes, credit = new Map() }) {
  const totalWeeks = Math.min(MAX_WEEKS, Math.max(1, weeks));
  const studyMinutes = weeklyMinutes * (1 - REVIEW_SHARE);
  const plans = planTopics({ topics, role, mastery, credit });
  const { selected, deferred } = selectWithinCapacity(plans, studyMinutes * totalWeeks);
  const { schedule, finishedIn, placed, dropped } = fitSchedule(selected, totalWeeks, studyMinutes);
  addReviews(schedule, placed, finishedIn, weeklyMinutes);

  const tasks = schedule.flatMap((week, index) =>
    week.tasks.map(({ topicId, kind, title, minutes }, position) => ({ week: index + 1, position, topicId, kind, title, minutes })));
  return {
    weeks: totalWeeks,
    tasks,
    summary: {
      planned: placed.map((plan) => ({ topicId: plan.id, minutes: plan.minutes, reason: plan.reason })),
      deferred: [...dropped, ...deferred].sort((a, b) => b.priority - a.priority).map((plan) => ({ topicId: plan.id, minutes: plan.minutes })),
      onTarget: topics.filter((topic) => !plans.has(topic.id)).map((topic) => topic.id),
    },
  };
}

/** Effort scales with the gap. Priority also rewards topics that unlock others. */
function planTopics({ topics, role, mastery, credit }) {
  const gapOf = (id) => Math.max(0, role.target - (mastery.get(id) ?? 0)) / role.target;
  const plans = new Map();
  for (const topic of topics) {
    const gap = gapOf(topic.id);
    if (gap < 0.05) continue;
    const unlocks = topics.filter((other) => other.requires.includes(topic.id) && gapOf(other.id) >= 0.05).length;
    const weight = role.weights[topic.id];
    const full = topic.hours * 60 * gap;
    const minutes = Math.max(MIN_TOPIC_MINUTES, round30(full - Math.min(credit.get(topic.id) ?? 0, full * 0.8)));
    plans.set(topic.id, {
      ...topic, gap, minutes, priority: weight * gap * (1 + 0.15 * unlocks), reason: explain({ weight, gap, unlocks }),
    });
  }
  return plans;
}

function explain({ weight, gap, unlocks }) {
  if (weight >= 4 && gap >= 0.5) return 'Asked often, and far from target';
  if (weight >= 4) return 'Asked often for this role';
  if (unlocks >= 2) return 'Other topics build on it';
  return gap >= 0.5 ? 'Far from target' : 'Close to target';
}

/** Greedy by priority per minute. A topic is only taken together with its missing prerequisites. */
function selectWithinCapacity(plans, capacity) {
  const chosen = new Set();
  let remaining = capacity;

  const missing = (id, found = new Set()) => {
    if (!plans.has(id) || chosen.has(id) || found.has(id)) return found;
    for (const required of plans.get(id).requires) missing(required, found);
    return found.add(id);
  };

  for (;;) {
    let best = null;
    for (const id of plans.keys()) {
      if (chosen.has(id)) continue;
      const bundle = [...missing(id)].map((member) => plans.get(member));
      const minutes = bundle.reduce((sum, plan) => sum + plan.minutes + CHECKPOINT_MINUTES, 0);
      if (minutes > remaining) continue;
      const value = bundle.reduce((sum, plan) => sum + plan.priority, 0) / minutes;
      if (!best || value > best.value) best = { bundle, minutes, value };
    }
    if (!best) break;
    for (const plan of best.bundle) chosen.add(plan.id);
    remaining -= best.minutes;
  }
  const all = [...plans.values()].sort((a, b) => b.priority - a.priority);
  return { selected: all.filter((plan) => chosen.has(plan.id)), deferred: all.filter((plan) => !chosen.has(plan.id)) };
}

/**
 * First tries to spread the work evenly up to the target date, then the full weekly
 * budget. If sessions still do not pack, the least valuable topic that did not finish
 * is dropped, with anything that depends on it, and the rest is scheduled again.
 */
function fitSchedule(selected, weeks, studyMinutes) {
  const total = selected.reduce((sum, plan) => sum + plan.minutes + CHECKPOINT_MINUTES, 0);
  const evenPace = Math.min(studyMinutes, Math.max(MAX_SESSION_MINUTES * 2, total / (weeks * 0.85)));
  const relaxed = scheduleTopics(selected, weeks, evenPace);
  if (relaxed.unplaced.size === 0) return { ...relaxed, placed: selected, dropped: [] };

  let placed = selected;
  const dropped = [];
  for (;;) {
    const attempt = scheduleTopics(placed, weeks, studyMinutes);
    if (attempt.unplaced.size === 0) return { ...attempt, placed, dropped };
    const drop = new Set([placed.findLast((plan) => attempt.unplaced.has(plan.id)).id]);
    for (let size = 0; size !== drop.size;) {
      size = drop.size;
      for (const plan of placed) if (plan.requires.some((id) => drop.has(id))) drop.add(plan.id);
    }
    dropped.push(...placed.filter((plan) => drop.has(plan.id)));
    placed = placed.filter((plan) => !drop.has(plan.id));
  }
}

/** Splits a topic into sessions: learn then practise each focus area, then a checkpoint. */
function tasksFor(plan) {
  const areas = plan.minutes >= 240 ? plan.focus.length : Math.max(1, Math.floor(plan.minutes / 60));
  // With a small gap, the harder areas at the end of the list are the ones still missing.
  const focus = plan.focus.slice(plan.focus.length - areas);
  const perArea = plan.minutes / areas;
  const tasks = focus.flatMap((area) => {
    const learn = Math.max(15, Math.round((perArea * 0.4) / 5) * 5);
    const practise = Math.max(15, Math.round((perArea * 0.6) / 5) * 5);
    return [
      ...sessions({ kind: 'learn', title: `Learn ${lowerFirst(area)}`, minutes: learn }),
      ...sessions({ kind: 'practise', title: `Practise ${lowerFirst(area)}`, minutes: practise }),
    ];
  });
  tasks.push({ kind: 'checkpoint', title: `Take the ${plan.name} assessment`, minutes: CHECKPOINT_MINUTES });
  return tasks.map((task) => ({ ...task, topicId: plan.id }));
}

/** Breaks long work into sittings a person can finish. */
function sessions({ kind, title, minutes }) {
  const parts = Math.ceil(minutes / MAX_SESSION_MINUTES);
  return Array.from({ length: parts }, (_, index) => ({
    kind, minutes: Math.round(minutes / parts / 5) * 5, title: parts === 1 ? title : `${title}, part ${index + 1}`,
  }));
}

/** Acronyms such as BFS keep their capitals. */
const lowerFirst = (text) => (/^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text);

/**
 * Priority-driven topological schedule. A topic becomes ready once its selected
 * prerequisites are finished. Up to three run side by side, from different categories
 * where possible, so that a week is not all one subject.
 */
function scheduleTopics(selected, weeks, minutesPerWeek) {
  const schedule = Array.from({ length: weeks }, () => ({ tasks: [], minutes: 0 }));
  const inPlan = new Set(selected.map((plan) => plan.id));
  const finishedIn = new Map();
  const waiting = [...selected];
  const active = [];
  let week = 0;
  let turn = 0;

  const isReady = (plan) => plan.requires.every((id) => !inPlan.has(id) || finishedIn.has(id));
  const refill = () => {
    while (active.length < ACTIVE_TOPICS) {
      const ready = waiting.filter(isReady);
      if (ready.length === 0) return;
      const next = ready.find((plan) => !active.some((other) => other.plan.category === plan.category)) ?? ready[0];
      waiting.splice(waiting.indexOf(next), 1);
      active.push({ plan: next, tasks: tasksFor(next) });
    }
  };

  refill();
  while (active.length > 0 && week < weeks) {
    turn %= active.length;
    const current = active[turn];
    const task = current.tasks[0];
    const slot = schedule[week];
    // A session longer than the whole week is still placed, alone, rather than looping forever.
    if (slot.minutes + task.minutes > minutesPerWeek && slot.tasks.length > 0) {
      week += 1;
      continue;
    }
    slot.tasks.push(task);
    slot.minutes += task.minutes;
    current.tasks.shift();
    if (current.tasks.length === 0) {
      finishedIn.set(current.plan.id, week);
      active.splice(turn, 1);
      refill();
    } else if (current.tasks[0].kind !== 'practise') {
      turn += 1; // switch topics after a learn + practise pair, not between them
    }
  }

  const unplaced = new Set([...inPlan].filter((id) => !finishedIn.has(id)));
  return { schedule, finishedIn, unplaced };
}

/** Spaced reviews after a topic ends, and a mixed mock every second week, where they fit. */
function addReviews(schedule, selected, finishedIn, weeklyMinutes) {
  const names = new Map(selected.map((plan) => [plan.id, plan.name]));
  const fits = (slot, minutes) => slot && slot.minutes + minutes <= weeklyMinutes;
  const push = (slot, task) => { slot.tasks.push(task); slot.minutes += task.minutes; };

  schedule.forEach((slot, index) => {
    const isLast = index === schedule.length - 1;
    if ((index % 2 === 1 || isLast) && fits(slot, MOCK_MINUTES)) {
      push(slot, { topicId: null, kind: 'mock', title: 'Take a mixed mock assessment and note what went wrong', minutes: MOCK_MINUTES });
    }
  });
  for (const offset of REVIEW_AFTER_WEEKS) {
    for (const [topicId, week] of finishedIn) {
      const slot = schedule[week + offset];
      if (fits(slot, REVIEW_MINUTES)) {
        push(slot, { topicId, kind: 'review', title: `Review ${names.get(topicId)}`, minutes: REVIEW_MINUTES });
      }
    }
  }
}
