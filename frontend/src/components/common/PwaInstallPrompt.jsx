import React, { useState, useEffect } from 'react';
import { Download, WifiOff, Wifi, X, Smartphone } from 'lucide-react';

export const PwaInstallPrompt = () => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [showBackOnline, setShowBackOnline] = useState(false);

  useEffect(() => {
    // 1. Capture beforeinstallprompt event
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      // Only show if user hasn't explicitly dismissed it this session
      const dismissed = sessionStorage.getItem('caresync_pwa_dismissed');
      if (!dismissed) {
        setShowInstallBanner(true);
      }
    };

    // 2. Capture appinstalled event
    const handleAppInstalled = () => {
      setShowInstallBanner(false);
      setDeferredPrompt(null);
      console.log('[PWA] CareSync was installed successfully.');
    };

    // 3. Online/offline detection
    const handleOnline = () => {
      setIsOffline(false);
      setShowBackOnline(true);
      setTimeout(() => setShowBackOnline(false), 4000);
    };

    const handleOffline = () => {
      setIsOffline(true);
      setShowBackOnline(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    console.log(`[PWA] Install prompt outcome: ${outcome}`);

    if (outcome === 'accepted') {
      setShowInstallBanner(false);
    }
    setDeferredPrompt(null);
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
          <span>You are offline. CareSync is operating in offline mode using cached medication schedules.</span>
        </div>
      )}

      {/* Back Online Toast */}
      {showBackOnline && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 bg-emerald-600 text-white px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 shadow-lg animate-fade-in">
          <Wifi className="w-4 h-4" />
          <span>Back online! Syncing latest dose data...</span>
        </div>
      )}

      {/* Install PWA Prompt Banner */}
      {showInstallBanner && (
        <div className="fixed bottom-5 left-4 right-4 sm:left-auto sm:right-6 sm:w-96 z-50 bg-white rounded-2xl shadow-2xl border border-slate-100 p-4 transition-all duration-300 animate-slide-up">
          <div className="flex items-start gap-3">
            <img
              src="/logo-emblem.png"
              alt="CareSync"
              className="w-10 h-10 rounded-xl object-contain border border-blue-100 bg-white p-0.5 shrink-0 shadow-sm"
            />

            <div className="flex-1 min-w-0">
              <h4 className="font-bold text-sm text-[#172554] leading-snug">
                Install CareSync App
              </h4>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                Add to your home screen or desktop for instant one-tap access and offline tracking.
              </p>

              <div className="mt-3 flex items-center gap-2">
                <button
                  onClick={handleInstallClick}
                  className="px-3.5 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition-all shadow-sm flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Install App
                </button>
                <button
                  onClick={handleDismiss}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold"
                >
                  Not Now
                </button>
              </div>
            </div>

            <button
              onClick={handleDismiss}
              className="text-slate-400 hover:text-slate-600 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};

