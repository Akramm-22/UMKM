import { sql } from 'drizzle-orm';
import {
  boolean, check, date, doublePrecision, foreignKey, index, integer, jsonb, pgEnum,
  pgTable, primaryKey, serial, text, timestamp, unique, uniqueIndex, varchar,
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
  email: varchar('email', { length: 254 }),
  email_verified_at: time('email_verified_at'),
  token_version: integer('token_version').notNull().default(0),
}, t => [
  unique('users_phone_key').on(t.phone),
  unique('users_email_key').on(t.email),
  // PesanLokal punya tepat satu administrator; indeks ini menolak admin kedua di level database.
  uniqueIndex('users_single_admin').on(t.role).where(sql`${t.role} = 'admin'`),
]).enableRLS();

export const emailVerifications = pgTable('email_verifications', {
  user_id: integer('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  email: varchar('email', { length: 254 }).notNull().unique(),
  purpose: varchar('purpose', { length: 20 }).notNull().default('signup'),
  code_hash: text('code_hash').notNull(),
  expires_at: time('expires_at').notNull(),
  resend_available_at: time('resend_available_at').notNull(),
  attempts: integer('attempts').notNull().default(0),
}, t => [
  check('email_verifications_purpose_check', sql`${t.purpose} IN ('signup', 'email_change')`),
  check('email_verifications_attempts_check', sql`${t.attempts} >= 0`),
]).enableRLS();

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
  auto_hidden: boolean('auto_hidden').notNull().default(false),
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
  moderation_status: varchar('moderation_status', { length: 20 }).notNull().default('published'),
  moderated_by: integer('moderated_by').references(() => users.id, { onDelete: 'set null' }),
  moderated_at: time('moderated_at'),
  moderation_note: varchar('moderation_note', { length: 500 }),
}, t => [
  foreignKey({ name: 'reviews_business_id_fkey', columns: [t.business_id], foreignColumns: [businesses.id] }).onDelete('cascade'),
  foreignKey({ name: 'reviews_user_id_fkey', columns: [t.user_id], foreignColumns: [users.id] }).onDelete('cascade'),
  unique('reviews_business_id_user_id_key').on(t.business_id, t.user_id),
  check('reviews_rating_check', sql`${t.rating} BETWEEN 1 AND 5`),
  check('reviews_moderation_status_check', sql`${t.moderation_status} IN ('pending', 'published', 'rejected')`),
  index('idx_reviews_moderation_created').on(t.moderation_status, t.created_at),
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

export const platformSettings = pgTable('platform_settings', {
  id: integer('id').primaryKey().default(1),
  data: jsonb('data').notNull().default({}),
  updated_by: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updated_at: time('updated_at').notNull().defaultNow(),
}, t => [check('platform_settings_singleton_check', sql`${t.id} = 1`)]).enableRLS();

export const adminActivity = pgTable('admin_activity', {
  id: serial('id').primaryKey(),
  actor_id: integer('actor_id').references(() => users.id, { onDelete: 'set null' }),
  action: varchar('action', { length: 60 }).notNull(),
  target_type: varchar('target_type', { length: 30 }).notNull(),
  target_id: integer('target_id'),
  detail: jsonb('detail').notNull().default({}),
  created_at: time('created_at').notNull().defaultNow(),
}, t => [index('idx_admin_activity_created').on(t.created_at, t.id)]).enableRLS();

export const adminNotificationReads = pgTable('admin_notification_reads', {
  user_id: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  event_key: varchar('event_key', { length: 80 }).notNull(),
  read_at: time('read_at').notNull().defaultNow(),
}, t => [primaryKey({ columns: [t.user_id, t.event_key] })]).enableRLS();

export const adminDigestDeliveries = pgTable('admin_digest_deliveries', {
  user_id: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  day: date('day').notNull(),
  delivered_at: time('delivered_at').notNull().defaultNow(),
}, t => [primaryKey({ columns: [t.user_id, t.day] })]).enableRLS();
