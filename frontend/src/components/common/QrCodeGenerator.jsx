import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { QrCode, RefreshCw, Clock, Copy, Check, ShieldCheck, Loader2, AlertCircle } from 'lucide-react';
import { apiClient } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';

export const QrCodeGenerator = ({ onClose }) => {
  const { user } = useAuth();
  const { showToast } = useNotification();

  const [qrDataUrl, setQrDataUrl] = useState('');
  const [tokenData, setTokenData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(15 * 60);

  const generateCode = async () => {
    try {
      setLoading(true);
      console.log('[QR_GEN] Step 1: calling apiClient...');
      const res = await apiClient('/caregivers/qr-invite', {
        method: 'POST',
        body: JSON.stringify({ expiresInMinutes: 15 }),
      });

      const invite = res.data;
      console.log('[QR_GEN] Step 2: invite received:', invite);
      setTokenData(invite);

      // Render high-res QR code image
      console.log('[QR_GEN] Step 3: generating dataUrl...');
      const dataUrl = await QRCode.toDataURL(invite.qrPayload, {
        width: 320,
        margin: 2,
        color: {
          dark: '#172554',
          light: '#FFFFFF'
        },
        errorCorrectionLevel: 'M'
      });
      console.log('[QR_GEN] Step 4: dataUrl ready, len =', dataUrl?.length);

      setQrDataUrl(dataUrl);
      setSecondsRemaining(15 * 60);
    } catch (err) {
      console.error('[QR_GEN ERROR]:', err);
      showToast('Error generating QR invite: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    generateCode();
  }, []);

  // Countdown timer
  useEffect(() => {
    if (secondsRemaining <= 0) return;
    const interval = setInterval(() => {
      setSecondsRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [secondsRemaining]);

  const minutes = Math.floor(secondsRemaining / 60);
  const seconds = secondsRemaining % 60;
  const timeFormatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  const isExpired = secondsRemaining === 0;

  const handleCopyToken = () => {
    if (!tokenData?.token) return;
    navigator.clipboard.writeText(tokenData.token);
    setCopied(true);
    showToast('Invite code copied to clipboard!', 'success');
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="space-y-4 text-center">
      <div className="space-y-1">
        <h3 className="font-extrabold text-base text-[#172554]">
          Caregiver Connect QR Code
        </h3>
        <p className="text-xs text-slate-500 leading-relaxed">
          Ask your family member or caregiver to scan this code from their CareSync app to connect.
        </p>
      </div>

      {/* QR Code Container */}
      <div className="relative mx-auto w-64 h-64 sm:w-72 sm:h-72 bg-white rounded-3xl p-3 border-2 border-blue-100 shadow-md flex items-center justify-center">
        {loading ? (
          <div className="flex flex-col items-center gap-2 text-slate-400">
            <Loader2 className="w-8 h-8 animate-spin text-[#2563EB]" />
            <span className="text-xs font-semibold">Generating secure code...</span>
          </div>
        ) : isExpired ? (
          <div className="flex flex-col items-center gap-3 p-4">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
              <Clock className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h4 className="font-bold text-sm text-slate-800">QR Code Expired</h4>
              <p className="text-xs text-slate-500">For security, invite codes expire after 15 minutes.</p>
            </div>
            <button
              onClick={generateCode}
              className="px-4 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-bold hover:bg-blue-700 transition-colors flex items-center gap-1.5 shadow-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Generate New Code
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <img
              src={qrDataUrl}
              alt="Caregiver Connection QR Code"
              className="w-full h-full object-contain rounded-2xl"
            />
          </div>
        )}
      </div>

      {/* Countdown & Security badge */}
      {!loading && !isExpired && (
        <div className="flex items-center justify-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-blue-50 text-[#2563EB] font-bold border border-blue-100">
            <Clock className="w-3.5 h-3.5" />
            Expires in {timeFormatted}
          </span>
          <button
            onClick={generateCode}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            title="Refresh QR Code"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Manual Code Fallback */}
      {tokenData && (
        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-left text-xs space-y-1.5">
          <span className="font-bold text-slate-500 text-[10px] uppercase tracking-wider">
            Or share manual invite token:
          </span>
          <div className="flex items-center justify-between gap-2">
            <code className="font-mono font-bold text-[#172554] bg-white px-2 py-1 rounded-lg border border-slate-200 flex-1 truncate">
              {tokenData.token}
            </code>
            <button
              onClick={handleCopyToken}
              className="px-3 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 font-bold text-[#2563EB] text-xs flex items-center gap-1 transition-colors shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default QrCodeGenerator;

