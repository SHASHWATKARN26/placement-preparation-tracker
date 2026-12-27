import { api } from '../api.js';
import { html } from '../html.js';
import { shortDay, plural, STAGES } from '../format.js';
import { openDialog, confirmDialog, handleForm, field, select, toast } from '../ui/feedback.js';

export default async function applications({ refresh }) {
  const { applications: list } = await api.get('/applications');
  const open = list.filter((entry) => !['closed', 'offer', 'wishlist'].includes(entry.stage)).length;
  const offers = list.filter((entry) => entry.stage === 'offer').length;

  const openForm = (entry) => openDialog(html`<h2>${entry ? entry.company : 'Add a company'}</h2><form><div class="form-grid">
      ${field('Company', html`<input name="company" maxlength="100" value="${entry?.company ?? ''}">`)}${field('Role', html`<input name="position" maxlength="100" value="${entry?.position ?? ''}">`)}
      ${field('Stage', select('stage', Object.entries(STAGES), entry?.stage ?? 'wishlist'))}${field('Package', html`<input name="package" maxlength="60" value="${entry?.package ?? ''}" placeholder="12 LPA">`, { hint: 'Optional' })}
      ${field('Next step', html`<input name="nextStep" maxlength="120" value="${entry?.nextStep ?? ''}" placeholder="Online test">`, { hint: 'Optional' })}${field('Date of next step', html`<input name="nextDay" type="date" value="${entry?.nextDay ?? ''}">`, { hint: 'Optional' })}
      ${field('Notes', html`<textarea name="notes" maxlength="1000">${entry?.notes ?? ''}</textarea>`, { hint: 'Rounds, questions asked, people to follow up with', wide: true })}
    </div><div class="form-actions"><button class="button" type="submit">${entry ? 'Save changes' : 'Add company'}</button><button class="button quiet" type="button" data-close>Cancel</button>${entry && html`<button class="link-button" type="button" id="remove">Delete</button>`}</div></form>`, (dialog) => {
    handleForm(dialog.querySelector('form'), async (values) => {
      await (entry ? api.patch(`/applications/${entry.id}`, values) : api.post('/applications', values));
      dialog.close(); toast(entry ? 'Changes saved' : 'Company added'); refresh();
    });
    dialog.querySelector('#remove')?.addEventListener('click', async () => {
      if (!(await confirmDialog({ title: `Delete ${entry.company}?`, body: 'The application and its notes are removed. This cannot be undone.', action: 'Delete application' }))) return;
      try { await api.delete(`/applications/${entry.id}`); dialog.close(); toast('Application deleted'); refresh(); } catch (error) { toast(error.message, { bad: true }); }
    });
  });

  return {
    title: 'Applications',
    view: html`<header class="page-head"><div><h1>Applications</h1><p>${list.length ? `${plural(open, 'application')} in progress and ${plural(offers, 'offer')}. Drag a company to another stage, or open it to edit.` : 'Follow every company from first notice to offer.'}</p></div>
        <div class="actions"><button class="button" id="add">Add a company</button></div></header>
      <div class="board">${Object.entries(STAGES).map(([stage, name]) => {
        const cards = list.filter((entry) => entry.stage === stage);
        return html`<section class="lane" data-stage="${stage}"><h2>${name}<span>${cards.length}</span></h2>${cards.map((entry) => html`<button class="company" draggable="true" data-id="${entry.id}"><strong>${entry.company}</strong><span>${entry.position}</span>${entry.package && html`<span>${entry.package}</span>`}
          ${(entry.nextStep || entry.nextDay) && html`<span class="next">${[entry.nextDay && shortDay(entry.nextDay), entry.nextStep].filter(Boolean).join(': ')}</span>`}</button>`)}</section>`;
      })}</div>`,
    mount(root) {
      let dragged = null;
      root.querySelector('#add').addEventListener('click', () => openForm(null));
      root.addEventListener('click', (event) => {
        const card = event.target.closest('[data-id]');
        if (card) openForm(list.find((entry) => entry.id === Number(card.dataset.id)));
      });
      root.addEventListener('dragstart', (event) => {
        dragged = event.target.closest('[data-id]');
        if (!dragged) return;
        dragged.classList.add('dragging');
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', dragged.dataset.id);
      });
      const clear = () => { for (const lane of root.querySelectorAll('.over')) lane.classList.remove('over'); };
      root.addEventListener('dragend', () => { dragged?.classList.remove('dragging'); dragged = null; clear(); });
      root.addEventListener('dragover', (event) => {
        const lane = event.target.closest('[data-stage]');
        if (!lane || !dragged) return;
        event.preventDefault();
        if (!lane.classList.contains('over')) { clear(); lane.classList.add('over'); }
      });
      root.addEventListener('drop', async (event) => {
        const lane = event.target.closest('[data-stage]');
        if (!lane || !dragged) return;
        event.preventDefault();
        const card = dragged;
        if (card.parentElement === lane) return;
        try { await api.patch(`/applications/${card.dataset.id}`, { stage: lane.dataset.stage }); toast(`Moved to ${STAGES[lane.dataset.stage]}`); refresh(); }
        catch (error) { toast(error.message, { bad: true }); }
      });
    },
  };
}
