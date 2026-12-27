import { api } from '../api.js';
import { html } from '../html.js';
import { duration } from '../format.js';
import { toast } from './feedback.js';

export const taskList = (tasks, catalog) => html`<ul>${tasks.map((task) => html`<li><label class="task">
  <input type="checkbox" data-task="${task.id}" ${task.doneAt && html`checked`}>
  <span><span class="title">${task.title}</span>${task.topicId && ['learn', 'practise'].includes(task.kind) && html`<br><span class="muted small">${catalog.topicById.get(task.topicId).name}</span>`}</span>
  <span class="minutes">${duration(task.minutes)}</span></label></li>`)}</ul>`;

/** Saves a tick, and takes it back if the server refuses. */
export function mountTasks(root, onChange) {
  root.addEventListener('change', async (event) => {
    const box = event.target.closest('[data-task]');
    if (!box) return;
    onChange?.(box);
    try {
      await api.patch(`/roadmap/tasks/${box.dataset.task}`, { done: box.checked });
    } catch (error) {
      box.checked = !box.checked;
      onChange?.(box);
      toast(error.message, { bad: true });
    }
  });
}
