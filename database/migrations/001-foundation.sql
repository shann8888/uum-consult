CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  institutional_id TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('Student', 'Lecturer')),
  password_hash TEXT NOT NULL
) STRICT;

CREATE TABLE students (
  user_id INTEGER PRIMARY KEY REFERENCES users(id),
  programme TEXT NOT NULL
) STRICT;

CREATE TABLE lecturers (
  user_id INTEGER PRIMARY KEY REFERENCES users(id),
  department TEXT NOT NULL,
  office TEXT NOT NULL
) STRICT;

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
) STRICT;
CREATE INDEX session_expiry ON sessions(expires_at);

CREATE TABLE slots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lecturer_id INTEGER NOT NULL REFERENCES lecturers(user_id),
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL CHECK (ends_at > starts_at),
  mode TEXT NOT NULL,
  location TEXT,
  meeting_link TEXT,
  removed_at TEXT,
  CHECK ((mode = 'Face-to-Face' AND location IS NOT NULL AND meeting_link IS NULL)
      OR (mode = 'Online' AND meeting_link IS NOT NULL AND location IS NULL))
) STRICT;
CREATE INDEX slot_calendar ON slots(lecturer_id, starts_at, ends_at) WHERE removed_at IS NULL;
CREATE INDEX slot_availability ON slots(starts_at, lecturer_id, mode) WHERE removed_at IS NULL;

CREATE TABLE appointments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slot_id INTEGER NOT NULL REFERENCES slots(id),
  student_id INTEGER NOT NULL REFERENCES students(user_id),
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL CHECK (ends_at > starts_at),
  mode TEXT NOT NULL,
  location TEXT,
  meeting_link TEXT,
  topic TEXT NOT NULL,
  notes TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Pending','Approved','Rejected','Completed','Cancelled')),
  reason TEXT,
  created_at TEXT NOT NULL,
  CHECK ((mode = 'Face-to-Face' AND location IS NOT NULL AND meeting_link IS NULL)
      OR (mode = 'Online' AND meeting_link IS NOT NULL AND location IS NULL))
) STRICT;
CREATE UNIQUE INDEX one_reserved_appointment ON appointments(slot_id) WHERE status IN ('Pending','Approved','Completed');
CREATE INDEX appointment_student ON appointments(student_id, starts_at);
CREATE INDEX appointment_slot_history ON appointments(slot_id);

CREATE TABLE appointment_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  appointment_id INTEGER NOT NULL REFERENCES appointments(id),
  actor_id INTEGER NOT NULL REFERENCES users(id),
  previous_status TEXT,
  status TEXT NOT NULL,
  reason TEXT,
  changed_at TEXT NOT NULL
) STRICT;
CREATE INDEX log_appointment ON appointment_logs(appointment_id, id);

CREATE TABLE notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  appointment_id INTEGER NOT NULL REFERENCES appointments(id),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL,
  read_at TEXT
) STRICT;
CREATE INDEX notification_recipient ON notifications(user_id, id DESC);

CREATE TABLE demo_marker (id INTEGER PRIMARY KEY CHECK(id = 1)) STRICT;
