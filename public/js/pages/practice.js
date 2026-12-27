import { api } from '../api.js';
import { html, setHtml } from '../html.js';
import { duration, shortDay, plural, localToday, DIFFICULTY, OUTCOME } from '../format.js';
import { openDialog, confirmDialog, handleForm, field, select, toast } from '../ui/feedback.js';

export default async function practice({ catalog, refresh }) {
  const { entries } = await api.get('/practice');
  const topics = catalog.topics.map((topic) => [topic.id, topic.name]);
  const minutes = entries.reduce((sum, entry) => sum + entry.minutes, 0);
  const rows = (list) => (list.length === 0 ? html`<p class="muted">No entries match these filters.</p>` : html`<div class="table-wrap"><table>
    <thead><tr><th scope="col">Problem</th><th scope="col">Topic</th><th scope="col">Difficulty</th><th scope="col">Result</th><th scope="col" class="number">Time</th><th scope="col">Day</th><th scope="col"><span class="visually-hidden">Actions</span></th></tr></thead>
    <tbody>${list.map((entry) => html`<tr><td>${entry.url ? html`<a href="${entry.url}" target="_blank" rel="noopener noreferrer">${entry.title}</a>` : entry.title}${entry.notes && html`<br><span class="muted small">${entry.notes}</span>`}</td>
      <td>${catalog.topicById.get(entry.topicId).name}</td><td>${DIFFICULTY[entry.difficulty]}</td><td>${OUTCOME[entry.outcome]}</td><td class="number">${duration(entry.minutes)}</td><td>${shortDay(entry.day)}</td>
      <td><button class="link-button small" data-delete="${entry.id}" aria-label="Delete ${entry.title}">Delete</button></td></tr>`)}</tbody></table></div>`);

  const openForm = () => openDialog(html`<h2>Log practice</h2><form><div class="form-grid">
      ${field('Problem or task', html`<input name="title" maxlength="160" autofocus>`, { wide: true })}
      ${field('Topic', select('topicId', topics, 'arrays'))}${field('Difficulty', select('difficulty', Object.entries(DIFFICULTY), 2))}
      ${field('Result', select('outcome', Object.entries(OUTCOME), 'solved'))}${field('Minutes spent', html`<input name="minutes" type="number" min="1" max="600" value="30">`)}
      ${field('Day', html`<input name="day" type="date" value="${localToday()}" max="${localToday()}">`)}${field('Link', html`<input name="url" type="url" placeholder="https://">`, { hint: 'Optional' })}
      ${field('Notes', html`<textarea name="notes" maxlength="1000"></textarea>`, { hint: 'What tripped you up, or the idea that solved it', wide: true })}
    </div><div class="form-actions"><button class="button" type="submit">Log practice</button><button class="button quiet" type="button" data-close>Cancel</button></div></form>`, (dialog) => {
    handleForm(dialog.querySelector('form'), async (values) => { await api.post('/practice', values); dialog.close(); toast('Practice logged'); refresh(); });
  });

  return {
    title: 'Practice log',
    view: html`<header class="page-head"><div><h1>Practice log</h1><p>${entries.length ? `${plural(entries.length, 'entry', 'entries')}, ${duration(minutes)} in total. Practising a topic also stops its mastery from fading.` : 'Record the problems you solve anywhere. Practising a topic also stops its mastery from fading.'}</p></div>
        <div class="actions"><button class="button" id="log">Log practice</button></div></header>
      ${entries.length === 0 ? html`<div class="empty-state"><h2>Nothing logged yet</h2><p>Start with the last problem you worked on, solved or not.</p></div>` : html`
      <form class="filters" role="search"><input class="grow" type="search" name="text" placeholder="Search problems and notes" aria-label="Search problems and notes">
        ${select('topic', [['', 'All topics'], ...topics.filter(([id]) => entries.some((entry) => entry.topicId === id))], '', html`aria-label="Topic"`)}${select('outcome', [['', 'All results'], ...Object.entries(OUTCOME)], '', html`aria-label="Result"`)}</form>
      <div id="rows">${rows(entries)}</div>`}`,
    mount(root) {
      root.querySelector('#log').addEventListener('click', openForm);
      const filters = root.querySelector('.filters');
      filters?.addEventListener('submit', (event) => event.preventDefault());
      filters?.addEventListener('input', () => {
        const { text, topic, outcome } = Object.fromEntries(new FormData(filters));
        const query = text.trim().toLowerCase();
        setHtml(root.querySelector('#rows'), rows(entries.filter((entry) => (!topic || entry.topicId === topic) && (!outcome || entry.outcome === outcome) && `${entry.title} ${entry.notes}`.toLowerCase().includes(query))));
      });
      root.addEventListener('click', async (event) => {
        const button = event.target.closest('[data-delete]');
        if (!button || !(await confirmDialog({ title: 'Delete this entry?', body: 'Its time also leaves your study totals. This cannot be undone.', action: 'Delete entry' }))) return;
        try { await api.delete(`/practice/${button.dataset.delete}`); toast('Entry deleted'); refresh(); } catch (error) { toast(error.message, { bad: true }); }
      });
    },
  };
}
