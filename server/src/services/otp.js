import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { otpConfig } from '../config.js';

export const createOtp = () => String(randomInt(0, 1_000_000)).padStart(6, '0');

export function hashOtp({ userId, email, purpose, otp }) {
  return createHmac('sha256', otpConfig().secret)
    .update(JSON.stringify([userId, email, purpose, otp])).digest('hex');
}

export function matchesOtp(challenge, otp) {
  const expected = Buffer.from(challenge.code_hash, 'hex');
  const actual = Buffer.from(hashOtp({ userId: challenge.user_id, email: challenge.email, purpose: challenge.purpose, otp }), 'hex');
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
