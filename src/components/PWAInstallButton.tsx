import {Download, X} from 'lucide-react';
import {useState} from 'react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'link' | 'outline' | 'solid';
  className?: string;
}

export function PWAInstallButton({
  variant = 'outline',
  className = '',
}: PWAInstallButtonProps) {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Hide automatically when already running as an installed app.
  if (isInstalled) {
    return null;
  }

  // Only header variant stays always visible (like learnora.in) with fallback
  // install instructions on browsers where beforeinstallprompt doesn't fire.
  if (variant !== 'header' && !isInstallable && !isIOS) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
      return;
    }
    setShowGuide(true);
  };

  const buttonClasses =
    variant === 'header'
      ? `min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-4 rounded-none bg-white border border-[#E6E1D9] text-[#1F1D1B] text-[11px] font-medium tracking-[0.04em] inline-flex items-center justify-center gap-1.5 hover:border-[#7A232E] hover:text-[#7A232E] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7A232E] ${className}`
      : variant === 'link'
        ? `font-medium text-[#7A232E] hover:underline underline-offset-4 cursor-pointer inline-flex items-center gap-1.5 ${className}`
        : variant === 'solid'
          ? `min-h-[42px] px-5 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.12em] inline-flex items-center justify-center gap-1.5 hover:bg-[#5E1A23] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap ${className}`
          : `min-h-[40px] px-4 rounded-none border border-[#7A232E] text-[#7A232E] text-[11px] font-medium uppercase tracking-[0.12em] inline-flex items-center justify-center gap-1.5 hover:bg-[#7A232E] hover:text-[#FAF9F7] transition-colors cursor-pointer whitespace-nowrap ${className}`;

  const label = isInstallable || variant === 'header' ? 'Install App' : 'Add to Home Screen';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Install Clockit App"
        title="Install Clockit App"
        className={buttonClasses}
      >
        <Download
          className={`w-3.5 h-3.5 shrink-0 ${variant === 'header' ? 'text-[#7A232E]' : ''}`}
          strokeWidth={1.75}
        />
        {variant === 'header' ? (
          <span className="hidden sm:inline">{label}</span>
        ) : (
          <span>{label}</span>
        )}
      </button>

      {showGuide ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#1F1D1B]/50 p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-none bg-[#FAF9F7] border border-[#1F1D1B]/10 p-6 text-left shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="/pwa-192x192.png"
                  alt="Clockit"
                  className="w-11 h-11 object-cover border border-[#1F1D1B]/10 shrink-0"
                />
                <div className="min-w-0">
                  <h3 className="font-serif text-2xl font-medium text-[#1F1D1B] leading-tight">
                    Install Clockit
                  </h3>
                  <p className="text-[11px] text-[#6B655E]">
                    Runs like a native app &amp; auto-updates
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="p-1 text-[#6B655E] hover:text-[#1F1D1B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2 text-sm text-[#3F3A35] leading-relaxed list-decimal list-inside">
                <li>
                  Tap the <strong>Share</strong> button in Safari.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong>Add</strong> — Clockit appears right on your home screen.
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2 text-sm text-[#3F3A35] leading-relaxed list-decimal list-inside">
                <li>
                  Click the <strong>Install</strong> icon inside your browser address bar (or open the browser menu <strong>⋮</strong>).
                </li>
                <li>
                  Select <strong>Install Clockit</strong> / <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  Open Clockit directly from your desktop or phone — changes sync automatically with the website.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[42px] rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.14em] hover:bg-[#5E1A23] transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
