-- Create leader_off_schedules table for per-month, per-tab, per-shift staff schedules
CREATE TABLE IF NOT EXISTS leader_off_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month_key TEXT NOT NULL, -- format: YYYY-MM (contoh: 2026-12)
  tab_key TEXT NOT NULL,   -- 'picker' | 'pendingan' | 'off_harian' | 'off_borongan'
  shift_key TEXT NOT NULL, -- 'akmal' | 'rian'
  staff_name TEXT NOT NULL,
  senin TEXT NOT NULL DEFAULT 'MASUK',
  selasa TEXT NOT NULL DEFAULT 'MASUK',
  rabu TEXT NOT NULL DEFAULT 'MASUK',
  kamis TEXT NOT NULL DEFAULT 'MASUK',
  jumat TEXT NOT NULL DEFAULT 'MASUK',
  sabtu TEXT NOT NULL DEFAULT 'MASUK',
  minggu TEXT NOT NULL DEFAULT 'MASUK',
  updated_by TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT uq_leader_off_schedule_row UNIQUE (month_key, tab_key, shift_key, staff_name)
);

-- Indexes for fast monthly & tab queries
CREATE INDEX IF NOT EXISTS idx_leader_off_schedules_month ON leader_off_schedules(month_key);
CREATE INDEX IF NOT EXISTS idx_leader_off_schedules_lookup ON leader_off_schedules(month_key, tab_key, shift_key);

-- Enable RLS
ALTER TABLE leader_off_schedules ENABLE ROW LEVEL SECURITY;

-- Allow operations (adjust as needed for your security model)
DROP POLICY IF EXISTS "Allow all operations on leader_off_schedules" ON leader_off_schedules;
CREATE POLICY "Allow all operations on leader_off_schedules" ON leader_off_schedules
  FOR ALL USING (true) WITH CHECK (true);
