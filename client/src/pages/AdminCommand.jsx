import { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { motion, AnimatePresence } from 'motion/react';
import { Clock, CheckCircle2, Flag, Check, X, Search, ListFilter, MapPin, ChevronRight } from 'lucide-react';
import { fetchAdminBusinesses, reviewBusiness } from '../lib/businessApi.js';
import FloatingHeader from '../components/FloatingHeader.jsx';
import { useStaggerIn } from '../lib/gsap.js';

const STATUS_META = {
  pending: { color: '#FFC914', label: 'Menunggu', icon: Clock },
  approved: { color: '#4A90D9', label: 'Tayang', icon: CheckCircle2 },
  reported: { color: '#E05252', label: 'Dilaporkan', icon: Flag },
  rejected: { color: '#8FBEDC', label: 'Ditolak', icon: X },
};

const statusIcon = (status, selected) => {
  const size = selected ? 42 : 32;
  const color = STATUS_META[status].color;
  // pin berbentuk tetes; antrean menunggu diberi denyut agar mudah ditemukan
  return L.divIcon({
    className: '',
    html: `<div class="cmd-pin${status === 'pending' ? ' cmd-pin--pulse' : ''}" style="--c:${color};width:${size}px;height:${size}px">
      <div style="width:100%;height:100%;background:${color};border:2.5px solid #EEF6FB;border-radius:50% 50% 50% 6px;
        transform:rotate(-45deg);box-shadow:0 6px 14px rgba(10,20,40,.35);display:flex;align-items:center;justify-content:center">
        <div style="width:${size / 3.2}px;height:${size / 3.2}px;border-radius:50%;background:#0F1E3D"></div></div></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
  });
};

const label = (s = '') => s.charAt(0).toUpperCase() + s.slice(1);

// sekali saat data datang: bingkai peta mengikuti sebaran usaha
function FitAll({ points }) {
  const map = useMap();
  const done = useRef(false);
  useEffect(() => {
    if (done.current || points.length === 0) return;
    done.current = true;
    // sisi kiri diberi ruang untuk panel antrean di layar lebar
    map.fitBounds(L.latLngBounds(points), { paddingTopLeft: [window.innerWidth >= 640 ? 340 : 40, 110], paddingBottomRight: [60, 60], maxZoom: 16 });
  }, [points, map]);
  return null;
}

function FlyTo({ target }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo([target.latitude, target.longitude], Math.max(map.getZoom(), 16), { duration: 0.8 });
  }, [target, map]);
  return null;
}


export default function AdminCommand() {
  const [businesses, setBusinesses] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetchAdminBusinesses(controller.signal).then(setBusinesses).catch(() => {
      if (!controller.signal.aborted) setError('Data usaha gagal dimuat.');
    });
    return () => controller.abort();
  }, []);
  const [selected, setSelected] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [queueOpen, setQueueOpen] = useState(false);
  const queueRef = useRef(null);
  useStaggerIn(queueRef, [businesses.length]);
  const points = useMemo(() => businesses.map((b) => [b.latitude, b.longitude]), [businesses]);

  const counts = useMemo(
    () => businesses.reduce((acc, b) => ({ ...acc, [b.status]: (acc[b.status] ?? 0) + 1 }), {}),
    [businesses]
  );
  const pending = businesses.filter((b) => b.status === 'pending');
  const visibleBusinesses = businesses.filter((b) => statusFilter === 'all' || b.status === statusFilter);
  const pendingVisible = pending.filter((b) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return b.name.toLowerCase().includes(q) || b.owner.toLowerCase().includes(q) || b.category.toLowerCase().includes(q);
  });

  const setStatus = async (id, status) => {
    setError('');
    setBusy(true);
    try {
      await reviewBusiness(id, status, reason.trim());
      setBusinesses(list => list.map(b => b.id === id ? { ...b, status } : b));
      setSelected(null);
      setReason('');
    } catch (err) {
      setError(err.response?.data?.message ?? 'Keputusan gagal disimpan.');
    } finally {
      setBusy(false);
    }
  };

  const select = business => {
    setReason('');
    setSelected(business);
  };

  return (
    <div className="relative h-screen w-full font-body bg-navy-900">
      <FloatingHeader label="Command Map · Admin" backTo="/admin" onBack={selected ? () => setSelected(null) : undefined} />

      {error && <p role="alert" className="absolute left-4 bottom-4 z-[1200] bg-white text-danger rounded-xl px-4 py-2 text-sm">{error}</p>}

      {/* bar statistik atas */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[1100] hidden sm:flex items-center gap-4 bg-navy-800/95 border border-navy-600 text-blue-50 text-xs font-semibold px-5 py-2.5 rounded-xl shadow-lg">
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-yellow-500" /> {counts.pending ?? 0} menunggu</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-info" /> {counts.approved ?? 0} tayang</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-danger" /> {counts.reported ?? 0} dilaporkan</span>
      </div>

      <div className="absolute top-16 sm:top-20 right-4 z-[1100] flex items-center gap-2 bg-navy-800/95 border border-navy-600 rounded-xl p-2 shadow-lg">
        {[
          { key: 'all', label: 'Semua' },
          { key: 'pending', label: 'Menunggu' },
          { key: 'approved', label: 'Tayang' },
          { key: 'reported', label: 'Laporan' },
        ].map((f) => (
          <button
            key={f.key}
            onClick={() => setStatusFilter(f.key)}
            className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg transition-colors ${statusFilter === f.key ? 'bg-yellow-500 text-navy-800' : 'text-blue-200 hover:bg-navy-700'}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <button
        onClick={() => setQueueOpen((v) => !v)}
        className="sm:hidden absolute left-4 top-20 z-[1100] flex items-center gap-1.5 bg-navy-800 text-blue-50 text-xs font-bold px-3 py-2 rounded-xl shadow-lg"
      >
        <ListFilter size={14} /> Antrian ({pendingVisible.length})
      </button>

      <MapContainer center={[-6.1995, 106.8160]} zoom={15} zoomControl={false} className="h-full w-full">
        {/* basemap terang yang sama dengan peta lain */}
        <TileLayer
          url="https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}{r}.png"
          attribution='&copy; <a href="https://stadiamaps.com/">Stadia Maps</a> &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        />
        {visibleBusinesses.map((b) => (
          <Marker
            key={b.id}
            position={[b.latitude, b.longitude]}
            icon={statusIcon(b.status, selected?.id === b.id)}
            eventHandlers={{ click: () => select(b) }}
          />
        ))}
        <FitAll points={points} />
        <FlyTo target={selected} />
      </MapContainer>

      {/* panel antrian verifikasi */}
      <motion.aside
        initial={{ opacity: 0, x: -24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut', delay: 0.15 }}
        className={`absolute left-4 top-20 bottom-4 z-[1000] w-72 bg-navy-800/95 backdrop-blur border border-navy-600 rounded-2xl p-4 overflow-y-auto transition-all ${queueOpen ? 'translate-x-0 opacity-100' : '-translate-x-[120%] opacity-0 sm:translate-x-0 sm:opacity-100'}`}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading font-bold text-blue-50 text-sm flex items-center gap-2">
            <Clock size={15} className="text-yellow-500" /> Antrian Verifikasi ({pendingVisible.length})
          </h2>
          <button onClick={() => setQueueOpen(false)} className="sm:hidden text-blue-300 hover:text-blue-50" aria-label="Tutup panel antrean">
            <X size={16} />
          </button>
        </div>
        <div className="mt-3 flex items-center gap-2 bg-navy-700 border border-navy-600 rounded-xl px-3 py-2">
          <Search size={14} className="text-blue-300 shrink-0" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari usaha/pemilik..."
            className="w-full bg-transparent outline-none text-xs text-blue-50 placeholder:text-blue-300/70"
          />
        </div>
        <div ref={queueRef} className="space-y-2 mt-3">
          {pendingVisible.length === 0 && (
            <p className="text-blue-300 text-xs bg-navy-700 rounded-xl p-3">🎉 Semua usaha sudah ditinjau!</p>
          )}
          {pendingVisible.map((b, i) => (
            <button
              key={b.id}
              data-rise
              onClick={() => select(b)}
              className={`group w-full flex items-center gap-3 text-left rounded-xl p-3 border transition-colors ${
                selected?.id === b.id
                  ? 'bg-navy-600 border-yellow-500'
                  : 'bg-navy-700 border-navy-600 hover:border-blue-400'
              }`}
            >
              <span className="font-mono text-[10px] font-bold text-navy-900 bg-yellow-500 rounded-md w-7 h-7 shrink-0 flex items-center justify-center">{String(i + 1).padStart(2, '0')}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-blue-50 text-sm font-semibold truncate">{b.name}</span>
                <span className="flex items-center gap-1 text-blue-300 text-[11px] mt-0.5 truncate"><MapPin size={10} className="shrink-0" /> {label(b.category)} · {b.owner}</span>
              </span>
              <ChevronRight size={15} className="shrink-0 text-blue-300 transition-transform group-hover:translate-x-0.5" />
            </button>
          ))}
        </div>
      </motion.aside>

      {/* panel aksi */}
      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 30 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="absolute bottom-4 right-4 z-[1100] w-80 bg-navy-800 border border-navy-600 rounded-2xl p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full"
                  style={{ background: `${STATUS_META[selected.status].color}22`, color: STATUS_META[selected.status].color }}
                >
                  {STATUS_META[selected.status].label}
                </span>
                <h3 className="font-heading font-bold text-blue-50 mt-1.5">{selected.name}</h3>
                <p className="text-blue-300 text-xs mt-0.5">{label(selected.category)} · Pemilik: {selected.owner}</p>
                {selected.address && <p className="text-blue-300/80 text-[11px] mt-1.5 flex items-start gap-1"><MapPin size={11} className="mt-0.5 shrink-0" /> {selected.address}</p>}
              </div>
              <button onClick={() => setSelected(null)} className="text-blue-300 hover:text-blue-50" aria-label="Tutup">
                <X size={18} />
              </button>
            </div>
            {selected.status === 'pending' && (
            <div className="mt-4 space-y-2">
              <input value={reason} maxLength={1000} onChange={e => setReason(e.target.value)}
                placeholder="Alasan jika ditolak" aria-label="Alasan penolakan" className="w-full bg-navy-700 rounded-lg px-3 py-2 text-sm text-blue-50" />
              <div className="flex gap-2">
              {selected.status !== 'approved' && (
                <button
                  disabled={busy}
                  onClick={() => setStatus(selected.id, 'approved')}
                  className="flex-1 flex items-center justify-center gap-1.5 bg-success hover:brightness-110 text-white text-sm font-bold py-2.5 rounded-xl transition-all"
                >
                  <Check size={16} /> Setujui
                </button>
              )}
              <button
                disabled={busy || !reason.trim()}
                onClick={() => setStatus(selected.id, 'rejected')}
                className="flex-1 flex items-center justify-center gap-1.5 bg-danger hover:brightness-110 text-white text-sm font-bold py-2.5 rounded-xl transition-all"
              >
                <X size={16} /> Tolak
              </button>
              </div>
            </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
