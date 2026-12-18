import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Bell, CalendarDays, ChartNoAxesCombined, CircleHelp, Flower2, Home, LogOut, Menu, Plus, Settings, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';

const links = [
  { to: '/dashboard', labelKey: 'overview', icon: Home },
  { to: '/periods', labelKey: 'periodRecords', icon: Plus },
  { to: '/calendar', labelKey: 'cycleCalendar', icon: CalendarDays },
  { to: '/analytics', labelKey: 'cycleInsights', icon: ChartNoAxesCombined },
  { to: '/notifications', labelKey: 'notifications', icon: Bell },
  { to: '/chatbot', labelKey: 'chatbot', icon: CircleHelp },
  { to: '/settings', labelKey: 'settings', icon: Settings },
];

export default function AppShell() {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  async function signOut() { await logout(); navigate('/'); }
  return <div className="app-shell">
    {open && <button className="sidebar-scrim" aria-label="Close navigation" onClick={() => setOpen(false)} />}
    <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
      <div className="sidebar-brand"><NavLink className="brand" to="/dashboard"><span className="brand-mark">S</span> SheCycle</NavLink><button className="icon-button mobile-only" onClick={() => setOpen(false)} aria-label="Close menu"><X size={19} /></button></div>
      <p className="sidebar-caption">YOUR SPACE</p>
      <nav className="side-nav">{links.map(({ to, labelKey, icon: Icon }) => <NavLink key={to} to={to} onClick={() => setOpen(false)} className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}><Icon size={18} /><span>{t(labelKey)}</span></NavLink>)}</nav>
      <div className="sidebar-bottom"><div className="profile-chip"><span className="avatar">{user?.name?.slice(0, 1).toUpperCase() || 'S'}</span><span className="profile-text"><strong>{user?.name}</strong><small>{user?.email}</small></span></div><button className="side-link logout-button" onClick={signOut}><LogOut size={18} /><span>{t('logout')}</span></button></div>
    </aside>
    <main className="app-main"><header className="app-topbar"><button className="icon-button mobile-only" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={21} /></button><div className="topbar-greeting">A gentle space to understand your cycle</div><NavLink className="topbar-help" to="/chatbot"><Flower2 size={17} /> Here for you</NavLink></header><div className="page-content"><Outlet /></div></main>
  </div>;
}
