import { useState, type FormEvent, type ReactNode } from 'react';
import { Activity, ArrowDownRight, ArrowRight, BookOpen, CalendarDays, CalendarPlus, CheckCircle2, ChevronRight, Clock3, List, MapPin, Search, Video } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { bookingForm, day, modes, type Appointment, type Lecturer, type Slot } from '../shared/contracts.js';
import { localDate, shiftDay } from '../shared/time.js';
import { api, ApiError, message, useResource } from './api.js';
import { usePortal } from './App.js';
import { Badge, CardHead, ClockLine, DatePickerStrip, DateTile, Dialog, Empty, ErrorNotice, Loading, ModeLabel, PageHead, SearchLink, formatDate, initials, shortDate, weekStart } from './ui.js';

function OverviewMetric({ title, value, icon, color, hint }: { title: string; value: number | string; icon: ReactNode; color: string; hint: string }) {
  return <div className="metric"><span className={`metric-icon ${color}`}>{icon}</span>
    <div><p>{title}</p><strong>{value}</strong><small>{hint}</small></div></div>;
}

export { OverviewMetric };

export function Dashboard() {
  const { profile, appointments, inbox } = usePortal();
  const items = appointments.data ?? [];
  const now = new Date().toISOString();
  const upcoming = items.filter((item) => item.status === 'Approved' && item.startsAt > now);
  const next = upcoming[0];
  const today = localDate();
  const start = weekStart(today);
  const current = Array.from({ length: 7 }, (_, index) => shiftDay(start, index));
  const recent = inbox.data?.slice(0, 3) ?? [];

  return <>
    <PageHead title={`Welcome back, ${profile.name.split(' ')[0]}.`} description="Here’s what’s happening with your consultations."
      action={<Link className="button secondary quick-link" to="/consultations"><CalendarDays size={17} /> My consultations</Link>} />
    <section className="hero">
      <div className="hero-copy"><span className="hero-label"><GraduationMark /> STUDENT WORKSPACE</span>
        <h2>Book a consultation</h2><p>Find a time with your lecturer, share what you’d like to discuss and track your request.</p>
        <Link to="/find" className="button gold"><CalendarPlus size={18} /> Find a slot <ArrowRight size={17} /></Link></div>
      <div className="hero-calendar">
        <div className="hero-calendar-top"><span><CalendarDays size={17} /> This week</span><small>{formatDate(today, { month: 'long', year: 'numeric' })}</small></div>
        <div className="hero-week">{current.map((date) => <div key={date} className={date === today ? 'is-today' : ''}>
          <small>{formatDate(date, { weekday: 'short' }).slice(0, 2)}</small><b>{Number(date.slice(8))}</b>
        </div>)}</div>
        <div className="hero-next"><span /><div>{next ? <><b>Next session</b><small>{shortDate(next.startsAt)} · {next.topic}</small></> : <small>No confirmed sessions yet</small>}</div></div>
      </div>
    </section>

    <div className="overview-metrics">
      <OverviewMetric title="Upcoming" value={appointments.data ? upcoming.length : '—'} color="blue" icon={<CalendarDays size={20} />} hint="Confirmed sessions ahead" />
      <OverviewMetric title="Pending" value={appointments.data ? items.filter((item) => item.status === 'Pending').length : '—'} color="amber" icon={<Clock3 size={20} />} hint="Awaiting lecturer response" />
      <OverviewMetric title="Completed" value={appointments.data ? items.filter((item) => item.status === 'Completed').length : '—'} color="green" icon={<CheckCircle2 size={20} />} hint="Sessions you’ve finished" />
    </div>
    <div className="overview-grid">
      <section className="card">
        <CardHead title="Upcoming consultations" description="Your next confirmed appointments" action={<Link to="/consultations?view=upcoming" className="text-link">View all <ChevronRight size={16} /></Link>} />
        <ErrorNotice error={appointments.error} retry={appointments.refresh} />
        {appointments.loading && !appointments.data && <Loading />}
        {appointments.data && !upcoming.length && <Empty title="No upcoming consultations" action={<Link className="text-link" to="/find">Find an available slot <ArrowRight size={16} /></Link>} />}
        {upcoming.slice(0, 3).map((item) => <AppointmentPreview key={item.id} item={item} href={`/consultations?appointment=${item.id}`} />)}
      </section>
      <section className="card">
        <CardHead title="Recent activity" description="Updates on your requests" action={<Link to="/notifications" className="text-link">View inbox <ChevronRight size={16} /></Link>} />
        <ErrorNotice error={inbox.error} retry={inbox.refresh} />
        {inbox.loading && !inbox.data && <Loading />}
        {inbox.data && !recent.length && <Empty title="No recent activity" />}
        {recent.map((item) => <Link key={item.id} className="activity-link" to={`/consultations?appointment=${item.appointmentId}`}>
          <span className="activity-icon"><Activity size={17} /></span><div><strong>{item.title}</strong><small>{item.message}</small></div>
          <ArrowDownRight className="activity-arrow" size={16} aria-hidden="true" /></Link>)}
      </section>
    </div>
  </>;
}

function GraduationMark() { return <BookOpen size={15} aria-hidden="true" />; }

export function AppointmentPreview({ item, href, lecturer = false }: { item: Appointment; href: string; lecturer?: boolean }) {
  return <Link className="appointment-preview" to={href}>
    <DateTile date={item.startsAt} /><div><strong>{item.topic}</strong><p>{lecturer ? item.student : item.lecturer}</p>
      <div className="preview-meta"><ClockLine start={item.startsAt} end={item.endsAt} /><ModeLabel mode={item.mode} /></div></div>
    <Badge status={item.status} /><ChevronRight size={17} className="row-chevron" />
  </Link>;
}

export function FindSlots() {
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [selected, setSelected] = useState<Slot | null>(null);
  const { appointments } = usePortal();
  // D4 Modification 2: warn before the student asks for a time that overlaps one of their own active consultations.
  const clashFor = (slot: Slot) => appointments.data?.find((item) => ['Pending', 'Approved'].includes(item.status)
    && item.startsAt < slot.endsAt && item.endsAt > slot.startsAt);
  const lecturers = useResource<Lecturer[]>('/lecturers');
  const date = day.safeParse(params.get('date')).data ?? '';
  const until = day.safeParse(params.get('until')).data ?? '';
  const lecturerValue = params.get('lecturer') ?? '';
  const lecturer = /^[1-9]\d{0,14}$/.test(lecturerValue) ? lecturerValue : '';
  const mode = modes.find((item) => item === params.get('mode')) ?? '';
  const query = new URLSearchParams();
  if (lecturer) query.set('lecturer', lecturer);
  if (date) query.set('date', date);
  if (until) query.set('until', until);
  if (mode) query.set('mode', mode);
  const slots = useResource<Slot[]>(`/slots?${query}`);
  const today = localDate();
  const focusDate = date || today;
  // D4 Modification 4: results come in time order, so the first slot without a clash is the earliest one the student can take.
  const earliest = slots.data?.find((slot) => !clashFor(slot))?.id;
  const update = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value); else next.delete(name);
    setParams(next, { replace: true });
  };

  return <>
    <PageHead title="Find a slot" description="Browse available times and request a consultation with your lecturer." />
    <section className="card filter-card" aria-label="Filter available slots">
      <div className="filter-title"><span className="metric-icon blue"><Search size={18} /></span><div><h2>Search availability</h2><p>All times are in Malaysia (MYT).</p></div></div>
      <div className="filter-grid">
        <div className="filter-field"><label htmlFor="lecturer-filter">Lecturer</label><select id="lecturer-filter" value={lecturer} onChange={(event) => update('lecturer', event.target.value)}>
          <option value="">All lecturers</option>{lecturers.data?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>
        <div className="filter-field"><label htmlFor="date-filter">Date</label><input id="date-filter" type="date" min={today} value={date} onChange={(event) => update('date', event.target.value)} /></div>
        <div className="filter-field"><label htmlFor="until-filter">Until</label><input id="until-filter" type="date" min={date || today} value={until} onChange={(event) => update('until', event.target.value)} /></div>
        <div className="filter-field"><label htmlFor="type-filter">Consultation type</label><select id="type-filter" value={mode} onChange={(event) => update('mode', event.target.value)}>
          <option value="">All types</option>{modes.map((item) => <option key={item}>{item}</option>)}</select></div>
        <button className="button secondary filter-clear" disabled={!query.size} onClick={() => setParams({}, { replace: true })}>Clear filters</button>
      </div>
      <ErrorNotice error={lecturers.error} retry={lecturers.refresh} />
    </section>
    <section className="card slot-results">
      <CardHead title="Available times" description={slots.loading ? 'Checking availability…' : slots.error ? undefined : `${slots.data?.length ?? 0} available slots`}
        action={<div className="segments" aria-label="Availability view">
          <button aria-pressed={view === 'list'} onClick={() => setView('list')}><List size={16} /> List</button>
          <button aria-pressed={view === 'calendar'} onClick={() => { setView('calendar'); if (!date) update('date', today); }}><CalendarDays size={16} /> Calendar</button>
        </div>} />
      {view === 'calendar' && <DatePickerStrip start={weekStart(focusDate)} date={focusDate} onDate={(value) => update('date', value)}
        onMove={(delta) => update('date', shiftDay(focusDate, delta))} />}
      <ErrorNotice error={slots.error} retry={slots.refresh} />
      {slots.loading && <Loading />}
      {!slots.loading && !slots.error && slots.data?.length === 0 && <Empty title="No slots match your filters" detail={until ? 'Try a longer date range or clear the filters.' : 'Choose another date or clear the filters to see more available times.'}
        action={<button className="button secondary" onClick={() => { setView('list'); setParams({}); }}>Show all available slots</button>} />}
      {!slots.loading && !slots.error && slots.data?.map((slot) => <article className="slot-row" key={slot.id}>
        <DateTile date={slot.startsAt} /><div><h3>{slot.lecturer}</h3>{slot.id === earliest && <span className="earliest-badge">Earliest available</span>}<p>{slot.department}</p>
          <div className="preview-meta"><ClockLine start={slot.startsAt} end={slot.endsAt} /><ModeLabel mode={slot.mode} /></div></div>
        {clashFor(slot) ? <span className="clash-note">Clashes with your consultation: {clashFor(slot)?.topic}</span>
          : <button className="button primary" onClick={() => setSelected(slot)}>Request slot <ArrowRight size={15} /></button>}
      </article>)}
      <p className="slot-note">A slot is held for one student while its request is pending or approved.</p>
    </section>
    {selected && <BookingDialog slot={selected} onClose={() => setSelected(null)} onConflict={slots.refresh} />}
  </>;
}

function BookingDialog({ slot, onClose, onConflict }: { slot: Slot; onClose: () => void; onConflict: () => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const { appointments, inbox, announce } = usePortal();
  const navigate = useNavigate();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    const result = bookingForm.safeParse({ slotId: slot.id, topic: form.get('topic'), notes: form.get('notes') });
    if (!result.success) { setError(result.error.issues[0].message); return; }
    setBusy(true);
    try {
      const saved = await api<{ id: number }>('/appointments', 'POST', result.data);
      appointments.refresh();
      inbox.refresh();
      announce('Request submitted. Your consultation is pending approval.');
      navigate(`/consultations?appointment=${saved.id}`);
    } catch (problem) {
      setError(message(problem));
      if (problem instanceof ApiError && problem.status === 409) { setUnavailable(true); onConflict(); }
    } finally { setBusy(false); }
  }

  return <Dialog title="Request a consultation" detail="Your lecturer will review this request." busy={busy} onClose={onClose}>
    <div className="dialog-schedule"><DateTile date={slot.startsAt} /><div><strong>{slot.lecturer}</strong><p>{shortDate(slot.startsAt)}</p>
      <span className="preview-meta"><ClockLine start={slot.startsAt} end={slot.endsAt} /><ModeLabel mode={slot.mode} /></span></div></div>
    <form className="form-stack" onSubmit={submit}>
      <label>Consultation topic <input name="topic" placeholder="e.g. Project proposal feedback" required minLength={3} maxLength={120} /></label>
      <label>Preparation notes <small>Optional</small><textarea name="notes" rows={3} placeholder="What should your lecturer know before the session?" maxLength={1000} /></label>
      <ErrorNotice error={error} />
      <div className="dialog-actions"><button type="button" className="button secondary" onClick={onClose} disabled={busy}>{unavailable ? 'Choose another time' : 'Back'}</button>
        <button className="button primary" disabled={busy || unavailable}>{busy ? 'Submitting…' : 'Send request'}</button></div>
    </form>
  </Dialog>;
}

export function Directory() {
  const lecturers = useResource<Lecturer[]>('/lecturers');
  return <><PageHead title="Lecturer directory" description="Find your lecturer and browse their consultation availability." />
    <ErrorNotice error={lecturers.error} retry={lecturers.refresh} />
    {lecturers.loading && <Loading />}
    <div className="directory">{lecturers.data?.map((lecturer) => <article key={lecturer.id} className="card directory-card">
      <span className="avatar">{initials(lecturer.name)}</span><h2>{lecturer.name}</h2>
      <p>{lecturer.department}</p><p className="inline directory-office"><MapPin size={16} />{lecturer.office}</p>
      <SearchLink lecturer={lecturer.id}>View availability<ArrowRight size={16} /></SearchLink>
    </article>)}</div>
    <aside className="directory-help"><Video size={20} /><p>Online links and session venues appear in My consultations after your request is approved.</p></aside>
  </>;
}
