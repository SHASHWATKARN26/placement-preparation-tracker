import { api } from '../api.js';
import { html } from '../html.js';
import { percent, ago, shortStamp, shortDay, plural, duration, DIFFICULTY, OUTCOME } from '../format.js';
import { bubbles, bubbleKey } from '../ui/bubbles.js';
import { lineChart, dataTable } from '../ui/charts.js';
import { toast } from '../ui/feedback.js';
import { skillLabel } from './dashboard.js';

const CONFIDENCE = { none: 'No answers yet', low: 'Low, few answers so far', medium: 'Medium', high: 'High' };

export default async function skill({ params, catalog, navigate }) {
  const data = await api.get(`/skills/${encodeURIComponent(params.topicId)}`);
  const faded = data.peak - data.mastery >= 0.05;
  return {
    title: data.name,
    view: html`<header class="page-head"><div><h1>${data.name}</h1><p>${catalog.categories[data.category]}</p></div>
        <div class="actions"><button class="button" id="start">Test this topic</button><a class="button quiet" href="/practice">Log practice</a></div></header>
      <div class="columns"><div class="stack">
        <section class="block"><div class="block-head"><h2>${data.answered ? `${percent(data.mastery)} mastery` : 'Not tested yet'}</h2>${bubbleKey(data.target)}</div>
          ${bubbles({ value: data.mastery, peak: data.peak, target: data.target, label: skillLabel(data, data.target) })}
          ${faded && html`<p class="muted">You reached ${percent(data.peak)} when you were last tested. Practise or take a test to bring it back.</p>`}</section>
        <section class="block"><div class="block-head"><h2>Mastery after each assessment</h2></div>
          ${data.history.length > 1 ? html`<div id="history">${dataTable(['Date', 'Mastery'], [...data.history].reverse().map((entry) => [shortStamp(entry.at), percent(entry.mastery)]))}</div>` : html`<p class="muted">Take ${data.history.length ? 'one more assessment' : 'two assessments'} on this topic to see the trend.</p>`}</section>
        <section class="block"><div class="block-head"><h2>Recent practice</h2></div>
          ${data.practice.length === 0 ? html`<p class="muted">Nothing logged for this topic.</p>` : html`<div class="table-wrap"><table><thead><tr><th scope="col">Problem</th><th scope="col">Difficulty</th><th scope="col">Result</th><th scope="col">Day</th></tr></thead><tbody>${data.practice.map((entry) => html`<tr><td>${entry.title}</td><td>${DIFFICULTY[entry.difficulty]}</td><td>${OUTCOME[entry.outcome]}</td><td>${shortDay(entry.day)}</td></tr>`)}</tbody></table></div>`}</section>
      </div><div class="stack">
        <section class="block"><div class="block-head"><h2>Details</h2></div><dl class="facts">
          <dt>Importance</dt><dd>${data.weight ? `${data.weight} out of 5 for your role` : 'Not usually asked for your role'}</dd>
          <dt>Evidence</dt><dd>${plural(data.answered, 'answer')}</dd><dt>Confidence</dt><dd>${CONFIDENCE[data.confidence]}</dd>
          <dt>Last seen</dt><dd>${ago(data.lastSeenAt).replace('Seen ', '')}</dd><dt>From zero</dt><dd>About ${duration(data.hours * 60)}</dd></dl></section>
        <section class="block"><div class="block-head"><h2>What to cover</h2></div><ol class="plain-list">${data.focus.map((area) => html`<li>${area}</li>`)}</ol></section>
        ${data.requires.length > 0 && html`<section class="block"><div class="block-head"><h2>Learn first</h2></div><ul class="plain-list">${data.requires.map((id) => html`<li><a href="/skills/${id}">${catalog.topicById.get(id).name}</a></li>`)}</ul></section>`}
      </div></div>`,
    mount(root) {
      const chart = root.querySelector('#history');
      if (chart) lineChart(chart, { points: data.history.map((entry) => ({ x: entry.at, y: entry.mastery, label: shortStamp(entry.at) })), target: data.target, summary: `Mastery of ${data.name} over ${data.history.length} assessments` });
      root.querySelector('#start').addEventListener('click', async (event) => {
        event.target.disabled = true;
        try { const test = await api.post('/assessments', { topicIds: [data.id], length: 6 }); navigate(`/assessments/${test.id}`); }
        catch (error) { toast(error.message, { bad: true }); event.target.disabled = false; }
      });
    },
  };
}
