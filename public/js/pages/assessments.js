import { api } from '../api.js';
import { html } from '../html.js';
import { plural, shortStamp, duration } from '../format.js';
import { field, select, toast } from '../ui/feedback.js';

export default async function assessments({ catalog, user, navigate }) {
  const [{ assessments: list }, overview] = await Promise.all([api.get('/assessments'), api.get('/skills')]);
  const active = list.find((entry) => entry.status === 'active');
  const finished = list.filter((entry) => entry.status === 'finished');
  const role = catalog.roles.find((entry) => entry.id === user.roleId);
  // Suggest the topics where a test helps most: important for the role and furthest below target.
  const suggested = new Set(overview.skills.filter((skill) => skill.weight).sort((a, b) =>
    b.weight * (overview.target - b.mastery) - a.weight * (overview.target - a.mastery)).slice(0, 3).map((skill) => skill.id));
  const names = (ids) => ids.map((id) => catalog.topicById.get(id).name).join(', ');

  return {
    title: 'Assessments',
    view: html`<header class="page-head"><div><h1>Assessments</h1><p>Each question is chosen from your answers so far, so the test settles at your level. You get 75 seconds per question on average, and answers are explained at the end.</p></div></header>
      ${active ? html`<div class="empty-state"><h2>You have an assessment in progress</h2><p>${names(active.topicIds)}. The clock keeps running while you are away.</p><a class="button" href="/assessments/${active.id}">Resume assessment</a></div>` : html`
      <section class="block"><div class="block-head"><h2>New assessment</h2><span class="muted">Your three most useful topics are already selected</span></div>
        <form id="new"><div class="topic-picker">${Object.entries(catalog.categories).map(([id, name]) => {
          const topics = catalog.topics.filter((topic) => topic.category === id);
          const relevant = [...topics].sort((a, b) => role.topicIds.includes(b.id) - role.topicIds.includes(a.id));
          return html`<fieldset class="fieldset"><legend>${name}</legend>${relevant.map((topic) => html`<label class="choice"><input type="checkbox" name="topic" value="${topic.id}" ${suggested.has(topic.id) && html`checked`}>${topic.name}</label>`)}</fieldset>`;
        })}</div>
        <div class="start-bar"><p id="summary" aria-live="polite"></p>${field('Questions', select('length', [[5, '5'], [10, '10'], [15, '15'], [20, '20'], [30, '30']], 10))}<button class="button" type="submit">Start assessment</button></div></form></section>`}
      <section class="block stack-top"><div class="block-head"><h2>Past assessments</h2></div>
        ${finished.length === 0 ? html`<p class="muted">Your results will be listed here.</p>` : html`<div class="table-wrap"><table><thead><tr><th scope="col">Topics</th><th scope="col">Date</th><th scope="col">Time taken</th><th scope="col" class="number">Score</th></tr></thead><tbody>${finished.map((entry) => html`<tr><td><a href="/assessments/${entry.id}">${names(entry.topicIds)}</a></td><td>${shortStamp(entry.finishedAt)}</td><td>${duration(Math.max(1, (entry.finishedAt - entry.startedAt) / 60000))}</td><td class="number">${entry.correct} of ${entry.length}</td></tr>`)}</tbody></table></div>`}</section>`,
    mount(root) {
      const form = root.querySelector('#new');
      if (!form) return;
      const chosen = () => new FormData(form).getAll('topic');
      const update = () => {
        const count = chosen().length;
        const length = Math.min(Number(form.elements.namedItem('length').value), count * 6);
        form.querySelector('[type="submit"]').disabled = count === 0;
        root.querySelector('#summary').textContent = count === 0 ? 'Choose at least one topic.'
          : `${plural(count, 'topic')}, ${plural(length, 'question')}, up to ${duration(length * 1.25)}.${length < Number(form.elements.namedItem('length').value) ? ' Add topics for a longer test.' : ''}`;
      };
      form.addEventListener('change', update);
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const button = form.querySelector('[type="submit"]');
        button.disabled = true;
        try { const test = await api.post('/assessments', { topicIds: chosen(), length: Number(form.elements.namedItem('length').value) }); navigate(`/assessments/${test.id}`); }
        catch (error) { toast(error.message, { bad: true }); button.disabled = false; }
      });
      update();
    },
  };
}
