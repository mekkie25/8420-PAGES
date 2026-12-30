import React, { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-1 sm:gap-1.5 min-h-[36px] sm:min-h-[40px] px-2 sm:px-3.5 py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-[#EEF5F0] border border-[#1B5E3F]/30 text-[#1B5E3F] hover:bg-[#DFECE3] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        title="Save 8420 Pages to your phone or computer home screen"
      >
        <Download size={14} className="shrink-0" />
        <span className="sm:hidden">Install</span>
        <span className="hidden sm:inline">Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1 sm:gap-1.5 min-h-[36px] sm:min-h-[40px] px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-[#EEF5F0] border border-[#1B5E3F]/30 text-[#1B5E3F] hover:bg-[#DFECE3] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="Save 8420 Pages to your iPhone or iPad Home Screen"
        >
          <Smartphone size={14} className="shrink-0" />
          <span className="sm:hidden">Save</span>
          <span className="hidden sm:inline">Save App</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="bg-white w-full max-w-sm rounded-2xl border border-[#E5E3DC] shadow-xl p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#181A1B]">
                    Save 8420 Pages to Home Screen
                  </h3>
                  <p className="text-xs text-[#5E6266] mt-0.5">
                    Open 8420 Pages in one tap without remembering the web address.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1.5 rounded-lg text-[#5E6266] hover:bg-[#F3F2EE] cursor-pointer"
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              <ol className="space-y-2.5 text-sm text-[#35383B]">
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-lg bg-[#EEF5F0] text-[#1B5E3F] font-bold text-xs flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    Tap the <strong className="inline-flex items-center gap-1"><Share size={13} /> Share</strong> button in your Safari toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-lg bg-[#EEF5F0] text-[#1B5E3F] font-bold text-xs flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-lg bg-[#EEF5F0] text-[#1B5E3F] font-bold text-xs flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span>
                    Tap <strong>Add</strong> — the green <strong>8420 Pages</strong> icon will appear on your screen.
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-[#B45309] px-3.5 py-2 text-xs font-semibold text-white shadow-lg border border-amber-400/40">
      <WifiOff size={14} className="shrink-0" />
      <span>Offline Mode — Viewing cached 8420 Pages data.</span>
    </div>
  );
};
