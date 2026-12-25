import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Target, Flame, Clock, Gauge, Lock, CheckCircle2, Loader2, ShieldAlert } from 'lucide-react';
import { supabase } from '../services/supabaseClient';
import {
  UserAddonPreferences,
  saveUserAddonPreferences,
} from '../services/userEntitlementsService';

interface ProAnalyticsModalProps {
  isOpen: boolean;
  onClose: () => void;
  hasAccess: boolean;
  employeeName?: string;
  role?: string;
  todayHistory: { timestamp?: number }[];
  preferences: UserAddonPreferences;
  onPreferencesChange: (next: UserAddonPreferences) => void;
}

export const ProAnalyticsModal: React.FC<ProAnalyticsModalProps> = ({
  isOpen,
  onClose,
  hasAccess,
  employeeName,
  role,
  todayHistory,
  preferences,
  onPreferencesChange,
}) => {
  const [targetInput, setTargetInput] = useState(String(preferences.daily_target || 200));
  const [savingTarget, setSavingTarget] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [isLoadingWeekly, setIsLoadingWeekly] = useState(false);
  const [weeklyCounts, setWeeklyCounts] = useState<{ label: string; dateKey: string; count: number }[]>([]);
  const [personalBest, setPersonalBest] = useState<number>(0);

  useEffect(() => {
    setTargetInput(String(preferences.daily_target || 200));
  }, [preferences.daily_target, isOpen]);

  useEffect(() => {
    if (!isOpen || !hasAccess || !employeeName) return;
    let cancelled = false;
    setIsLoadingWeekly(true);

    (async () => {
      try {
        const nowMs = Date.now();
        const startMs = nowMs - 6 * 86400000;
        const startDate = new Date(startMs);
        startDate.setHours(0, 0, 0, 0);

        let query = supabase
          .from('scanned_items')
          .select('timestamp')
          .eq('employee_name', employeeName)
          .gte('timestamp', startDate.getTime())
          .limit(5000);

        if (role) {
          query = query.eq('role', role);
        }

        const { data } = await query;
        if (cancelled) return;

        const dayMap = new Map<string, number>();
        for (let i = 6; i >= 0; i--) {
          const d = new Date(nowMs - i * 86400000);
          const key = new Date(d.getTime() + 7 * 3600000).toISOString().slice(0, 10);
          dayMap.set(key, 0);
        }

        if (Array.isArray(data)) {
          data.forEach((row: any) => {
            const ts = Number(row.timestamp || 0);
            if (!ts) return;
            const key = new Date(ts + 7 * 3600000).toISOString().slice(0, 10);
            if (dayMap.has(key)) {
              dayMap.set(key, (dayMap.get(key) || 0) + 1);
            }
          });
        }

        const built = Array.from(dayMap.entries()).map(([dateKey, count]) => {
          const [, m, d] = dateKey.split('-');
          return { dateKey, label: `${d}/${m}`, count };
        });

        setWeeklyCounts(built);
        setPersonalBest(Math.max(todayHistory.length, ...built.map(b => b.count), 0));
      } catch {
        setPersonalBest(todayHistory.length);
      } finally {
        if (!cancelled) setIsLoadingWeekly(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, hasAccess, employeeName, role, todayHistory.length]);

  const hourlyStats = useMemo(() => {
    const buckets = new Array(24).fill(0) as number[];
    let minTs = Infinity;
    let maxTs = 0;

    todayHistory.forEach(item => {
      const ts = Number(item.timestamp || 0);
      if (!ts) return;
      if (ts < minTs) minTs = ts;
      if (ts > maxTs) maxTs = ts;
      const wibHour = new Date(ts + 7 * 3600000).getUTCHours();
      buckets[wibHour]++;
    });

    const activeHours = buckets
      .map((count, hour) => ({ hour, count }))
      .filter(h => h.count > 0);
    const maxBucket = Math.max(1, ...buckets);
    const peak = activeHours.reduce<{ hour: number; count: number } | null>(
      (best, cur) => (!best || cur.count > best.count ? cur : best),
      null
    );

    const spanMinutes = maxTs > minTs ? Math.max(1, (maxTs - minTs) / 60000) : 0;
    const avgPerMin = spanMinutes > 0 ? todayHistory.length / spanMinutes : todayHistory.length;

    return {
      buckets,
      activeHours,
      maxBucket,
      peak,
      avgPerMin: Number.isFinite(avgPerMin) ? avgPerMin : 0,
    };
  }, [todayHistory]);

  const todayCount = todayHistory.length;
  const target = Math.max(10, Number(preferences.daily_target) || 200);
  const progressPct = Math.min(100, Math.round((todayCount / target) * 100));
  const remaining = Math.max(0, target - todayCount);
  const etaMinutes =
    remaining > 0 && hourlyStats.avgPerMin > 0.2
      ? Math.round(remaining / hourlyStats.avgPerMin)
      : null;

  const handleSaveTarget = async () => {
    const parsed = Math.max(10, Math.min(5000, parseInt(targetInput, 10) || 200));
    setSavingTarget(true);
    const nextPref: UserAddonPreferences = { ...preferences, daily_target: parsed };
    onPreferencesChange(nextPref);
    await saveUserAddonPreferences(nextPref);
    setTargetInput(String(parsed));
    setSavingTarget(false);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-0 sm:p-4">
      <div className="hidden sm:block absolute inset-0 bg-black/60 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 w-full h-full sm:h-auto sm:max-w-lg sm:max-h-[90vh] flex flex-col overflow-hidden rounded-none sm:rounded-2xl bg-white dark:bg-gray-900 border-0 sm:border border-gray-200 dark:border-gray-800 shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center gap-3 px-4 py-3.5 bg-white/95 dark:bg-gray-900/95 backdrop-blur-xs border-b border-gray-200 dark:border-gray-800 shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Kembali"
            className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white flex items-center gap-2 truncate">
              <Target size={18} className="text-blue-600 dark:text-blue-400 shrink-0" />
              Analitik & Target Pribadi
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate">
              Hanya terlihat di akun Anda • Tanpa fitur export/simpan keluar
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {!hasAccess ? (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/25 p-5 text-center space-y-2.5">
              <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 flex items-center justify-center mx-auto">
                <Lock size={18} />
              </div>
              <h4 className="text-sm font-semibold text-gray-900 dark:text-white">Fitur Analitik Pribadi Terkunci</h4>
              <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                Aktifkan add-on <strong>Analitik Pribadi & Target Harian</strong> melalui Admin untuk memantau target pribadi, kecepatan scan/menit, dan heatmap jam paling produktif Anda.
              </p>
              <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300 pt-1">
                Data perusahaan tetap aman di dalam aplikasi (tidak tersedia tombol export).
              </p>
            </div>
          ) : (
            <>
              {/* Security notice */}
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-gray-800/70 border border-slate-200 dark:border-gray-700 text-[11px] text-slate-600 dark:text-gray-300">
                <ShieldAlert size={14} className="shrink-0 text-slate-500 dark:text-gray-400" />
                <span>Tampilan khusus di dalam aplikasi. Data tidak dapat di-export atau disalin ke luar.</span>
              </div>

              {/* Target Progress Card */}
              <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-800/40 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-gray-500 dark:text-gray-400">Progress Target Hari Ini (WIB)</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white tabular-nums mt-0.5">
                      {todayCount} <span className="text-sm font-normal text-gray-500">/ {target} paket</span>
                    </p>
                  </div>
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-md tabular-nums ${
                    progressPct >= 100
                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      : 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                  }`}>
                    {progressPct}%
                  </span>
                </div>

                <div className="h-2.5 w-full rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      progressPct >= 100 ? 'bg-emerald-500' : 'bg-blue-600'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400">
                  <span>
                    {remaining === 0
                      ? 'Target hari ini tercapai!'
                      : `Sisa ${remaining} paket lagi`}
                  </span>
                  {etaMinutes !== null && (
                    <span className="tabular-nums">
                      Est. selesai: ±{etaMinutes >= 60 ? `${Math.floor(etaMinutes / 60)}j ${etaMinutes % 60}m` : `${etaMinutes} mnt`}
                    </span>
                  )}
                </div>

                <div className="pt-2 border-t border-gray-200 dark:border-gray-700/70 flex items-center gap-2">
                  <label className="text-xs text-gray-600 dark:text-gray-300 shrink-0">Ubah Target:</label>
                  <input
                    type="number"
                    min={10}
                    max={5000}
                    value={targetInput}
                    onChange={(e) => setTargetInput(e.target.value)}
                    className="w-24 h-8 px-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs font-medium text-gray-900 dark:text-white tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={handleSaveTarget}
                    disabled={savingTarget}
                    className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {savingTarget ? <Loader2 size={12} className="animate-spin" /> : savedNotice ? <CheckCircle2 size={12} /> : null}
                    <span>{savedNotice ? 'Tersimpan' : 'Simpan'}</span>
                  </button>
                </div>
              </div>

              {/* KPI Grid */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-gray-200 dark:border-gray-800 p-3 bg-white dark:bg-gray-900">
                  <div className="flex items-center gap-1 text-[11px] text-gray-500 dark:text-gray-400">
                    <Gauge size={13} />
                    <span>Kecepatan</span>
                  </div>
                  <p className="text-lg font-bold text-gray-900 dark:text-white tabular-nums mt-1">
                    {hourlyStats.avgPerMin.toFixed(1)}
                    <span className="text-[11px] font-normal text-gray-500">/mnt</span>
                  </p>
                </div>
                <div className="rounded-xl border border-gray-200 dark:border-gray-800 p-3 bg-white dark:bg-gray-900">
                  <div className="flex items-center gap-1 text-[11px] text-gray-500 dark:text-gray-400">
                    <Clock size={13} />
                    <span>Jam Puncak</span>
                  </div>
                  <p className="text-lg font-bold text-gray-900 dark:text-white tabular-nums mt-1">
                    {hourlyStats.peak ? `${String(hourlyStats.peak.hour).padStart(2, '0')}:00` : '--'}
                  </p>
                </div>
                <div className="rounded-xl border border-gray-200 dark:border-gray-800 p-3 bg-white dark:bg-gray-900">
                  <div className="flex items-center gap-1 text-[11px] text-gray-500 dark:text-gray-400">
                    <Flame size={13} className="text-orange-500" />
                    <span>Rekor 7H</span>
                  </div>
                  <p className="text-lg font-bold text-gray-900 dark:text-white tabular-nums mt-1">
                    {personalBest}
                  </p>
                </div>
              </div>

              {/* Hourly Heatmap Today */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                  Aktivitas Scan Per Jam Hari Ini (WIB)
                </h4>
                {hourlyStats.activeHours.length === 0 ? (
                  <p className="text-xs text-gray-400 py-4 text-center border border-dashed border-gray-200 dark:border-gray-800 rounded-xl">
                    Belum ada aktivitas scan hari ini.
                  </p>
                ) : (
                  <div className="rounded-xl border border-gray-200 dark:border-gray-800 p-3 bg-white dark:bg-gray-900">
                    <div className="flex items-end gap-1.5 h-24">
                      {hourlyStats.activeHours.map(h => {
                        const pct = Math.max(12, Math.round((h.count / hourlyStats.maxBucket) * 100));
                        const isPeak = hourlyStats.peak?.hour === h.hour;
                        return (
                          <div key={h.hour} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                            <span className="text-[10px] font-medium text-gray-600 dark:text-gray-300 tabular-nums">
                              {h.count}
                            </span>
                            <div
                              className={`w-full rounded-t-md transition-all ${
                                isPeak ? 'bg-blue-600 dark:bg-blue-500' : 'bg-blue-200 dark:bg-blue-900/70'
                              }`}
                              style={{ height: `${pct}%` }}
                              title={`Jam ${String(h.hour).padStart(2, '0')}:00 WIB — ${h.count} scan`}
                            />
                            <span className="text-[10px] text-gray-400 tabular-nums">
                              {String(h.hour).padStart(2, '0')}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 7-Day Trend */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                    Tren 7 Hari Terakhir (Pribadi)
                  </h4>
                  {isLoadingWeekly && <Loader2 size={13} className="animate-spin text-gray-400" />}
                </div>
                <div className="grid grid-cols-7 gap-1.5 rounded-xl border border-gray-200 dark:border-gray-800 p-3 bg-white dark:bg-gray-900">
                  {weeklyCounts.map(day => {
                    const max7 = Math.max(1, ...weeklyCounts.map(d => d.count));
                    const pct = day.count > 0 ? Math.max(14, Math.round((day.count / max7) * 100)) : 4;
                    return (
                      <div key={day.dateKey} className="flex flex-col items-center gap-1">
                        <span className="text-[10px] font-medium text-gray-600 dark:text-gray-300 tabular-nums">
                          {day.count}
                        </span>
                        <div className="w-full h-16 flex items-end justify-center">
                          <div
                            className={`w-full max-w-[24px] rounded-t-md ${
                              day.count >= target
                                ? 'bg-emerald-500'
                                : day.count > 0
                                  ? 'bg-slate-300 dark:bg-slate-600'
                                  : 'bg-gray-100 dark:bg-gray-800'
                            }`}
                            style={{ height: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[10px] text-gray-400 tabular-nums">{day.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
