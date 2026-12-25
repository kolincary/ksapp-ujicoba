import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Sparkles,
  Volume2,
  Palette,
  Target,
  Lock,
  Check,
  Play,
  Eye,
  EyeOff,
  Vibrate,
  Moon,
  Leaf,
  Waves,
  CreditCard,
  Copy,
  CheckCircle2,
  Loader2,
  MessageCircle,
} from 'lucide-react';
import {
  UserEntitlement,
  UserAddonPreferences,
  PRO_SOUND_PACKS,
  PRO_THEMES,
  PAYMENT_PLANS,
  PaymentPlan,
  ProSoundPackId,
  ProThemeId,
  AddonPaymentSettings,
  DEFAULT_PAYMENT_SETTINGS,
  isFeatureActive,
  getFeatureExpiryLabel,
  playProSound,
  applyProTheme,
  saveUserAddonPreferences,
  fetchAddonPaymentSettings,
  createPaymentRequest,
  generatePaymentCode,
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
  const [view, setView] = useState<'MAIN' | 'CHECKOUT'>('MAIN');
  const [previewTheme, setPreviewTheme] = useState<ProThemeId | null>(null);
  const [previewCountdown, setPreviewCountdown] = useState<number>(0);

  // Simple SaaS Checkout state
  const [selectedPlan, setSelectedPlan] = useState<PaymentPlan>(PAYMENT_PLANS[0]);
  const [paymentCode, setPaymentCode] = useState<string>(() => generatePaymentCode());
  const [paymentSettings, setPaymentSettings] = useState<AddonPaymentSettings>(DEFAULT_PAYMENT_SETTINGS);
  const [buyerNote, setBuyerNote] = useState('');
  const [isSubmittingPay, setIsSubmittingPay] = useState(false);
  const [paySubmitted, setPaySubmitted] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const hasSoundPack = isFeatureActive(entitlement, 'sound_pack');
  const hasProThemes = isFeatureActive(entitlement, 'pro_themes');
  const hasProAnalytics = isFeatureActive(entitlement, 'pro_analytics');

  useEffect(() => {
    if (isOpen) {
      fetchAddonPaymentSettings().then(setPaymentSettings).catch(() => {});
    } else {
      setView('MAIN');
      setPaySubmitted(false);
      setPayError(null);
    }
  }, [isOpen]);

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
    return () => clearInterval(interval);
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

  const openCheckout = (plan?: PaymentPlan) => {
    setSelectedPlan(plan || PAYMENT_PLANS[0]);
    setPaymentCode(generatePaymentCode());
    setBuyerNote('');
    setPaySubmitted(false);
    setPayError(null);
    setView('CHECKOUT');
  };

  const copyText = (text: string, key: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleConfirmPayment = async () => {
    setIsSubmittingPay(true);
    setPayError(null);
    const res = await createPaymentRequest({
      userEmail: entitlement?.user_email || null,
      employeeName: entitlement?.employee_name || null,
      plan: selectedPlan,
      note: buyerNote.trim(),
      paymentCode,
    });
    setIsSubmittingPay(false);
    if (!res.success) {
      setPayError(res.error || 'Gagal mengirim konfirmasi pembayaran. Pastikan tabel database sudah dibuat.');
      return;
    }
    setPaySubmitted(true);
  };

  const renderThemeIcon = (id: ProThemeId, color: string) => {
    if (id === 'tema_4') return <Moon size={20} style={{ color }} />;
    if (id === 'tema_5') return <Leaf size={20} style={{ color }} />;
    if (id === 'tema_6') return <Waves size={20} style={{ color }} />;
    return <Palette size={20} style={{ color }} />;
  };

  const buildWaUrl = () => {
    const cleanPhone = (paymentSettings.adminWhatsapp || '').replace(/[^0-9]/g, '');
    if (!cleanPhone) return null;
    const userLabel = entitlement?.employee_name || entitlement?.user_email || preferences.user_key;
    const msg = `Halo Admin, saya sudah bayar fitur *${selectedPlan.title}* (Rp${selectedPlan.amount.toLocaleString('id-ID')}).\nAkun: ${userLabel}\nKode: ${paymentCode}`;
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-0 sm:p-4">
      <div className="hidden sm:block absolute inset-0 bg-black/60 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 w-full h-full sm:h-auto sm:max-w-lg sm:max-h-[90vh] flex flex-col bg-white dark:bg-gray-900 rounded-none sm:rounded-2xl border-0 sm:border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden">
        {/* Header with Back button */}
        <div className="sticky top-0 z-10 flex items-center gap-3 px-4 py-3.5 bg-white/95 dark:bg-gray-900/95 backdrop-blur-xs border-b border-gray-200 dark:border-gray-800 shrink-0">
          <button
            type="button"
            onClick={() => (view === 'CHECKOUT' ? setView('MAIN') : onClose())}
            aria-label="Kembali"
            className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white truncate flex items-center gap-2">
              {view === 'CHECKOUT' ? (
                <>
                  <CreditCard size={17} className="text-blue-600 dark:text-blue-400 shrink-0" />
                  Aktivasi / Bayar Add-on
                </>
              ) : (
                <>
                  <Sparkles size={17} className="text-blue-600 dark:text-blue-400 shrink-0" />
                  Fitur Ekstra & Tema
                </>
              )}
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
              {view === 'CHECKOUT'
                ? 'Bayar via QRIS / Transfer • Aktif otomatis setelah di-ACC Admin'
                : 'Opsional per akun • Tidak mengubah fitur inti gudang'}
            </p>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6">
          {view === 'CHECKOUT' ? (
            paySubmitted ? (
              <div className="py-8 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                  <CheckCircle2 size={30} />
                </div>
                <div className="space-y-1">
                  <h4 className="text-base font-semibold text-gray-900 dark:text-white">Konfirmasi Terkirim!</h4>
                  <p className="text-xs text-gray-500 dark:text-gray-400 max-w-xs mx-auto leading-relaxed">
                    Admin sudah menerima permintaan aktivasi <strong>{selectedPlan.title}</strong> dengan kode <strong className="font-mono text-gray-900 dark:text-white">{paymentCode}</strong>. Begitu di-ACC, fitur langsung aktif otomatis di HP Anda.
                  </p>
                </div>
                <div className="flex flex-col gap-2 max-w-xs mx-auto pt-2">
                  {buildWaUrl() && (
                    <a
                      href={buildWaUrl()!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-2"
                    >
                      <MessageCircle size={15} />
                      <span>Kirim Bukti via WhatsApp</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setView('MAIN')}
                    className="h-10 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
                  >
                    Kembali ke Fitur Ekstra
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Plan Picker */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-gray-700 dark:text-gray-200">1. Pilih Paket</p>
                  <div className="space-y-2">
                    {PAYMENT_PLANS.map(plan => {
                      const active = selectedPlan.key === plan.key;
                      return (
                        <button
                          key={plan.key}
                          type="button"
                          onClick={() => setSelectedPlan(plan)}
                          className={`w-full rounded-xl border p-3.5 text-left flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                            active
                              ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30'
                              : 'border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/40'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-semibold text-gray-900 dark:text-white">{plan.title}</span>
                              {plan.badge && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300">
                                  {plan.badge}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">{plan.durationLabel}</p>
                          </div>
                          <span className="text-xs font-bold text-gray-900 dark:text-white tabular-nums shrink-0">
                            Rp{plan.amount.toLocaleString('id-ID')}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Payment Details */}
                <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-800/40 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">2. Transfer / Scan QRIS</span>
                    <button
                      type="button"
                      onClick={() => copyText(paymentCode, 'code')}
                      className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-blue-600 dark:text-blue-400 cursor-pointer"
                    >
                      {paymentCode}
                      {copiedKey === 'code' ? <Check size={12} /> : <Copy size={12} />}
                    </button>
                  </div>

                  {paymentSettings.qrisImageUrl && (
                    <div className="bg-white p-3 rounded-xl border border-gray-200 max-w-[220px] mx-auto">
                      <img src={paymentSettings.qrisImageUrl} alt="QRIS Pembayaran" className="w-full h-auto rounded-lg" />
                    </div>
                  )}

                  {paymentSettings.bankAccountNo ? (
                    <div className="flex items-center justify-between gap-2 bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-2.5">
                      <div>
                        <p className="text-[11px] text-gray-500">{paymentSettings.bankName} • a/n {paymentSettings.bankAccountName}</p>
                        <p className="text-sm font-mono font-bold text-gray-900 dark:text-white">{paymentSettings.bankAccountNo}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(paymentSettings.bankAccountNo, 'bank')}
                        className="h-8 px-2.5 rounded-lg border border-gray-200 dark:border-gray-700 text-[11px] font-medium text-gray-700 dark:text-gray-200 flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === 'bank' ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copiedKey === 'bank' ? 'Disalin' : 'Salin'}</span>
                      </button>
                    </div>
                  ) : !paymentSettings.qrisImageUrl ? (
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 text-center py-2">
                      Nomor rekening / QRIS belum diatur Admin. Anda tetap bisa mengirim permintaan aktivasi di bawah.
                    </p>
                  ) : null}

                  <input
                    type="text"
                    placeholder="Catatan singkat (opsional, misal: dari BCA a/n Budi)"
                    value={buyerNote}
                    onChange={(e) => setBuyerNote(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white"
                  />
                </div>

                {payError && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-2">
                    {payError}
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleConfirmPayment}
                  disabled={isSubmittingPay}
                  className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSubmittingPay ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                  <span>Saya Sudah Bayar • Rp{selectedPlan.amount.toLocaleString('id-ID')}</span>
                </button>
              </div>
            )
          ) : (
            <>
              {/* Bundle CTA Banner if any feature is locked */}
              {(!hasSoundPack || !hasProThemes || !hasProAnalytics) && (
                <button
                  type="button"
                  onClick={() => openCheckout(PAYMENT_PLANS[0])}
                  className="w-full rounded-2xl border border-blue-200 dark:border-blue-800/70 bg-blue-50/70 dark:bg-blue-950/30 p-3.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:border-blue-400 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-blue-900 dark:text-blue-200">
                      Paket Lengkap Semua Add-on • Rp25.000
                    </p>
                    <p className="text-[11px] text-blue-700/80 dark:text-blue-300/80 mt-0.5">
                      Sound Pack + Tema 4/5/6 + Analitik Pribadi (Hemat Rp10.000)
                    </p>
                  </div>
                  <span className="h-8 px-3 rounded-lg bg-blue-600 text-white text-[11px] font-semibold flex items-center shrink-0">
                    Aktifkan
                  </span>
                </button>
              )}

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
                            >
                              <Play size={10} /> OK
                            </button>
                            <button
                              type="button"
                              onClick={() => playProSound(pack.id, 'cancel')}
                              className="h-7 px-2 rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 text-[10px] font-medium text-rose-700 dark:text-rose-300 flex items-center gap-1 cursor-pointer"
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

              {/* 2. Tema Desain 4, 5, dan 6 (Styled like Image 3) */}
              <section className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50/40 dark:bg-gray-900/60 p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-200/70 dark:border-blue-800/50 flex items-center justify-center shrink-0">
                      <Palette size={17} />
                    </span>
                    <div>
                      <h4 className="text-sm font-semibold text-gray-900 dark:text-white">Tema desain tambahan</h4>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400">Pilih tampilan Tema 4, 5, atau 6 nyaman di mata</p>
                    </div>
                  </div>
                  <span className={`text-[11px] font-medium px-2 py-0.5 rounded-md border shrink-0 ${
                    hasProThemes
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                      : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-gray-700'
                  }`}>
                    {getFeatureExpiryLabel(entitlement, 'pro_themes')}
                  </span>
                </div>

                <div className="space-y-2">
                  {/* Option to revert to Default */}
                  <button
                    type="button"
                    onClick={() => handleSelectTheme('default', false)}
                    className={`w-full rounded-2xl border p-3.5 flex items-center justify-between gap-3 text-left transition-all cursor-pointer ${
                      preferences.selected_pro_theme === 'default'
                        ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/25 ring-1 ring-blue-500/20'
                        : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800/40 hover:border-gray-300 dark:hover:border-gray-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                        <Palette size={20} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-gray-900 dark:text-white">Tema 1–3</span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300">
                            Gratis
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate">Gunakan tema bawaan dari menu Pengaturan.</p>
                      </div>
                    </div>
                    {preferences.selected_pro_theme === 'default' && (
                      <span className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                        <Check size={14} />
                      </span>
                    )}
                  </button>

                  {PRO_THEMES.map(theme => {
                    const isLocked = theme.isPro && !hasProThemes;
                    const isSelected = preferences.selected_pro_theme === theme.id && !isLocked;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => handleSelectTheme(theme.id, theme.isPro)}
                        className={`w-full rounded-2xl border p-3.5 flex items-center justify-between gap-3 text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/25 ring-1 ring-blue-500/20'
                            : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800/40 hover:border-gray-300 dark:hover:border-gray-700'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-11 h-11 rounded-xl border border-white/10 flex items-center justify-center shrink-0"
                            style={{ backgroundColor: theme.iconBg }}
                          >
                            {renderThemeIcon(theme.id, theme.iconColor)}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-bold text-gray-900 dark:text-white">{theme.name}</span>
                              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${theme.badgeBg}`}>
                                {theme.badge}
                              </span>
                            </div>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{theme.desc}</p>
                          </div>
                        </div>
                        {isSelected ? (
                          <span className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                            <Check size={14} />
                          </span>
                        ) : isLocked ? (
                          <span className="text-[10px] font-semibold px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/60 flex items-center gap-1 shrink-0">
                            <Lock size={10} /> Coba
                          </span>
                        ) : null}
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
            </>
          )}
        </div>
      </div>
    </div>
  );
};
