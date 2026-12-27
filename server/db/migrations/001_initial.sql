-- Timestamps are Unix milliseconds. Calendar days are 'YYYY-MM-DD' in the user's time zone.

CREATE TABLE users (
  id            INTEGER PRIMARY KEY,
  name          TEXT    NOT NULL,
  email         TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT    NOT NULL,
  college       TEXT    NOT NULL DEFAULT '',
  role_id       TEXT    NOT NULL,
  target_date   TEXT    NOT NULL,
  weekly_hours  INTEGER NOT NULL CHECK (weekly_hours BETWEEN 2 AND 60),
  is_sample     INTEGER NOT NULL DEFAULT 0,
  created_at    INTEGER NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT    PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_by_user ON sessions(user_id);

CREATE TABLE skill_ratings (
  user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic_id         TEXT    NOT NULL,
  ability          REAL    NOT NULL,
  answered         INTEGER NOT NULL,
  last_assessed_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, topic_id)
) WITHOUT ROWID;

CREATE TABLE rating_history (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic_id    TEXT    NOT NULL,
  mastery     REAL    NOT NULL,
  recorded_at INTEGER NOT NULL
);
CREATE INDEX rating_history_lookup ON rating_history(user_id, topic_id, recorded_at);

CREATE TABLE assessments (
  id          INTEGER PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic_ids   TEXT    NOT NULL,
  length      INTEGER NOT NULL,
  status      TEXT    NOT NULL CHECK (status IN ('active', 'finished')),
  started_at  INTEGER NOT NULL,
  deadline_at INTEGER NOT NULL,
  finished_at INTEGER,
  correct     INTEGER,
  changes     TEXT
);
CREATE INDEX assessments_by_user ON assessments(user_id, started_at);
-- One assessment in progress per user, enforced by the database.
CREATE UNIQUE INDEX one_active_assessment ON assessments(user_id) WHERE status = 'active';

CREATE TABLE assessment_items (
  assessment_id INTEGER NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  position      INTEGER NOT NULL,
  question_id   TEXT    NOT NULL,
  option_order  TEXT    NOT NULL,
  served_at     INTEGER NOT NULL,
  answered_at   INTEGER,
  chosen        INTEGER,
  is_correct    INTEGER,
  PRIMARY KEY (assessment_id, position)
) WITHOUT ROWID;

CREATE TABLE roadmaps (
  id         INTEGER PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  start_day  TEXT    NOT NULL,
  weeks      INTEGER NOT NULL,
  summary    TEXT    NOT NULL,
  is_current INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);
CREATE INDEX roadmaps_by_user ON roadmaps(user_id, is_current);

CREATE TABLE roadmap_tasks (
  id         INTEGER PRIMARY KEY,
  roadmap_id INTEGER NOT NULL REFERENCES roadmaps(id) ON DELETE CASCADE,
  week       INTEGER NOT NULL,
  position   INTEGER NOT NULL,
  topic_id   TEXT,
  kind       TEXT    NOT NULL CHECK (kind IN ('learn', 'practise', 'checkpoint', 'review', 'mock')),
  title      TEXT    NOT NULL,
  minutes    INTEGER NOT NULL,
  done_at    INTEGER
);
CREATE INDEX roadmap_tasks_order ON roadmap_tasks(roadmap_id, week, position);

CREATE TABLE practice_logs (
  id         INTEGER PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic_id   TEXT    NOT NULL,
  title      TEXT    NOT NULL,
  url        TEXT    NOT NULL DEFAULT '',
  difficulty INTEGER NOT NULL CHECK (difficulty BETWEEN 1 AND 3),
  outcome    TEXT    NOT NULL CHECK (outcome IN ('solved', 'hint', 'unsolved')),
  minutes    INTEGER NOT NULL,
  notes      TEXT    NOT NULL DEFAULT '',
  day        TEXT    NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX practice_by_user ON practice_logs(user_id, day);

CREATE TABLE applications (
  id         INTEGER PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company    TEXT    NOT NULL,
  position   TEXT    NOT NULL,
  stage      TEXT    NOT NULL CHECK (stage IN ('wishlist', 'applied', 'test', 'interview', 'offer', 'closed')),
  package    TEXT    NOT NULL DEFAULT '',
  next_step  TEXT    NOT NULL DEFAULT '',
  next_day   TEXT,
  notes      TEXT    NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL
);
CREATE INDEX applications_by_user ON applications(user_id, stage);

CREATE TABLE readiness_snapshots (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day     TEXT    NOT NULL,
  score   REAL    NOT NULL,
  PRIMARY KEY (user_id, day)
) WITHOUT ROWID;
