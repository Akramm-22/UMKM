-- Baseline kompatibel dengan database kosong dan instalasi PesanLokal sebelum Drizzle.
-- role disimpan di users; 'guest' tidak perlu akun
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('user', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE business_status AS ENUM ('pending', 'approved', 'rejected', 'reported');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS users (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  phone       VARCHAR(20) UNIQUE NOT NULL,
  password    TEXT NOT NULL,              -- hash bcrypt, bukan plaintext!
  role        user_role NOT NULL DEFAULT 'user',
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS businesses (
  id          SERIAL PRIMARY KEY,
  owner_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        VARCHAR(150) NOT NULL,
  category    VARCHAR(50) NOT NULL,
  subcategory VARCHAR(60),                -- jenis usaha, tampil di bawah nama (ala Google Maps)
  description TEXT,
  established_year INT,
  photo_url   TEXT,
  photos      JSONB,                      -- { front, interior, products: [] }
  owner_id_doc TEXT,                      -- foto KTP, khusus admin; jangan pernah dikirim ke publik
  phone       VARCHAR(20),
  website     TEXT,
  instagram   TEXT,
  address     TEXT,
  address_detail JSONB,                   -- { street, rt_rw, kelurahan, kecamatan, kota, provinsi, postal_code, landmark }
  latitude    DOUBLE PRECISION NOT NULL,
  longitude   DOUBLE PRECISION NOT NULL,
  open_hours  JSONB,                      -- { "mon": "08.00–17.00", "sun": "Tutup", ... }
  price_range JSONB,                      -- { min, max } per orang
  services    JSONB,                      -- { dine_in, takeaway, delivery, pickup }
  payments    JSONB,                      -- ["cash", "qris", ...]
  amenities   JSONB,                      -- ["wifi", "parking", ...]
  menu        JSONB,                      -- [{ name, price, desc }]
  status      business_status NOT NULL DEFAULT 'pending',
  review_note TEXT,                       -- alasan/catatan admin, ditampilkan ke pemilik
  reviewed_by INT REFERENCES users(id),
  reviewed_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reviews (
  id          SERIAL PRIMARY KEY,
  business_id INT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  user_id     INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating      INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment     TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (business_id, user_id)           -- 1 ulasan per user per usaha (PRD F7)
);

CREATE TABLE IF NOT EXISTS favorites (
  user_id     INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  business_id INT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, business_id)
);

-- laporan konsumen: usaha fiktif, tutup, info salah (PRD F9, F17)
DO $$ BEGIN
  CREATE TYPE report_status AS ENUM ('open', 'resolved', 'dismissed');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS reports (
  id          SERIAL PRIMARY KEY,
  business_id INT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  user_id     INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason      VARCHAR(40) NOT NULL,
  detail      TEXT,
  status      report_status NOT NULL DEFAULT 'open',
  admin_note  TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports (status);

-- index geospasial sederhana untuk query "usaha di sekitar"
CREATE INDEX IF NOT EXISTS idx_businesses_location ON businesses (latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_businesses_status ON businesses (status);

-- migrasi untuk database yang sudah dibuat sebelum kolom verifikasi ditambahkan
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS review_note TEXT;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS reviewed_by INT REFERENCES users(id);
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS subcategory VARCHAR(60);
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS established_year INT;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS photos JSONB;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS owner_id_doc TEXT;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS website TEXT;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS instagram TEXT;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS address_detail JSONB;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS price_range JSONB;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS services JSONB;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS payments JSONB;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS amenities JSONB;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS menu JSONB;
-- info operasional yang dikelola pemilik dari dashboard
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS promo VARCHAR(80);
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS is_open BOOLEAN;
-- jenis akun non-admin: menentukan halaman tujuan setelah login
ALTER TABLE users ADD COLUMN IF NOT EXISTS account_type VARCHAR(10) NOT NULL DEFAULT 'konsumen';

ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS promo_until TIMESTAMPTZ;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS suspended BOOLEAN NOT NULL DEFAULT false;
UPDATE users SET account_type = 'pelaku'
WHERE account_type <> 'pelaku' AND EXISTS (SELECT 1 FROM businesses WHERE owner_id = users.id);

CREATE TABLE IF NOT EXISTS business_metrics (
  business_id INT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  day DATE NOT NULL DEFAULT CURRENT_DATE,
  views INT NOT NULL DEFAULT 0,
  search_impressions INT NOT NULL DEFAULT 0,
  contact_clicks INT NOT NULL DEFAULT 0,
  PRIMARY KEY (business_id, day)
);

CREATE INDEX IF NOT EXISTS idx_businesses_owner ON businesses (owner_id);
CREATE INDEX IF NOT EXISTS idx_reports_business_status ON reports (business_id, status);
--> statement-breakpoint
-- Seluruh akses aplikasi melalui Express. Jangan izinkan role Data API memakai tabel ini.
DO $$
DECLARE
  target_schema text := current_schema();
  table_name text;
  role_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['users', 'businesses', 'reviews', 'favorites', 'reports', 'business_metrics']
  LOOP
    EXECUTE format('ALTER TABLE %I.%I ENABLE ROW LEVEL SECURITY', target_schema, table_name);
    EXECUTE format('REVOKE ALL ON TABLE %I.%I FROM PUBLIC', target_schema, table_name);
    FOR role_name IN
      SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role')
    LOOP
      EXECUTE format('REVOKE ALL ON TABLE %I.%I FROM %I', target_schema, table_name, role_name);
    END LOOP;
  END LOOP;
END $$;
