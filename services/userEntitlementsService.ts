import { supabase } from './supabaseClient';

export type PaidFeatureKey = 'sound_pack' | 'pro_themes' | 'pro_analytics';
export type ProSoundPackId = 'default' | 'mechanical' | 'retro_8bit' | 'soft_chime' | 'voice_id';
export type ProThemeId = 'default' | 'amoled_black' | 'warm_paper' | 'emerald_night' | 'ocean_slate';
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
    title: 'Tema Eksklusif Nyaman Mata',
    priceLabel: 'Rp15.000 / permanen',
    description: 'AMOLED Pure Black hemat baterai, Warm Paper, Emerald Night, dan Ocean Slate.',
  },
  {
    key: 'pro_analytics',
    title: 'Analitik Pribadi & Target Harian',
    priceLabel: 'Rp10.000 / bulan',
    description: 'Target harian pribadi, kecepatan scan/menit, heatmap per jam & Zen Mode (hanya di dalam aplikasi, tanpa export).',
  },
];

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
  desc: string;
  swatches: [string, string, string];
  isPro: boolean;
}[] = [
  { id: 'default', name: 'Standar Aplikasi', desc: 'Tampilan bawaan sistem', swatches: ['#ffffff', '#2563eb', '#0f172a'], isPro: false },
  { id: 'amoled_black', name: 'AMOLED Pure Black', desc: 'Hitam pekat hemat baterai & anti silau malam', swatches: ['#000000', '#38bdf8', '#111111'], isPro: true },
  { id: 'warm_paper', name: 'Warm Paper', desc: 'Nuansa kertas hangat, nyaman untuk mata', swatches: ['#f6f0e4', '#b45309', '#2b241c'], isPro: true },
  { id: 'emerald_night', name: 'Emerald Night', desc: 'Gelap tenang dengan aksen hijau zamrud', swatches: ['#071612', '#10b981', '#0f2922'], isPro: true },
  { id: 'ocean_slate', name: 'Ocean Slate', desc: 'Biru-abu kalem, fokus untuk shift panjang', swatches: ['#0f172a', '#60a5fa', '#1e293b'], isPro: true },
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
html[data-pro-theme="amoled_black"] body,
html[data-pro-theme="amoled_black"] .pk-root {
  background-color: #000000 !important;
  color: #f4f4f5 !important;
}
html[data-pro-theme="amoled_black"] .dark\\:bg-gray-950,
html[data-pro-theme="amoled_black"] .dark\\:bg-gray-900,
html[data-pro-theme="amoled_black"] .bg-gray-50,
html[data-pro-theme="amoled_black"] .bg-white {
  background-color: #050505 !important;
  color: #f4f4f5 !important;
}
html[data-pro-theme="amoled_black"] .bg-gray-100,
html[data-pro-theme="amoled_black"] .dark\\:bg-gray-800 {
  background-color: #111111 !important;
}
html[data-pro-theme="amoled_black"] .border-gray-200,
html[data-pro-theme="amoled_black"] .dark\\:border-gray-800,
html[data-pro-theme="amoled_black"] .dark\\:border-gray-700 {
  border-color: #1f2937 !important;
}

html[data-pro-theme="warm_paper"] body,
html[data-pro-theme="warm_paper"] .pk-root,
html[data-pro-theme="warm_paper"] .bg-gray-50 {
  background-color: #f6f0e4 !important;
  color: #2b241c !important;
}
html[data-pro-theme="warm_paper"] .bg-white {
  background-color: #fbf7ef !important;
  color: #2b241c !important;
}
html[data-pro-theme="warm_paper"] .border-gray-200,
html[data-pro-theme="warm_paper"] .border-gray-100 {
  border-color: #e2d6c0 !important;
}

html[data-pro-theme="emerald_night"] body,
html[data-pro-theme="emerald_night"] .pk-root {
  background-color: #071612 !important;
  color: #ecfdf5 !important;
}
html[data-pro-theme="emerald_night"] .dark\\:bg-gray-950,
html[data-pro-theme="emerald_night"] .dark\\:bg-gray-900,
html[data-pro-theme="emerald_night"] .bg-gray-50,
html[data-pro-theme="emerald_night"] .bg-white {
  background-color: #0b201a !important;
  color: #ecfdf5 !important;
}
html[data-pro-theme="emerald_night"] .dark\\:bg-gray-800,
html[data-pro-theme="emerald_night"] .bg-gray-100 {
  background-color: #113027 !important;
}
html[data-pro-theme="emerald_night"] .border-gray-200,
html[data-pro-theme="emerald_night"] .dark\\:border-gray-800,
html[data-pro-theme="emerald_night"] .dark\\:border-gray-700 {
  border-color: #1c4a3c !important;
}

html[data-pro-theme="ocean_slate"] body,
html[data-pro-theme="ocean_slate"] .pk-root {
  background-color: #0b1220 !important;
  color: #f1f5f9 !important;
}
html[data-pro-theme="ocean_slate"] .dark\\:bg-gray-950,
html[data-pro-theme="ocean_slate"] .dark\\:bg-gray-900,
html[data-pro-theme="ocean_slate"] .bg-gray-50,
html[data-pro-theme="ocean_slate"] .bg-white {
  background-color: #10192b !important;
  color: #f1f5f9 !important;
}
html[data-pro-theme="ocean_slate"] .dark\\:bg-gray-800,
html[data-pro-theme="ocean_slate"] .bg-gray-100 {
  background-color: #18253d !important;
}
html[data-pro-theme="ocean_slate"] .border-gray-200,
html[data-pro-theme="ocean_slate"] .dark\\:border-gray-800,
html[data-pro-theme="ocean_slate"] .dark\\:border-gray-700 {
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
