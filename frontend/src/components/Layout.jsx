import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Files, LayoutTemplate, Settings, ScrollText, LogOut, Menu, Plus, ChevronDown } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { api } from '../api.js';
import { DocIcon } from './ui.jsx';

export default function Layout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [types, setTypes] = useState({});
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => { api.get('/doc-types').then(setTypes).catch(() => {}); }, []);

  const link = ({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-gold-500 text-navy-950' : 'text-navy-100 hover:bg-navy-800'}`;
  const close = () => setOpen(false);

  return (
    <div className="min-h-screen lg:flex">
      {open && <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={close} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-navy-900 p-4 transition lg:static ${open ? '' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="mb-6 flex items-center gap-3 px-2 py-2">
          <div className="grid h-10 w-10 place-items-center rounded-lg bg-gold-500 font-serif text-lg font-bold text-navy-950">N</div>
          <div><div className="font-serif text-lg font-bold leading-none text-white">Neuronix</div><div className="mt-1 text-[10px] uppercase tracking-[0.2em] text-gold-300">Administration</div></div>
        </div>
        <nav className="space-y-1" onClick={close}>
          <NavLink to="/" end className={link}><LayoutDashboard size={18} />Dashboard</NavLink>
          <NavLink to="/documents" className={link}><Files size={18} />Documents</NavLink>
          <NavLink to="/templates" className={link}><LayoutTemplate size={18} />Templates</NavLink>
        </nav>
        <div className="mb-2 mt-6 px-3 text-[11px] font-semibold uppercase tracking-widest text-gold-300">Create</div>
        <nav className="space-y-1" onClick={close}>
          {Object.values(types).map((t) => (
            <NavLink key={t.key} to={`/create/${t.key}`} className={link}><DocIcon name={t.icon} size={18} />{t.label}</NavLink>
          ))}
        </nav>
        <div className="mt-auto space-y-1 border-t border-navy-800 pt-4" onClick={close}>
          <NavLink to="/settings" className={link}><Settings size={18} />Company settings</NavLink>
          <NavLink to="/audit" className={link}><ScrollText size={18} />Audit log</NavLink>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-navy-100 bg-white/90 px-4 py-3 backdrop-blur lg:px-8">
          <button className="rounded p-2 hover:bg-navy-50 lg:hidden" onClick={() => setOpen(true)}><Menu size={20} /></button>
          <div className="hidden text-sm text-navy-700 lg:block">Company Administration &amp; Document Portal</div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <button className="btn-gold btn-sm" onClick={() => setMenu(!menu)}><Plus size={14} />New document<ChevronDown size={14} /></button>
              {menu && (
                <div className="absolute right-0 mt-2 w-52 rounded-lg border border-navy-100 bg-white py-1 shadow-lg" onClick={() => setMenu(false)}>
                  {Object.values(types).map((t) => <button key={t.key} className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm hover:bg-navy-50" onClick={() => nav(`/create/${t.key}`)}><DocIcon name={t.icon} size={16} />{t.label}</button>)}
                </div>
              )}
            </div>
            <div className="hidden text-right text-xs sm:block"><div className="font-semibold text-navy-900">{user.name}</div><div className="text-navy-700/70">{user.email}</div></div>
            <button className="btn-ghost btn-sm" onClick={logout} title="Sign out"><LogOut size={14} />Sign out</button>
          </div>
        </header>
        <main className="p-4 lg:p-8"><Outlet context={{ types }} /></main>
      </div>
    </div>
  );
}
