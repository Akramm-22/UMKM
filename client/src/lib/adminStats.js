import axios from 'axios';
import { authHeader } from '../context/AuthContext.jsx';

// memuat 2× periode agar bisa dibandingkan dengan periode sebelumnya
export async function fetchOverview(days) {
  const { data } = await axios.get('/api/admin/overview', { params: { days: days * 2 }, headers: authHeader(), timeout: 10000 });
  return data;
}
