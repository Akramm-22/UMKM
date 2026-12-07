import axios from 'axios';
import { authHeader } from '../context/AuthContext.jsx';

export const REPORT_REASONS = [
  { key: 'not_found', label: 'Usaha tidak ditemukan di lokasi' },
  { key: 'closed', label: 'Tutup permanen / tidak beroperasi' },
  { key: 'wrong_location', label: 'Lokasi pin salah' },
  { key: 'wrong_info', label: 'Info (jam, kontak, menu) tidak sesuai' },
  { key: 'fake', label: 'Diduga usaha fiktif' },
  { key: 'other', label: 'Lainnya' },
];

export const reasonLabel = (key) => REPORT_REASONS.find((r) => r.key === key)?.label ?? key;

export async function fetchReviews(business) {
  const { data } = await axios.get(`/api/businesses/${business.id}/reviews`);
  return data.map((r) => ({ ...r, source: 'api' }));
}

export async function submitReview(business, user, { rating, comment }) {
  const { data } = await axios.post(`/api/businesses/${business.id}/reviews`, { rating, comment }, { headers: authHeader() });
  return { ...data, user_name: user.name, source: 'api' };
}

export async function submitReport(business, _user, { reason, detail }) {
  const { data } = await axios.post(`/api/businesses/${business.id}/reports`, { reason, detail }, { headers: authHeader() });
  return { ...data, source: 'api' };
}

export async function fetchReports() {
  const { data } = await axios.get('/api/admin/reports', { params: { status: 'all' }, headers: authHeader() });
  return data.map((report) => ({ ...report, source: 'api' }));
}

export async function fetchAdminReviews() {
  const { data } = await axios.get('/api/admin/reviews', { headers: authHeader() });
  return data.map((review) => ({ ...review, source: 'api' }));
}

export async function resolveReport(report, { status, suspend = false, note = '' }) {
  const { data } = await axios.patch(`/api/admin/reports/${report.id}`, { status, suspend, note }, { headers: authHeader() });
  return { ...report, ...data, source: 'api' };
}

export async function removeReview(review) {
  await axios.delete(`/api/admin/reviews/${review.id}`, { headers: authHeader() });
}
