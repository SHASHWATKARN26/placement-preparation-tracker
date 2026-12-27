import { html, setHtml } from '../html.js';

export function toast(message, { bad = false } = {}) {
  const element = document.createElement('p');
  element.className = bad ? 'toast bad' : 'toast';
  element.textContent = message;
  document.getElementById('toasts').append(element);
  setTimeout(() => element.remove(), bad ? 7000 : 3500);
}

/** Opens a modal. `setup(dialog)` attaches behaviour; closing removes it from the page. */
export function openDialog(markup, setup) {
  const dialog = document.createElement('dialog');
  setHtml(dialog, markup);
  document.body.append(dialog);
  const heading = dialog.querySelector('h2');
  heading.id = 'dialog-title';
  dialog.setAttribute('aria-labelledby', heading.id);
  dialog.addEventListener('close', () => dialog.remove());
  dialog.addEventListener('click', (event) => { if (event.target.closest('[data-close]')) dialog.close(); });
  setup?.(dialog);
  dialog.showModal();
  return dialog;
}

export function confirmDialog({ title, body, action }) {
  return new Promise((resolve) => {
    const dialog = openDialog(html`<h2>${title}</h2><p>${body}</p>
      <div class="form-actions"><button class="button danger" data-yes>${action}</button><button class="button quiet" data-close>Cancel</button></div>`);
    dialog.querySelector('[data-yes]').addEventListener('click', () => { resolve(true); dialog.close(); });
    dialog.addEventListener('close', () => resolve(false));
  });
}

/** Submits a form as an object, blocks double submits and shows field errors in place. */
export function handleForm(form, submit) {
  const status = document.createElement('p');
  status.className = 'form-error';
  status.setAttribute('role', 'alert');
  form.querySelector('.form-actions').before(status);
  form.noValidate = true;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('[type="submit"]');
    if (button.disabled) return;
    button.disabled = true;
    status.textContent = '';
    for (const old of form.querySelectorAll('.error')) old.remove();
    for (const input of form.querySelectorAll('[aria-invalid]')) {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
    try {
      await submit(Object.fromEntries(new FormData(form)));
    } catch (error) {
      status.textContent = error.message;
      let first = null;
      for (const [name, message] of Object.entries(error.fields ?? {})) {
        const input = form.elements.namedItem(name);
        if (!input?.closest) continue;
        const note = document.createElement('span');
        note.className = 'error';
        note.id = `error-${name}`;
        note.textContent = message;
        input.setAttribute('aria-invalid', 'true');
        input.setAttribute('aria-describedby', note.id);
        input.closest('.field').append(note);
        first ??= input;
      }
      first?.focus();
    } finally {
      button.disabled = false;
    }
  });
}

export const field = (label, control, { hint, wide } = {}) =>
  html`<label class="field${wide ? ' wide' : ''}"><span>${label}</span>${control}${hint && html`<span class="hint">${hint}</span>`}</label>`;

/** options: [[value, label]] */
export const select = (name, options, chosen, attributes = html``) =>
  html`<select name="${name}" ${attributes}>${options.map(([value, label]) =>
    html`<option value="${value}" ${String(value) === String(chosen) && html`selected`}>${label}</option>`)}</select>`;
