-- Gagal dengan pesan jelas alih-alih menurunkan admin secara diam-diam; operator memilih admin yang dipertahankan.
DO $$
BEGIN
  IF (SELECT count(*) FROM "users" WHERE "role" = 'admin') > 1 THEN
    RAISE EXCEPTION 'Ditemukan lebih dari satu akun admin. Ubah admin tambahan menjadi role user sebelum menjalankan migrasi ini.';
  END IF;
END $$;--> statement-breakpoint
CREATE UNIQUE INDEX "users_single_admin" ON "users" USING btree ("role") WHERE "users"."role" = 'admin';