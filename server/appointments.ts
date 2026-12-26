import type { DatabaseSync } from 'node:sqlite';
import { SLOT_UNAVAILABLE, type Activity, type Appointment, type Decision, type Mode, type Notification, type Profile, type Status } from '../shared/contracts.js';
import { atomic } from './db.js';
import { conflict, HttpError, missing } from './errors.js';

const liveReservation = "status IN ('Pending','Approved','Completed')";
const rows = `SELECT a.id, a.slot_id AS slotId, student.name AS student, lecturer.name AS lecturer,
  a.topic, a.notes, a.starts_at AS startsAt, a.ends_at AS endsAt, a.created_at AS createdAt,
  a.status, a.reason, a.mode`;
const joins = `FROM appointments a JOIN slots s ON s.id = a.slot_id
  JOIN users student ON student.id = a.student_id JOIN users lecturer ON lecturer.id = s.lecturer_id`;

type SlotRow = { lecturer_id: number; starts_at: string; ends_at: string; mode: Mode; location: string | null; meeting_link: string | null };
type DecisionRow = { student_id: number; lecturer_id: number; starts_at: string; ends_at: string; topic: string; status: Status };

function notify(db: DatabaseSync, user: number, appointment: number, title: string, message: string, at: string) {
  db.prepare(`INSERT INTO notifications (user_id, appointment_id, title, message, created_at)
    VALUES (?, ?, ?, ?, ?)`).run(user, appointment, title, message, at);
}

function log(db: DatabaseSync, appointment: number, actor: number, previous: Status | null, status: Status, at: string, reason: string | null = null) {
  db.prepare(`INSERT INTO appointment_logs (appointment_id, actor_id, previous_status, status, reason, changed_at)
    VALUES (?, ?, ?, ?, ?, ?)`).run(appointment, actor, previous, status, reason, at);
}

function ownerClause(profile: Profile) {
  return profile.role === 'Student' ? 'a.student_id' : 's.lecturer_id';
}

export function listAppointments(db: DatabaseSync, profile: Profile) {
  const details = profile.role === 'Student'
    ? `CASE WHEN a.status = 'Approved' THEN a.location END AS location,
       CASE WHEN a.status = 'Approved' THEN a.meeting_link END AS meetingLink`
    : 'student.institutional_id AS studentCode, a.location, a.meeting_link AS meetingLink';
  return db.prepare(`${rows}, ${details} ${joins} WHERE ${ownerClause(profile)} = ? ORDER BY a.starts_at, a.id`)
    .all(profile.id) as unknown as Appointment[];
}

export function book(db: DatabaseSync, student: number, input: { slotId: number; topic: string; notes: string }) {
  return atomic(db, () => {
    const now = new Date().toISOString();
    const slot = db.prepare(`SELECT lecturer_id, starts_at, ends_at, mode, location, meeting_link FROM slots
      WHERE id = ? AND starts_at > ? AND removed_at IS NULL AND NOT EXISTS (
        SELECT 1 FROM appointments WHERE slot_id = slots.id AND ${liveReservation})`)
      .get(input.slotId, now) as SlotRow | undefined;
    if (!slot) throw conflict(SLOT_UNAVAILABLE);
    // D4 Modification 2: one student cannot hold two active consultations that overlap, even with different lecturers.
    const clash = db.prepare(`SELECT a.topic, lecturer.name AS lecturer ${joins}
      WHERE a.student_id = ? AND a.status IN ('Pending','Approved') AND a.starts_at < ? AND a.ends_at > ?
      ORDER BY a.starts_at, a.id LIMIT 1`).get(student, slot.ends_at, slot.starts_at) as { topic: string; lecturer: string } | undefined;
    if (clash) throw conflict(`You already have "${clash.topic}" with ${clash.lecturer} at this time. Please choose a time that does not overlap.`);
    const id = Number(db.prepare(`INSERT INTO appointments (slot_id, student_id, starts_at, ends_at,
      mode, location, meeting_link, topic, notes, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?)`)
      .run(input.slotId, student, slot.starts_at, slot.ends_at, slot.mode, slot.location, slot.meeting_link,
        input.topic, input.notes, now).lastInsertRowid);
    log(db, id, student, null, 'Pending', now);
    notify(db, slot.lecturer_id, id, 'New consultation request', input.topic, now);
    notify(db, student, id, 'Consultation request submitted', input.topic, now);
    return id;
  });
}

const allowed: Partial<Record<Status, readonly Status[]>> = {
  Pending: ['Approved', 'Rejected', 'Cancelled'],
  Approved: ['Completed', 'Cancelled'],
};

/** D4 Modification 1: tell the user what happened instead of a general "no longer available". */
const alreadyDone: Record<Status, string> = {
  Pending: 'This request is still waiting for a decision.',
  Approved: 'This request was already approved by the lecturer.',
  Rejected: 'This request was already rejected by the lecturer.',
  Completed: 'This consultation was already marked as completed.',
  Cancelled: 'This request was already cancelled by the student.',
};

export function transition(db: DatabaseSync, profile: Profile, id: number, decision: Decision) {
  return atomic(db, () => {
    if ((profile.role === 'Student') !== (decision.status === 'Cancelled')) throw new HttpError(403, 'This action is unavailable for your role.');
    const appt = db.prepare(`SELECT a.student_id, s.lecturer_id, a.starts_at, a.ends_at, a.topic, a.status ${joins}
      WHERE a.id = ? AND ${ownerClause(profile)} = ?`).get(id, profile.id) as DecisionRow | undefined;
    if (!appt) throw missing();
    if (!allowed[appt.status]?.includes(decision.status)) {
      throw new HttpError(409, alreadyDone[appt.status], { currentStatus: appt.status });
    }
    const at = new Date().toISOString();
    if ((decision.status === 'Approved' || decision.status === 'Cancelled') && appt.starts_at <= at) {
      throw conflict('This consultation has already started.');
    }
    if (decision.status === 'Completed' && appt.ends_at > at) {
      throw conflict('A consultation can be completed after its scheduled end time.');
    }
    const reason = decision.status === 'Rejected' ? decision.reason : null;
    db.prepare('UPDATE appointments SET status=?, reason=? WHERE id=?').run(decision.status, reason, id);
    log(db, id, profile.id, appt.status, decision.status, at, reason);
    const recipient = decision.status === 'Cancelled' ? appt.lecturer_id : appt.student_id;
    notify(db, recipient, id, `Consultation ${decision.status.toLowerCase()}`, appt.topic, at);
    return decision.status;
  });
}

export function activity(db: DatabaseSync, profile: Profile, id: number) {
  if (!db.prepare(`SELECT a.id ${joins} WHERE a.id = ? AND ${ownerClause(profile)} = ?`).get(id, profile.id)) throw missing();
  return db.prepare(`SELECT log.id, u.name AS actor, log.previous_status AS previousStatus, log.status,
    log.changed_at AS at, log.reason FROM appointment_logs log JOIN users u ON u.id = log.actor_id
    WHERE log.appointment_id = ? ORDER BY log.id`).all(id) as unknown as Activity[];
}

export function notifications(db: DatabaseSync, user: number) {
  return db.prepare(`SELECT id, appointment_id AS appointmentId, title, message, created_at AS at, read_at AS readAt
    FROM notifications WHERE user_id = ? ORDER BY id DESC`).all(user) as unknown as Notification[];
}

export function markNotification(db: DatabaseSync, user: number, id?: number) {
  const now = new Date().toISOString();
  if (id === undefined) {
    db.prepare('UPDATE notifications SET read_at=? WHERE user_id=? AND read_at IS NULL').run(now, user);
    return;
  }
  if (!db.prepare('UPDATE notifications SET read_at=COALESCE(read_at, ?) WHERE user_id=? AND id=?').run(now, user, id).changes) throw missing();
}
