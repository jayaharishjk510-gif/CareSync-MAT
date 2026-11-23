import React, { useState } from 'react';
import {
  Download,
  X,
  Share,
  PlusSquare,
  Monitor,
  Smartphone,
  CheckCircle2,
  ExternalLink
} from 'lucide-react';
import { usePwaInstall } from '../../context/PwaInstallContext';

export const PwaInstallModal = () => {
  const { showInstallModal, setShowInstallModal, isIOS, isInstalled } = usePwaInstall();
  const [activeTab, setActiveTab] = useState(isIOS ? 'ios' : 'chrome');

  if (!showInstallModal) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
      <div
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[90vh] animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 pb-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-[#172554]">
                Install CareSync App
              </h3>
              <p className="text-xs text-slate-500">
                Install as a standalone app for quick home screen access
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowInstallModal(false)}
            className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Platform Selector Tabs */}
        <div className="flex border-b border-slate-100 px-5 pt-2 bg-slate-50/50 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('chrome')}
            className={`pb-2.5 px-3 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'chrome'
                ? 'border-[#2563EB] text-[#2563EB]'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>Chrome / Edge</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('android')}
            className={`pb-2.5 px-3 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'android'
                ? 'border-[#2563EB] text-[#2563EB]'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Android</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ios')}
            className={`pb-2.5 px-3 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'ios'
                ? 'border-[#2563EB] text-[#2563EB]'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Share className="w-3.5 h-3.5" />
            <span>iOS (Safari)</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-4 overflow-y-auto text-xs text-slate-600">
          {activeTab === 'chrome' && (
            <div className="space-y-3">
              <p className="text-slate-700 font-semibold">
                To install on Google Chrome or Microsoft Edge on your computer:
              </p>
              <div className="space-y-2.5">
                <div className="flex items-start gap-3 p-3 rounded-2xl bg-blue-50/40 border border-blue-100">
                  <span className="w-5 h-5 rounded-full bg-[#2563EB] text-white flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                    1
                  </span>
                  <div>
                    <span className="font-bold text-slate-800">Look in the address bar</span>
                    <p className="text-slate-500 mt-0.5 text-[11px]">
                      Click the <strong className="text-slate-700">Install icon</strong> (computer monitor with down arrow) on the right side of the URL bar.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                    2
                  </span>
                  <div>
                    <span className="font-bold text-slate-800">Or use the browser menu</span>
                    <p className="text-slate-500 mt-0.5 text-[11px]">
                      Click the three dots (<strong className="text-slate-700">⋮</strong> or <strong className="text-slate-700">…</strong>) in top right &gt; <strong className="text-slate-700">Cast, save and share</strong> &gt; <strong className="text-slate-700">Install CareSync</strong>.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                    3
                  </span>
                  <div>
                    <span className="font-bold text-slate-800">Confirm installation</span>
                    <p className="text-slate-500 mt-0.5 text-[11px]">
                      Click <strong className="text-slate-700">Install</strong> in the browser prompt.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'android' && (
            <div className="space-y-3">
              <p className="text-slate-700 font-semibold">
                To install on your Android device:
              </p>
              <div className="space-y-2.5">
                <div className="flex items-start gap-3 p-3 rounded-2xl bg-blue-50/40 border border-blue-100">
                  <span className="w-5 h-5 rounded-full bg-[#2563EB] text-white flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                    1
                  </span>
                  <div>
                    <span className="font-bold text-slate-800">Open Chrome Menu</span>
                    <p className="text-slate-500 mt-0.5 text-[11px]">
                      Tap the three dots (<strong className="text-slate-700">⋮</strong>) at the top right of Chrome.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                    2
                  </span>
                  <div>
                    <span className="font-bold text-slate-800">Select Install</span>
                    <p className="text-slate-500 mt-0.5 text-[11px]">
                      Tap <strong className="text-slate-700">Install app</strong> or <strong className="text-slate-700">Add to Home screen</strong>.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                    3
                  </span>
                  <div>
                    <span className="font-bold text-slate-800">Confirm</span>
                    <p className="text-slate-500 mt-0.5 text-[11px]">
                      Follow the on-screen instructions to add CareSync to your home screen.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'ios' && (
            <div className="space-y-3">
              <p className="text-slate-700 font-semibold">
                To install on your iPhone or iPad:
              </p>
              <div className="space-y-2.5">
                <div className="flex items-start gap-3 p-3 rounded-2xl bg-blue-50/40 border border-blue-100">
                  <span className="w-5 h-5 rounded-full bg-[#2563EB] text-white flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                    1
                  </span>
                  <div>
                    <span className="font-bold text-slate-800">Tap the Share button</span>
                    <p className="text-slate-500 mt-0.5 text-[11px]">
                      Tap the <strong className="text-slate-700">Share</strong> icon (<Share className="w-3.5 h-3.5 inline text-[#2563EB]" /> box with upward arrow) at the bottom toolbar of Safari.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                    2
                  </span>
                  <div>
                    <span className="font-bold text-slate-800">Add to Home Screen</span>
                    <p className="text-slate-500 mt-0.5 text-[11px]">
                      Scroll down the share menu and select <strong className="text-slate-700">Add to Home Screen</strong> (<PlusSquare className="w-3.5 h-3.5 inline text-slate-700" />).
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                    3
                  </span>
                  <div>
                    <span className="font-bold text-slate-800">Tap Add</span>
                    <p className="text-slate-500 mt-0.5 text-[11px]">
                      Tap <strong className="text-slate-700">Add</strong> in the top right corner. CareSync will appear on your home screen!
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end">
          <button
            type="button"
            onClick={() => setShowInstallModal(false)}
            className="px-5 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-all"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};
