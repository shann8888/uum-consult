import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { searchForm, type Lecturer, type Slot, type SlotInput } from '../shared/contracts.js';
import { localDate, shiftDay, toUtc } from '../shared/time.js';
import { atomic } from './db.js';
import { badInput, conflict, missing } from './errors.js';

const baseSelect = `SELECT s.id, s.lecturer_id AS lecturerId, u.name AS lecturer, l.department,
  s.starts_at AS startsAt, s.ends_at AS endsAt, s.mode`;
const slotJoin = `FROM slots s JOIN lecturers l ON l.user_id = s.lecturer_id JOIN users u ON u.id = l.user_id`;
const reserved = `status IN ('Pending','Approved','Completed')`;

export function listLecturers(db: DatabaseSync) {
  return db.prepare(`SELECT l.user_id AS id, u.name, l.department, l.office
    FROM lecturers l JOIN users u ON u.id = l.user_id ORDER BY u.name`).all() as unknown as Lecturer[];
}

export function availableSlots(db: DatabaseSync, filter: z.infer<typeof searchForm>) {
  const clauses = ['s.removed_at IS NULL', 's.starts_at > ?', `NOT EXISTS (
    SELECT 1 FROM appointments WHERE slot_id = s.id AND ${reserved})`];
  const parameters: Array<string | number> = [new Date().toISOString()];
  if (filter.lecturer) { clauses.push('s.lecturer_id = ?'); parameters.push(filter.lecturer); }
  if (filter.mode) { clauses.push('s.mode = ?'); parameters.push(filter.mode); }
  // D4 Modification 4: "date" alone is one day. With "until" it becomes a range of days, and "until" alone starts today.
  const from = filter.date ?? (filter.until ? localDate() : undefined);
  if (from) {
    clauses.push('s.starts_at >= ? AND s.starts_at < ?');
    parameters.push(toUtc(from, '00:00'), toUtc(shiftDay(filter.until ?? from, 1), '00:00'));
  }
  return db.prepare(`${baseSelect} ${slotJoin} WHERE ${clauses.join(' AND ')} ORDER BY s.starts_at, s.id`)
    .all(...parameters) as unknown as Slot[];
}

export function lecturerSlots(db: DatabaseSync, lecturer: number) {
  return db.prepare(`${baseSelect}, s.location, s.meeting_link AS meetingLink,
    COALESCE((SELECT status FROM appointments WHERE slot_id = s.id AND ${reserved}),
      CASE WHEN s.starts_at <= ? THEN 'Past' ELSE 'Available' END) AS state
    ${slotJoin} WHERE s.lecturer_id = ? AND s.removed_at IS NULL ORDER BY s.starts_at, s.id`)
    .all(new Date().toISOString(), lecturer) as unknown as Slot[];
}

function editableSlot(db: DatabaseSync, lecturer: number, id: number) {
  const slot = db.prepare('SELECT starts_at FROM slots WHERE lecturer_id = ? AND id = ? AND removed_at IS NULL')
    .get(lecturer, id) as { starts_at: string } | undefined;
  if (!slot) throw missing();
  if (slot.starts_at <= new Date().toISOString() ||
      db.prepare(`SELECT 1 FROM appointments WHERE slot_id = ? AND ${reserved}`).get(id)) {
    throw conflict('Only future slots without an active booking can be changed.');
  }
}

export function saveSlot(db: DatabaseSync, lecturer: number, input: SlotInput, id?: number) {
  const start = toUtc(input.date, input.start);
  const end = toUtc(input.date, input.end);
  return atomic(db, () => {
    if (id !== undefined) editableSlot(db, lecturer, id);
    if (start <= new Date().toISOString()) throw badInput('Choose a consultation time in the future.');
    const overlap = db.prepare(`SELECT 1 FROM slots WHERE lecturer_id = ? AND removed_at IS NULL
      AND starts_at < ? AND ends_at > ? AND id <> ?`).get(lecturer, end, start, id ?? 0);
    if (overlap) throw conflict('This time overlaps another slot in your schedule.');
    const location = input.mode === 'Face-to-Face' ? input.location : null;
    const link = input.mode === 'Online' ? input.meetingLink : null;
    if (id !== undefined) {
      db.prepare('UPDATE slots SET starts_at=?, ends_at=?, mode=?, location=?, meeting_link=? WHERE id=?')
        .run(start, end, input.mode, location, link, id);
      return id;
    }
    return Number(db.prepare(`INSERT INTO slots (lecturer_id, starts_at, ends_at, mode, location, meeting_link)
      VALUES (?, ?, ?, ?, ?, ?)`).run(lecturer, start, end, input.mode, location, link).lastInsertRowid);
  });
}

export function removeSlot(db: DatabaseSync, lecturer: number, id: number) {
  atomic(db, () => {
    editableSlot(db, lecturer, id);
    db.prepare('UPDATE slots SET removed_at=? WHERE id=?').run(new Date().toISOString(), id);
  });
}
