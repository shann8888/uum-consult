import { useState, type FormEvent } from 'react';
import { ArrowRight, CalendarDays, CalendarPlus, CheckCircle2, ChevronRight, ClipboardList, Pencil, Trash2 } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { fieldErrors, modes, slotForm, type Mode, type Slot } from '../shared/contracts.js';
import { localDate, localTime, shiftDay } from '../shared/time.js';
import { ApiError, api, message, useResource } from './api.js';
import { usePortal } from './App.js';
import { AppointmentPreview, OverviewMetric } from './Student.js';
import { Badge, CardHead, ClockLine, DatePickerStrip, DateTile, Dialog, Empty, ErrorNotice, Loading, ModeLabel, PageHead, shortDate, weekStart } from './ui.js';

export function LecturerDashboard() {
  const { profile, appointments } = usePortal();
  const slots = useResource<Slot[]>('/lecturer/slots');
  const all = appointments.data ?? [];
  const pending = all.filter((item) => item.status === 'Pending');
  const upcoming = all.filter((item) => item.status === 'Approved' && item.startsAt > new Date().toISOString());
  const completed = all.filter((item) => item.status === 'Completed').length;
  const cancelled = all.filter((item) => item.status === 'Cancelled').length;
  const rejected = all.filter((item) => item.status === 'Rejected').length;
  return <>
    <PageHead title={`Welcome, ${profile.name}`} description="Review student requests and keep your consultation schedule up to date."
      action={<Link className="button primary" to="/availability?create=1"><CalendarPlus size={18} /> Create a slot</Link>} />
    <section className="hero lecturer-hero">
      <div className="hero-copy"><span className="hero-label"><CalendarDays size={15} /> LECTURER WORKSPACE</span>
        <h2>Manage your schedule</h2><p>Publish consultation hours and respond to incoming student requests.</p>
        <Link className="button gold" to="/availability">Open schedule <ArrowRight size={17} /></Link></div>
      <div className="hero-calendar lecturer-hero-panel"><span><CalendarDays size={18} /> Slot availability</span>
        <strong>{slots.data ? slots.data.filter((slot) => slot.state === 'Available').length : '—'}</strong>
        <small>{slots.error ? 'Could not load availability' : 'Open slots for students to request'}</small>
      </div>
    </section>
    <div className="overview-metrics">
      <OverviewMetric title="Pending requests" value={appointments.data ? pending.length : '—'} color="amber" icon={<ClipboardList size={20} />} hint="Awaiting your decision" />
      <OverviewMetric title="Upcoming" value={appointments.data ? upcoming.length : '—'} color="blue" icon={<CalendarDays size={20} />} hint="Confirmed sessions ahead" />
      <OverviewMetric title="Completed" value={appointments.data ? completed : '—'} color="green" icon={<CheckCircle2 size={20} />} hint="Total completed sessions" />
    </div>
    <ErrorNotice error={appointments.error || slots.error} retry={appointments.error ? appointments.refresh : slots.refresh} />
    {appointments.loading && !appointments.data && <Loading />}
    <div className="overview-grid">
      <section className="card">
        <CardHead title="Pending requests" description="Student consultations awaiting review" action={<Link className="text-link" to="/requests?view=pending">Review all <ChevronRight size={16} /></Link>} />
        {!pending.length && appointments.data && <Empty title="No pending requests" />}
        {pending.slice(0, 3).map((item) => <AppointmentPreview key={item.id} item={item} href={`/requests?appointment=${item.id}`} lecturer />)}
      </section>
      <section className="card">
        <CardHead title="Upcoming consultations" description="Your confirmed schedule" action={<Link className="text-link" to="/requests?view=upcoming">View all <ChevronRight size={16} /></Link>} />
        {!upcoming.length && appointments.data && <Empty title="No upcoming consultations" />}
        {upcoming.slice(0, 3).map((item) => <AppointmentPreview key={item.id} item={item} href={`/requests?appointment=${item.id}`} lecturer />)}
      </section>
    </div>
    <section className="card stats-card">
      <CardHead title="Booking statistics" description="Totals across your consultation history" />
      <dl className="stat-list"><div><dt>Total requests</dt><dd>{appointments.data ? all.length : '—'}</dd></div>
        <div><dt>Completed</dt><dd>{appointments.data ? completed : '—'}</dd></div>
        <div><dt>Cancelled</dt><dd>{appointments.data ? cancelled : '—'}</dd></div>
        <div><dt>Rejected</dt><dd>{appointments.data ? rejected : '—'}</dd></div></dl>
    </section>
  </>;
}

export function ManageSlots() {
  const resource = useResource<Slot[]>('/lecturer/slots');
  const [params] = useSearchParams();
  const [date, setDate] = useState(localDate());
  const [view, setView] = useState<'day' | 'week' | 'all'>('all');
  const [form, setForm] = useState<'create' | Slot | null>(params.get('create') === '1' ? 'create' : null);
  const [remove, setRemove] = useState<Slot | null>(null);
  const start = weekStart(date);
  const shown = (resource.data || []).filter((slot) => {
    const day = localDate(new Date(slot.startsAt));
    return view === 'all' || (view === 'day' ? day === date : day >= start && day <= shiftDay(start, 6));
  });
  const sorted = view === 'all' ? [...shown.filter((slot) => slot.startsAt > new Date().toISOString()), ...shown.filter((slot) => slot.startsAt <= new Date().toISOString())] : shown;
  return <>
    <PageHead title="Manage slots" description="Publish and maintain available consultation times." action={<button className="button primary" onClick={() => setForm('create')}><CalendarPlus size={18} /> Create a slot</button>} />
    <section className="card slot-results"><CardHead title="Consultation schedule" description="Times shown in Malaysia (MYT)"
      action={<div className="segments" aria-label="Schedule view">{(['all', 'day', 'week'] as const).map((option) =>
        <button key={option} aria-pressed={view === option} onClick={() => setView(option)}>{option === 'all' ? 'All slots' : option === 'day' ? 'Day' : 'Week'}</button>)}</div>} />
      {view !== 'all' && <DatePickerStrip start={start} date={date} step={view === 'day' ? 1 : 7} selected={view === 'day'}
        onDate={(day) => { setDate(day); setView('day'); }} onMove={(delta) => setDate(shiftDay(date, delta))} />}
      <ErrorNotice error={resource.error} retry={resource.refresh} />
      {resource.loading && !resource.data && <Loading />}
      {resource.data && !shown.length && <Empty title="No slots scheduled" detail="Choose another period or create a new consultation slot." />}
      {sorted.map((slot) => <article className="slot-row" key={slot.id}>
        <DateTile date={slot.startsAt} /><div><h3>{slot.mode === 'Online' ? 'Online consultation' : slot.location}</h3>
          <div className="preview-meta"><ClockLine start={slot.startsAt} end={slot.endsAt} /><ModeLabel mode={slot.mode} /></div></div>
        <div className="slot-actions">{slot.state && <Badge status={slot.state} />}
          {slot.state === 'Available' && <>
            <button type="button" className="icon-button bordered" onClick={() => setForm(slot)} aria-label={`Edit slot ${shortDate(slot.startsAt)} ${localTime(slot.startsAt)}`}><Pencil size={17} /></button>
            <button type="button" className="icon-button bordered" onClick={() => setRemove(slot)} aria-label={`Remove slot ${shortDate(slot.startsAt)} ${localTime(slot.startsAt)}`}><Trash2 size={17} /></button>
          </>}</div>
      </article>)}
    </section>
    {form && <SlotDialog existing={form === 'create' ? undefined : form} initialDate={date} onClose={() => setForm(null)} refresh={resource.refresh} />}
    {remove && <RemoveDialog slot={remove} onClose={() => setRemove(null)} refresh={resource.refresh} />}
  </>;
}

function SlotDialog({ existing, initialDate, onClose, refresh }: { existing?: Slot; initialDate: string; onClose: () => void; refresh: () => void }) {
  const [mode, setMode] = useState<Mode>(existing?.mode ?? 'Face-to-Face');
  // D4 Modification 3: keep both details while the lecturer switches type, and show each error beside its own field.
  const [venue, setVenue] = useState(existing?.location ?? '');
  const [link, setLink] = useState(existing?.meetingLink ?? '');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { announce } = usePortal();
  const navigate = useNavigate();
  const field = (name: string) => ({ name, 'aria-invalid': Boolean(fields[name]), 'aria-describedby': `${name}-help` });
  const help = (name: string, hint = '') => <small id={`${name}-help`} className={fields[name] ? 'field-error' : 'field-hint'}>{fields[name] ?? hint}</small>;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = slotForm.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) { setFields(fieldErrors(parsed.error.issues)); setError(''); return; }
    setBusy(true);
    setFields({});
    setError('');
    try {
      await api(existing ? `/lecturer/slots/${existing.id}` : '/lecturer/slots', existing ? 'PATCH' : 'POST', parsed.data);
      refresh();
      announce(existing ? 'Consultation slot updated.' : 'Consultation slot published.');
      navigate('/availability', { replace: true });
      onClose();
    } catch (problem) {
      if (problem instanceof ApiError && problem.fields) setFields(problem.fields);
      else setError(message(problem));
      refresh();
    } finally { setBusy(false); }
  }

  return <Dialog title={existing ? 'Edit consultation slot' : 'Create a consultation slot'} detail="Enter your consultation time in Malaysia (MYT)." onClose={onClose} busy={busy}>
    <form onSubmit={submit} className="form-stack" noValidate>
      <div className="field"><label>Date<input type="date" {...field('date')} required min={localDate()} defaultValue={existing ? localDate(new Date(existing.startsAt)) : initialDate < localDate() ? localDate() : initialDate} /></label>{help('date')}</div>
      <div className="form-grid">
        <div className="field"><label>Start time<input type="time" {...field('start')} required defaultValue={existing ? localTime(existing.startsAt) : ''} /></label>{help('start')}</div>
        <div className="field"><label>End time<input type="time" {...field('end')} required defaultValue={existing ? localTime(existing.endsAt) : ''} /></label>{help('end')}</div>
      </div>
      <label>Consultation type<select name="mode" value={mode} onChange={(event) => setMode(event.target.value as Mode)}>
        {modes.map((item) => <option key={item}>{item}</option>)}</select></label>
      {mode === 'Online'
        ? <div className="field" key="online"><label>Meeting URL<input {...field('meetingLink')} type="url" maxLength={500} placeholder="https://" value={link} onChange={(event) => setLink(event.target.value)} required /></label>
          {help('meetingLink', 'Use an https:// link. Students see it only after you approve their request.')}</div>
        : <div className="field" key="in-person"><label>Consultation venue<input {...field('location')} maxLength={200} placeholder="Building, floor and room" value={venue} onChange={(event) => setVenue(event.target.value)} required /></label>
          {help('location', 'Students see the venue only after you approve their request.')}</div>}
      <ErrorNotice error={error} />
      <div className="dialog-actions"><button className="button secondary" type="button" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="button primary" disabled={busy}>{busy ? 'Saving\u2026' : existing ? 'Save changes' : 'Publish slot'}</button></div>
    </form>
  </Dialog>;
}

function RemoveDialog({ slot, onClose, refresh }: { slot: Slot; onClose: () => void; refresh: () => void }) {
  const { announce } = usePortal();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit() {
    setBusy(true);
    try {
      await api(`/lecturer/slots/${slot.id}`, 'DELETE');
      refresh(); onClose(); announce('Slot removed from availability.');
    } catch (problem) { setError(message(problem)); }
    finally { setBusy(false); }
  }
  return <Dialog title="Remove this slot?" detail={`${shortDate(slot.startsAt)} at ${localTime(slot.startsAt)} will be removed from availability.`} onClose={onClose} busy={busy}>
    <ErrorNotice error={error} />
    <div className="dialog-actions"><button className="button secondary" onClick={onClose} disabled={busy}>Keep slot</button>
      <button className="button danger" onClick={() => void submit()} disabled={busy}>Remove slot</button></div>
  </Dialog>;
}
