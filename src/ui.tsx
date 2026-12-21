import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CalendarDays, CalendarX, ChevronLeft, ChevronRight, Clock3, GraduationCap, MapPin, Video, X } from 'lucide-react';
import { TIME_ZONE, type Mode, type Status } from '../shared/contracts.js';
import { localDate, shiftDay } from '../shared/time.js';

export const formatDate = (value: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-MY', {
  ...options, timeZone: TIME_ZONE,
}).format(new Date(value.length === 10 ? `${value}T12:00:00Z` : value));
export const shortDate = (value: string) => formatDate(value, { weekday: 'short', day: 'numeric', month: 'short' });
export const formatTime = (value: string) => formatDate(value, { hour: 'numeric', minute: '2-digit', hour12: true });
export const timeRange = (start: string, end: string) => `${formatTime(start)} – ${formatTime(end)}`;
export const initials = (name: string) => name.replace(/^Dr\s+/, '').split(/\s+/).slice(0, 2).map((word) => word[0]).join('');
export function weekStart(date: string) {
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  return shiftDay(date, -((weekday + 6) % 7));
}

export function Brand({ light = false }: { light?: boolean }) {
  return <div className={`brand ${light ? 'brand-light' : ''}`}>
    <span className="brand-mark"><GraduationCap size={23} aria-hidden="true" /></span>
    <div><strong>UUM Consult</strong><small>PALATAU Student Project</small></div>
  </div>;
}

export function PageHead({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <header className="page-head"><div><h1>{title}</h1><p>{description}</p></div>{action}</header>;
}

export function CardHead({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <header className="card-head"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</header>;
}

export function Badge({ status }: { status: Status | 'Available' | 'Past' }) {
  return <span className={`badge badge-${status.toLowerCase()}`}><span />{status}</span>;
}

export function ModeLabel({ mode }: { mode: Mode }) {
  const Icon = mode === 'Online' ? Video : MapPin;
  return <span className="mode"><Icon size={14} aria-hidden="true" />{mode}</span>;
}

export function DateTile({ date }: { date: string }) {
  return <span className="date-tile"><span>{formatDate(date, { month: 'short' })}</span><strong>{formatDate(date, { day: '2-digit' })}</strong></span>;
}

export function Empty({ title, detail, action }: { title: string; detail?: string; action?: ReactNode }) {
  return <div className="empty"><span><CalendarX size={22} aria-hidden="true" /></span><strong>{title}</strong>{detail && <p>{detail}</p>}{action}</div>;
}

export function ErrorNotice({ error, retry }: { error?: string; retry?: () => void }) {
  return error ? <div className="notice error" role="alert"><AlertCircle size={17} aria-hidden="true" /><span>{error}</span>
    {retry && <button className="text-button" onClick={retry}>Retry</button>}</div> : null;
}

export function Loading() {
  return <div className="skeletons" role="status" aria-label="Loading"><span /><span /><span /></div>;
}

export function Dialog({ title, detail, onClose, children, busy = false }: {
  title: string; detail?: string; onClose: () => void; children: ReactNode; busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
    <header className="dialog-head"><div><h2 id="dialog-title">{title}</h2>{detail && <p>{detail}</p>}</div>
      <button type="button" className="icon-button" aria-label="Close dialog" onClick={onClose} disabled={busy}><X size={20} /></button></header>
    {children}
  </dialog>;
}

export function DatePickerStrip({ start, date, onDate, onMove, step = 7, selected = true }: {
  start: string; date: string; onDate: (value: string) => void; onMove: (value: number) => void; step?: number; selected?: boolean;
}) {
  return <div className="date-picker">
    <div className="date-picker-head"><strong><CalendarDays size={18} />{formatDate(start, { month: 'long', year: 'numeric' })}
      {start.slice(0, 7) !== shiftDay(start, 6).slice(0, 7) && ` – ${formatDate(shiftDay(start, 6), { month: 'long', year: 'numeric' })}`}</strong>
      <div><button type="button" className="icon-button" onClick={() => onMove(-step)} aria-label="Previous period"><ChevronLeft size={19} /></button>
        <button type="button" className="icon-button" onClick={() => onMove(step)} aria-label="Next period"><ChevronRight size={19} /></button></div></div>
    <div className="week-strip">{Array.from({ length: 7 }, (_, index) => shiftDay(start, index)).map((day) =>
      <button type="button" key={day} className={selected && day === date ? 'chosen' : undefined}
        aria-pressed={selected && day === date} aria-label={shortDate(day)} aria-current={day === localDate() ? 'date' : undefined} onClick={() => onDate(day)}>
        <span>{formatDate(day, { weekday: 'short' })}</span><b>{day.slice(8)}</b></button>)}</div>
  </div>;
}

export function ClockLine({ start, end }: { start: string; end: string }) {
  return <span className="inline"><Clock3 size={15} aria-hidden="true" />{timeRange(start, end)}</span>;
}

export function SearchLink({ lecturer, children }: { lecturer: number; children: ReactNode }) {
  return <Link className="button secondary" to={`/find?lecturer=${lecturer}`}>{children}</Link>;
}
