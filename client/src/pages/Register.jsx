import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Phone, Mail, Lock, User, Eye, EyeOff, ArrowRight, ArrowLeft, Check, CircleAlert, ShieldCheck, Store } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import AuthShell from '../components/auth/AuthShell.jsx';

// aturan sama dengan server/src/validators/account.js
const validators = {
  name: (v) => (v.trim().length < 3 ? 'Nama minimal 3 huruf' : v.trim().length > 100 ? 'Nama maksimal 100 karakter' : null),
  phone: (v) => (!/^(?:\+?62|0)8\d{8,11}$/.test(v.trim()) ? 'Gunakan format 08xxxxxxxxxx atau 628xxxxxxxxx' : null),
  email: (v) => (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) || v.trim().length > 254 ? 'Isi alamat email yang valid' : null),
  password: (v) => (v.length < 8 ? 'Password minimal 8 karakter'
    : !/\p{L}/u.test(v) || !/\d/.test(v) ? 'Password harus memuat huruf dan angka'
      : new TextEncoder().encode(v).length > 72 ? 'Password terlalu panjang (maks. 72 byte)' : null),
  confirm: (v, f) => (v !== f.password ? 'Password tidak sama' : null),
};

// skor kekuatan password 0–4 untuk meter
const pwScore = (v) => [v.length >= 8, /[A-Z]/.test(v), /\d/.test(v), /[^A-Za-z0-9]/.test(v) || v.length >= 12].filter(Boolean).length;
const PW_LEVELS = [
  { label: 'Terlalu pendek', cls: 'bg-danger', text: 'text-danger' },
  { label: 'Lemah', cls: 'bg-danger', text: 'text-danger' },
  { label: 'Cukup', cls: 'bg-yellow-500', text: 'text-yellow-600' },
  { label: 'Kuat', cls: 'bg-success', text: 'text-success' },
  { label: 'Sangat kuat', cls: 'bg-success', text: 'text-success' },
];

// input berlabel dengan status error / valid
function Field({ label, error, valid, children }) {
  return (
    <div>
      <label className="block text-xs font-bold text-navy-700 mb-1.5">{label}</label>
      <div
        className={`flex items-center gap-3 border rounded-2xl px-4 h-[3.4rem] bg-white transition-[border-color,box-shadow] duration-300 ${
          error
            ? 'border-danger shadow-[0_0_0_4px_rgba(224,82,82,.12)]'
            : valid
              ? 'border-success/60'
              : 'border-blue-200 focus-within:border-navy-700 focus-within:shadow-[0_0_0_4px_rgba(15,30,61,.08)]'
        }`}
      >
        {children}
        {valid && !error && <Check size={15} className="text-success shrink-0" />}
      </div>
      <AnimatePresence>
        {error && (
          <motion.p
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-1 text-[11px] font-semibold text-danger mt-1.5"
          >
            <CircleAlert size={11} /> {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

const STEPS = ['Data Diri', 'Keamanan', 'Verifikasi'];
const PENDING_KEY = 'pl_pending_verification';

function restorePending(email) {
  if (email) return { email, resendAt: 0, expiresAt: null };
  try {
    const value = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? 'null');
    return value?.email && !validators.email(value.email) ? value : null;
  } catch {
    return null;
  }
}

function rememberPending(value) {
  // Simpan alamat dan waktu saja, tanpa password atau OTP, agar verifikasi bisa dilanjutkan setelah reload.
  try {
    if (value) sessionStorage.setItem(PENDING_KEY, JSON.stringify(value));
    else sessionStorage.removeItem(PENDING_KEY);
  } catch { /* Tetap bisa memverifikasi jika penyimpanan browser diblokir. */ }
}

export default function Register() {
  const { register, verifyOtp, resendOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [pending, setPending] = useState(() => restorePending(location.state?.verificationEmail));
  const [step, setStep] = useState(() => restorePending(location.state?.verificationEmail) ? 2 : 0);
  const [form, setForm] = useState({ name: '', phone: '', email: '', password: '', confirm: '' });
  const [touched, setTouched] = useState({});
  const [agree, setAgree] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [serverError, setServerError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [otp, setOtp] = useState('');
  const [resending, setResending] = useState(false);
  const [correctingEmail, setCorrectingEmail] = useState(false);
  const [notice, setNotice] = useState('Masukkan kode dari email, atau kirim ulang jika kodenya sudah kedaluwarsa.');
  const [clock, setClock] = useState(Date.now);
  const [registerRetryAt, setRegisterRetryAt] = useState(0);

  useEffect(() => {
    if (step !== 2 && registerRetryAt <= Date.now()) return undefined;
    if (step === 2) rememberPending(pending);
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [step, pending, registerRetryAt]);

  const resendIn = Math.max(0, Math.ceil(((pending?.resendAt ?? 0) - clock) / 1000));
  const registerRetryIn = Math.max(0, Math.ceil((registerRetryAt - clock) / 1000));
  const expiresIn = pending?.expiresAt ? Math.max(0, Math.ceil((pending.expiresAt - clock) / 1000)) : null;

  const beginVerification = (data, delivered = true) => {
    const now = Date.now();
    const value = {
      email: data.email,
      resendAt: now + Math.max(0, Number(data.resend_after) || 0) * 1000,
      expiresAt: delivered && data.expires_in ? now + Number(data.expires_in) * 1000 : null,
    };
    setPending(value);
    rememberPending(value);
    setClock(now);
    setStep(2);
    setRegisterRetryAt(0);
    setOtp('');
    setNotice(delivered ? (data.message || 'Kode verifikasi sudah dikirim. Periksa kotak masuk dan folder spam.') : 'Akun menunggu verifikasi. Email belum berhasil dikirim; coba tombol kirim ulang.');
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const touch = (k) => () => setTouched((t) => ({ ...t, [k]: true }));
  const errOf = (k) => validators[k](form[k], form);
  const showErr = (k) => (touched[k] ? errOf(k) : null);
  const validOf = (k) => touched[k] && !errOf(k) && form[k];

  const stepFields = step === 0 ? ['name', 'email', 'phone'] : ['password', 'confirm'];
  const stepValid = stepFields.every((k) => !errOf(k));

  const next = () => {
    setTouched((t) => ({ ...t, name: true, phone: true, email: true }));
    if (!validators.name(form.name) && !validators.phone(form.phone) && !validators.email(form.email)) setStep(1);
  };

  const submit = async (e) => {
    e.preventDefault();
    setServerError(null);
    setTouched((t) => ({ ...t, password: true, confirm: true }));
    if (!stepValid || !agree || loading || registerRetryIn > 0) return;
    setLoading(true);
    try {
      const data = await register(form.name.trim(), form.phone.trim(), form.password, form.email.trim().toLowerCase());
      beginVerification(data);
    } catch (err) {
      const data = err.response?.data;
      if (data?.verification_required && data.email) beginVerification(data, false);
      if (data?.retry_after) {
        const now = Date.now();
        setRegisterRetryAt(now + Number(data.retry_after) * 1000);
        setClock(now);
      }
      setServerError(data?.message ?? 'Server tidak terhubung. Periksa koneksi lalu coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  const verify = async (e) => {
    e.preventDefault();
    if (loading || resending) return;
    setServerError(null);
    if (!/^\d{6}$/.test(otp)) return setServerError('Masukkan 6 digit kode dari email.');
    setLoading(true);
    try {
      const user = await verifyOtp(pending.email, otp);
      rememberPending(null);
      navigate(user.landing ?? '/', { replace: true });
    } catch (err) {
      if (err.response?.data?.code === 'OTP_EXPIRED') setOtp('');
      setServerError(err.response?.data?.message ?? 'Verifikasi belum berhasil. Periksa koneksi lalu coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    if (resendIn || resending || loading) return;
    setResending(true);
    setServerError(null);
    try {
      beginVerification(await resendOtp(pending.email));
    } catch (err) {
      const data = err.response?.data;
      if (data?.retry_after) {
        const next = { ...pending, resendAt: Date.now() + Number(data.retry_after) * 1000 };
        setPending(next);
        rememberPending(next);
        setClock(Date.now());
      }
      setServerError(data?.message ?? 'Kode belum berhasil dikirim. Periksa koneksi lalu coba lagi.');
    } finally {
      setResending(false);
    }
  };

  const score = pwScore(form.password);

  return (
    <AuthShell
      title="Satu akun untuk"
      accent="semua yang lokal."
      subtitle="Buat akun, verifikasi email, lalu masuk. Setelah itu kamu bisa mendaftarkan usaha kapan saja dari beranda."
    >
          {step === 1 && (
            <button type="button" onClick={() => setStep(0)} className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-navy-500 hover:text-navy-800">
              <ArrowLeft size={14} /> Kembali ke data diri
            </button>
          )}
          <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-navy-500">
            <span className="w-6 h-px bg-navy-500" /> {step === 2 ? 'Langkah terakhir' : 'Daftar akun'}
          </p>
          <h1 className="font-heading font-extrabold text-3xl sm:text-[2.15rem] leading-tight tracking-tight text-navy-800 mt-3">{step === 2 ? 'Verifikasi Email' : 'Buat Akun Baru'}</h1>
          <p className="text-navy-500 text-sm mt-2">{step === 2 ? 'Selesaikan verifikasi untuk mengaktifkan akunmu' : 'Buat akun PesanLokal dengan email yang aktif'}</p>

          {/* indikator langkah */}
          <div className="flex flex-wrap items-center gap-2 mt-6 w-full">
            {STEPS.map((s, i) => (
              <div key={s} className="flex items-center gap-2 flex-1 last:flex-none">
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-extrabold transition-colors ${
                      i < step ? 'bg-success text-white' : i === step ? 'bg-navy-800 text-yellow-500' : 'bg-blue-100 text-navy-500'
                    }`}
                  >
                    {i < step ? <Check size={13} /> : i + 1}
                  </span>
                  <span className={`text-[11px] font-bold ${i === step ? 'text-navy-800' : 'text-navy-500'}`}>{s}</span>
                </div>
                {i < STEPS.length - 1 && (
                  <div className="flex-1 h-1 bg-blue-100 rounded-full overflow-hidden">
                    <motion.div
                      animate={{ width: step > i ? '100%' : '0%' }}
                      transition={{ duration: 0.4, ease: 'easeOut' }}
                      className="h-full bg-success rounded-full"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={step === 2 ? verify : submit} className="mt-6">
            <AnimatePresence mode="wait">
              {step === 0 ? (
                <motion.div
                  key="step1"
                  initial={{ opacity: 0, x: -24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -24 }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                  className="space-y-4"
                >
                  {correctingEmail && <p role="status" className="text-xs text-navy-700 bg-blue-50 rounded-xl px-3 py-2.5">Perbaiki email, lalu gunakan nama, nomor HP, dan password pendaftaran yang sama. Jika halaman tadi dimuat ulang, isi kembali data tersebut.</p>}
                  <p className="flex items-center gap-2 text-xs font-semibold text-navy-700 bg-yellow-500/15 rounded-xl px-3 py-2.5">
                    <Store size={15} className="text-yellow-600 shrink-0" /> Pendaftaran akun pengguna. Akun aktif setelah email diverifikasi; usaha didaftarkan terpisah setelah masuk.
                  </p>
                  <Field label="Nama Lengkap" error={showErr('name')} valid={validOf('name')}>
                    <User size={17} className="text-navy-500 shrink-0" />
                    <input
                      value={form.name}
                      onChange={set('name')}
                      onBlur={touch('name')}
                      placeholder="cth. Siti Aminah"
                      autoComplete="name"
                      className="w-full outline-none text-navy-800 placeholder:text-navy-500/50 bg-transparent text-sm"
                    />
                  </Field>
                  <Field label="Email untuk verifikasi" error={showErr('email')} valid={validOf('email')}>
                    <Mail size={17} className="text-navy-500 shrink-0" />
                    <input
                      type="email"
                      value={form.email}
                      onChange={set('email')}
                      onBlur={touch('email')}
                      placeholder="nama@email.com"
                      autoComplete="email"
                      aria-label="Email untuk verifikasi"
                      className="w-full outline-none text-navy-800 placeholder:text-navy-500/50 bg-transparent text-sm"
                    />
                  </Field>
                  <Field label="Nomor HP (WhatsApp aktif)" error={showErr('phone')} valid={validOf('phone')}>
                    <Phone size={17} className="text-navy-500 shrink-0" />
                    <input
                      value={form.phone}
                      onChange={set('phone')}
                      onBlur={touch('phone')}
                      placeholder="08xxxxxxxxxx"
                      inputMode="numeric"
                      autoComplete="tel"
                      className="w-full outline-none text-navy-800 placeholder:text-navy-500/50 bg-transparent text-sm"
                    />
                  </Field>
                  <motion.button
                    type="button"
                    onClick={next}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    className="w-full flex items-center justify-center gap-2 bg-navy-800 hover:bg-navy-700 text-blue-50 font-heading font-bold py-3.5 rounded-xl shadow-lg shadow-navy-800/20 transition-colors !mt-6"
                  >
                    Lanjut <ArrowRight size={17} />
                  </motion.button>
                </motion.div>
              ) : step === 1 ? (
                <motion.div
                  key="step2"
                  initial={{ opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 24 }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                  className="space-y-4"
                >
                  <div>
                    <Field label="Password" error={showErr('password')} valid={validOf('password')}>
                      <Lock size={17} className="text-navy-500 shrink-0" />
                      <input
                        type={showPw ? 'text' : 'password'}
                        value={form.password}
                        onChange={set('password')}
                        onBlur={touch('password')}
                        placeholder="Min. 8 karakter, huruf & angka"
                        autoComplete="new-password"
                        className="w-full outline-none text-navy-800 placeholder:text-navy-500/50 bg-transparent text-sm"
                      />
                      <button type="button" onClick={() => setShowPw((v) => !v)} className="text-navy-500 hover:text-navy-800 transition-colors shrink-0" aria-label="Tampilkan password">
                        {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </Field>
                    {form.password && (
                      <div className="mt-2">
                        <div className="flex gap-1.5">
                          {[0, 1, 2, 3].map((i) => (
                            <motion.span
                              key={i}
                              animate={{ opacity: 1 }}
                              className={`h-1 flex-1 rounded-full transition-colors ${i < score ? PW_LEVELS[score].cls : 'bg-blue-200'}`}
                            />
                          ))}
                        </div>
                        <p className={`text-[10px] font-bold mt-1 ${PW_LEVELS[score].text}`}>{PW_LEVELS[score].label}</p>
                      </div>
                    )}
                  </div>
                  <Field label="Konfirmasi Password" error={showErr('confirm')} valid={validOf('confirm')}>
                    <ShieldCheck size={17} className="text-navy-500 shrink-0" />
                    <input
                      type={showPw ? 'text' : 'password'}
                      value={form.confirm}
                      onChange={set('confirm')}
                      onBlur={touch('confirm')}
                      placeholder="Ulangi password"
                      autoComplete="new-password"
                      className="w-full outline-none text-navy-800 placeholder:text-navy-500/50 bg-transparent text-sm"
                    />
                  </Field>

                  <label className="flex items-start gap-2.5 cursor-pointer select-none">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={agree}
                      onClick={() => setAgree((v) => !v)}
                      className={`mt-0.5 w-5 h-5 shrink-0 rounded-md border-2 flex items-center justify-center transition-colors ${
                        agree ? 'bg-navy-800 border-navy-800 text-yellow-500' : 'border-blue-300 bg-white'
                      }`}
                    >
                      {agree && <Check size={11} strokeWidth={3.5} />}
                    </button>
                    <span className="text-[11px] text-navy-500 leading-relaxed" onClick={() => setAgree((v) => !v)}>
                      Saya setuju dengan <span className="font-bold text-navy-800">Syarat & Ketentuan</span> dan <span className="font-bold text-navy-800">Kebijakan Privasi</span> PesanLokal.
                    </span>
                  </label>

                  {serverError && <p className="text-danger text-xs font-semibold bg-danger/10 rounded-lg px-3 py-2.5">{serverError}</p>}

                  <div className="flex gap-2.5 !mt-6">
                    <motion.button
                      type="button"
                      onClick={() => setStep(0)}
                      whileTap={{ scale: 0.95 }}
                      className="flex items-center justify-center gap-1.5 bg-blue-100 hover:bg-blue-200 text-navy-700 font-heading font-bold text-sm px-4 py-3.5 rounded-xl transition-colors"
                    >
                      <ArrowLeft size={15} /> Kembali
                    </motion.button>
                    <motion.button
                      type="submit"
                      disabled={loading || !agree || registerRetryIn > 0}
                      whileHover={{ scale: agree ? 1.02 : 1 }}
                      whileTap={{ scale: agree ? 0.97 : 1 }}
                      className="flex-1 flex items-center justify-center gap-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 disabled:cursor-not-allowed text-navy-800 font-heading font-bold py-3.5 rounded-xl shadow-lg shadow-yellow-500/25 transition-colors"
                    >
                      {loading ? 'Memproses…' : registerRetryIn > 0 ? `Coba lagi dalam ${registerRetryIn} detik` : 'Buat Akun'} <ArrowRight size={17} />
                    </motion.button>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="verify"
                  initial={{ opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -24 }}
                  className="space-y-4"
                >
                  <div className="bg-blue-50 rounded-xl p-4 text-sm text-navy-700">
                    <p className="font-bold break-all">{pending?.email}</p>
                    <p className="text-xs mt-2" role="status">{notice}</p>
                  </div>
                  <Field label="Kode OTP 6 digit">
                    <ShieldCheck size={17} className="text-navy-500 shrink-0" />
                    <input
                      value={otp}
                      onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      aria-label="Kode OTP 6 digit"
                      autoFocus
                      className="w-full outline-none text-navy-800 placeholder:text-navy-500/50 bg-transparent text-xl tracking-[0.3em] font-data"
                    />
                  </Field>
                  {expiresIn !== null && <p className="text-xs text-navy-500">{expiresIn > 0 ? `Kode berlaku ${Math.floor(expiresIn / 60)}:${String(expiresIn % 60).padStart(2, '0')} lagi.` : 'Kode sudah kedaluwarsa. Kirim ulang untuk mendapatkan kode baru.'}</p>}
                  {serverError && <p role="alert" className="text-danger text-xs font-semibold bg-danger/10 rounded-lg px-3 py-2.5">{serverError}</p>}
                  <motion.button
                    type="submit"
                    disabled={loading || resending || otp.length !== 6}
                    whileTap={{ scale: 0.97 }}
                    className="w-full flex items-center justify-center gap-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 disabled:cursor-not-allowed text-navy-800 font-heading font-bold py-3.5 rounded-xl shadow-lg shadow-yellow-500/25 transition-colors"
                  >
                    {loading ? 'Memverifikasi…' : 'Verifikasi & Masuk'} <ArrowRight size={17} />
                  </motion.button>
                  <button
                    type="button"
                    onClick={resend}
                    disabled={resending || loading || resendIn > 0}
                    className="w-full text-sm font-bold text-navy-700 hover:text-navy-900 disabled:opacity-50 py-2"
                  >
                    {resending ? 'Mengirim kode…' : resendIn > 0 ? `Kirim ulang dalam ${resendIn} detik` : 'Kirim ulang kode OTP'}
                  </button>
                  <p className="text-[11px] text-navy-500 text-center">Gunakan kode terbaru. Akun baru bisa masuk setelah email terverifikasi.</p>
                  <button type="button" disabled={loading || resending} onClick={() => {
                    setForm(f => ({ ...f, email: pending?.email ?? f.email }));
                    rememberPending(null); setPending(null); setStep(0); setServerError(null); setCorrectingEmail(true);
                  }} className="w-full text-xs text-navy-500 underline underline-offset-2">
                    Perbaiki email
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </form>

          <p className="text-sm text-navy-500 text-center mt-7">
            Sudah punya akun?{' '}
            <Link to="/login" className="link-sweep font-bold text-navy-800">Masuk</Link>
          </p>
    </AuthShell>
  );
}
