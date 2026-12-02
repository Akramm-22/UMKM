import { checkEmailTransport } from '../src/services/email.js';

try {
  await checkEmailTransport();
  console.log('Koneksi SMTP, TLS, dan autentikasi berhasil. Tidak ada email yang dikirim.');
  console.log('Penerimaan email di inbox tetap perlu diuji melalui daftar/verifikasi akun.');
} catch (error) {
  console.error('Pemeriksaan SMTP gagal:', error.code ?? error.message);
  process.exitCode = 1;
}
