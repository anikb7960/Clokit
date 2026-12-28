import {Copy, Lock, ShieldCheck, X} from 'lucide-react';
import {useEffect} from 'react';
import {useStore} from '../context/StoreContext';
import {BRAND_LOGO, BRAND_NAME} from '../data/catalog';

interface LoginPromptModalProps {
  onOpenAdminLogin: () => void;
}

export function LoginPromptModal({onOpenAdminLogin}: LoginPromptModalProps) {
  const {
    loginPromptOpen,
    loginPromptReason,
    closeLoginPrompt,
    signIn,
    authError,
    authErrorCode,
    pushToast,
  } = useStore();

  useEffect(() => {
    if (!loginPromptOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLoginPrompt();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loginPromptOpen, closeLoginPrompt]);

  if (!loginPromptOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1D1B]/55 backdrop-blur-[2px] p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-prompt-title"
      onClick={closeLoginPrompt}
    >
      <div
        className="w-full max-w-sm bg-[#FAF9F7] rounded-none border border-[#1F1D1B]/15 p-6 sm:p-7 relative animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={closeLoginPrompt}
          aria-label="Close login popup"
          className="absolute top-3 right-3 w-9 h-9 flex items-center justify-center text-[#6B655E] hover:text-[#1F1D1B] hover:bg-[#F3F1ED] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" strokeWidth={1.7} />
        </button>

        <div className="text-center">
          <img
            src={BRAND_LOGO}
            alt={BRAND_NAME}
            className="h-16 w-auto aspect-[3/2] object-cover mx-auto mb-3.5 border border-[#7A232E]/20"
          />

          <div className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#7A232E]">
            <Lock className="w-3 h-3" strokeWidth={1.8} />
            <span>Sign In Required</span>
          </div>

          <h2
            id="login-prompt-title"
            className="mt-1.5 font-serif text-[28px] font-medium text-[#1F1D1B] leading-tight"
          >
            Login to Continue
          </h2>

          <p className="mt-2 text-sm text-[#6B655E] leading-relaxed">
            {loginPromptReason ||
              'Sign in with your Google account to view your saved data, add bouquets to your bag, and place orders.'}
          </p>
        </div>

        <div className="mt-6 space-y-2.5">
          {authError ? (
            <div
              role="alert"
              className="text-left bg-[#7A232E]/[0.05] border border-[#7A232E]/25 p-3 space-y-2"
            >
              <p className="text-xs text-[#7A232E] leading-relaxed">{authError}</p>
              {authErrorCode === 'auth/unauthorized-domain' && typeof window !== 'undefined' ? (
                <button
                  type="button"
                  onClick={() => {
                    const host = window.location.hostname;
                    void navigator.clipboard?.writeText(host);
                    pushToast('Domain copied', host, 'success');
                  }}
                  className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[#7A232E] underline underline-offset-4 cursor-pointer"
                >
                  <Copy className="w-3 h-3" strokeWidth={1.7} />
                  <span>Copy {window.location.hostname}</span>
                </button>
              ) : null}
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => void signIn()}
            className="w-full h-12 px-5 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.12em] inline-flex items-center justify-center gap-2.5 hover:bg-[#5E1A23] active:scale-[0.98] transition-all cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          <button
            type="button"
            onClick={() => {
              closeLoginPrompt();
              onOpenAdminLogin();
            }}
            className="w-full h-10 px-4 rounded-none border border-[#E6E1D9] bg-white text-[#1F1D1B] text-[11px] font-medium uppercase tracking-[0.12em] inline-flex items-center justify-center gap-2 hover:border-[#1F1D1B] transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#7A232E]" strokeWidth={1.6} />
            <span>Admin Login</span>
          </button>

          <button
            type="button"
            onClick={closeLoginPrompt}
            className="w-full pt-1 text-[11px] font-medium uppercase tracking-[0.12em] text-[#6B655E] hover:text-[#1F1D1B] cursor-pointer"
          >
            Maybe later
          </button>
        </div>
      </div>
    </div>
  );
}
