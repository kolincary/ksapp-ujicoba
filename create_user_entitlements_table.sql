-- ============================================================================
-- Tabel Fitur Berbayar / Add-on Opsional per User (Kalindo Scan)
-- Tanpa fitur Export data pribadi (data perusahaan tetap aman di dalam aplikasi)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.user_entitlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_key TEXT UNIQUE NOT NULL,
  user_email TEXT,
  employee_name TEXT,
  feature_sound_pack BOOLEAN NOT NULL DEFAULT false,
  feature_pro_themes BOOLEAN NOT NULL DEFAULT false,
  feature_pro_analytics BOOLEAN NOT NULL DEFAULT false,
  sound_pack_expires_at TIMESTAMPTZ,
  pro_themes_expires_at TIMESTAMPTZ,
  pro_analytics_expires_at TIMESTAMPTZ,
  notes TEXT DEFAULT '',
  updated_by TEXT DEFAULT 'admin',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_addon_preferences (
  user_key TEXT PRIMARY KEY,
  selected_sound_pack TEXT NOT NULL DEFAULT 'default',
  selected_pro_theme TEXT NOT NULL DEFAULT 'default',
  daily_target INTEGER NOT NULL DEFAULT 200,
  zen_mode BOOLEAN NOT NULL DEFAULT false,
  haptic_custom BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_entitlements_email ON public.user_entitlements (user_email);
CREATE INDEX IF NOT EXISTS idx_user_entitlements_name ON public.user_entitlements (employee_name);

-- Sesuaikan dengan konfigurasi VPS Kalindo Scan
ALTER TABLE public.user_entitlements DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_addon_preferences DISABLE ROW LEVEL SECURITY;

GRANT ALL ON TABLE public.user_entitlements TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.user_addon_preferences TO anon, authenticated, service_role;

-- Aktifkan Supabase Realtime agar perubahan akses oleh Admin langsung aktif di perangkat user
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.user_entitlements;
    EXCEPTION WHEN duplicate_object THEN
      RAISE NOTICE 'user_entitlements sudah terdaftar di supabase_realtime';
    END;
  END IF;
END $$;
