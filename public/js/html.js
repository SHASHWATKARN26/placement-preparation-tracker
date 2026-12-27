/** A string that is already safe to insert as markup. */
class Markup {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}
const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = (value) => String(value).replace(/[&<>"']/g, (character) => ENTITIES[character]);

function render(value) {
  if (value === null || value === undefined || value === false || value === true) return '';
  if (value instanceof Markup) return value.value;
  if (Array.isArray(value)) return value.map(render).join('');
  return escape(value);
}

/** Template tag: every interpolated value is escaped unless it came from html`` itself. */
export const html = (strings, ...values) =>
  new Markup(strings.reduce((out, part, index) => out + part + (index < values.length ? render(values[index]) : ''), ''));

export const setHtml = (element, markup) => { element.innerHTML = render(markup); };
