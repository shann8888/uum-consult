import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Activity, ArrowRight, Bell, BookOpen, CalendarDays, CalendarPlus, ChevronRight, ClipboardList, GraduationCap, LayoutDashboard, LogOut, Menu, Search, UserRound, Users, X } from 'lucide-react';
import { Link, NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { loginForm, type Appointment, type Notification, type Profile } from '../shared/contracts.js';
import { api, message, useResource } from './api.js';
import { Brand, ErrorNotice, Loading, PageHead, initials, formatDate, Empty } from './ui.js';
import { Dashboard, FindSlots, Directory } from './Student.js';
import { LecturerDashboard, ManageSlots } from './Lecturer.js';
import { Consultations } from './Consultations.js';

type Portal = {
  profile: Profile;
  appointments: ReturnType<typeof useResource<Appointment[]>>;
  inbox: ReturnType<typeof useResource<Notification[]>>;
  announce: (text: string) => void;
};
export const usePortal = () => useOutletContext<Portal>();

export function App() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const boot = useCallback(async () => {
    setLoading(true);
    setError('');
    try { setProfile(await api<Profile | null>('/auth/me')); }
    catch (problem) { setError(message(problem)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    void boot();
    const expire = () => setProfile(null);
    window.addEventListener('consult-session-expired', expire);
    return () => window.removeEventListener('consult-session-expired', expire);
  }, [boot]);

  if (loading || error) return <main className="boot"><Brand />{loading ? <Loading /> : <ErrorNotice error={error} retry={boot} />}</main>;
  if (!profile) return <Login onLogin={setProfile} />;

  const student = profile.role === 'Student';
  return <Routes>
    <Route element={<Shell profile={profile} logout={() => setProfile(null)} />}>
      <Route index element={student ? <Dashboard /> : <LecturerDashboard />} />
      {student ? <>
        <Route path="find" element={<FindSlots />} />
        <Route path="lecturers" element={<Directory />} />
      </> : <Route path="availability" element={<ManageSlots />} />}
      <Route path={student ? 'consultations' : 'requests'} element={<Consultations />} />
      <Route path="notifications" element={<Inbox />} />
      <Route path="profile" element={<ProfilePage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Route>
  </Routes>;
}

function Login({ onLogin }: { onLogin: (profile: Profile) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    const parsed = loginForm.safeParse({ email, password });
    if (!parsed.success) { setError(parsed.error.issues[0].message); return; }
    setBusy(true);
    try {
      const profile = await api<Profile>('/auth/login', 'POST', parsed.data);
      navigate('/', { replace: true });
      onLogin(profile);
    } catch (problem) { setError(message(problem)); }
    finally { setBusy(false); }
  }

  return <main className="login">
    <section className="login-cover">
      <Brand light />
      <div className="login-intro"><span className="login-icon"><GraduationCap size={32} strokeWidth={1.6} /></span>
        <h1>Student consultation portal</h1>
        <p>Find consultation times, send a request and keep track of your appointments in one place.</p></div>
      <div className="login-steps" aria-label="How consultations work">
        <span><CalendarDays size={18} /> Find a time</span><ChevronRight size={16} aria-hidden="true" />
        <span><BookOpen size={18} /> Request a session</span><ChevronRight size={16} aria-hidden="true" />
        <span><Bell size={18} /> Get an update</span>
      </div>
      <div className="login-footer">STIWK2014(A) · Software Engineering</div>
    </section>
    <section className="login-panel">
      <div className="login-form">
        <div className="login-mobile-brand"><Brand /></div>
        <span className="eyebrow">CONSULTATION PORTAL</span>
        <h2>Sign in</h2><p>Use your student or lecturer demo account.</p>
        <form className="form-stack" onSubmit={submit}>
          <label>Email address<input name="email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          <label>Password<input name="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required maxLength={128} /></label>
          <ErrorNotice error={error} />
          <button className="button primary login-action" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}<ArrowRight size={17} /></button>
        </form>
        <div className="demo-options"><span>Fill in demo details</span>
          <div><button className="button secondary" onClick={() => { setEmail('aina@student.example'); setPassword('UUM-Demo-2026!'); setError(''); }}>Student demo</button>
            <button className="button secondary" onClick={() => { setEmail('mira@lecturer.example'); setPassword('UUM-Demo-2026!'); setError(''); }}>Lecturer demo</button></div>
        </div>
      </div>
    </section>
  </main>;
}

function Shell({ profile, logout }: { profile: Profile; logout: () => void }) {
  const student = profile.role === 'Student';
  const location = useLocation();
  const [menu, setMenu] = useState(false);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const menuToggle = useRef<HTMLButtonElement>(null);
  const menuClose = useRef<HTMLButtonElement>(null);
  const menuWasOpen = useRef(false);
  const appointments = useResource<Appointment[]>('/appointments');
  const inbox = useResource<Notification[]>('/notifications');
  const refreshInbox = inbox.refresh;
  const refreshAppointments = appointments.refresh;
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') {
        refreshInbox();
        refreshAppointments();
      }
    };
    const interval = window.setInterval(refresh, 30_000);
    window.addEventListener('focus', refresh);
    return () => { window.clearInterval(interval); window.removeEventListener('focus', refresh); };
  }, [refreshAppointments, refreshInbox]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (!menu) {
      if (menuWasOpen.current) menuToggle.current?.focus();
      menuWasOpen.current = false;
      return;
    }
    menuWasOpen.current = true;
    menuClose.current?.focus();
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenu(false); };
    const desktop = window.matchMedia('(min-width: 991px)');
    const resize = () => { if (desktop.matches) setMenu(false); };
    window.addEventListener('keydown', escape);
    desktop.addEventListener('change', resize);
    return () => { window.removeEventListener('keydown', escape); desktop.removeEventListener('change', resize); };
  }, [menu]);

  const nav = student ? [
    ['/', 'Overview', LayoutDashboard], ['/find', 'Find a slot', Search],
    ['/consultations', 'My consultations', CalendarDays], ['/lecturers', 'Lecturer directory', Users],
  ] as const : [
    ['/', 'Overview', LayoutDashboard], ['/availability', 'Manage slots', CalendarPlus], ['/requests', 'Consultation requests', ClipboardList],
  ] as const;
  const unread = inbox.data?.filter((item) => !item.readAt).length || 0;
  const label = [...nav, ['/notifications', 'Notifications'], ['/profile', 'My profile']].find(([path]) => path === location.pathname)?.[1] ?? 'Overview';
  const go = () => setMenu(false);

  async function signOut() {
    try { await api('/auth/logout', 'POST'); logout(); }
    catch (problem) { setError(message(problem)); }
  }

  return <div className="shell">
    <a className="skip" href="#main">Skip to main content</a>
    {menu && <button className="scrim" type="button" aria-label="Dismiss menu backdrop" tabIndex={-1} onClick={go} />}
    <aside id="portal-navigation" className={`sidebar ${menu ? 'menu-open' : ''}`}>
      <Link to="/" onClick={go} className="brand-link" aria-label="UUM Consult overview"><Brand /></Link>
      <button ref={menuClose} aria-label="Close navigation" className="icon-button mobile-close" type="button" onClick={go}><X size={20} /></button>
      <nav aria-label="Main navigation">
        <div className="nav-caption">{profile.role} workspace</div>
        {nav.map(([path, name, Icon]) => <NavLink key={path} to={path} end={path === '/'} onClick={go}>
          <Icon size={18} strokeWidth={1.8} /><span>{name}</span></NavLink>)}
        <div className="nav-caption account-caption">Account</div>
        <NavLink to="/notifications" onClick={go}><Bell size={18} strokeWidth={1.8} /><span>Notifications</span>{unread > 0 && <b className="count">{unread}</b>}</NavLink>
        <NavLink to="/profile" onClick={go}><UserRound size={18} strokeWidth={1.8} /><span>My profile</span></NavLink>
      </nav>
      <div className="side-bottom"><div className="side-profile"><span className="avatar">{initials(profile.name)}</span>
        <div><strong>{profile.name}</strong><small>{profile.role}</small></div></div>
        <button className="sign-out" type="button" onClick={signOut}><LogOut size={17} /> Sign out</button></div>
    </aside>
    <div className="shell-right" inert={menu}>
      <header className="topbar"><div className="top-path">
        <button ref={menuToggle} className="icon-button menu-trigger" type="button" aria-label="Open navigation" aria-controls="portal-navigation" aria-expanded={menu} onClick={() => setMenu(true)}><Menu size={22} /></button>
        <span className="crumb-parent">{profile.role} portal</span><ChevronRight className="crumb-parent" size={14} /><strong>{label}</strong>
      </div><div className="top-actions">
        <span className="top-date"><CalendarDays size={16} />{formatDate(new Date().toISOString(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
        <Link className="icon-button top-bell" to="/notifications" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}><Bell size={19} />{unread > 0 && <i />}</Link>
        <Link className="avatar header-avatar" to="/profile" aria-label="My profile">{initials(profile.name)}</Link>
      </div></header>
      <main className="content" id="main" tabIndex={-1}>
        <ErrorNotice error={error} />
        <Outlet context={{ profile, appointments, inbox, announce: setToast } satisfies Portal} />
        <footer className="footer"><span>UUM Consult · PALATAU Student Project</span><span>All times in Malaysia (MYT)</span></footer>
      </main>
    </div>
    <div className={toast ? 'toast' : 'sr-only'} role="status">{toast}</div>
  </div>;
}

function ProfilePage() {
  const { profile } = usePortal();
  return <><PageHead title="My profile" description="Your account and academic information." />
    <section className="card profile-card"><div className="profile-title"><span className="avatar">{initials(profile.name)}</span><div><h2>{profile.name}</h2><p>{profile.role}</p></div></div>
      <dl className="details">
        <div><dt>Email address</dt><dd>{profile.email}</dd></div>
        <div><dt>{profile.role === 'Student' ? 'Student ID' : 'Staff ID'}</dt><dd>{profile.institutionalId}</dd></div>
        {profile.programme && <div><dt>Programme</dt><dd>{profile.programme}</dd></div>}
        {profile.department && <div><dt>Department</dt><dd>{profile.department}</dd></div>}
        {profile.office && <div><dt>Office</dt><dd>{profile.office}</dd></div>}
      </dl>
    </section></>;
}

function Inbox() {
  const { profile, inbox, announce } = usePortal();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const path = profile.role === 'Student' ? 'consultations' : 'requests';

  async function read(id?: number) {
    setBusy(true);
    setError('');
    try {
      await api(id ? `/notifications/${id}/read` : '/notifications/read', 'PATCH');
      inbox.refresh();
      announce(id ? 'Notification marked as read.' : 'All notifications marked as read.');
    } catch (problem) { setError(message(problem)); }
    finally { setBusy(false); }
  }

  return <><PageHead title="Notifications" description="Updates about your consultation requests and decisions."
    action={<button className="button secondary" type="button" onClick={() => void read()} disabled={busy || !inbox.data?.some((item) => !item.readAt)}>Mark all as read</button>} />
    <ErrorNotice error={error || inbox.error} retry={inbox.error ? inbox.refresh : undefined} />
    <section className="card notifications">
      {inbox.loading && !inbox.data && <Loading />}
      {!inbox.loading && !inbox.error && !inbox.data?.length && <Empty title="You're all caught up" detail="New consultation updates will appear here." />}
      {inbox.data?.map((item) => <article key={item.id} className={`notice-row ${item.readAt ? '' : 'unread'}`}>
        <span className="notice-icon"><Activity size={17} /></span><div><Link to={`/${path}?appointment=${item.appointmentId}`}>{item.title}</Link>
          <p>{item.message}</p><small>{formatDate(item.at, { dateStyle: 'medium', timeStyle: 'short' })}</small></div>
        {!item.readAt && <button type="button" className="text-button" disabled={busy} onClick={() => void read(item.id)}>Mark as read</button>}</article>)}
    </section></>;
}
