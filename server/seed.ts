import type { DatabaseSync } from 'node:sqlite';
import type { Mode, Status } from '../shared/contracts.js';
import { localDate, shiftDay, toUtc } from '../shared/time.js';
import { hashPassword } from './auth.js';
import { atomic } from './db.js';

export const demoPassword = 'UUM-Demo-2026!';
export const demoUsers = [
  { id: 1, name: 'Aina Rahman', email: 'aina@student.example', code: 'DEMO-S101', role: 'Student' },
  { id: 2, name: 'Daniel Tan', email: 'daniel@student.example', code: 'DEMO-S102', role: 'Student' },
  { id: 3, name: 'Dr Mira Iskandar', email: 'mira@lecturer.example', code: 'DEMO-L201', role: 'Lecturer' },
  { id: 4, name: 'Dr Rafiq Noor', email: 'rafiq@lecturer.example', code: 'DEMO-L202', role: 'Lecturer' },
  { id: 5, name: 'Dr Nadia Karim', email: 'nadia@lecturer.example', code: 'DEMO-L203', role: 'Lecturer' },
] as const;

export function seedDemo(db: DatabaseSync, reset = false) {
  atomic(db, () => {
    const isDemo = db.prepare('SELECT 1 FROM demo_marker WHERE id = 1').get();
    if (reset && !isDemo) throw new Error('Reset requires an existing database marked as a demo.');
    if (!isDemo && db.prepare('SELECT 1 FROM users LIMIT 1').get()) throw new Error('The database already contains non-demo users.');
    if (isDemo && !reset) return;
    if (reset) db.exec('DELETE FROM notifications; DELETE FROM appointment_logs; DELETE FROM appointments; DELETE FROM slots; DELETE FROM sessions; DELETE FROM lecturers; DELETE FROM students; DELETE FROM users;');
    db.prepare('INSERT OR IGNORE INTO demo_marker VALUES (1)').run();
    for (const profile of demoUsers) {
      db.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?, ?)').run(profile.id, profile.email, profile.name, profile.code, profile.role, hashPassword(demoPassword));
      if (profile.role === 'Student') db.prepare('INSERT INTO students VALUES (?, ?)').run(profile.id, 'BSc Information Technology');
    }
    const departments = ['Software Engineering', 'Information Systems', 'Data Science'];
    departments.forEach((department, index) => db.prepare('INSERT INTO lecturers VALUES (?, ?, ?)').run(index + 3, department, `Demo Academic Block · Room 20${index + 1}`));
    const today = localDate();
    const slot = (lecturer: number, offset: number, start: string, end: string, mode: Mode) => {
      const date = shiftDay(today, offset);
      const venue = mode === 'Face-to-Face' ? `Demo Academic Block, Room 20${lecturer - 2}` : null;
      const link = mode === 'Online' ? 'https://example.com/consultation-demo' : null;
      const startUtc = toUtc(date, start);
      const endUtc = toUtc(date, end);
      const id = Number(db.prepare(`INSERT INTO slots (lecturer_id, starts_at, ends_at, mode, location, meeting_link)
        VALUES (?, ?, ?, ?, ?, ?)`).run(lecturer, startUtc, endUtc, mode, venue, link).lastInsertRowid);
      return { id, startUtc, endUtc, mode, venue, link };
    };
    const appt = (s: ReturnType<typeof slot>, student: number, status: Status, topic: string, lecturer: number) => {
      const at = toUtc(shiftDay(today, -8), '10:00');
      const id = Number(db.prepare(`INSERT INTO appointments (slot_id, student_id, starts_at, ends_at, mode, location,
        meeting_link, topic, notes, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        s.id, student, s.startUtc, s.endUtc, s.mode, s.venue, s.link, topic, 'I will bring my draft and a short list of questions.', status, at,
      ).lastInsertRowid);
      const log = db.prepare(`INSERT INTO appointment_logs
        (appointment_id, actor_id, previous_status, status, changed_at) VALUES (?, ?, ?, ?, ?)`);
      log.run(id, student, null, 'Pending', at);
      if (status === 'Approved' || status === 'Completed') log.run(id, lecturer, 'Pending', 'Approved', toUtc(shiftDay(today, -7), '12:00'));
      if (status === 'Completed') log.run(id, lecturer, 'Approved', 'Completed', s.endUtc);
      db.prepare(`INSERT INTO notifications (user_id, appointment_id, title, message, created_at)
        VALUES (?, ?, ?, ?, ?)`).run(status === 'Pending' ? lecturer : student, id,
          status === 'Pending' ? 'New consultation request' : `Consultation ${status.toLowerCase()}`, topic,
          status === 'Completed' ? s.endUtc : toUtc(shiftDay(today, -1), '12:00'));
    };
    appt(slot(3, 2, '10:00', '10:30', 'Face-to-Face'), 1, 'Approved', 'Project proposal feedback', 3);
    appt(slot(4, 4, '14:00', '14:30', 'Online'), 1, 'Pending', 'Database schema review', 4);
    appt(slot(3, -4, '11:00', '11:30', 'Online'), 1, 'Completed', 'Software requirements walkthrough', 3);
    appt(slot(3, 3, '11:00', '11:30', 'Online'), 2, 'Pending', 'Research methods and project scope', 3);
    appt(slot(3, -2, '15:00', '15:30', 'Face-to-Face'), 2, 'Approved', 'Interface prototype feedback', 3);
    slot(3, 1, '09:00', '09:30', 'Online');
    slot(4, 1, '14:00', '14:45', 'Face-to-Face');
    slot(5, 2, '13:00', '13:30', 'Online');
    slot(3, 4, '10:00', '10:45', 'Face-to-Face');
    slot(5, 6, '15:00', '15:30', 'Face-to-Face');
    slot(4, 7, '10:30', '11:00', 'Online');
  });
}
