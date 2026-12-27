import { api } from '../api.js';
import { html } from '../html.js';
import { duration, shortDay, shortStamp, plural, longDay } from '../format.js';
import { progressBubbles } from '../ui/bubbles.js';
import { taskList, mountTasks } from '../ui/tasks.js';
import { confirmDialog, toast } from '../ui/feedback.js';

export default async function roadmapPage({ catalog, user, refresh }) {
  const [{ roadmap }, overview] = await Promise.all([api.get('/roadmap'), api.get('/skills')]);
  const name = (id) => catalog.topicById.get(id).name;
  const tested = overview.skills.some((skill) => skill.answered > 0);
  const build = async (button) => {
    button.disabled = true;
    try { await api.post('/roadmap'); toast('Roadmap built'); refresh(); }
    catch (error) { toast(error.message, { bad: true }); button.disabled = false; }
  };

  if (!roadmap) {
    return {
      title: 'Roadmap',
      view: html`<header class="page-head"><div><h1>Roadmap</h1><p>A week-by-week plan from now until ${longDay(user.targetDate)}, sized to ${plural(user.weeklyHours, 'hour')} a week.</p></div></header>
        <div class="empty-state"><h2>${tested ? 'Ready to build' : 'Take an assessment first for a better plan'}</h2><p>${tested ? 'The plan puts the topics your role asks about most, and where you are furthest from target, first.' : 'Without results, the plan assumes every topic is new to you. You can build it now and rebuild it later.'}</p>
        <div class="actions">${!tested && html`<a class="button" href="/assessments">Start an assessment</a>`}<button class="button ${tested ? '' : 'quiet'}" id="build">Build my roadmap</button></div></div>`,
      mount: (root) => { root.querySelector('#build').addEventListener('click', (event) => build(event.target)); },
    };
  }

  const all = roadmap.weeks.flatMap((week) => week.tasks);
  const done = all.filter((task) => task.doneAt).length;
  const topicsOf = (week) => [...new Set(week.tasks.filter((task) => task.topicId && task.kind !== 'review').map((task) => name(task.topicId)))];
  const count = (week) => { const ticked = week.tasks.filter((task) => task.doneAt).length; return html`<span class="count">${progressBubbles(ticked, week.tasks.length)}</span>`; };

  return {
    title: 'Roadmap',
    view: html`<header class="page-head"><div><h1>${roadmap.isOver ? 'Your roadmap has ended' : `Week ${roadmap.currentWeek} of ${roadmap.weeks.length}`}</h1>
        <p id="progress">${done} of ${plural(all.length, 'task')} done. Built on ${shortStamp(roadmap.createdAt)}. Rebuild it after new assessments, or when your date or hours change.</p></div>
        <div class="actions"><button class="button" id="rebuild">Rebuild roadmap</button><button class="button quiet" id="print">Print</button></div></header>
      <div class="columns"><section class="block" aria-label="Weeks">${roadmap.weeks.map((week) => {
        const current = week.number === roadmap.currentWeek && !roadmap.isOver;
        const topics = topicsOf(week);
        return html`<details class="week ${current ? 'current' : ''}" data-week="${week.number}" ${current && html`open`}><summary><strong>Week ${week.number}</strong>
          <span>${topics.length ? topics.join(', ') : 'Reviews and mock tests'}<br><span class="muted small">${shortDay(week.startDay)} to ${shortDay(week.endDay)}, ${duration(week.tasks.reduce((sum, task) => sum + task.minutes, 0))}</span></span>${count(week)}</summary>
          <div class="week-body">${week.tasks.length ? taskList(week.tasks, catalog) : html`<p class="muted">Nothing planned. Use it to catch up.</p>`}</div></details>`;
      })}</section>
      <div class="stack"><section class="block"><div class="block-head"><h2>Why these topics</h2></div>
        ${roadmap.summary.planned.length ? roadmap.summary.planned.map((entry) => html`<div class="reason"><a href="/skills/${entry.topicId}">${name(entry.topicId)}</a><span class="muted">${duration(entry.minutes)}</span><small>${entry.reason}</small></div>`) : html`<p class="muted">You were on target everywhere, so the plan is reviews and mocks.</p>`}</section>
        ${roadmap.summary.deferred.length > 0 && html`<section class="block"><div class="block-head"><h2>Does not fit before your date</h2></div><p class="muted small">Add weekly hours in Settings to include these.</p>${roadmap.summary.deferred.map((entry) => html`<div class="reason"><a href="/skills/${entry.topicId}">${name(entry.topicId)}</a><span class="muted">${duration(entry.minutes)}</span></div>`)}</section>`}
        ${roadmap.summary.onTarget.length > 0 && html`<section class="block"><div class="block-head"><h2>Already on target</h2></div><p>${roadmap.summary.onTarget.map(name).join(', ')}</p></section>`}
      </div></div>`,
    mount(root) {
      mountTasks(root, () => {
        const boxes = [...root.querySelectorAll('[data-task]')];
        root.querySelector('#progress').textContent = `${boxes.filter((box) => box.checked).length} of ${plural(boxes.length, 'task')} done.`;
        for (const week of root.querySelectorAll('[data-week]')) {
          const own = [...week.querySelectorAll('[data-task]')];
          week.querySelector('.count').innerHTML = progressBubbles(own.filter((box) => box.checked).length, own.length);
        }
      });
      root.querySelector('#print').addEventListener('click', () => { for (const week of root.querySelectorAll('details')) week.open = true; print(); });
      root.querySelector('#rebuild').addEventListener('click', async (event) => {
        const { target } = event;
        if (await confirmDialog({ title: 'Rebuild the roadmap?', body: 'A new plan replaces this one and starts this week. Study you have ticked off still counts towards the time each topic needs.', action: 'Rebuild roadmap' })) build(target);
      });
    },
  };
}
