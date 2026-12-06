import { useEffect, useMemo, useState, type Dispatch, type FormEvent, type RefObject, type SetStateAction } from 'react';
import { ArrowDownToLine, ArrowUpDown, ChevronRight, Pencil, Plus, Search, Upload, X } from 'lucide-react';
import { api, download, number, unitLabel } from './api';
import { Empty, ErrorMessage, MaterialName, MovementTable, Pagination, SaveButton, Status } from './components';
import type { DrawerState, Workspace } from './types';

type Shared = { data: Workspace; open: Dispatch<SetStateAction<DrawerState>> };
type Notify = { notify: (message: string) => void };

export function Inventory({ data, query, setQuery, stockFilter, setStockFilter, open, notify, searchRef }: Shared & Notify & {
  query: string; setQuery: (s: string) => void; stockFilter: string; setStockFilter: (s: string) => void; searchRef: RefObject<HTMLInputElement | null>;
}) {
  const [category, setCategory] = useState(''), [supplier, setSupplier] = useState(''), [page, setPage] = useState(1);
  const [sort, setSort] = useState<'name' | 'quantity'>('name'), [direction, setDirection] = useState(1), [downloading, setDownloading] = useState(false);
  useEffect(() => setPage(1), [query, category, supplier, stockFilter, sort, direction]);
  const search = query.trim().toLowerCase();
  const filtered = useMemo(() => data.items.filter(i =>
    (!search || [i.name, i.sku, i.color, i.location, i.supplierName].join(' ').toLowerCase().includes(search)) &&
    (!category || i.category === category) && (!supplier || (supplier === 'unassigned' ? i.supplierId === null : String(i.supplierId) === supplier)) &&
    (!stockFilter || (stockFilter === 'attention' ? i.status !== 'In stock' : i.status === stockFilter))
  ).sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : a.quantity - b.quantity) * direction), [data.items, search, category, supplier, stockFilter, sort, direction]);
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / 10)));
  function toggleSort(key: typeof sort) { if (sort === key) setDirection(-direction); else { setSort(key); setDirection(1); } }
  function clearFilters() { setQuery(''); setCategory(''); setSupplier(''); setStockFilter(''); }
  async function exportFile(restock=false) {
    setDownloading(true);
    try { const q = new URLSearchParams({ q: query.trim(), category, supplier, status: stockFilter }); const kind = restock ? 'restock' : 'inventory'; await download('/export/' + kind + '?' + q, 'jessy-apparel-' + kind + '.xlsx'); notify(restock ? 'Restock list downloaded.' : 'Inventory workbook downloaded.'); }
    catch (error) { notify((error as Error).message); }
    finally { setDownloading(false); }
  }
  return <>
    <div className="inventory-tabs" aria-label="Inventory view">
      <button className={!stockFilter ? 'active' : ''} aria-pressed={!stockFilter} onClick={() => setStockFilter('')}>All materials<span>{data.items.length}</span></button>
      <button className={stockFilter === 'attention' ? 'active' : ''} aria-pressed={stockFilter === 'attention'} onClick={() => setStockFilter('attention')}>Low stock<span className="tab-alert">{data.items.filter(i => i.status !== 'In stock').length}</span></button>
      <button className={stockFilter === 'Out of stock' ? 'active' : ''} aria-pressed={stockFilter === 'Out of stock'} onClick={() => setStockFilter('Out of stock')}>Out of stock<span>{data.items.filter(i => i.quantity === 0).length}</span></button>
    </div>
    <section className="panel inventory-panel">
      <div className="table-toolbar">
        <div className="search-field"><Search size={17} /><input ref={searchRef} value={query} onChange={e => setQuery(e.target.value)} placeholder="Search name, code, or color…" aria-label="Search materials" />{query ? <button className="icon-button" aria-label="Clear search" onClick={() => setQuery('')}><X size={15} /></button> : <kbd>/</kbd>}</div>
        <select aria-label="Filter category" value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>{data.categories.map(c => <option key={c}>{c}</option>)}</select>
        <select aria-label="Filter supplier" value={supplier} onChange={e => setSupplier(e.target.value)}><option value="">All suppliers</option><option value="unassigned">No supplier assigned</option>{data.suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <details className="excel-tools"><summary>Excel tools</summary><div className="excel-tools-actions"><button className="button" onClick={() => open({ kind: 'import' })}><Upload size={15} />Import</button><button className="button" onClick={() => exportFile()} disabled={downloading}><ArrowDownToLine size={15} />{downloading ? 'Exporting…' : 'Export'}</button><button className="button" onClick={() => exportFile(true)} disabled={downloading}><ArrowDownToLine size={15} />Restock list</button></div></details>
      </div>
      <div className="table-context"><span><strong>{filtered.length}</strong> {filtered.length === 1 ? 'material' : 'materials'}</span>{(query || category || supplier || stockFilter) && <button className="text-button" onClick={clearFilters}>Clear filters<X size={13} /></button>}</div>
      <div className="table-scroll"><table className="inventory-table"><thead><tr>
        <th aria-sort={sort === 'name' ? direction === 1 ? 'ascending' : 'descending' : 'none'}><button onClick={() => toggleSort('name')} className="table-sort">Material<ArrowUpDown size={13} /></button></th><th className="category-cell">Category</th>
        <th className="numeric" aria-sort={sort === 'quantity' ? direction === 1 ? 'ascending' : 'descending' : 'none'}><button onClick={() => toggleSort('quantity')} className="table-sort">On hand<ArrowUpDown size={13} /></button></th><th className="stock-status-cell">Status</th><th className="item-actions"><span className="sr-only">Actions</span></th>
      </tr></thead><tbody>{filtered.slice((currentPage - 1) * 10, currentPage * 10).map(item => <tr key={item.id}>
        <td><MaterialName item={item} onClick={() => open({ kind: 'detail', item })} /></td><td className="muted category-cell">{item.category}</td>
        <td className="numeric quantity-cell"><strong>{number(item.quantity)}</strong> <span>{unitLabel(item.unit, item.quantity)}</span><small>Low at {number(item.reorderLevel)} {unitLabel(item.unit, item.reorderLevel)}</small><div className="mobile-stock-status"><Status item={item} /></div></td>
        <td className="stock-status-cell"><Status item={item} /></td><td className="item-actions"><button className="icon-button row-open" aria-label={'View ' + item.name} onClick={() => open({ kind: 'detail', item })}><ChevronRight size={17} /></button></td>
      </tr>)}</tbody></table>{!filtered.length && <Empty title={data.items.length ? 'No materials found' : 'Add your first material'} description={data.items.length ? 'Try another search or clear the filters.' : 'Add a material and its starting stock to begin.'} action={<button className="button" onClick={() => data.items.length ? clearFilters() : open({ kind: 'item' })}>{data.items.length ? 'Clear filters' : 'Add material'}</button>} />}</div>
      <Pagination page={currentPage} total={filtered.length} onChange={setPage} />
    </section>
    <p className="inventory-note">Select a material for details, stock in/out, or a count correction.</p>
  </>;
}

export function Movements({ data, open, notify }: Shared & Notify) {
  const [query, setQuery] = useState(''), [type, setType] = useState(''), [page, setPage] = useState(1), [busy, setBusy] = useState(false);
  const [from, setFrom] = useState(''), [to, setTo] = useState('');
  const itemFromHash = () => new URLSearchParams(location.hash.split('?')[1] || '').get('item') || '';
  const [itemId, setItemId] = useState(itemFromHash);
  useEffect(() => {
    const change = () => setItemId(itemFromHash());
    window.addEventListener('hashchange', change);return () => window.removeEventListener('hashchange', change);
  }, []);
  useEffect(() => setPage(1), [query, type, from, to, itemId]);
  const search = query.trim().toLowerCase(), invalidRange = !!from && !!to && from > to;
  const start = from ? Date.parse(from + 'T00:00:00+08:00') : -Infinity;
  const end = to ? Date.parse(to + 'T23:59:59.999+08:00') : Infinity;
  const hasFilters = !!(query || type || from || to || itemId);
  function selectItem(value: string) { setItemId(value); location.hash = value ? 'movements?item=' + encodeURIComponent(value) : 'movements'; }
  function clearFilters() { setQuery(''); setType(''); setFrom(''); setTo(''); selectItem(''); }
  const filtered = invalidRange ? [] : data.movements.filter(m =>
    (!search || [m.itemName, m.sku, m.reference, m.reason].join(' ').toLowerCase().includes(search)) &&
    (!type || m.type === type) && (!itemId || String(m.itemId) === itemId) && Date.parse(m.createdAt) >= start && Date.parse(m.createdAt) <= end);
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / 10)));
  async function exportFile() {
    setBusy(true);
    try { await download('/export/movements?' + new URLSearchParams({ q: query.trim(), type, from, to, item: itemId }), 'jessy-apparel-movements.xlsx'); notify('Stock history downloaded.'); }
    catch (error) { notify((error as Error).message); }
    finally { setBusy(false); }
  }
  return <section className="panel"><div className="table-toolbar">
    <div className="search-field"><Search size={17} /><input aria-label="Search movements" placeholder="Search material or reference…" value={query} onChange={e => setQuery(e.target.value)} /></div>
    <select aria-label="Movement type" value={type} onChange={e => setType(e.target.value)}><option value="">All changes</option><option value="receive">Stock in</option><option value="issue">Stock out</option><option value="adjust">Count corrected</option><option value="opening">Starting stock</option></select>
    <select aria-label="Filter history material" value={itemId} onChange={e => selectItem(e.target.value)}><option value="">All materials</option>{[...data.items].sort((a,b) => a.name.localeCompare(b.name)).map(i => <option key={i.id} value={i.id}>{i.sku} / {i.name}</option>)}{itemId && !data.items.some(i => String(i.id) === itemId) && <option value={itemId}>Unavailable material</option>}</select>
    <button className="button" onClick={exportFile} disabled={busy || invalidRange}><ArrowDownToLine size={15} />{busy ? 'Exporting…' : 'Export history'}</button>
  </div>
    <details className="history-filter-options"><summary>Date filters{(from || to) && ' · Active'}</summary><div className="history-filters"><label>From date<input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label><label>To date<input type="date" value={to} onChange={e => setTo(e.target.value)} aria-invalid={invalidRange} aria-describedby={invalidRange ? 'date-range-error' : undefined} /></label></div>{invalidRange && <p id="date-range-error" className="field-help" role="alert">Choose an end date on or after the start date.</p>}</details>
    <div className="table-context"><span><strong>{filtered.length}</strong> {filtered.length === 1 ? 'stock change' : 'stock changes'} · Philippine time</span>{hasFilters && <button className="text-button" onClick={clearFilters}>Clear filters<X size={13} /></button>}</div>
    <MovementTable movements={filtered.slice((currentPage - 1) * 10, currentPage * 10)} emptyAction={hasFilters ? <button className="button" onClick={clearFilters}>Clear filters</button> : undefined} onItem={id => { const item = data.items.find(i => i.id === id); if (item) open({ kind: 'detail', item }); }} />
    <Pagination page={currentPage} total={filtered.length} onChange={setPage} />
  </section>;
}

export function WorkspaceSettings({ data, open, refresh, notify }: Shared & Notify & { refresh: () => Promise<void> }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [backingUp, setBackingUp] = useState(false), [backupError, setBackupError] = useState('');
  async function backup() {
    setBackingUp(true); setBackupError('');
    try {
      const day = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
      await download('/backup', 'jessy-apparel-backup-' + day + '.sqlite'); notify('Database backup downloaded.');
    } catch (error) { setBackupError((error as Error).message); }
    finally { setBackingUp(false); }
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(''); setBusy(true);
    const form = new FormData(e.currentTarget);
    try { await api('/profile', { method: 'PATCH', body: JSON.stringify({ name: form.get('name') }) }); await refresh(); notify('Admin name updated.'); }
    catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }
  return <div className="settings-sections">
    <section className="panel settings-profile"><div className="panel-heading"><div><h2>Administrator</h2><p>One account manages this inventory.</p></div></div>
      <form onSubmit={save} className="settings-form"><ErrorMessage message={error} /><div className="form-grid"><label>Display name<input name="name" defaultValue={data.user.name} required minLength={2} maxLength={100} /></label><label>Email address<input value={data.user.email} readOnly className="readonly" /></label></div><div className="profile-form-bottom"><SaveButton busy={busy} /></div></form>
    </section>
    <details className="panel supplier-settings"><summary>Suppliers <span className="muted">Optional · {data.suppliers.length} saved</span></summary><div className="panel-heading"><p>Track where a material comes from when needed.</p><button className="button" onClick={() => open({ kind: 'supplier' })}><Plus size={15} />Add supplier</button></div>
      <ul className="supplier-list">{data.suppliers.map(s => <li key={s.id}><span><strong>{s.name}</strong><small>{[s.contact, s.phone, s.email].filter(Boolean).join(' · ') || 'No contact details'}</small></span><button className="icon-button" aria-label={'Edit ' + s.name} onClick={() => open({ kind: 'supplier', supplier: s })}><Pencil size={16} /></button></li>)}</ul>
    </details>
    <details className="panel backup-settings"><summary>Backups <span className="muted">Keep a local copy</span></summary><div className="backup-content"><p>Download a complete copy of your inventory, stock history, suppliers, and administrator account.</p><p>The file includes sign-in data. Keep it private and store a copy outside this computer.</p><ErrorMessage message={backupError} /><button className="button" onClick={backup} disabled={backingUp}><ArrowDownToLine size={16} />{backingUp ? 'Preparing backup…' : 'Download backup'}</button></div></details>
    <p className="settings-storage">Saved on this computer · Philippine peso (PHP) · Philippine time</p>
  </div>;
}
