import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const PwaInstallContext = createContext(null);

export const PwaInstallProvider = ({ children }) => {
  const [deferredPrompt, setDeferredPrompt] = useState(
    typeof window !== 'undefined' ? window.__caresync_deferred_prompt || null : null
  );
  const [isInstalled, setIsInstalled] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);

  // Detect iOS environment (Safari on iOS doesn't support beforeinstallprompt)
  const isIOS =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !window.MSStream;

  // Check standalone display mode
  const checkInstalledState = useCallback(() => {
    if (typeof window === 'undefined') return false;
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true ||
      document.referrer.includes('android-app://');
    setIsInstalled(isStandalone);
    return isStandalone;
  }, []);

  useEffect(() => {
    checkInstalledState();

    // Check if early listener in index.html already caught the event
    if (window.__caresync_deferred_prompt) {
      setDeferredPrompt(window.__caresync_deferred_prompt);
    }

    // 1. Capture beforeinstallprompt event
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      window.__caresync_deferred_prompt = e;
      setDeferredPrompt(e);
      console.log('[PWA] beforeinstallprompt event captured and ready.');
    };

    // 2. Custom event dispatched from index.html if captured before React mounted
    const handleCustomInstallable = (e) => {
      if (e.detail) {
        setDeferredPrompt(e.detail);
      } else if (window.__caresync_deferred_prompt) {
        setDeferredPrompt(window.__caresync_deferred_prompt);
      }
    };

    // 3. Capture appinstalled event
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      window.__caresync_deferred_prompt = null;
      setShowInstallModal(false);
      console.log('[PWA] CareSync was installed successfully.');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('caresync-pwa-installable', handleCustomInstallable);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('caresync-pwa-installable', handleCustomInstallable);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [checkInstalledState]);

  /**
   * Prompts the user to install the PWA.
   * If native beforeinstallprompt is ready, calls prompt().
   * Otherwise opens the interactive platform-specific installation guide modal.
   */
  const promptInstall = useCallback(async () => {
    const promptEvent = deferredPrompt || window.__caresync_deferred_prompt;

    if (promptEvent && typeof promptEvent.prompt === 'function') {
      try {
        promptEvent.prompt();
        const { outcome } = await promptEvent.userChoice;
        console.log(`[PWA] Native prompt outcome: ${outcome}`);
        if (outcome === 'accepted') {
          setDeferredPrompt(null);
          window.__caresync_deferred_prompt = null;
        }
        return { success: outcome === 'accepted', method: 'native' };
      } catch (err) {
        console.warn('[PWA] Error invoking native prompt, opening guide:', err);
      }
    }

    // Fallback: Show interactive step-by-step install guide modal
    setShowInstallModal(true);
    return { success: true, method: 'guide' };
  }, [deferredPrompt]);

  return (
    <PwaInstallContext.Provider
      value={{
        isInstalled,
        isIOS,
        deferredPrompt,
        showInstallModal,
        setShowInstallModal,
        promptInstall,
        checkInstalledState,
      }}
    >
      {children}
    </PwaInstallContext.Provider>
  );
};

export const usePwaInstall = () => {
  const context = useContext(PwaInstallContext);
  if (!context) {
    throw new Error('usePwaInstall must be used within a PwaInstallProvider');
  }
  return context;
};
