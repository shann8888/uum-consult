import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../server/app.js';
import { openDatabase } from '../server/db.js';
import { seedDemo, demoPassword, demoUsers } from '../server/seed.js';
import { SLOT_UNAVAILABLE, type Appointment, type Slot } from '../shared/contracts.js';
import { localDate, shiftDay } from '../shared/time.js';

let db: DatabaseSync;
let app: ReturnType<typeof createApp>;
let demoHashes: unknown[];
const testDate = () => shiftDay(localDate(), 30);
const online = () => ({ date: testDate(), start: '10:00', end: '10:45', mode: 'Online', meetingLink: 'https://example.com/online' });
const face = () => ({ date: testDate(), start: '14:00', end: '14:30', mode: 'Face-to-Face', location: 'Demo Block B, Room 12' });
const submission = (slotId: number) => ({ slotId, topic: 'Review requirements', notes: 'Bring a draft.' });

beforeAll(() => {
  const fixture = openDatabase(':memory:');
  seedDemo(fixture);
  demoHashes = fixture.prepare('SELECT * FROM users ORDER BY id').all().map((row) => row.password_hash);
  fixture.close();
});
beforeEach(() => {
  db = openDatabase(':memory:');
  for (const [index, row] of demoUsers.entries()) {
    db.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?, ?)').run(row.id, row.email, row.name, row.code, row.role, String(demoHashes[index]));
    if (row.role === 'Student') db.prepare('INSERT INTO students VALUES (?, ?)').run(row.id, 'Demo programme');
    else db.prepare('INSERT INTO lecturers VALUES (?, ?, ?)').run(row.id, 'Software Engineering', 'Demo Block');
  }
  app = createApp(db);
});
afterEach(() => {
  vi.restoreAllMocks();
  db.close();
});
afterAll(() => { demoHashes = []; });

async function signedIn(index: number) {
  const client = request.agent(app);
  const response = await client.post('/api/auth/login').send({ email: demoUsers[index].email, password: demoPassword });
  expect(response.status).toBe(200);
  return client;
}
async function makeSlot(client: Awaited<ReturnType<typeof signedIn>>, input: ReturnType<typeof online> | ReturnType<typeof face> = online()) {
  const response = await client.post('/api/lecturer/slots').send(input);
  expect(response.status, JSON.stringify(response.body)).toBe(201);
  return response.body.id as number;
}
const hasId = (items: Slot[], id: number) => items.some((item) => item.id === id);

describe('D3 authentication and permissions', () => {
  it('AUTH-01 signs in both roles with a protected cookie and signs out', async () => {
    const lecturer = await signedIn(2);
    const student = request.agent(app);
    const result = await student.post('/api/auth/login').send({ email: demoUsers[0].email, password: demoPassword });
    expect(result.body).toMatchObject({ role: 'Student' });
    expect(result.headers['set-cookie'][0]).toMatch(/HttpOnly.*SameSite=Lax/);
    expect((await lecturer.get('/api/auth/me')).body.role).toBe('Lecturer');
    expect(JSON.stringify(result.body)).not.toContain('password');
    expect((await student.post('/api/auth/logout').send({})).status).toBe(204);
    expect((await student.get('/api/appointments')).status).toBe(401);
  });

  it('AUTH-02 rejects invalid credentials and rate limits repeated failures', async () => {
    const client = request(app);
    for (let i = 0; i < 12; i++) {
      const result = await client.post('/api/auth/login').send({ email: 'unknown@example.test', password: 'invalid' });
      expect(result.status).toBe(401);
      expect(result.body.error).toBe('Email or password is incorrect.');
    }
    expect((await client.post('/api/auth/login').send({ email: demoUsers[0].email, password: 'wrong' })).status).toBe(429);
  });

  it('AUTH-03 rejects anonymous access, role misuse, expired sessions and foreign origins', async () => {
    const student = await signedIn(0);
    expect((await request(app).get('/api/appointments')).status).toBe(401);
    expect((await student.get('/api/lecturer/slots')).status).toBe(403);
    expect((await student.post('/api/appointments').set('Origin', 'https://other.example').send(submission(1))).status).toBe(403);
    db.prepare("UPDATE sessions SET expires_at = '2000-01-01T00:00:00.000Z'").run();
    expect((await student.get('/api/appointments')).status).toBe(401);
  });

  it('AUTH-04 issues a Secure cookie when HTTPS cookie mode is enabled', async () => {
    const result = await request(createApp(db, { secure: true })).post('/api/auth/login').send({ email: demoUsers[0].email, password: demoPassword });
    expect(result.headers['set-cookie'][0]).toMatch(/; Secure(?:;|$)/);
  });
});

describe('D3 scheduling, search and appointment lifecycle', () => {
  it('SLOT-01 creates both modes, filters by lecturer/date/type and keeps pre-approval details private', async () => {
    const lecturer = await signedIn(2);
    const student = await signedIn(0);
    const id = await makeSlot(lecturer, face());
    await makeSlot(lecturer);
    const list = await student.get('/api/slots').query({ lecturer: 3, date: testDate(), mode: 'Face-to-Face' });
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0]).toMatchObject({ id, mode: 'Face-to-Face' });
    expect(list.body[0]).not.toHaveProperty('location');
    expect((await student.get('/api/slots').query({ date: shiftDay(testDate(), 1) })).body).toEqual([]);
    const result = await student.post('/api/appointments').send(submission(id));
    await lecturer.patch(`/api/appointments/${result.body.id}/status`).send({ status: 'Approved' }).expect(200);
    expect((await student.get('/api/appointments')).body[0].location).toBe(face().location);
  });

  it('SLOT-02 rejects invalid times, past slots, invalid modes and missing or irrelevant details', async () => {
    const lecturer = await signedIn(2);
    for (const invalid of [
      { ...online(), end: '09:00' }, { ...online(), date: shiftDay(localDate(), -1) },
      { ...online(), date: '2026-02-30' }, { ...online(), mode: 'Telephone' },
      { ...online(), meetingLink: undefined }, { ...online(), meetingLink: 'mailto:help@example.com' },
      { ...face(), location: '' }, { ...face(), meetingLink: 'https://example.com/' },
    ]) expect((await lecturer.post('/api/lecturer/slots').send(invalid)).status).toBe(400);
  });

  it('SLOT-03 prevents overlaps and edits by other lecturers, and removes unused slots', async () => {
    const lecturer = await signedIn(2);
    const other = await signedIn(3);
    const student = await signedIn(0);
    const id = await makeSlot(lecturer);
    expect((await lecturer.post('/api/lecturer/slots').send({ ...online(), start: '10:30', end: '11:30' })).status).toBe(409);
    await makeSlot(lecturer, { ...online(), start: '10:45', end: '11:30' });
    await makeSlot(other);
    expect((await other.patch(`/api/lecturer/slots/${id}`).send(online())).status).toBe(404);
    expect((await other.delete(`/api/lecturer/slots/${id}`).send({})).status).toBe(404);
    expect((await lecturer.delete(`/api/lecturer/slots/${id}`).send({})).status).toBe(204);
    expect(hasId((await student.get('/api/slots')).body, id)).toBe(false);
  });

  it('BOOK-01 creates a Pending request, exposes approved details to its owners and writes a timeline/inbox', async () => {
    const student = await signedIn(0);
    const otherStudent = await signedIn(1);
    const lecturer = await signedIn(2);
    const otherLecturer = await signedIn(3);
    const slotId = await makeSlot(lecturer);
    const response = await student.post('/api/appointments').send(submission(slotId));
    expect(response.status).toBe(201);
    const { id } = response.body as { id: number };
    const location = `/api/appointments/${id}`;
    expect((await student.get('/api/appointments')).body[0]).toMatchObject({ id, status: 'Pending', meetingLink: null });
    expect((await otherStudent.get('/api/appointments')).body).toEqual([]);
    expect((await otherLecturer.get(`${location}/activity`)).status).toBe(404);
    expect((await otherStudent.get(`${location}/activity`)).status).toBe(404);
    expect((await otherStudent.patch(`${location}/status`).send({ status: 'Cancelled' })).status).toBe(404);
    expect((await otherLecturer.patch(`${location}/status`).send({ status: 'Approved' })).status).toBe(404);
    expect((await student.patch(`${location}/status`).send({ status: 'Approved' })).status).toBe(403);
    expect((await lecturer.patch(`/api/lecturer/slots/${slotId}`).send(online())).status).toBe(409);
    expect((await lecturer.delete(`/api/lecturer/slots/${slotId}`).send({})).status).toBe(409);
    expect((await lecturer.patch(`${location}/status`).send({ status: 'Approved' })).status).toBe(200);
    expect((await student.get('/api/appointments')).body[0]).toMatchObject({ id, status: 'Approved', meetingLink: online().meetingLink });
    expect((await student.get(`${location}/activity`)).body.map((row: { status: string }) => row.status)).toEqual(['Pending', 'Approved']);
    const alerts = (await student.get('/api/notifications')).body as { id: number; title: string; readAt?: string }[];
    expect(alerts.map((row) => row.title)).toContain('Consultation approved');
    expect((await otherStudent.patch(`/api/notifications/${alerts[0].id}/read`).send({})).status).toBe(404);
    expect((await student.patch('/api/notifications/read').send({})).status).toBe(204);
    expect((await student.get('/api/notifications')).body[0].readAt).toBeTruthy();
  });

  it('BOOK-02 concurrent authenticated requests reserve exactly one appointment', async () => {
    const student = await signedIn(0);
    const another = await signedIn(1);
    const lecturer = await signedIn(2);
    const id = await makeSlot(lecturer);

    const responses = await Promise.all([student, another].map((client) => client.post('/api/appointments').send(submission(id))));
    expect(responses.map((result) => result.status).sort()).toEqual([201, 409]);
    expect(responses.find((response) => response.status === 409)?.body.error).toBe(SLOT_UNAVAILABLE);
    expect((await lecturer.get('/api/appointments')).body).toHaveLength(1);
    expect(() => db.exec(`INSERT INTO appointments (slot_id, student_id, starts_at, ends_at, mode, location, meeting_link,
      topic, notes, status, created_at) SELECT slot_id, 3 - student_id, starts_at, ends_at, mode, location, meeting_link,
      topic, notes, 'Approved', created_at FROM appointments`)).toThrow('UNIQUE constraint');
  });

  it('BOOK-03 releases Pending and Approved cancellations and keeps immutable history through an edit', async () => {
    const lecturer = await signedIn(2);
    const student = await signedIn(0);
    const id = await makeSlot(lecturer);
    for (const approved of [false, true]) {
      const result = await student.post('/api/appointments').send(submission(id));
      const endpoint = `/api/appointments/${result.body.id}/status`;
      if (approved) expect((await lecturer.patch(endpoint).send({ status: 'Approved' })).status).toBe(200);
      expect((await student.patch(endpoint).send({ status: 'Cancelled' })).status).toBe(200);
      expect((await student.patch(endpoint).send({ status: 'Cancelled' })).status).toBe(409);
      expect(hasId((await student.get('/api/slots')).body, id)).toBe(true);
    }
    expect((await lecturer.patch(`/api/lecturer/slots/${id}`).send(face())).status).toBe(200);
    expect((await student.get('/api/appointments')).body.every((row: Appointment) => row.mode === 'Online' && row.status === 'Cancelled')).toBe(true);
    expect((await student.get('/api/slots')).body[0].mode).toBe('Face-to-Face');
  });

  it('BOOK-04 requires a rejection reason, releases the slot and blocks invalid transitions', async () => {
    const lecturer = await signedIn(2);
    const student = await signedIn(0);
    const slot = await makeSlot(lecturer);
    const result = await student.post('/api/appointments').send(submission(slot));
    const endpoint = `/api/appointments/${result.body.id}/status`;
    expect((await lecturer.patch(endpoint).send({ status: 'Completed' })).status).toBe(409);
    expect((await lecturer.patch(endpoint).send({ status: 'Rejected' })).status).toBe(400);
    expect((await lecturer.patch(endpoint).send({ status: 'Rejected', reason: 'Please include the assignment details.' })).status).toBe(200);
    expect((await lecturer.patch(endpoint).send({ status: 'Approved' })).status).toBe(409);
    expect((await student.get('/api/appointments')).body[0]).toMatchObject({ status: 'Rejected', reason: 'Please include the assignment details.' });
    expect(hasId((await student.get('/api/slots')).body, slot)).toBe(true);
  });

  it('BOOK-05 completes only after the end, and prohibits past and completed slots from rebooking', async () => {
    const lecturer = await signedIn(2);
    const student = await signedIn(0);
    const slot = await makeSlot(lecturer);
    const result = await student.post('/api/appointments').send(submission(slot));
    const endpoint = `/api/appointments/${result.body.id}/status`;
    await lecturer.patch(endpoint).send({ status: 'Approved' }).expect(200);
    await lecturer.patch(endpoint).send({ status: 'Completed' }).expect(409);
    db.exec("UPDATE appointments SET starts_at='2000-01-01T10:00:00.000Z', ends_at='2000-01-01T11:00:00.000Z'; UPDATE slots SET starts_at='2000-01-01T10:00:00.000Z', ends_at='2000-01-01T11:00:00.000Z';");
    await student.patch(endpoint).send({ status: 'Cancelled' }).expect(409);
    await lecturer.patch(endpoint).send({ status: 'Completed' }).expect(200);
    const past = await makeSlot(lecturer);
    db.prepare("UPDATE slots SET starts_at='2000-01-02T10:00:00.000Z', ends_at='2000-01-02T11:00:00.000Z' WHERE id=?").run(past);
    for (const slotId of [slot, past]) await student.post('/api/appointments').send(submission(slotId)).expect(409);
    expect((await student.get('/api/slots')).body).toHaveLength(0);
  });

  it('DB-01 rolls back booking and activity if notification creation fails', async () => {
    const lecturer = await signedIn(2);
    const student = await signedIn(0);
    const slot = await makeSlot(lecturer);
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    db.exec("CREATE TRIGGER simulate_failure BEFORE INSERT ON notifications BEGIN SELECT RAISE(ABORT, 'Fixture error'); END;");
    expect((await student.post('/api/appointments').send(submission(slot))).status).toBe(500);
    expect(db.prepare('SELECT COUNT(*) AS total FROM appointments').get()?.total).toBe(0);
    expect(db.prepare('SELECT COUNT(*) AS total FROM appointment_logs').get()?.total).toBe(0);
    expect(log).toHaveBeenCalledOnce();
    db.exec('DROP TRIGGER simulate_failure');
    expect((await student.post('/api/appointments').send(submission(slot))).status).toBe(201);
  });

  it('DB-02 reopens persistent data and reapplies migration commands safely', () => {
    mkdirSync('data', { recursive: true });
    const directory = mkdtempSync(resolve('data', 'persist-'));
    const file = resolve(directory, 'test.sqlite');
    try {
      const first = openDatabase(file);
      seedDemo(first);
      const expected = first.prepare('SELECT id, status, topic FROM appointments ORDER BY id').all();
      first.close();
      const reopened = openDatabase(file);
      try {
        seedDemo(reopened);
        expect(reopened.prepare('SELECT id, status, topic FROM appointments ORDER BY id').all()).toEqual(expected);
        expect(reopened.prepare('PRAGMA foreign_key_check').all()).toHaveLength(0);
      } finally { reopened.close(); }
    } finally { rmSync(directory, { recursive: true, force: true }); }
  });
});

describe('D4 Modification 1 consultation status', () => {
  it('STATUS-01 the database refuses status changes outside the agreed flow', async () => {
    const lecturer = await signedIn(2);
    const student = await signedIn(0);
    const result = await student.post('/api/appointments').send(submission(await makeSlot(lecturer)));
    const change = (status: string) => () => db.prepare('UPDATE appointments SET status=? WHERE id=?').run(status, result.body.id);
    expect(change('Completed')).toThrow('Invalid consultation status change');
    change('Approved')();
    expect(change('Rejected')).toThrow('Invalid consultation status change');
    expect(change('Pending')).toThrow('Invalid consultation status change');
    change('Completed')();
    expect(change('Cancelled')).toThrow('Invalid consultation status change');
  });

  it('STATUS-02 an action on an old screen gets a clear message with the current status and changes nothing', async () => {
    const lecturer = await signedIn(2);
    const student = await signedIn(0);
    const first = await student.post('/api/appointments').send(submission(await makeSlot(lecturer)));
    const endpoint = `/api/appointments/${first.body.id}/status`;
    await student.patch(endpoint).send({ status: 'Cancelled' }).expect(200);
    const stale = await lecturer.patch(endpoint).send({ status: 'Approved' }).expect(409);
    expect(stale.body).toEqual({ error: 'This request was already cancelled by the student.', currentStatus: 'Cancelled' });
    const second = await student.post('/api/appointments').send(submission(await makeSlot(lecturer, face())));
    const other = `/api/appointments/${second.body.id}/status`;
    await lecturer.patch(other).send({ status: 'Rejected', reason: 'Please choose a later time.' }).expect(200);
    const late = await student.patch(other).send({ status: 'Cancelled' }).expect(409);
    expect(late.body).toEqual({ error: 'This request was already rejected by the lecturer.', currentStatus: 'Rejected' });
    expect(db.prepare('SELECT COUNT(*) AS total FROM appointment_logs').get()?.total).toBe(4);
  });
});

describe('D4 Modification 2 double booking', () => {
  it('BOOK-06 a student cannot hold two overlapping consultations with different lecturers', async () => {
    const student = await signedIn(0);
    const first = await makeSlot(await signedIn(2));
    const overlap = await makeSlot(await signedIn(3), { ...online(), start: '10:15', end: '10:45' });
    const backToBack = await makeSlot(await signedIn(4), { ...online(), start: '10:45', end: '11:15' });
    const booked = await student.post('/api/appointments').send(submission(first)).expect(201);
    const refused = await student.post('/api/appointments').send(submission(overlap)).expect(409);
    expect(refused.body.error).toBe('You already have "Review requirements" with Dr Mira Iskandar at this time. Please choose a time that does not overlap.');
    await student.post('/api/appointments').send(submission(backToBack)).expect(201);
    await student.patch(`/api/appointments/${booked.body.id}/status`).send({ status: 'Cancelled' }).expect(200);
    await student.post('/api/appointments').send(submission(overlap)).expect(201);
  });

  it('BOOK-07 two overlapping requests sent at the same moment by one student create only one booking', async () => {
    const student = await signedIn(0);
    const first = await makeSlot(await signedIn(2));
    const second = await makeSlot(await signedIn(3), { ...online(), start: '10:15', end: '10:45' });
    const results = await Promise.all([first, second].map((slotId) => student.post('/api/appointments').send(submission(slotId))));
    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    expect(db.prepare("SELECT COUNT(*) AS total FROM appointments WHERE status = 'Pending'").get()?.total).toBe(1);
  });

  it('BOOK-08 the database itself refuses an overlapping booking for the same student', async () => {
    const student = await signedIn(0);
    const first = await makeSlot(await signedIn(2));
    const second = await makeSlot(await signedIn(3), { ...online(), start: '10:15', end: '10:45' });
    await student.post('/api/appointments').send(submission(first)).expect(201);
    expect(() => db.prepare(`INSERT INTO appointments (slot_id, student_id, starts_at, ends_at, mode, location, meeting_link,
      topic, notes, status, created_at) SELECT id, 1, starts_at, ends_at, mode, location, meeting_link, 'Copy', '', 'Pending', starts_at
      FROM slots WHERE id = ?`).run(second)).toThrow('Student time clash');
  });
});

describe('D4 Modification 3 consultation type', () => {
  it('TYPE-01 returns one clear message for every wrong field of a slot', async () => {
    const lecturer = await signedIn(2);
    const wrongOnline = await lecturer.post('/api/lecturer/slots').send({ ...online(), meetingLink: 'not-a-link', end: '09:00' }).expect(400);
    expect(wrongOnline.body.error).toBe('Enter a valid meeting URL.');
    expect(wrongOnline.body.fields).toEqual({ meetingLink: 'Enter a valid meeting URL.', end: 'End time must be after start time.' });
    const wrongFace = await lecturer.post('/api/lecturer/slots').send({ ...face(), location: 'ab', meetingLink: 'https://example.com/' }).expect(400);
    expect(wrongFace.body.fields).toEqual({ location: 'Enter a consultation venue.', meetingLink: 'A face-to-face slot uses a venue, not a meeting link.' });
    const wrongMode = await lecturer.post('/api/lecturer/slots').send({ ...online(), location: 'Demo Block B' }).expect(400);
    expect(wrongMode.body.fields).toEqual({ location: 'An online slot uses a meeting link, not a venue.' });
  });
});

describe('D4 Modification 4 search', () => {
  it('SEARCH-01 searches a range of dates in time order and checks the range', async () => {
    const lecturer = await signedIn(2);
    const student = await signedIn(0);
    const later = await makeSlot(lecturer, { ...online(), date: shiftDay(testDate(), 2) });
    const first = await makeSlot(lecturer);
    const outside = await makeSlot(lecturer, { ...online(), date: shiftDay(testDate(), 5) });
    const range = await student.get(`/api/slots?date=${testDate()}&until=${shiftDay(testDate(), 2)}`).expect(200);
    expect(range.body.map((slot: Slot) => slot.id)).toEqual([first, later]);
    expect(hasId(range.body, outside)).toBe(false);
    const upTo = await student.get(`/api/slots?until=${shiftDay(testDate(), 2)}`).expect(200);
    expect(upTo.body.map((slot: Slot) => slot.id)).toEqual([first, later]);
    expect(hasId((await student.get(`/api/slots?date=${testDate()}`)).body, later)).toBe(false);
    const wrong = await student.get(`/api/slots?date=${testDate()}&until=${shiftDay(testDate(), -1)}`).expect(400);
    expect(wrong.body.fields).toEqual({ until: 'Until must be the same as or later than the start date.' });
  });
});
