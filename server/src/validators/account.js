// Aturan bersama untuk registrasi, login, dan seeder admin agar validasi tidak menyimpang antar-jalur.
export const PHONE_PATTERN = /^(?:\+?62|0)8\d{8,11}$/;
export const PASSWORD_RULE = 'Password minimal 8 karakter, memuat huruf dan angka, maksimal 72 byte';

export const normalizeEmail = value => typeof value === 'string' ? value.trim().toLowerCase() : '';

export const validEmail = email => email.length <= 254 && email.split('@')[0].length <= 64
  && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(email);

// bcrypt hanya membaca 72 byte pertama, jadi password lebih panjang ditolak alih-alih dipotong diam-diam.
export const validPassword = password => typeof password === 'string' && password.length >= 8
  && Buffer.byteLength(password) <= 72 && /\p{L}/u.test(password) && /\d/.test(password);
