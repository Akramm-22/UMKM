import { useEffect, useState } from 'react';
import axios from 'axios';
import { authConfig } from '../../lib/businessApi.js';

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

  return (
    <section className="bg-white border border-blue-200 rounded-2xl divide-y divide-blue-100">
      {error && <p role="alert" className="p-4 text-sm text-danger">{error}</p>}
      {!loading && !error && users.length === 0 && <p className="p-4 text-sm">Belum ada akun.</p>}
      {users.map(user => (
        <div key={user.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="text-sm font-bold">{user.name}</p>
            <p className="text-xs text-navy-500">{user.phone} · {user.role === 'admin' ? 'Admin' : user.account_type} · {user.suspended_at ? 'Ditangguhkan' : 'Aktif'}</p>
          </div>
          {user.role !== 'admin' && (
            <button type="button" disabled={busy !== null} onClick={() => toggleUser(user)}
              className="rounded-lg border border-blue-300 px-3 py-1.5 text-xs font-bold hover:bg-blue-100 disabled:opacity-50">
              {user.suspended_at ? 'Pulihkan akun' : 'Tangguhkan akun'}
            </button>
          )}
        </div>
      ))}
      {loading && <p role="status" className="p-4 text-sm">Memuat akun…</p>}
      {!loading && (hasMore || error && !users.length) && (
        <button type="button" onClick={() => load(users.at(-1)?.id ?? 0)} className="p-4 text-sm font-bold">
          {error ? 'Coba lagi' : 'Muat berikutnya'}
        </button>
      )}
    </section>
  );
}
