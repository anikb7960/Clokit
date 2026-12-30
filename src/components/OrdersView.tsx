import {Check, Copy, ExternalLink, Loader2, Package, Search, Truck, X} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import {useStore} from '../context/StoreContext';
import {BRAND_LOGO, BRAND_NAME} from '../data/catalog';
import {formatMoney, formatTimestamp, type OrderStatus} from '../types';
import {getEkartTrackUrl, parseEkartTracking} from '../utils/shipping';
import {GoogleSignInButton} from './GoogleSignInButton';

const STATUS_STEPS: {id: Exclude<OrderStatus, 'cancelled'>; label: string}[] = [
  {id: 'confirmed', label: 'Confirmed'},
  {id: 'crafting', label: 'Crafting'},
  {id: 'shipped', label: 'Shipped'},
  {id: 'delivered', label: 'Delivered'},
];

const STATUS_LABEL: Record<OrderStatus, string> = {
  confirmed: 'Confirmed',
  crafting: 'Handcrafting',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const PAYMENT_METHOD_LABEL: Record<string, string> = {
  upi: 'UPI',
  razorpay: 'Razorpay',
  stripe: 'Stripe',
  paypal: 'PayPal',
  cod: 'Cash on Delivery',
};

interface OrdersViewProps {
  onShopClick: () => void;
  initialQuery?: string;
}

export function OrdersView({onShopClick, initialQuery = ''}: OrdersViewProps) {
  const {user, authReady, signIn, signOut, customerOrders, cancelOrder, pushToast} = useStore();
  const [trackingQuery, setTrackingQuery] = useState(initialQuery);
  const [liveTrackLoading, setLiveTrackLoading] = useState<string | null>(null);
  const [liveTracks, setLiveTracks] = useState<
    Record<
      string,
      {
        mode: 'live' | 'sandbox';
        currentStatus: string | null;
        edd?: string | null;
        message?: string;
        scans: {date: string; activity: string; location: string}[];
      }
    >
  >({});

  useEffect(() => {
    setTrackingQuery(initialQuery);
  }, [initialQuery]);

  const handleToggleLiveTrack = async (orderId: string, awb: string) => {
    if (liveTracks[orderId]) {
      setLiveTracks((prev) => {
        const next = {...prev};
        delete next[orderId];
        return next;
      });
      return;
    }
    setLiveTrackLoading(orderId);
    try {
      const res = await fetch(`/api/shipping/track/${encodeURIComponent(awb)}`);
      const data = (await res.json()) as {
        mode?: 'live' | 'sandbox';
        currentStatus?: string | null;
        edd?: string | null;
        message?: string;
        error?: string;
        scans?: {date: string; activity: string; location: string}[];
      };
      if (!res.ok) {
        throw new Error(data.error || 'Unable to load live tracking updates.');
      }
      setLiveTracks((prev) => ({
        ...prev,
        [orderId]: {
          mode: data.mode === 'live' ? 'live' : 'sandbox',
          currentStatus: data.currentStatus ?? null,
          edd: data.edd ?? null,
          message: data.message,
          scans: Array.isArray(data.scans) ? data.scans : [],
        },
      }));
    } catch (err) {
      pushToast(
        'Tracking unavailable',
        err instanceof Error ? err.message : 'Please try the courier link.',
        'error',
      );
    } finally {
      setLiveTrackLoading(null);
    }
  };

  const filteredOrders = useMemo(() => {
    const q = trackingQuery.trim().toLowerCase();
    if (!q) return customerOrders;
    return customerOrders.filter(
      (order) =>
        order.orderNumber.toLowerCase().includes(q) ||
        order.trackingNumber.toLowerCase().includes(q) ||
        order.items.some((item) => item.name.toLowerCase().includes(q)),
    );
  }, [customerOrders, trackingQuery]);

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 text-center text-sm text-[#6B655E]">
        Loading your orders...
      </div>
    );
  }

  if (!user) {
    return (
      <section className="max-w-lg mx-auto px-4 sm:px-6 py-14 sm:py-24 text-center">
        <img
          src={BRAND_LOGO}
          alt={BRAND_NAME}
          className="h-16 sm:h-20 w-auto aspect-[3/2] object-cover mx-auto mb-4 sm:mb-5 border border-[#7A232E]/20"
        />
        <Package className="w-6 h-6 text-[#7A232E] stroke-[1.5] mx-auto mb-2" />
        <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#1F1D1B]">
          Track Your Orders
        </h1>
        <p className="mt-2 text-[13px] sm:text-sm text-[#6B655E] leading-relaxed">
          Sign in with Google to view live progress from studio crafting to doorstep delivery.
        </p>
        <div className="mt-7 flex justify-center">
          <GoogleSignInButton
            onClick={() => void signIn()}
            label="Sign in with Google"
            fullWidth={false}
          />
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-10 pt-5 pb-10 sm:py-14">
      <div className="flex items-end justify-between gap-3 pb-4 sm:pb-6 border-b border-[#1F1D1B]/10">
        <div className="min-w-0">
          <p className="text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.16em] text-[#6B655E]">
            Account History
            {customerOrders.length > 0 ? (
              <span className="ml-1.5 font-mono text-[#7A232E]">
                ({customerOrders.length})
              </span>
            ) : null}
          </p>
          <h1 className="mt-0.5 sm:mt-1 font-serif text-[28px] sm:text-4xl font-medium text-[#1F1D1B] leading-tight">
            Your Orders
          </h1>
          <p className="mt-0.5 text-[12.5px] sm:text-sm text-[#6B655E] truncate">
            {user.email}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="shrink-0 min-h-[36px] flex items-center text-[10.5px] sm:text-[11px] font-medium uppercase tracking-[0.12em] text-[#6B655E] hover:text-[#7A232E] underline underline-offset-4 cursor-pointer"
        >
          Sign out
        </button>
      </div>

      {/* Dedicated Track Order lookup */}
      {customerOrders.length > 0 ? (
        <div className="mt-4 sm:mt-6 bg-white border border-[#1F1D1B]/10 p-3.5 sm:p-5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <label
              htmlFor="orders-track-lookup"
              className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#7A232E] inline-flex items-center gap-1.5"
            >
              <Truck className="w-3.5 h-3.5 shrink-0" strokeWidth={1.7} />
              <span>Track Order ID or Courier Code</span>
            </label>
            {trackingQuery ? (
              <button
                type="button"
                onClick={() => setTrackingQuery('')}
                className="text-[10px] uppercase tracking-[0.12em] text-[#6B655E] hover:text-[#1F1D1B] inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <X className="w-3 h-3" />
                <span>Clear</span>
              </button>
            ) : null}
          </div>
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-[#6B655E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.6}
            />
            <input
              id="orders-track-lookup"
              type="search"
              value={trackingQuery}
              onChange={(e) => setTrackingQuery(e.target.value)}
              placeholder="Order ID, tracking code, or bouquet"
              className="w-full min-h-[44px] pl-9 pr-3 rounded-none bg-[#FAF9F7] border border-[#E6E1D9] text-base sm:text-sm text-[#1F1D1B] placeholder:text-[13px] sm:placeholder:text-sm placeholder:text-[#6B655E]/70 focus:outline-none focus:border-[#7A232E]"
            />
          </div>
        </div>
      ) : null}

      {customerOrders.length === 0 ? (
        <div className="py-20 text-center">
          <p className="font-serif text-3xl font-medium text-[#1F1D1B]">No orders yet</p>
          <p className="mt-1.5 text-sm text-[#6B655E]">
            Once you place an order, every crafting and shipping step appears here.
          </p>
          <button
            type="button"
            onClick={onShopClick}
            className="mt-6 min-h-[44px] px-6 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.14em] hover:bg-[#5E1A23] cursor-pointer"
          >
            Explore Bouquets
          </button>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="mt-6 py-14 text-center border border-[#1F1D1B]/10 bg-[#F3F1ED]/50 px-4">
          <p className="font-serif text-2xl font-medium text-[#1F1D1B]">
            No matching order found
          </p>
          <p className="mt-1.5 text-sm text-[#6B655E]">
            Check your Order ID or tracking number and try again.
          </p>
          <button
            type="button"
            onClick={() => setTrackingQuery('')}
            className="mt-4 text-[11px] font-medium uppercase tracking-[0.14em] text-[#7A232E] underline underline-offset-4 cursor-pointer"
          >
            Show all orders
          </button>
        </div>
      ) : (
        <div className="mt-4 sm:mt-6 space-y-4 sm:space-y-6">
          {filteredOrders.map((order) => {
            const currentIdx = STATUS_STEPS.findIndex((s) => s.id === order.status);
            const isCancelled = order.status === 'cancelled';
            const isDelivered = order.status === 'delivered';
            const paymentMethodLabel =
              PAYMENT_METHOD_LABEL[order.paymentMethod] || order.paymentMethod.toUpperCase();
            const paymentStatusLabel =
              order.paymentStatus === 'paid_test'
                ? 'Test Mode Paid'
                : order.paymentStatus === 'cod_pending'
                  ? 'Pay on Delivery'
                  : order.paymentStatus === 'paid'
                    ? 'Paid'
                    : order.paymentStatus;

            return (
              <article
                key={order.id}
                className="bg-white border border-[#1F1D1B]/10 rounded-none p-4 sm:p-6 space-y-4 sm:space-y-5"
              >
                {/* Header: Order ID + Status + Date on left, Total pinned right */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-mono text-[13px] sm:text-sm font-medium text-[#1F1D1B] tabular-nums">
                        {order.orderNumber}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 uppercase tracking-[0.08em] text-[9.5px] sm:text-[10px] font-medium border ${
                          isCancelled
                            ? 'text-[#7A232E] border-[#7A232E]/25 bg-[#7A232E]/[0.05]'
                            : isDelivered
                              ? 'text-[#105B3D] border-[#105B3D]/25 bg-[#105B3D]/[0.06]'
                              : 'text-[#7A232E] border-[#7A232E]/20 bg-[#7A232E]/[0.05]'
                        }`}
                      >
                        {STATUS_LABEL[order.status]}
                      </span>
                    </div>
                    <p className="mt-1 text-[11.5px] sm:text-xs text-[#6B655E]">
                      {formatTimestamp(order.createdAt)} · {paymentMethodLabel} · {paymentStatusLabel}
                    </p>
                  </div>

                  <span className="shrink-0 font-mono text-[17px] sm:text-lg font-medium text-[#1F1D1B] tabular-nums leading-tight">
                    {formatMoney(order.total)}
                  </span>
                </div>

                {/* Centered 4-step tracking progress bar */}
                {!isCancelled ? (
                  <ol className="grid grid-cols-4 pt-2 pb-1">
                    {STATUS_STEPS.map((step, idx) => {
                      const done = idx <= currentIdx;
                      const prevDone = idx <= currentIdx;
                      const nextDone = idx < currentIdx;
                      const barColorDone = isDelivered ? 'bg-[#105B3D]' : 'bg-[#7A232E]';
                      return (
                        <li key={step.id} className="relative flex flex-col items-center">
                          {/* Left connector */}
                          {idx > 0 ? (
                            <span
                              aria-hidden="true"
                              className={`absolute top-3 left-0 w-1/2 h-[2px] -translate-y-1/2 ${
                                prevDone ? barColorDone : 'bg-[#E6E1D9]'
                              }`}
                            />
                          ) : null}
                          {/* Right connector */}
                          {idx < STATUS_STEPS.length - 1 ? (
                            <span
                              aria-hidden="true"
                              className={`absolute top-3 right-0 w-1/2 h-[2px] -translate-y-1/2 ${
                                nextDone ? barColorDone : 'bg-[#E6E1D9]'
                              }`}
                            />
                          ) : null}
                          <span
                            className={`relative z-10 w-6 h-6 rounded-none flex items-center justify-center shrink-0 border font-mono text-[11px] ${
                              done
                                ? isDelivered
                                  ? 'bg-[#105B3D] border-[#105B3D] text-[#FAF9F7]'
                                  : 'bg-[#7A232E] border-[#7A232E] text-[#FAF9F7]'
                                : 'bg-[#FAF9F7] border-[#B8B1A8] text-[#6B655E]'
                            }`}
                          >
                            {done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                          </span>
                          <span
                            className={`mt-2 text-center text-[9.5px] sm:text-[10px] uppercase tracking-[0.06em] sm:tracking-[0.08em] font-medium leading-tight ${
                              done ? 'text-[#1F1D1B]' : 'text-[#6B655E]'
                            }`}
                          >
                            {step.label}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                ) : null}

                {order.trackingNumber
                  ? (() => {
                      const parsed = parseEkartTracking(order.trackingNumber);
                      const trackUrl = getEkartTrackUrl(parsed.awb);
                      const liveData = liveTracks[order.id];
                      const isLoadingLive = liveTrackLoading === order.id;
                      return (
                        <div className="pt-3 border-t border-[#1F1D1B]/10 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#1F1D1B]">
                            <div className="flex items-center gap-2 min-w-0">
                              <Truck className="w-4 h-4 text-[#7A232E] shrink-0" strokeWidth={1.6} />
                              {parsed.courier ? (
                                <span className="px-1.5 py-0.5 text-[9.5px] font-medium uppercase tracking-[0.08em] bg-[#FAF9F7] border border-[#1F1D1B]/15 text-[#1F1D1B] shrink-0">
                                  {parsed.courier}
                                </span>
                              ) : (
                                <span className="uppercase tracking-[0.08em] text-[10px] text-[#6B655E] shrink-0">
                                  Tracking:
                                </span>
                              )}
                              <span className="font-mono font-medium truncate">
                                {parsed.awb || order.trackingNumber}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  const copyVal = parsed.awb || order.trackingNumber;
                                  void navigator.clipboard?.writeText(copyVal);
                                  pushToast('Tracking copied', copyVal, 'success');
                                }}
                                className="min-h-[32px] px-2 inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.1em] text-[#1F1D1B] border border-[#E6E1D9] hover:border-[#7A232E] cursor-pointer"
                              >
                                <Copy className="w-3 h-3" strokeWidth={1.7} />
                                <span>Copy</span>
                              </button>
                              {parsed.awb ? (
                                <button
                                  type="button"
                                  disabled={isLoadingLive}
                                  onClick={() => void handleToggleLiveTrack(order.id, parsed.awb)}
                                  className="min-h-[32px] px-2 inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.1em] text-[#7A232E] border border-[#7A232E]/25 hover:bg-[#7A232E]/[0.05] disabled:opacity-60 cursor-pointer"
                                >
                                  {isLoadingLive ? (
                                    <Loader2 className="w-3 h-3 animate-spin" strokeWidth={1.7} />
                                  ) : null}
                                  <span>{liveData ? 'Hide' : 'Live Status'}</span>
                                </button>
                              ) : null}
                              {trackUrl ? (
                                <a
                                  href={trackUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="min-h-[32px] px-2 inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.1em] bg-[#7A232E] text-[#FAF9F7] hover:bg-[#5E1A23]"
                                >
                                  <span>Track</span>
                                  <ExternalLink className="w-3 h-3" strokeWidth={1.7} />
                                </a>
                              ) : null}
                            </div>
                          </div>

                          {liveData ? (
                            <div className="bg-[#FAF9F7] border border-[#1F1D1B]/10 p-3 space-y-2 text-xs">
                              {liveData.mode === 'sandbox' ? (
                                <p className="text-[#6B655E]">
                                  {liveData.message ||
                                    'Live Ekart scan updates will appear here once Ekart is connected.'}
                                </p>
                              ) : (
                                <>
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-medium text-[#1F1D1B]">
                                      {liveData.currentStatus || 'In Transit'}
                                    </span>
                                    {liveData.edd ? (
                                      <span className="font-mono text-[10.5px] text-[#6B655E]">
                                        Est. {liveData.edd}
                                      </span>
                                    ) : null}
                                  </div>
                                  {liveData.scans.length > 0 ? (
                                    <ul className="divide-y divide-[#1F1D1B]/10 pt-1">
                                      {liveData.scans.map((scan, scanIdx) => (
                                        <li key={scanIdx} className="py-1.5 space-y-0.5">
                                          <p className="text-[11.5px] text-[#1F1D1B]">
                                            {scan.activity}
                                          </p>
                                          <p className="text-[10.5px] text-[#6B655E]">
                                            {[scan.location, scan.date].filter(Boolean).join(' · ')}
                                          </p>
                                        </li>
                                      ))}
                                    </ul>
                                  ) : (
                                    <p className="text-[11px] text-[#6B655E]">
                                      No courier scans recorded yet.
                                    </p>
                                  )}
                                </>
                              )}
                            </div>
                          ) : null}
                        </div>
                      );
                    })()
                  : null}

                <ul className="divide-y divide-[#1F1D1B]/10 border-t border-[#1F1D1B]/10">
                  {order.items.map((item, idx) => (
                    <li key={`${item.productId}-${idx}`} className="py-3 flex items-center gap-3">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-12 h-14 object-cover bg-[#F3F1ED] border border-[#1F1D1B]/10 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-serif text-[16px] sm:text-[17px] font-medium text-[#1F1D1B] truncate leading-snug">
                          {item.name}
                        </p>
                        <p className="mt-0.5 font-mono text-[11.5px] sm:text-xs text-[#6B655E] tabular-nums">
                          Qty {item.quantity} · {formatMoney(item.unitPrice)}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-[13px] sm:text-sm font-medium text-[#1F1D1B] tabular-nums">
                        {formatMoney(item.unitPrice * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                {order.giftCardNote ? (
                  <p className="text-xs text-[#6B655E] bg-[#FAF9F7] border border-[#1F1D1B]/8 px-3 py-2">
                    Card note: <span className="text-[#1F1D1B]">“{order.giftCardNote}”</span>
                  </p>
                ) : null}

                {order.status === 'confirmed' ? (
                  <div className="pt-3 border-t border-[#1F1D1B]/10 flex justify-end">
                    <button
                      type="button"
                      onClick={() => void cancelOrder(order.id)}
                      className="min-h-[38px] px-3.5 text-[10.5px] sm:text-[11px] font-medium uppercase tracking-[0.12em] text-[#7A232E] border border-[#7A232E]/25 hover:bg-[#7A232E]/[0.05] active:bg-[#7A232E]/[0.08] transition-colors cursor-pointer"
                    >
                      Cancel order
                    </button>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
