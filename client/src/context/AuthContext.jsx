import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import axios from 'axios';

const AuthContext = createContext(null);

const personaOf = (u) => (u.role === 'admin' ? 'admin' : 'pelaku');

// sesi hanya sah bila ada token dari server; sisa sesi lama tanpa token (mis. akun demo) dibuang
function storedUser() {
  const token = localStorage.getItem('pl_token');
  const saved = JSON.parse(localStorage.getItem('pl_user') ?? 'null');
  if (!token || !saved?.id || saved.demo || saved.id < 0) {
    localStorage.removeItem('pl_user');
    localStorage.removeItem('pl_token');
    return null;
  }
  return saved;
}

export const authHeader = () => {
  const token = localStorage.getItem('pl_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(storedUser);

  const persist = (u, token) => {
    localStorage.setItem('pl_user', JSON.stringify(u));
    if (token) localStorage.setItem('pl_token', token);
    setUser(u);
  };

  const clearSession = useCallback(() => {
    localStorage.removeItem('pl_user');
    localStorage.removeItem('pl_token');
    setUser(null);
  }, []);

  const fromServer = (data) => {
    if (!data?.token || !data?.user?.id) throw new Error('Respons sesi dari server tidak lengkap.');
    const { landing, ...rest } = data.user;
    const u = { ...rest, persona: personaOf(rest) };
    persist(u, data.token);
    return { ...u, landing };
  };

  const login = async (identifier, password) => {
    const id = identifier.trim();
    const credentials = id.includes('@') ? { email: id, password } : { phone: id, password };
    const { data } = await axios.post('/api/auth/login', credentials);
    return fromServer(data);
  };

  // pendaftaran publik selalu membuat akun pelaku usaha; role ditentukan server
  const register = async (name, phone, password, email) => {
    const { data } = await axios.post('/api/auth/register', { name, phone, email, password });
    // Pendaftaran belum membuat sesi. JWT hanya disimpan setelah kode email diterima server.
    return data;
  };

  const verifyOtp = async (email, otp) => {
    const { data } = await axios.post('/api/auth/verify-otp', { email, otp });
    return fromServer(data);
  };

  const resendOtp = async (email) => {
    const { data } = await axios.post('/api/auth/resend-otp', { email });
    return data;
  };

  // status akun terbaru dari server (role, jumlah usaha); sesi yang dicabut server langsung diakhiri
  const refreshProfile = useCallback(async () => {
    const current = storedUser();
    if (!current) { setUser(null); return null; }
    try {
      const { data } = await axios.get('/api/auth/me', { headers: authHeader() });
      const { landing, ...rest } = data;
      const u = { ...current, ...rest, persona: personaOf(rest) };
      localStorage.setItem('pl_user', JSON.stringify(u));
      setUser(u);
      return { ...u, landing };
    } catch (error) {
      if ([401, 403].includes(error.response?.status)) clearSession();
      throw error;
    }
  }, [clearSession]);

  // validasi sesi tersimpan sekali saat aplikasi dibuka
  useEffect(() => {
    if (localStorage.getItem('pl_token')) refreshProfile().catch(() => {});
  }, [refreshProfile]);

  const logout = async () => {
    const headers = authHeader();
    clearSession();
    // token_version di server dinaikkan sehingga token lama tidak bisa dipakai lagi
    if (headers.Authorization) await axios.post('/api/auth/logout', null, { headers }).catch(() => {});
  };

  return (
    <AuthContext.Provider value={{ user, login, register, verifyOtp, resendOtp, logout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

// apakah pengguna sudah punya usaha terdaftar — dicek ulang ke server (DB), bukan dari sesi tersimpan
export function useBusinessStatus() {
  const { user, refreshProfile } = useAuth();
  const [count, setCount] = useState(() => user?.business_count ?? null);
  const uid = user?.id;
  const isAdmin = user?.role === 'admin';
  useEffect(() => {
    if (uid == null || isAdmin) return undefined;
    let live = true;
    refreshProfile()
      .then((p) => { if (live) setCount(p?.business_count ?? 0); })
      .catch(() => {});
    return () => { live = false; };
  }, [uid, isAdmin, refreshProfile]);
  return { count, hasBusiness: (count ?? 0) > 0, loading: count == null };
}
