import React, { useState, useEffect } from 'react';
import {
  Lock,
  ArrowLeft,
  User,
  Loader2,
  Eye,
  EyeOff,
  Shield,
  ShieldCheck,
  AlertCircle,
  Box,
  Package,
  Shuffle,
  ShieldAlert,
  Copy,
  Check,
  Sun,
  Moon,
  KeyRound,
  ScanLine
} from 'lucide-react';
import { getDeviceId } from '../services/deviceTracker';
import { checkDeviceAccess } from '../services/deviceSecurityService';
import { supabase } from '../services/supabaseClient';
import { AdminUser } from '../types';
import { getActiveLoginTheme, LoginThemeVariant } from '../services/themeSyncService';

interface AdminLoginProps {
  onSuccess: (adminUser: AdminUser) => void;
  onBack: () => void;
}

/* =========================================================================
   TEMA 2 ASSETS (VECTOR ILLUSTRATION & BRAND)
   ========================================================================= */

function IllustrationTema2({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 520 400"
      className={className}
      role="img"
      aria-label="Kotak paket terbuka dengan label barcode yang dipindai pemindai genggam"
    >
      <defs>
        <pattern id="admin_bc" width="9" height="1" patternUnits="userSpaceOnUse">
          <rect width="2" height="1" fill="#16191D" />
          <rect x="3" width="1" height="1" fill="#16191D" />
          <rect x="5" width="1" height="1" fill="#16191D" />
        </pattern>
      </defs>
      <path
        d="M10 110 C110 30 210 150 300 70 S450 50 510 14"
        fill="none"
        stroke="#fff"
        strokeOpacity=".16"
        strokeWidth="2"
        strokeDasharray="6 9"
      />
      <ellipse cx="260" cy="388" rx="160" ry="14" fill="#000" opacity=".28" />

      {/* Clipboard */}
      <g transform="translate(374 196) rotate(8)">
        <rect width="104" height="140" rx="9" fill="#EDE8DB" />
        <rect x="32" y="-8" width="40" height="18" rx="5" fill="#3A4A66" />
        {[40, 68, 96].map((y) => (
          <g key={y}>
            <path
              d={`M14 ${y} l5 5 9-10`}
              stroke="#2E7D5B"
              strokeWidth="3"
              fill="none"
              strokeLinecap="round"
            />
            <rect x="38" y={y - 4} width="52" height="5" rx="2.5" fill="#B9B2A0" />
          </g>
        ))}
      </g>

      {/* Kotak Paket Karton */}
      <polygon points="185,238 260,200 250,158 168,196" fill="#D8B488" />
      <polygon points="260,200 335,238 352,198 270,158" fill="#C9A173" />
      <polygon points="260,200 335,238 260,276 185,238" fill="#6F5233" />
      <polygon points="185,238 260,276 260,386 185,348" fill="#B58A5B" />
      <polygon points="260,276 335,238 335,348 260,386" fill="#9C7449" />
      <polygon points="185,238 260,276 238,302 162,264" fill="#C79B69" />
      <polygon points="260,276 335,238 358,264 282,302" fill="#B38956" />

      {/* Label Barcode dengan Animasi Sinar Scan */}
      <g transform="matrix(1 -0.507 0 1 260 276)">
        <rect x="9" y="46" width="57" height="48" rx="3" fill="#fff" />
        <rect x="14" y="54" width="47" height="22" fill="url(#admin_bc)" />
        <rect x="14" y="82" width="47" height="3" rx="1.5" fill="#B9B2A0" />
        <rect className="ks-sweep" x="6" y="52" width="63" height="3" rx="1.5" fill="#F2B705" />
      </g>

      {/* Pemindai Genggam (Barcode Scanner) */}
      <polygon points="350,116 268,322 328,336" fill="#F2B705" opacity=".16" />
      <g transform="translate(332 96) rotate(-24)">
        <rect width="84" height="34" rx="10" fill="#1F2A3D" />
        <rect x="8" y="8" width="16" height="18" rx="4" fill="#F2B705" />
        <rect x="44" y="26" width="26" height="70" rx="10" fill="#2A3A55" />
      </g>
    </svg>
  );
}

function BrandTema2() {
  return (
    <aside className="hidden overflow-hidden bg-[#0E1B2E] px-8 pt-10 pb-8 text-[#ECEEF0] lg:flex lg:flex-col lg:justify-between lg:sticky lg:top-0 lg:h-[100dvh] xl:px-14 xl:pt-14 xl:pb-12 select-none">
      <div className="max-w-md">
        <h1 className="text-4xl font-semibold tracking-tight xl:text-5xl">Kalindo Scan</h1>
        <p className="mt-3 text-base leading-relaxed text-[#8FA0B8] xl:text-lg xl:mt-4">
          Scan, sortir, dan packing yang efisien untuk gudang modern.
        </p>
      </div>
      <IllustrationTema2 className="mx-auto block w-full max-w-[34rem] max-h-[44vh] shrink-0" />
    </aside>
  );
}

/* =========================================================================
   MAIN COMPONENT: ADMIN LOGIN
   ========================================================================= */

export const AdminLogin: React.FC<AdminLoginProps> = ({ onSuccess, onBack }) => {
  // Theme Detection: Tema 1 (Klasik Biru) vs Tema 2 (Dark Navy & Vector)
  const [activeTheme] = useState<LoginThemeVariant>(() => getActiveLoginTheme());

  const [dark, setDark] = useState<boolean>(() => {
    return (
      document.documentElement.classList.contains('dark') ||
      localStorage.getItem('theme') === 'dark'
    );
  });

  const handleToggleTheme = () => {
    setDark((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.classList.add('dark');
        localStorage.setItem('theme', 'dark');
      } else {
        document.documentElement.classList.remove('dark');
        localStorage.setItem('theme', 'light');
      }
      return next;
    });
  };

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPinModal, setShowPinModal] = useState(false);
  const [guestPin, setGuestPin] = useState('');
  const [adminLockoutSeconds, setAdminLockoutSeconds] = useState(0);
  const [deviceBlockedModal, setDeviceBlockedModal] = useState<{
    isOpen: boolean;
    username: string;
    deviceId: string;
    reason: string;
  }>({
    isOpen: false,
    username: '',
    deviceId: '',
    reason: ''
  });
  const [copiedDevId, setCopiedDevId] = useState(false);

  const MAX_ADMIN_ATTEMPTS = 5;
  const ADMIN_LOCKOUT_SEC = 60;

  // Check existing admin lockout on mount
  useEffect(() => {
    try {
      const lockUntil = sessionStorage.getItem('admin_login_lock_until');
      if (lockUntil) {
        const remaining = Math.ceil((parseInt(lockUntil, 10) - Date.now()) / 1000);
        if (remaining > 0) {
          setAdminLockoutSeconds(remaining);
        } else {
          sessionStorage.removeItem('admin_login_lock_until');
          sessionStorage.removeItem('admin_login_attempts');
        }
      }
    } catch (e) {}
  }, []);

  // Admin lockout countdown timer
  useEffect(() => {
    if (adminLockoutSeconds <= 0) return;

    const timer = setInterval(() => {
      setAdminLockoutSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          try {
            sessionStorage.removeItem('admin_login_lock_until');
            sessionStorage.removeItem('admin_login_attempts');
          } catch (e) {}
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [adminLockoutSeconds]);

  const recordAdminFailedAttempt = () => {
    try {
      const attempts = parseInt(sessionStorage.getItem('admin_login_attempts') || '0', 10) + 1;
      sessionStorage.setItem('admin_login_attempts', attempts.toString());

      if (attempts >= MAX_ADMIN_ATTEMPTS) {
        const lockUntil = Date.now() + ADMIN_LOCKOUT_SEC * 1000;
        sessionStorage.setItem('admin_login_lock_until', lockUntil.toString());
        setAdminLockoutSeconds(ADMIN_LOCKOUT_SEC);
      }
    } catch (e) {}
  };

  const clearAdminFailedAttempts = () => {
    try {
      sessionStorage.removeItem('admin_login_attempts');
      sessionStorage.removeItem('admin_login_lock_until');
    } catch (e) {}
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (adminLockoutSeconds > 0) return;

    setError(null);
    setIsLoading(true);

    try {
      const validateAndProceed = async (adminUser: AdminUser) => {
        const currentDevId = getDeviceId();
        const check = await checkDeviceAccess(adminUser.username, currentDevId);
        if (!check.allowed) {
          setDeviceBlockedModal({
            isOpen: true,
            username: adminUser.username,
            deviceId: currentDevId,
            reason:
              check.reason ||
              'Perangkat ini belum diizinkan atau telah diblokir untuk login ke akun ini.'
          });
          return false;
        }
        clearAdminFailedAttempts();
        onSuccess(adminUser);
        return true;
      };

      // 1. Try secure Postgres RPC function verify_admin_login
      try {
        const { data: rpcData, error: rpcError } = await supabase.rpc('verify_admin_login', {
          p_username: username.trim(),
          p_password: password
        });

        if (!rpcError && rpcData && rpcData.id) {
          const adminUser: AdminUser = {
            id: rpcData.id,
            username: rpcData.username,
            permissions: rpcData.permissions || []
          };
          await validateAndProceed(adminUser);
          return;
        }
      } catch (rpcErr) {
        // Fallback to direct query if RPC is not yet created in Supabase
      }

      // 2. Direct database query fallback
      const { data, error: dbError } = await supabase
        .from('admin_users')
        .select('id, username, permissions')
        .eq('username', username.trim())
        .eq('password', password)
        .single();

      if (dbError) {
        recordAdminFailedAttempt();
        if (dbError.code === 'PGRST116') {
          throw new Error('Username atau password salah.');
        } else if (dbError.code === '42P01') {
          throw new Error("System Error: 'admin_users' table not found.");
        } else {
          throw dbError;
        }
      }

      if (data) {
        const adminUser: AdminUser = {
          id: data.id,
          username: data.username,
          permissions: data.permissions || []
        };
        await validateAndProceed(adminUser);
      }
    } catch (err: any) {
      console.error('Admin Login Error:', err);
      setError(err.message || 'Gagal masuk ke admin portal.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGuestLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (adminLockoutSeconds > 0) return;

    setError(null);
    setIsLoading(true);

    try {
      const { data, error: dbError } = await supabase
        .from('admin_users')
        .select('id, username, permissions')
        .eq('username', 'Tamu')
        .eq('password', guestPin)
        .maybeSingle();

      if (!dbError && data) {
        clearAdminFailedAttempts();
        const guestAdmin: AdminUser = {
          id: data.id,
          username: data.username,
          permissions: data.permissions || ['manage_batches']
        };
        onSuccess(guestAdmin);
        return;
      }

      if (guestPin === '1088') {
        clearAdminFailedAttempts();
        const guestAdmin: AdminUser = {
          id: -1,
          username: 'Tamu',
          permissions: ['manage_batches']
        };
        onSuccess(guestAdmin);
      } else {
        recordAdminFailedAttempt();
        setError('PIN Tamu salah.');
        setShowPinModal(false);
        setGuestPin('');
      }
    } catch (err: any) {
      setError('Gagal memvalidasi PIN Tamu.');
    } finally {
      setIsLoading(false);
    }
  };

  /* =========================================================================
     MODAL DIALOGS (SHARED)
     ========================================================================= */
  const renderModals = () => (
    <>
      {/* MODAL PIN TAMU */}
      {showPinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#050F2E]/75 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="guest-pin-title"
            className="w-full max-w-[340px] rounded-[28px] bg-white p-6 shadow-[0_24px_60px_-24px_rgba(5,15,46,0.65)] dark:bg-gray-900"
          >
            <h3 id="guest-pin-title" className="text-center text-[21px] font-bold text-[#101828] dark:text-white">
              Masukkan PIN Tamu
            </h3>
            <p className="mx-auto mt-1.5 max-w-[18rem] text-center text-[14px] leading-relaxed text-[#5A6478] dark:text-gray-400">
              PIN tamu diberikan oleh admin yang sedang berjaga
            </p>

            <form onSubmit={handleGuestLogin} className="mt-5">
              <label htmlFor="guest-pin" className="mb-1.5 block text-[13px] font-semibold text-[#5A6478] dark:text-gray-400">
                PIN Tamu
              </label>
              <input
                id="guest-pin"
                type="password"
                inputMode="numeric"
                value={guestPin}
                onChange={(e) => setGuestPin(e.target.value)}
                placeholder="****"
                autoFocus
                maxLength={6}
                className="h-[54px] w-full rounded-2xl border border-[#D6DBE6] bg-[#F5F7FB] px-4 text-center text-[22px] font-semibold tracking-[0.4em] text-[#101828] transition-colors placeholder:tracking-[0.3em] placeholder:text-[#8A93A6] focus:border-[#1765D6] focus:bg-white focus:outline-none focus:ring-[3px] focus:ring-[#1765D6]/25 dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:placeholder:text-gray-500"
              />

              <div className="mt-5 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowPinModal(false);
                    setGuestPin('');
                  }}
                  className="h-[50px] flex-1 cursor-pointer rounded-full border border-[#D6DBE6] bg-white text-[17px] font-semibold text-[#101828] transition-colors hover:bg-[#EDF1F8] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#1765D6]/35 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className={`h-[50px] flex-1 cursor-pointer rounded-full text-[17px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-offset-2 ${
                    activeTheme === 'tema_3'
                      ? 'bg-[#F5A623] text-[#14142B] hover:bg-[#E09212] focus-visible:ring-[#F5A623]/45'
                      : activeTheme === 'tema_2'
                        ? 'bg-[#0E1B2E] text-[#F2B705] hover:bg-[#17294A] dark:bg-[#F2B705] dark:text-[#0E1B2E] dark:hover:bg-[#E5A904] focus-visible:ring-[#0E1B2E]/45'
                        : 'bg-[#1765D6] text-white hover:bg-[#1355B8] focus-visible:ring-[#1765D6]/45'
                  }`}
                >
                  Masuk
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PERANGKAT DIBLOKIR / BELUM DIIZINKAN */}
      {deviceBlockedModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-white dark:bg-gray-900 rounded-3xl shadow-2xl p-6 sm:p-7 w-full max-w-md border border-red-200 dark:border-red-900/50 text-center relative overflow-hidden">
            <div className="w-14 h-14 rounded-2xl bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 mx-auto flex items-center justify-center mb-4 shadow-inner">
              <ShieldAlert size={32} />
            </div>

            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
              Akses Perangkat Ditolak
            </h3>

            <p className="text-xs text-gray-600 dark:text-gray-300 mb-4 leading-relaxed">
              {deviceBlockedModal.reason}
            </p>

            <div className="bg-gray-50 dark:bg-gray-800/80 rounded-2xl p-3.5 border border-gray-200 dark:border-gray-700 mb-4 text-left">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                ID Perangkat Anda
              </span>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-xs sm:text-sm text-gray-900 dark:text-white truncate">
                  {deviceBlockedModal.deviceId}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(deviceBlockedModal.deviceId);
                    setCopiedDevId(true);
                    setTimeout(() => setCopiedDevId(false), 2000);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-all flex items-center gap-1.5 shrink-0 shadow-sm cursor-pointer"
                >
                  {copiedDevId ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedDevId ? 'Tersalin!' : 'Salin ID'}</span>
                </button>
              </div>
            </div>

            <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40 rounded-xl mb-4 text-[11px] text-amber-800 dark:text-amber-300 text-left">
              💡 <strong>Tips:</strong> Salin ID Perangkat di atas dan kirimkan ke <strong>Admin Utama</strong> agar perangkat ini didaftarkan ke daftar perangkat yang diizinkan untuk akun <strong>{deviceBlockedModal.username}</strong>.
            </div>

            <button
              type="button"
              onClick={() => setDeviceBlockedModal((prev) => ({ ...prev, isOpen: false }))}
              className="w-full py-2.5 bg-gray-900 dark:bg-white text-white dark:text-gray-900 hover:bg-gray-800 dark:hover:bg-gray-100 font-semibold rounded-xl text-xs transition-all shadow-md cursor-pointer"
            >
              Saya Mengerti & Tutup
            </button>
          </div>
        </div>
      )}
    </>
  );

  /* =========================================================================
     VIEW: TEMA 3 (WARM CREAM & AMBER - FULL-BLEED SPLIT MATCHING LOGIN SCREEN)
     ========================================================================= */
  if (activeTheme === 'tema_3') {
    const renderWarmAdminIllustration = (className: string) => (
      <svg viewBox="0 0 420 260" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
        <path d="M36 90 Q140 24 260 66 T392 42" stroke="#14142B" strokeWidth="1.75" strokeDasharray="5 7" opacity="0.22" />
        <ellipse cx="215" cy="232" rx="135" ry="12" fill="#92400E" opacity="0.18" />

        {/* Corrugated Parcel */}
        <g transform="translate(115 98)">
          <path d="M18 14 L84 0 L150 14 L136 32 L18 32 Z" fill="#FFF7EB" opacity="0.95" />
          <rect x="14" y="26" width="124" height="102" rx="14" fill="#FFFDF9" />
          <path d="M136 26 L152 14 L152 112 C152 119 146 125 138 128 L136 26 Z" fill="#FDE6C4" />
          <rect x="65" y="10" width="24" height="30" rx="3" fill="#B45309" opacity="0.24" />
          <rect x="30" y="50" width="92" height="60" rx="8" fill="#FFFFFF" stroke="#E8DCCB" strokeWidth="1.5" />
          <rect x="38" y="59" width="38" height="5.5" rx="2" fill="#14142B" opacity="0.82" />
          <rect x="38" y="69" width="56" height="3.5" rx="1.5" fill="#7A7A8C" opacity="0.55" />
          <g fill="#14142B" opacity="0.88">
            <rect x="38" y="81" width="3.5" height="21" />
            <rect x="44" y="81" width="1.5" height="21" />
            <rect x="49" y="81" width="5" height="21" />
            <rect x="57" y="81" width="2" height="21" />
            <rect x="62" y="81" width="4" height="21" />
            <rect x="69" y="81" width="1.5" height="21" />
            <rect x="74" y="81" width="5.5" height="21" />
            <rect x="83" y="81" width="2" height="21" />
            <rect x="88" y="81" width="3.5" height="21" />
            <rect x="95" y="81" width="1.5" height="21" />
            <rect x="100" y="81" width="4.5" height="21" />
            <rect x="108" y="81" width="2.5" height="21" />
          </g>
        </g>

        {/* Checklist Card */}
        <g transform="translate(274 114) rotate(5)">
          <rect x="0" y="10" width="68" height="86" rx="12" fill="#FFFDF9" stroke="#E8DCCB" strokeWidth="1.5" />
          <rect x="20" y="2" width="28" height="14" rx="5" fill="#14142B" opacity="0.85" />
          <path d="M13 34 L18 39 L26 30" stroke="#10B981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="32" y="33" width="24" height="4" rx="2" fill="#E2D6C5" />
          <path d="M13 52 L18 57 L26 48" stroke="#10B981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="32" y="51" width="24" height="4" rx="2" fill="#E2D6C5" />
          <path d="M13 70 L18 75 L26 66" stroke="#10B981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="32" y="69" width="20" height="4" rx="2" fill="#E2D6C5" />
        </g>

        <line x1="158" y1="186" x2="250" y2="186" stroke="#B91C1C" strokeWidth="2.2" strokeLinecap="round" opacity="0.72" />

        <g transform="translate(254 44) rotate(18)">
          <rect x="30" y="38" width="16" height="48" rx="8" fill="#14142B" />
          <rect x="34" y="46" width="4" height="22" rx="2" fill="#FDBA27" opacity="0.95" />
          <rect x="4" y="12" width="52" height="32" rx="12" fill="#14142B" />
          <rect x="14" y="19" width="32" height="8" rx="4" fill="#2A2A4A" />
          <rect x="0" y="17" width="8" height="22" rx="4" fill="#B91C1C" opacity="0.88" />
        </g>
      </svg>
    );

    return (
      <div
        className={`min-h-[100dvh] h-[100dvh] w-full lg:grid lg:grid-cols-2 select-none overflow-x-hidden overflow-y-auto lg:overflow-hidden transition-colors duration-300 ${
          dark ? 'bg-[#16141A] text-[#FFF5E8]' : 'bg-[#FFF5E8] text-[#14142B]'
        }`}
      >
        {/* Kolom Kiri: Brand & Ilustrasi (Desktop, Full-Bleed Top-Bottom & Left-Right) */}
        <aside
          className="relative hidden lg:flex lg:flex-col lg:justify-between p-10 xl:p-14 overflow-hidden bg-gradient-to-br from-[#FFC962] to-[#FDB447] text-[#14142B]"
        >
          <div className="relative z-10 max-w-md">
            <h1 className="text-3xl xl:text-4xl font-extrabold tracking-tight leading-tight">
              Admin Portal
            </h1>
            <p className="mt-2.5 text-sm xl:text-base leading-relaxed text-[#14142B]/80">
              Akses konsol manajemen untuk pengaturan peran, PIN, dan audit sistem Kalindo Scan.
            </p>
          </div>

          <div className="relative z-10 my-auto flex items-center justify-center py-6">
            {renderWarmAdminIllustration('w-full max-w-[26rem] xl:max-w-[29rem] h-auto drop-shadow-sm')}
          </div>

          <div className="relative z-10 flex items-center justify-between text-xs font-semibold text-[#14142B]/70">
            <span>Warehouse Management Console</span>
            <span className="font-mono">v2.3 Cloud</span>
          </div>
        </aside>

        {/* Kolom Kanan: Card Login Admin */}
        <main
          className={`relative flex min-h-[100dvh] lg:h-[100dvh] w-full flex-col items-center justify-between gap-4 overflow-y-auto px-4 py-5 sm:px-6 lg:px-10 lg:py-6 ${
            dark
              ? 'bg-gradient-to-b from-[#FFC962] to-[#FDB447] lg:bg-none lg:bg-[#16141A]'
              : 'bg-gradient-to-b from-[#FFC962] to-[#FDB447] lg:bg-none lg:bg-[#FFF5E8]'
          }`}
        >
          {/* Mobile Watermark */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 lg:hidden overflow-hidden">
            {renderWarmAdminIllustration('absolute bottom-0 left-1/2 w-[125%] max-w-none -translate-x-1/2 opacity-25 sm:w-[82%]')}
          </div>

          {/* Mobile Header Branding */}
          <header className="relative flex flex-col items-center text-center text-[#14142B] lg:hidden pt-2">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm bg-[#FFFDF9] text-[#14142B]">
              <Shield size={22} strokeWidth={2.2} />
            </div>
            <div className="mt-3 text-2xl font-extrabold tracking-tight">Admin Portal</div>
            <p className="mt-0.5 text-xs font-medium text-[#14142B]/75">
              Warehouse Management Console
            </p>
          </header>

          {/* Card Form Admin Login */}
          <div className="relative w-full max-w-[28rem] my-auto py-2">
            <section
              className={`relative rounded-3xl border p-6 sm:p-8 transition-colors duration-200 ${
                dark
                  ? 'bg-[#1F1D26] border-white/10 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.55)]'
                  : 'bg-[#FFFDF9] border-[#EFE2CE] shadow-[0_24px_60px_-24px_rgba(180,120,40,0.22)]'
              }`}
            >
              {/* Header Bar Inside Card: Kembali & Toggle Mode */}
              <div className="flex items-center justify-between mb-4">
                <button
                  type="button"
                  onClick={onBack}
                  aria-label="Kembali ke login utama"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-all active:scale-95 cursor-pointer ${
                    dark
                      ? 'bg-white/5 border-white/15 text-[#FFF5E8] hover:bg-white/10'
                      : 'bg-[#FFF5E8] border-[#EFE2CE] text-[#14142B] hover:bg-[#FFE7C2]'
                  }`}
                >
                  <ArrowLeft size={13} />
                  <span>Kembali</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleTheme}
                  aria-label={dark ? 'Mode terang' : 'Mode gelap'}
                  className={`w-8 h-8 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                    dark
                      ? 'bg-white/10 border-white/10 text-[#FDBA4B] hover:bg-white/15'
                      : 'bg-[#FFF5E8] border-[#EFE2CE] text-[#B45309] hover:bg-[#FFE7C2]'
                  }`}
                  title="Ganti Mode"
                >
                  {dark ? <Sun size={15} /> : <Moon size={15} />}
                </button>
              </div>

              {/* Brand Header di Dalam Card */}
              <div className="text-left">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-xs ${dark ? 'bg-[#FDBA4B]/15 text-[#FDBA4B] border border-[#FDBA4B]/30' : 'bg-[#FDB447] text-[#14142B]'}`}>
                  <Shield size={20} strokeWidth={2.2} />
                </div>
                <div className="mt-3.5 text-2xl font-bold tracking-tight">Admin Portal</div>
                <p className={`mt-0.5 text-xs ${dark ? 'text-[#9A9AAE]' : 'text-[#7A7A8C]'}`}>
                  Warehouse Management Console
                </p>
              </div>

              <div className="mt-4 text-left">
                <h2 className="text-base font-bold">Masuk Administrator</h2>
                <p className={`mt-0.5 text-xs ${dark ? 'text-[#9A9AAE]' : 'text-[#7A7A8C]'}`}>
                  Silakan isi kredensial akun admin Anda.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-3.5 flex items-start gap-2.5 rounded-2xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs sm:text-sm text-red-600 animate-[fadeIn_0.2s_ease-out]"
                >
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  <span className="flex-1">{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-4 space-y-3">
                <div className="relative">
                  <User size={15} className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${dark ? 'text-[#9A9AAE]' : 'text-[#8C7A6B]'}`} />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Username Admin"
                    className={`w-full h-11 rounded-xl border pl-10 pr-4 text-sm focus:outline-none transition-all ${
                      dark
                        ? 'bg-white/5 border-white/15 text-[#FFF5E8] placeholder:text-[#88889A] focus:border-[#FDBA4B] focus:ring-2 focus:ring-[#FDBA4B]/20'
                        : 'bg-[#FFF5E8]/60 border-[#EFE2CE] text-[#14142B] placeholder:text-[#9A8A78] focus:bg-white focus:border-[#F5A623] focus:ring-2 focus:ring-[#F5A623]/20'
                    }`}
                    autoFocus
                  />
                </div>

                <div className="relative">
                  <Lock size={15} className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${dark ? 'text-[#9A9AAE]' : 'text-[#8C7A6B]'}`} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password Admin"
                    className={`w-full h-11 rounded-xl border pl-10 pr-10 text-sm focus:outline-none transition-all ${
                      dark
                        ? 'bg-white/5 border-white/15 text-[#FFF5E8] placeholder:text-[#88889A] focus:border-[#FDBA4B] focus:ring-2 focus:ring-[#FDBA4B]/20'
                        : 'bg-[#FFF5E8]/60 border-[#EFE2CE] text-[#14142B] placeholder:text-[#9A8A78] focus:bg-white focus:border-[#F5A623] focus:ring-2 focus:ring-[#F5A623]/20'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 p-1 cursor-pointer transition-colors ${dark ? 'text-[#9A9AAE] hover:text-white' : 'text-[#8C7A6B] hover:text-[#14142B]'}`}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>

                {adminLockoutSeconds > 0 && (
                  <div className="bg-amber-500/10 text-amber-700 dark:text-amber-400 p-2.5 rounded-xl text-xs flex items-center gap-2 border border-amber-500/30">
                    <AlertCircle size={14} className="shrink-0" />
                    <span>
                      Terlalu banyak percobaan gagal. Tunggu <b>{adminLockoutSeconds}s</b>
                    </span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading || adminLockoutSeconds > 0}
                  aria-busy={isLoading}
                  className="mt-2 w-full h-12 rounded-full bg-gradient-to-b from-[#FDBE55] to-[#F9B13C] text-[#14142B] font-bold text-sm flex items-center justify-center gap-2 shadow-[0_10px_20px_rgba(253,186,75,0.35)] hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-70 cursor-pointer"
                >
                  {isLoading && <Loader2 size={16} className="animate-spin text-[#14142B]" />}
                  <span>
                    {isLoading
                      ? 'Memverifikasi kredensial…'
                      : adminLockoutSeconds > 0
                      ? `Terkunci (${adminLockoutSeconds}s)`
                      : 'Verifikasi Akses'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isLoading || adminLockoutSeconds > 0}
                  onClick={() => setShowPinModal(true)}
                  className={`w-full h-11 rounded-full border text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 ${
                    dark
                      ? 'border-white/15 bg-white/5 text-[#FFF5E8] hover:bg-white/10'
                      : 'border-[#EFE2CE] bg-[#FFF5E8] text-[#14142B] hover:bg-[#FFE7C2]'
                  }`}
                >
                  <KeyRound size={15} className={dark ? 'text-[#FDBA4B]' : 'text-[#B45309]'} />
                  <span>Masuk sebagai tamu</span>
                </button>
              </form>

              <p className={`mt-5 text-center text-[11px] leading-relaxed ${dark ? 'text-[#88889A]' : 'text-[#8C7A6B]'}`}>
                Akses ini hanya untuk personel berwenang. Semua aktivitas masuk akan dicatat untuk audit keamanan.
              </p>

              <div className={`mt-4 pt-3.5 border-t flex items-center justify-between text-xs ${dark ? 'border-white/10 text-[#9A9AAE]' : 'border-[#EFE2CE] text-[#7A7A8C]'}`}>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>Konsol aman</span>
                </span>
                <span className="font-mono text-[11px]">ADMIN-SECURE</span>
              </div>
            </section>
          </div>

          <div className="h-2 lg:hidden" />
        </main>

        {renderModals()}
      </div>
    );
  }

  /* =========================================================================
     VIEW: TEMA 2 (DARK NAVY & MODERN MINIMALIST CARD - MATCHING SCREENSHOT)
     ========================================================================= */
  if (activeTheme === 'tema_2') {
    return (
      <div
        className="ks-root min-h-[100dvh] h-[100dvh] w-full lg:grid lg:grid-cols-2 select-none overflow-x-hidden overflow-y-auto lg:overflow-hidden"
        data-theme={dark ? 'dark' : 'light'}
      >
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&display=swap');

          @media (min-width: 1024px) {
            :root, html {
              font-size: clamp(13px, min(2.2vh, 1.2vw), 18px);
            }
          }

          .ks-root {
            --page: #F3F4F2;
            --surface: #ffffff;
            --text: #16191D;
            --muted: #5B636B;
            --line: #D5D9DC;
            --hover: #F3F4F2;
            --ring: #B8860B;
            font-family: 'IBM Plex Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
            background: var(--page);
            color: var(--text);
          }
          .ks-root[data-theme='dark'] {
            --page: #0F1114;
            --surface: #181B1F;
            --text: #ECEEF0;
            --muted: #9AA3AB;
            --line: #2B3036;
            --hover: #22262B;
            --ring: #F2B705;
          }
          .ks-surface { background: var(--surface); }
          .ks-muted { color: var(--muted); }
          .ks-border { border-color: var(--line); }
          .ks-field { background: var(--surface); border-color: var(--line); color: var(--text); }
          .ks-btn:hover { background: var(--hover); }
          .ks-focus:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }

          @keyframes ks-sweep {
            to { transform: translateY(26px); }
          }
          .ks-sweep {
            animation: ks-sweep 2.2s ease-in-out infinite alternate;
          }

          @media (prefers-reduced-motion: reduce) {
            .ks-sweep { animation: none; }
          }
        `}</style>

        {/* Kolom Kiri: Brand & Ilustrasi (Desktop) */}
        <BrandTema2 />

        {/* Kolom Kanan: Card Login Admin */}
        <main className="relative flex min-h-[100dvh] lg:h-[100dvh] w-full flex-col items-center justify-between gap-4 overflow-y-auto bg-[#0E1B2E] px-4 py-4 sm:px-6 lg:px-8 lg:py-6 lg:bg-transparent [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {/* Mobile Watermark Background */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 lg:hidden">
            <IllustrationTema2 className="absolute bottom-0 left-1/2 block w-[135%] max-w-none -translate-x-1/2 opacity-40 sm:w-[88%]" />
            <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-[#0E1B2E] to-transparent" />
          </div>

          {/* Mobile Header Branding */}
          <header className="relative flex flex-col items-center text-center text-white lg:hidden pt-2">
            <div className="grid h-12 w-12 place-items-center rounded-xl bg-[#F2B705] text-[#16191D] shadow-sm">
              <ScanLine size={26} strokeWidth={2.4} />
            </div>
            <div className="mt-2.5 text-2xl font-semibold tracking-tight">Admin Portal</div>
            <p className="mt-0.5 text-xs text-[#8FA0B8]">Warehouse Management Console</p>
          </header>

          {/* Card Form Admin Login */}
          <div className="relative w-full max-w-[27rem] xl:max-w-[28rem] my-auto py-2">
            <section className="ks-surface ks-border relative rounded-3xl border p-5 pt-6 sm:p-7 sm:pt-7 shadow-[0_24px_60px_-28px_rgba(14,27,46,0.4)] transition-colors duration-200">
              {/* Header Bar Inside Card: Tombol Kembali & Toggle Mode */}
              <div className="flex items-center justify-between mb-3">
                <button
                  type="button"
                  onClick={onBack}
                  aria-label="Kembali ke login utama"
                  className="ks-focus ks-border ks-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold text-inherit transition-all active:scale-95 cursor-pointer shadow-2xs"
                  title="Kembali ke halaman login utama"
                >
                  <ArrowLeft size={13} />
                  <span>Kembali</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleTheme}
                  aria-label={dark ? 'Mode terang' : 'Mode gelap'}
                  className="ks-focus ks-border ks-btn grid h-8 w-8 place-items-center rounded-lg border text-inherit transition-colors cursor-pointer"
                >
                  {dark ? <Sun size={15} /> : <Moon size={15} />}
                </button>
              </div>

              {/* Desktop Brand Header di Dalam Card (Sama Persis dengan Screenshot) */}
              <div className="text-left">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#F2B705] text-[#16191D] shadow-sm">
                  <ScanLine size={22} strokeWidth={2.4} />
                </div>
                <div className="mt-3 text-2xl font-semibold tracking-tight">Admin Portal</div>
                <p className="ks-muted mt-0.5 text-xs">Warehouse Management Console</p>
              </div>

              <div className="mt-3 text-left">
                <h2 className="text-sm sm:text-base font-semibold">Selamat datang</h2>
                <p className="ks-muted mt-0.5 text-xs">
                  Silakan isi kredensial akun admin untuk masuk.
                </p>
              </div>

              {/* Error Message Box */}
              {error && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2.5 rounded-xl border border-red-600/30 bg-red-600/10 px-3.5 py-2.5 text-xs sm:text-sm text-red-600 animate-[fadeIn_0.2s_ease-out]"
                >
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  <span className="flex-1">{error}</span>
                </div>
              )}

              {/* Form Input Kredensial */}
              <form onSubmit={handleSubmit} className="mt-3 space-y-2.5">
                <div className="relative">
                  <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 ks-muted" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Username Admin"
                    className="ks-focus ks-field w-full h-11 rounded-xl sm:rounded-2xl border pl-9 pr-4 text-xs sm:text-sm focus:outline-none transition-all placeholder:text-gray-400 dark:placeholder:text-gray-500"
                    autoFocus
                  />
                </div>

                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 ks-muted" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password Admin"
                    className="ks-focus ks-field w-full h-11 rounded-xl sm:rounded-2xl border pl-9 pr-9 text-xs sm:text-sm focus:outline-none transition-all placeholder:text-gray-400 dark:placeholder:text-gray-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 ks-muted hover:text-inherit transition-colors p-1 cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>

                {adminLockoutSeconds > 0 && (
                  <div className="bg-amber-500/10 text-amber-600 dark:text-amber-400 p-2.5 rounded-xl text-xs flex items-center gap-2 border border-amber-500/30">
                    <AlertCircle size={14} className="shrink-0" />
                    <span>
                      Terlalu banyak percobaan gagal. Tunggu <b>{adminLockoutSeconds}s</b>
                    </span>
                  </div>
                )}

                {/* Tombol Utama: Verifikasi Akses (Pill shape tema 2) */}
                <button
                  type="submit"
                  disabled={isLoading || adminLockoutSeconds > 0}
                  aria-busy={isLoading}
                  className="ks-focus relative mt-3 flex h-11 sm:h-12 w-full items-center justify-center rounded-full border border-[#2B3A55] bg-[#0E1B2E] font-medium text-white transition-all hover:bg-[#17294A] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70 shadow-sm cursor-pointer"
                >
                  <span className="absolute left-1.5 grid h-8 w-8 place-items-center rounded-full bg-white text-[#0E1B2E] shadow-xs">
                    {isLoading ? (
                      <Loader2 size={16} className="animate-spin text-[#0E1B2E]" />
                    ) : (
                      <ShieldCheck size={16} className="text-[#0E1B2E]" />
                    )}
                  </span>
                  <span className="text-xs sm:text-sm font-medium tracking-wide">
                    {isLoading
                      ? 'Memverifikasi kredensial…'
                      : adminLockoutSeconds > 0
                      ? `Terkunci (${adminLockoutSeconds}s)`
                      : 'Verifikasi Akses Admin'}
                  </span>
                </button>

                {/* Divider Sistem Aman */}
                <div className="my-3 flex items-center gap-3">
                  <span className="ks-border flex-1 border-t" />
                  <span className="ks-muted text-[10px] sm:text-xs tracking-wider uppercase font-medium">
                    SISTEM AMAN
                  </span>
                  <span className="ks-border flex-1 border-t" />
                </div>

                {/* Tombol Sekunder: Masuk Sebagai Tamu */}
                <button
                  type="button"
                  disabled={isLoading || adminLockoutSeconds > 0}
                  onClick={() => setShowPinModal(true)}
                  className="ks-focus ks-border ks-btn flex h-10 w-full items-center justify-center gap-2 rounded-full border text-xs sm:text-sm font-medium transition-all active:scale-[0.99] cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <KeyRound size={15} />
                  <span>Masuk sebagai tamu</span>
                </button>
              </form>

              {/* Disclaimer Kebijakan */}
              <p className="ks-muted mt-4 text-center text-[10px] sm:text-[11px] leading-relaxed">
                Dengan masuk, Anda menyetujui Protokol Keselamatan Gudang dan Kebijakan Privasi Data internal.
              </p>

              {/* Card Footer Status */}
              <div className="ks-border ks-muted mt-3.5 flex items-center justify-between border-t pt-3 text-[10px] sm:text-[11px] font-medium">
                <span className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Sistem normal
                </span>
                <span className="font-mono tracking-wider">ID - JKT - 01</span>
              </div>
            </section>
          </div>

          {/* Mobile Footer */}
          <p className="relative text-[11px] text-[#8FA0B8] lg:hidden">
            Kalindo Scan &copy; {new Date().getFullYear()} Admin Portal
          </p>
        </main>

        {renderModals()}
      </div>
    );
  }

  /* =========================================================================
     VIEW: TEMA 1 (DESAIN LAMA - BIRU KALINDO KLASIK)
     ========================================================================= */
  return (
    <div className="h-full min-h-[100dvh] w-full flex flex-col lg:flex-row bg-[#f8fafc] dark:bg-gray-950 transition-colors duration-500 ease-in-out relative overflow-x-hidden overflow-y-auto lg:overflow-hidden select-none">
      {/* ================= MOBILE & TABLET LAYOUT (< lg) ================= */}
      <div
        className="lg:hidden relative flex min-h-[100dvh] w-full flex-col items-center overflow-hidden px-6 pb-6 pt-8"
        style={{
          fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          background: 'linear-gradient(to bottom, #1553DA 0%, #1540A8 45%, #050F2E 100%)'
        }}
      >
        {/* Dekorasi isometrik: satu lapis garis, menggantikan gambar latar */}
        <svg
          aria-hidden="true"
          viewBox="0 0 390 844"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <g fill="none" stroke="#C4DAFF" strokeWidth="1.5" strokeLinecap="round" opacity="0.11">
            <g>
              <path d="M300 46 L336 68 L336 112 L300 134 L264 112 L264 68 Z" />
              <path d="M264 68 L300 90 L336 68" />
              <path d="M300 90 L300 134" />
            </g>
            <g>
              <path d="M58 500 L88 518 L88 554 L58 572 L28 554 L28 518 Z" />
              <path d="M28 518 L58 536 L88 518" />
              <path d="M58 536 L58 572" />
            </g>
            <g>
              <path d="M96 742 L150 770 L150 826 L96 854 L42 826 L42 770 Z" />
              <path d="M42 770 L96 798 L150 770" />
              <path d="M96 798 L96 854" />
            </g>
            <g>
              <path d="M190 786 L232 808 L232 852 L190 874 L148 852 L148 808 Z" />
              <path d="M148 808 L190 830 L232 808" />
              <path d="M190 830 L190 874" />
            </g>
            <g>
              <path d="M286 730 L334 756 L334 806 L286 832 L238 806 L238 756 Z" />
              <path d="M238 756 L286 782 L334 756" />
              <path d="M286 782 L286 832" />
            </g>
            <path d="M-20 330 Q95 250 210 330 T440 330" strokeDasharray="7 9" opacity="0.85" />
            <path d="M-20 400 Q95 320 210 400 T440 400" strokeDasharray="7 9" opacity="0.6" />
          </g>
        </svg>

        {/* Navigasi atas */}
        <div className="relative z-10 flex w-full max-w-[400px] items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="flex h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-white/25 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-white/45 focus-visible:ring-offset-2 focus-visible:ring-offset-[#1553DA]"
          >
            <ArrowLeft size={14} />
            <span>Kembali</span>
          </button>

          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C4DAFF]/80">
            Admin Mode
          </span>
        </div>

        {/* Identitas modul */}
        <div className="relative z-10 flex flex-col items-center pt-6 text-center">
          <div className="grid h-[60px] w-[60px] shrink-0 place-items-center rounded-[18px] border border-white/25 bg-white/15">
            <ShieldCheck size={30} className="text-white" strokeWidth={1.7} />
          </div>
          <h1 className="mt-4 text-[32px] font-extrabold leading-tight tracking-tight text-white">
            Admin <span className="text-[#C4DAFF]">Portal</span>
          </h1>
          <p className="mt-1 text-[15px] font-semibold text-white/90">
            Warehouse Management Console
          </p>
        </div>

        {/* Kartu formulir */}
        <div className="relative z-10 my-auto w-full max-w-[400px] pt-6">
          <div className="rounded-[28px] bg-[#F5F7FB] px-6 py-7 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.45)]">
            <form onSubmit={handleSubmit}>
              <div className="text-center">
                <h2 className="text-[21px] font-bold text-[#101828]">
                  Masuk Administrator
                </h2>
                <p className="mx-auto mt-1.5 max-w-[19rem] text-[14px] leading-relaxed text-[#5A6478]">
                  Silakan isi kredensial akun admin Anda
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="mt-4 flex items-start gap-2 rounded-2xl border border-[#D93025]/25 bg-[#D93025]/[0.08] px-3.5 py-3 text-[13px] leading-snug text-[#B3261E]"
                >
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  <span className="flex-1">{error}</span>
                </div>
              )}

              <div className="mt-5">
                <label htmlFor="admin-username" className="mb-1.5 block text-[13px] font-semibold text-[#5A6478]">
                  Username
                </label>
                <div className="relative">
                  <User size={19} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#8A93A6]" />
                  <input
                    id="admin-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Masukkan username"
                    autoComplete="username"
                    className="h-[54px] w-full rounded-2xl border border-[#D6DBE6] bg-white pl-12 pr-4 text-[17px] font-medium text-[#101828] transition-colors placeholder:text-[#8A93A6] focus:border-[#1765D6] focus:outline-none focus:ring-[3px] focus:ring-[#1765D6]/25"
                    autoFocus
                  />
                </div>
              </div>

              <div className="mt-3.5">
                <label htmlFor="admin-password" className="mb-1.5 block text-[13px] font-semibold text-[#5A6478]">
                  Password
                </label>
                <div className="relative">
                  <Lock size={19} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#8A93A6]" />
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password"
                    autoComplete="current-password"
                    className="h-[54px] w-full rounded-2xl border border-[#D6DBE6] bg-white pl-12 pr-12 text-[17px] font-medium text-[#101828] transition-colors placeholder:text-[#8A93A6] focus:border-[#1765D6] focus:outline-none focus:ring-[3px] focus:ring-[#1765D6]/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    aria-pressed={showPassword}
                    className="absolute right-2 top-1/2 grid h-10 w-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-[#8A93A6] transition-colors hover:bg-[#EDF1F8] hover:text-[#101828] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#1765D6]/35"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {adminLockoutSeconds > 0 && (
                <div
                  role="status"
                  className="mt-3.5 flex items-start gap-2 rounded-2xl border border-[#B45309]/25 bg-[#B45309]/[0.08] px-3.5 py-3 text-[13px] leading-snug text-[#92400E]"
                >
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  <span>
                    Terlalu banyak percobaan gagal. Tunggu <b>{adminLockoutSeconds}s</b>
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading || adminLockoutSeconds > 0}
                aria-busy={isLoading}
                className="mt-5 flex h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#1765D6] px-4 text-[17px] font-bold text-white transition-colors hover:bg-[#1355B8] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#1765D6]/45 focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F7FB]"
              >
                {isLoading ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    <span>Memverifikasi...</span>
                  </>
                ) : adminLockoutSeconds > 0 ? (
                  `Terkunci (${adminLockoutSeconds}s)`
                ) : (
                  'Verifikasi Akses'
                )}
              </button>

              <div className="mt-5 flex items-center gap-3">
                <span className="h-px flex-1 bg-[#D6DBE6]" />
                <span className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#8A93A6]">Akses Tamu</span>
                <span className="h-px flex-1 bg-[#D6DBE6]" />
              </div>

              <button
                type="button"
                disabled={isLoading || adminLockoutSeconds > 0}
                onClick={() => setShowPinModal(true)}
                className="mt-5 flex h-[50px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border border-[#D6DBE6] bg-white text-[17px] font-semibold text-[#101828] transition-colors hover:bg-[#EDF1F8] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#1765D6]/35 focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F7FB]"
              >
                <KeyRound size={19} className="shrink-0" />
                <span>Masuk sebagai tamu</span>
              </button>
            </form>

            <p className="mx-auto mt-5 max-w-[19rem] text-center text-[13px] leading-relaxed text-[#7A849B]">
              Akses ini hanya untuk personal berwenang. Semua aktivitas masuk akan dicatat.
            </p>
          </div>
        </div>

        {/* Footer */}
        <p className="relative z-10 mt-6 text-center text-[13px] font-medium text-white/60">
          Kalindo Scan &copy; {new Date().getFullYear()} Admin Portal
        </p>
      </div>

      {/* ================= DESKTOP LAYOUT (>= lg) ================= */}
      <div className="hidden lg:flex w-full h-[100dvh] flex-row overflow-hidden">
        {/* Desktop Left Side - Illustration & Branding */}
        <div className="w-1/2 h-full bg-gradient-to-br from-[#1d63ed] via-[#2563eb] to-[#1e40af] relative flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 w-full h-full pointer-events-none">
            <img
              src="/assets/login-illustration.webp"
              alt="Kalindo Scan Admin Illustration"
              className="w-full h-full object-cover object-center"
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.target as HTMLImageElement).src = '/assets/login-illustration.svg';
              }}
            />
          </div>

          <div className="absolute inset-0 bg-gradient-to-t from-blue-950/60 via-transparent to-blue-900/20 pointer-events-none"></div>

          {/* Branding Overlay Desktop */}
          <div className="relative z-10 text-left p-6 lg:p-8 xl:p-12 max-w-lg my-auto -translate-y-4 xl:translate-y-0">
            <div className="w-12 h-12 lg:w-14 lg:h-14 xl:w-18 xl:h-18 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center mb-2.5 xl:mb-4 border border-white/40 shadow-xl relative group">
              <div className="absolute inset-0 bg-blue-400/20 rounded-2xl blur-lg opacity-60 group-hover:opacity-100 transition-opacity"></div>
              <Shield
                size={26}
                className="text-white relative z-10 lg:w-7 lg:h-7 xl:w-9 xl:h-9"
                strokeWidth={1.75}
              />
            </div>

            <h1 className="text-2xl lg:text-3xl xl:text-4xl font-black text-white mb-1.5 xl:mb-2 tracking-tight leading-tight drop-shadow-md">
              Admin <span className="text-blue-200">Portal</span>
            </h1>
            <p className="text-blue-100/90 text-xs lg:text-sm xl:text-base font-medium leading-relaxed max-w-xs sm:max-w-sm xl:max-w-md drop-shadow">
              Akses konsol manajemen untuk pengaturan peran, PIN, dan audit sistem Kalindo Scan.
            </p>

            <div className="absolute -top-8 -left-6 animate-bounce duration-[3500ms] pointer-events-none opacity-40">
              <Box className="text-white w-8 h-8 lg:w-9 lg:h-9" />
            </div>
            <div className="absolute top-1/2 -right-8 animate-bounce duration-[4500ms] pointer-events-none opacity-40">
              <Package className="text-white w-9 h-9 lg:w-10 lg:h-10" />
            </div>
            <div className="absolute bottom-1 right-8 animate-pulse pointer-events-none opacity-30">
              <Shuffle className="text-white w-6 h-6 lg:w-7 lg:h-7" />
            </div>
          </div>
        </div>

        {/* Desktop Right Side - Admin Login Form */}
        <div className="w-1/2 h-full bg-[#f8fafc] dark:bg-gray-950 flex flex-col items-center justify-center p-3 sm:p-4 lg:p-4 xl:p-8 relative z-10 overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {/* Form Card Floating & Centered */}
          <div className="w-full max-w-[25rem] xl:max-w-[27rem] my-auto py-1 sm:py-2">
            <div className="bg-white dark:bg-gray-900 rounded-3xl shadow-[0_20px_50px_-20px_rgba(29,99,237,0.18)] border border-gray-100 dark:border-gray-800 p-5 sm:p-6 lg:p-5 xl:p-7 relative z-10 animate-[fadeIn_0.3s_ease-out] transition-colors duration-200">
              {/* Header inside Card with Shield and Back Button */}
              <div className="flex items-center justify-between mb-2">
                <div className="inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 bg-blue-50 dark:bg-blue-900/40 rounded-xl text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-800/50 shadow-xs">
                  <Shield size={20} strokeWidth={2} />
                </div>

                {/* Back to Login Button */}
                <button
                  type="button"
                  onClick={onBack}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/70 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 text-xs font-semibold shadow-2xs transition-all active:scale-95 cursor-pointer"
                  title="Kembali ke halaman login utama"
                >
                  <ArrowLeft size={13} />
                  <span>Kembali</span>
                </button>
              </div>

              <div className="text-left">
                <h1 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight mb-0.5">
                  Admin <span className="text-blue-600 dark:text-blue-500">Portal</span>
                </h1>
                <p className="text-gray-400 dark:text-gray-500 font-medium text-xs">
                  Warehouse Management Console
                </p>
              </div>

              <div className="text-left mt-2 sm:mt-2.5">
                <h2 className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white">
                  Masuk Administrator
                </h2>
                <p className="text-gray-400 dark:text-gray-500 text-[11px] mt-0.5">
                  Silakan isi kredensial akun admin Anda
                </p>
              </div>

              {error && (
                <div className="mt-2 bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-300 p-2 rounded-xl text-xs flex items-center gap-2 border border-red-100 dark:border-red-800/50">
                  <AlertCircle size={14} className="shrink-0 text-red-500" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-2 sm:mt-2.5 space-y-2">
                <div className="relative">
                  <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Username Admin"
                    className="w-full h-9 sm:h-9.5 bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700/80 rounded-xl pl-9 pr-4 text-xs sm:text-sm text-gray-900 dark:text-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all placeholder:text-gray-400"
                    autoFocus
                  />
                </div>

                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password Admin"
                    className="w-full h-9 sm:h-9.5 bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700/80 rounded-xl pl-9 pr-9 text-xs sm:text-sm text-gray-900 dark:text-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all placeholder:text-gray-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors p-1 cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>

                {adminLockoutSeconds > 0 && (
                  <div className="bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-300 p-2 rounded-xl text-xs flex items-center gap-2 border border-amber-200 dark:border-amber-800">
                    <AlertCircle size={14} className="shrink-0 text-amber-500" />
                    <span>
                      Terlalu banyak percobaan gagal. Tunggu <b>{adminLockoutSeconds}s</b>
                    </span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading || adminLockoutSeconds > 0}
                  className="w-full h-9.5 sm:h-10 bg-blue-600 hover:bg-blue-500 disabled:bg-gray-400 dark:disabled:bg-gray-700 text-white font-medium rounded-full shadow-sm hover:shadow-md transition-all active:scale-[0.99] flex items-center justify-center gap-2 text-xs sm:text-sm mt-2.5 cursor-pointer disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : adminLockoutSeconds > 0 ? (
                    `Terkunci (${adminLockoutSeconds}s)`
                  ) : (
                    'Verifikasi Akses'
                  )}
                </button>

                <button
                  type="button"
                  disabled={isLoading || adminLockoutSeconds > 0}
                  onClick={() => setShowPinModal(true)}
                  className="w-full h-8.5 sm:h-9 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium rounded-full border border-slate-200/80 dark:border-slate-700/80 text-xs transition-all active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                >
                  Masuk sebagai tamu
                </button>
              </form>

              <div className="mt-2 sm:mt-2.5 text-center">
                <p className="text-[10px] sm:text-[11px] text-gray-400 dark:text-gray-500 leading-tight">
                  Akses ini hanya untuk personal berwenang. Semua aktivitas masuk akan dicatat untuk audit keamanan.
                </p>
              </div>

              {/* Status Footer */}
              <div className="mt-2 sm:mt-2.5 flex items-center justify-between border-t border-gray-100 dark:border-gray-800 pt-2 text-[10px] sm:text-[11px] font-medium text-gray-400 dark:text-gray-500">
                <span className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Konsol aman
                </span>
                <span className="font-mono tracking-wider">ADMIN-SECURE</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {renderModals()}
    </div>
  );
};
