import { api } from '../api.js';
import { html } from '../html.js';
import { percent, duration, shortDay, plural, DIFFICULTY, OUTCOME } from '../format.js';
import { bubbles } from '../ui/bubbles.js';
import { lineChart, columnChart, dataTable } from '../ui/charts.js';

export default async function analytics({ catalog }) {
  const data = await api.get('/analytics');
  const answered = data.byDifficulty.reduce((sum, row) => sum + row.total, 0);
  const total = data.weekly.reduce((sum, week) => sum + week.minutes, 0);
  const history = data.readinessHistory;
  const relevant = data.skills.filter((skill) => skill.weight);
  const categories = Object.entries(catalog.categories).map(([id, name]) => {
    const skills = relevant.filter((skill) => skill.category === id);
    const weight = skills.reduce((sum, skill) => sum + skill.weight, 0);
    return { name, count: skills.length, onTarget: skills.filter((skill) => skill.mastery >= data.target).length, mastery: weight ? skills.reduce((sum, skill) => sum + skill.weight * skill.mastery, 0) / weight : 0 };
  }).filter((entry) => entry.count);
  const attempts = Object.values(data.outcomes).reduce((sum, count) => sum + count, 0);
  const fading = relevant.filter((skill) => skill.peak - skill.mastery >= 0.05).sort((a, b) => (b.peak - b.mastery) - (a.peak - a.mastery)).slice(0, 5);

  return {
    title: 'Analytics',
    view: html`<header class="page-head"><div><h1>Analytics</h1><p>${answered || total ? `${plural(answered, 'question')} answered, and ${duration(total)} of study in the last 12 weeks.` : 'Take an assessment or log practice, and your patterns appear here.'}</p></div></header>
      <div class="halves">
        <section class="block"><div class="block-head"><h2>Study time per week</h2></div><div id="weekly">${dataTable(['Week of', 'Time'], [...data.weekly].reverse().map((week) => [shortDay(week.start), duration(week.minutes)]))}</div></section>
        <section class="block"><div class="block-head"><h2>Readiness</h2></div>${history.length > 1 ? html`<div id="readiness">${dataTable(['Day', 'Readiness'], [...history].reverse().map((entry) => [shortDay(entry.day), percent(entry.score)]))}</div>` : html`<p class="muted">The line starts once you have results from two different days.</p>`}</section>
        <section class="block"><div class="block-head"><h2>Accuracy by difficulty</h2></div><div class="table-wrap"><table><thead><tr><th scope="col">Difficulty</th><th scope="col">Accuracy</th><th scope="col" class="number">Right</th><th scope="col" class="number">Average time</th></tr></thead><tbody>
          ${data.byDifficulty.map((row) => html`<tr><td>${DIFFICULTY[row.difficulty]}</td><td>${bubbles({ value: row.total ? row.correct / row.total : 0, label: row.total ? percent(row.correct / row.total) : 'No answers' })}</td><td class="number">${row.total ? `${row.correct} of ${row.total}` : '–'}</td><td class="number">${row.total ? `${Math.round(row.seconds / row.total)} s` : '–'}</td></tr>`)}</tbody></table></div></section>
        <section class="block"><div class="block-head"><h2>Mastery by subject</h2></div><div class="table-wrap"><table><thead><tr><th scope="col">Subject</th><th scope="col">Mastery</th><th scope="col" class="number">On target</th></tr></thead><tbody>
          ${categories.map((entry) => html`<tr><td>${entry.name}</td><td>${bubbles({ value: entry.mastery, target: data.target, label: percent(entry.mastery) })}</td><td class="number">${entry.onTarget} of ${entry.count}</td></tr>`)}</tbody></table></div></section>
        <section class="block"><div class="block-head"><h2>Practice results</h2></div>${attempts ? html`<div class="table-wrap"><table><tbody>${Object.entries(OUTCOME).map(([id, name]) => html`<tr><td>${name}</td><td>${bubbles({ value: (data.outcomes[id] ?? 0) / attempts, label: percent((data.outcomes[id] ?? 0) / attempts) })}</td><td class="number">${data.outcomes[id] ?? 0}</td></tr>`)}</tbody></table></div>` : html`<p class="muted">Nothing logged yet.</p>`}</section>
        <section class="block"><div class="block-head"><h2>Fading, review soon</h2></div>${fading.length ? html`<ul class="plain-list">${fading.map((skill) => html`<li><a href="/skills/${skill.id}">${skill.name}</a> has dropped from ${percent(skill.peak)} to ${percent(skill.mastery)}</li>`)}</ul>` : html`<p class="muted">Nothing has faded by 5 points or more.</p>`}</section>
      </div>`,
    mount(root) {
      columnChart(root.querySelector('#weekly'), { bars: data.weekly.map((week) => ({ label: shortDay(week.start), value: week.minutes, tip: `Week of ${shortDay(week.start)}: ${duration(week.minutes)}` })), format: (minutes) => `${(minutes / 60).toFixed(1)} h`, summary: `Study time per week, ${duration(total)} in total` });
      const line = root.querySelector('#readiness');
      if (line) lineChart(line, { points: history.map((entry) => ({ x: Date.parse(entry.day), y: entry.score, label: shortDay(entry.day) })), summary: `Readiness is now ${percent(data.readiness)}` });
    },
  };
}
