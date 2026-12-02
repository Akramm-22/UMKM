import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { query } from './db.js';
import adminRoutes from './routes/admin.routes.js';
import authRoutes from './routes/auth.routes.js';
import businessRoutes from './routes/business.routes.js';
import favoriteRoutes from './routes/favorite.routes.js';
import profileRoutes from './routes/profile.routes.js';
import notificationRoutes from './routes/notification.routes.js';

export const app = express();
const origins = (process.env.CLIENT_ORIGIN ?? 'http://localhost:5173').split(',').map(origin => origin.trim());

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: origins }));
app.use(express.json({ limit: '12mb' }));

app.get('/api/health', async (_req, res) => {
  const { rows } = await query('SELECT NOW() AS time');
  res.json({ status: 'ok', dbTime: rows[0].time });
});

app.use('/api/auth', authRoutes);
app.use('/api/auth', profileRoutes);
app.use('/api/businesses', businessRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/admin', notificationRoutes);
app.use('/api/favorites', favoriteRoutes);
app.use('/api', (_req, res) => res.status(404).json({ message: 'Endpoint tidak ditemukan' }));

app.use((err, _req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Data JSON tidak valid' });
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Ukuran data melebihi batas' });
  console.error('API request failed:', err.cause?.code ?? err.code ?? err.name);
  res.status(500).json({ message: 'Terjadi kesalahan server' });
});
