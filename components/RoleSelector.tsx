import React, { useState, useEffect } from 'react';
import { UserRole, UserPermissions, ProfileConfig } from '../types';
import {
  Box,
  Shuffle,
  Package,
  PackageCheck,
  Monitor,
  Moon,
  Sun,
  LogOut,
  ChevronRight,
  AlertCircle,
  Lock,
  Warehouse,
  Bike,
  User,
  UserCheck,
  Shield,
  ShieldCheck,
  Cloud,
  Crown,
  ScanLine,
  Palette,
  Check
} from 'lucide-react';
import { getActiveLoginTheme, saveUserLoginTheme, LoginThemeVariant, THEME_CATALOG_VERSION } from '../services/themeSyncService';

interface RoleSelectorProps {
  onSelectRole: (role: UserRole) => void;
  isDarkMode: boolean;
  toggleTheme: () => void;
  userEmail: string;
  onLogout: () => void;
  permissions: UserPermissions;
  profileConfig?: ProfileConfig[];
  onOpenGodMode?: () => void;
}

/* =========================================================================
   TEMA 1 CONFIGURATION (DESAIN LAMA - KARTU HORIZONTAL GRADASI)
   ========================================================================= */

const roleCardConfigTema1: Record<
  string,
  { icon: any; colorGradient: string; title: string; desc: string; bgImage?: string }
> = {
  PICKER: {
    icon: Box,
    colorGradient: 'from-[#2563eb] via-[#2563eb] to-[#1d4ed8] shadow-blue-500/20',
    title: 'PICKER',
    desc: 'Pengambilan Barang',
    bgImage: '/assets/picker-bg.webp'
  },
  PICKER_2: {
    icon: Box,
    colorGradient: 'from-[#2563eb] via-[#2563eb] to-[#1d4ed8] shadow-blue-500/20',
    title: 'PICKER 2',
    desc: 'Pengambilan Barang',
    bgImage: '/assets/picker-bg.webp'
  },
  SORTIR: {
    icon: Shuffle,
    colorGradient: 'from-[#9333ea] via-[#9333ea] to-[#7e22ce] shadow-purple-500/20',
    title: 'SORTIR',
    desc: 'Scan Zona Sortir',
    bgImage: '/assets/sortir-bg.webp'
  },
  SORTIR_BATCH: {
    icon: Shuffle,
    colorGradient: 'from-[#c026d3] via-[#c026d3] to-[#a21caf] shadow-fuchsia-500/20',
    title: 'SORTIR BATCH',
    desc: 'Scan Sortir Batch',
    bgImage: '/assets/sortirbatch-bg.webp'
  },
  PACKING: {
    icon: Package,
    colorGradient: 'from-[#f97316] via-[#ea580c] to-[#c2410c] shadow-orange-500/20',
    title: 'PACKING',
    desc: 'Packing & Pengemasan',
    bgImage: '/assets/packing-bg.webp'
  },
  PACKING_2: {
    icon: Package,
    colorGradient: 'from-[#f97316] via-[#ea580c] to-[#c2410c] shadow-orange-500/20',
    title: 'PACKING 2',
    desc: 'Packing & Pengemasan',
    bgImage: '/assets/packing-bg.webp'
  },
  GUDANG: {
    icon: Warehouse,
    colorGradient: 'from-[#059669] via-[#059669] to-[#047857] shadow-emerald-500/20',
    title: 'GUDANG',
    desc: 'Manajemen Stok',
    bgImage: '/assets/gudang-bg.webp'
  },
  OJOL: {
    icon: Bike,
    colorGradient: 'from-[#0891b2] via-[#0891b2] to-[#0e7490] shadow-cyan-500/20',
    title: 'OJOL',
    desc: 'Pengiriman Ojol',
    bgImage: '/assets/ojol-bg.webp'
  },
  LEADER: {
    icon: Crown,
    colorGradient: 'from-[#6366f1] via-[#4f46e5] to-[#3730a3] shadow-indigo-500/20',
    title: 'LEADER',
    desc: 'Laporan & Monitoring',
    bgImage: '/assets/leader-bg.webp'
  },
  CHECKER: {
    icon: User,
    colorGradient: 'from-[#0d9488] via-[#0d9488] to-[#0f766e] shadow-teal-500/20',
    title: 'CHECKER',
    desc: 'Verifikasi & Checker',
    bgImage: '/assets/checker-bg.webp'
  },
  ADMIN: {
    icon: Monitor,
    colorGradient: 'from-[#db2777] via-[#db2777] to-[#be185d] shadow-pink-500/20',
    title: 'ADMIN',
    desc: 'Scan Admin',
    bgImage: '/assets/admin-bg.webp'
  }
};

/* =========================================================================
   TEMA 2 CONFIGURATION (DESAIN BARU - CLEAN MODERN GRID & BORDER-L)
   ========================================================================= */

const roleCardConfigTema2: Record<
  string,
  { icon: any; color: string; title: string; subtitle: string }
> = {
  PICKER: {
    icon: Package,
    color: '#2F6FB5',
    title: 'Picker',
    subtitle: 'Pengambilan barang'
  },
  PICKER_2: {
    icon: Package,
    color: '#2F6FB5',
    title: 'Picker 2',
    subtitle: 'Pengambilan barang'
  },
  CHECKER: {
    icon: UserCheck,
    color: '#2E8B6E',
    title: 'Checker',
    subtitle: 'Verifikasi & checker'
  },
  PACKING: {
    icon: PackageCheck,
    color: '#C9772B',
    title: 'Packing',
    subtitle: 'Packing & pengemasan'
  },
  PACKING_2: {
    icon: PackageCheck,
    color: '#C9772B',
    title: 'Packing 2',
    subtitle: 'Packing & pengemasan'
  },
  GUDANG: {
    icon: Warehouse,
    color: '#5E8C3A',
    title: 'Gudang',
    subtitle: 'Manajemen stok'
  },
  OJOL: {
    icon: Bike,
    color: '#2A8FA3',
    title: 'Ojol',
    subtitle: 'Pengiriman ojol'
  },
  LEADER: {
    icon: Crown,
    color: '#6E5BB5',
    title: 'Leader',
    subtitle: 'Laporan & monitoring'
  },
  ADMIN: {
    icon: Monitor,
    color: '#B5446E',
    title: 'Admin',
    subtitle: 'Scan admin'
  },
  SORTIR: {
    icon: Shuffle,
    color: '#8A4EB5',
    title: 'Sortir',
    subtitle: 'Scan zona sortir'
  },
  SORTIR_BATCH: {
    icon: Shuffle,
    color: '#A21CAF',
    title: 'Sortir Batch',
    subtitle: 'Scan sortir batch'
  }
};

/* =========================================================================
   TEMA 2 VECTOR ASSETS
   ========================================================================= */

const MarkTema2 = ({ size = 36 }: { size?: number }) => (
  <div
    className="grid place-items-center rounded-xl bg-[#F2B705] text-[#16191D] shadow-sm"
    style={{ width: size, height: size }}
  >
    <ScanLine size={size * 0.55} strokeWidth={2.4} />
  </div>
);

function IllustrationTema2({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 520 400"
      className={className}
      role="img"
      aria-label="Kotak paket terbuka dengan label barcode yang dipindai pemindai genggam"
    >
      <defs>
        <pattern id="hm_bc" width="9" height="1" patternUnits="userSpaceOnUse">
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
        <rect x="14" y="54" width="47" height="22" fill="url(#hm_bc)" />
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

/* =========================================================================
   ROLE SELECTOR COMPONENT
   ========================================================================= */

export const RoleSelector: React.FC<RoleSelectorProps> = ({
  onSelectRole,
  isDarkMode,
  toggleTheme,
  userEmail,
  onLogout,
  permissions,
  profileConfig = [],
  onOpenGodMode
}) => {
  const [error, setError] = useState<string | null>(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // Active Login Theme (defaults to 'tema_1')
  const [activeTheme, setActiveTheme] = useState<LoginThemeVariant>(() => getActiveLoginTheme(userEmail));

  const userKey = userEmail ? userEmail.toLowerCase().trim() : 'guest';
  const THEME_CHOSEN_KEY = `kalindo_theme_chosen_${userKey}`;
  const THEME_CHOSEN_VERSION_KEY = `kalindo_theme_chosen_version_${userKey}`;

  // Modal selector muncul sekali untuk user baru maupun user lama setiap kali THEME_CATALOG_VERSION diperbarui
  const [showThemeModal, setShowThemeModal] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_CHOSEN_VERSION_KEY) !== THEME_CATALOG_VERSION;
    } catch {
      return false;
    }
  });
  const [selectedThemeOption, setSelectedThemeOption] = useState<LoginThemeVariant>(() => getActiveLoginTheme(userEmail));

  // Sync theme if updated from cloud or another tab
  useEffect(() => {
    const handleThemeChange = () => {
      const updatedTheme = getActiveLoginTheme(userEmail);
      setActiveTheme(updatedTheme);
      setSelectedThemeOption(updatedTheme);
    };
    window.addEventListener('kalindo_theme_changed', handleThemeChange);
    return () => window.removeEventListener('kalindo_theme_changed', handleThemeChange);
  }, [userEmail]);

  // 1. Preview tema secara real-time saat opsi diklik (tanpa menutup modal)
  const handlePreviewTheme = (theme: LoginThemeVariant) => {
    setSelectedThemeOption(theme);
    setActiveTheme(theme); // Mengubah tampilan latar belakang secara real-time!
  };

  // 2. Terapkan pilihan dan simpan permanen hanya saat tombol "Terapkan Pilihan" diklik
  const handleApplyTheme = () => {
    saveUserLoginTheme(selectedThemeOption, userEmail);
    try {
      localStorage.setItem(THEME_CHOSEN_KEY, 'true');
      localStorage.setItem(THEME_CHOSEN_VERSION_KEY, THEME_CATALOG_VERSION);
    } catch (e) {
      console.warn('Storage error', e);
    }
    setShowThemeModal(false);
  };

  // Auto-dismiss error after 3 seconds
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => {
        setError(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  const handleRoleClick = (role: UserRole) => {
    setError(null);

    // 0. DEVELOPER / GOD MODE BYPASS
    const isSuperUser =
      userEmail === 'developer@kalindo.com' ||
      userEmail === 'dev@kalindo.com' ||
      userEmail === 'jgilbeth92@gmail.com';

    // 1. Check if email exists in DB (passed via props)
    if (!isSuperUser) {
      const strictRoles = permissions ? permissions[userEmail] : undefined;

      if (strictRoles && !strictRoles.includes(role)) {
        setError(`Akses Ditolak: Akun tidak memiliki izin untuk ${role}`);
        return;
      }
    }

    // 2. Proceed
    onSelectRole(role);
  };

  // Helper to format clean display name from user email
  const getDisplayName = (email: string) => {
    if (!email) return 'Johan G.';
    if (email.toLowerCase().includes('jgilbeth') || email.toLowerCase().includes('johan'))
      return 'Johan G.';
    const parts = email.split('@')[0].split('.');
    if (parts.length >= 2) {
      return `${parts[0].charAt(0).toUpperCase() + parts[0].slice(1)} ${parts[1].charAt(0).toUpperCase()}.`;
    }
    return email.split('@')[0].charAt(0).toUpperCase() + email.split('@')[0].slice(1);
  };

  // Helper to get dynamic title based on user email and permissions
  const getUserTitle = (email: string, userPerms: UserPermissions) => {
    if (!email) return 'Staff Warehouse';
    const lower = email.toLowerCase();

    // Check Developer / Superuser
    if (lower.includes('developer') || lower.includes('jgilbeth') || lower.includes('dev@')) {
      return 'System Developer';
    }

    // Check Email name hints
    if (lower.includes('admin')) return 'System Administrator';
    if (lower.includes('spv') || lower.includes('supervisor')) return 'SPV Warehouse';
    if (lower.includes('leader')) return 'Leader Warehouse';
    if (lower.includes('checker')) return 'Tim Checker';
    if (lower.includes('gudang')) return 'Tim Gudang';
    if (lower.includes('packing')) return 'Tim Packing';
    if (lower.includes('picker')) return 'Tim Picker';
    if (lower.includes('sortir')) return 'Tim Sortir';
    if (lower.includes('ojol')) return 'Tim Ojol';

    // Check Permissions array
    const userRoles = (userPerms && userPerms[email]) ? userPerms[email] : [];
    if (userRoles.includes('ADMIN')) return 'System Administrator';
    if (userRoles.includes('LEADER')) return 'Leader Warehouse';
    if (userRoles.length >= 3) return 'Staff Operasional';

    if (userRoles.length > 0) {
      const primaryRole = userRoles[0];
      switch (primaryRole) {
        case 'PICKER':
        case 'PICKER_2':
          return 'Tim Picker';
        case 'SORTIR':
        case 'SORTIR_BATCH':
          return 'Tim Sortir';
        case 'PACKING':
        case 'PACKING_2':
          return 'Tim Packing';
        case 'GUDANG':
          return 'Tim Gudang';
        case 'CHECKER':
          return 'Tim Checker';
        case 'OJOL':
          return 'Tim Ojol';
        default:
          return 'Staff Warehouse';
      }
    }

    return 'Staff Warehouse';
  };

  // Common Dialog: Logout Confirmation Modal
  const renderLogoutModal = () =>
    showLogoutConfirm && (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div
          className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300"
          onClick={() => setShowLogoutConfirm(false)}
        ></div>
        <div className="bg-white dark:bg-gray-900 w-full max-w-sm rounded-3xl shadow-2xl relative z-10 p-6 animate-[popIn_0.2s_ease-out] border border-gray-100 dark:border-gray-800">
          <div className="flex flex-col items-center text-center">
            <div className="w-14 h-14 bg-red-50 dark:bg-red-900/20 rounded-2xl flex items-center justify-center text-red-500 mb-4 transition-colors border border-red-100 dark:border-red-900/30">
              <LogOut size={28} />
            </div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">Konfirmasi Keluar</h3>
            <p className="text-gray-500 dark:text-gray-400 text-xs sm:text-sm mb-6">
              Apakah Anda yakin ingin keluar dari aplikasi Kalindo Scan?
            </p>

            <div className="flex gap-3 w-full">
              <button
                onClick={() => setShowLogoutConfirm(false)}
                className="flex-1 py-3 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 font-semibold rounded-2xl hover:bg-gray-200 dark:hover:bg-gray-700 text-sm transition-all active:scale-95 cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  setShowLogoutConfirm(false);
                  onLogout();
                }}
                className="flex-1 py-3 bg-red-600 text-white font-semibold rounded-2xl hover:bg-red-700 shadow-md shadow-red-500/20 text-sm transition-all active:scale-95 cursor-pointer"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      </div>
    );

  // Modal Pilih Tema (Muncul sekali untuk user baru & user lama saat ada update tema baru)
  const renderThemeModal = () => {
    if (!showThemeModal) return null;

    const isPreviewTema2 = selectedThemeOption === 'tema_2';
    const isPreviewTema3 = selectedThemeOption === 'tema_3';
    const headerIconCls = isPreviewTema3
      ? 'bg-[#FFE7C2] text-[#B45309] border-[#FDBA4B]/40 dark:bg-amber-950/50 dark:text-amber-400 dark:border-amber-900/50'
      : isPreviewTema2
        ? 'bg-[#0E1B2E] text-[#F2B705] border-[#0E1B2E] dark:bg-[#F2B705]/15 dark:text-[#F2B705] dark:border-[#F2B705]/30'
        : 'bg-blue-50 text-blue-600 border-blue-100 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800/40';
    const ctaBtnCls = isPreviewTema3
      ? 'bg-[#F5A623] hover:bg-[#E09212] text-white shadow-[#F5A623]/25'
      : isPreviewTema2
        ? 'bg-[#0E1B2E] hover:bg-[#162742] text-[#F2B705] dark:bg-[#F2B705] dark:hover:bg-[#E0A800] dark:text-[#0E1B2E] shadow-[#0E1B2E]/20'
        : 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/20';

    const themeChoices: Array<{
      id: LoginThemeVariant;
      code: string;
      title: string;
      badge: string;
      desc: string;
      thumbCls: string;
      badgeCls: string;
      activeCardCls: string;
      activeCheckCls: string;
    }> = [
      {
        id: 'tema_1',
        code: 'T1',
        title: 'Tema 1: Kalindo Klasik',
        badge: 'Standar',
        desc: 'Desain biru khas Kalindo dengan kartu peran horizontal.',
        thumbCls: 'bg-blue-600 text-white',
        badgeCls: 'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300',
        activeCardCls: 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30 ring-1 ring-blue-500/20',
        activeCheckCls: 'border-blue-600 bg-blue-600 text-white',
      },
      {
        id: 'tema_2',
        code: 'T2',
        title: 'Tema 2: Modern Warehouse',
        badge: 'Dark Navy',
        desc: 'Desain industrial dark navy & emas dengan layout menu grid.',
        thumbCls: 'bg-[#0E1B2E] border border-amber-500/30 text-[#F2B705]',
        badgeCls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300',
        activeCardCls: 'border-[#0E1B2E] dark:border-[#F2B705] bg-[#0E1B2E]/[0.04] dark:bg-[#F2B705]/10 ring-1 ring-[#0E1B2E]/20 dark:ring-[#F2B705]/30',
        activeCheckCls: 'border-[#0E1B2E] bg-[#0E1B2E] text-[#F2B705] dark:border-[#F2B705] dark:bg-[#F2B705] dark:text-[#0E1B2E]',
      },
      {
        id: 'tema_3',
        code: 'T3',
        title: 'Tema 3: Warm Cream',
        badge: 'Baru',
        desc: 'Krem hangat, sudut membulat lembut & aksen kuning oranye.',
        thumbCls: 'bg-gradient-to-br from-[#FFC962] to-[#FDB447] text-[#14142B]',
        badgeCls: 'bg-[#FFE7C2] text-[#B45309] dark:bg-amber-900/50 dark:text-amber-300',
        activeCardCls: 'border-[#F5A623] dark:border-amber-400 bg-[#FFF5E8] dark:bg-amber-950/30 ring-1 ring-[#FDBA4B]/40',
        activeCheckCls: 'border-[#F5A623] bg-[#F5A623] text-white',
      },
    ];

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300" />
        <div
          className="bg-white dark:bg-[#16191D] w-[92vw] sm:w-[460px] max-w-[460px] rounded-2xl shadow-2xl relative z-10 p-5 sm:p-6 border border-slate-200/80 dark:border-gray-800 text-slate-900 dark:text-white transition-none select-none"
        >
          <div className="flex items-center gap-3 mb-2">
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${headerIconCls}`}>
              <Palette size={20} strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="text-lg font-bold tracking-tight">Pilih Tampilan Desain</h3>
              <p className="text-xs text-slate-500 dark:text-gray-400">
                Pilih gaya tampilan yang paling nyaman untuk Anda bekerja
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            {themeChoices.map((choice) => {
              const isSelected = selectedThemeOption === choice.id;
              return (
                <button
                  key={choice.id}
                  type="button"
                  onClick={() => handlePreviewTheme(choice.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    isSelected
                      ? choice.activeCardCls
                      : 'border-slate-200 dark:border-gray-800 hover:border-slate-300 dark:hover:border-gray-700 bg-slate-50/70 dark:bg-gray-800/40'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 shadow-2xs ${choice.thumbCls}`}>
                      {choice.code}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm">{choice.title}</span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-md font-semibold ${choice.badgeCls}`}>
                          {choice.badge}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5 leading-snug">
                        {choice.desc}
                      </p>
                    </div>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center border-2 shrink-0 transition-colors ${
                      isSelected
                        ? choice.activeCheckCls
                        : 'border-slate-300 dark:border-gray-600'
                    }`}
                  >
                    {isSelected && <Check size={12} strokeWidth={3} />}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleApplyTheme}
              className={`w-full py-3 font-semibold rounded-xl text-sm transition-all active:scale-[0.99] shadow-md cursor-pointer ${ctaBtnCls}`}
            >
              Terapkan Pilihan
            </button>
            <p className="text-[11px] text-center text-slate-400 dark:text-gray-500">
              Pilihan tersimpan di profil Anda dan dapat diubah kapan saja melalui menu <span className="font-semibold text-slate-500 dark:text-gray-400">Pengaturan</span>.
            </p>
          </div>
        </div>
      </div>
    );
  };

  // Common Toast: Error Alert
  const renderErrorToast = () =>
    error && (
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-sm animate-[toastSlide_0.4s_cubic-bezier(0.16,1,0.3,1)]">
        <div className="bg-red-500 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 border-2 border-white/20 shadow-red-500/30">
          <AlertCircle size={20} className="shrink-0" />
          <span className="font-bold text-xs sm:text-sm">{error}</span>
        </div>
      </div>
    );

  /* =========================================================================
     RENDER TEMA 3: WARM CREAM & ORANGE SOFT (DESIGN.MD)
     ========================================================================= */
  if (activeTheme === 'tema_3') {
    const activeProfiles = profileConfig
      .filter((p) => p.is_active)
      .sort((a, b) => a.sort_order - b.sort_order);

    const tilePalette: Record<string, { tile: string; iconColor: string }> = {
      PICKER: { tile: '#FFE3C6', iconColor: '#D97706' },
      PICKER_2: { tile: '#FFE3C6', iconColor: '#D97706' },
      PACKING: { tile: '#FFDCCF', iconColor: '#EA580C' },
      PACKING_2: { tile: '#FFDCCF', iconColor: '#EA580C' },
      GUDANG: { tile: '#EAF9C9', iconColor: '#4D7C0F' },
      OJOL: { tile: '#FFE7C2', iconColor: '#B45309' },
      LEADER: { tile: '#FFD0D3', iconColor: '#BE123C' },
      ADMIN: { tile: '#E7ECFF', iconColor: '#3730A3' },
      CHECKER: { tile: '#D1FAE5', iconColor: '#047857' },
      SORTIR: { tile: '#F3E8FF', iconColor: '#7E22CE' },
      SORTIR_BATCH: { tile: '#F3E8FF', iconColor: '#7E22CE' },
    };

    const softIconBtn = isDarkMode
      ? 'w-10 h-10 rounded-[14px] bg-white/10 text-[#FFF5E8] hover:bg-white/15 border border-white/10 flex items-center justify-center transition-colors cursor-pointer'
      : 'w-10 h-10 rounded-[14px] bg-white/90 text-[#14142B] hover:bg-white border border-white/60 shadow-xs flex items-center justify-center transition-colors cursor-pointer';

    const renderWarehouseIllustration = (className: string) => (
      <svg
        aria-hidden="true"
        viewBox="0 0 360 220"
        fill="none"
        className={className}
      >
        <ellipse cx="220" cy="198" rx="115" ry="10" fill="#92400E" opacity="0.16" />
        <g transform="translate(132 76)">
          <path d="M18 14 L78 0 L138 14 L126 30 L18 30 Z" fill="#FFF7EB" opacity="0.92" />
          <rect x="14" y="24" width="114" height="94" rx="12" fill="#FFFDF9" />
          <path d="M126 24 L140 14 L140 104 C140 110 135 115 128 118 L126 24 Z" fill="#FDE6C4" />
          <rect x="60" y="10" width="22" height="28" rx="3" fill="#B45309" opacity="0.24" />
          <rect x="28" y="46" width="86" height="56" rx="6" fill="#FFFFFF" stroke="#E8DCCB" strokeWidth="1.5" />
          <rect x="36" y="54" width="34" height="5" rx="2" fill="#14142B" opacity="0.82" />
          <rect x="36" y="63" width="52" height="3.5" rx="1.5" fill="#7A7A8C" opacity="0.55" />
          <g fill="#14142B" opacity="0.86">
            <rect x="36" y="74" width="3" height="20" />
            <rect x="42" y="74" width="1.5" height="20" />
            <rect x="46" y="74" width="4.5" height="20" />
            <rect x="53" y="74" width="2" height="20" />
            <rect x="58" y="74" width="3.5" height="20" />
            <rect x="64" y="74" width="1.5" height="20" />
            <rect x="69" y="74" width="5" height="20" />
            <rect x="77" y="74" width="2" height="20" />
            <rect x="82" y="74" width="3" height="20" />
            <rect x="88" y="74" width="1.5" height="20" />
            <rect x="93" y="74" width="4" height="20" />
            <rect x="100" y="74" width="2.5" height="20" />
          </g>
        </g>
        <line x1="172" y1="158" x2="254" y2="158" stroke="#B91C1C" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
        <g transform="translate(262 24) rotate(18)">
          <rect x="30" y="38" width="16" height="48" rx="8" fill="#14142B" />
          <rect x="34" y="46" width="4" height="22" rx="2" fill="#FDBA27" opacity="0.9" />
          <rect x="4" y="12" width="50" height="30" rx="12" fill="#14142B" />
          <rect x="14" y="18" width="32" height="8" rx="4" fill="#2A2A4A" />
          <rect x="0" y="16" width="8" height="22" rx="4" fill="#B91C1C" opacity="0.85" />
        </g>
      </svg>
    );

    return (
      <div
        className={`min-h-full select-none transition-colors duration-300 ${
          isDarkMode ? 'bg-[#16141A] text-[#FFF5E8]' : 'bg-[#FFF5E8] text-[#14142B]'
        }`}
      >
        {/* Full-Width Warm Amber Header */}
        <header
          className={`relative overflow-hidden rounded-b-[1.75rem] lg:rounded-b-[2.5rem] shadow-[0_10px_28px_rgba(253,186,75,0.22)] ${
            isDarkMode
              ? 'bg-gradient-to-br from-[#3A2B18] to-[#241B10] text-[#FFF5E8]'
              : 'bg-gradient-to-br from-[#FFC962] to-[#FDB447] text-[#14142B]'
          }`}
        >
          <div className="relative z-10 mx-auto w-full max-w-5xl px-4 sm:px-8 pt-4 pb-6 sm:pt-5 sm:pb-7">
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#FFFDF9] text-[#14142B] flex items-center justify-center shadow-xs dark:bg-white/15 dark:text-[#FDBA4B]">
                  <Monitor size={18} />
                </div>
                <div>
                  <p className="text-base font-extrabold tracking-tight leading-tight">Kalindo Scan</p>
                  <p className={`text-[11px] font-medium ${isDarkMode ? 'text-[#FFF5E8]/70' : 'text-[#14142B]/70'}`}>
                    v2.3 Cloud
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {onOpenGodMode && (
                  <button
                    onClick={onOpenGodMode}
                    className={softIconBtn}
                    title="Developer Mode"
                  >
                    <Crown size={18} />
                  </button>
                )}
                <button
                  onClick={toggleTheme}
                  className={softIconBtn}
                  title="Ganti Mode"
                >
                  {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
                </button>
                <button
                  onClick={() => setShowLogoutConfirm(true)}
                  className={softIconBtn}
                  title="Keluar"
                >
                  <LogOut size={18} />
                </button>
              </div>
            </div>

            {/* Hero Content + Illustration + System Ready Slip */}
            <div className="mt-5 flex flex-col md:flex-row md:items-end justify-between gap-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className={`text-sm font-medium ${isDarkMode ? 'text-[#FFF5E8]/75' : 'text-[#14142B]/75'}`}>
                    Selamat bekerja,
                  </p>
                  <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mt-0.5">
                    {getDisplayName(userEmail)}
                  </h1>
                  <span
                    className={`mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border ${
                      isDarkMode
                        ? 'bg-white/10 border-white/10 text-[#FDBA4B]'
                        : 'bg-[#FFFDF9]/65 border-[#14142B]/12 text-[#14142B]'
                    }`}
                  >
                    <Shield size={13} />
                    <span>{getUserTitle(userEmail, permissions)}</span>
                  </span>
                </div>
                {renderWarehouseIllustration('md:hidden pointer-events-none select-none w-[9.5rem] shrink-0 -mr-2 opacity-95')}
              </div>

              <div className="flex items-end gap-4 lg:gap-6 shrink-0">
                {renderWarehouseIllustration('hidden md:block pointer-events-none select-none w-[13.5rem] lg:w-[15rem] shrink-0 -mb-6 sm:-mb-7 opacity-95')}

                {/* Clean Shipping-Slip Status Card */}
                <div
                  className={`w-full md:w-auto rounded-2xl px-4 py-3.5 flex items-center gap-3.5 md:min-w-[250px] border shadow-[0_8px_20px_rgba(146,84,12,0.12)] ${
                    isDarkMode
                      ? 'bg-[#1F1D26] border-white/10 text-[#FFF5E8]'
                      : 'bg-[#FFFDF9] border-[#14142B]/12 text-[#14142B]'
                  }`}
                >
                <div
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                    isDarkMode
                      ? 'bg-white/5 border-white/10 text-[#FDBA4B]'
                      : 'bg-[#FFF5E8] border-[#F0E2CD] text-[#9A4700]'
                  }`}
                >
                  <Cloud size={20} />
                </div>
                <div>
                  <p className="text-sm font-bold leading-tight">System Ready</p>
                  <p className={`text-xs mt-0.5 flex items-center gap-1.5 ${isDarkMode ? 'text-[#9A9AAE]' : 'text-[#7A7A8C]'}`}>
                    <span className="w-2 h-2 rounded-full bg-[#10B981]" />
                    <span>Server Cloud &bull; Online</span>
                  </p>
                </div>
              </div>
              </div>
            </div>
          </div>
        </header>

        <div className="mx-auto w-full max-w-5xl px-4 sm:px-8 py-6 sm:py-8 space-y-5">
          {/* Section Title */}
          <div className="flex items-center justify-between px-1">
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight">Menu utama</h2>
            <span className={`text-xs font-medium ${isDarkMode ? 'text-[#9A9AAE]' : 'text-[#7A7A8C]'}`}>
              Pilih profil kerja
            </span>
          </div>

          {/* Role Cards Grid (Tactile Manifest Cards) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {activeProfiles.map((profile) => {
              const config =
                roleCardConfigTema2[profile.role] || {
                  icon: Package,
                  color: '#9A4700',
                  title: profile.role,
                  subtitle: 'Akses sistem',
                };
              const Icon = config.icon;
              const palette = tilePalette[profile.role] || {
                tile: '#FFF5E8',
                iconColor: '#9A4700',
              };

              return (
                <button
                  key={profile.role}
                  onClick={() => handleRoleClick(profile.role as UserRole)}
                  className={`group rounded-2xl p-4 sm:p-5 flex items-center gap-4 text-left border transition-colors cursor-pointer ${
                    isDarkMode
                      ? 'bg-[#1F1D26] border-white/10 hover:border-[#FDBA4B]/50'
                      : 'bg-[#FFFDF9] border-[#E8DCCB] hover:border-[#D9A75A] shadow-[0_1px_3px_rgba(20,20,43,0.04)]'
                  }`}
                >
                  <span
                    className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                      isDarkMode ? 'border-white/10' : 'border-[#F0E2CD]'
                    }`}
                    style={{
                      backgroundColor: isDarkMode ? `${palette.iconColor}20` : '#FFF5E8',
                      color: isDarkMode ? '#FDBA4B' : palette.iconColor,
                    }}
                  >
                    <Icon size={22} strokeWidth={1.8} />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-bold leading-snug truncate">
                      {config.title}
                    </span>
                    <span
                      className={`block text-xs sm:text-[13px] mt-0.5 truncate ${
                        isDarkMode ? 'text-[#9A9AAE]' : 'text-[#7A7A8C]'
                      }`}
                    >
                      {config.subtitle}
                    </span>
                  </span>

                  <span
                    className={`w-9 h-9 rounded-[14px] flex items-center justify-center shrink-0 transition-colors ${
                      isDarkMode
                        ? 'bg-white/5 text-[#9A9AAE] group-hover:bg-[#FDBA4B] group-hover:text-[#14142B]'
                        : 'bg-[#FFF5E8] text-[#F5A623] group-hover:bg-[#FDBA4B] group-hover:text-white'
                    }`}
                  >
                    <ChevronRight size={18} />
                  </span>
                </button>
              );
            })}
          </div>

          <p className={`pt-2 pb-4 text-center text-xs flex items-center justify-center gap-1.5 ${isDarkMode ? 'text-[#7A7A8C]' : 'text-[#B5B5B5]'}`}>
            <Lock size={12} />
            <span>Authorized access only &bull; Kalindo WMS</span>
          </p>
        </div>

        {renderErrorToast()}
        {renderLogoutModal()}
        {renderThemeModal()}
      </div>
    );
  }

  /* =========================================================================
     RENDER TEMA 2: DESAIN MODERN DARK NAVY & CLEAN MENU GRID
     ========================================================================= */
  if (activeTheme === 'tema_2') {
    const iconBtn =
      'hm-focus grid h-10 w-10 place-items-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 cursor-pointer shadow-xs active:scale-95';

    // Active profiles sorted by sort_order
    const activeProfiles = profileConfig
      .filter((p) => p.is_active)
      .sort((a, b) => a.sort_order - b.sort_order);

    return (
      <div className="hm-root min-h-full select-none" data-theme={isDarkMode ? 'dark' : 'light'}>
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&display=swap');
          .hm-root {
            --page: #F3F4F2;
            --surface: #ffffff;
            --text: #16191D;
            --muted: #5B636B;
            --line: #D5D9DC;
            --tile: #EEF1F4;
            --ring: #B8860B;
            font-family: 'IBM Plex Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
            background: var(--page);
            color: var(--text);
          }
          .hm-root[data-theme='dark'] {
            --page: #0F1114;
            --surface: #181B1F;
            --text: #ECEEF0;
            --muted: #9AA3AB;
            --line: #2B3036;
            --tile: #22262B;
            --ring: #F2B705;
          }
          .hm-surface { background: var(--surface); }
          .hm-muted { color: var(--muted); }
          .hm-border { border-color: var(--line); }
          .hm-tile { background: var(--tile); color: var(--muted); }
          .hm-card { background: var(--surface); border-color: var(--line); }
          .hm-focus:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }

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

        {/* ================= HEADER HERO MELENGKUNG ================= */}
        <header className="relative overflow-hidden rounded-b-[2rem] bg-[#0E1B2E] text-white lg:rounded-b-[2.5rem]">
          {/* Watermark Ilustrasi Tema 2 */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <IllustrationTema2 className="absolute -bottom-8 -right-10 block w-[24rem] max-w-none opacity-40 sm:right-0 sm:w-[28rem] sm:opacity-60 lg:right-[4%] lg:w-[34rem] lg:opacity-80" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0E1B2E] via-[#0E1B2E]/75 to-transparent" />
          </div>

          <div className="relative mx-auto w-full max-w-6xl px-5 pb-12 pt-5 sm:px-8 lg:pb-16">
            {/* Top Bar Navigation */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <MarkTema2 size={36} />
                <span className="text-lg font-semibold tracking-tight">Kalindo Scan</span>
              </div>
              <div className="flex gap-2">
                {onOpenGodMode && (
                <button
                  onClick={onOpenGodMode}
                  aria-label="Developer Mode"
                  className={iconBtn}
                  title="Developer Mode"
                >
                  <Crown size={17} className="text-amber-400" />
                </button>
              )}
              <button
                  onClick={toggleTheme}
                  aria-label={isDarkMode ? 'Mode terang' : 'Mode gelap'}
                  className={iconBtn}
                  title="Ganti Mode Terang/Gelap"
                >
                  {isDarkMode ? <Sun size={17} /> : <Moon size={17} />}
                </button>
                <button
                  onClick={() => setShowLogoutConfirm(true)}
                  aria-label="Keluar"
                  className={iconBtn}
                  title="Keluar dari akun"
                >
                  <LogOut size={17} />
                </button>
              </div>
            </div>

            {/* Sapaan Karyawan & Lencana Peran */}
            <div className="mt-8 lg:mt-12">
              <p className="text-sm text-[#8FA0B8]">Selamat bekerja,</p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
                {getDisplayName(userEmail)}
              </h1>
              {onOpenGodMode ? (
                <button
                  onClick={onOpenGodMode}
                  className="mt-4 inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 px-3.5 py-1.5 text-sm font-semibold backdrop-blur-xs cursor-pointer transition-all hover:scale-105 active:scale-95 shadow-sm"
                  title="Buka Developer Mode"
                >
                  <Crown size={15} className="text-amber-400" />
                  <span>{getUserTitle(userEmail, permissions)}</span>
                </button>
              ) : (
                <span className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-sm font-medium backdrop-blur-xs">
                  <ShieldCheck size={15} />
                  {getUserTitle(userEmail, permissions)}
                </span>
              )}
            </div>
          </div>
        </header>

        {/* ================= BODY KONTEN MENU ================= */}
        <main className="mx-auto w-full max-w-6xl px-5 pb-20 sm:pb-28 sm:px-8">
          {/* Kartu Status Cloud Server Melayang (-mt-7) */}
          <section className="hm-surface hm-border relative -mt-7 flex items-center gap-4 rounded-2xl border p-4 shadow-[0_16px_40px_-24px_rgba(14,27,46,0.45)] sm:p-5 transition-colors duration-200">
            <div className="hm-tile relative grid h-12 w-12 shrink-0 place-items-center rounded-xl">
              <Cloud size={22} className="text-blue-500 dark:text-blue-400" />
              <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[var(--surface)] bg-emerald-500" />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-base">System Ready</div>
              <p className="hm-muted flex items-center gap-2 text-sm mt-0.5">
                <span>Server Cloud</span>
                <span className="font-medium text-emerald-600 dark:text-emerald-400">Online</span>
              </p>
            </div>
          </section>

          {/* Subheader: Menu Utama & Versi Cloud */}
          <div className="mt-8 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold tracking-tight">Menu utama</h2>
            <span className="hm-card rounded-full border px-3 py-1 font-mono text-xs hm-muted shadow-2xs">
              v2.3 Cloud
            </span>
          </div>

          {/* Grid Kartu Peran 2-3 Kolom - Kalindo WMS Station Cards */}
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {activeProfiles.map((profile, idx) => {
              const config =
                roleCardConfigTema2[profile.role] || {
                  icon: Package,
                  color: '#2F6FB5',
                  title: profile.role,
                  subtitle: 'Akses sistem'
                };
              const Icon = config.icon;
              const stationCode = String(idx + 1).padStart(2, '0');

              return (
                <li key={profile.role}>
                  <button
                    onClick={() => handleRoleClick(profile.role as UserRole)}
                    className="hm-focus hm-card group relative flex w-full items-center gap-4 rounded-2xl border p-4 sm:p-5 text-left overflow-hidden transition-all duration-200 hover:shadow-[0_12px_28px_-18px_rgba(14,27,46,0.35)] hover:-translate-y-0.5 active:scale-[0.99] cursor-pointer"
                  >
                    {/* Subtle corner tint per role */}
                    <span
                      className="pointer-events-none absolute inset-0 opacity-70 transition-opacity duration-200 group-hover:opacity-100"
                      style={{
                        background: `radial-gradient(circle at 100% 0%, ${config.color}16 0%, transparent 55%)`
                      }}
                    />

                    {/* Tinted Role Icon Tile */}
                    <span
                      className="relative z-10 grid h-12 w-12 shrink-0 place-items-center rounded-2xl border transition-transform duration-200 group-hover:scale-105"
                      style={{
                        backgroundColor: `${config.color}18`,
                        borderColor: `${config.color}33`,
                        color: config.color
                      }}
                    >
                      <Icon size={22} strokeWidth={1.75} />
                    </span>

                    <span className="relative z-10 min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="block text-[15px] sm:text-base font-semibold leading-snug truncate">
                          {config.title}
                        </span>
                        <span
                          className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-md tabular-nums shrink-0"
                          style={{
                            backgroundColor: `${config.color}14`,
                            color: config.color
                          }}
                        >
                          {stationCode}
                        </span>
                      </span>
                      <span className="hm-muted block text-xs sm:text-[13px] mt-0.5 truncate">
                        {config.subtitle}
                      </span>
                    </span>

                    <span className="relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-black/[0.04] dark:bg-white/[0.06] hm-muted transition-all duration-200 group-hover:translate-x-0.5 group-hover:bg-[#0E1B2E] group-hover:text-white dark:group-hover:bg-[#F2B705] dark:group-hover:text-[#0E1B2E]">
                      <ChevronRight size={16} strokeWidth={1.75} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Footer Keamanan */}
          <p className="hm-muted mt-10 flex items-center justify-center gap-3 text-xs font-medium">
            <span className="inline-flex items-center gap-1.5">
              <Lock size={13} />
              Authorized access only
            </span>
            <span>&bull;</span>
            <span>Kalindo WMS</span>
          </p>
        </main>

        {renderErrorToast()}
        {renderLogoutModal()}
        {renderThemeModal()}
      </div>
    );
  }

  /* =========================================================================
     RENDER TEMA 1: DESAIN LAMA (BIRU GRADASI KLASIK)
     ========================================================================= */
  return (
    <div className="flex flex-col h-full bg-[#f8fafc] dark:bg-gray-950 relative overflow-hidden transition-colors duration-500 ease-in-out select-none">
      {/* ================= TOP BLUE HERO SECTION ================= */}
      <div className="relative w-full bg-gradient-to-br from-[#1d63ed] via-[#2563eb] to-[#1e40af] text-white pt-6 pb-11 sm:pb-14 px-6 sm:px-8 shrink-0 overflow-hidden">
        {/* Background Responsive WebP Graphic - Full Width Left to Right */}
        <div className="absolute inset-0 w-full h-full pointer-events-none overflow-hidden opacity-85 sm:opacity-95">
          <picture className="w-full h-full block">
            <source
              media="(max-width: 639px)"
              srcSet="/assets/dashboard-hero-mobile-internal.webp"
              type="image/webp"
            />
            <source
              media="(min-width: 640px)"
              srcSet="/assets/dashboard-hero-internal.webp"
              type="image/webp"
            />
            <img
              src="/assets/dashboard-hero-internal.webp"
              alt="Dashboard Warehouse Illustration"
              className="w-full h-full object-cover object-right"
              referrerPolicy="no-referrer"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                if (!target.src.includes('dashboard-hero.webp')) {
                  target.src = '/assets/dashboard-hero.webp';
                }
              }}
            />
          </picture>
          <div className="absolute inset-0 bg-gradient-to-r from-[#1d63ed] via-[#1d63ed]/50 to-transparent/10 pointer-events-none" />
        </div>

        {/* Ambient Subtle Wave Overlays */}
        <div className="absolute -top-24 -left-24 w-72 h-72 bg-blue-400/20 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute -bottom-10 right-1/3 w-64 h-64 bg-indigo-500/20 rounded-full blur-2xl pointer-events-none"></div>

        {/* Top Bar Navigation */}
        <div className="relative z-10 flex justify-between items-center mb-6">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 backdrop-blur-md flex items-center justify-center border border-white/20 shadow-xs">
              <Monitor className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              Kalindo <span className="text-blue-200 font-bold">Scan</span>
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleTheme}
              className="w-9 h-9 rounded-full bg-blue-800/40 hover:bg-blue-800/60 backdrop-blur-md flex items-center justify-center text-white transition-all border border-blue-400/20 shadow-xs active:scale-95 cursor-pointer"
              title="Ganti Tema"
            >
              {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              onClick={() => setShowLogoutConfirm(true)}
              className="w-9 h-9 rounded-full bg-white hover:bg-red-50 dark:bg-slate-900/60 dark:hover:bg-slate-900/80 dark:border dark:border-white/20 backdrop-blur-md flex items-center justify-center text-red-500 dark:text-rose-300 transition-all shadow-md active:scale-95 cursor-pointer"
              title="Keluar"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>

        {/* User Greeting Box */}
        <div className="relative z-10 max-w-xs sm:max-w-md pt-1 pb-1">
          <p className="text-blue-100 text-xs sm:text-sm font-medium tracking-wide">
            Selamat Bekerja,
          </p>
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight mt-0.5 mb-2 drop-shadow-sm">
            {getDisplayName(userEmail)}
          </h2>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/15 backdrop-blur-md rounded-full border border-white/25 text-xs font-semibold text-white shadow-xs">
            <Shield size={13} className="text-blue-200 shrink-0" />
            <span>{getUserTitle(userEmail, permissions)}</span>
          </div>
        </div>

        {/* Bottom Curved Wave Separator */}
        <div className="absolute -bottom-1 -left-[1%] w-[102%] h-6 sm:h-8 overflow-hidden pointer-events-none z-10 translate-y-[1px]">
          <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className="h-full w-full block">
            <path
              d="M0,35 Q600,90 1200,35 L1200,120 L0,120 Z"
              className="fill-[#f8fafc] dark:fill-gray-950"
            ></path>
          </svg>
        </div>
      </div>

      {/* ================= SCROLLABLE DASHBOARD BODY ================= */}
      <div className="flex-1 overflow-y-auto custom-scrollbar min-h-0 px-4 sm:px-8 pb-10 pt-2 relative z-10">
        {/* System Ready Status Card */}
        <div className="mb-6">
          <div className="bg-white dark:bg-gray-900 rounded-2xl p-4 flex items-center justify-between border border-slate-200/70 dark:border-gray-800/80 shadow-xs hover:shadow-md transition-all">
            <div className="flex items-center gap-3.5">
              <div className="relative w-11 h-11 rounded-full bg-blue-50 dark:bg-blue-900/40 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0 border border-blue-100 dark:border-blue-800/40">
                <Cloud size={22} className="text-blue-500 dark:text-blue-400" />
                <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-white dark:border-gray-900 rounded-full"></span>
              </div>
              <div>
                <h3 className="text-slate-900 dark:text-white font-extrabold text-sm sm:text-base leading-tight">
                  System Ready
                </h3>
                <p className="text-slate-500 dark:text-gray-400 text-xs font-medium mt-0.5 flex items-center gap-1.5">
                  <span>Server Cloud</span>
                  <span className="inline-block w-1 h-1 rounded-full bg-emerald-500"></span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Online</span>
                </p>
              </div>
            </div>
            <ChevronRight size={18} className="text-slate-300 dark:text-gray-600 shrink-0" />
          </div>
        </div>

        {/* Menu Section Header */}
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
            Menu Utama
          </h2>
          <span className="text-xs font-mono font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-3 py-1 rounded-full border border-blue-100/80 dark:border-blue-900/40 shadow-2xs">
            v2.3 Cloud
          </span>
        </div>

        {/* Role Cards Grid - Match Tema 2 Desktop Format */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4 w-full">
          {profileConfig
            .filter((p) => p.is_active)
            .sort((a, b) => a.sort_order - b.sort_order)
            .map((profile) => {
              const config = roleCardConfigTema1[profile.role];
              if (!config) return null;
              const Icon = config.icon;

              return (
                <button
                  key={profile.role}
                  onClick={() => handleRoleClick(profile.role as UserRole)}
                  className={`relative w-full h-20 sm:h-22 bg-gradient-to-r ${config.colorGradient} rounded-3xl p-4 sm:p-5 text-left overflow-hidden group shadow-md hover:shadow-xl transition-all duration-300 active:scale-[0.98] flex items-center justify-between border border-white/10 cursor-pointer`}
                >
                  {/* Background WebP Image full width if provided */}
                  {config.bgImage ? (
                    <img
                      src={config.bgImage}
                      alt={config.title}
                      className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none z-0 transition-transform duration-500 group-hover:scale-105 dark:brightness-90"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <>
                      {/* Glossy Diagonal Texture Overlay */}
                      <div className="absolute inset-0 bg-gradient-to-r from-white/15 via-transparent to-black/10 pointer-events-none"></div>
                      <div className="absolute right-0 top-0 bottom-0 w-1/2 bg-[linear-gradient(135deg,rgba(255,255,255,0.12)_0%,transparent_60%)] pointer-events-none"></div>
                    </>
                  )}

                  {/* Left Side: Squircle Icon & Text */}
                  <div className="flex items-center gap-3.5 relative z-10 min-w-0 flex-1">
                    <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white border border-white/30 shadow-inner shrink-0">
                      <Icon size={24} className="sm:w-7 sm:h-7" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-lg sm:text-xl font-black text-white tracking-wider drop-shadow-xs truncate">
                        {config.title}
                      </h3>
                      <p className="text-xs sm:text-sm font-medium text-white/90 truncate underline decoration-white/30 underline-offset-2">
                        {config.desc}
                      </p>
                    </div>
                  </div>

                  {/* Right Side: Chevron Indicator */}
                  <div className="relative z-10 shrink-0 ml-2">
                    <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-white group-hover:bg-white/25 group-hover:translate-x-1 transition-all">
                      <ChevronRight size={22} className="text-white/90" />
                    </div>
                  </div>
                </button>
              );
            })}
        </div>

        {/* Footer Security Badge */}
        <div className="mt-8 flex justify-center pb-2">
          <p className="text-[11px] font-medium text-slate-400 dark:text-gray-400 flex items-center gap-1.5">
            <Lock size={12} /> Authorized Access Only &bull; Kalindo WMS
          </p>
        </div>
      </div>

      {renderErrorToast()}
      {renderLogoutModal()}
      {renderThemeModal()}

      <style>{`
        @keyframes toastSlide {
          0% { transform: translate(-50%, -100%); opacity: 0; }
          100% { transform: translate(-50%, 0); opacity: 1; }
        }
        @keyframes popIn {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </div>
  );
};
