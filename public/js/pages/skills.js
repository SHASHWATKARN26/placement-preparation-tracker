import { api } from '../api.js';
import { html } from '../html.js';
import { percent, ago } from '../format.js';
import { bubbles, bubbleKey } from '../ui/bubbles.js';
import { skillLabel } from './dashboard.js';

export default async function skills({ catalog, user }) {
  const data = await api.get('/skills');
  const role = catalog.roles.find((entry) => entry.id === user.roleId);
  const row = (skill) => html`<a class="skill-row detailed" href="/skills/${skill.id}"><span>${skill.name}</span>
    ${bubbles({ value: skill.mastery, peak: skill.peak, target: skill.weight ? data.target : null, label: skillLabel(skill, data.target) })}
    <span class="percent">${skill.answered ? percent(skill.mastery) : html`<span class="muted">–</span>`}</span><span class="muted small seen">${ago(skill.lastSeenAt)}</span></a>`;
  const extra = data.skills.filter((skill) => !skill.weight);
  return {
    title: 'Skills',
    view: html`<header class="page-head"><div><h1>Skills</h1><p>Mastery is the chance that you could answer an interview-level question on the topic today. It rises with assessments and fades slowly when you leave a topic alone.</p></div></header>
      ${bubbleKey(data.target)}
      <div class="stack stack-top">${Object.entries(catalog.categories).map(([id, name]) => {
        const group = data.skills.filter((skill) => skill.category === id && skill.weight).sort((a, b) => b.weight - a.weight);
        return group.length > 0 && html`<section class="block"><div class="block-head"><h2>${name}</h2></div>${group.map(row)}</section>`;
      })}
      ${extra.length > 0 && html`<section class="block"><div class="block-head"><h2>Not usually asked for ${role.name.toLowerCase()} roles</h2></div>${extra.map(row)}</section>`}</div>`,
  };
}
