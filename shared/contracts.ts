import { z } from 'zod';

export const roles = ['Student', 'Lecturer'] as const;
export const modes = ['Face-to-Face', 'Online'] as const;
export const statuses = ['Pending', 'Approved', 'Rejected', 'Completed', 'Cancelled'] as const;
export type Role = typeof roles[number];
export type Mode = typeof modes[number];
export type Status = typeof statuses[number];

export const TIME_ZONE = 'Asia/Kuala_Lumpur';
export const SLOT_UNAVAILABLE = 'This consultation slot is no longer available. Please select another available time.';
export const STUDENT_CLASH = 'You already have a consultation at this time. Please choose a time that does not overlap.';
export const day = z.iso.date();
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, 'Enter a valid time.');
const text = (max: number) => z.string().trim().max(max);
export const meetingUrl = text(500).url('Enter a valid meeting URL.').refine((value) => {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && Boolean(url.hostname) && !url.username && !url.password;
  } catch { return false; }
}, 'Use an HTTP or HTTPS meeting URL without credentials.');

const schedule = { date: day, start: time, end: time };
export const slotForm = z.discriminatedUnion('mode', [
  z.object({ ...schedule, mode: z.literal('Face-to-Face'), location: text(200).min(3, 'Enter a consultation venue.') }).strict(),
  z.object({ ...schedule, mode: z.literal('Online'), meetingLink: meetingUrl }).strict(),
]).refine((input) => input.end > input.start, { path: ['end'], message: 'End time must be after start time.' });
export const loginForm = z.object({ email: text(254).email('Enter a valid email address.'), password: z.string().min(1).max(128) }).strict();
export const bookingForm = z.object({ slotId: z.number().int().positive(), topic: text(120).min(3, 'Enter a consultation topic.'), notes: text(1000).default('') }).strict();
export const decisionForm = z.discriminatedUnion('status', [
  z.object({ status: z.literal('Approved') }).strict(),
  z.object({ status: z.literal('Rejected'), reason: text(500).min(3, 'Enter a reason for rejecting the request.') }).strict(),
  z.object({ status: z.literal('Completed') }).strict(),
  z.object({ status: z.literal('Cancelled') }).strict(),
]);
export const idParam = z.coerce.number().int().positive();
export const searchForm = z.object({ lecturer: idParam.optional(), date: day.optional(), until: day.optional(), mode: z.enum(modes).optional() }).strict()
  .refine((input) => !input.until || !input.date || input.until >= input.date, { path: ['until'], message: 'Until must be the same as or later than the start date.' });
export type SlotInput = z.infer<typeof slotForm>;

const wrongDetail: Record<string, string> = {
  meetingLink: 'A face-to-face slot uses a venue, not a meeting link.',
  location: 'An online slot uses a meeting link, not a venue.',
};
/** D4 Modification 3: one clear message per form field, so each error can be shown beside its own field. */
export function fieldErrors(issues: z.ZodError['issues']) {
  const fields: Record<string, string> = {};
  for (const issue of issues) {
    if (issue.code === 'unrecognized_keys') {
      for (const key of issue.keys) fields[key] ??= wrongDetail[key] ?? 'This detail does not belong in this form.';
    } else fields[String(issue.path[0] ?? 'form')] ??= issue.message;
  }
  return fields;
}
export type Decision = z.infer<typeof decisionForm>;

export interface Profile {
  id: number; role: Role; name: string; email: string; institutionalId: string;
  department: string | null; office: string | null; programme: string | null;
}
export interface Lecturer {
  id: number; name: string; department: string; office: string;
}
export interface Slot {
  id: number; lecturerId: number; lecturer: string; department: string; startsAt: string; endsAt: string;
  mode: Mode; location?: string | null; meetingLink?: string | null; state?: 'Available' | 'Pending' | 'Approved' | 'Completed' | 'Past';
}
export interface Appointment {
  id: number; slotId: number; student: string; lecturer: string; studentCode?: string; topic: string;
  notes: string; startsAt: string; endsAt: string; createdAt: string; mode: Mode; status: Status;
  reason: string | null; location?: string | null; meetingLink?: string | null;
}
export interface Activity {
  id: number; actor: string; previousStatus: Status | null; status: Status; at: string; reason: string | null;
}
export interface Notification {
  id: number; appointmentId: number; title: string; message: string; at: string; readAt: string | null;
}
