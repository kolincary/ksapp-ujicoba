import React, { useEffect, useState } from 'react';
import { X, Sparkles, Volume2, Palette, Target, Lock, Check, Play, Eye, EyeOff, Vibrate } from 'lucide-react';
import {
  UserEntitlement,
  UserAddonPreferences,
  PRO_SOUND_PACKS,
  PRO_THEMES,
  ProSoundPackId,
  ProThemeId,
  isFeatureActive,
  getFeatureExpiryLabel,
  playProSound,
  applyProTheme,
  saveUserAddonPreferences,
} from '../services/userEntitlementsService';

interface ProAddonsModalProps {
  isOpen: boolean;
  onClose: () => void;
  entitlement: UserEntitlement | null;
  preferences: UserAddonPreferences;
  onPreferencesChange: (next: UserAddonPreferences) => void;
  onOpenAnalytics: () => void;
}

export const ProAddonsModal: React.FC<ProAddonsModalProps> = ({
  isOpen,
  onClose,
  entitlement,
  preferences,
  onPreferencesChange,
  onOpenAnalytics,
}) => {
  const [previewTheme, setPreviewTheme] = useState<ProThemeId | null>(null);
  const [previewCountdown, setPreviewCountdown] = useState<number>(0);

  const hasSoundPack = isFeatureActive(entitlement, 'sound_pack');
  const hasProThemes = isFeatureActive(entitlement, 'pro_themes');
  const hasProAnalytics = isFeatureActive(entitlement, 'pro_analytics');

  useEffect(() => {
    if (!previewTheme) return;
    applyProTheme(previewTheme);
    setPreviewCountdown(12);
    const interval = setInterval(() => {
      setPreviewCountdown(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          setPreviewTheme(null);
          applyProTheme(hasProThemes ? preferences.selected_pro_theme : 'default');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      clearInterval(interval);
    };
  }, [previewTheme, hasProThemes, preferences.selected_pro_theme]);

  useEffect(() => {
    if (!isOpen && previewTheme) {
      setPreviewTheme(null);
      applyProTheme(hasProThemes ? preferences.selected_pro_theme : 'default');
    }
  }, [isOpen, previewTheme, hasProThemes, preferences.selected_pro_theme]);

  const handleSelectSoundPack = async (id: ProSoundPackId, isPro: boolean) => {
    if (isPro && !hasSoundPack) {
      playProSound(id, 'success');
      return;
    }
    const next: UserAddonPreferences = { ...preferences, selected_sound_pack: id };
    onPreferencesChange(next);
    await saveUserAddonPreferences(next);
    playProSound(id, 'success');
  };

  const handleSelectTheme = async (id: ProThemeId, isPro: boolean) => {
    if (isPro && !hasProThemes) {
      setPreviewTheme(id);
      return;
    }
    setPreviewTheme(null);
    const next: UserAddonPreferences = { ...preferences, selected_pro_theme: id };
    onPreferencesChange(next);
    applyProTheme(id);
    await saveUserAddonPreferences(next);
  };

  const handleToggleZen = async () => {
    if (!hasProAnalytics) return;
    const next: UserAddonPreferences = { ...preferences, zen_mode: !preferences.zen_mode };
    onPreferencesChange(next);
    await saveUserAddonPreferences(next);
  };

  const handleToggleHaptic = async () => {
    if (!hasSoundPack) return;
    const next: UserAddonPreferences = { ...preferences, haptic_custom: !preferences.haptic_custom };
    onPreferencesChange(next);
    await saveUserAddonPreferences(next);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-white/95 dark:bg-gray-900/95 backdrop-blur-xs border-b border-gray-200 dark:border-gray-800">
          <div>
            <h3 className="text-base font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <Sparkles size={18} className="text-blue-600 dark:text-blue-400" />
              Fitur Ekstra & Tema
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              Opsional per akun • Tidak mengubah fitur inti kerja gudang
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-6">
          {previewTheme && (
            <div className="px-3.5 py-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs text-blue-800 dark:text-blue-200 flex items-center justify-between">
              <span>Mode Coba Tema aktif ({previewCountdown} dtk)</span>
              <button
                type="button"
                onClick={() => {
                  setPreviewTheme(null);
                  applyProTheme(hasProThemes ? preferences.selected_pro_theme : 'default');
                }}
                className="font-semibold underline cursor-pointer"
              >
                Kembali
              </button>
            </div>
          )}

          {/* 1. Sound Pack */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <Volume2 size={16} className="text-blue-600 dark:text-blue-400" />
                Paket Suara Scan & Getar
              </h4>
              <span className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${
                hasSoundPack
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-gray-700'
              }`}>
                {getFeatureExpiryLabel(entitlement, 'sound_pack')}
              </span>
            </div>

            <div className="space-y-2">
              {PRO_SOUND_PACKS.map(pack => {
                const isLocked = pack.isPro && !hasSoundPack;
                const isSelected = preferences.selected_sound_pack === pack.id && !isLocked;
                return (
                  <div
                    key={pack.id}
                    className={`rounded-xl border p-3 flex items-center justify-between gap-3 transition-colors ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/25'
                        : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectSoundPack(pack.id, pack.isPro)}
                      className="flex-1 text-left cursor-pointer min-w-0"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-gray-900 dark:text-white">{pack.name}</span>
                        {isLocked && <Lock size={11} className="text-amber-600 dark:text-amber-400" />}
                        {isSelected && <Check size={13} className="text-blue-600 dark:text-blue-400" />}
                      </div>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">{pack.desc}</p>
                    </button>
                    {pack.id !== 'default' && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => playProSound(pack.id, 'success')}
                          className="h-7 px-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 text-[10px] font-medium text-gray-700 dark:text-gray-200 flex items-center gap-1 cursor-pointer"
                          title="Dengar sampel sukses"
                        >
                          <Play size={10} /> OK
                        </button>
                        <button
                          type="button"
                          onClick={() => playProSound(pack.id, 'cancel')}
                          className="h-7 px-2 rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 text-[10px] font-medium text-rose-700 dark:text-rose-300 flex items-center gap-1 cursor-pointer"
                          title="Dengar sampel cancel"
                        >
                          <Play size={10} /> Batal
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleToggleHaptic}
              disabled={!hasSoundPack}
              className={`w-full rounded-xl border p-3 flex items-center justify-between text-left transition-colors ${
                hasSoundPack ? 'cursor-pointer border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50' : 'opacity-60 border-gray-200 dark:border-gray-800 cursor-not-allowed'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Vibrate size={16} className="text-gray-500 dark:text-gray-400" />
                <div>
                  <p className="text-xs font-semibold text-gray-900 dark:text-white">Pola Getar Berbeda</p>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">1x pendek = OK, 2x = Duplikat, panjang = Cancel</p>
                </div>
              </div>
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                preferences.haptic_custom && hasSoundPack
                  ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-500'
              }`}>
                {preferences.haptic_custom && hasSoundPack ? 'ON' : 'OFF'}
              </span>
            </button>
          </section>

          {/* 2. Pro Themes */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <Palette size={16} className="text-blue-600 dark:text-blue-400" />
                Tema Eksklusif Nyaman Mata
              </h4>
              <span className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${
                hasProThemes
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-gray-700'
              }`}>
                {getFeatureExpiryLabel(entitlement, 'pro_themes')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PRO_THEMES.map(theme => {
                const isLocked = theme.isPro && !hasProThemes;
                const isSelected = preferences.selected_pro_theme === theme.id && !isLocked;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => handleSelectTheme(theme.id, theme.isPro)}
                    className={`rounded-xl border p-3 text-left transition-colors cursor-pointer space-y-2 ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/25'
                        : 'border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {theme.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="w-4 h-4 rounded-full border border-black/15"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      <span className="text-[10px] font-medium text-gray-500 dark:text-gray-400 flex items-center gap-1">
                        {isLocked ? (
                          <>
                            <Lock size={10} className="text-amber-600 dark:text-amber-400" />
                            Coba
                          </>
                        ) : isSelected ? (
                          <Check size={13} className="text-blue-600 dark:text-blue-400" />
                        ) : null}
                      </span>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-gray-900 dark:text-white">{theme.name}</p>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-snug">{theme.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Pro Personal Analytics & Zen Mode */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <Target size={16} className="text-blue-600 dark:text-blue-400" />
                Analitik Pribadi & Focus Mode
              </h4>
              <span className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${
                hasProAnalytics
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-gray-700'
              }`}>
                {getFeatureExpiryLabel(entitlement, 'pro_analytics')}
              </span>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAnalytics();
                }}
                className="w-full rounded-xl border border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 p-3 flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <p className="text-xs font-semibold text-gray-900 dark:text-white">Buka Analitik & Target Pribadi</p>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">Progress target, kecepatan/menit & heatmap jam (tanpa export)</p>
                </div>
                {hasProAnalytics ? (
                  <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">Buka</span>
                ) : (
                  <Lock size={14} className="text-amber-600 dark:text-amber-400 shrink-0" />
                )}
              </button>

              <button
                type="button"
                onClick={handleToggleZen}
                disabled={!hasProAnalytics}
                className={`w-full rounded-xl border p-3 flex items-center justify-between text-left transition-colors ${
                  hasProAnalytics ? 'cursor-pointer border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50' : 'opacity-60 border-gray-200 dark:border-gray-800 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {preferences.zen_mode && hasProAnalytics ? <EyeOff size={16} className="text-blue-600" /> : <Eye size={16} className="text-gray-500 dark:text-gray-400" />}
                  <div>
                    <p className="text-xs font-semibold text-gray-900 dark:text-white">Zen / Focus Mode</p>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">Sembunyikan info ramai & fokus penuh pada scan</p>
                  </div>
                </div>
                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                  preferences.zen_mode && hasProAnalytics
                    ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-500'
                }`}>
                  {preferences.zen_mode && hasProAnalytics ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
          </section>

          {(!hasSoundPack || !hasProThemes || !hasProAnalytics) && (
            <div className="rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 p-3 text-[11px] text-gray-600 dark:text-gray-300 text-center">
              Ingin mengaktifkan add-on atau minta <strong>Trial 3 Hari</strong>? Hubungi Admin untuk aktivasi pada akun Anda.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
