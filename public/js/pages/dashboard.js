import { api } from '../api.js';
import { html } from '../html.js';
import { percent, longDay, shortDay, shortStamp, plural, daysUntil, duration } from '../format.js';
import { bubbles, bubbleKey } from '../ui/bubbles.js';
import { lineChart, heatmap, dataTable } from '../ui/charts.js';
import { taskList, mountTasks } from '../ui/tasks.js';

export const skillLabel = (skill, target) => `${percent(skill.mastery)} mastery, target ${percent(target)}`;

function headline(data, user, role) {
  if (data.skills.every((skill) => skill.answered === 0)) return `Welcome, ${user.name.split(' ')[0]}. Start by finding your level.`;
  return `You are ${percent(data.readiness)} ready for ${role.name.toLowerCase()} roles`;
}

function subline(data, user) {
  const days = daysUntil(user.targetDate, data.today);
  const when = days > 0 ? `${plural(days, 'day')} left until placements start on ${longDay(user.targetDate)}.` : `Your placement date, ${longDay(user.targetDate)}, has passed. Set a new one in Settings.`;
  const past = data.readinessHistory.filter((entry) => daysUntil(data.today, entry.day) >= 28).at(-1);
  const change = past ? Math.round((data.readiness - past.score) * 100) : 0;
  return change === 0 ? when : `${when} Readiness has ${change > 0 ? 'risen' : 'fallen'} ${plural(Math.abs(change), 'point')} since ${shortDay(past.day)}.`;
}

export default async function dashboard({ user, catalog }) {
  const data = await api.get('/dashboard');
  const role = catalog.roles.find((entry) => entry.id === user.roleId);
  const relevant = data.skills.filter((skill) => skill.weight > 0);
  const untested = relevant.every((skill) => skill.answered === 0);
  const active = data.assessments.find((entry) => entry.status === 'active');
  const finished = data.assessments.filter((entry) => entry.status === 'finished');
  const history = data.readinessHistory;

  const week = data.week
    ? html`<div class="block-head"><h2>This week</h2><a href="/roadmap">Open roadmap</a></div>
        ${data.week.tasks.length ? taskList([...data.week.tasks].sort((a, b) => Boolean(a.doneAt) - Boolean(b.doneAt)).slice(0, 7), catalog) : html`<p class="muted">Nothing is planned for this week.</p>`}
        ${data.week.tasks.length > 7 && html`<p class="muted small">${plural(data.week.tasks.length - 7, 'more task')} on the roadmap</p>`}`
    : html`<div class="block-head"><h2>This week</h2></div><div class="empty-state"><h3>${data.hasRoadmap ? 'Your roadmap has ended' : 'No roadmap yet'}</h3><p>It plans your weeks from your skill gaps and the hours you have.</p><a class="button" href="/roadmap">Build a roadmap</a></div>`;

  return {
    title: 'Dashboard',
    view: html`
      <header class="page-head"><div><h1>${headline(data, user, role)}</h1><p>${subline(data, user)}</p></div>
        <div class="actions"><a class="button" href="${active ? `/assessments/${active.id}` : '/assessments'}">${active ? 'Resume assessment' : 'Start an assessment'}</a></div></header>
      <div class="columns">
        <section class="block"><div class="block-head"><h2>Your skill sheet</h2>${bubbleKey(data.target)}</div>
          ${untested && html`<p class="muted">Every bubble is empty because nothing has been tested. A 10-question assessment on three topics takes about 12 minutes.</p>`}
          ${Object.entries(catalog.categories).map(([id, name]) => {
            const skills = relevant.filter((skill) => skill.category === id);
            return skills.length > 0 && html`<div class="skill-group"><h3>${name}</h3>${skills.map((skill) => html`<a class="skill-row" href="/skills/${skill.id}">
              <span>${skill.name}</span>${bubbles({ value: skill.mastery, peak: skill.peak, target: data.target, label: skillLabel(skill, data.target) })}
              <span class="percent">${skill.answered ? percent(skill.mastery) : html`<span class="muted">–</span>`}</span></a>`)}</div>`;
          })}</section>
        <div class="stack">
          <section class="block">${week}</section>
          <section class="block"><div class="block-head"><h2>Coming up</h2><a href="/applications">All applications</a></div>
            ${data.upcoming.length === 0 ? html`<p class="muted">No dates yet. Add a next step to an application and it appears here.</p>` : html`<ul>${data.upcoming.map((entry) => html`<li class="event"><time datetime="${entry.nextDay}">${shortDay(entry.nextDay)}</time><span>${entry.company}<br><span class="muted small">${entry.nextStep || entry.position}</span></span></li>`)}</ul>`}</section>
        </div>
      </div>
      <div class="halves stack-top">
        <section class="block"><div class="block-head"><h2>Readiness over time</h2></div>
          ${history.length > 1 ? html`<div id="readiness">${dataTable(['Day', 'Readiness'], [...history].reverse().map((entry) => [shortDay(entry.day), percent(entry.score)]))}</div>` : html`<p class="muted">The line starts once you have results from two different days.</p>`}</section>
        <section class="block"><div class="block-head"><h2>Study time</h2><span class="muted">${data.activity.streak ? `${plural(data.activity.streak, 'day')} in a row` : 'Log practice today to start a streak'}</span></div><div id="activity"></div></section>
      </div>
      ${finished.length > 0 && html`<section class="block stack-top"><div class="block-head"><h2>Recent assessments</h2><a href="/assessments">All assessments</a></div>
        <div class="table-wrap"><table><thead><tr><th scope="col">Topics</th><th scope="col">Date</th><th scope="col" class="number">Score</th></tr></thead><tbody>
        ${finished.slice(0, 4).map((entry) => html`<tr><td><a href="/assessments/${entry.id}">${entry.topicIds.map((id) => catalog.topicById.get(id).name).join(', ')}</a></td><td>${shortStamp(entry.finishedAt)}</td><td class="number">${entry.correct} of ${entry.length}</td></tr>`)}</tbody></table></div></section>`}`,
    mount(root) {
      mountTasks(root);
      const line = root.querySelector('#readiness');
      if (line) lineChart(line, { points: history.map((entry) => ({ x: Date.parse(entry.day), y: entry.score, label: shortDay(entry.day) })), summary: `Readiness moved from ${percent(history[0].score)} to ${percent(history.at(-1).score)}` });
      const total = data.activity.days.reduce((sum, entry) => sum + entry.minutes, 0);
      heatmap(root.querySelector('#activity'), {
        days: data.activity.days, summary: `${duration(total)} of study in the last ${data.activity.days.length} days`,
        describe: (entry) => `${shortDay(entry.day)}: ${entry.minutes ? duration(entry.minutes) : 'no study logged'}`,
        monthOf: (day) => shortDay(day).split(' ')[1],
      });
    },
  };
}
