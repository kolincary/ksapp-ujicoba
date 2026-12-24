-- ==============================================================================
-- Migration: Create ginee_scan_kirim_history table on Supabase VPS
-- Stores Scan & Kirim history (normal & DevMode random resi) per device_id + user session.
-- Safe to run repeatedly (idempotent).
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.ginee_scan_kirim_history (
    id TEXT PRIMARY KEY,
    device_id TEXT NOT NULL,
    user_email TEXT NOT NULL DEFAULT '',
    employee_name TEXT NOT NULL DEFAULT '',
    session_id TEXT NOT NULL DEFAULT '',
    tracking_no TEXT NOT NULL,
    order_sn TEXT NOT NULL DEFAULT '',
    channel_order_sn TEXT NOT NULL DEFAULT '',
    total_qty INTEGER NOT NULL DEFAULT 1,
    total_amount NUMERIC NOT NULL DEFAULT 0,
    platform TEXT NOT NULL DEFAULT 'Ginee OMS',
    shop_name TEXT NOT NULL DEFAULT '',
    logistics_provider TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Siap Kirim',
    scan_time_label TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT 'SCAN',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast device_id + user_email + tracking_no lookup
CREATE INDEX IF NOT EXISTS idx_ginee_sk_hist_device_created
    ON public.ginee_scan_kirim_history (device_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ginee_sk_hist_email_created
    ON public.ginee_scan_kirim_history (user_email, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ginee_sk_hist_tracking
    ON public.ginee_scan_kirim_history (tracking_no);

-- Enable Row Level Security (RLS)
ALTER TABLE public.ginee_scan_kirim_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow full access ginee_scan_kirim_history" ON public.ginee_scan_kirim_history;
CREATE POLICY "Allow full access ginee_scan_kirim_history"
    ON public.ginee_scan_kirim_history
    FOR ALL TO anon, authenticated
    USING (true)
    WITH CHECK (true);

GRANT ALL ON public.ginee_scan_kirim_history TO anon, authenticated, service_role;
