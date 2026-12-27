import { html } from '../html.js';

const RADIUS = 6;
const STEP = 16;

/**
 * Ten answer-sheet bubbles. Dark ink is mastery now, pale ink is what has faded since
 * the topic was last seen, and the tick below marks the target.
 */
export function bubbles({ value, peak = value, target, label }) {
  const filled = Math.round(value * 10);
  const known = Math.max(filled, Math.round(peak * 10));
  const width = STEP * 10;
  const mark = target ? target * width : null;
  return html`<svg class="bubbles" width="${width}" height="20" viewBox="0 0 ${width} 20" role="img" aria-label="${label}">
    ${Array.from({ length: 10 }, (_, index) => {
      const kind = index < filled ? 'full' : index < known ? 'faded' : 'empty';
      return html`<circle class="${kind}" cx="${index * STEP + STEP / 2}" cy="8" r="${kind === 'empty' ? RADIUS - 0.6 : RADIUS}"/>`;
    })}
    ${mark && html`<line class="mark" x1="${mark}" x2="${mark}" y1="13" y2="20"/>`}
  </svg>`;
}

export const progressBubbles = (done, total) => bubbles({ value: total ? done / total : 0, label: `${done} of ${total} done` });

export const bubbleKey = (target) => html`<p class="key">
  <span><svg class="bubbles" width="12" height="12"><circle class="full" cx="6" cy="6" r="6"/></svg>Mastery now</span>
  <span><svg class="bubbles" width="12" height="12"><circle class="faded" cx="6" cy="6" r="6"/></svg>Faded, needs review</span>
  <span><svg class="bubbles" width="4" height="12"><line class="mark" x1="2" x2="2" y1="1" y2="11"/></svg>Target ${Math.round(target * 100)}%</span>
</p>`;
