import { sql } from 'drizzle-orm';
import {
  boolean, check, date, doublePrecision, foreignKey, index, integer, jsonb, pgEnum,
  pgTable, primaryKey, serial, text, timestamp, unique, varchar,
} from 'drizzle-orm/pg-core';

const time = name => timestamp(name, { withTimezone: true });

export const userRole = pgEnum('user_role', ['user', 'admin']);
export const businessStatus = pgEnum('business_status', ['pending', 'approved', 'rejected', 'reported']);
export const reportStatus = pgEnum('report_status', ['open', 'resolved', 'dismissed']);

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  phone: varchar('phone', { length: 20 }).notNull(),
  password: text('password').notNull(),
  role: userRole('role').notNull().default('user'),
  created_at: time('created_at').defaultNow(),
  account_type: varchar('account_type', { length: 10 }).notNull().default('konsumen'),
  suspended_at: time('suspended_at'),
}, t => [unique('users_phone_key').on(t.phone)]).enableRLS();

export const businesses = pgTable('businesses', {
  id: serial('id').primaryKey(),
  owner_id: integer('owner_id').notNull(),
  name: varchar('name', { length: 150 }).notNull(),
  category: varchar('category', { length: 50 }).notNull(),
  subcategory: varchar('subcategory', { length: 60 }),
  description: text('description'),
  established_year: integer('established_year'),
  photo_url: text('photo_url'),
  photos: jsonb('photos'),
  owner_id_doc: text('owner_id_doc'),
  phone: varchar('phone', { length: 20 }),
  website: text('website'),
  instagram: text('instagram'),
  address: text('address'),
  address_detail: jsonb('address_detail'),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  open_hours: jsonb('open_hours'),
  price_range: jsonb('price_range'),
  services: jsonb('services'),
  payments: jsonb('payments'),
  amenities: jsonb('amenities'),
  menu: jsonb('menu'),
  status: businessStatus('status').notNull().default('pending'),
  review_note: text('review_note'),
  reviewed_by: integer('reviewed_by'),
  reviewed_at: time('reviewed_at'),
  created_at: time('created_at').defaultNow(),
  updated_at: time('updated_at').defaultNow(),
  promo: varchar('promo', { length: 80 }),
  is_open: boolean('is_open'),
  promo_until: time('promo_until'),
  suspended: boolean('suspended').notNull().default(false),
}, t => [
  foreignKey({ name: 'businesses_owner_id_fkey', columns: [t.owner_id], foreignColumns: [users.id] }).onDelete('cascade'),
  foreignKey({ name: 'businesses_reviewed_by_fkey', columns: [t.reviewed_by], foreignColumns: [users.id] }),
  index('idx_businesses_location').on(t.latitude, t.longitude),
  index('idx_businesses_status').on(t.status),
  index('idx_businesses_owner').on(t.owner_id),
]).enableRLS();

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  business_id: integer('business_id').notNull(),
  user_id: integer('user_id').notNull(),
  rating: integer('rating').notNull(),
  comment: text('comment'),
  created_at: time('created_at').defaultNow(),
}, t => [
  foreignKey({ name: 'reviews_business_id_fkey', columns: [t.business_id], foreignColumns: [businesses.id] }).onDelete('cascade'),
  foreignKey({ name: 'reviews_user_id_fkey', columns: [t.user_id], foreignColumns: [users.id] }).onDelete('cascade'),
  unique('reviews_business_id_user_id_key').on(t.business_id, t.user_id),
  check('reviews_rating_check', sql`${t.rating} BETWEEN 1 AND 5`),
]).enableRLS();

export const favorites = pgTable('favorites', {
  user_id: integer('user_id').notNull(),
  business_id: integer('business_id').notNull(),
}, t => [
  foreignKey({ name: 'favorites_user_id_fkey', columns: [t.user_id], foreignColumns: [users.id] }).onDelete('cascade'),
  foreignKey({ name: 'favorites_business_id_fkey', columns: [t.business_id], foreignColumns: [businesses.id] }).onDelete('cascade'),
  primaryKey({ name: 'favorites_pkey', columns: [t.user_id, t.business_id] }),
]).enableRLS();

export const reports = pgTable('reports', {
  id: serial('id').primaryKey(),
  business_id: integer('business_id').notNull(),
  user_id: integer('user_id').notNull(),
  reason: varchar('reason', { length: 40 }).notNull(),
  detail: text('detail'),
  status: reportStatus('status').notNull().default('open'),
  admin_note: text('admin_note'),
  created_at: time('created_at').defaultNow(),
  resolved_at: time('resolved_at'),
}, t => [
  foreignKey({ name: 'reports_business_id_fkey', columns: [t.business_id], foreignColumns: [businesses.id] }).onDelete('cascade'),
  foreignKey({ name: 'reports_user_id_fkey', columns: [t.user_id], foreignColumns: [users.id] }).onDelete('cascade'),
  index('idx_reports_status').on(t.status),
  index('idx_reports_business_status').on(t.business_id, t.status),
]).enableRLS();

export const businessMetrics = pgTable('business_metrics', {
  business_id: integer('business_id').notNull(),
  day: date('day').notNull().default(sql`CURRENT_DATE`),
  views: integer('views').notNull().default(0),
  search_impressions: integer('search_impressions').notNull().default(0),
  contact_clicks: integer('contact_clicks').notNull().default(0),
}, t => [
  foreignKey({ name: 'business_metrics_business_id_fkey', columns: [t.business_id], foreignColumns: [businesses.id] }).onDelete('cascade'),
  primaryKey({ name: 'business_metrics_pkey', columns: [t.business_id, t.day] }),
]).enableRLS();
