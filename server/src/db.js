import { drizzle } from 'drizzle-orm/node-postgres';
import { createPool } from './db/connection.js';

export const pool = createPool();
export const db = drizzle(pool);
export const query = (text, params) => pool.query(text, params);

p