import {
  ArrowRight,
  Bell,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Package,
  ShieldCheck,
  User,
} from 'lucide-react';
import {useEffect, useState, type FormEvent} from 'react';
import {useStore} from '../context/StoreContext';
import {BRAND_LOGO, BRAND_NAME} from '../data/catalog';
import {AdminPanel} from './AdminPanel';

export interface AdminSessionState {
  token: string;
  username: string;
}

interface LoginViewProps {
  adminSession: AdminSessionState | null;
  onAdminSessionChange: (session: AdminSessionState | null) => void;
  onNavigateOrders: () => void;
  onNavigateAlerts: () => void;
}

export function LoginView({
  adminSession,
  onAdminSessionChange,
  onNavigateOrders,
  onNavigateAlerts,
}: LoginViewProps) {
  const {
    user,
    authReady,
    isAdmin,
    signIn,
    signOut,
    authError,
    authErrorCode,
    clearAuthError,
    pushToast,
  } = useStore();

  const [mode, setMode] = useState<'user' | 'admin'>('user');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [statusLoading, setStatusLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/admin-auth/status')
      .then((r) => r.json())
      .then((data: {needsSetup?: boolean}) => {
        if (active) {
          setNeedsSetup(Boolean(data.needsSetup));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAdminLogout = async () => {
    if (adminSession?.token) {
      await fetch('/api/admin-auth/logout', {
        method: 'POST',
        headers: {Authorization: `Bearer ${adminSession.token}`},
      }).catch(() => {});
    }
    onAdminSessionChange(null);
    setPassword('');
    setConfirmPassword('');
    pushToast('Signed out', 'Admin session ended.', 'info');
  };

  // If authenticated via server-verified Admin credentials OR authorized Google Admin account, show Admin Panel
  if (adminSession || isAdmin) {
    return (
      <AdminPanel
        adminSessionUsername={adminSession?.username}
        onAdminLogout={adminSession ? () => void handleAdminLogout() : undefined}
      />
    );
  }

  const handleAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      setError('Please enter both username and password.');
      return;
    }

    if (needsSetup) {
      if (password.length < 8) {
        setError('Admin password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/admin-auth/setup' : '/api/admin-auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({username: cleanUser, password}),
      });
      const data = (await res.json()) as {
        token?: string;
        username?: string;
        error?: string;
        needsSetup?: boolean;
      };

      if (!res.ok || !data.token || !data.username) {
        if (data.needsSetup) setNeedsSetup(true);
        setError(data.error || 'Admin sign-in failed. Please check your credentials.');
        return;
      }

      setNeedsSetup(false);
      setPassword('');
      setConfirmPassword('');
      onAdminSessionChange({token: data.token, username: data.username});
      pushToast(
        needsSetup ? 'Admin account created' : 'Admin signed in',
        `Welcome, ${data.username}.`,
        'success',
      );
    } catch {
      setError('Unable to reach the authentication server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center text-sm text-[#6B655E]">
        Loading account...
      </div>
    );
  }

  const inputCls =
    'w-full min-h-[44px] px-3.5 rounded-none bg-white border border-[#E6E1D9] text-sm text-[#1F1D1B] placeholder:text-[#6B655E]/70 focus:outline-none focus:border-[#7A232E]';

  return (
    <section className="max-w-md mx-auto px-4 sm:px-6 py-12 sm:py-20">
      <div className="text-center mb-8">
        <img
          src={BRAND_LOGO}
          alt={BRAND_NAME}
          className="h-24 w-auto aspect-[3/2] object-cover mx-auto mb-4 border border-[#7A232E]/20"
        />
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#7A232E]">
          {BRAND_NAME}
        </p>
        <h1 className="mt-1.5 font-serif text-[34px] sm:text-[40px] font-medium text-[#1F1D1B] leading-[1.08]">
          Account Login
        </h1>
        <p className="mt-2 text-sm text-[#6B655E]">
          Customers sign in with Google. Admins sign in with username and password.
        </p>
      </div>

      <div className="bg-white border border-[#1F1D1B]/10 p-6 sm:p-8">
        {/* Underlined Customer / Admin switcher */}
        <div
          className="grid grid-cols-2 border-b border-[#1F1D1B]/10 mb-7"
          role="tablist"
          aria-label="Choose login type"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'user'}
            onClick={() => {
              setMode('user');
              setError('');
              clearAuthError();
            }}
            className={`relative pb-3 text-[11px] font-medium uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
              mode === 'user' ? 'text-[#1F1D1B]' : 'text-[#6B655E] hover:text-[#1F1D1B]'
            }`}
          >
            <User className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>Customer</span>
            {mode === 'user' ? (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-[-1px] h-[2px] bg-[#7A232E]"
              />
            ) : null}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'admin'}
            onClick={() => {
              setMode('admin');
              setError('');
              clearAuthError();
            }}
            className={`relative pb-3 text-[11px] font-medium uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
              mode === 'admin' ? 'text-[#1F1D1B]' : 'text-[#6B655E] hover:text-[#1F1D1B]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>Admin</span>
            {mode === 'admin' ? (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-[-1px] h-[2px] bg-[#7A232E]"
              />
            ) : null}
          </button>
        </div>

        {mode === 'user' ? (
          user ? (
            <div className="space-y-5">
              <div className="pb-4 border-b border-[#1F1D1B]/10">
                <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#105B3D]">
                  Signed in with Google
                </p>
                <p className="mt-1.5 font-serif text-2xl font-medium text-[#1F1D1B]">
                  {user.displayName || 'Customer'}
                </p>
                <p className="text-xs text-[#6B655E] mt-0.5">{user.email}</p>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={onNavigateOrders}
                  className="w-full h-11 px-4 rounded-none bg-[#1F1D1B] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.12em] flex items-center justify-between hover:bg-[#7A232E] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Package className="w-4 h-4" strokeWidth={1.6} />
                    My Orders &amp; Tracking
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onNavigateAlerts}
                  className="w-full h-11 px-4 rounded-none border border-[#E6E1D9] bg-white text-[#1F1D1B] text-[11px] font-medium uppercase tracking-[0.12em] flex items-center justify-between hover:border-[#1F1D1B] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#C79F56]" strokeWidth={1.6} />
                    Alerts &amp; Flash Sales
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => void signOut()}
                className="w-full pt-2 text-[11px] font-medium uppercase tracking-[0.12em] text-[#6B655E] hover:text-[#7A232E] underline underline-offset-4 cursor-pointer"
              >
                Sign out
              </button>
            </div>
          ) : (
            <div className="space-y-5 text-center">
              <User className="w-9 h-9 text-[#B8B1A8] stroke-1 mx-auto" />
              <div>
                <h2 className="font-serif text-2xl font-medium text-[#1F1D1B]">
                  Customer Sign In
                </h2>
                <p className="mt-1.5 text-sm text-[#6B655E] leading-relaxed">
                  Use your Google account to place orders, track deliveries, save receipts, and write bouquet reviews.
                </p>
              </div>

              <button
                type="button"
                onClick={() => void signIn()}
                className="w-full h-12 px-5 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[12px] font-medium uppercase tracking-[0.12em] inline-flex items-center justify-center gap-2.5 hover:bg-[#5E1A23] active:scale-[0.98] transition-all cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>

              {authError ? (
                <div
                  role="alert"
                  className="text-left bg-[#7A232E]/[0.05] border border-[#7A232E]/25 p-3.5 space-y-2"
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

              <p className="text-[11px] text-[#6B655E]">
                Customer accounts use Google sign-in only for quick, password-free security.
              </p>
            </div>
          )
        ) : (
          <form onSubmit={handleAdminSubmit} className="space-y-4">
            <div className="flex items-start gap-2.5 pb-2">
              <Lock className="w-4 h-4 text-[#7A232E] shrink-0 mt-1" strokeWidth={1.6} />
              <div>
                <h2 className="font-serif text-2xl font-medium text-[#1F1D1B] leading-tight">
                  {needsSetup ? 'Set Up Admin Login' : 'Admin Sign In'}
                </h2>
                <p className="mt-1 text-xs text-[#6B655E] leading-relaxed">
                  {needsSetup
                    ? 'Create your studio admin username and password for this server session. Set ADMIN_USERNAME and ADMIN_PASSWORD in Secrets for permanent credentials.'
                    : 'Enter your shop owner username and password to manage bouquets, orders, and alerts.'}
                </p>
              </div>
            </div>

            {statusLoading ? (
              <p className="py-6 text-center text-xs text-[#6B655E]">Checking admin status...</p>
            ) : (
              <>
                <div>
                  <label
                    htmlFor="admin-username"
                    className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6B655E] mb-1.5"
                  >
                    Admin Username
                  </label>
                  <input
                    id="admin-username"
                    type="text"
                    autoComplete="username"
                    required
                    minLength={3}
                    maxLength={50}
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setError('');
                    }}
                    placeholder="Enter username"
                    className={inputCls}
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-password"
                    className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6B655E] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={needsSetup ? 'new-password' : 'current-password'}
                      required
                      minLength={needsSetup ? 8 : 1}
                      maxLength={128}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setError('');
                      }}
                      placeholder={needsSetup ? 'Minimum 8 characters' : 'Enter password'}
                      className={`${inputCls} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6B655E] hover:text-[#1F1D1B] cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" strokeWidth={1.6} />
                      ) : (
                        <Eye className="w-4 h-4" strokeWidth={1.6} />
                      )}
                    </button>
                  </div>
                </div>

                {needsSetup ? (
                  <div>
                    <label
                      htmlFor="admin-password-confirm"
                      className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6B655E] mb-1.5"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="admin-password-confirm"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      maxLength={128}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        setError('');
                      }}
                      placeholder="Re-enter password"
                      className={inputCls}
                    />
                  </div>
                ) : null}

                {error ? <p className="text-xs text-[#7A232E] font-medium">{error}</p> : null}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-12 rounded-none bg-[#1F1D1B] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.14em] hover:bg-[#7A232E] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting
                    ? 'Verifying...'
                    : needsSetup
                      ? 'Create Admin & Sign In'
                      : 'Sign In as Admin'}
                </button>
              </>
            )}
          </form>
        )}
      </div>
    </section>
  );
}
