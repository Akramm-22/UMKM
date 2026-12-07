import axios from 'axios';
import { documentsOf } from './businessForm.js';

const LOG_KEY = 'pl_verification_log';

export const CHECKLIST = [
  { key: 'identity', label: 'Identitas pemilik sesuai data akun & dokumen' },
  { key: 'location', label: 'Pin lokasi cocok dengan alamat yang diisi' },
  { key: 'photos', label: 'Foto tampak depan & kondisi tempat asli dan relevan' },
  { key: 'info', label: 'Nama, kategori, deskripsi & jam buka wajar dan lengkap' },
  { key: 'contact', label: 'Nomor kontak valid / dapat dihubungi' },
];

export const REJECT_REASONS = [
  { key: 'photo', label: 'Foto tidak jelas atau tidak sesuai usaha' },
  { key: 'location', label: 'Pin lokasi tidak sesuai alamat' },
  { key: 'contact', label: 'Nomor kontak tidak aktif / tidak bisa dihubungi' },
  { key: 'identity', label: 'Identitas pemilik tidak sesuai' },
  { key: 'info', label: 'Nama, kategori, deskripsi, atau jam buka tidak sesuai' },
  { key: 'duplicate', label: 'Duplikat atau diduga usaha fiktif' },
];

export const reasonText = (keys = []) => keys.map((k) => REJECT_REASONS.find((r) => r.key === k)?.label ?? k);

const readJson = (key, fallback = []) => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? JSON.stringify(fallback));
  } catch {
    return fallback;
  }
};

const withDocs = (s) => ({ ...s, documents: documentsOf(s) });

const authHeader = () => {
  const token = localStorage.getItem('pl_token');
  return token ? { Authorization: `Bearer ${token}` } : null;
};

export async function apiSubmissions() {
  const headers = authHeader();
  if (!headers) return [];
  const { data } = await axios.get('/api/admin/businesses/pending', { headers });
  return data.map((b) => ({
    id: `api-${b.id}`,
    apiId: b.id,
    name: b.name,
    owner: b.owner_name,
    cat: b.subcategory || b.category,
    status: 'pending',
    source: 'api',
    submission: withDocs({
      ...b,
      submitted_at: b.created_at,
      owner: { name: b.owner_name, phone: b.owner_phone, since: b.owner_since ?? null, businesses: b.owner_business_count ?? null, nik: null },
    }),
  }));
}

export async function saveDecision(item, decision) {
  const entry = {
    id: `${item.id}-${Date.now()}`,
    bizId: item.id,
    name: item.name,
    owner: item.owner,
    status: decision.status,
    reasons: decision.reasons ?? [],
    note: decision.note?.trim() || null,
    checklist: decision.checklist,
    admin: decision.admin,
    at: new Date().toISOString(),
  };
  const review = { reasons: reasonText(entry.reasons), note: entry.note, at: entry.at };

  await axios.patch(
    `/api/admin/businesses/${item.apiId}/status`,
    { status: decision.status, reason: [...review.reasons, entry.note].filter(Boolean).join(' — ') || null },
    { headers: authHeader() }
  );

  localStorage.setItem(LOG_KEY, JSON.stringify([entry, ...readJson(LOG_KEY)].slice(0, 100)));
  return entry;
}

export const verificationLog = () => readJson(LOG_KEY);

export function waitedHours(iso) {
  return Math.max(0, (Date.now() - new Date(iso).getTime()) / 3600e3);
}

export const fmtWaited = (h) => (h < 1 ? `${Math.max(1, Math.round(h * 60))} mnt` : h < 48 ? `${Math.round(h)} jam` : `${Math.round(h / 24)} hari`);
