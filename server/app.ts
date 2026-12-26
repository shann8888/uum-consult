import express, { type Request, type Response, type NextFunction } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { ZodError } from 'zod';
import { fieldErrors, loginForm, searchForm, idParam, slotForm, bookingForm, decisionForm, type Profile, type Role, SLOT_UNAVAILABLE, STUDENT_CLASH } from '../shared/contracts.js';
import { loginService, logout, sessionProfile } from './auth.js';
import { availableSlots, lecturerSlots, listLecturers, removeSlot, saveSlot } from './slots.js';
import { activity, book, listAppointments, markNotification, notifications, transition } from './appointments.js';
import { badInput, HttpError, missing } from './errors.js';
import { isBusy } from './db.js';

export function createApp(db: DatabaseSync, options: { secure?: boolean; origin?: string; dev?: boolean } = {}) {
  const app = express();
  const login = loginService(db, options.secure ?? false);
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    });
    if (!options.dev) res.set('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
    next();
  });

  const api = express.Router();
  app.use('/api', api);
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!['GET', 'HEAD'].includes(req.method)) {
      const expected = options.origin || `${req.protocol}://${req.get('host')}`;
      const origin = req.get('origin');
      if (req.get('sec-fetch-site') === 'cross-site' || (origin && origin !== expected)) {
        throw new HttpError(403, 'This request must originate from UUM Consult.');
      }
      if (!req.is('application/json')) throw new HttpError(415, 'Use application/json for this request.');
    }
    next();
  });
  api.use(express.json({ limit: '16kb' }));

  function user(req: Request, role?: Role): Profile {
    const profile = sessionProfile(db, req);
    if (!profile) throw new HttpError(401, 'Sign in to continue.');
    if (role && role !== profile.role) throw new HttpError(403, 'This action is unavailable for your role.');
    return profile;
  }

  api.post('/auth/login', async (req, res) => {
    const { email, password } = loginForm.parse(req.body);
    res.json(await login(req, res, email.toLowerCase(), password));
  });
  api.get('/auth/me', (req, res) => { res.json(sessionProfile(db, req)); });
  api.post('/auth/logout', (req, res) => { logout(db, req, res, options.secure ?? false); res.sendStatus(204); });
  api.get('/lecturers', (req, res) => { user(req); res.json(listLecturers(db)); });
  api.get('/slots', (req, res) => { user(req, 'Student'); res.json(availableSlots(db, searchForm.parse(req.query))); });
  api.get('/lecturer/slots', (req, res) => { res.json(lecturerSlots(db, user(req, 'Lecturer').id)); });
  api.post('/lecturer/slots', (req, res) => {
    const profile = user(req, 'Lecturer');
    res.status(201).json({ id: saveSlot(db, profile.id, slotForm.parse(req.body)) });
  });
  api.patch('/lecturer/slots/:id', (req, res) => {
    const profile = user(req, 'Lecturer');
    res.json({ id: saveSlot(db, profile.id, slotForm.parse(req.body), idParam.parse(req.params.id)) });
  });
  api.delete('/lecturer/slots/:id', (req, res) => {
    removeSlot(db, user(req, 'Lecturer').id, idParam.parse(req.params.id)); res.sendStatus(204);
  });
  api.get('/appointments', (req, res) => { res.json(listAppointments(db, user(req))); });
  api.post('/appointments', (req, res) => {
    const profile = user(req, 'Student');
    res.status(201).json({ id: book(db, profile.id, bookingForm.parse(req.body)), status: 'Pending' });
  });
  api.patch('/appointments/:id/status', (req, res) => {
    const profile = user(req);
    res.json({ status: transition(db, profile, idParam.parse(req.params.id), decisionForm.parse(req.body)) });
  });
  api.get('/appointments/:id/activity', (req, res) => { res.json(activity(db, user(req), idParam.parse(req.params.id))); });
  api.get('/notifications', (req, res) => { res.json(notifications(db, user(req).id)); });
  api.patch('/notifications/read', (req, res) => {
    markNotification(db, user(req).id); res.sendStatus(204);
  });
  api.patch('/notifications/:id/read', (req, res) => {
    markNotification(db, user(req).id, idParam.parse(req.params.id)); res.sendStatus(204);
  });
  api.use((_req, _res, next) => next(missing()));

  app.use((error: unknown, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) { next(error); return; }
    if (error instanceof ZodError) {
      const fields = fieldErrors(error.issues);
      const [field, first] = Object.entries(fields)[0] ?? [];
      res.status(400).json({ error: first ?? 'Check the information submitted.', field, fields });
    } else if (error instanceof HttpError) {
      res.status(error.status).json({ error: error.message, ...error.details });
    } else if (isBusy(error)) {
      res.set('Retry-After', '1').status(503).json({ error: 'The schedule is busy. Please try again.' });
    } else if (error instanceof Error && error.message.includes('UNIQUE constraint failed: appointments.slot_id')) {
      res.status(409).json({ error: SLOT_UNAVAILABLE });
    } else if (error instanceof Error && error.message.includes('Student time clash')) {
      res.status(409).json({ error: STUDENT_CLASH });
    } else if (error instanceof SyntaxError && 'status' in error && error.status === 400) {
      res.status(400).json({ error: badInput('Invalid JSON request.').message });
    } else if (error instanceof Error && 'status' in error && error.status === 413) {
      res.status(413).json({ error: 'This request exceeds the maximum size.' });
    } else {
      console.error(req.method, req.path, error);
      res.status(500).json({ error: 'Something went wrong. Please try again.' });
    }
  });
  return app;
}
