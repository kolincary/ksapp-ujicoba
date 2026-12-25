import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, Volume2, Palette, Target, Plus, Search, RefreshCw, Loader2, Check, X } from 'lucide-react';
import {
  UserEntitlement,
  PaidFeatureKey,
  PAID_FEATURES,
  buildUserKey,
  listAllUserEntitlements,
  upsertUserEntitlement,
  isFeatureActive,
  getFeatureExpiryLabel,
} from '../services/userEntitlementsService';

interface ProAddonsManagerViewProps {
  currentAdminUsername?: string;
}

export const ProAddonsManagerView: React.FC<ProAddonsManagerViewProps> = ({ currentAdminUsername }) => {
  const [rows, setRows] = useState<UserEntitlement[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setErrorMsg(null);
    const res = await listAllUserEntitlements();
    if (res.error) {
      setErrorMsg(res.error);
    } else {
      setRows(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(r =>
      (r.employee_name || '').toLowerCase().includes(q) ||
      (r.user_email || '').toLowerCase().includes(q) ||
      (r.notes || '').toLowerCase().includes(q) ||
      r.user_key.toLowerCase().includes(q)
    );
  }, [rows, search]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newName.trim().toUpperCase();
    const cleanEmail = newEmail.trim().toLowerCase();
    if (!cleanName && !cleanEmail) return;

    const userKey = buildUserKey(cleanEmail, cleanName);
    setSavingKey(userKey);
    const payload: UserEntitlement = {
      user_key: userKey,
      employee_name: cleanName || null,
      user_email: cleanEmail || null,
      feature_sound_pack: false,
      feature_pro_themes: false,
      feature_pro_analytics: false,
      notes: newNotes.trim(),
      updated_by: currentAdminUsername || 'admin',
    };
    const res = await upsertUserEntitlement(payload);
    setSavingKey(null);
    if (!res.success) {
      setErrorMsg(res.error || 'Gagal menambahkan user');
      return;
    }
    setNewName('');
    setNewEmail('');
    setNewNotes('');
    showToast(`User ${cleanName || cleanEmail} berhasil ditambahkan.`);
    loadData();
  };

  const updateFeature = async (
    row: UserEntitlement,
    feature: PaidFeatureKey,
    mode: 'OFF' | 'TRIAL_3D' | 'MONTH_30D' | 'PERMANENT'
  ) => {
    const enabled = mode !== 'OFF';
    const expiresAt =
      mode === 'TRIAL_3D'
        ? new Date(Date.now() + 3 * 86400000).toISOString()
        : mode === 'MONTH_30D'
          ? new Date(Date.now() + 30 * 86400000).toISOString()
          : null;

    const updated: UserEntitlement = {
      ...row,
      updated_by: currentAdminUsername || 'admin',
      ...(feature === 'sound_pack'
        ? { feature_sound_pack: enabled, sound_pack_expires_at: expiresAt }
        : feature === 'pro_themes'
          ? { feature_pro_themes: enabled, pro_themes_expires_at: expiresAt }
          : { feature_pro_analytics: enabled, pro_analytics_expires_at: expiresAt }),
    };

    setSavingKey(`${row.user_key}:${feature}`);
    const res = await upsertUserEntitlement(updated);
    setSavingKey(null);
    if (!res.success) {
      setErrorMsg(res.error || 'Gagal menyimpan perubahan');
      return;
    }
    setRows(prev => prev.map(r => (r.user_key === row.user_key ? updated : r)));
    showToast('Akses fitur berhasil diperbarui.');
  };

  const renderFeatureIcon = (key: PaidFeatureKey) => {
    if (key === 'sound_pack') return <Volume2 size={14} />;
    if (key === 'pro_themes') return <Palette size={14} />;
    return <Target size={14} />;
  };

  return (
    <div className="w-full h-full overflow-y-auto p-4 sm:p-6 space-y-5 bg-gray-50/40 dark:bg-gray-900">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 sm:p-5">
        <div>
          <h2 className="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <Sparkles size={20} className="text-blue-600 dark:text-blue-400" />
            Manajemen Fitur Berbayar (Per User)
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
            Atur aktivasi <strong>Sound Pack</strong>, <strong>Tema Eksklusif</strong>, dan <strong>Analitik Pribadi</strong> (tanpa export data perusahaan) untuk masing-masing staf.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="h-9 px-3.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-xs font-medium text-gray-700 dark:text-gray-200 flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-medium flex items-center gap-2">
          <Check size={14} />
          <span>{toast}</span>
        </div>
      )}

      {errorMsg && (
        <div className="px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-semibold">Perhatian Database VPS</span>
            <button type="button" onClick={() => setErrorMsg(null)} className="cursor-pointer"><X size={14} /></button>
          </div>
          <p>{errorMsg}</p>
          <p className="opacity-80">Pastikan script <code>create_user_entitlements_table.sql</code> sudah dijalankan satu kali di SQL Editor Supabase VPS.</p>
        </div>
      )}

      {/* Catalog Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {PAID_FEATURES.map(feat => (
          <div key={feat.key} className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-900 dark:text-white">
                {renderFeatureIcon(feat.key)}
                {feat.title}
              </span>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/60">
                {feat.priceLabel}
              </span>
            </div>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">{feat.description}</p>
          </div>
        ))}
      </div>

      {/* Add User Form */}
      <form onSubmit={handleAddUser} className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
        <div>
          <label className="block text-[11px] font-medium text-gray-500 dark:text-gray-400 mb-1">Nama Staf (di Scanner)</label>
          <input
            type="text"
            placeholder="Contoh: BUDI"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="w-full h-9 px-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs text-gray-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-gray-500 dark:text-gray-400 mb-1">Email Akun (opsional)</label>
          <input
            type="email"
            placeholder="staf@kalindo.com"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            className="w-full h-9 px-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs text-gray-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-gray-500 dark:text-gray-400 mb-1">Catatan Pembayaran</label>
          <input
            type="text"
            placeholder="QRIS / Trial / Promo"
            value={newNotes}
            onChange={(e) => setNewNotes(e.target.value)}
            className="w-full h-9 px-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs text-gray-900 dark:text-white"
          />
        </div>
        <button
          type="submit"
          disabled={(!newName.trim() && !newEmail.trim()) || savingKey !== null}
          className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus size={14} />
          <span>Tambah User</span>
        </button>
      </form>

      {/* Search & Table */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl overflow-hidden">
        <div className="p-3.5 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Cari nama staf, email, atau catatan..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-9 pl-8 pr-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs text-gray-900 dark:text-white"
            />
          </div>
          <span className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">{filtered.length} User</span>
        </div>

        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-xs text-gray-500">
            <Loader2 size={16} className="animate-spin" />
            <span>Memuat daftar hak akses...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-gray-400">
            Belum ada user terdaftar. Tambahkan staf di form di atas untuk mulai mengaktifkan fitur berbayar.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 dark:bg-gray-800/60 text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-gray-800">
                <tr>
                  <th className="px-4 py-3 font-medium">User / Staf</th>
                  {PAID_FEATURES.map(f => (
                    <th key={f.key} className="px-4 py-3 font-medium">{f.title}</th>
                  ))}
                  <th className="px-4 py-3 font-medium">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {filtered.map(row => (
                  <tr key={row.user_key} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/40">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-gray-900 dark:text-white">{row.employee_name || row.user_email || row.user_key}</p>
                      {row.user_email && <p className="text-[11px] text-gray-500">{row.user_email}</p>}
                    </td>
                    {PAID_FEATURES.map(feat => {
                      const active = isFeatureActive(row, feat.key);
                      const isBusy = savingKey === `${row.user_key}:${feat.key}`;
                      return (
                        <td key={feat.key} className="px-4 py-3 align-top">
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-1.5">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium ${
                                active
                                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                  : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 border border-gray-200 dark:border-gray-700'
                              }`}>
                                {isBusy && <Loader2 size={10} className="animate-spin" />}
                                {getFeatureExpiryLabel(row, feat.key)}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              <button type="button" onClick={() => updateFeature(row, feat.key, 'TRIAL_3D')} className="px-1.5 py-0.5 text-[10px] rounded border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer">
                                Trial 3H
                              </button>
                              <button type="button" onClick={() => updateFeature(row, feat.key, 'MONTH_30D')} className="px-1.5 py-0.5 text-[10px] rounded border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer">
                                30H
                              </button>
                              <button type="button" onClick={() => updateFeature(row, feat.key, 'PERMANENT')} className="px-1.5 py-0.5 text-[10px] rounded border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer">
                                Permanen
                              </button>
                              {active && (
                                <button type="button" onClick={() => updateFeature(row, feat.key, 'OFF')} className="px-1.5 py-0.5 text-[10px] rounded border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer">
                                  Matikan
                                </button>
                              )}
                            </div>
                          </div>
                        </td>
                      );
                    })}
                    <td className="px-4 py-3 text-[11px] text-gray-500 dark:text-gray-400">
                      {row.notes || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
