import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  MessageCircle,
  QrCode,
  Share2,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface ShareAppModalProps {
  onClose: () => void;
}

export const ShareAppModal: React.FC<ShareAppModalProps> = ({ onClose }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const shareUrl =
    typeof window !== 'undefined' ? window.location.origin : '';

  useEffect(() => {
    if (!shareUrl) return;
    let cancelled = false;
    QRCode.toDataURL(shareUrl, {
      width: 320,
      margin: 2,
      color: {
        dark: '#181A1B',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (!cancelled) {
          setQrDataUrl(url);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [shareUrl]);

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleNativeShare = async () => {
    if (!shareUrl || !navigator.share) return;
    try {
      await navigator.share({
        title: '8420 Pages — Postmasburg Local Directory',
        text: 'Find trusted plumbers, electricians, bakers, mechanics, and Buy & Sell listings in Postmasburg (8420):',
        url: shareUrl,
      });
    } catch {
      // User cancelled native share sheet
    }
  };

  const handleDownloadPoster = async () => {
    if (!qrDataUrl) return;
    const canvas = document.createElement('canvas');
    const width = 720;
    const height = 920;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background card
    ctx.fillStyle = '#F9F9F7';
    ctx.fillRect(0, 0, width, height);

    // Top brand header
    ctx.fillStyle = '#1B5E3F';
    ctx.fillRect(0, 0, width, 210);

    // Gold accent stripe
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, 210, width, 12);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 74px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('8420 PAGES', width / 2, 112);

    ctx.font = 'bold 26px sans-serif';
    ctx.fillStyle = '#E5F2EA';
    ctx.fillText('POSTMASBURG LOCAL DIRECTORY & BUY & SELL', width / 2, 164);

    // QR frame
    const qrImg = new Image();
    qrImg.onload = () => {
      const boxSize = 430;
      const boxX = (width - boxSize) / 2;
      const boxY = 265;

      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#E5E3DC';
      ctx.lineWidth = 4;
      ctx.fillRect(boxX, boxY, boxSize, boxSize);
      ctx.strokeRect(boxX, boxY, boxSize, boxSize);

      ctx.drawImage(qrImg, boxX + 25, boxY + 25, boxSize - 50, boxSize - 50);

      ctx.fillStyle = '#181A1B';
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText('Scan with your phone camera', width / 2, 755);

      ctx.fillStyle = '#5E6266';
      ctx.font = '22px sans-serif';
      ctx.fillText(
        'Save to your Home Screen for 1-tap access anytime',
        width / 2,
        800
      );

      ctx.fillStyle = '#1B5E3F';
      ctx.font = 'bold 18px monospace';
      const displayUrl =
        shareUrl.length > 52 ? `${shareUrl.slice(0, 49)}...` : shareUrl;
      ctx.fillText(displayUrl, width / 2, 865);

      const link = document.createElement('a');
      link.download = '8420-pages-qr-poster.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    qrImg.src = qrDataUrl;
  };

  const whatsappText = encodeURIComponent(
    `Save 8420 Pages — Postmasburg's local services & Buy & Sell directory on your phone: ${shareUrl}`
  );
  const whatsappUrl = `https://wa.me/?text=${whatsappText}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-md rounded-2xl border border-[#E5E3DC] shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#1B5E3F] text-white px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <QrCode size={20} className="text-[#F59E0B] shrink-0" />
            <div>
              <h2 className="font-display text-lg font-bold leading-tight">
                Save &amp; Share 8420 Pages
              </h2>
              <p className="text-xs text-white/80">
                No domain needed — share via WhatsApp, QR code, or Home Screen.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close share modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* QR Code Card */}
          <div className="bg-[#F9F9F7] border border-[#E5E3DC] rounded-2xl p-4 flex flex-col items-center text-center gap-3">
            {qrDataUrl ? (
              <div className="bg-white p-3 rounded-xl border border-[#E5E3DC] shadow-xs">
                <img
                  src={qrDataUrl}
                  alt="8420 Pages QR Code"
                  className="w-44 h-44 object-contain"
                />
              </div>
            ) : (
              <div className="w-44 h-44 rounded-xl bg-white border border-[#E5E3DC] flex items-center justify-center text-xs text-[#6B7075]">
                Generating QR...
              </div>
            )}
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#181A1B]">
                Scan to open 8420 Pages immediately
              </p>
              <p className="text-[11px] font-mono text-[#5E6266] break-all px-2">
                {shareUrl}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadPoster}
              disabled={!qrDataUrl}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D4D0C5] bg-white hover:border-[#181A1B] text-xs font-semibold text-[#181A1B] transition-colors cursor-pointer disabled:opacity-50"
            >
              <Download size={14} />
              <span>Download Printable QR Poster (PNG)</span>
            </button>
          </div>

          {/* Copy + WhatsApp Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-[#D4D0C5] hover:border-[#181A1B] bg-white text-[#181A1B] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check size={15} className="text-[#1B5E3F]" />
                  <span className="text-[#1B5E3F]">Link Copied!</span>
                </>
              ) : (
                <>
                  <Copy size={15} />
                  <span>Copy App Link</span>
                </>
              )}
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle size={15} />
              <span>Share on WhatsApp</span>
            </a>
          </div>

          {typeof navigator !== 'undefined' && 'share' in navigator && (
            <button
              type="button"
              onClick={handleNativeShare}
              className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-[#F3F2EE] hover:bg-[#E8E6DF] text-[#181A1B] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Share2 size={15} />
              <span>Share via Phone Apps</span>
            </button>
          )}

          {/* Home Screen Shortcut Section */}
          <div className="rounded-xl bg-[#EEF5F0] border border-[#1B5E3F]/20 p-4 space-y-2">
            <div className="flex items-center gap-2 text-[#1B5E3F] font-semibold text-xs">
              <Smartphone size={15} />
              <span>Save as an App Icon (Never Type the Link Again)</span>
            </div>
            {isInstalled ? (
              <p className="text-xs text-[#35383B]">
                8420 Pages is already installed on your device.
              </p>
            ) : isInstallable ? (
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-[#35383B]">
                  Add the green <strong>8420 Pages</strong> icon straight to your Home Screen.
                </p>
                <button
                  type="button"
                  onClick={install}
                  className="px-3 py-1.5 rounded-lg bg-[#1B5E3F] hover:bg-[#154A31] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Install Now
                </button>
              </div>
            ) : isIOS ? (
              <p className="text-xs text-[#35383B] leading-relaxed">
                On iPhone/iPad Safari: tap the <strong>Share</strong> icon at the bottom, then choose{' '}
                <strong>Add to Home Screen</strong>.
              </p>
            ) : (
              <p className="text-xs text-[#35383B] leading-relaxed">
                In Chrome or Edge: open the browser menu (<strong>⋮</strong>) and tap{' '}
                <strong>Add to Home screen</strong> or <strong>Install app</strong> so{' '}
                <strong>8420 Pages</strong> sits right on your screen.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
