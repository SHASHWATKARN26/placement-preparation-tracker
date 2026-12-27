import { HttpError } from './errors.js';

/**
 * Minimal schema validation. A schema maps field names to rules; a rule takes the
 * raw value and returns the clean one, or throws a message for the form to show.
 */
export function parse(schema, input, { partial = false } = {}) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'Send a JSON object.');
  }
  const output = {};
  const fields = {};
  for (const [name, rule] of Object.entries(schema)) {
    if (partial && input[name] === undefined) continue;
    try {
      output[name] = rule(input[name]);
    } catch (message) {
      if (typeof message !== 'string') throw message;
      fields[name] = message;
    }
  }
  if (Object.keys(fields).length > 0) throw new HttpError(422, 'Check the highlighted fields.', fields);
  return output;
}

export const text = ({ min = 0, max = 200, label = 'This' } = {}) => (value) => {
  const clean = typeof value === 'string' ? value.trim() : value === undefined || value === null ? '' : null;
  if (clean === null) throw `${label} must be text.`;
  if (clean.length < min) throw min === 1 ? `${label} is required.` : `${label} needs at least ${min} characters.`;
  if (clean.length > max) throw `${label} can have at most ${max} characters.`;
  return clean;
};

/** Passwords are never trimmed: spaces are legitimate characters. */
export const password = (value) => {
  if (typeof value !== 'string' || value.length < 8) throw 'Use at least 8 characters.';
  if (value.length > 128) throw 'Use at most 128 characters.';
  return value;
};

export const email = (value) => {
  const clean = text({ max: 254 })(value).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw 'Enter an email address such as name@example.com.';
  return clean;
};

export const integer = ({ min, max }) => (value) => {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (!Number.isInteger(number) || number < min || number > max) throw `Enter a whole number from ${min} to ${max}.`;
  return number;
};

export const oneOf = (options) => (value) => {
  if (!options.includes(value)) throw 'Choose one of the listed options.';
  return value;
};

export const day = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw 'Enter a date.';
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw 'Enter a real date.';
  return value;
};

/** Only http(s) links are stored, so a saved link can never run script. */
export const link = (value) => {
  const clean = text({ max: 500 })(value);
  if (!clean) return '';
  let parsed;
  try { parsed = new URL(clean); } catch { throw 'Enter a full link starting with https://'; }
  if (!['http:', 'https:'].includes(parsed.protocol)) throw 'Enter a full link starting with https://';
  return clean;
};

export const optional = (rule) => (value) => (value === undefined || value === null || value === '' ? null : rule(value));
