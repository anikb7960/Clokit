import {Bell, Download, Package, Tag} from 'lucide-react';
import {useState} from 'react';
import {useStore} from '../context/StoreContext';
import {BRAND_LOGO, BRAND_NAME, DEFAULT_BROADCAST_PREVIEW} from '../data/catalog';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {formatTimestamp} from '../types';

export function AlertsView({onGoOrders}: {onGoOrders: () => void}) {
  const {
    user,
    authReady,
    signIn,
    broadcasts,
    userNotifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    notificationPermission,
    requestPushPermission,
    pushToast,
  } = useStore();

  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 text-center text-sm text-[#6B655E]">
        Loading alerts...
      </div>
    );
  }

  if (!user) {
    return (
      <section className="max-w-lg mx-auto px-4 sm:px-6 py-24 text-center">
        <img
          src={BRAND_LOGO}
          alt={BRAND_NAME}
          className="h-20 w-auto aspect-[3/2] object-cover mx-auto mb-5 border border-[#7A232E]/20"
        />
        <Bell className="w-6 h-6 text-[#7A232E] stroke-[1.5] mx-auto mb-2" />
        <h1 className="font-serif text-4xl font-medium text-[#1F1D1B]">
          Alerts &amp; Flash Sales
        </h1>
        <p className="mt-2.5 text-sm text-[#6B655E] leading-relaxed">
          Sign in with Google to view your personal delivery alerts, flash sales, and promo codes.
        </p>
        <button
          type="button"
          onClick={() => void signIn()}
          className="mt-7 min-h-[46px] px-7 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.14em] hover:bg-[#5E1A23] active:scale-[0.98] transition-all cursor-pointer"
        >
          Sign in with Google
        </button>
      </section>
    );
  }

  const visibleBroadcasts = broadcasts.length > 0 ? broadcasts : [DEFAULT_BROADCAST_PREVIEW];

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#1F1D1B]/10">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#6B655E]">
            Studio Dispatches
          </p>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-medium text-[#1F1D1B]">
            Alerts &amp; Flash Sales
          </h1>
          <p className="mt-1 text-sm text-[#6B655E]">
            Updates on limited studio batches, seasonal savings, and your deliveries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void requestPushPermission()}
            className="min-h-[42px] px-5 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.12em] inline-flex items-center gap-2 hover:bg-[#5E1A23] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>
              {notificationPermission === 'granted' ? 'Push Alerts On' : 'Enable Push Alerts'}
            </span>
          </button>

          {!isInstalled && isInstallable ? (
            <button
              type="button"
              onClick={() => void install()}
              className="min-h-[42px] px-4 rounded-none border border-[#7A232E] text-[#7A232E] text-[11px] font-medium uppercase tracking-[0.12em] inline-flex items-center gap-1.5 hover:bg-[#7A232E] hover:text-[#FAF9F7] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Install App</span>
            </button>
          ) : null}

          {!isInstalled && !isInstallable && isIOS ? (
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              className="min-h-[42px] px-4 rounded-none border border-[#7A232E] text-[#7A232E] text-[11px] font-medium uppercase tracking-[0.12em] hover:bg-[#7A232E] hover:text-[#FAF9F7] transition-colors cursor-pointer whitespace-nowrap"
            >
              Add to Home Screen
            </button>
          ) : null}
        </div>
      </div>

      {/* Private Order Updates */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-serif text-2xl font-medium text-[#1F1D1B]">
            Order Tracking Updates
          </h2>
          {user && unreadCount > 0 ? (
            <button
              type="button"
              onClick={() => void markAllNotificationsRead()}
              className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#7A232E] hover:underline underline-offset-4 cursor-pointer"
            >
              Mark all read
            </button>
          ) : null}
        </div>

        {!user ? (
          <div className="bg-white border border-[#1F1D1B]/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-[#6B655E]">
              Sign in with Google to receive private order confirmation and shipping alerts.
            </p>
            <button
              type="button"
              onClick={() => void signIn()}
              className="min-h-[40px] px-5 rounded-none border border-[#7A232E] text-[#7A232E] text-[11px] font-medium uppercase tracking-[0.12em] hover:bg-[#7A232E] hover:text-[#FAF9F7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </div>
        ) : userNotifications.length === 0 ? (
          <p className="text-sm text-[#6B655E] bg-white border border-[#1F1D1B]/10 p-6">
            No personal order updates yet. You will see updates here as soon as an order is placed or shipped.
          </p>
        ) : (
          <ul className="bg-white border border-[#1F1D1B]/10 divide-y divide-[#1F1D1B]/10">
            {userNotifications.map((n) => (
              <li
                key={n.id}
                className={`p-4 sm:p-5 flex items-start justify-between gap-4 ${
                  n.read ? '' : 'bg-[#F3F1ED]/70'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <Package className="w-4 h-4 text-[#7A232E] shrink-0 mt-0.5" strokeWidth={1.6} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B655E]">
                      <span className="font-medium text-[#1F1D1B]">{n.title}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatTimestamp(n.createdAt)}</span>
                      {!n.read ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#C79F56] uppercase tracking-[0.08em] text-[10px] font-medium">
                            New
                          </span>
                        </>
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm text-[#3F3A35]">{n.message}</p>
                    <button
                      type="button"
                      onClick={() => {
                        if (!n.read) void markNotificationRead(n.id);
                        onGoOrders();
                      }}
                      className="mt-2 text-[11px] font-medium uppercase tracking-[0.12em] text-[#7A232E] hover:underline underline-offset-4 cursor-pointer"
                    >
                      View order timeline
                    </button>
                  </div>
                </div>
                {!n.read ? (
                  <button
                    type="button"
                    onClick={() => void markNotificationRead(n.id)}
                    className="text-[11px] uppercase tracking-[0.1em] text-[#6B655E] hover:text-[#1F1D1B] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Mark read
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Studio Flash Sales */}
      <div>
        <h2 className="font-serif text-2xl font-medium text-[#1F1D1B] mb-4">
          Flash Sales &amp; Studio Notes
        </h2>
        <ul className="bg-white border border-[#1F1D1B]/10 divide-y divide-[#1F1D1B]/10">
          {visibleBroadcasts.map((item) => (
            <li key={item.id} className="p-4 sm:p-5 flex items-start gap-3">
              <Tag className="w-4 h-4 text-[#C79F56] shrink-0 mt-0.5" strokeWidth={1.6} />
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B655E]">
                  <span className="font-medium text-[#1F1D1B]">{item.title}</span>
                  <span aria-hidden="true">·</span>
                  <span className="uppercase tracking-[0.08em] text-[10px]">
                    {item.kind === 'flash_sale'
                      ? 'Flash Sale'
                      : item.kind === 'restock'
                        ? 'Restock'
                        : 'Studio Note'}
                  </span>
                  {item.createdAt ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{formatTimestamp(item.createdAt)}</span>
                    </>
                  ) : null}
                </div>
                <p className="mt-1 text-sm text-[#3F3A35] leading-relaxed">{item.message}</p>
                {item.promoCode ? (
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(item.promoCode || '');
                      pushToast('Code copied', `${item.promoCode} copied to clipboard.`, 'success');
                    }}
                    className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#7A232E] hover:underline underline-offset-4 cursor-pointer"
                  >
                    <span className="uppercase tracking-[0.1em] text-[10px]">Code:</span>
                    <span className="font-mono font-medium">{item.promoCode}</span>
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </div>

      {showIOSGuide ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1D1B]/50 p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-none bg-[#FAF9F7] border border-[#1F1D1B]/10 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-serif text-2xl font-medium text-[#1F1D1B]">
              Install on iPhone or iPad
            </h3>
            <p className="mt-2.5 text-sm text-[#6B655E] leading-relaxed">
              1. Tap the <strong>Share</strong> button in Safari.
              <br />
              2. Scroll down and select <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.14em] cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
