import React, { useState, useEffect, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, AlertCircle, CheckCircle2, Loader2, RefreshCw, KeyRound, ArrowRight } from 'lucide-react';
import { apiClient } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';

export const QrCodeScanner = ({ onLinked, onClose }) => {
  const { user } = useAuth();
  const { showToast } = useNotification();

  const [cameraPermissionError, setCameraPermissionError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [processing, setProcessing] = useState(false);
  const [manualToken, setManualToken] = useState('');
  const [activeTab, setActiveTab] = useState('camera'); // 'camera' or 'manual'

  const scannerRef = useRef(null);
  const scannerInstanceRef = useRef(null);
  const isProcessingRef = useRef(false);

  const processQrData = async (decodedText) => {
    if (isProcessingRef.current) return;
    isProcessingRef.current = true;
    setProcessing(true);
    setErrorMessage('');

    // Immediately stop camera scanner synchronously to prevent duplicate frame triggers
    if (scannerInstanceRef.current) {
      try {
        await scannerInstanceRef.current.stop();
      } catch (_) {}
    }

    try {
      // 1. Try JSON payload
      let payload;
      try {
        payload = JSON.parse(decodedText);
      } catch {
        // If plain text token was entered or scanned
        payload = {
          type: 'caresync_invite',
          token: decodedText.trim(),
          patientId: null
        };
      }

      const res = await apiClient('/caregivers/qr-link', {
        method: 'POST',
        body: JSON.stringify({ qrPayload: payload }),
      });

      showToast('Successfully linked to patient!', 'success');
      onLinked?.(res.data);
    } catch (err) {
      isProcessingRef.current = false;
      setProcessing(false);
      setErrorMessage(err.message || 'Failed to link via QR code.');
      showToast(err.message || 'Linking failed', 'error');
      // Re-initialize camera scanner if still on camera tab so user can retry
      if (activeTab === 'camera') {
        setTimeout(() => startScanner(), 500);
      }
    }
  };

  const startScanner = async () => {
    setCameraPermissionError(false);
    setErrorMessage('');

    const scannerElementId = 'qr-reader-container';
    const scannerEl = document.getElementById(scannerElementId);
    if (!scannerEl) return;

    try {
      if (scannerInstanceRef.current) {
        try {
          await scannerInstanceRef.current.stop();
        } catch {}
      }

      const html5QrCode = new Html5Qrcode(scannerElementId);
      scannerInstanceRef.current = html5QrCode;

      const config = {
        fps: 10,
        qrbox: { width: 240, height: 240 },
        aspectRatio: 1.0
      };

      await html5QrCode.start(
        { facingMode: 'environment' },
        config,
        async (decodedText) => {
          await processQrData(decodedText);
        },
        (scanError) => {
          // ignore frame scan errors
        }
      );
    } catch (err) {
      console.warn('[QR Scanner Init Note]:', err);
      const isPermissionDenied =
        err?.name === 'NotAllowedError' ||
        err?.message?.includes('Permission') ||
        err?.message?.includes('denied');

      if (isPermissionDenied) {
        setCameraPermissionError(true);
      }
      setActiveTab('manual');
    }
  };

  useEffect(() => {
    if (activeTab === 'camera') {
      startScanner();
    } else {
      if (scannerInstanceRef.current?.isScanning) {
        scannerInstanceRef.current.stop().catch(() => {});
      }
    }

    return () => {
      if (scannerInstanceRef.current?.isScanning) {
        scannerInstanceRef.current.stop().catch(() => {});
      }
    };
  }, [activeTab]);

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!manualToken.trim()) return;
    await processQrData(manualToken.trim());
  };

  return (
    <div className="space-y-4">
      {/* Tab Switcher */}
      <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-2xl">
        <button
          type="button"
          onClick={() => setActiveTab('camera')}
          className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
            activeTab === 'camera'
              ? 'bg-white text-[#2563EB] shadow-xs'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          Camera Scanner
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('manual')}
          className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
            activeTab === 'manual'
              ? 'bg-white text-[#2563EB] shadow-xs'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          Enter Code Manually
        </button>
      </div>

      {errorMessage && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Camera View */}
      {activeTab === 'camera' && (
        <div className="space-y-3">
          {cameraPermissionError ? (
            <div className="p-6 rounded-3xl bg-amber-50 border border-amber-200 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                <Camera className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h4 className="font-bold text-sm text-amber-900">Camera Access Denied</h4>
                <p className="text-xs text-amber-800/90 leading-relaxed">
                  Please allow camera access in your browser or device settings to scan QR codes, or switch to manual code entry.
                </p>
              </div>
              <div className="flex gap-2 justify-center pt-1">
                <button
                  type="button"
                  onClick={startScanner}
                  className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 transition-colors"
                >
                  Retry Camera
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('manual')}
                  className="px-4 py-2 rounded-xl bg-white border border-amber-300 text-amber-800 text-xs font-bold"
                >
                  Enter Code Manually
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2 text-center">
              <div className="relative mx-auto w-full max-w-xs h-72 rounded-3xl overflow-hidden border-2 border-blue-200 bg-slate-900 flex items-center justify-center">
                <div id="qr-reader-container" className="w-full h-full" />
                {processing && (
                  <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex flex-col items-center justify-center text-white gap-2 z-20">
                    <Loader2 className="w-8 h-8 animate-spin text-[#2563EB]" />
                    <span className="text-xs font-bold">Verifying patient invitation...</span>
                  </div>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Point your camera at the Patient's QR code. Scanning will happen automatically.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Manual Input View */}
      {activeTab === 'manual' && (
        <form onSubmit={handleManualSubmit} className="space-y-3 pt-1">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Enter Patient Invite Token
            </label>
            <input
              type="text"
              required
              value={manualToken}
              onChange={(e) => setManualToken(e.target.value)}
              placeholder="e.g. cs_abc123xyz"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2563EB] text-slate-800"
            />
          </div>

          <button
            type="submit"
            disabled={processing || !manualToken.trim()}
            className="w-full py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-xs transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {processing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                Connect to Patient
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      )}
    </div>
  );
};

export default QrCodeScanner;

