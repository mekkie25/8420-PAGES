import React, { useEffect, useState } from 'react';

interface IntroBookSplashProps {
  onComplete: () => void;
}

const INTRO_SESSION_KEY = '8420_intro_played_session_v1';

// Fallback in case sessionStorage is unavailable (e.g., restricted private mode).
let introHasPlayedMemoryFallback = false;

function isPaymentReturnUrl(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.has('payment') || params.has('reference') || params.has('trxref');
  } catch {
    return false;
  }
}

export function shouldPlayIntroSplash(): boolean {
  if (isPaymentReturnUrl()) return false;
  if (introHasPlayedMemoryFallback) return false;
  try {
    return window.sessionStorage.getItem(INTRO_SESSION_KEY) !== '1';
  } catch {
    return true;
  }
}

export function markIntroSplashPlayed(): void {
  introHasPlayedMemoryFallback = true;
  try {
    window.sessionStorage.setItem(INTRO_SESSION_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

export const IntroBookSplash: React.FC<IntroBookSplashProps> = ({ onComplete }) => {
  const [stage, setStage] = useState<'opening' | 'flipping' | 'pen' | 'title' | 'fading'>('opening');

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setStage('title');
      const tFast = window.setTimeout(() => setStage('fading'), 650);
      const tDone = window.setTimeout(onComplete, 950);
      return () => {
        window.clearTimeout(tFast);
        window.clearTimeout(tDone);
      };
    }

    // ~5-second sequence:
    // 0.0s - 0.8s: Book appears & opens
    // 0.8s - 2.3s: Pages flip rapidly across the open book
    // 2.3s - 3.6s: Gold fountain pen comes alive, writes an ink flourish, & locks inside the book
    // 3.6s - 4.75s: "8420 PAGES" + transparent emblem title reveal
    // 4.75s - 5.15s: Smooth fade out into the site
    const timers = [
      window.setTimeout(() => setStage('flipping'), 800),
      window.setTimeout(() => setStage('pen'), 2300),
      window.setTimeout(() => setStage('title'), 3600),
      window.setTimeout(() => setStage('fading'), 4750),
      window.setTimeout(onComplete, 5150),
    ];

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [onComplete]);

  const showFlippingPages =
    stage === 'flipping' || stage === 'pen' || stage === 'title' || stage === 'fading';
  const showPen = stage === 'pen' || stage === 'title' || stage === 'fading';
  const showTitle = stage === 'title' || stage === 'fading';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Opening 8420 Pages"
      className={`fixed inset-0 z-[100] bg-white flex flex-col items-center justify-center px-6 transition-opacity duration-400 ${
        stage === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="w-full max-w-sm flex flex-col items-center justify-center text-center space-y-6 select-none">
        {/* Animated Open Book + Flipping Pages + Pen Coming Alive */}
        <div className="relative w-64 h-44 flex items-center justify-center splash-perspective splash-book-enter">
          {/* Soft floor shadow */}
          <div
            className="absolute bottom-2 w-48 h-4 rounded-full bg-[#0B2948]/12 blur-md"
            aria-hidden="true"
          />

          {/* Open Book Base (Navy binding + Gold trim matching logo) */}
          <div className="relative w-52 h-36 flex items-center justify-center">
            {/* Left Open Book Cover & Page */}
            <div className="absolute left-0 top-3 w-26 h-30 rounded-l-xl bg-[#0B2948] p-1.5 shadow-md border-r border-[#071D34]">
              <div className="w-full h-full rounded-l-lg bg-[#F5B82E] p-1">
                <div className="w-full h-full rounded-l-md bg-[#FFFDF8] border border-[#E5DEC9] px-3 py-4 flex flex-col justify-center gap-2.5">
                  <span className="h-1 w-full rounded-full bg-[#F5B82E]/85" />
                  <span className="h-1 w-5/6 rounded-full bg-[#F5B82E]/85" />
                  <span className="h-1 w-3/4 rounded-full bg-[#F5B82E]/85" />
                </div>
              </div>
            </div>

            {/* Right Open Book Cover & Page */}
            <div className="absolute right-0 top-3 w-26 h-30 rounded-r-xl bg-[#0B2948] p-1.5 shadow-md border-l border-[#071D34]">
              <div className="w-full h-full rounded-r-lg bg-[#F5B82E] p-1">
                <div className="w-full h-full rounded-r-md bg-[#FFFDF8] border border-[#E5DEC9] px-3 py-4 flex flex-col justify-center gap-2.5 items-end">
                  <span className="h-1 w-full rounded-full bg-[#F5B82E]/85" />
                  <span className="h-1 w-5/6 rounded-full bg-[#F5B82E]/85" />
                  <span className="h-1 w-3/4 rounded-full bg-[#F5B82E]/85" />
                </div>
              </div>
            </div>

            {/* Center Spine Groove */}
            <div
              className="absolute bottom-2 w-8 h-3 rounded-b-full bg-[#0B2948] shadow-sm z-10"
              aria-hidden="true"
            />

            {/* Opening Front Cover (Stage 1) */}
            <div
              className="splash-cover-flip absolute right-0 top-3 w-26 h-30 rounded-r-xl bg-[#0B2948] border-2 border-[#0B2948] shadow-lg z-20 flex items-center justify-center pointer-events-none"
              style={{ backfaceVisibility: 'hidden' }}
            >
              <div className="w-12 h-16 rounded-md border border-[#F5B82E]/60 flex flex-col items-center justify-center gap-1">
                <span className="w-5 h-5 rounded-full bg-[#F5B82E]" />
                <span className="w-7 h-0.5 bg-[#F5B82E]/80 rounded-full" />
              </div>
            </div>

            {/* Rapidly Flipping Pages (Stage 2) */}
            {showFlippingPages &&
              [0, 1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  style={{ animationDelay: `${idx * 220}ms` }}
                  className="splash-page-leaf absolute right-1.5 top-4 w-[96px] h-[108px] rounded-r-md bg-[#FFFDF8] border border-[#E2D9C2] shadow-sm z-20 px-2.5 py-4 flex flex-col justify-center gap-2 pointer-events-none"
                >
                  <span className="h-1 w-full rounded-full bg-[#F5B82E]/80" />
                  <span className="h-1 w-4/5 rounded-full bg-[#F5B82E]/65" />
                  <span className="h-1 w-3/5 rounded-full bg-[#0B2948]/18" />
                </div>
              ))}

            {/* Living Pen Nib Coming Alive & Writing Ink Flourish Inside the Book (Stage 3) */}
            {showPen && (
              <>
                <svg
                  width="92"
                  height="26"
                  viewBox="0 0 92 26"
                  fill="none"
                  className="absolute bottom-6 left-1/2 -translate-x-1/2 z-25 pointer-events-none"
                  aria-hidden="true"
                >
                  <path
                    d="M12 16 C 28 4, 42 22, 58 10 C 66 5, 75 12, 82 10"
                    stroke="#0B2948"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    className="splash-ink-draw"
                  />
                </svg>
                <div className="splash-pen-reveal absolute -top-3 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center">
                  <svg
                    width="68"
                    height="82"
                    viewBox="0 0 64 78"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className="drop-shadow-md"
                    aria-hidden="true"
                  >
                    {/* Gold Fountain Pen Nib / Pin Emblem */}
                    <path
                      d="M32 4C18.745 4 8 14.745 8 28C8 44.5 27.6 66.2 30.8 69.6C31.45 70.3 32.55 70.3 33.2 69.6C36.4 66.2 56 44.5 56 28C56 14.745 45.255 4 32 4Z"
                      fill="#F5B82E"
                      stroke="#0B2948"
                      strokeWidth="4.5"
                      strokeLinejoin="round"
                    />
                    <line
                      x1="32"
                      y1="33"
                      x2="32"
                      y2="66"
                      stroke="#0B2948"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                    <circle cx="32" cy="26" r="7.5" fill="#0B2948" />
                  </svg>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Crisp Brand Title + Logo Emblem Reveal (Stage 4) */}
        <div className="min-h-[104px] flex flex-col items-center justify-center">
          {showTitle ? (
            <div className="splash-title-reveal flex flex-col items-center gap-2">
              <div className="flex items-center gap-3 leading-none">
                <img
                  src="/assets/logo-8420-transparent.png"
                  alt=""
                  aria-hidden="true"
                  className="w-12 h-12 object-contain shrink-0"
                />
                <div className="flex flex-col items-start">
                  <span className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#0B2948] tabular-nums">
                    8420
                  </span>
                  <span className="font-display text-base sm:text-lg font-bold tracking-[0.22em] text-[#E5A317]">
                    PAGES
                  </span>
                </div>
              </div>
              <p className="text-xs font-medium text-[#5E6266] mt-0.5">
                Postmasburg Services · Buy &amp; Sell · Emergency Directory
              </p>
            </div>
          ) : (
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#6B7075]">
              {stage === 'opening'
                ? 'Opening directory...'
                : stage === 'flipping'
                ? 'Flipping through pages...'
                : 'Bringing 8420 Pages to life...'}
            </p>
          )}
        </div>
      </div>

      {/* Discreet Skip Control */}
      <button
        type="button"
        onClick={onComplete}
        className="fixed bottom-6 right-6 min-h-[38px] px-4 py-1.5 rounded-xl border border-[#D4D0C5] bg-white hover:border-[#0B2948] text-xs font-semibold text-[#5E6266] hover:text-[#0B2948] transition-colors cursor-pointer"
      >
        Skip intro
      </button>
    </div>
  );
};
