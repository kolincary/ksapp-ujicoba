import { supabase } from './supabaseClient';

export type PaidFeatureKey = 'sound_pack' | 'pro_themes' | 'pro_analytics';
export type PaymentFeatureKey = PaidFeatureKey | 'bundle_all';
export type ProSoundPackId = 'default' | 'mechanical' | 'retro_8bit' | 'soft_chime' | 'voice_id';
export type ProThemeId = 'default' | 'tema_4' | 'tema_5' | 'tema_6';
export type ScanSoundEvent = 'success' | 'duplicate' | 'error' | 'cancel';

export interface UserEntitlement {
  id?: string;
  user_key: string;
  user_email?: string | null;
  employee_name?: string | null;
  feature_sound_pack: boolean;
  feature_pro_themes: boolean;
  feature_pro_analytics: boolean;
  sound_pack_expires_at?: string | null;
  pro_themes_expires_at?: string | null;
  pro_analytics_expires_at?: string | null;
  notes?: string;
  updated_by?: string;
  updated_at?: string;
}

export interface UserAddonPreferences {
  user_key: string;
  selected_sound_pack: ProSoundPackId;
  selected_pro_theme: ProThemeId;
  daily_target: number;
  zen_mode: boolean;
  haptic_custom: boolean;
  updated_at?: string;
}

export interface PaidFeatureMeta {
  key: PaidFeatureKey;
  title: string;
  priceLabel: string;
  description: string;
}

export const PAID_FEATURES: PaidFeatureMeta[] = [
  {
    key: 'sound_pack',
    title: 'Custom Sound Pack & Getar',
    priceLabel: 'Rp10.000 / permanen',
    description: 'Pilihan suara scan (Mechanical, 8-Bit, Soft Chime, Suara Indonesia) dan pola getar khusus.',
  },
  {
    key: 'pro_themes',
    title: 'Tema Desain 4, 5 & 6',
    priceLabel: 'Rp15.000 / permanen',
    description: 'Tema 4 AMOLED, Tema 5 Emerald Night, dan Tema 6 Ocean Slate bergaya modern nyaman di mata.',
  },
  {
    key: 'pro_analytics',
    title: 'Analitik Pribadi & Target Harian',
    priceLabel: 'Rp10.000 / bulan',
    description: 'Target harian pribadi, kecepatan scan/menit, heatmap per jam & Zen Mode (hanya di dalam aplikasi, tanpa export).',
  },
];

export interface PaymentPlan {
  key: PaymentFeatureKey;
  title: string;
  amount: number;
  durationDays: number | null; // null = permanen
  durationLabel: string;
  badge?: string;
}

export const PAYMENT_PLANS: PaymentPlan[] = [
  { key: 'bundle_all', title: 'Paket Lengkap (Semua Add-on)', amount: 25000, durationDays: null, durationLabel: 'Hemat Rp10.000 • Permanen', badge: 'Terlaris' },
  { key: 'pro_themes', title: 'Tema Desain 4, 5 & 6', amount: 15000, durationDays: null, durationLabel: 'Sekali bayar (Permanen)' },
  { key: 'sound_pack', title: 'Custom Sound Pack & Getar', amount: 10000, durationDays: null, durationLabel: 'Sekali bayar (Permanen)' },
  { key: 'pro_analytics', title: 'Analitik Pribadi & Target', amount: 10000, durationDays: 30, durationLabel: 'Aktif 30 hari' },
];

export interface AddonPaymentSettings {
  qrisImageUrl: string;
  bankName: string;
  bankAccountNo: string;
  bankAccountName: string;
  adminWhatsapp: string;
}

export interface AddonPaymentRequest {
  id?: string;
  payment_code: string;
  user_key: string;
  user_email?: string | null;
  employee_name?: string | null;
  feature_key: PaymentFeatureKey;
  plan_label: string;
  amount: number;
  duration_days?: number | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  note?: string;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  created_at?: string;
}

export const DEFAULT_PAYMENT_SETTINGS: AddonPaymentSettings = {
  qrisImageUrl: '',
  bankName: 'BCA',
  bankAccountNo: '',
  bankAccountName: 'Admin Kalindo',
  adminWhatsapp: '',
};

const PAYMENT_SETTINGS_KEY = 'addon_payment_settings';
export const PRO_ADDONS_GLOBAL_ENABLED_KEY = 'pro_addons_enabled';

/**
 * Cek apakah menu "Fitur Ekstra & Tema" aktif secara universal (global).
 * DEFAULT: false (OFF / tersembunyi di Pengaturan semua user).
 */
export async function fetchProAddonsGlobalEnabled(): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select('setting_value')
      .eq('setting_key', PRO_ADDONS_GLOBAL_ENABLED_KEY)
      .maybeSingle();

    if (!error && data && data.setting_value !== undefined && data.setting_value !== null) {
      return String(data.setting_value).trim().toLowerCase() === 'true';
    }
  } catch {}
  return false;
}

export async function setProAddonsGlobalEnabled(enabled: boolean): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase
      .from('app_settings')
      .upsert({
        setting_key: PRO_ADDONS_GLOBAL_ENABLED_KEY,
        setting_value: enabled ? 'true' : 'false',
      }, { onConflict: 'setting_key' });
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Gagal mengubah status global' };
  }
}

export async function fetchAddonPaymentSettings(): Promise<AddonPaymentSettings> {
  try {
    const { data } = await supabase
      .from('app_settings')
      .select('setting_value')
      .eq('setting_key', PAYMENT_SETTINGS_KEY)
      .maybeSingle();
    if (data?.setting_value) {
      const parsed = typeof data.setting_value === 'string' ? JSON.parse(data.setting_value) : data.setting_value;
      return { ...DEFAULT_PAYMENT_SETTINGS, ...parsed };
    }
  } catch {}
  return DEFAULT_PAYMENT_SETTINGS;
}

export async function saveAddonPaymentSettings(settings: AddonPaymentSettings): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase
      .from('app_settings')
      .upsert({
        setting_key: PAYMENT_SETTINGS_KEY,
        setting_value: JSON.stringify(settings),
      }, { onConflict: 'setting_key' });
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Gagal menyimpan pengaturan pembayaran' };
  }
}

export function generatePaymentCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `KLD-${num}`;
}

export async function createPaymentRequest(params: {
  userEmail?: string | null;
  employeeName?: string | null;
  plan: PaymentPlan;
  note?: string;
  paymentCode?: string;
}): Promise<{ success: boolean; request?: AddonPaymentRequest; error?: string }> {
  const userKey = buildUserKey(params.userEmail, params.employeeName);
  const paymentCode = params.paymentCode || generatePaymentCode();
  const payload: AddonPaymentRequest = {
    payment_code: paymentCode,
    user_key: userKey,
    user_email: params.userEmail ? params.userEmail.trim().toLowerCase() : null,
    employee_name: params.employeeName ? params.employeeName.trim().toUpperCase() : null,
    feature_key: params.plan.key,
    plan_label: params.plan.title,
    amount: params.plan.amount,
    duration_days: params.plan.durationDays,
    status: 'PENDING',
    note: params.note || '',
  };
  try {
    const { data, error } = await supabase
      .from('addon_payment_requests')
      .insert(payload)
      .select()
      .single();
    if (error) return { success: false, error: error.message };
    return { success: true, request: (data || payload) as AddonPaymentRequest };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Gagal mengirim konfirmasi pembayaran' };
  }
}

export async function listPaymentRequests(): Promise<{ data: AddonPaymentRequest[]; error?: string }> {
  try {
    const { data, error } = await supabase
      .from('addon_payment_requests')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) return { data: [], error: error.message };
    return { data: (data || []) as AddonPaymentRequest[] };
  } catch (err: any) {
    return { data: [], error: err?.message || 'Gagal memuat permintaan pembayaran' };
  }
}

export async function approvePaymentRequest(
  req: AddonPaymentRequest,
  adminUsername = 'admin'
): Promise<{ success: boolean; error?: string }> {
  try {
    const existing = await fetchUserEntitlements(req.user_email, req.employee_name);
    const expiresAt = req.duration_days
      ? new Date(Date.now() + req.duration_days * 86400000).toISOString()
      : null;

    const updated: UserEntitlement = {
      ...existing,
      user_key: req.user_key,
      user_email: req.user_email || existing.user_email || null,
      employee_name: req.employee_name || existing.employee_name || null,
      notes: `Lunas ${req.payment_code} (${req.plan_label})`,
      updated_by: adminUsername,
    };

    if (req.feature_key === 'bundle_all' || req.feature_key === 'sound_pack') {
      updated.feature_sound_pack = true;
      updated.sound_pack_expires_at = expiresAt;
    }
    if (req.feature_key === 'bundle_all' || req.feature_key === 'pro_themes') {
      updated.feature_pro_themes = true;
      updated.pro_themes_expires_at = expiresAt;
    }
    if (req.feature_key === 'bundle_all' || req.feature_key === 'pro_analytics') {
      updated.feature_pro_analytics = true;
      updated.pro_analytics_expires_at = req.feature_key === 'bundle_all' ? null : expiresAt;
    }

    const entRes = await upsertUserEntitlement(updated);
    if (!entRes.success) return entRes;

    const { error } = await supabase
      .from('addon_payment_requests')
      .update({
        status: 'APPROVED',
        reviewed_by: adminUsername,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', req.id);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Gagal menyetujui pembayaran' };
  }
}

export async function rejectPaymentRequest(
  reqId: string,
  adminUsername = 'admin'
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase
      .from('addon_payment_requests')
      .update({
        status: 'REJECTED',
        reviewed_by: adminUsername,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', reqId);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Gagal menolak pembayaran' };
  }
}

export const PRO_SOUND_PACKS: {
  id: ProSoundPackId;
  name: string;
  desc: string;
  isPro: boolean;
}[] = [
  { id: 'default', name: 'Beep Standar', desc: 'Suara bawaan aplikasi', isPro: false },
  { id: 'mechanical', name: 'Mechanical Click', desc: 'Klik renyah seperti keyboard mekanikal', isPro: true },
  { id: 'retro_8bit', name: '8-Bit Retro', desc: 'Nada koin & alert game klasik', isPro: true },
  { id: 'soft_chime', name: 'Soft Chime', desc: 'Nada lembut, tidak bikin stres saat shift panjang', isPro: true },
  { id: 'voice_id', name: 'Suara Indonesia (TTS)', desc: 'Ucapan "Masuk", "Duplikat", "Batal!"', isPro: true },
];

export const PRO_THEMES: {
  id: ProThemeId;
  name: string;
  badge: string;
  desc: string;
  swatches: [string, string, string];
  iconBg: string;
  iconColor: string;
  badgeBg: string;
  isPro: boolean;
}[] = [
  {
    id: 'tema_4',
    name: 'Tema 4',
    badge: 'AMOLED Black',
    desc: 'Hitam pekat hemat baterai & anti silau shift malam.',
    swatches: ['#000000', '#38bdf8', '#111111'],
    iconBg: '#111827',
    iconColor: '#38bdf8',
    badgeBg: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    isPro: true,
  },
  {
    id: 'tema_5',
    name: 'Tema 5',
    badge: 'Emerald Night',
    desc: 'Hijau zamrud gelap, tenang & nyaman di mata.',
    swatches: ['#071612', '#10b981', '#0f2922'],
    iconBg: '#064e3b',
    iconColor: '#34d399',
    badgeBg: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    isPro: true,
  },
  {
    id: 'tema_6',
    name: 'Tema 6',
    badge: 'Ocean Slate',
    desc: 'Biru-abu kalem, fokus bersih untuk scan cepat.',
    swatches: ['#0b1220', '#60a5fa', '#1e293b'],
    iconBg: '#1e3a8a',
    iconColor: '#93c5fd',
    badgeBg: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
    isPro: true,
  },
];

const ENTITLEMENT_CACHE_PREFIX = 'kalindo_entitlement_v1_';
const PREF_CACHE_PREFIX = 'kalindo_addon_pref_v1_';

export function buildUserKey(userEmail?: string | null, employeeName?: string | null): string {
  const name = String(employeeName || '').trim().toUpperCase();
  if (name) return `NAME:${name}`;
  const email = String(userEmail || '').trim().toLowerCase();
  if (email) return `EMAIL:${email}`;
  return 'GUEST';
}

export function getDefaultEntitlement(userKey: string, userEmail?: string | null, employeeName?: string | null): UserEntitlement {
  return {
    user_key: userKey,
    user_email: userEmail || null,
    employee_name: employeeName || null,
    feature_sound_pack: false,
    feature_pro_themes: false,
    feature_pro_analytics: false,
    sound_pack_expires_at: null,
    pro_themes_expires_at: null,
    pro_analytics_expires_at: null,
    notes: '',
  };
}

export function getDefaultPreferences(userKey: string): UserAddonPreferences {
  return {
    user_key: userKey,
    selected_sound_pack: 'default',
    selected_pro_theme: 'default',
    daily_target: 200,
    zen_mode: false,
    haptic_custom: false,
  };
}

export function isFeatureActive(entitlement: UserEntitlement | null | undefined, feature: PaidFeatureKey): boolean {
  if (!entitlement) return false;
  const flag =
    feature === 'sound_pack'
      ? entitlement.feature_sound_pack
      : feature === 'pro_themes'
        ? entitlement.feature_pro_themes
        : entitlement.feature_pro_analytics;
  if (!flag) return false;

  const expiresAt =
    feature === 'sound_pack'
      ? entitlement.sound_pack_expires_at
      : feature === 'pro_themes'
        ? entitlement.pro_themes_expires_at
        : entitlement.pro_analytics_expires_at;

  if (!expiresAt) return true; // Permanen
  const expMs = new Date(expiresAt).getTime();
  return isNaN(expMs) ? true : expMs > Date.now();
}

export function getFeatureExpiryLabel(entitlement: UserEntitlement | null | undefined, feature: PaidFeatureKey): string {
  if (!entitlement || !isFeatureActive(entitlement, feature)) return 'Terkunci';
  const expiresAt =
    feature === 'sound_pack'
      ? entitlement.sound_pack_expires_at
      : feature === 'pro_themes'
        ? entitlement.pro_themes_expires_at
        : entitlement.pro_analytics_expires_at;
  if (!expiresAt) return 'Aktif (Permanen)';
  try {
    const dt = new Date(expiresAt);
    return `Aktif s/d ${dt.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' })}`;
  } catch {
    return 'Aktif';
  }
}

export async function fetchUserEntitlements(
  userEmail?: string | null,
  employeeName?: string | null
): Promise<UserEntitlement> {
  const userKey = buildUserKey(userEmail, employeeName);
  const fallback = getDefaultEntitlement(userKey, userEmail, employeeName);
  if (userKey === 'GUEST') return fallback;

  try {
    const filters = [`user_key.eq.${userKey}`];
    if (userEmail && userEmail.trim()) {
      filters.push(`user_email.eq.${userEmail.trim().toLowerCase()}`);
    }
    if (employeeName && employeeName.trim()) {
      filters.push(`employee_name.eq.${employeeName.trim().toUpperCase()}`);
    }

    const { data, error } = await supabase
      .from('user_entitlements')
      .select('*')
      .or(filters.join(','))
      .limit(1)
      .maybeSingle();

    if (!error && data) {
      const normalized: UserEntitlement = {
        ...fallback,
        ...data,
      };
      try {
        localStorage.setItem(ENTITLEMENT_CACHE_PREFIX + userKey, JSON.stringify(normalized));
      } catch {}
      return normalized;
    }

    // Jika tabel belum dibuat di VPS atau tidak ada row, baca cache lokal
    const cached = localStorage.getItem(ENTITLEMENT_CACHE_PREFIX + userKey);
    if (cached) return { ...fallback, ...JSON.parse(cached) };
  } catch {
    try {
      const cached = localStorage.getItem(ENTITLEMENT_CACHE_PREFIX + userKey);
      if (cached) return { ...fallback, ...JSON.parse(cached) };
    } catch {}
  }
  return fallback;
}

export async function fetchUserAddonPreferences(userKey: string): Promise<UserAddonPreferences> {
  const fallback = getDefaultPreferences(userKey);
  if (!userKey || userKey === 'GUEST') return fallback;

  try {
    const cached = localStorage.getItem(PREF_CACHE_PREFIX + userKey);
    const localPref = cached ? { ...fallback, ...JSON.parse(cached) } : fallback;

    const { data, error } = await supabase
      .from('user_addon_preferences')
      .select('*')
      .eq('user_key', userKey)
      .maybeSingle();

    if (!error && data) {
      const merged: UserAddonPreferences = {
        user_key: userKey,
        selected_sound_pack: (data.selected_sound_pack || 'default') as ProSoundPackId,
        selected_pro_theme: (data.selected_pro_theme || 'default') as ProThemeId,
        daily_target: Number(data.daily_target) > 0 ? Number(data.daily_target) : 200,
        zen_mode: Boolean(data.zen_mode),
        haptic_custom: Boolean(data.haptic_custom),
        updated_at: data.updated_at,
      };
      try {
        localStorage.setItem(PREF_CACHE_PREFIX + userKey, JSON.stringify(merged));
      } catch {}
      return merged;
    }
    return localPref;
  } catch {
    try {
      const cached = localStorage.getItem(PREF_CACHE_PREFIX + userKey);
      if (cached) return { ...fallback, ...JSON.parse(cached) };
    } catch {}
    return fallback;
  }
}

export async function saveUserAddonPreferences(pref: UserAddonPreferences): Promise<boolean> {
  const payload: UserAddonPreferences = {
    ...pref,
    daily_target: Math.max(10, Math.min(5000, Number(pref.daily_target) || 200)),
    updated_at: new Date().toISOString(),
  };
  try {
    localStorage.setItem(PREF_CACHE_PREFIX + pref.user_key, JSON.stringify(payload));
  } catch {}
  try {
    const { error } = await supabase
      .from('user_addon_preferences')
      .upsert(payload, { onConflict: 'user_key' });
    return !error;
  } catch {
    return false;
  }
}

export async function listAllUserEntitlements(): Promise<{ data: UserEntitlement[]; error?: string }> {
  try {
    const { data, error } = await supabase
      .from('user_entitlements')
      .select('*')
      .order('updated_at', { ascending: false });
    if (error) return { data: [], error: error.message };
    return { data: (data || []) as UserEntitlement[] };
  } catch (err: any) {
    return { data: [], error: err?.message || 'Gagal memuat daftar hak akses' };
  }
}

export async function upsertUserEntitlement(entitlement: UserEntitlement): Promise<{ success: boolean; error?: string }> {
  const payload = {
    user_key: entitlement.user_key,
    user_email: entitlement.user_email ? entitlement.user_email.trim().toLowerCase() : null,
    employee_name: entitlement.employee_name ? entitlement.employee_name.trim().toUpperCase() : null,
    feature_sound_pack: Boolean(entitlement.feature_sound_pack),
    feature_pro_themes: Boolean(entitlement.feature_pro_themes),
    feature_pro_analytics: Boolean(entitlement.feature_pro_analytics),
    sound_pack_expires_at: entitlement.sound_pack_expires_at || null,
    pro_themes_expires_at: entitlement.pro_themes_expires_at || null,
    pro_analytics_expires_at: entitlement.pro_analytics_expires_at || null,
    notes: entitlement.notes || '',
    updated_by: entitlement.updated_by || 'admin',
    updated_at: new Date().toISOString(),
  };
  try {
    const { error } = await supabase
      .from('user_entitlements')
      .upsert(payload, { onConflict: 'user_key' });
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Gagal menyimpan hak akses' };
  }
}

// ─── Synthesizer Audio Pro (Web Audio API & Indonesian TTS, Offline Ready) ───
let sharedAudioCtx: AudioContext | null = null;
function getAudioCtx(): AudioContext | null {
  try {
    if (!sharedAudioCtx) {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      if (Ctx) sharedAudioCtx = new Ctx();
    }
    if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.25,
  freqEnd?: number
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (freqEnd) {
    osc.frequency.exponentialRampToValueAtTime(freqEnd, now + duration);
  }
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playProSound(packId: ProSoundPackId, event: ScanSoundEvent): boolean {
  if (packId === 'default') return false;

  if (packId === 'voice_id') {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const text =
          event === 'success'
            ? 'Oke'
            : event === 'duplicate'
              ? 'Duplikat'
              : event === 'cancel'
                ? 'Batal! Pisahkan'
                : 'Gagal';
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'id-ID';
        utter.rate = event === 'success' ? 1.25 : 1.05;
        utter.pitch = event === 'cancel' ? 1.2 : 1.0;
        utter.volume = 0.9;
        window.speechSynthesis.speak(utter);
        return true;
      }
    } catch {}
    // fallback ke soft_chime jika TTS tidak tersedia
    packId = 'soft_chime';
  }

  const ctx = getAudioCtx();
  if (!ctx) return false;

  if (packId === 'mechanical') {
    if (event === 'success') {
      playTone(ctx, 1900, 0, 0.045, 'square', 0.14, 900);
      playTone(ctx, 2600, 0.035, 0.035, 'triangle', 0.12, 1400);
    } else if (event === 'duplicate') {
      playTone(ctx, 620, 0, 0.06, 'square', 0.16);
      playTone(ctx, 520, 0.09, 0.06, 'square', 0.16);
    } else if (event === 'cancel') {
      playTone(ctx, 320, 0, 0.12, 'sawtooth', 0.22, 180);
      playTone(ctx, 260, 0.16, 0.2, 'sawtooth', 0.22, 140);
    } else {
      playTone(ctx, 280, 0, 0.15, 'sawtooth', 0.18, 160);
    }
    return true;
  }

  if (packId === 'retro_8bit') {
    if (event === 'success') {
      playTone(ctx, 987.77, 0, 0.07, 'square', 0.12);
      playTone(ctx, 1318.51, 0.07, 0.14, 'square', 0.12);
    } else if (event === 'duplicate') {
      playTone(ctx, 523.25, 0, 0.07, 'square', 0.14);
      playTone(ctx, 392.0, 0.08, 0.1, 'square', 0.14);
    } else if (event === 'cancel') {
      playTone(ctx, 440, 0, 0.08, 'square', 0.18);
      playTone(ctx, 330, 0.09, 0.08, 'square', 0.18);
      playTone(ctx, 220, 0.18, 0.22, 'square', 0.18);
    } else {
      playTone(ctx, 220, 0, 0.18, 'square', 0.16, 110);
    }
    return true;
  }

  if (packId === 'soft_chime') {
    if (event === 'success') {
      playTone(ctx, 659.25, 0, 0.18, 'sine', 0.22);
      playTone(ctx, 987.77, 0.06, 0.24, 'sine', 0.18);
    } else if (event === 'duplicate') {
      playTone(ctx, 440, 0, 0.12, 'triangle', 0.22);
      playTone(ctx, 440, 0.14, 0.16, 'triangle', 0.18);
    } else if (event === 'cancel') {
      playTone(ctx, 392, 0, 0.16, 'triangle', 0.26);
      playTone(ctx, 311.13, 0.16, 0.26, 'triangle', 0.24);
    } else {
      playTone(ctx, 330, 0, 0.22, 'triangle', 0.22, 220);
    }
    return true;
  }

  return false;
}

export function triggerCustomHaptic(event: ScanSoundEvent, enabled: boolean): void {
  if (!enabled || typeof navigator === 'undefined' || !navigator.vibrate) return;
  try {
    if (event === 'success') navigator.vibrate(60);
    else if (event === 'duplicate') navigator.vibrate([80, 50, 80]);
    else if (event === 'cancel') navigator.vibrate([180, 60, 180, 60, 320]);
    else navigator.vibrate([120, 50, 220]);
  } catch {}
}

// ─── Theme CSS Injector (Pro Themes) ─────────────────────────────────────────
const PRO_THEME_STYLE_ID = 'kalindo-pro-theme-styles';
const PRO_THEME_CSS = `
html[data-pro-theme="tema_4"] body,
html[data-pro-theme="tema_4"] .pk-root {
  background-color: #000000 !important;
  color: #f4f4f5 !important;
}
html[data-pro-theme="tema_4"] .dark\\:bg-gray-950,
html[data-pro-theme="tema_4"] .dark\\:bg-gray-900,
html[data-pro-theme="tema_4"] .bg-gray-50,
html[data-pro-theme="tema_4"] .bg-white {
  background-color: #050505 !important;
  color: #f4f4f5 !important;
}
html[data-pro-theme="tema_4"] .bg-gray-100,
html[data-pro-theme="tema_4"] .dark\\:bg-gray-800 {
  background-color: #111111 !important;
}
html[data-pro-theme="tema_4"] .border-gray-200,
html[data-pro-theme="tema_4"] .dark\\:border-gray-800,
html[data-pro-theme="tema_4"] .dark\\:border-gray-700 {
  border-color: #1f2937 !important;
}

html[data-pro-theme="tema_5"] body,
html[data-pro-theme="tema_5"] .pk-root {
  background-color: #071612 !important;
  color: #ecfdf5 !important;
}
html[data-pro-theme="tema_5"] .dark\\:bg-gray-950,
html[data-pro-theme="tema_5"] .dark\\:bg-gray-900,
html[data-pro-theme="tema_5"] .bg-gray-50,
html[data-pro-theme="tema_5"] .bg-white {
  background-color: #0b201a !important;
  color: #ecfdf5 !important;
}
html[data-pro-theme="tema_5"] .dark\\:bg-gray-800,
html[data-pro-theme="tema_5"] .bg-gray-100 {
  background-color: #113027 !important;
}
html[data-pro-theme="tema_5"] .border-gray-200,
html[data-pro-theme="tema_5"] .dark\\:border-gray-800,
html[data-pro-theme="tema_5"] .dark\\:border-gray-700 {
  border-color: #1c4a3c !important;
}

html[data-pro-theme="tema_6"] body,
html[data-pro-theme="tema_6"] .pk-root {
  background-color: #0b1220 !important;
  color: #f1f5f9 !important;
}
html[data-pro-theme="tema_6"] .dark\\:bg-gray-950,
html[data-pro-theme="tema_6"] .dark\\:bg-gray-900,
html[data-pro-theme="tema_6"] .bg-gray-50,
html[data-pro-theme="tema_6"] .bg-white {
  background-color: #10192b !important;
  color: #f1f5f9 !important;
}
html[data-pro-theme="tema_6"] .dark\\:bg-gray-800,
html[data-pro-theme="tema_6"] .bg-gray-100 {
  background-color: #18253d !important;
}
html[data-pro-theme="tema_6"] .border-gray-200,
html[data-pro-theme="tema_6"] .dark\\:border-gray-800,
html[data-pro-theme="tema_6"] .dark\\:border-gray-700 {
  border-color: #263653 !important;
}
`;

export function applyProTheme(themeId: ProThemeId): void {
  if (typeof document === 'undefined') return;
  let styleEl = document.getElementById(PRO_THEME_STYLE_ID) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = PRO_THEME_STYLE_ID;
    styleEl.textContent = PRO_THEME_CSS;
    document.head.appendChild(styleEl);
  }
  if (!themeId || themeId === 'default') {
    delete document.documentElement.dataset.proTheme;
  } else {
    document.documentElement.dataset.proTheme = themeId;
  }
}
