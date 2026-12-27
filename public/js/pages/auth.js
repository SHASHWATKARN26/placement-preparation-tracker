import { api } from '../api.js';
import { html, setHtml } from '../html.js';
import { field, select, handleForm, toast } from '../ui/feedback.js';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const COLUMNS = 12;

/** The name grid of an answer sheet: one bubble filled per letter of the name. */
function nameGrid(name) {
  const letters = name.toUpperCase().replace(/[^A-Z ]/g, '').slice(0, COLUMNS).padEnd(COLUMNS);
  const [left, top, dx, dy] = [40, 82, 34, 19.5];
  return html`<svg viewBox="0 0 460 600" role="img" aria-label="Answer sheet with the name ${name} filled in">
    ${Array.from({ length: 27 }, (_, index) => html`<rect class="sheet-tick" x="0" y="${top + index * dy - 2}" width="13" height="4"/>`)}
    <text class="sheet-title" x="${left - 14}" y="16">Name of candidate</text>
    ${[...letters].map((letter, column) => {
      const x = left + column * dx;
      return html`<rect class="sheet-print" x="${x - 14}" y="28" width="28" height="32"/>
        <text class="sheet-name" x="${x}" y="51">${letter}</text>
        ${[...LETTERS].map((option, row) => {
          const y = top + row * dy;
          return letter === option
            ? html`<circle class="sheet-fill" cx="${x}" cy="${y}" r="8.2"/>`
            : html`<circle class="sheet-print" cx="${x}" cy="${y}" r="7.6"/><text class="sheet-letter" x="${x}" y="${y + 3.4}">${option}</text>`;
        })}`;
    })}</svg>`;
}

const inMonths = (count) => { const date = new Date(); date.setMonth(date.getMonth() + count); return date.toLocaleDateString('en-CA'); };

export default function auth({ catalog, mode, signedIn }) {
  const registering = mode === 'register';
  const login = html`<h1>Know where you stand before placement day</h1>
    <p>Sign in to pick up your assessments, roadmap and applications.</p>
    <form><div class="form-grid">
      ${field('Email', html`<input name="email" type="email" autocomplete="email">`, { wide: true })}
      ${field('Password', html`<input name="password" type="password" autocomplete="current-password">`, { wide: true })}
    </div><div class="form-actions"><button class="button" type="submit">Sign in</button></div></form>
    <p class="switch">New here? <a href="/register">Create an account</a></p>
    ${catalog.sampleAccounts && html`<div class="sample"><p>Want to look around first? Open an account filled with invented data.</p><button class="button quiet" id="sample">Explore with sample data</button></div>`}`;
  const register = html`<h1>Create your account</h1>
    <p>Your role, date and hours decide what the roadmap contains. You can change them later.</p>
    ${catalog.demoServer && html`<p class="notice">This is a demo server. Accounts and data are erased from time to time.</p>`}
    <form><div class="form-grid">
      ${field('Name', html`<input name="name" autocomplete="name" maxlength="80">`)}
      ${field('College', html`<input name="college" autocomplete="organization" maxlength="120">`, { hint: 'Optional' })}
      ${field('Email', html`<input name="email" type="email" autocomplete="email">`)}
      ${field('Password', html`<input name="password" type="password" autocomplete="new-password">`, { hint: 'At least 8 characters' })}
      ${field('Role you want', select('roleId', catalog.roles.map((role) => [role.id, role.name]), 'sde'), { wide: true })}
      ${field('Placements start on', html`<input name="targetDate" type="date" value="${inMonths(3)}">`)}
      ${field('Study hours per week', html`<input name="weeklyHours" type="number" min="2" max="60" value="12">`)}
    </div><div class="form-actions"><button class="button" type="submit">Create account</button></div></form>
    <p class="switch">Already have an account? <a href="/login">Sign in</a></p>`;

  return {
    title: registering ? 'Create account' : 'Sign in',
    view: html`<main class="auth" id="main"><section class="auth-form">
      <span class="brand"><img src="/img/icon.svg" alt="">Placement Preparation Tracker</span>${registering ? register : login}</section>
      <div class="auth-sheet">${nameGrid(registering ? '' : 'Placed')}</div></main>`,
    mount(root) {
      handleForm(root.querySelector('form'), async (values) => signedIn(await api.post(registering ? '/auth/register' : '/auth/login', values)));
      if (registering) {
        const sheet = root.querySelector('.auth-sheet');
        root.querySelector('[name="name"]').addEventListener('input', (event) => setHtml(sheet, nameGrid(event.target.value)));
      }
      root.querySelector('#sample')?.addEventListener('click', async (event) => {
        event.target.disabled = true;
        try { signedIn(await api.post('/auth/sample')); } catch (error) { toast(error.message, { bad: true }); event.target.disabled = false; }
      });
    },
  };
}
