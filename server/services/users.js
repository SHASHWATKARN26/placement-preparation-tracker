import { HttpError } from '../lib/errors.js';
import { hashPassword, verifyPassword, newToken, hashToken } from '../lib/security.js';
import { DAY_MS } from '../lib/dates.js';

export function createUserService({ db, clock, config }) {
  const publicUser = (row) => ({
    id: row.id, name: row.name, email: row.email, college: row.college, roleId: row.role_id,
    targetDate: row.target_date, weeklyHours: row.weekly_hours, isSample: Boolean(row.is_sample),
  });

  function insert({ name, email, passwordHash, college, roleId, targetDate, weeklyHours, isSample = false }) {
    if (db.get('SELECT 1 FROM users WHERE email = ?', email)) {
      throw new HttpError(422, 'Check the highlighted fields.', { email: 'This email already has an account. Sign in instead.' });
    }
    const { lastInsertRowid } = db.run(
      `INSERT INTO users (name, email, password_hash, college, role_id, target_date, weekly_hours, is_sample, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      name, email, passwordHash, college, roleId, targetDate, weeklyHours, isSample ? 1 : 0, clock.now(),
    );
    return Number(lastInsertRowid);
  }

  // Verified against when the email is unknown, so both cases take the same time.
  const decoyHash = hashPassword(newToken());

  return {
    insert,
    async register({ password, ...details }) {
      return insert({ ...details, passwordHash: await hashPassword(password) });
    },
    async authenticate(email, password) {
      const row = db.get('SELECT id, password_hash FROM users WHERE email = ?', email);
      const valid = await verifyPassword(password, row?.password_hash ?? (await decoyHash));
      if (!row || !valid) throw new HttpError(401, 'That email and password do not match. Check both and try again.');
      return row.id;
    },
    get: (id) => publicUser(db.get('SELECT * FROM users WHERE id = ?', id)),
    update(id, changes) {
      const columns = { name: 'name', college: 'college', roleId: 'role_id', targetDate: 'target_date', weeklyHours: 'weekly_hours' };
      for (const [key, value] of Object.entries(changes)) db.run(`UPDATE users SET ${columns[key]} = ? WHERE id = ?`, value, id);
      return this.get(id);
    },
    async changePassword(id, currentPassword, nextPassword, keepToken) {
      const row = db.get('SELECT password_hash FROM users WHERE id = ?', id);
      if (!(await verifyPassword(currentPassword, row.password_hash))) {
        throw new HttpError(422, 'Check the highlighted fields.', { currentPassword: 'This is not your current password.' });
      }
      db.run('UPDATE users SET password_hash = ? WHERE id = ?', await hashPassword(nextPassword), id);
      db.run('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?', id, hashToken(keepToken));
    },
    remove: (id) => db.run('DELETE FROM users WHERE id = ?', id),

    startSession(userId) {
      const token = newToken();
      db.run('DELETE FROM sessions WHERE expires_at <= ?', clock.now());
      db.run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', hashToken(token), userId, clock.now() + config.sessionDays * DAY_MS);
      return token;
    },
    userForSession(token) {
      if (!token) return null;
      const row = db.get(
        'SELECT users.* FROM sessions JOIN users ON users.id = sessions.user_id WHERE token_hash = ? AND expires_at > ?',
        hashToken(token), clock.now(),
      );
      return row ? publicUser(row) : null;
    },
    endSession: (token) => token && db.run('DELETE FROM sessions WHERE token_hash = ?', hashToken(token)),
    /** Sample accounts are disposable: they go after a day. */
    removeOldSamples: () => db.run('DELETE FROM users WHERE is_sample = 1 AND id NOT IN (SELECT user_id FROM sessions WHERE expires_at > ?)', clock.now() + (config.sessionDays - 1) * DAY_MS),
  };
}
