// usaha tayang dari database dalam bentuk kartu untuk landing ("Lagi rame", pencarian pintar)
import axios from 'axios';
import { kindOf } from '../../../shared/smartSearch.mjs';
import { openStatus, weeklyHours, distanceKm } from './place.js';
import { toPlace } from './businessForm.js';

export const KINDS = {
  makanan: { label: 'Makanan', emoji: '🍛' },
  minuman: { label: 'Minuman', emoji: '🧋' },
  jajanan: { label: 'Jajanan', emoji: '🍢' },
  toko: { label: 'Toko', emoji: '🛒' },
  jasa: { label: 'Jasa', emoji: '🔧' },
};

export { kindOf };

export const PILOT_CENTER = [-6.2, 106.816666];

export const fmtDistance = (km) => (km < 1 ? `${Math.max(10, Math.round(km * 100) * 10)} m` : `${km.toFixed(1).replace('.', ',')} km`);

const short = (n) => (n >= 1000 ? `${Math.round(n / 1000)}rb` : String(n));

// radius maksimum API publik adalah 25 km
export async function fetchNearbyPlaces(center = PILOT_CENTER, radius = 25, signal) {
  const { data } = await axios.get('/api/businesses', { params: { lat: center[0], lng: center[1], radius }, signal });
  return data.map((row) => toPlace({ ...row, source: 'api' }));
}

// bentuk ringkas untuk kartu landing ("Lagi rame", modal, pratinjau)
export function toCard(b, origin = PILOT_CENTER, now = new Date()) {
  const kind = kindOf(b);
  const status = openStatus(b.open_hours, b.is_open, now);
  const week = weeklyHours(b.open_hours);
  const km = distanceKm(origin, [Number(b.latitude), Number(b.longitude)]);
  const pr = b.price_range;
  return {
    id: b.id,
    img: b.photo,
    name: b.name,
    kind,
    category: b.category,
    cat: b.subcategory ?? KINDS[kind].label,
    rating: b.rating != null ? Number(b.rating) : null,
    reviews: b.reviews ?? 0,
    km,
    dist: fmtDistance(km),
    promo: b.promo,
    open: Boolean(status?.open),
    openDetail: status?.detail ?? '',
    hours: week ? week[(now.getDay() + 6) % 7].text : '—',
    price: pr ? `Rp${short(pr.min)}–${short(pr.max)}` : null,
    desc: b.description,
    phone: b.phone,
  };
}
