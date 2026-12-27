import { notFound } from '../lib/errors.js';

/** Practice log and company applications: plain records that belong to one user. */
export function createJournalService({ db, clock }) {
  const practiceColumns = 'id, topic_id AS topicId, title, url, difficulty, outcome, minutes, notes, day';
  const applicationColumns = 'id, company, position, stage, package, next_step AS nextStep, next_day AS nextDay, notes, updated_at AS updatedAt';
  const fields = {
    company: 'company', position: 'position', stage: 'stage', package: 'package', nextStep: 'next_step', nextDay: 'next_day', notes: 'notes',
  };
  const application = (userId, id) => {
    const row = db.get(`SELECT ${applicationColumns} FROM applications WHERE id = ? AND user_id = ?`, id, userId);
    if (!row) throw notFound('This application');
    return row;
  };

  return {
    listPractice: (userId) => db.all(`SELECT ${practiceColumns} FROM practice_logs WHERE user_id = ? ORDER BY day DESC, id DESC`, userId),
    addPractice(userId, entry) {
      const { lastInsertRowid } = db.run(
        `INSERT INTO practice_logs (user_id, topic_id, title, url, difficulty, outcome, minutes, notes, day, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        userId, entry.topicId, entry.title, entry.url, entry.difficulty, entry.outcome, entry.minutes, entry.notes, entry.day, clock.now(),
      );
      return db.get(`SELECT ${practiceColumns} FROM practice_logs WHERE id = ?`, lastInsertRowid);
    },
    removePractice(userId, id) {
      if (db.run('DELETE FROM practice_logs WHERE id = ? AND user_id = ?', id, userId).changes === 0) throw notFound('This entry');
    },

    listApplications: (userId) => db.all(`SELECT ${applicationColumns} FROM applications WHERE user_id = ? ORDER BY next_day IS NULL, next_day, updated_at DESC`, userId),
    addApplication(userId, entry) {
      const { lastInsertRowid } = db.run(
        'INSERT INTO applications (user_id, company, position, stage, package, next_step, next_day, notes, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        userId, entry.company, entry.position, entry.stage, entry.package, entry.nextStep, entry.nextDay, entry.notes, clock.now(),
      );
      return application(userId, lastInsertRowid);
    },
    updateApplication(userId, id, changes) {
      application(userId, id);
      for (const [key, value] of Object.entries(changes)) db.run(`UPDATE applications SET ${fields[key]} = ? WHERE id = ?`, value, id);
      db.run('UPDATE applications SET updated_at = ? WHERE id = ?', clock.now(), id);
      return application(userId, id);
    },
    removeApplication(userId, id) {
      if (db.run('DELETE FROM applications WHERE id = ? AND user_id = ?', id, userId).changes === 0) throw notFound('This application');
    },
  };
}
