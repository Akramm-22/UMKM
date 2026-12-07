import { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import {
  Users, Storefront, SealCheck, Prohibit, MagnifyingGlass, WarningCircle, CircleNotch, ArrowCounterClockwise, ShieldStar, User,
} from '@phosphor-icons/react';
import { authConfig } from '../../lib/businessApi.js';
import { useCountTo, useStaggerIn, useTilt } from '../../lib/gsap.js';

const TABS = [
  { key: 'semua', label: 'Semua' },
  { key: 'pelaku', label: 'Pelaku' },
  { key: 'konsumen', label: 'Konsumen' },
  { key: 'ditangguhkan', label: 'Ditangguhkan' },
];
const ROLE = {
  admin: { label: 'Admin', cls: 'bg-navy-800 text-yellow-400', icon: ShieldStar },
  pelaku: { label: 'Pelaku', cls: 'bg-success/10 text-success', icon: Storefront },
  konsumen: { label: 'Konsumen', cls: 'bg-blue-100 text-navy-600', icon: User },
};
const TONE = {
  navy: ['bg-navy-800 text-blue-50', 'text-yellow-400', 'text-blue-300'],
  green: ['bg-white border border-blue-200', 'text-success', 'text-navy-500'],
  blue: ['bg-white border border-blue-200', 'text-info', 'text-navy-500'],
  red: ['bg-white border border-blue-200', 'text-danger', 'text-navy-500'],
};

const initials = (name = '') => name.replace(/\(.*?\)/g, '').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';
const joined = (iso) => new Date(iso).toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });

function UserStat({ code, label, value, icon: Icon, tone }) {
  const num = useCountTo(value);
  const tilt = useTilt(4);
  const [box, accent, muted] = TONE[tone];
  return (
    <div ref={tilt} className={`relative overflow-hidden rounded-2xl p-4 ${box}`}>
      {tone === 'navy' && <span className="pointer-events-none absolute inset-0 bg-contour-dark opacity-50" aria-hidden="true" />}
      <div className="relative flex items-center justify-between">
        <span className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded ${tone === 'navy' ? 'bg-yellow-500 text-navy-900' : 'bg-navy-800 text-yellow-400'}`}>{code}</span>
        <Icon size={20} weight="duotone" className={accent} />
      </div>
      <p ref={num} className="relative font-data font-bold text-3xl tabular-nums mt-3">0</p>
      <p className={`relative text-[11px] font-semibold ${muted}`}>{label}</p>
    </div>
  );
}

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const [hasMore, setHasMore] = useState(false);

  async function load(after, signal) {
    setError('');
    setLoading(true);
    try {
      const { data } = await axios.get('/api/admin/users', { ...authConfig(), params: { after }, signal });
      setUsers(list => after ? [...list, ...data] : data);
      setHasMore(data.length === 100);
    } catch (err) {
      if (!axios.isCancel(err)) setError('Daftar pengguna gagal dimuat.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    load(0, controller.signal);
    return () => controller.abort();
  }, []);

  async function toggleUser(user) {
    setBusy(user.id);
    setError('');
    try {
      const { data } = await axios.patch(`/api/admin/users/${user.id}/status`, { suspended: !user.suspended_at }, authConfig());
      setUsers(list => list.map(item => item.id === data.id ? { ...item, ...data } : item));
    } catch (err) {
      setError(err.response?.data?.message ?? 'Status akun gagal diperbarui.');
    } finally {
      setBusy(null);
    }
  }

  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('semua');
  const listRef = useRef(null);
  useStaggerIn(listRef, [tab, loading]);

  const stats = useMemo(() => ({
    total: users.length,
    pelaku: users.filter((u) => u.role !== 'admin' && u.account_type === 'pelaku').length,
    verified: users.filter((u) => u.email_verified_at).length,
    suspended: users.filter((u) => u.suspended_at).length,
  }), [users]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      const okTab = tab === 'semua'
        || (tab === 'ditangguhkan' ? Boolean(u.suspended_at) : u.role !== 'admin' && u.account_type === tab);
      const okQ = !q || `${u.name} ${u.phone} ${u.email ?? ''}`.toLowerCase().includes(q);
      return okTab && okQ;
    });
  }, [users, query, tab]);

  return (
    <div className="mt-5 space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <UserStat code="P1" label="Total akun" value={stats.total} icon={Users} tone="navy" />
        <UserStat code="P2" label="Pelaku usaha" value={stats.pelaku} icon={Storefront} tone="green" />
        <UserStat code="P3" label="Email terverifikasi" value={stats.verified} icon={SealCheck} tone="blue" />
        <UserStat code="P4" label="Ditangguhkan" value={stats.suspended} icon={Prohibit} tone="red" />
      </div>

      <section className="bg-white border border-blue-200 rounded-2xl overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 px-4 sm:px-5 py-3.5 border-b border-blue-100">
          <div className="flex bg-blue-50 ring-1 ring-blue-200 rounded-xl p-1 overflow-x-auto no-scrollbar" role="tablist" aria-label="Filter pengguna">
            {TABS.map((t) => (
              <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
                className={`shrink-0 text-xs font-bold px-3 py-1.5 rounded-lg transition-colors ${tab === t.key ? 'bg-navy-800 text-yellow-400 shadow' : 'text-navy-600 hover:text-navy-900'}`}>
                {t.label}
              </button>
            ))}
          </div>
          <label className="flex-1 min-w-[12rem] flex items-center gap-2 bg-blue-50 ring-1 ring-blue-200 focus-within:ring-navy-600 rounded-xl px-3 py-2 transition-shadow">
            <MagnifyingGlass size={15} className="text-navy-500 shrink-0" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama, nomor HP, atau email…" aria-label="Cari pengguna" className="w-full bg-transparent text-sm outline-none placeholder:text-navy-500/60" />
          </label>
          <p className="font-mono text-[11px] text-navy-500">{shown.length} / {users.length} akun</p>
        </div>

        {error && <p role="alert" className="m-4 flex items-center gap-2 text-sm text-danger bg-danger/10 rounded-xl px-3.5 py-2.5"><WarningCircle size={16} /> {error}</p>}

        <div className="hidden md:grid grid-cols-[minmax(0,2.2fr)_minmax(0,1.2fr)_8rem_8rem_9rem] gap-4 px-5 py-2.5 bg-blue-50/70 font-mono text-[10px] font-bold tracking-wider uppercase text-navy-500">
          <span>Pengguna</span><span>Kontak</span><span>Peran</span><span>Status</span><span className="text-right">Aksi</span>
        </div>

        <ul ref={listRef} className="divide-y divide-blue-100">
          {shown.map((user) => {
            const role = user.role === 'admin' ? ROLE.admin : ROLE[user.account_type] ?? ROLE.konsumen;
            return (
              <li key={user.id} data-rise className="grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,2.2fr)_minmax(0,1.2fr)_8rem_8rem_9rem] items-center gap-x-4 gap-y-2 px-4 sm:px-5 py-3.5 hover:bg-blue-50/60 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-10 h-10 shrink-0 rounded-2xl flex items-center justify-center font-heading font-extrabold text-sm ${user.suspended_at ? 'bg-danger/10 text-danger' : 'bg-navy-800 text-yellow-400'}`}>{initials(user.name)}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate">{user.name}</p>
                    <p className="text-[11px] text-navy-500 truncate">{user.email ?? 'Tanpa email'}{user.created_at ? ` · sejak ${joined(user.created_at)}` : ''}</p>
                  </div>
                </div>
                <p className="hidden md:block font-mono text-xs text-navy-700 truncate">{user.phone}</p>
                <span className={`hidden md:inline-flex w-fit items-center gap-1.5 text-[11px] font-bold px-2 py-1 rounded-lg ${role.cls}`}><role.icon size={12} weight="bold" /> {role.label}</span>
                <span className={`hidden md:inline-flex items-center gap-1.5 text-[11px] font-bold ${user.suspended_at ? 'text-danger' : 'text-success'}`}>
                  <span className={`w-2 h-2 rounded-full ${user.suspended_at ? 'bg-danger' : 'bg-success'}`} /> {user.suspended_at ? 'Ditangguhkan' : 'Aktif'}
                </span>
                <div className="flex justify-end">
                  {user.role !== 'admin' ? (
                    <button type="button" disabled={busy !== null} onClick={() => toggleUser(user)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors disabled:opacity-50 ${user.suspended_at
                        ? 'bg-success/10 text-success hover:bg-success/15'
                        : 'ring-1 ring-blue-200 text-navy-700 hover:ring-danger/40 hover:text-danger hover:bg-danger/5'}`}>
                      {busy === user.id ? <CircleNotch size={13} className="animate-spin" /> : user.suspended_at ? <ArrowCounterClockwise size={13} /> : <Prohibit size={13} />}
                      {user.suspended_at ? 'Pulihkan' : 'Tangguhkan'}
                    </button>
                  ) : <span className="font-mono text-[10px] text-navy-500">akun utama</span>}
                </div>
                <p className="md:hidden col-span-2 flex flex-wrap items-center gap-2 text-[11px] text-navy-500 -mt-1 pl-[3.25rem]">
                  <span className="font-mono">{user.phone}</span>
                  <span className={`inline-flex items-center gap-1 font-bold px-1.5 py-0.5 rounded-md ${role.cls}`}>{role.label}</span>
                  <span className={user.suspended_at ? 'text-danger font-bold' : 'text-success font-bold'}>{user.suspended_at ? 'Ditangguhkan' : 'Aktif'}</span>
                </p>
              </li>
            );
          })}
        </ul>

        {loading && (
          <div className="p-4 space-y-2" role="status" aria-label="Memuat akun">
            {[0, 1, 2].map((i) => <div key={i} className="h-12 rounded-xl bg-blue-50 animate-pulse" />)}
          </div>
        )}
        {!loading && !error && shown.length === 0 && (
          <div className="text-center py-12 px-6">
            <span className="mx-auto w-12 h-12 rounded-2xl bg-blue-100 text-navy-500 flex items-center justify-center"><Users size={22} /></span>
            <p className="font-heading font-bold mt-3">{users.length ? 'Tidak ada akun yang cocok' : 'Belum ada akun'}</p>
            <p className="text-xs text-navy-500 mt-1">{users.length ? 'Ubah filter atau kata kunci pencarian.' : 'Akun pelaku usaha akan muncul setelah mendaftar.'}</p>
          </div>
        )}
        {!loading && (hasMore || error && !users.length) && (
          <button type="button" onClick={() => load(users.at(-1)?.id ?? 0)} className="w-full p-4 text-sm font-bold text-navy-700 hover:bg-blue-50 border-t border-blue-100">
            {error ? 'Coba lagi' : 'Muat berikutnya'}
          </button>
        )}
      </section>
    </div>
  );
}
