
import React, { useState, useEffect, useCallback } from 'react';
import { X, Moon, Sun, Volume2, VolumeX, Monitor, AlignLeft, AlignCenter, AlignRight, ScanLine, Lock, KeyRound, ChevronRight, ArrowLeft, Delete, Loader2, CheckCircle, ShieldCheck, Repeat, Infinity, Music, Play, Smartphone, Gauge, Zap, CheckSquare, Save, Palette, Check, Sparkles } from 'lucide-react';
import { supabase } from '../services/supabaseClient';
import { UserRole } from '../types';
import { getActiveLoginTheme, saveUserLoginTheme, LoginThemeVariant } from '../services/themeSyncService';

interface SettingsModalProps {
   isOpen: boolean;
   onClose: () => void;
   isDarkMode: boolean;
   toggleTheme: () => void;
   isSoundEnabled: boolean;
   toggleSound: () => void;
   // Vibration Prop
   isVibrationEnabled: boolean;
   toggleVibration: () => void;
   // Scan Speed Prop
   scanSpeed: 'SLOW' | 'NORMAL' | 'FAST' | 'TURBO';
   setScanSpeed: (speed: 'SLOW' | 'NORMAL' | 'FAST' | 'TURBO') => void;

   userEmail?: string;
   employeeName?: string; // Need employee name to change their pin
   scanButtonPosition?: 'left' | 'center' | 'right';
   setScanButtonPosition?: (pos: 'left' | 'center' | 'right') => void;
   role?: UserRole; // Add role for dynamic theming
   isContinuousScan?: boolean;
   toggleContinuousScan?: () => void;
   // Sound Props
   successSoundKey?: string;
   setSuccessSoundKey?: (key: string) => void;
   errorSoundKey?: string;
   setErrorSoundKey?: (key: string) => void;
   soundLibrary?: any;
   // Dev Mode Props
   devMode?: boolean;
   onToggleDevMode?: () => void;
   // Pro Add-ons Props
   onOpenProAddons?: () => void;
}

type SettingsView = 'MAIN' | 'CHANGE_PIN' | 'SOUND_SETTINGS' | 'SUPABASE_CONFIG';
type ChangePinStep = 'ENTER_OLD' | 'ENTER_NEW' | 'CONFIRM_NEW';

// --- Helper Components Moved Outside to fix TS issues and for better performance ---

const playPreview = (url: string) => {
   const audio = new Audio(url);
   audio.play().catch(e => console.log(e));
};

const PositionOption = ({ pos, label, icon: Icon, currentPos, onClick, theme }: {
   pos: 'left' | 'center' | 'right',
   label: string,
   icon: any,
   currentPos: 'left' | 'center' | 'right',
   onClick: (pos: 'left' | 'center' | 'right') => void,
   theme: LoginThemeVariant
}) => {
   const isActive = currentPos === pos;
   const isWarm = theme === 'tema_3';
   const isNavy = theme === 'tema_2';
   const activeCls = isWarm
      ? 'bg-[#FFF5E8] border-[#F5A623] text-[#B45309] dark:bg-amber-950/40 dark:border-amber-400 dark:text-amber-300 shadow-2xs ring-1 ring-[#FDBA4B]/30'
      : isNavy
         ? 'bg-[#0E1B2E]/[0.04] border-[#0E1B2E] text-[#0E1B2E] dark:bg-[#F2B705]/10 dark:border-[#F2B705] dark:text-[#F2B705] shadow-2xs ring-1 ring-[#0E1B2E]/15 dark:ring-[#F2B705]/30'
         : 'bg-blue-50 border-blue-500 text-blue-700 dark:bg-blue-950/50 dark:border-blue-400 dark:text-blue-300 shadow-2xs ring-1 ring-blue-500/20';
   const activeIconCls = isWarm
      ? 'bg-[#F5A623] text-white'
      : isNavy
         ? 'bg-[#0E1B2E] text-[#F2B705] dark:bg-[#F2B705] dark:text-[#0E1B2E]'
         : 'bg-blue-600 text-white';
   const inactiveCls = isNavy
      ? 'bg-[#F3F4F2]/80 dark:bg-[#22262C] border-[#D5D9DC] dark:border-[#323840] text-slate-600 dark:text-gray-300 hover:bg-white dark:hover:bg-[#272C33]'
      : 'bg-slate-50/70 dark:bg-gray-800/80 border-slate-200 dark:border-gray-700 text-slate-600 dark:text-gray-300 hover:bg-white dark:hover:bg-gray-800';
   return (
      <button
         type="button"
         onClick={() => onClick(pos)}
         className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
            isActive ? activeCls : inactiveCls
         }`}
      >
         <span className={`w-6 h-6 rounded-lg flex items-center justify-center ${isActive ? activeIconCls : 'bg-slate-200/70 dark:bg-gray-700 text-slate-500 dark:text-gray-400'}`}>
            <Icon size={14} strokeWidth={1.75} />
         </span>
         <span>{label}</span>
      </button>
   );
};

const SpeedOption = ({ speed, label, icon: Icon, currentSpeed, onClick, theme }: {
   speed: 'SLOW' | 'NORMAL' | 'FAST' | 'TURBO',
   label: string,
   icon: any,
   colorClass?: string,
   currentSpeed: 'SLOW' | 'NORMAL' | 'FAST' | 'TURBO',
   onClick: (speed: 'SLOW' | 'NORMAL' | 'FAST' | 'TURBO') => void,
   theme: LoginThemeVariant
}) => {
   const isActive = currentSpeed === speed;
   const isWarm = theme === 'tema_3';
   const isNavy = theme === 'tema_2';
   const activeCls = isWarm
      ? 'bg-[#FFF5E8] border-[#F5A623] text-[#B45309] dark:bg-amber-950/40 dark:border-amber-400 dark:text-amber-300 shadow-2xs ring-1 ring-[#FDBA4B]/30'
      : isNavy
         ? 'bg-[#0E1B2E]/[0.04] border-[#0E1B2E] text-[#0E1B2E] dark:bg-[#F2B705]/10 dark:border-[#F2B705] dark:text-[#F2B705] shadow-2xs ring-1 ring-[#0E1B2E]/15 dark:ring-[#F2B705]/30'
         : 'bg-blue-50 border-blue-500 text-blue-700 dark:bg-blue-950/50 dark:border-blue-400 dark:text-blue-300 shadow-2xs ring-1 ring-blue-500/20';
   const activeIconCls = isWarm
      ? 'bg-[#F5A623] text-white'
      : isNavy
         ? 'bg-[#0E1B2E] text-[#F2B705] dark:bg-[#F2B705] dark:text-[#0E1B2E]'
         : 'bg-blue-600 text-white';
   const inactiveCls = isNavy
      ? 'bg-[#F3F4F2]/80 dark:bg-[#22262C] border-[#D5D9DC] dark:border-[#323840] text-slate-600 dark:text-gray-300 hover:bg-white dark:hover:bg-[#272C33]'
      : 'bg-slate-50/70 dark:bg-gray-800/80 border-slate-200 dark:border-gray-700 text-slate-600 dark:text-gray-300 hover:bg-white dark:hover:bg-gray-800';
   return (
      <button
         type="button"
         onClick={() => onClick(speed)}
         className={`flex flex-col items-center justify-center gap-2 py-3 px-2.5 rounded-xl border transition-all cursor-pointer ${
            isActive ? activeCls : inactiveCls
         }`}
      >
         <span className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isActive ? activeIconCls : 'bg-slate-200/70 dark:bg-gray-700 text-slate-500 dark:text-gray-400'}`}>
            <Icon size={16} strokeWidth={1.75} />
         </span>
         <span className="text-xs font-semibold text-center leading-tight">{label}</span>
      </button>
   );
};

const SoundOption = ({ label, selected, onClick, url, onPlay, theme }: {
   label: string,
   selected: boolean,
   onClick: () => void,
   url: string,
   onPlay: (url: string) => void,
   theme?: LoginThemeVariant,
   key?: any
}) => {
   const isWarm = theme === 'tema_3';
   const isNavy = theme === 'tema_2';
   const activeCls = isWarm
      ? 'bg-[#FFF5E8] border-[#F5A623] text-[#B45309] dark:bg-amber-950/40 dark:border-amber-400 dark:text-amber-300'
      : isNavy
         ? 'bg-[#0E1B2E]/[0.05] border-[#0E1B2E] text-[#0E1B2E] dark:bg-[#F2B705]/10 dark:border-[#F2B705] dark:text-[#F2B705]'
         : 'bg-blue-50 border-blue-500 text-blue-700 dark:bg-blue-900/30 dark:border-blue-400 dark:text-blue-300';
   const playCls = isWarm
      ? 'bg-[#FFE7C2] text-[#B45309] dark:bg-amber-900/50 dark:text-amber-300'
      : isNavy
         ? 'bg-[#0E1B2E] text-[#F2B705] dark:bg-[#F2B705] dark:text-[#0E1B2E]'
         : 'bg-blue-200 dark:bg-blue-800';
   return (
      <button
         onClick={() => { onClick(); onPlay(url); }}
         className={`flex items-center justify-between p-3 rounded-xl border transition-all active:scale-[0.98] ${selected
            ? activeCls
            : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
            }`}
      >
         <span className="text-sm font-bold">{label}</span>
         <div className={`p-1.5 rounded-full ${selected ? playCls : 'bg-gray-100 dark:bg-gray-700'}`}>
            <Play size={12} fill="currentColor" />
         </div>
      </button>
   );
};

export const SettingsModal: React.FC<SettingsModalProps> = ({
   isOpen, onClose, isDarkMode, toggleTheme, isSoundEnabled, toggleSound,
   isVibrationEnabled, toggleVibration, scanSpeed, setScanSpeed,
   userEmail, employeeName, scanButtonPosition = 'right', setScanButtonPosition, role, isContinuousScan = false, toggleContinuousScan,
   successSoundKey = 'BEEP2', setSuccessSoundKey, errorSoundKey = 'DOWN', setErrorSoundKey, soundLibrary,
   devMode = false, onToggleDevMode, onOpenProAddons
}) => {
   const [view, setView] = useState<SettingsView>('MAIN');

   // PIN Change State
   const [pinStep, setPinStep] = useState<ChangePinStep>('ENTER_OLD');
   const [inputPin, setInputPin] = useState('');
   const [newPinTemp, setNewPinTemp] = useState('');
   const [pinError, setPinError] = useState<string | null>(null);
   const [isLoading, setIsLoading] = useState(false);
   const [showSuccessToast, setShowSuccessToast] = useState(false);

   // Supabase Config State
   const [supaUrl, setSupaUrl] = useState('');
   const [supaKey, setSupaKey] = useState('');
   const [supaNewUrl, setSupaNewUrl] = useState('');
   const [supaNewKey, setSupaNewKey] = useState('');


   // Login Theme State (Tema 1 vs Tema 2 vs Tema 3)
   const [loginTheme, setLoginTheme] = useState<LoginThemeVariant>(() => getActiveLoginTheme());
   const isWarm = loginTheme === 'tema_3';
   const isNavy = loginTheme === 'tema_2';
   const activeToggleBg = isWarm
      ? 'bg-[#F5A623]'
      : isNavy
         ? 'bg-[#0E1B2E] dark:bg-[#F2B705]'
         : 'bg-blue-600';
   const activeToggleKnob = isNavy ? 'bg-white dark:bg-[#0E1B2E]' : 'bg-white';
   const cardSurfaceCls = isNavy
      ? 'bg-white dark:bg-[#181B1F] border-[#D5D9DC]/90 dark:border-[#2B3036]'
      : isWarm
         ? 'bg-white dark:bg-gray-900 border-slate-200/80 dark:border-gray-800'
         : 'bg-white dark:bg-gray-900 border-blue-100/90 dark:border-gray-800';
   const navyBadgeCls = 'bg-[#0E1B2E] text-[#F2B705] border-[#0E1B2E] dark:bg-[#F2B705]/15 dark:text-[#F2B705] dark:border-[#F2B705]/30';
   const navySubBadgeCls = 'bg-[#0E1B2E]/[0.06] text-[#0E1B2E] border-[#0E1B2E]/15 dark:bg-[#F2B705]/15 dark:text-[#F2B705] dark:border-[#F2B705]/30';
   const [isSavingTheme, setIsSavingTheme] = useState(false);

   // Secret Dev Mode Toggle Counters
   const [versionClickCount, setVersionClickCount] = useState(0);
   const handleVersionClick = () => {
      setVersionClickCount(prev => {
         const next = prev + 1;
         if (next >= 7) {
            onToggleDevMode?.();
            const isNowDev = !devMode;
            alert(isNowDev ? "Developer Mode Aktif" : "Developer Mode Mati");
            return 0;
         }
         return next;
      });
      // Reset count after 2 seconds of inactivity
      setTimeout(() => setVersionClickCount(0), 2000);
   };

   useEffect(() => {
      if (!isOpen) return;
      // Refresh current login theme state
      setLoginTheme(getActiveLoginTheme());
   }, [isOpen]);

   const handleSelectLoginTheme = async (selected: LoginThemeVariant) => {
      setLoginTheme(selected);
      setIsSavingTheme(true);
      await saveUserLoginTheme(selected, userEmail, employeeName);
      setIsSavingTheme(false);
   };

   const handleClose = () => {
      setView('MAIN');
      setPinStep('ENTER_OLD');
      setInputPin('');
      setPinError(null);
      setShowSuccessToast(false);
      onClose();
   }

   const handleSaveSupabaseConfig = async () => {
      setIsLoading(true);
      try {
         if (supaUrl) localStorage.setItem('supabase_url', supaUrl.trim());
         else localStorage.removeItem('supabase_url');

         if (supaKey) localStorage.setItem('supabase_key', supaKey.trim());
         else localStorage.removeItem('supabase_key');

         if (supaNewUrl) localStorage.setItem('supabase_new_url', supaNewUrl.trim());
         else localStorage.removeItem('supabase_new_url');

         if (supaNewKey) localStorage.setItem('supabase_new_key', supaNewKey.trim());
         else localStorage.removeItem('supabase_new_key');

         // Dynamic import to avoid circular dependency if possible, but we already import it
         const { refreshSupabaseClients } = await import('../services/supabaseClient');
         refreshSupabaseClients();

         setShowSuccessToast(true);
         setTimeout(() => {
            setShowSuccessToast(false);
            setView('MAIN');
         }, 1500);
      } catch (err) {
         console.error("Failed to save supabase config:", err);
         alert("Gagal menyimpan konfigurasi Supabase");
      } finally {
         setIsLoading(false);
      }
   };

   // --- PIN LOGIC ---
   const handlePinInput = useCallback((num: string) => {
      setInputPin(prev => {
         if (prev.length < 6) {
            const newVal = prev + num;
            setPinError(null);
            return newVal;
         }
         return prev;
      });
   }, []);

   // Trigger PIN processing when length reaches 6
   useEffect(() => {
      if (inputPin.length === 6) {
         const timer = setTimeout(() => processPinStep(inputPin), 200);
         return () => clearTimeout(timer);
      }
   }, [inputPin]);

   const handlePinDelete = useCallback(() => {
      setInputPin(prev => prev.slice(0, -1));
      setPinError(null);
   }, []);

   // Keyboard Listener
   useEffect(() => {
      if (!isOpen || view !== 'CHANGE_PIN') return;

      const handleKeyDown = (e: KeyboardEvent) => {
         if (/^[0-9]$/.test(e.key)) {
            handlePinInput(e.key);
         } else if (e.key === 'Backspace') {
            handlePinDelete();
         } else if (e.key === 'Escape') {
            handleClose();
         }
      };

      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
   }, [isOpen, view, handlePinInput, handlePinDelete]);

   const processPinStep = async (val: string) => {
      if (!employeeName) return;

      if (pinStep === 'ENTER_OLD') {
         setIsLoading(true);
         try {
            const { data, error } = await supabase
               .from('employees')
               .select('pin')
               .eq('name', employeeName)
               .single();

            if (error || !data) throw new Error('Auth failed');

            if (data.pin === val) {
               setPinStep('ENTER_NEW');
               setInputPin('');
            } else {
               setPinError("PIN Salah. Silahkan coba lagi");
               setInputPin('');
            }
         } catch (err) {
            setPinError("Error verifikasi PIN");
            setInputPin('');
         } finally {
            setIsLoading(false);
         }
      }
      else if (pinStep === 'ENTER_NEW') {
         setNewPinTemp(val);
         setPinStep('CONFIRM_NEW');
         setInputPin('');
      }
      else if (pinStep === 'CONFIRM_NEW') {
         if (val === newPinTemp) {
            setIsLoading(true);
            try {
               const { error } = await supabase
                  .from('employees')
                  .update({ pin: val })
                  .eq('name', employeeName);

               if (error) throw error;

               // Success Flow
               setShowSuccessToast(true);
               setTimeout(() => {
                  handleClose();
               }, 2000); // Close after 2 seconds

            } catch (err) {
               setPinError("Gagal update PIN");
               setPinStep('ENTER_NEW'); // Retry from start of new pin
               setInputPin('');
            } finally {
               setIsLoading(false);
            }
         } else {
            setPinError("PIN Salah. Silahkan coba lagi");
            setPinStep('ENTER_NEW');
            setInputPin('');
         }
      }
   };

   const getThemeGradient = () => {
      switch (role) {
         case UserRole.PICKER: return 'from-blue-600 to-blue-800';
         case UserRole.SORTIR:
            return 'from-purple-600 to-purple-800';
         case UserRole.SORTIR_BATCH:
            return 'from-teal-600 to-teal-800';
         //
          return 'from-purple-600 to-purple-800';
         case UserRole.PACKING: return 'from-orange-500 to-red-600';
         case UserRole.GUDANG: return 'from-emerald-600 to-teal-800';
         default: return 'from-blue-600 to-blue-800';
      }
   };

   const testVibration = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (window.navigator && typeof window.navigator.vibrate === 'function') {
         // Standard pattern: 200ms vibrate
         const success = window.navigator.vibrate([200]);
         if (!success) {
            console.warn("Vibration failed or not supported by device/browser context");
         }
      }
   };

   const renderPinPad = () => {
      const isOld = pinStep === 'ENTER_OLD';
      const isNew = pinStep === 'ENTER_NEW';
      const isConfirm = pinStep === 'CONFIRM_NEW';

      /* =========================================================================
         TEMA 2 (MIDNIGHT NAVY) & TEMA 3 (WARM AMBER)
         ========================================================================= */
      if (loginTheme === 'tema_2' || loginTheme === 'tema_3') {
         const isTema3 = loginTheme === 'tema_3';
         const getTitle = () => {
            if (isOld) return 'Verifikasi keamanan';
            if (isNew) return 'PIN Baru';
            return 'Konfirmasi PIN';
         };

         const getSubtitle = () => {
            if (isOld) return 'Demi keamanan, masukkan PIN lama Anda terlebih dahulu.';
            if (isNew) return 'Masukkan 6 digit kode PIN baru Anda.';
            return 'Masukkan kembali PIN baru untuk konfirmasi.';
         };

         const getIcon = () => {
            if (isOld) return <ShieldCheck size={26} />;
            if (isNew) return <KeyRound size={26} />;
            return <CheckCircle size={26} />;
         };

         return (
            <div className="pm-root w-full flex flex-col md:flex-row h-full relative" data-theme={isDarkMode ? 'dark' : 'light'}>
               <style>{isTema3 ? `
                  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
                  .pm-root {
                     --surface: #FFFDF9;
                     --text: #14142B;
                     --muted: #7A7A8C;
                     --line: #E8DCCB;
                     --hover: #FFF5E8;
                     --ring: #FDBA27;
                     font-family: 'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
                  }
                  .pm-root[data-theme='dark'] {
                     --surface: #1F1D26;
                     --text: #FFF5E8;
                     --muted: #9A9AAE;
                     --line: #2D2938;
                     --hover: #2A2635;
                     --ring: #FDBA4B;
                  }
                  .pm-surface { background: var(--surface); color: var(--text); }
                  .pm-muted { color: var(--muted); }
                  .pm-border { border-color: var(--line); }
                  .pm-key { background: var(--surface); border-color: var(--line); color: var(--text); }
                  .pm-key:hover:not(:disabled) { background: var(--hover); }
                  .pm-dot-on { background: var(--text); border-color: var(--text); }
                  .pm-focus:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }

                  @keyframes pm-shake {
                     0%, 100% { transform: translateX(0); }
                     25%, 75% { transform: translateX(-6px); }
                     50% { transform: translateX(6px); }
                  }
                  .pm-shake { animation: pm-shake 0.4s ease-in-out; }
                  @media (prefers-reduced-motion: reduce) {
                     .pm-shake { animation: none; }
                  }
               ` : `
                  @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&display=swap');
                  .pm-root {
                     --surface: #ffffff;
                     --text: #16191D;
                     --muted: #5B636B;
                     --line: #D5D9DC;
                     --hover: #F3F4F2;
                     --ring: #B8860B;
                     font-family: 'IBM Plex Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
                  }
                  .pm-root[data-theme='dark'] {
                     --surface: #181B1F;
                     --text: #ECEEF0;
                     --muted: #9AA3AB;
                     --line: #2B3036;
                     --hover: #22262B;
                     --ring: #F2B705;
                  }
                  .pm-surface { background: var(--surface); color: var(--text); }
                  .pm-muted { color: var(--muted); }
                  .pm-border { border-color: var(--line); }
                  .pm-key { background: var(--surface); border-color: var(--line); color: var(--text); }
                  .pm-key:hover:not(:disabled) { background: var(--hover); }
                  .pm-dot-on { background: var(--text); border-color: var(--text); }
                  .pm-focus:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }

                  @keyframes pm-shake {
                     0%, 100% { transform: translateX(0); }
                     25%, 75% { transform: translateX(-6px); }
                     50% { transform: translateX(6px); }
                  }
                  .pm-shake { animation: pm-shake 0.4s ease-in-out; }
                  @media (prefers-reduced-motion: reduce) {
                     .pm-shake { animation: none; }
                  }
               `}</style>

               {/* SUCCESS TOAST OVERLAY */}
               {showSuccessToast && (
                  <div className="absolute top-6 left-1/2 -translate-x-1/2 z-[70] animate-[slideDown_0.5s_ease-out] w-[90%] max-w-sm flex justify-center">
                     <div className="bg-emerald-500 text-white px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border-2 border-white/20 shadow-emerald-500/30 backdrop-blur-md">
                        <CheckCircle size={24} className="shrink-0" />
                        <span className="font-bold text-lg">PIN Berhasil Diubah!</span>
                     </div>
                  </div>
               )}

               {/* Sisi Kiri: Identitas Keamanan */}
               <div
                  className={`relative flex items-center gap-4 overflow-hidden p-5 md:w-1/2 md:flex-col md:justify-center md:gap-0 md:p-10 md:text-center ${
                     isTema3
                        ? 'bg-gradient-to-br from-[#FFC962] to-[#FDB447] text-[#14142B]'
                        : 'bg-[#0E1B2E] text-white'
                  }`}
                  style={isTema3 ? undefined : {
                     backgroundImage:
                        'radial-gradient(60% 50% at 12% 0%, rgba(90,130,210,0.24), transparent 70%), radial-gradient(55% 45% at 100% 100%, rgba(90,130,210,0.14), transparent 70%)'
                  }}
               >
                  <div className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl md:h-16 md:w-16 md:rounded-2xl shadow-sm ${
                     isTema3
                        ? 'bg-[#FFFDF9] text-[#14142B]'
                        : 'bg-[#F2B705] text-[#16191D]'
                  }`}>
                     {getIcon()}
                  </div>
                  <div className="md:mt-6">
                     <h2 id="pin-title" className="text-lg font-bold md:text-2xl">
                        {getTitle()}
                     </h2>
                     <p className={`mt-1 text-sm md:mt-2 md:text-base ${
                        isTema3 ? 'text-[#14142B]/80' : 'text-[#8FA0B8]'
                     }`}>
                        {getSubtitle()}
                     </p>
                  </div>
               </div>

               {/* Sisi Kanan: Keypad Interaktif */}
               <div className="w-full md:w-1/2 flex flex-col items-center justify-center p-6 md:p-8 pm-surface">
                  <p className="pm-muted text-sm text-center">
                     {isOld && 'Masukkan 6 digit PIN lama Anda.'}
                     {isNew && 'Masukkan 6 digit PIN baru.'}
                     {isConfirm && 'Konfirmasi 6 digit PIN baru Anda.'}
                  </p>

                  {/* Dot Display */}
                  <div
                     role="status"
                     aria-label={`${inputPin.length} dari 6 digit terisi`}
                     className={`mt-4 flex gap-3 ${pinError ? 'pm-shake' : ''}`}
                  >
                     {Array.from({ length: 6 }).map((_, i) => (
                        <span
                           key={i}
                           className={`h-3.5 w-3.5 rounded-full border transition-colors ${
                              i < inputPin.length
                                 ? pinError
                                    ? 'bg-red-500 border-red-500'
                                    : 'pm-dot-on'
                                 : 'pm-border'
                           }`}
                        />
                     ))}
                  </div>

                  {/* Status / Alert Feedback */}
                  <p className="mt-3 h-5 text-sm text-center" aria-live="polite">
                     {pinError ? (
                        <span className="text-red-600 dark:text-red-400 font-semibold">{pinError}</span>
                     ) : isLoading ? (
                        <span className="pm-muted inline-flex items-center gap-2">
                           <Loader2 size={14} className="animate-spin" />
                           Memproses…
                        </span>
                     ) : null}
                  </p>

                  {/* Keypad Grid 3 Kolom */}
                  <div className="mt-2 grid grid-cols-3 gap-x-4 sm:gap-x-6 gap-y-3.5 sm:gap-y-4.5 w-full max-w-[280px] sm:max-w-[320px] justify-items-center">
                     {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
                        <button
                           key={num}
                           type="button"
                           onClick={() => handlePinInput(num)}
                           disabled={isLoading || showSuccessToast}
                           className="pm-focus pm-key grid w-16 h-16 sm:w-20 sm:h-20 place-items-center rounded-full border text-2xl sm:text-3xl font-medium transition active:scale-95 disabled:opacity-60 cursor-pointer"
                        >
                           {num}
                        </button>
                     ))}
                     <div className="w-16 h-16 sm:w-20 sm:h-20" />
                     <button
                        type="button"
                        onClick={() => handlePinInput('0')}
                        disabled={isLoading || showSuccessToast}
                        className="pm-focus pm-key grid w-16 h-16 sm:w-20 sm:h-20 place-items-center rounded-full border text-2xl sm:text-3xl font-medium transition active:scale-95 disabled:opacity-60 cursor-pointer"
                     >
                        0
                     </button>
                     <button
                        type="button"
                        onClick={handlePinDelete}
                        disabled={isLoading || showSuccessToast}
                        aria-label="Hapus digit terakhir"
                        className="pm-focus pm-muted grid w-16 h-16 sm:w-20 sm:h-20 place-items-center rounded-full hover:opacity-70 disabled:opacity-40 cursor-pointer"
                     >
                        <Delete size={26} />
                     </button>
                  </div>

                  {/* Tombol Batal */}
                  <button
                     type="button"
                     onClick={handleClose}
                     disabled={isLoading || showSuccessToast}
                     className="pm-focus pm-muted mt-4 rounded-md px-3 py-1.5 text-sm font-medium hover:opacity-70 cursor-pointer"
                  >
                     Batal
                  </button>
               </div>
            </div>
         );
      }

      /* =========================================================================
         TEMA 1: DESAIN LAMA
         ========================================================================= */
      const gradientClass = getThemeGradient();

      return (
         <div className="w-full flex flex-col md:flex-row h-full relative">

            {/* SUCCESS TOAST OVERLAY */}
            {showSuccessToast && (
               <div className="absolute top-6 left-1/2 -translate-x-1/2 z-[70] animate-[slideDown_0.5s_ease-out] w-[90%] max-w-sm flex justify-center">
                  <div className="bg-emerald-500 text-white px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border-2 border-white/20 shadow-emerald-500/30 backdrop-blur-md">
                     <CheckCircle size={24} className="shrink-0" />
                     <span className="font-bold text-lg">PIN Berhasil Diubah!</span>
                  </div>
               </div>
            )}

            {/* DESKTOP LEFT (Visuals) */}
            <div className={`hidden md:flex md:w-1/2 bg-gradient-to-br ${gradientClass} p-10 flex-col items-center justify-center text-center text-white relative overflow-hidden transition-colors duration-500`}>
               <div className="absolute inset-0 bg-gradient-to-br opacity-80"></div>
               <div className="relative z-10 text-center">
                  <div className="w-20 h-20 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center mx-auto mb-6 border border-white/20 shadow-lg">
                     {isOld && <ShieldCheck size={40} />}
                     {isNew && <KeyRound size={40} />}
                     {isConfirm && <CheckCircle size={40} />}
                  </div>
                  <h3 className="text-2xl font-bold mb-2">
                     {isOld && 'Verifikasi Keamanan'}
                     {isNew && 'PIN Baru'}
                     {isConfirm && 'Konfirmasi'}
                  </h3>
                  <p className="text-blue-100 text-sm max-w-[200px] mx-auto">
                     {isOld && 'Demi keamanan, masukkan PIN lama Anda terlebih dahulu.'}
                     {isNew && 'Enter your 6-digit personal code.'}
                     {isConfirm && 'Enter your 6-digit personal code.'}
                  </p>
               </div>
               {/* Decor Shapes */}
               <div className="absolute top-[-50px] left-[-50px] w-32 h-32 bg-white opacity-10 rounded-full blur-xl"></div>
               <div className="absolute bottom-[-20px] right-[-20px] w-40 h-40 bg-white opacity-20 rounded-full blur-2xl"></div>
            </div>

            {/* RIGHT / MOBILE (Input) */}
            <div className="w-full md:w-1/2 p-4 md:p-8 flex flex-col items-center justify-center bg-white dark:bg-gray-900">

               {/* Mobile Header Icon */}
               <div className="md:hidden text-center mb-4">
                  <div className="w-12 h-12 bg-blue-50 dark:bg-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-2 text-blue-600 dark:text-blue-400">
                     {isOld && <ShieldCheck size={24} />}
                     {isNew && <KeyRound size={24} />}
                     {isConfirm && <CheckCircle size={24} />}
                  </div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                     {isOld && 'Verifikasi Keamanan'}
                     {isNew && 'PIN Baru'}
                     {isConfirm && 'Konfirmasi'}
                  </h3>
               </div>

               {/* Instruction Text (Mobile) */}
               <p className="text-xs text-gray-500 dark:text-gray-400 mb-6 text-center px-8 md:px-0 md:hidden">
                  {isOld && 'Demi keamanan, masukkan PIN lama Anda terlebih dahulu.'}
                  {isNew && 'Enter your 6-digit personal code.'}
                  {isConfirm && 'Enter your 6-digit personal code.'}
               </p>

               {/* PIN Display */}
               <div className="flex gap-3 mb-4 md:mb-6 h-8 items-center justify-center w-full">
                  {[...Array(6)].map((_, i) => (
                     <div
                        key={i}
                        className={`
                    w-3.5 h-3.5 rounded-full transition-all duration-300 ease-out 
                    ${i < inputPin.length
                              ? (pinError ? 'bg-red-500 scale-110 shadow-red-500/50' : 'bg-blue-600 dark:bg-blue-500 scale-110 shadow-blue-500/50')
                              : 'bg-gray-200 dark:bg-gray-700 scale-100'
                           }
                  `}
                     />
                  ))}
               </div>

               {/* Status Container */}
               <div className="h-8 mb-2 flex items-center justify-center w-full">
                  {pinError && (
                     <p className="text-red-500 text-xs font-bold animate-[shake_0.4s_ease-in-out] bg-red-50 px-3 py-1 rounded-full border border-red-100">{pinError}</p>
                  )}
                  {isLoading && (
                     <p className="text-blue-500 text-xs font-bold flex items-center gap-1"><Loader2 size={12} className="animate-spin" /> Memproses...</p>
                  )}
               </div>

               {/* Keypad - Matched Design */}
               <div className="grid grid-cols-3 gap-x-4 sm:gap-x-6 gap-y-3.5 sm:gap-y-4.5 w-full max-w-[280px] sm:max-w-[320px] justify-items-center">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                     <button
                        key={num}
                        onClick={() => handlePinInput(num.toString())}
                        disabled={isLoading || showSuccessToast}
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-full bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-2xl sm:text-3xl font-bold text-gray-800 dark:text-gray-100 flex items-center justify-center transition-all active:scale-90 active:bg-blue-100 dark:active:bg-gray-600 shadow-xs hover:shadow-md cursor-pointer disabled:opacity-50 select-none"
                     >
                        {num}
                     </button>
                  ))}
                  <div className="w-16 h-16 sm:w-20 sm:h-20"></div>
                  <button
                     onClick={() => handlePinInput('0')}
                     disabled={isLoading || showSuccessToast}
                     className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-full bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-2xl sm:text-3xl font-bold text-gray-800 dark:text-gray-100 flex items-center justify-center transition-all active:scale-90 active:bg-blue-100 dark:active:bg-gray-600 shadow-xs hover:shadow-md cursor-pointer disabled:opacity-50 select-none"
                  >
                     0
                  </button>
                  <button
                     onClick={handlePinDelete}
                     disabled={isLoading || showSuccessToast}
                     className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-full text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 flex items-center justify-center transition-all active:scale-90 active:bg-gray-200 dark:active:bg-gray-700 cursor-pointer disabled:opacity-50 select-none"
                  >
                     <Delete size={26} />
                  </button>
               </div>

               <button 
                  onClick={handleClose} 
                  disabled={isLoading || showSuccessToast} 
                  className="mt-3 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 font-semibold px-6 py-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-all active:scale-95"
               >
                  Batal
               </button>
            </div>
         </div>
      );
   };

   if (!isOpen) return null;

   return (
      <div className="fixed inset-0 z-[60] flex items-end md:items-center justify-center sm:px-4">
         <div className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity" onClick={handleClose}></div>

         {/* 
        MODAL CONTAINER 
        - Full screen on Mobile
        - WIDER on Desktop
      */}
         <div className={`${isNavy ? 'bg-white dark:bg-[#181B1F] md:border-[#D5D9DC] dark:border-[#2B3036]' : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800'} w-full h-full md:h-auto md:max-h-[88vh] ${view === 'CHANGE_PIN' ? 'md:max-w-4xl' : 'md:max-w-2xl'} rounded-none md:rounded-2xl shadow-2xl relative z-10 overflow-hidden md:border animate-[slideUp_0.3s_ease-out] flex flex-col transition-all duration-300 my-auto`}>

            {view === 'MAIN' && (
               <div className="flex flex-col h-full md:max-h-[88vh] min-h-0">
                  {/* Header */}
                  <div className={`flex justify-between items-center px-5 py-3.5 sm:px-6 sm:py-4 shrink-0 border-b ${
                     isNavy
                        ? 'bg-white dark:bg-[#181B1F] border-[#D5D9DC]/80 dark:border-[#2B3036]'
                        : isWarm
                           ? 'bg-white dark:bg-gray-900 border-slate-200/80 dark:border-gray-800'
                           : 'bg-white dark:bg-gray-900 border-blue-100/90 dark:border-gray-800'
                  }`}>
                     <div className="flex items-center gap-2.5">
                        <span className={`w-8 h-8 rounded-xl border flex items-center justify-center ${
                           isWarm
                              ? 'bg-[#FFE7C2] text-[#F5A623] border-[#FDBA4B]/40 dark:bg-amber-950/50 dark:text-amber-400 dark:border-amber-900/50'
                              : isNavy
                                 ? navyBadgeCls
                                 : 'bg-blue-600 text-white border-blue-600 dark:bg-blue-950/50 dark:text-blue-400 dark:border-blue-900/50'
                        }`}>
                           <Monitor size={17} strokeWidth={1.75} />
                        </span>
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Pengaturan</h2>
                     </div>
                     <button
                        type="button"
                        onClick={handleClose}
                        className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                           isNavy
                              ? 'bg-[#F3F4F2] dark:bg-[#22262C] hover:bg-[#E7E9E6] dark:hover:bg-[#2C3138]'
                              : 'bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 dark:hover:bg-gray-700'
                        }`}
                        aria-label="Tutup pengaturan"
                     >
                        <X size={18} strokeWidth={1.5} className="text-slate-500 dark:text-gray-400" />
                     </button>
                  </div>

                  <div className={`p-4 sm:p-5 overflow-y-auto flex-1 custom-scrollbar min-h-0 space-y-4 ${
                     isWarm
                        ? 'bg-[#FFF5E8]/70 dark:bg-[#16141A]'
                        : isNavy
                           ? 'bg-[#F3F4F2] dark:bg-[#0F1114]'
                           : 'bg-[#EFF6FF]/85 dark:bg-gray-950/80'
                  }`}>
                     {/* Account Card */}
                     <div className={`${cardSurfaceCls} rounded-2xl p-4 border shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
                        <div className="flex items-center gap-3.5 min-w-0">
                           <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${
                              isWarm
                                 ? 'bg-[#FFE7C2] border-[#FDBA4B]/40 text-[#F5A623] dark:bg-amber-950/40 dark:border-amber-900/50 dark:text-amber-400'
                                 : isNavy
                                    ? navyBadgeCls
                                    : 'bg-blue-50 dark:bg-blue-950/40 border-blue-100 dark:border-blue-900/50 text-blue-600 dark:text-blue-400'
                           }`}>
                              <Monitor size={20} strokeWidth={1.75} />
                           </div>
                           <div className="min-w-0">
                              <p className="text-xs text-slate-500 dark:text-gray-400 font-medium">Akun aktif</p>
                              <p className="text-base font-bold text-slate-900 dark:text-white truncate">{employeeName || 'Unknown Employee'}</p>
                              <p className="text-xs text-slate-500 dark:text-gray-400 truncate font-mono">{userEmail}</p>
                           </div>
                        </div>

                        {employeeName && (
                           <button
                              type="button"
                              onClick={() => setView('CHANGE_PIN')}
                              className={`h-9 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors shrink-0 cursor-pointer ${
                                 isWarm
                                    ? 'bg-[#FFF5E8] border-[#FDBA4B]/60 hover:bg-[#FFE7C2] text-[#B45309] dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300'
                                    : isNavy
                                       ? 'bg-[#0E1B2E] border-[#0E1B2E] hover:bg-[#162742] text-[#F2B705] dark:bg-[#F2B705]/15 dark:border-[#F2B705]/40 dark:hover:bg-[#F2B705]/25 dark:text-[#F2B705]'
                                       : 'bg-blue-50/90 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300'
                              }`}
                           >
                              <Lock size={14} strokeWidth={1.75} />
                              <span>Ganti PIN</span>
                              <ChevronRight size={14} strokeWidth={1.75} className="opacity-70" />
                           </button>
                        )}
                     </div>

                     {onOpenProAddons && (
                        <button
                           type="button"
                           onClick={() => {
                              onClose();
                              onOpenProAddons();
                           }}
                           className={`w-full flex items-center justify-between gap-3 p-3.5 ${cardSurfaceCls} border rounded-2xl shadow-2xs hover:border-blue-300 dark:hover:border-blue-700 transition-all text-left cursor-pointer`}
                        >
                           <div className="flex items-center gap-3 min-w-0">
                              <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-200/70 dark:border-blue-800/60">
                                 <Sparkles size={16} strokeWidth={1.75} />
                              </span>
                              <div className="min-w-0">
                                 <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">Fitur Ekstra & Tema</p>
                                 <p className="text-[11px] text-slate-500 dark:text-gray-400 truncate">Sound Pack, Tema Nyaman Mata, Target & Analitik Pribadi</p>
                              </div>
                           </div>
                           <ChevronRight size={16} className="text-slate-400 shrink-0" />
                        </button>
                     )}

                     {/* Toggle & Action Cards - 2 Columns on Desktop, 1 Column on Mobile */}
                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {toggleContinuousScan && (
                           <button
                              type="button"
                              onClick={toggleContinuousScan}
                              className={`w-full flex items-center justify-between gap-3 p-3.5 ${cardSurfaceCls} border rounded-2xl shadow-2xs hover:border-slate-300 dark:hover:border-gray-700 transition-all text-left cursor-pointer`}
                           >
                              <div className="flex items-center gap-3 min-w-0">
                                 <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
                                    isContinuousScan
                                       ? (isWarm
                                          ? 'bg-[#FFE7C2] text-[#B45309] border-[#FDBA4B]/40 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/50'
                                          : isNavy
                                             ? navyBadgeCls
                                             : 'bg-blue-50 text-blue-600 border-blue-100 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900/50')
                                       : 'bg-slate-100 text-slate-500 border-slate-200/60 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700'
                                 }`}>
                                    <Infinity size={18} strokeWidth={1.75} />
                                 </span>
                                 <div className="min-w-0">
                                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">Scan berkelanjutan</p>
                                    <p className="text-xs text-slate-500 dark:text-gray-400 truncate">{isContinuousScan ? 'Kamera tetap terbuka' : 'Kamera auto-tutup'}</p>
                                 </div>
                              </div>
                              <div className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${isContinuousScan ? activeToggleBg : 'bg-slate-200 dark:bg-gray-700'}`}>
                                 <div className={`w-5 h-5 ${isContinuousScan ? activeToggleKnob : 'bg-white'} rounded-full shadow-xs transition-transform ${isContinuousScan ? 'translate-x-5' : 'translate-x-0'}`} />
                              </div>
                           </button>
                        )}

                        {/* Theme Toggle */}
                        <button
                           type="button"
                           onClick={toggleTheme}
                           className={`w-full flex items-center justify-between gap-3 p-3.5 ${cardSurfaceCls} border rounded-2xl shadow-2xs hover:border-slate-300 dark:hover:border-gray-700 transition-all text-left cursor-pointer`}
                        >
                           <div className="flex items-center gap-3 min-w-0">
                              <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
                                 isDarkMode
                                    ? (isNavy
                                       ? navyBadgeCls
                                       : 'bg-indigo-50 text-indigo-600 border-indigo-100 dark:bg-indigo-950/40 dark:text-indigo-400 dark:border-indigo-900/50')
                                    : (isNavy
                                       ? 'bg-[#FEF3C7] text-[#B45309] border-[#F2B705]/30'
                                       : isWarm
                                          ? 'bg-amber-50 text-amber-600 border-amber-100 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/50'
                                          : 'bg-blue-50 text-blue-600 border-blue-100 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900/50')
                              }`}>
                                 {isDarkMode ? <Moon size={18} strokeWidth={1.75} /> : <Sun size={18} strokeWidth={1.75} />}
                              </span>
                              <div className="min-w-0">
                                 <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">Tampilan</p>
                                 <p className="text-xs text-slate-500 dark:text-gray-400 truncate">{isDarkMode ? 'Mode gelap aktif' : 'Mode terang aktif'}</p>
                              </div>
                           </div>
                           <div className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${isDarkMode ? activeToggleBg : 'bg-slate-200 dark:bg-gray-700'}`}>
                              <div className={`w-5 h-5 ${isDarkMode ? activeToggleKnob : 'bg-white'} rounded-full shadow-xs transition-transform ${isDarkMode ? 'translate-x-5' : 'translate-x-0'}`} />
                           </div>
                        </button>

                        {/* Sound Toggle */}
                        <button
                           type="button"
                           onClick={toggleSound}
                           className={`w-full flex items-center justify-between gap-3 p-3.5 ${cardSurfaceCls} border rounded-2xl shadow-2xs hover:border-slate-300 dark:hover:border-gray-700 transition-all text-left cursor-pointer`}
                        >
                           <div className="flex items-center gap-3 min-w-0">
                              <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${isSoundEnabled ? 'bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/50' : 'bg-slate-100 text-slate-500 border-slate-200/60 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700'}`}>
                                 {isSoundEnabled ? <Volume2 size={18} strokeWidth={1.75} /> : <VolumeX size={18} strokeWidth={1.75} />}
                              </span>
                              <div className="min-w-0">
                                 <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">Suara efek</p>
                                 <p className="text-xs text-slate-500 dark:text-gray-400 truncate">{isSoundEnabled ? 'Menyala' : 'Mati'}</p>
                              </div>
                           </div>
                           <div className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${isSoundEnabled ? activeToggleBg : 'bg-slate-200 dark:bg-gray-700'}`}>
                              <div className={`w-5 h-5 ${isSoundEnabled ? activeToggleKnob : 'bg-white'} rounded-full shadow-xs transition-transform ${isSoundEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
                           </div>
                        </button>

                        {/* Sound Selection */}
                        {isSoundEnabled && (
                           <button
                              type="button"
                              onClick={() => setView('SOUND_SETTINGS')}
                              className={`w-full flex items-center justify-between gap-3 p-3.5 ${cardSurfaceCls} border rounded-2xl shadow-2xs ${
                                 isNavy
                                    ? 'hover:border-[#0E1B2E]/50 dark:hover:border-[#F2B705]/50'
                                    : isWarm
                                       ? 'hover:border-[#F5A623]/60 dark:hover:border-amber-600'
                                       : 'hover:border-blue-300 dark:hover:border-blue-700'
                              } transition-all text-left cursor-pointer group`}
                           >
                              <div className="flex items-center gap-3 min-w-0">
                                 <span className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                                    isNavy
                                       ? navySubBadgeCls
                                       : 'bg-blue-50 text-blue-600 border-blue-100 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900/50'
                                 }`}>
                                    <Music size={18} strokeWidth={1.75} />
                                 </span>
                                 <div className="min-w-0">
                                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">Pilihan suara</p>
                                    <p className="text-xs text-slate-500 dark:text-gray-400 truncate">Atur nada sukses & error</p>
                                 </div>
                              </div>
                              <ChevronRight size={18} strokeWidth={1.75} className={`text-slate-400 shrink-0 transition-colors ${isNavy ? 'group-hover:text-[#0E1B2E] dark:group-hover:text-[#F2B705]' : isWarm ? 'group-hover:text-[#F5A623]' : 'group-hover:text-blue-600'}`} />
                           </button>
                        )}

                        {/* Vibration Toggle - Never wraps onto 2 lines */}
                        <button
                           type="button"
                           onClick={toggleVibration}
                           className={`w-full flex items-center justify-between gap-2.5 p-3.5 ${cardSurfaceCls} border rounded-2xl shadow-2xs hover:border-slate-300 dark:hover:border-gray-700 transition-all text-left cursor-pointer`}
                        >
                           <div className="flex items-center gap-3 min-w-0">
                              <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
                                 isVibrationEnabled
                                    ? (isNavy
                                       ? 'bg-[#FEF3C7] text-[#B45309] border-[#F2B705]/30 dark:bg-[#F2B705]/15 dark:text-[#F2B705] dark:border-[#F2B705]/30'
                                       : isWarm
                                          ? 'bg-amber-50 text-amber-600 border-amber-100 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/50'
                                          : 'bg-blue-50 text-blue-600 border-blue-100 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900/50')
                                    : 'bg-slate-100 text-slate-500 border-slate-200/60 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700'
                              }`}>
                                 <Smartphone size={18} strokeWidth={1.75} />
                              </span>
                              <div className="min-w-0">
                                 <p className="text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap">Mode getar</p>
                                 <p className="text-xs text-slate-500 dark:text-gray-400 whitespace-nowrap">{isVibrationEnabled ? 'Aktif' : 'Non-aktif'}</p>
                              </div>
                           </div>
                           <div className="flex items-center gap-2 shrink-0">
                              {isVibrationEnabled && (
                                 <span
                                    role="button"
                                    tabIndex={0}
                                    onClick={(e) => {
                                       e.stopPropagation();
                                       if (navigator.vibrate) {
                                          const success = navigator.vibrate([200]);
                                          if (!success) alert("Browser memblokir getar. Ketuk layar terlebih dahulu.");
                                       } else {
                                          alert("Perangkat tidak mendukung fitur getar");
                                       }
                                    }}
                                    className={`px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                                       isNavy
                                          ? 'bg-[#FEF3C7] dark:bg-[#F2B705]/15 border-[#F2B705]/40 hover:bg-[#FDE68A] text-[#92400E] dark:text-[#F2B705]'
                                          : isWarm
                                             ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-800 hover:bg-amber-100 text-amber-700 dark:text-amber-300'
                                             : 'bg-blue-50 dark:bg-blue-950/50 border-blue-200/80 dark:border-blue-800 hover:bg-blue-100 text-blue-700 dark:text-blue-300'
                                    }`}
                                    title="Klik untuk tes getar"
                                 >
                                    Tes
                                 </span>
                              )}
                              <div className={`w-11 h-6 rounded-full p-0.5 transition-colors ${isVibrationEnabled ? activeToggleBg : 'bg-slate-200 dark:bg-gray-700'}`}>
                                 <div className={`w-5 h-5 ${isVibrationEnabled ? activeToggleKnob : 'bg-white'} rounded-full shadow-xs transition-transform ${isVibrationEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
                              </div>
                           </div>
                        </button>
                     </div>

                     {/* Kecepatan Scanner */}
                     <div className={`p-4 ${cardSurfaceCls} border rounded-2xl shadow-2xs space-y-3`}>
                        <div className="flex items-center gap-3">
                           <span className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                              isNavy
                                 ? navySubBadgeCls
                                 : 'bg-blue-50 dark:bg-blue-950/40 border-blue-100 dark:border-blue-900/50 text-blue-600 dark:text-blue-400'
                           }`}>
                              <Gauge size={18} strokeWidth={1.75} />
                           </span>
                           <div>
                              <p className="text-sm font-semibold text-slate-900 dark:text-white">Kecepatan scanner</p>
                              <p className="text-xs text-slate-500 dark:text-gray-400">Atur responsivitas kamera saat membaca barcode</p>
                           </div>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                           <SpeedOption speed="SLOW" label="Lambat (Akurat)" icon={CheckSquare} currentSpeed={scanSpeed} onClick={setScanSpeed} theme={loginTheme} />
                           <SpeedOption speed="NORMAL" label="Normal (Stabil)" icon={ScanLine} currentSpeed={scanSpeed} onClick={setScanSpeed} theme={loginTheme} />
                           <SpeedOption speed="FAST" label="Cepat (Responsif)" icon={Zap} currentSpeed={scanSpeed} onClick={setScanSpeed} theme={loginTheme} />
                           <SpeedOption speed="TURBO" label="Kilat (Balap)" icon={Infinity} currentSpeed={scanSpeed} onClick={setScanSpeed} theme={loginTheme} />
                        </div>
                     </div>

                     {/* Posisi Tombol Scan */}
                     {setScanButtonPosition && (
                        <div className={`p-4 ${cardSurfaceCls} border rounded-2xl shadow-2xs space-y-3`}>
                           <div className="flex items-center gap-3">
                              <span className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                                 isNavy
                                    ? navySubBadgeCls
                                    : isWarm
                                       ? 'bg-slate-100 dark:bg-gray-800 border-slate-200/60 dark:border-gray-700 text-slate-600 dark:text-gray-300'
                                       : 'bg-blue-50 dark:bg-blue-950/40 border-blue-100 dark:border-blue-900/50 text-blue-600 dark:text-blue-400'
                              }`}>
                                 <AlignLeft size={18} strokeWidth={1.75} />
                              </span>
                              <div>
                                 <p className="text-sm font-semibold text-slate-900 dark:text-white">Posisi tombol scan</p>
                                 <p className="text-xs text-slate-500 dark:text-gray-400">Pilih letak tombol kamera di layar utama</p>
                              </div>
                           </div>
                           <div className="grid grid-cols-3 gap-2.5">
                              <PositionOption pos="left" label="Kiri" icon={AlignLeft} currentPos={scanButtonPosition as any} onClick={setScanButtonPosition} theme={loginTheme} />
                              <PositionOption pos="center" label="Tengah" icon={AlignCenter} currentPos={scanButtonPosition as any} onClick={setScanButtonPosition} theme={loginTheme} />
                              <PositionOption pos="right" label="Kanan" icon={AlignRight} currentPos={scanButtonPosition as any} onClick={setScanButtonPosition} theme={loginTheme} />
                           </div>
                        </div>
                     )}

                     {/* Tema Desain Form Login */}
                     <div className={`p-4 ${cardSurfaceCls} border rounded-2xl shadow-2xs space-y-3`}>
                        <div className="flex items-center justify-between">
                           <div className="flex items-center gap-3">
                              <span className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                                 isNavy
                                    ? navySubBadgeCls
                                    : 'bg-blue-50 dark:bg-blue-950/40 border-blue-100 dark:border-blue-900/50 text-blue-600 dark:text-blue-400'
                              }`}>
                                 <Palette size={18} strokeWidth={1.75} />
                              </span>
                              <div>
                                 <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Tema desain form login</h4>
                                 <p className="text-xs text-slate-500 dark:text-gray-400">Pilih tampilan layar login & menu utama</p>
                              </div>
                           </div>
                           {isSavingTheme && (
                              <span className={`text-xs font-medium flex items-center gap-1 ${isNavy ? 'text-[#0E1B2E] dark:text-[#F2B705]' : isWarm ? 'text-[#B45309] dark:text-amber-400' : 'text-blue-600 dark:text-blue-400'}`}>
                                 <Loader2 size={12} className="animate-spin" /> Menyimpan...
                              </span>
                           )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                           <button
                              type="button"
                              onClick={() => handleSelectLoginTheme('tema_1')}
                              className={`relative flex items-start gap-3 p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                                 loginTheme === 'tema_1'
                                    ? 'bg-blue-50/80 dark:bg-blue-950/40 border-blue-500 dark:border-blue-400 ring-1 ring-blue-500/20'
                                    : isNavy
                                       ? 'bg-[#F3F4F2]/80 dark:bg-[#22262C] border-[#D5D9DC] dark:border-[#323840] hover:bg-white dark:hover:bg-[#272C33]'
                                       : 'bg-slate-50/70 dark:bg-gray-800/60 border-slate-200 dark:border-gray-700 hover:bg-white dark:hover:bg-gray-800'
                              }`}
                           >
                              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                                 <Monitor size={18} strokeWidth={1.75} />
                              </div>
                              <div className="flex-1 min-w-0 pr-5">
                                 <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-sm font-semibold text-slate-900 dark:text-white">Tema 1</span>
                                    <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300">
                                       Default
                                    </span>
                                 </div>
                                 <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5 leading-snug">
                                    Biru Kalindo & ilustrasi warehouse.
                                 </p>
                              </div>
                              {loginTheme === 'tema_1' && (
                                 <div className="absolute top-3.5 right-3.5 w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center">
                                    <Check size={12} strokeWidth={2.5} />
                                 </div>
                              )}
                           </button>

                           <button
                              type="button"
                              onClick={() => handleSelectLoginTheme('tema_2')}
                              className={`relative flex items-start gap-3 p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                                 loginTheme === 'tema_2'
                                    ? 'bg-[#0E1B2E]/[0.04] dark:bg-[#F2B705]/10 border-[#0E1B2E] dark:border-[#F2B705] ring-1 ring-[#0E1B2E]/20 dark:ring-[#F2B705]/30'
                                    : isNavy
                                       ? 'bg-[#F3F4F2]/80 dark:bg-[#22262C] border-[#D5D9DC] dark:border-[#323840] hover:bg-white dark:hover:bg-[#272C33]'
                                       : 'bg-slate-50/70 dark:bg-gray-800/60 border-slate-200 dark:border-gray-700 hover:bg-white dark:hover:bg-gray-800'
                              }`}
                           >
                              <div className="w-9 h-9 rounded-xl bg-[#0E1B2E] text-[#F2B705] border border-amber-500/30 flex items-center justify-center shrink-0">
                                 <ScanLine size={18} strokeWidth={1.75} />
                              </div>
                              <div className="flex-1 min-w-0 pr-5">
                                 <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-sm font-semibold text-slate-900 dark:text-white">Tema 2</span>
                                    <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
                                       Dark Navy
                                    </span>
                                 </div>
                                 <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5 leading-snug">
                                    Dark navy & kartu stasiun bersih.
                                 </p>
                              </div>
                              {loginTheme === 'tema_2' && (
                                 <div className="absolute top-3.5 right-3.5 w-5 h-5 rounded-full bg-[#0E1B2E] text-[#F2B705] dark:bg-[#F2B705] dark:text-[#0E1B2E] flex items-center justify-center">
                                    <Check size={12} strokeWidth={2.5} />
                                 </div>
                              )}
                           </button>

                           <button
                              type="button"
                              onClick={() => handleSelectLoginTheme('tema_3')}
                              className={`relative flex items-start gap-3 p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                                 loginTheme === 'tema_3'
                                    ? 'bg-[#FFF5E8] dark:bg-amber-950/30 border-[#F5A623] dark:border-amber-400 ring-1 ring-[#FDBA4B]/40'
                                    : isNavy
                                       ? 'bg-[#F3F4F2]/80 dark:bg-[#22262C] border-[#D5D9DC] dark:border-[#323840] hover:bg-white dark:hover:bg-[#272C33]'
                                       : 'bg-slate-50/70 dark:bg-gray-800/60 border-slate-200 dark:border-gray-700 hover:bg-white dark:hover:bg-gray-800'
                              }`}
                           >
                              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#FFC962] to-[#FDB447] text-[#14142B] flex items-center justify-center shrink-0 shadow-2xs">
                                 <Sun size={18} strokeWidth={1.75} />
                              </div>
                              <div className="flex-1 min-w-0 pr-5">
                                 <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-sm font-semibold text-slate-900 dark:text-white">Tema 3</span>
                                    <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-[#FFE7C2] text-[#B45309] dark:bg-amber-900/50 dark:text-amber-300">
                                       Warm Cream
                                    </span>
                                 </div>
                                 <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5 leading-snug">
                                    Krem hangat, sudut membulat lembut & oranye.
                                 </p>
                              </div>
                              {loginTheme === 'tema_3' && (
                                 <div className="absolute top-3.5 right-3.5 w-5 h-5 rounded-full bg-[#F5A623] text-white flex items-center justify-center">
                                    <Check size={12} strokeWidth={2.5} />
                                 </div>
                              )}
                           </button>
                        </div>
                     </div>

                     {/* Dev Mode: Database Config */}
                     {devMode && role === UserRole.LEADER && (
                        <button
                           type="button"
                           onClick={() => setView('SUPABASE_CONFIG')}
                           className={`w-full flex items-center justify-between gap-4 p-4 ${cardSurfaceCls} border rounded-2xl shadow-2xs ${isNavy ? 'hover:border-[#0E1B2E] dark:hover:border-[#F2B705]' : isWarm ? 'hover:border-[#F5A623]' : 'hover:border-blue-500'} transition-colors cursor-pointer text-left`}
                        >
                           <div className="flex items-center gap-3">
                              <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isNavy ? navySubBadgeCls : isWarm ? 'bg-[#FFE7C2] text-[#B45309]' : 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400'}`}>
                                 <ShieldCheck size={18} strokeWidth={1.75} />
                              </span>
                              <div>
                                 <p className="text-sm font-semibold text-slate-900 dark:text-white">Konfigurasi database</p>
                                 <p className="text-xs text-slate-500 dark:text-gray-400">Atur Supabase URL & Anon Key</p>
                              </div>
                           </div>
                           <ChevronRight size={18} strokeWidth={1.75} className="text-slate-400 shrink-0" />
                        </button>
                     )}

                     {/* Footer Version (tap 7x for Dev Mode) */}
                     <div className="pt-1 pb-2 text-center">
                        <p
                           onClick={handleVersionClick}
                           className="text-xs text-slate-400 font-mono cursor-pointer select-none"
                        >
                           v2.3 Cloud • Secure {devMode && <span className="text-amber-500 font-semibold ml-1">DEV</span>}
                        </p>
                     </div>
                  </div>
               </div>
            )}

            {/* SOUND SETTINGS VIEW - FIXED SCROLL ISSUE */}
            {view === 'SOUND_SETTINGS' && (
               <div className="flex flex-col h-full w-full max-h-[90vh]">
                  {/* Header */}
                  <div className="flex justify-between items-center p-6 border-b border-gray-100 dark:border-gray-800 shrink-0">
                     <button onClick={() => setView('MAIN')} className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
                        <ArrowLeft size={16} /> <span className="text-xs font-bold">Kembali</span>
                     </button>
                     <h3 className="text-lg font-bold text-gray-900 dark:text-white">Pilihan Suara</h3>
                     <button onClick={handleClose} className="p-2 bg-gray-100 dark:bg-gray-800 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
                        <X size={20} className="text-gray-500 dark:text-gray-400" />
                     </button>
                  </div>

                  {/* Content - Added proper scrolling */}
                  <div className="p-6 flex-1 overflow-y-auto min-h-0">
                     {soundLibrary && setSuccessSoundKey && setErrorSoundKey && (
                        <div className="space-y-6 pb-6">
                           <div className="p-4 bg-pink-50 dark:bg-pink-900/10 border border-pink-100 dark:border-pink-900/30 rounded-2xl flex items-center gap-3">
                              <Music size={24} className="text-pink-500" />
                              <p className="text-sm text-pink-700 dark:text-pink-300">
                                 Pilih suara notifikasi yang sesuai dengan preferensi Anda. Klik untuk mendengarkan preview.
                              </p>
                           </div>

                           <div>
                              <p className="text-xs font-bold text-gray-500 mb-3 uppercase tracking-wide px-1">Success Sound (Berhasil)</p>
                              <div className="grid grid-cols-1 gap-2">
                                 {Object.entries(soundLibrary.SUCCESS).map(([key, data]: any) => (
                                    <SoundOption
                                       key={key}
                                       label={data.label}
                                       url={data.url}
                                       selected={successSoundKey === key}
                                       onClick={() => setSuccessSoundKey(key)}
                                       onPlay={playPreview}
                                       theme={loginTheme}
                                    />
                                 ))}
                              </div>
                           </div>

                           <div>
                              <p className="text-xs font-bold text-gray-500 mb-3 uppercase tracking-wide px-1">Error Sound (Gagal/Duplikat)</p>
                              <div className="grid grid-cols-1 gap-2">
                                 {Object.entries(soundLibrary.ERROR).map(([key, data]: any) => (
                                    <SoundOption
                                       key={key}
                                       label={data.label}
                                       url={data.url}
                                       selected={errorSoundKey === key}
                                       onClick={() => setErrorSoundKey(key)}
                                       onPlay={playPreview}
                                       theme={loginTheme}
                                    />
                                 ))}
                              </div>
                           </div>
                        </div>
                     )}
                  </div>
               </div>
            )}

            {/* SUPABASE CONFIG VIEW */}
            {view === 'SUPABASE_CONFIG' && (
               <div className="flex flex-col h-full w-full max-h-[90vh]">
                  {/* Header */}
                  <div className="flex justify-between items-center p-6 border-b border-gray-100 dark:border-gray-800 shrink-0">
                     <button onClick={() => setView('MAIN')} className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
                        <ArrowLeft size={16} /> <span className="text-xs font-bold">Kembali</span>
                     </button>
                     <h3 className="text-lg font-bold text-gray-900 dark:text-white">Supabase Config</h3>
                     <button onClick={handleClose} className="p-2 bg-gray-100 dark:bg-gray-800 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
                        <X size={20} className="text-gray-500 dark:text-gray-400" />
                     </button>
                  </div>

                  {/* Content */}
                  <div className="p-6 flex-1 overflow-y-auto min-h-0 bg-gray-50 dark:bg-gray-950">
                     <div className="max-w-md mx-auto space-y-6 pb-6">
                        <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-900/30 rounded-2xl flex items-start gap-3">
                           <ShieldCheck size={24} className="text-blue-500 shrink-0" />
                           <p className="text-xs text-blue-700 dark:text-blue-300">
                              Data kredensial akan disimpan secara lokal di browser ini. Gunakan untuk mengganti database jika database utama penuh. Kosongkan untuk menggunakan nilai default.
                           </p>
                        </div>

                        {/* Project 1 (Main) */}
                        <div className="space-y-4">
                           <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Database Utama (Lama)</h4>
                           <div className="space-y-2">
                              <label className="text-[10px] font-bold text-gray-500 ml-1">SUPABASE URL</label>
                              <input
                                 type="text"
                                 value={supaUrl}
                                 onChange={(e) => setSupaUrl(e.target.value)}
                                 placeholder="https://xxxx.supabase.co"
                                 className="w-full px-4 py-3 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-sm font-mono transition-all"
                              />
                           </div>
                           <div className="space-y-2">
                              <label className="text-[10px] font-bold text-gray-500 ml-1">ANON KEY</label>
                              <textarea
                                 value={supaKey}
                                 onChange={(e) => setSupaKey(e.target.value)}
                                 placeholder="eyJhbGci..."
                                 rows={3}
                                 className="w-full px-4 py-3 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-xs font-mono transition-all resize-none"
                              />
                           </div>
                        </div>

                        {/* Project 2 (New) */}
                        <div className="space-y-4 pt-4 border-t border-gray-200 dark:border-gray-800">
                           <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Database Baru (Target Search All)</h4>
                           <div className="space-y-2">
                              <label className="text-[10px] font-bold text-gray-500 ml-1">SUPABASE URL NEW</label>
                              <input
                                 type="text"
                                 value={supaNewUrl}
                                 onChange={(e) => setSupaNewUrl(e.target.value)}
                                 placeholder="https://yyyy.supabase.co"
                                 className="w-full px-4 py-3 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-sm font-mono transition-all"
                              />
                           </div>
                           <div className="space-y-2">
                              <label className="text-[10px] font-bold text-gray-500 ml-1">ANON KEY NEW</label>
                              <textarea
                                 value={supaNewKey}
                                 onChange={(e) => setSupaNewKey(e.target.value)}
                                 placeholder="eyJhbGci..."
                                 rows={3}
                                 className="w-full px-4 py-3 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-xs font-mono transition-all resize-none"
                              />
                           </div>
                        </div>

                        {/* Save Button */}
                        <button
                           onClick={handleSaveSupabaseConfig}
                           disabled={isLoading}
                           className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold font-lg transition-all active:scale-[0.98] shadow-lg shadow-blue-500/20 disabled:opacity-50 flex items-center justify-center gap-2"
                        >
                           {isLoading ? <Loader2 size={20} className="animate-spin" /> : <Save size={20} />}
                           Simpan & Refresh Koneksi
                        </button>
                     </div>
                  </div>
               </div>
            )}

            {/* CHANGE PIN VIEW */}
            {view === 'CHANGE_PIN' && (
               <div className="flex flex-col h-full w-full">
                  {/* Header for Change Pin - Only on Mobile or Top bar */}
                  <div className="flex justify-between items-center p-6 border-b border-gray-100 dark:border-gray-800 md:hidden">
                     <button onClick={() => { setView('MAIN'); setInputPin(''); setPinStep('ENTER_OLD'); }} className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
                        <ArrowLeft size={16} /> <span className="text-xs font-bold">Kembali</span>
                     </button>
                     <button onClick={handleClose} className="p-2 bg-gray-100 dark:bg-gray-800 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
                        <X size={20} className="text-gray-500 dark:text-gray-400" />
                     </button>
                  </div>

                  {/* Desktop Close Button for Split View */}
                  <button
                     onClick={() => { setView('MAIN'); setInputPin(''); setPinStep('ENTER_OLD'); }}
                     className="hidden md:flex absolute top-6 right-6 p-2 bg-white/10 hover:bg-white/20 dark:bg-gray-800/50 dark:hover:bg-gray-700 rounded-full transition-colors z-20 text-gray-500 dark:text-gray-400"
                  >
                     <X size={24} />
                  </button>

                  <div className="flex-1 min-h-0">
                     {renderPinPad()}
                  </div>
               </div>
            )}
         </div>

         <style>{`
         @keyframes shake {
            0%, 100% { transform: translateX(0); }
            25% { transform: translateX(-5px); }
            75% { transform: translateX(5px); }
         }
         @keyframes slideUp {
            from { transform: translateY(20px); opacity: 0; }
            to { transform: translateY(0); opacity: 1; }
         }
         @keyframes slideDown {
            from { transform: translate(-50%, -20px); opacity: 0; }
            to { transform: translate(-50%, 0); opacity: 1; }
         }
      `}</style>
      </div>
   );
};
