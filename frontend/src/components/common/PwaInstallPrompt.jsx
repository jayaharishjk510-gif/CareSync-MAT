import React, { useState, useEffect } from 'react';
import { Download, WifiOff, Wifi, X, Smartphone } from 'lucide-react';
import { usePwaInstall } from '../../context/PwaInstallContext';
import { PwaInstallModal } from './PwaInstallModal';

export const PwaInstallPrompt = () => {
  const { isInstalled, isIOS, deferredPrompt, promptInstall } = usePwaInstall();
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [showBackOnline, setShowBackOnline] = useState(false);

  useEffect(() => {
    // 1. Online / Offline network status listeners
    const handleOnline = () => {
      setIsOffline(false);
      setShowBackOnline(true);
      setTimeout(() => setShowBackOnline(false), 4000);
    };

    const handleOffline = () => {
      setIsOffline(true);
      setShowBackOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // 2. Decide if install banner should show
    // Do not show if already running in standalone installed app
    if (!isInstalled) {
      const dismissed = sessionStorage.getItem('caresync_pwa_dismissed');
      if (!dismissed) {
        // If deferredPrompt is available, or mobile environment (including iOS)
        if (deferredPrompt || isIOS) {
          setShowInstallBanner(true);
        }
      }
    } else {
      setShowInstallBanner(false);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [isInstalled, deferredPrompt, isIOS]);

  const handleInstallClick = async () => {
    await promptInstall();
  };

  const handleDismiss = () => {
    setShowInstallBanner(false);
    sessionStorage.setItem('caresync_pwa_dismissed', 'true');
  };

  return (
    <>
      {/* Offline Status Top Bar */}
      {isOffline && (
        <div className="fixed top-0 left-0 right-0 z-50 bg-amber-500 text-slate-950 px-4 py-2 text-xs font-bold flex items-center justify-center gap-2 shadow-md animate-fade-in">
          <WifiOff className="w-4 h-4" />
          <span>You are offline. CareSync is operating in offline mode using cached schedules.</span>
        </div>
      )}

      {/* Back Online Toast */}
      {showBackOnline && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 bg-emerald-600 text-white px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 shadow-lg animate-fade-in">
          <Wifi className="w-4 h-4" />
          <span>Back online! Syncing latest medication schedules...</span>
        </div>
      )}

      {/* Install PWA Prompt Banner */}
      {!isInstalled && showInstallBanner && (
        <div className="fixed bottom-20 sm:bottom-6 left-4 right-4 sm:left-auto sm:right-6 sm:w-96 z-40 bg-white rounded-3xl shadow-2xl border border-blue-100 p-4 transition-all duration-300 animate-slide-up">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>

            <div className="flex-1 min-w-0">
              <h4 className="font-extrabold text-sm text-[#172554] leading-snug">
                Install CareSync App
              </h4>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                Add to your home screen or desktop for fast one-tap access and offline tracking.
              </p>

              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="px-3.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 active:scale-95"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Install App</span>
                </button>
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold"
                >
                  Not Now
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDismiss}
              className="text-slate-400 hover:text-slate-600 p-1"
              aria-label="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Interactive Platform Install Guide Modal */}
      <PwaInstallModal />
    </>
  );
};
