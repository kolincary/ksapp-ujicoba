import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
   X,
   Loader2,
   CheckCircle2,
   XCircle,
   AlertCircle,
   Infinity as InfinityIcon,
   Repeat,
   Pause,
   Flashlight,
   FlashlightOff,
   SwitchCamera,
   CameraOff
} from 'lucide-react';
import { Html5Qrcode, Html5QrcodeSupportedFormats, Html5QrcodeScannerState } from "html5-qrcode";

interface RecentScan {
   id: number;
   code: string;
   status: 'success' | 'error' | 'loading';
   message?: string;
}

interface ScannerModalProps {
   isOpen: boolean;
   onClose: () => void;
   onCapture: (barcode: string) => void;
   isProcessing: boolean;
   isContinuousScan?: boolean;
   onToggleContinuous?: () => void;
   recentScans?: RecentScan[];
   toastMessage?: { message: string; type: 'error' | 'success' } | null;
   scanSpeed?: 'SLOW' | 'NORMAL' | 'FAST' | 'TURBO';
   isPaused?: boolean;
}

const getAdaptiveVideoProfile = (scanSpeed: 'SLOW' | 'NORMAL' | 'FAST' | 'TURBO') => {
   const nav = typeof navigator !== 'undefined' ? (navigator as any) : {};
   const mem = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 4;
   const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 4;
   const isHighEnd = mem >= 6 || cores >= 6;

   let fps = isHighEnd ? 15 : 10;
   if (scanSpeed === 'SLOW') fps = 5;
   if (scanSpeed === 'FAST') fps = isHighEnd ? 25 : 15;
   if (scanSpeed === 'TURBO') fps = isHighEnd ? 30 : 20;

   return isHighEnd
      ? { width: 1920, height: 1080, fps }
      : { width: 1280, height: 720, fps };
};

const scoreRearCamera = (label: string, idx: number, total: number): number => {
   const l = (label || '').toLowerCase();
   let score = 0;
   const isRear =
      l.includes('back') ||
      l.includes('rear') ||
      l.includes('environment') ||
      l.includes('belakang');
   const isFront =
      l.includes('front') ||
      l.includes('user') ||
      l.includes('depan') ||
      l.includes('selfie');

   if (isRear) score += 100;
   if (isFront) score -= 200;

   // Avoid telephoto / zoom / macro / depth / ultrawide auxiliary lenses
   if (/tele|zoom|macro|depth|bokeh|mono|infra|tof/.test(l)) score -= 80;
   if (/ultra|0\.5|0\.6/.test(l)) score -= 40;
   // Prefer primary wide lens
   if (/camera\s*2?\s*0\b|\bmain\b|\bwide\b/.test(l) && !/ultra/.test(l)) score += 25;
   // Fallback tie-breaker when labels are empty
   if (!label && total > 1 && idx === total - 1) score += 10;

   return score;
};

const SUPPORTED_FORMATS = [
   Html5QrcodeSupportedFormats.CODE_128,
   Html5QrcodeSupportedFormats.CODE_39,
   Html5QrcodeSupportedFormats.EAN_13,
   Html5QrcodeSupportedFormats.EAN_8,
   Html5QrcodeSupportedFormats.QR_CODE,
   Html5QrcodeSupportedFormats.UPC_A,
   Html5QrcodeSupportedFormats.UPC_E,
   Html5QrcodeSupportedFormats.CODABAR
];

export const ScannerModal: React.FC<ScannerModalProps> = ({
   isOpen,
   onClose,
   onCapture,
   isProcessing,
   isContinuousScan = false,
   onToggleContinuous,
   recentScans = [],
   toastMessage,
   scanSpeed = 'NORMAL',
   isPaused = false
}) => {
   const [permissionError, setPermissionError] = useState(false);
   const [availableCameras, setAvailableCameras] = useState<{ id: string; label: string }[]>([]);
   const [activeCameraIndex, setActiveCameraIndex] = useState(0);
   const [torchSupported, setTorchSupported] = useState(false);
   const [torchOn, setTorchOn] = useState(false);

   const readerId = "reader-canvas";
   const scannerInstanceRef = useRef<Html5Qrcode | null>(null);
   const onCaptureRef = useRef(onCapture);
   const isPausedRef = useRef(isPaused);
   const isMountedRef = useRef(true);
   const startLockRef = useRef(false);

   useEffect(() => {
      onCaptureRef.current = onCapture;
   }, [onCapture]);

   useEffect(() => {
      isPausedRef.current = isPaused;
   }, [isPaused]);

   const getActiveVideoTrack = useCallback((): MediaStreamTrack | null => {
      const video = document.querySelector(`#${readerId} video`) as HTMLVideoElement | null;
      const stream = video?.srcObject as MediaStream | null;
      if (!stream) return null;
      const tracks = stream.getVideoTracks();
      return tracks && tracks.length > 0 ? tracks[0] : null;
   }, []);

   const applyBestTrackSettings = useCallback(async () => {
      try {
         const track = getActiveVideoTrack();
         if (!track) return;

         const caps = typeof track.getCapabilities === 'function' ? (track.getCapabilities() as any) : {};
         setTorchSupported(Boolean(caps?.torch));
         setTorchOn(false);

         const advanced: Record<string, any> = {};
         if (Array.isArray(caps?.focusMode) && caps.focusMode.includes('continuous')) {
            advanced.focusMode = 'continuous';
         }
         if (caps?.zoom && typeof caps.zoom.min === 'number' && typeof caps.zoom.max === 'number') {
            if (caps.zoom.min <= 1 && caps.zoom.max >= 1) {
               advanced.zoom = 1;
            }
         }

         if (Object.keys(advanced).length > 0 && typeof track.applyConstraints === 'function') {
            await track.applyConstraints({ advanced: [advanced] } as any);
         }
      } catch (err) {
         console.warn("[ScannerModal] Advanced camera constraints skipped:", err);
      }
   }, [getActiveVideoTrack]);

   const toggleTorch = async () => {
      try {
         const track = getActiveVideoTrack();
         if (!track || !torchSupported) return;
         const next = !torchOn;
         await track.applyConstraints({ advanced: [{ torch: next }] } as any);
         setTorchOn(next);
      } catch (err) {
         console.warn("[ScannerModal] Torch toggle failed:", err);
      }
   };

   const stopScanner = useCallback(async () => {
      const scanner = scannerInstanceRef.current;
      if (scanner) {
         try {
            const state = scanner.getState();
            if (state === Html5QrcodeScannerState.SCANNING || state === Html5QrcodeScannerState.PAUSED) {
               await scanner.stop();
            }
            scanner.clear();
         } catch (e) {
            console.warn("Error stopping/clearing scanner:", e);
         }
         scannerInstanceRef.current = null;
      }
   }, []);

   const startScanner = useCallback(async (preferredCameraId?: string) => {
      if (!isOpen || !isMountedRef.current || startLockRef.current) return;
      if (!document.getElementById(readerId)) return;

      startLockRef.current = true;
      setTorchSupported(false);
      setTorchOn(false);

      try {
         await stopScanner();
         if (!isMountedRef.current) return;

         const profile = getAdaptiveVideoProfile(scanSpeed);

         const createInstance = () =>
            new Html5Qrcode(readerId, {
               verbose: false,
               formatsToSupport: SUPPORTED_FORMATS
            });

         const buildConfig = (videoConstraints: MediaTrackConstraints): any => ({
            fps: profile.fps,
            qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
               const boxWidth = Math.min(360, Math.max(240, Math.floor(viewfinderWidth * 0.82)));
               const boxHeight = Math.min(220, Math.max(150, Math.floor(viewfinderHeight * 0.30)));
               return { width: boxWidth, height: boxHeight };
            },
            disableFlip: false,
            videoConstraints
         });

         const onDecode = (decodedText: string) => {
            if (isMountedRef.current && !isPausedRef.current) {
               onCaptureRef.current(decodedText);
            }
         };

         let started = false;
         let cameras: { id: string; label: string }[] = [];

         try {
            cameras = await Html5Qrcode.getCameras();
         } catch (camErr) {
            console.warn("[ScannerModal] getCameras failed:", camErr);
         }

         if (!isMountedRef.current) return;

         if (cameras && cameras.length > 0) {
            const ranked = cameras
               .map((cam, idx) => ({ cam, score: scoreRearCamera(cam.label, idx, cameras.length) }))
               .sort((a, b) => b.score - a.score)
               .map(item => item.cam);

            setAvailableCameras(ranked);

            let targets = ranked;
            if (preferredCameraId) {
               const chosen = ranked.find(c => c.id === preferredCameraId);
               if (chosen) {
                  targets = [chosen, ...ranked.filter(c => c.id !== preferredCameraId)];
               }
            }

            for (const cam of targets) {
               if (!isMountedRef.current) return;
               const html5QrCode = createInstance();
               scannerInstanceRef.current = html5QrCode;

               try {
                  await html5QrCode.start(
                     cam.id,
                     buildConfig({
                        deviceId: { exact: cam.id },
                        width: { ideal: profile.width },
                        height: { ideal: profile.height }
                     }),
                     onDecode,
                     () => { }
                  );
                  setActiveCameraIndex(ranked.findIndex(c => c.id === cam.id));
                  started = true;
                  break;
               } catch (e) {
                  console.warn(`[ScannerModal] Failed camera ${cam.id}:`, e);
                  await stopScanner();
               }
            }
         }

         if (!started && isMountedRef.current) {
            const fallbacks: MediaTrackConstraints[] = [
               { facingMode: "environment", width: { ideal: profile.width }, height: { ideal: profile.height } },
               { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
               { facingMode: "environment" },
               { facingMode: "user" }
            ];

            for (const constraints of fallbacks) {
               if (!isMountedRef.current) return;
               const html5QrCode = createInstance();
               scannerInstanceRef.current = html5QrCode;

               try {
                  await html5QrCode.start(
                     { facingMode: constraints.facingMode as any },
                     buildConfig(constraints),
                     onDecode,
                     () => { }
                  );
                  started = true;
                  break;
               } catch (err) {
                  console.warn("[ScannerModal] Fallback strategy failed:", constraints, err);
                  await stopScanner();
               }
            }
         }

         if (!started) {
            throw new Error("No camera strategy succeeded");
         }

         if (isMountedRef.current) {
            setPermissionError(false);
            setTimeout(() => {
               if (isMountedRef.current) applyBestTrackSettings();
            }, 250);
         }
      } catch (err: any) {
         console.error("Error starting scanner:", err);
         if (isMountedRef.current && err?.name !== "Html5QrcodeError") {
            setPermissionError(true);
         }
      } finally {
         startLockRef.current = false;
      }
   }, [isOpen, scanSpeed, stopScanner, applyBestTrackSettings]);

   useEffect(() => {
      if (isOpen) {
         if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
         }
         const prevOverflow = document.body.style.overflow;
         document.body.style.overflow = 'hidden';
         isMountedRef.current = true;

         const timer = setTimeout(() => {
            startScanner();
         }, 120);

         return () => {
            isMountedRef.current = false;
            document.body.style.overflow = prevOverflow;
            clearTimeout(timer);
            stopScanner();
         };
      } else {
         stopScanner();
      }
   }, [isOpen, scanSpeed, startScanner, stopScanner]);

   const handleSwitchCamera = async () => {
      if (availableCameras.length <= 1) return;
      const nextIdx = (activeCameraIndex + 1) % availableCameras.length;
      const nextCam = availableCameras[nextIdx];
      setActiveCameraIndex(nextIdx);
      await stopScanner();
      setTimeout(() => {
         if (isMountedRef.current) startScanner(nextCam.id);
      }, 180);
   };

   if (!isOpen) return null;

   const cornerColor = isPaused
      ? 'border-amber-400'
      : toastMessage?.type === 'success'
         ? 'border-emerald-400'
         : toastMessage?.type === 'error'
            ? 'border-rose-400'
            : 'border-white';

   const modalContent = (
      <div
         className="fixed inset-0 z-[99999] bg-black overflow-hidden touch-none"
         style={{ width: '100vw', height: '100dvh' }}
      >
         {/* Full-bleed Camera Feed */}
         <div className="absolute inset-0 w-full h-full bg-neutral-950">
            {!permissionError ? (
               <div id={readerId} className="w-full h-full" />
            ) : (
               <div className="h-full flex flex-col items-center justify-center text-white px-6 text-center">
                  <div className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center mb-4 border border-white/15">
                     <CameraOff size={24} className="text-neutral-300" />
                  </div>
                  <h3 className="text-base font-semibold mb-1.5">Akses kamera diperlukan</h3>
                  <p className="text-neutral-400 text-sm mb-5 max-w-xs">
                     Izinkan akses kamera pada browser untuk memindai barcode.
                  </p>
                  <button
                     type="button"
                     onClick={() => startScanner()}
                     className="h-10 px-5 rounded-lg bg-white text-neutral-950 text-sm font-medium transition-colors hover:bg-neutral-200"
                  >
                     Coba lagi
                  </button>
               </div>
            )}
         </div>

         {/* Top Control Bar */}
         <div
            className="absolute top-0 left-0 right-0 z-30 bg-gradient-to-b from-black/75 via-black/35 to-transparent"
            style={{ paddingTop: 'max(16px, env(safe-area-inset-top))' }}
         >
            <div className="flex items-center justify-between gap-2 px-4 py-3">
               {/* Preserved Single / Continuous Mode Toggle */}
               <button
                  type="button"
                  onClick={onToggleContinuous}
                  className={`h-11 px-3.5 rounded-full text-xs font-medium border backdrop-blur-md transition-colors duration-150 flex items-center gap-2 touch-manipulation select-none ${
                     isContinuousScan
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-100'
                        : 'bg-black/45 border-white/20 text-white hover:bg-black/60'
                  }`}
               >
                  {isContinuousScan ? (
                     <>
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        <InfinityIcon size={15} />
                        <span>Continuous</span>
                     </>
                  ) : (
                     <>
                        <Repeat size={15} />
                        <span>Single Scan</span>
                     </>
                  )}
               </button>

               {/* Action Buttons: Torch, Switch Lens/Camera, Close */}
               <div className="flex items-center gap-2">
                  {torchSupported && (
                     <button
                        type="button"
                        onClick={toggleTorch}
                        aria-label={torchOn ? 'Matikan senter' : 'Nyalakan senter'}
                        title={torchOn ? 'Matikan senter' : 'Nyalakan senter'}
                        className={`w-11 h-11 rounded-full backdrop-blur-md border flex items-center justify-center transition-colors duration-150 active:scale-95 touch-manipulation select-none ${
                           torchOn
                              ? 'bg-amber-400 text-neutral-950 border-amber-300'
                              : 'bg-black/45 text-white border-white/20 hover:bg-black/60'
                        }`}
                     >
                        {torchOn ? <Flashlight size={18} /> : <FlashlightOff size={18} />}
                     </button>
                  )}

                  {availableCameras.length > 1 && (
                     <button
                        type="button"
                        onClick={handleSwitchCamera}
                        aria-label="Ganti kamera"
                        title="Ganti kamera / lensa"
                        className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-md border border-white/20 text-white hover:bg-black/60 flex items-center justify-center transition-colors duration-150 active:scale-95 touch-manipulation select-none"
                     >
                        <SwitchCamera size={18} />
                     </button>
                  )}

                  <button
                     type="button"
                     onClick={onClose}
                     aria-label="Tutup kamera"
                     title="Tutup"
                     className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-md border border-white/20 text-white hover:bg-black/60 flex items-center justify-center transition-colors duration-150 active:scale-95 touch-manipulation select-none"
                  >
                     <X size={20} />
                  </button>
               </div>
            </div>
         </div>

         {/* Paused Badge */}
         {isPaused && (
            <div className="absolute top-20 left-1/2 -translate-x-1/2 z-40 bg-amber-400 text-neutral-950 px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 shadow-md pointer-events-none">
               <Pause size={13} className="fill-neutral-950" />
               <span>Scanner dijeda</span>
            </div>
         )}

         {/* Toast Notification */}
         {toastMessage && (
            <div className="absolute top-24 left-1/2 -translate-x-1/2 z-50 w-[88%] max-w-sm flex justify-center pointer-events-none">
               <div
                  className={`px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2.5 border backdrop-blur-md ${
                     toastMessage.type === 'error'
                        ? 'bg-rose-600/95 text-white border-rose-400/40'
                        : 'bg-emerald-600/95 text-white border-emerald-400/40'
                  }`}
               >
                  <AlertCircle size={18} className="shrink-0" />
                  <span className="font-medium text-xs leading-snug whitespace-pre-line">{toastMessage.message}</span>
               </div>
            </div>
         )}

         {/* Minimal Optical Reticle Viewfinder (Barcode Ratio) */}
         {!permissionError && (
            <div className="absolute inset-0 z-10 pointer-events-none flex items-center justify-center px-6">
               <div
                  className="relative w-full max-w-[340px] h-[200px] sm:h-[215px]"
                  style={{
                     borderRadius: '16px',
                     boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.52)'
                  }}
               >
                  {/* Subtle hairline frame */}
                  <div className="absolute inset-0 rounded-2xl border border-white/15" />

                  {/* Crisp 2px L-shaped optical corners */}
                  <div className={`absolute -top-[1px] -left-[1px] w-7 h-7 border-t-[2.5px] border-l-[2.5px] rounded-tl-2xl transition-colors duration-150 ${cornerColor}`} />
                  <div className={`absolute -top-[1px] -right-[1px] w-7 h-7 border-t-[2.5px] border-r-[2.5px] rounded-tr-2xl transition-colors duration-150 ${cornerColor}`} />
                  <div className={`absolute -bottom-[1px] -left-[1px] w-7 h-7 border-b-[2.5px] border-l-[2.5px] rounded-bl-2xl transition-colors duration-150 ${cornerColor}`} />
                  <div className={`absolute -bottom-[1px] -right-[1px] w-7 h-7 border-b-[2.5px] border-r-[2.5px] rounded-br-2xl transition-colors duration-150 ${cornerColor}`} />

                  {/* Thin, restrained scan beam */}
                  {(!isProcessing || isContinuousScan) && !isPaused && (
                     <div
                        className={`absolute left-4 right-4 h-[1.5px] bg-gradient-to-r from-transparent via-rose-400 to-transparent animate-scan-line ${
                           scanSpeed === 'TURBO'
                              ? 'duration-700'
                              : scanSpeed === 'FAST'
                                 ? 'duration-1000'
                                 : scanSpeed === 'SLOW'
                                    ? 'duration-[3000ms]'
                                    : 'duration-[2000ms]'
                        }`}
                     />
                  )}
               </div>
            </div>
         )}

         {/* Continuous Mode Recent Scans */}
         {isContinuousScan && recentScans.length > 0 && (
            <div className="absolute bottom-20 left-0 right-0 z-30 px-4 flex flex-col gap-1.5 pointer-events-none">
               {recentScans.slice(0, 4).map((scan) => (
                  <div
                     key={scan.id}
                     className="bg-black/65 backdrop-blur-md rounded-lg px-3 py-2 flex items-center justify-between border border-white/10"
                  >
                     <div className="flex items-center gap-2.5 overflow-hidden">
                        {scan.status === 'success' && <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />}
                        {scan.status === 'error' && <XCircle size={16} className="text-rose-400 shrink-0" />}
                        {scan.status === 'loading' && <Loader2 size={16} className="text-sky-400 animate-spin shrink-0" />}
                        <span className="font-mono font-medium text-white text-xs truncate">{scan.code}</span>
                     </div>
                     <span
                        className={`text-[10px] font-mono font-medium px-1.5 py-0.5 rounded shrink-0 ${
                           scan.status === 'success'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : scan.status === 'error'
                                 ? 'bg-rose-500/20 text-rose-300'
                                 : 'bg-sky-500/20 text-sky-300'
                        }`}
                     >
                        {scan.status === 'success' ? 'OK' : scan.status === 'error' ? 'ERR' : '...'}
                     </span>
                  </div>
               ))}
            </div>
         )}

         {/* Bottom Floating Status Hint */}
         <div
            className="absolute bottom-0 left-0 right-0 z-20 bg-gradient-to-t from-black/80 via-black/35 to-transparent pt-12 px-6 flex flex-col items-center justify-end pointer-events-none"
            style={{ paddingBottom: 'max(24px, env(safe-area-inset-bottom))' }}
         >
            {isPaused ? (
               <div className="flex flex-col items-center text-center gap-0.5">
                  <p className="text-amber-300 text-xs font-medium">Scanner dijeda, menunggu konfirmasi</p>
                  <span className="text-[11px] text-neutral-400">Konfirmasi peringatan untuk melanjutkan</span>
               </div>
            ) : isProcessing && !isContinuousScan ? (
               <div className="flex items-center gap-2 text-white text-xs font-medium">
                  <Loader2 size={15} className="animate-spin" />
                  <span>Memproses barcode...</span>
               </div>
            ) : (
               <div className="flex flex-col items-center gap-1">
                  <p className="text-white/80 text-xs font-medium">
                     {isContinuousScan ? 'Mode continuous aktif' : 'Arahkan barcode ke dalam bingkai'}
                  </p>
                  {isContinuousScan && (
                     <span className="text-[11px] font-mono text-white/55">
                        Speed: {scanSpeed}
                     </span>
                  )}
               </div>
            )}
         </div>

         <style>{`
            #${readerId} > div:not(:first-child) { display: none !important; }
            #${readerId} img { display: none !important; }
            #${readerId}__scan_region { border: none !important; }
            #${readerId}__scan_region > br,
            #${readerId}__scan_region > img { display: none !important; }
            #${readerId}__dashboard_section,
            #${readerId}__dashboard_section_csr { display: none !important; }
            #${readerId} video {
               object-fit: cover !important;
               width: 100% !important;
               height: 100% !important;
            }
            #qr-shaded-region,
            [id*="qr-shaded"] {
               display: none !important;
               border: none !important;
            }
         `}</style>
      </div>
   );

   return typeof document !== 'undefined'
      ? createPortal(modalContent, document.body)
      : modalContent;
};
