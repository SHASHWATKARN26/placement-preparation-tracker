import { api } from '../api.js';
import { html } from '../html.js';
import { field, select, handleForm, confirmDialog, toast } from '../ui/feedback.js';

const readTheme = () => { try { return localStorage.getItem('theme') ?? 'system'; } catch { return 'system'; } };

export default async function settings({ user, catalog, setUser, refresh, navigate }) {
  return {
    title: 'Settings',
    view: html`<header class="page-head"><div><h1>Settings</h1></div></header><div class="halves">
      <section class="block"><div class="block-head"><h2>Your goal</h2></div><form id="profile"><div class="form-grid">
        ${field('Name', html`<input name="name" value="${user.name}" maxlength="80" autocomplete="name">`)}${field('College', html`<input name="college" value="${user.college}" maxlength="120">`)}
        ${field('Role you want', select('roleId', catalog.roles.map((role) => [role.id, role.name]), user.roleId), { wide: true, hint: 'Changes which topics count and how much' })}
        ${field('Placements start on', html`<input name="targetDate" type="date" value="${user.targetDate}">`)}${field('Study hours per week', html`<input name="weeklyHours" type="number" min="2" max="60" value="${user.weeklyHours}">`)}
      </div><div class="form-actions"><button class="button" type="submit">Save changes</button></div></form></section>
      <div class="stack">
        <section class="block"><div class="block-head"><h2>Appearance</h2></div>${field('Theme', select('theme', [['system', 'Same as this device'], ['light', 'Light'], ['dark', 'Dark']], readTheme(), html`id="theme"`))}</section>
        ${!user.isSample && html`<section class="block"><div class="block-head"><h2>Password</h2></div><form id="password"><div class="form-grid">
          ${field('Current password', html`<input name="currentPassword" type="password" autocomplete="current-password">`)}${field('New password', html`<input name="newPassword" type="password" autocomplete="new-password">`, { hint: 'At least 8 characters' })}
          </div><div class="form-actions"><button class="button quiet" type="submit">Change password</button><span class="muted small">Other devices will be signed out</span></div></form></section>`}
        <section class="block"><div class="block-head"><h2>Your data</h2></div><p class="muted">Download everything as JSON, or delete the account and all its records.</p><div class="form-actions"><button class="button quiet" id="export">Download my data</button><button class="button danger" id="delete">Delete account</button></div></section>
      </div></div>`,
    mount(root) {
      handleForm(root.querySelector('#profile'), async (values) => {
        const next = await api.patch('/me', values);
        const planChanged = ['roleId', 'targetDate', 'weeklyHours'].some((key) => next[key] !== user[key]);
        setUser(next);
        toast(planChanged ? 'Changes saved. Rebuild your roadmap to use them.' : 'Changes saved');
        refresh();
      });
      const password = root.querySelector('#password');
      if (password) handleForm(password, async (values) => { await api.post('/me/password', values); password.reset(); toast('Password changed'); });
      root.querySelector('#theme').addEventListener('change', (event) => {
        const { value } = event.target;
        if (value === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = value;
        try { if (value === 'system') localStorage.removeItem('theme'); else localStorage.setItem('theme', value); } catch { /* applies to this visit only */ }
      });
      root.querySelector('#export').addEventListener('click', async () => {
        try {
          const url = URL.createObjectURL(new Blob([JSON.stringify(await api.get('/me/export'), null, 2)], { type: 'application/json' }));
          Object.assign(document.createElement('a'), { href: url, download: 'placement-tracker-data.json' }).click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (error) { toast(error.message, { bad: true }); }
      });
      root.querySelector('#delete').addEventListener('click', async () => {
        if (!(await confirmDialog({ title: 'Delete your account?', body: 'Your results, roadmap, practice log and applications are erased. This cannot be undone.', action: 'Delete account' }))) return;
        try { await api.delete('/me'); setUser(null); navigate('/login'); toast('Account deleted'); } catch (error) { toast(error.message, { bad: true }); }
      });
    },
  };
}
