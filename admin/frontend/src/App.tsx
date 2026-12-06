import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowDownLeft, ArrowUpRight, ChevronRight, ClipboardList, FlaskConical, LogOut, Menu, Package, Plus, RefreshCw, Settings, X } from 'lucide-react';
import { api, initials } from './api';
import { Brand, Busy, ErrorMessage } from './components';
import { Inventory, Movements, WorkspaceSettings } from './pages';
import { WorkspaceDrawer } from './forms';
import type { DrawerState, Page, User, Workspace } from './types';

const pages = [
  { id: 'inventory' as const, label: 'Inventory', icon: Package },
  { id: 'movements' as const, label: 'Stock history', icon: ClipboardList },
];
const pageFromHash = (): Page => {
  const route = location.hash.slice(1).split('?')[0];
  return route === 'movements' || route === 'settings' ? route : 'inventory';
};

function Login({ onLogin, notice }: { onLogin: (user: User) => void; notice: string }) {
  const [email, setEmail] = useState('admin@threadstock.local'), [password, setPassword] = useState('Admin123!');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [show, setShow] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const result = await api<{ user: User }>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
      onLogin(result.user);
    } catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }
  return <main className="admin-login"><div className="admin-login-content">
    <Brand small /><h1>Admin sign in</h1><p className="login-description">Manage your materials and keep track of stock.</p>
    {notice && <p className="login-description" role="status">{notice}</p>}
    <form onSubmit={submit}>
      <ErrorMessage message={error} />
      <label>Email address<input type="email" name="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required maxLength={200} /></label>
      <label>Password<span className="password-field"><input type={show ? 'text' : 'password'} name="password" aria-label="Password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required maxLength={128} /><button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? 'Hide' : 'Show'}</button></span></label>
      <button className="button primary login-submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
    <p className="admin-demo-note">Local demo · One administrator<br />Email: <code>admin@threadstock.local</code><br />Password: <code>Admin123!</code></p>
  </div></main>;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null), [authLoading, setAuthLoading] = useState(true);
  const [sessionNotice, setSessionNotice] = useState('');
  const [data, setData] = useState<Workspace | null>(null), [loadError, setLoadError] = useState(''), [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState<Page>(pageFromHash), [drawer, setDrawer] = useState<DrawerState>(null);
  const [mobile, setMobile] = useState(false), [toast, setToast] = useState(''), [query, setQuery] = useState(''), [stockFilter, setStockFilter] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    api<{ user: User }>('/auth/me').then(r => setUser(r.user)).catch(() => {}).finally(() => setAuthLoading(false));
    const expired = () => { setSessionNotice('Your session has ended. Sign in to continue.'); setUser(null); setData(null); setDrawer(null); setMobile(false); setToast(''); };
    window.addEventListener('session-expired', expired);
    return () => window.removeEventListener('session-expired', expired);
  }, []);
  const refresh = useCallback(async () => {
    setRefreshing(true);
    try { const result = await api<Workspace>('/workspace'); setData(result); setUser(result.user); setLoadError(''); }
    catch (error) { setLoadError((error as Error).message); }
    finally { setRefreshing(false); }
  }, []);
  useEffect(() => { if (user && !data) void refresh(); }, [user, data, refresh]);
  useEffect(() => {
    const change = () => { setPage(pageFromHash()); setMobile(false); };
    window.addEventListener('hashchange', change); return () => window.removeEventListener('hashchange', change);
  }, []);
  useEffect(() => { document.title = (page === 'settings' ? 'Settings' : pages.find(p => p.id === page)?.label) + ' · Jessy Apparel'; }, [page]);
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(''), 4500); return () => clearTimeout(id); }, [toast]);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === '/' && !drawer && !(e.target instanceof HTMLElement && (e.target.matches('input, textarea, select') || e.target.isContentEditable))) {
        e.preventDefault(); searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handler); return () => window.removeEventListener('keydown', handler);
  }, [drawer]);
  function navigate(next: Page) { setPage(next); location.hash = next; setMobile(false); }
  async function saved(message: string) { await refresh(); setDrawer(null); setToast(message); }
  async function logout() {
    try {
      await api('/auth/logout', { method: 'POST' });
      setUser(null); setData(null); setDrawer(null); setMobile(false); setQuery(''); setStockFilter(''); setSessionNotice(''); navigate('inventory');
    } catch (error) { setToast((error as Error).message); }
  }
  if (authLoading) return <Busy label="Opening inventory…" />;
  if (!user) return <Login notice={sessionNotice} onLogin={u => { setSessionNotice(''); setToast(''); setUser(u); setData(null); }} />;
  return <div className="app-shell">
    {mobile && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setMobile(false)} />}
    <aside className={'sidebar ' + (mobile ? 'is-open' : '')}>
      <div className="sidebar-brand"><Brand small /><button className="icon-button mobile-close" onClick={() => setMobile(false)} aria-label="Close navigation"><X size={20} /></button></div>
      <nav aria-label="Main navigation">{pages.map(p => <a key={p.id} href={'#' + p.id} className={'nav-item ' + (page === p.id ? 'active' : '')} onClick={e => { e.preventDefault(); navigate(p.id); }} aria-current={page === p.id ? 'page' : undefined}><p.icon size={18} /><span>{p.label}</span></a>)}</nav>
      <div className="sidebar-bottom">
        <a href="#settings" className={'nav-item ' + (page === 'settings' ? 'active' : '')} aria-current={page === 'settings' ? 'page' : undefined} onClick={e => { e.preventDefault(); navigate('settings'); }}><Settings size={18} /><span>Settings</span></a>
        <div className="sidebar-local"><span className="connection-dot" /><div><strong>Saved on this computer</strong></div></div>
        <button className="sidebar-account" onClick={() => navigate('settings')}><span className="avatar">{initials(user.name)}</span><span><strong>{user.name}</strong><small>Administrator</small></span><ChevronRight size={16} /></button>
        <button className="signout" onClick={logout}><LogOut size={15} />Sign out</button>
      </div>
    </aside>
    <div className="workspace-main">
      <header className="topbar"><div className="topbar-left"><button className="icon-button mobile-menu" aria-label="Open navigation" aria-expanded={mobile} onClick={() => setMobile(true)}><Menu size={21} /></button><span className="breadcrumb">Tailor shop inventory</span></div><div className="topbar-actions">{data && <button className="icon-button" title={refreshing ? 'Refreshing inventory…' : 'Refresh inventory'} aria-label="Refresh inventory" disabled={refreshing || !!drawer} onClick={() => void refresh()}><RefreshCw size={17} className={refreshing ? 'spin' : undefined} /></button>}<span className="demo-label"><FlaskConical size={13} />Demo data</span></div></header>
      <main className="main-content">
        {!data ? loadError ? <div className="load-error"><ErrorMessage message={loadError} /><button className="button" onClick={refresh}>Try again</button></div> : <Busy /> : <>
          <div className="page-heading"><div><h1>{page === 'inventory' ? 'Inventory' : page === 'movements' ? 'Stock history' : 'Settings'}</h1><p>{page === 'inventory' ? 'Find a material, check stock, or record a change.' : page === 'movements' ? 'Every stock in, stock out, and count adjustment.' : 'Your admin profile and optional supplier details.'}</p></div>
            {page !== 'settings' && <div className="heading-actions">
              <button className={'button ' + (page === 'movements' ? 'primary' : '')} onClick={() => setDrawer({ kind: 'movement', type: 'receive' })}><ArrowDownLeft size={17} />Stock in</button>
              <button className="button" onClick={() => setDrawer({ kind: 'movement', type: 'issue' })}><ArrowUpRight size={17} />Stock out</button>
              {page === 'inventory' && <button className="button primary" onClick={() => setDrawer({ kind: 'item' })}><Plus size={17} />Add material</button>}
            </div>}
          </div>
          {loadError && <ErrorMessage message={loadError} />}
          <div aria-busy={refreshing}>
            {page === 'inventory' && <Inventory data={data} query={query} setQuery={setQuery} stockFilter={stockFilter} setStockFilter={setStockFilter} open={setDrawer} notify={setToast} searchRef={searchRef} />}
            {page === 'movements' && <Movements data={data} open={setDrawer} notify={setToast} />}
            {page === 'settings' && <WorkspaceSettings data={data} open={setDrawer} refresh={refresh} notify={setToast} />}
          </div>
          <footer className="workspace-footer"><span>Jessy Apparel · Local inventory</span><span>Sample materials and suppliers</span></footer>
        </>}
      </main>
    </div>
    {drawer && data && <WorkspaceDrawer key={drawer.kind + '-' + ('item' in drawer ? drawer.item?.id || 'new' : '') + '-' + ('copyFrom' in drawer ? drawer.copyFrom?.id || '' : '')} state={drawer} data={data} onClose={() => setDrawer(null)} onSaved={saved} open={setDrawer} />}
    {toast && <div className="toast" role="status"><span>{toast}</span><button className="icon-button" aria-label="Dismiss notification" onClick={() => setToast('')}><X size={16} /></button></div>}
  </div>;
}
