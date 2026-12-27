import { api } from '../api.js';
import { html, setHtml } from '../html.js';
import { percent, plural, duration, DIFFICULTY } from '../format.js';
import { bubbles } from '../ui/bubbles.js';
import { confirmDialog, toast } from '../ui/feedback.js';

const LETTERS = 'ABCD';

export default async function assessment({ params, catalog, refresh }) {
  const data = await api.get(`/assessments/${encodeURIComponent(params.id)}`);
  return data.status === 'active' ? exam(data, refresh) : result(data, catalog);
}

const question = (test) => html`<p class="muted">Question ${test.current.position} of ${test.length}, ${test.current.topicName}</p>
  <form><fieldset class="fieldset"><legend><h1 id="prompt" tabindex="-1">${test.current.prompt}</h1></legend>
    ${test.current.code && html`<pre class="code"><code>${test.current.code}</code></pre>`}
    ${test.current.options.map((option, index) => html`<label class="option"><input class="visually-hidden" type="radio" name="option" value="${index}"><span class="letter" aria-hidden="true">${LETTERS[index]}</span><span>${option}</span></label>`)}
  </fieldset><div class="form-actions"><button class="button" type="submit" disabled>${test.current.position === test.length ? 'Submit and see results' : 'Next question'}</button>
  <button class="link-button" type="button" data-skip>I don’t know this one</button></div></form>`;

function exam(first, refresh) {
  let test = first;
  const skew = first.serverNow - Date.now();
  const track = () => Array.from({ length: test.length }, (_, index) => html`<span class="${index + 1 < test.current.position ? 'done' : index + 1 === test.current.position ? 'now' : ''}"></span>`);
  return {
    title: 'Assessment',
    view: html`<div class="exam"><div class="exam-head"><div class="exam-track" aria-hidden="true">${track()}</div><span class="timer" role="timer"></span></div>
      <div id="question">${question(test)}</div><p class="stack-top small"><button class="link-button" id="end">End the assessment now</button></p></div>`,
    mount(root) {
      let busy = false;
      const timer = root.querySelector('.timer');

      const send = async (path, body) => {
        if (busy) return;
        busy = true;
        try {
          test = await api.post(`/assessments/${test.id}/${path}`, body);
          if (test.status === 'finished') { refresh(); scrollTo(0, 0); return; }
          setHtml(root.querySelector('.exam-track'), track());
          setHtml(root.querySelector('#question'), question(test));
          root.querySelector('#prompt').focus();
        } catch (error) { toast(error.message, { bad: true }); }
        busy = false;
      };
      const tick = () => {
        const left = Math.max(0, Math.round((test.deadlineAt - Date.now() - skew) / 1000));
        timer.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
        timer.classList.toggle('low', left < 60);
        if (left === 0) { clearInterval(clock); send('finish'); }
      };
      const clock = setInterval(tick, 1000);
      tick();

      root.addEventListener('change', () => { root.querySelector('[type="submit"]').disabled = false; });
      root.addEventListener('submit', (event) => {
        event.preventDefault();
        const chosen = new FormData(event.target).get('option');
        if (chosen !== null) send('answers', { position: test.current.position, option: Number(chosen) });
      });
      root.addEventListener('click', async (event) => {
        if (event.target.closest('[data-skip]')) send('answers', { position: test.current.position, option: null });
        if (event.target.closest('#end') && await confirmDialog({ title: 'End this assessment?', body: 'Answers so far will be scored. Questions you have not reached count as not answered and do not affect your mastery.', action: 'End assessment' })) send('finish');
      });
      // A to D or 1 to 4 choose an option.
      const keys = (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog')) return;
        const index = 'abcd'.includes(event.key.toLowerCase()) ? 'abcd'.indexOf(event.key.toLowerCase()) : '1234'.indexOf(event.key);
        if (index >= 0 && event.key.length === 1) root.querySelectorAll('[name="option"]')[index]?.click();
      };
      document.addEventListener('keydown', keys);
      return () => { clearInterval(clock); document.removeEventListener('keydown', keys); };
    },
  };
}

function result(data, catalog) {
  const share = data.correct / data.length;
  const reached = data.items.filter((item) => item.seconds !== null);
  const wrong = reached.filter((item) => !item.correct);
  const weakest = [...data.changes].sort((a, b) => a.correct / a.total - b.correct / b.total)[0];
  const minutes = Math.max(1, (data.finishedAt - data.startedAt) / 60000);
  const change = (entry) => {
    if (entry.before === null) return html`<span>First result</span>`;
    const points = Math.round((entry.after - entry.before) * 100);
    return points === 0 ? html`<span>No change</span>` : html`<span class="verdict ${points > 0 ? 'good' : 'bad'}">${points > 0 ? 'Up' : 'Down'} ${plural(Math.abs(points), 'point')}</span>`;
  };
  return {
    title: 'Result',
    view: html`<header class="page-head"><div><h1>You got ${data.correct} of ${data.length} right</h1><p>${percent(share)} in ${duration(minutes)}.
        ${wrong.length > 0 && weakest ? `${catalog.topicById.get(weakest.topicId).name} needs the most work.` : reached.length === data.length ? 'No wrong answers this time.' : ''}
        ${reached.length < data.length ? `${plural(data.length - reached.length, 'question was', 'questions were')} not answered.` : ''}</p></div>
        <div class="actions"><a class="button" href="/roadmap">Update your roadmap</a><a class="button quiet" href="/assessments">Take another</a></div></header>
      ${data.changes.length > 0 && html`<section class="block"><div class="block-head"><h2>What changed</h2></div>${data.changes.map((entry) => html`<div class="change"><span><a href="/skills/${entry.topicId}">${catalog.topicById.get(entry.topicId).name}</a><br><span class="muted small">${entry.correct} of ${entry.total} right, mastery ${percent(entry.after)}</span></span>
        ${bubbles({ value: entry.after, label: `${percent(entry.after)} mastery` })}${change(entry)}</div>`)}</section>`}
      <section class="block stack-top"><div class="block-head"><h2>Review your answers</h2>${wrong.length > 0 && html`<span class="muted">Wrong answers are open</span>`}</div>
        ${data.items.map((item) => html`<details class="review" ${item.seconds !== null && !item.correct && html`open`}><summary><span class="muted">${item.position}</span><span>${item.prompt}</span>
          ${item.seconds === null ? html`<span class="verdict">Not answered</span>` : item.correct ? html`<span class="verdict good">✓ Right</span>` : html`<span class="verdict bad">✗ ${item.chosenIndex === null ? 'Skipped' : 'Wrong'}</span>`}</summary>
          <div class="review-body">${item.code && html`<pre class="code"><code>${item.code}</code></pre>`}<ul>${item.options.map((option, index) => html`<li class="${index === item.answerIndex ? 'answer' : index === item.chosenIndex ? 'wrong' : ''}">${LETTERS[index]}. ${option}${index === item.answerIndex ? html`<small>Correct answer</small>` : ''}${index === item.chosenIndex ? html`<small>Your answer</small>` : ''}</li>`)}</ul>
          <p class="why">${item.explanation}</p><p class="muted small">${catalog.topicById.get(item.topicId).name}, ${DIFFICULTY[item.difficulty].toLowerCase()}${item.seconds !== null ? `, ${plural(item.seconds, 'second')}` : ''}</p></div></details>`)}</section>`,
  };
}
