import nodemailer from 'nodemailer';
import { smtpConfig } from '../config.js';

export class EmailDeliveryError extends Error {
  constructor(cause) {
    super('Email OTP belum bisa dikirim. Periksa konfigurasi SMTP backend, lalu kirim ulang OTP.', { cause });
    this.code = 'EMAIL_DELIVERY_FAILED';
    this.status = 503;
  }
}

// Creating the transport per request prevents stale credentials after configuration changes.
export async function sendEmail({ to, subject, text, html }) {
  try {
    const { from, transport } = smtpConfig();
    const mailer = nodemailer.createTransport(transport);
    const info = await mailer.sendMail({
      from,
      to: { address: to },
      subject,
      text,
      ...(html ? { html } : {}),
    });
    if (!info.accepted?.length || info.rejected?.length) throw new Error('SMTP menolak penerima.');
  } catch (error) {
    console.error('[EMAIL DELIVERY FAILED]', {
      code: error.code,
      command: error.command,
      responseCode: error.responseCode,
      message: error.message,
      response: error.response,
    });

    throw new EmailDeliveryError(error);
  }
}

export async function sendVerificationEmail({ email, otp, expiresInSeconds }) {
  const minutes = Math.ceil(expiresInSeconds / 60);
  return sendEmail({
    to: email,
    subject: 'Kode verifikasi email PesanLokal',
    text: `Kode verifikasi PesanLokal: ${otp}\n\nKode berlaku ${minutes} menit dan hanya bisa digunakan satu kali. Jangan bagikan kode ini. Abaikan email ini jika Anda tidak meminta verifikasi.`,
    html: `<p>Kode verifikasi email PesanLokal:</p><p style="font-size:28px;letter-spacing:6px;font-weight:bold">${otp}</p><p>Kode berlaku ${minutes} menit dan hanya bisa digunakan satu kali. Jangan bagikan kode ini. Abaikan email ini jika Anda tidak meminta verifikasi.</p>`,
  });
}

// This checks connection, TLS and credentials only; it does not send an email.
export async function checkEmailTransport() {
  const { transport } = smtpConfig();
  return nodemailer.createTransport(transport).verify();
}
