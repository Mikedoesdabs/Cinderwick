import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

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
        className="inline-flex h-10 items-center gap-2 border border-[#5f4722] bg-[#16120c]/95 px-4 text-xs font-medium text-[#f2ca77] transition-colors hover:border-[#f2ca77] hover:bg-[#241c11] whitespace-nowrap"
      >
        <Download className="h-3.5 w-3.5" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex h-10 items-center gap-2 border border-[#5f4722] bg-[#16120c]/95 px-4 text-xs font-medium text-[#f2ca77] transition-colors hover:border-[#f2ca77] hover:bg-[#241c11] whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          Add to Home
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
            <div className="relative w-full max-w-sm border border-[#4f3e26] bg-[#0e1117] p-6 text-[#ece8df] shadow-2xl">
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close install guide"
                className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center text-[#9c9890] hover:text-[#ece8df]"
              >
                <X className="h-4 w-4" />
              </button>
              <h3 className="font-display text-xl tracking-wide text-[#f2ca77]">
                Play Fullscreen on iOS
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#c9c3b8]">
                1. Tap the <strong className="text-[#ece8df]">Share</strong> button in Safari.
                <br />
                2. Scroll down and tap{' '}
                <strong className="text-[#ece8df]">Add to Home Screen</strong>.
                <br />
                3. Open <strong className="text-[#ece8df]">Cinderwick</strong> from your home
                screen for fullscreen play.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full border border-[#8f6823] bg-[#c98a22] py-2 text-xs font-semibold uppercase tracking-wider text-[#0b0d12] hover:bg-[#dea036]"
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
