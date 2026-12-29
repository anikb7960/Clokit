import {
  Bell,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Heart,
  Lock,
  LogOut,
  Package,
  ShieldCheck,
  User,
} from 'lucide-react';
import {useEffect, useState, type FormEvent} from 'react';
import {useStore} from '../context/StoreContext';
import {BRAND_LOGO, BRAND_NAME} from '../data/catalog';
import type {AdminSection} from '../types';
import {AdminPanel} from './AdminPanel';
import {GoogleSignInButton} from './GoogleSignInButton';

export interface AdminSessionState {
  token: string;
  username: string;
}

interface LoginViewProps {
  adminSession: AdminSessionState | null;
  onAdminSessionChange: (session: AdminSessionState | null) => void;
  adminSection?: AdminSection;
  onAdminSectionChange?: (section: AdminSection) => void;
  onNavigateOrders: () => void;
  onNavigateWishlist: () => void;
  onNavigateAlerts: () => void;
}

export function LoginView({
  adminSession,
  onAdminSessionChange,
  adminSection,
  onAdminSectionChange,
  onNavigateOrders,
  onNavigateWishlist,
  onNavigateAlerts,
}: LoginViewProps) {
  const {
    user,
    authReady,
    signIn,
    signOut,
    authError,
    authErrorCode,
    clearAuthError,
    pushToast,
    customerOrders,
    wishlistIds,
    unreadCount,
  } = useStore();

  const [mode, setMode] = useState<'user' | 'admin'>('user');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [serverlessUnconfigured, setServerlessUnconfigured] = useState(false);
  const [statusLoading, setStatusLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.photoURL]);

  useEffect(() => {
    let active = true;
    fetch('/api/admin-auth/status')
      .then(async (r) => {
        const isJson = r.headers.get('content-type')?.includes('application/json');
        if (!isJson || !r.ok) return null;
        return (await r.json()) as {
          envConfigured?: boolean;
          needsSetup?: boolean;
          serverless?: boolean;
        };
      })
      .then((data) => {
        if (!active || !data) return;
        setNeedsSetup(Boolean(data.needsSetup));
        setServerlessUnconfigured(Boolean(data.serverless && !data.envConfigured));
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

  // STRICT SEPARATION: Admin Panel only opens after server-verified Admin username + password login.
  // Signing in with Google ALWAYS lands on the Customer Account Panel (never Studio Admin).
  if (adminSession) {
    return (
      <AdminPanel
        adminSessionUsername={adminSession.username}
        onAdminLogout={() => void handleAdminLogout()}
        activeSection={adminSection}
        onSectionChange={onAdminSectionChange}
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
      const isJson = res.headers.get('content-type')?.includes('application/json');
      if (!isJson) {
        setError(
          'Admin auth API route was not found on this deployment. Push the latest /api and vercel.json files to Vercel and redeploy.',
        );
        return;
      }
      const data = (await res.json()) as {
        token?: string;
        username?: string;
        error?: string;
        needsSetup?: boolean;
        serverlessUnconfigured?: boolean;
      };

      if (!res.ok || !data.token || !data.username) {
        if (data.needsSetup) setNeedsSetup(true);
        if (data.serverlessUnconfigured) setServerlessUnconfigured(true);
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
    'w-full min-h-[44px] px-3.5 rounded-none bg-white border border-[#E6E1D9] text-base sm:text-sm text-[#1F1D1B] placeholder:text-[#6B655E]/70 focus:outline-none focus:border-[#7A232E]';

  // Dedicated Customer Account Panel when signed in via Google (Admin panel & tab completely hidden)
  if (user) {
    const displayName = user.displayName?.trim() || 'Customer';
    const email = user.email?.trim() || '';
    const initials = (displayName || email || 'C')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'C';
    const showPhoto = Boolean(user.photoURL) && !avatarFailed;

    const menuItems = [
      {
        label: 'My Orders & Tracking',
        subtitle: 'Track deliveries & view receipts',
        count: customerOrders.length,
        icon: Package,
        iconBg: 'bg-[#1F1D1B]/6 text-[#1F1D1B]',
        onClick: onNavigateOrders,
      },
      {
        label: 'My Wishlist',
        subtitle: 'Saved bouquets for later',
        count: wishlistIds.length,
        icon: Heart,
        iconBg: 'bg-[#7A232E]/8 text-[#7A232E]',
        onClick: onNavigateWishlist,
      },
      {
        label: 'Alerts & Flash Sales',
        subtitle: 'Order updates & special offers',
        count: unreadCount,
        highlightCount: unreadCount > 0,
        icon: Bell,
        iconBg: 'bg-[#C79F56]/12 text-[#8F6E30]',
        onClick: onNavigateAlerts,
      },
    ];

    return (
      <section className="max-w-md mx-auto px-4 sm:px-6 pt-4 pb-8 sm:py-14">
        {/* Profile Header Card */}
        <div className="bg-white border border-[#1F1D1B]/10 p-4 sm:p-7 mb-3.5 sm:mb-4">
          <div className="flex items-center gap-3.5 sm:flex-col sm:text-center sm:gap-3">
            <div className="shrink-0 relative">
              {showPhoto ? (
                <img
                  src={user.photoURL!}
                  alt={`${displayName} profile`}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover border border-[#E6E1D9] bg-[#F3F1ED]"
                />
              ) : (
                <div
                  aria-label={`${displayName} avatar`}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border border-[#7A232E]/20 bg-[#F3F1ED] text-[#7A232E] font-serif text-2xl sm:text-3xl font-medium flex items-center justify-center select-none"
                >
                  {initials}
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 sm:flex-none">
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#105B3D]">
                Customer Account
              </p>
              <h1 className="mt-0.5 font-serif text-[26px] sm:text-[34px] font-medium text-[#1F1D1B] leading-[1.1] truncate sm:whitespace-normal">
                {displayName}
              </h1>
              {email ? (
                <p className="mt-0.5 text-[12.5px] sm:text-sm text-[#6B655E] truncate">{email}</p>
              ) : null}
            </div>
          </div>

          {/* Quick Summary Strip */}
          <div className="grid grid-cols-3 divide-x divide-[#1F1D1B]/10 border-t border-[#1F1D1B]/10 mt-4 pt-3.5 sm:mt-5 sm:pt-4">
            <button
              type="button"
              onClick={onNavigateOrders}
              className="text-center px-1 active:opacity-70 transition-opacity cursor-pointer"
            >
              <p className="font-mono text-[15px] sm:text-base font-medium text-[#1F1D1B] tabular-nums leading-none">
                {customerOrders.length}
              </p>
              <p className="mt-1 text-[9.5px] sm:text-[10px] uppercase tracking-[0.12em] text-[#6B655E]">
                Orders
              </p>
            </button>
            <button
              type="button"
              onClick={onNavigateWishlist}
              className="text-center px-1 active:opacity-70 transition-opacity cursor-pointer"
            >
              <p className="font-mono text-[15px] sm:text-base font-medium text-[#1F1D1B] tabular-nums leading-none">
                {wishlistIds.length}
              </p>
              <p className="mt-1 text-[9.5px] sm:text-[10px] uppercase tracking-[0.12em] text-[#6B655E]">
                Wishlist
              </p>
            </button>
            <button
              type="button"
              onClick={onNavigateAlerts}
              className="text-center px-1 active:opacity-70 transition-opacity cursor-pointer"
            >
              <p
                className={`font-mono text-[15px] sm:text-base font-medium tabular-nums leading-none ${
                  unreadCount > 0 ? 'text-[#7A232E]' : 'text-[#1F1D1B]'
                }`}
              >
                {unreadCount}
              </p>
              <p className="mt-1 text-[9.5px] sm:text-[10px] uppercase tracking-[0.12em] text-[#6B655E]">
                Unread
              </p>
            </button>
          </div>
        </div>

        {/* Navigation Menu Card */}
        <div className="bg-white border border-[#1F1D1B]/10 divide-y divide-[#1F1D1B]/10">
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className="w-full min-h-[60px] sm:min-h-[64px] px-4 sm:px-5 py-3 flex items-center gap-3.5 text-left hover:bg-[#FAF9F7] active:bg-[#F3F1ED] transition-colors cursor-pointer"
              >
                <span
                  className={`w-9 h-9 sm:w-10 sm:h-10 shrink-0 flex items-center justify-center ${item.iconBg}`}
                >
                  <Icon className="w-[18px] h-[18px]" strokeWidth={1.6} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] sm:text-[13.5px] font-medium text-[#1F1D1B] leading-snug">
                    {item.label}
                  </span>
                  <span className="block text-[11.5px] text-[#6B655E] leading-snug truncate">
                    {item.subtitle}
                  </span>
                </span>
                {item.count > 0 ? (
                  <span
                    className={`shrink-0 font-mono text-[11px] font-medium tabular-nums px-1.5 py-0.5 ${
                      item.highlightCount
                        ? 'bg-[#7A232E] text-[#FAF9F7]'
                        : 'bg-[#F3F1ED] text-[#3F3A35]'
                    }`}
                  >
                    {item.count}
                  </span>
                ) : null}
                <ChevronRight
                  className="w-4 h-4 shrink-0 text-[#6B655E]/70"
                  strokeWidth={1.6}
                />
              </button>
            );
          })}
        </div>

        {/* Sign Out Action */}
        <button
          type="button"
          onClick={() => void signOut()}
          className="mt-3.5 sm:mt-4 w-full min-h-[46px] px-4 rounded-none border border-[#1F1D1B]/15 bg-white text-[11px] font-medium uppercase tracking-[0.14em] text-[#6B655E] hover:border-[#7A232E] hover:text-[#7A232E] active:bg-[#7A232E]/[0.04] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" strokeWidth={1.7} />
          <span>Sign Out</span>
        </button>
      </section>
    );
  }

  return (
    <section className="max-w-md mx-auto px-4 sm:px-6 pt-6 pb-10 sm:py-16">
      <div className="text-center mb-5 sm:mb-8">
        <img
          src={BRAND_LOGO}
          alt={BRAND_NAME}
          className="h-14 sm:h-20 w-auto aspect-[3/2] object-cover mx-auto mb-2.5 sm:mb-4 border border-[#7A232E]/20"
        />
        <p className="text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.18em] text-[#7A232E]">
          {BRAND_NAME}
        </p>
        <h1 className="mt-1 sm:mt-1.5 font-serif text-[28px] sm:text-[38px] font-medium text-[#1F1D1B] leading-[1.08]">
          Account Login
        </h1>
        <p className="mt-1.5 sm:mt-2 text-[13px] sm:text-sm text-[#6B655E] leading-snug max-w-[280px] sm:max-w-sm mx-auto">
          Customers sign in with Google. Admins sign in with username and password.
        </p>
      </div>

      <div className="bg-white border border-[#1F1D1B]/10 p-5 sm:p-8">
        {/* Underlined Customer / Admin switcher */}
        <div
          className="grid grid-cols-2 border-b border-[#1F1D1B]/10 mb-5 sm:mb-7"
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
          <div className="space-y-4 sm:space-y-5 text-center">
              <User className="hidden sm:block w-9 h-9 text-[#B8B1A8] stroke-1 mx-auto" />
              <div>
                <h2 className="font-serif text-[22px] sm:text-2xl font-medium text-[#1F1D1B]">
                  Customer Sign In
                </h2>
                <p className="mt-1 sm:mt-1.5 text-[13px] sm:text-sm text-[#6B655E] leading-relaxed">
                  Use your Google account to place orders, track deliveries, save receipts, and write bouquet reviews.
                </p>
              </div>

              <GoogleSignInButton onClick={() => void signIn()} />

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
        ) : (
          <form onSubmit={handleAdminSubmit} className="space-y-3.5 sm:space-y-4">
            <div className="flex items-start gap-2.5 pb-1 sm:pb-2">
              <Lock className="w-4 h-4 text-[#7A232E] shrink-0 mt-1" strokeWidth={1.6} />
              <div>
                <h2 className="font-serif text-[22px] sm:text-2xl font-medium text-[#1F1D1B] leading-tight">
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
            ) : serverlessUnconfigured ? (
              <div className="bg-[#7A232E]/[0.05] border border-[#7A232E]/25 p-4 space-y-2 text-xs text-[#3F3A35] leading-relaxed">
                <p className="font-medium text-[#7A232E]">
                  Admin credentials not configured on Vercel yet
                </p>
                <p>
                  Open your Vercel project settings → <strong>Environment Variables</strong> and add:
                </p>
                <ul className="font-mono text-[11px] bg-white border border-[#E6E1D9] p-2.5 space-y-1 text-[#1F1D1B]">
                  <li>ADMIN_USERNAME</li>
                  <li>ADMIN_PASSWORD</li>
                  <li>ADMIN_SESSION_SECRET (optional)</li>
                </ul>
                <p className="text-[#6B655E]">
                  Then trigger a fresh redeploy on Vercel and sign in here.
                </p>
              </div>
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
