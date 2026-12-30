import {
  AlertCircle,
  ArrowLeft,
  BookmarkPlus,
  Check,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {useEffect, useState, type FormEvent} from 'react';
import {useStore} from '../context/StoreContext';
import {BRAND_LOGO, BRAND_NAME} from '../data/catalog';
import {
  formatMoney,
  getSizeTierOption,
  LIMITS,
  type Order,
  type PaymentMethod,
  type SavedAddress,
} from '../types';
import {GoogleSignInButton} from './GoogleSignInButton';

interface CartCheckoutDrawerProps {
  onOrderComplete: (order: Order) => void;
}

const FREE_SHIPPING_THRESHOLD = 999;
const FLAT_SHIPPING_FEE = 79;

function normalizeIndianPhone(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits.slice(0, 10);
}

function isValidIndianPhone(digits: string): boolean {
  return /^[6-9][0-9]{9}$/.test(digits) && !/^([6-9])\1{9}$/.test(digits);
}

function formatIndianPhoneDisplay(digits: string): string {
  if (digits.length !== 10) return digits;
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
}

export function CartCheckoutDrawer({onOrderComplete}: CartCheckoutDrawerProps) {
  const {
    user,
    signIn,
    openLoginPrompt,
    cart,
    cartSubtotal,
    isCartOpen,
    setCartOpen,
    cartInitialStep,
    updateCartQuantity,
    removeFromCart,
    placeOrder,
    savedAddresses,
    saveAddress,
    deleteAddress,
    pushToast,
  } = useStore();

  const [step, setStep] = useState<'bag' | 'checkout' | 'done'>('bag');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [saveForFuture, setSaveForFuture] = useState(true);
  const [addressLabelChoice, setAddressLabelChoice] = useState<'Home' | 'Work' | 'Other'>('Home');
  const [customAddressLabel, setCustomAddressLabel] = useState('');
  const [savingAddress, setSavingAddress] = useState(false);
  const [pinStatus, setPinStatus] = useState<
    'idle' | 'checking' | 'valid' | 'invalid' | 'unavailable'
  >('idle');
  const [pinMessage, setPinMessage] = useState('');
  const [giftCardNote, setGiftCardNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [gatewayConfig, setGatewayConfig] = useState({
    upiConfigured: false,
    razorpayConfigured: false,
    stripeConfigured: false,
    paypalConfigured: false,
    paypalMode: 'sandbox',
  });

  const verifyPinCode = async (rawPin: string): Promise<'valid' | 'invalid' | 'unavailable'> => {
    const cleanPin = rawPin.replace(/\D/g, '');
    if (!/^[1-9][0-9]{5}$/.test(cleanPin)) {
      setPinStatus('invalid');
      setPinMessage('Enter a valid 6-digit Indian PIN code (cannot start with 0).');
      return 'invalid';
    }

    setPinStatus('checking');
    setPinMessage('Verifying PIN code with India Post...');
    try {
      const res = await fetch(`/api/verify-pincode/${encodeURIComponent(cleanPin)}`);
      const data = (await res.json()) as {
        valid?: boolean | null;
        officeName?: string;
        district?: string;
        state?: string;
        cityState?: string;
        error?: string;
      };

      if (data.valid === true) {
        const locationLabel = [data.officeName, data.district, data.state]
          .filter(Boolean)
          .join(', ');
        setPinStatus('valid');
        setPinMessage(`Verified delivery area: ${locationLabel}`);
        if (data.cityState) {
          setCity((prev) => (prev.trim() ? prev : data.cityState || ''));
        }
        return 'valid';
      }

      if (data.valid === false) {
        setPinStatus('invalid');
        setPinMessage(
          data.error || 'PIN code not found in India Post directory. Please check and retry.',
        );
        return 'invalid';
      }

      setPinStatus('unavailable');
      setPinMessage('Format valid. India Post lookup is temporarily unreachable.');
      return 'unavailable';
    } catch {
      setPinStatus('unavailable');
      setPinMessage('Format valid. India Post lookup is temporarily unreachable.');
      return 'unavailable';
    }
  };

  useEffect(() => {
    const clean = postalCode.replace(/\D/g, '');
    if (!clean) {
      setPinStatus('idle');
      setPinMessage('');
      return;
    }
    if (clean.length < 6) {
      setPinStatus('idle');
      setPinMessage('Enter all 6 digits to verify delivery area.');
      return;
    }
    if (!/^[1-9][0-9]{5}$/.test(clean)) {
      setPinStatus('invalid');
      setPinMessage('Indian PIN codes cannot start with 0.');
      return;
    }

    const timer = setTimeout(() => {
      void verifyPinCode(clean);
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postalCode]);

  useEffect(() => {
    if (isCartOpen) {
      fetch('/api/payments/config')
        .then((r) => r.json())
        .then((data) => setGatewayConfig(data))
        .catch(() => {});
    }
  }, [isCartOpen]);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.displayName || '');
      setCustomerEmail((prev) => prev || user.email || '');
    }
  }, [user]);

  useEffect(() => {
    if (isCartOpen) {
      setStep(cartInitialStep);
      setError('');
    } else {
      setStep('bag');
      setError('');
    }
  }, [isCartOpen, cartInitialStep]);

  const applySavedAddress = (saved: SavedAddress) => {
    setSelectedAddressId(saved.id);
    setCustomerName(saved.customerName);
    setPhone(normalizeIndianPhone(saved.phone));
    setAddress(saved.address);
    setCity(saved.city);
    setPostalCode(saved.postalCode);
    setSaveForFuture(false);
    const labelNorm = saved.label.trim();
    if (labelNorm === 'Home' || labelNorm === 'Work') {
      setAddressLabelChoice(labelNorm);
      setCustomAddressLabel('');
    } else {
      setAddressLabelChoice('Other');
      setCustomAddressLabel(labelNorm);
    }
    setError('');
  };

  const handleUseNewAddress = () => {
    setSelectedAddressId(null);
    setAddress('');
    setCity('');
    setPostalCode('');
    setPinStatus('idle');
    setPinMessage('');
    setSaveForFuture(true);
    setAddressLabelChoice('Home');
    setCustomAddressLabel('');
    setError('');
  };

  // Auto-fill the most recently used saved address once when opening checkout with an empty address
  useEffect(() => {
    if (
      isCartOpen &&
      step === 'checkout' &&
      !selectedAddressId &&
      !address.trim() &&
      !postalCode.trim() &&
      savedAddresses.length > 0
    ) {
      applySavedAddress(savedAddresses[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCartOpen, step, savedAddresses.length]);

  if (!isCartOpen || !user) return null;

  const shippingFee =
    cart.length === 0 || cartSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_FEE;
  const orderTotal = cartSubtotal + shippingFee;
  const remainingForFreeShip = Math.max(0, FREE_SHIPPING_THRESHOLD - cartSubtotal);

  const normalizedPhone = normalizeIndianPhone(phone);
  const phoneValid = isValidIndianPhone(normalizedPhone);
  const phoneStatus: 'idle' | 'incomplete' | 'valid' | 'invalid' = !normalizedPhone
    ? 'idle'
    : normalizedPhone.length < 10
      ? /^[0-5]/.test(normalizedPhone)
        ? 'invalid'
        : 'incomplete'
      : phoneValid
        ? 'valid'
        : 'invalid';
  const emailVerifiedByGoogle =
    Boolean(user.email) &&
    customerEmail.trim().toLowerCase() === user.email!.trim().toLowerCase();

  const effectiveAddressLabel =
    addressLabelChoice === 'Other'
      ? (customAddressLabel.trim() || 'Other').slice(0, 32)
      : addressLabelChoice;

  const canSaveCurrentAddress =
    customerName.trim().length > 0 &&
    isValidIndianPhone(normalizedPhone) &&
    address.trim().length >= 3 &&
    city.trim().length > 0 &&
    /^[1-9][0-9]{5}$/.test(postalCode.replace(/\D/g, ''));

  const handleSaveAddressNow = async () => {
    setError('');
    if (!canSaveCurrentAddress) {
      setError('Fill in name, valid 10-digit mobile, address, city, and 6-digit PIN to save.');
      return;
    }
    setSavingAddress(true);
    try {
      const saved = await saveAddress({
        label: effectiveAddressLabel,
        customerName,
        phone: `+91 ${normalizedPhone}`,
        address,
        city,
        postalCode,
      });
      setSelectedAddressId(saved.id);
      setSaveForFuture(false);
      pushToast('Address saved', `Saved as "${saved.label}" for future orders.`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save address.');
    } finally {
      setSavingAddress(false);
    }
  };

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!user) {
      setError('Please sign in with Google to link this order to your account for tracking.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      setError('Please enter a valid email address for order receipts.');
      return;
    }

    if (!isValidIndianPhone(normalizedPhone)) {
      setError('Please enter a valid 10-digit Indian mobile number starting with 6–9.');
      return;
    }

    const cleanPin = postalCode.replace(/\D/g, '');
    if (!/^[1-9][0-9]{5}$/.test(cleanPin)) {
      setPinStatus('invalid');
      setPinMessage('Enter a valid 6-digit Indian PIN code (cannot start with 0).');
      setError('Please enter a valid 6-digit Indian PIN code before placing your order.');
      return;
    }

    if (pinStatus !== 'valid' && pinStatus !== 'unavailable') {
      const checkResult = await verifyPinCode(cleanPin);
      if (checkResult === 'invalid') {
        setError('Invalid PIN code — order blocked to prevent fake or undeliverable orders.');
        return;
      }
    }

    setSubmitting(true);
    try {
      let paymentRef = 'COD';
      let paymentStatus: 'paid_test' | 'cod_pending' = 'cod_pending';

      if (paymentMethod === 'upi') {
        const res = await fetch('/api/payments/upi-intent', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            amount: orderTotal,
            orderNumber: 'PENDING',
          }),
        });
        const data = (await res.json()) as {
          error?: string;
          paymentRef?: string;
          paymentStatus?: 'paid_test';
        };
        if (!res.ok || !data.paymentRef) {
          throw new Error(data.error || 'UPI payment initialization failed.');
        }
        paymentRef = data.paymentRef;
        paymentStatus = data.paymentStatus || 'paid_test';
      } else if (paymentMethod === 'razorpay') {
        const res = await fetch('/api/payments/razorpay-order', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            amount: orderTotal,
            orderNumber: 'PENDING',
          }),
        });
        const data = (await res.json()) as {
          error?: string;
          paymentRef?: string;
          paymentStatus?: 'paid_test';
        };
        if (!res.ok || !data.paymentRef) {
          throw new Error(data.error || 'Razorpay order initialization failed.');
        }
        paymentRef = data.paymentRef;
        paymentStatus = data.paymentStatus || 'paid_test';
      } else if (paymentMethod === 'stripe') {
        const res = await fetch('/api/payments/stripe-intent', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            amount: orderTotal,
            currency: 'inr',
            customerEmail,
            orderNumber: 'PENDING',
          }),
        });
        const data = (await res.json()) as {
          error?: string;
          paymentRef?: string;
          paymentStatus?: 'paid_test';
        };
        if (!res.ok || !data.paymentRef) {
          throw new Error(data.error || 'Stripe payment initialization failed.');
        }
        paymentRef = data.paymentRef;
        paymentStatus = data.paymentStatus || 'paid_test';
      } else if (paymentMethod === 'paypal') {
        const res = await fetch('/api/payments/paypal-order', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            amount: orderTotal,
            currency: 'INR',
            orderNumber: 'PENDING',
          }),
        });
        const data = (await res.json()) as {
          error?: string;
          paymentRef?: string;
          paymentStatus?: 'paid_test';
        };
        if (!res.ok || !data.paymentRef) {
          throw new Error(data.error || 'PayPal checkout initialization failed.');
        }
        paymentRef = data.paymentRef;
        paymentStatus = data.paymentStatus || 'paid_test';
      }

      const created = await placeOrder({
        customerName,
        customerEmail: customerEmail.trim(),
        phone: `+91 ${normalizedPhone}`,
        address,
        city,
        postalCode,
        giftCardNote,
        paymentMethod,
        paymentStatus,
        paymentRef,
        shippingFee,
      });

      if (saveForFuture && !selectedAddressId) {
        try {
          await saveAddress({
            label: effectiveAddressLabel,
            customerName,
            phone: `+91 ${normalizedPhone}`,
            address,
            city,
            postalCode,
          });
        } catch {
          // Non-blocking: order already succeeded
        }
      }

      setConfirmedOrder(created);
      setStep('done');
      pushToast(
        `Order ${created.orderNumber} confirmed`,
        'Live tracking is now ready in your Orders tab.',
        'success',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout could not be completed.');
    } finally {
      setSubmitting(false);
    }
  };

  const stepIndex = step === 'bag' ? 0 : step === 'checkout' ? 1 : 2;
  const inputCls =
    'w-full min-h-[44px] px-3.5 rounded-none bg-white border border-[#E6E1D9] text-base sm:text-sm text-[#1F1D1B] placeholder:text-[#6B655E]/70 focus:outline-none focus:border-[#7A232E]';
  const labelCls =
    'block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6B655E] mb-1.5';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-[#1F1D1B]/50 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag and checkout"
      onClick={() => setCartOpen(false)}
    >
      <div
        className="w-full sm:max-w-md max-h-[92vh] sm:max-h-full sm:h-full bg-[#FAF9F7] rounded-t-2xl sm:rounded-none sm:border-l border-[#1F1D1B]/10 flex flex-col animate-sheet-up sm:animate-drawer-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header + mobile drag handle + step progress */}
        <div className="bg-[#FAF9F7] border-b border-[#1F1D1B]/10 shrink-0 rounded-t-2xl sm:rounded-none">
          <div className="sm:hidden w-10 h-1 rounded-full bg-[#B8B1A8] mx-auto mt-2.5" />
          <div className="h-14 px-5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              {step === 'checkout' ? (
                <button
                  type="button"
                  onClick={() => setStep('bag')}
                  aria-label="Back to bag"
                  className="p-1.5 -ml-1.5 hover:bg-[#F3F1ED] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" strokeWidth={1.6} />
                </button>
              ) : null}
              <h2 className="font-serif text-2xl font-medium text-[#1F1D1B]">
                {step === 'bag'
                  ? 'Your Bag'
                  : step === 'checkout'
                    ? 'Checkout'
                    : 'Thank You'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setCartOpen(false)}
              aria-label="Close drawer"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center hover:bg-[#F3F1ED] active:scale-[0.94] cursor-pointer"
            >
              <X className="w-5 h-5" strokeWidth={1.6} />
            </button>
          </div>

          <div className="px-5 pb-3.5 flex items-center gap-2">
            {['Bag', 'Details', 'Receipt'].map((label, idx) => (
              <div key={label} className="flex-1 flex flex-col gap-1.5">
                <div
                  className={`h-[2px] transition-colors ${
                    idx <= stepIndex ? 'bg-[#7A232E]' : 'bg-[#E6E1D9]'
                  }`}
                />
                <span
                  className={`text-[10px] font-medium uppercase tracking-[0.12em] ${
                    idx === stepIndex ? 'text-[#1F1D1B]' : 'text-[#6B655E]'
                  }`}
                >
                  {label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {step === 'bag' ? (
            cart.length === 0 ? (
              <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center py-10">
                <ShoppingBag className="w-9 h-9 text-[#B8B1A8] stroke-1 mb-3" />
                <p className="font-serif text-2xl font-medium text-[#1F1D1B]">
                  Your bag is empty
                </p>
                <p className="mt-1.5 text-sm text-[#6B655E] max-w-xs">
                  Add a handmade sunflower or velvet bouquet to get started.
                </p>
                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                  className="mt-6 min-h-[44px] px-6 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.14em] hover:bg-[#5E1A23] active:scale-[0.98] transition-all cursor-pointer"
                >
                  Browse Bouquets
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-[#6B655E] pb-3 border-b border-[#1F1D1B]/10">
                  {remainingForFreeShip > 0 ? (
                    <>
                      Add{' '}
                      <span className="font-mono text-[#1F1D1B]">
                        {formatMoney(remainingForFreeShip)}
                      </span>{' '}
                      more for free pan-India delivery.
                    </>
                  ) : (
                    <span className="text-[#105B3D] font-medium">
                      Your order qualifies for free pan-India delivery.
                    </span>
                  )}
                </p>

                <ul className="divide-y divide-[#1F1D1B]/10">
                  {cart.map((item) => {
                    const tier = item.sizeTier || 'standard';
                    const tierLabel = getSizeTierOption(tier).label;
                    return (
                    <li key={`${item.productId}__${tier}`} className="py-4 flex gap-3.5">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-20 h-24 object-cover bg-[#F3F1ED] border border-[#1F1D1B]/10 shrink-0"
                      />
                      <div className="flex-1 min-w-0 flex flex-col">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-serif text-[18px] font-medium text-[#1F1D1B] leading-snug">
                            {item.name}
                          </h3>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.productId, tier)}
                            aria-label={`Remove ${item.name} (${tierLabel})`}
                            className="p-1 text-[#6B655E] hover:text-[#7A232E] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={1.6} />
                          </button>
                        </div>
                        <span className="text-[11px] uppercase tracking-[0.08em] text-[#6B655E] mt-0.5">
                          {item.category}
                          {item.sizeTier ? ` · ${tierLabel}` : ''}
                        </span>
                        {item.giftNote ? (
                          <span className="text-xs text-[#7A232E] mt-1 truncate">
                            Card: “{item.giftNote}”
                          </span>
                        ) : null}

                        <div className="mt-auto pt-2.5 flex items-center justify-between">
                          <div className="flex items-center border border-[#1F1D1B]/15 bg-white h-8">
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item.productId, item.quantity - 1, tier)}
                              aria-label="Decrease quantity"
                              className="w-7 h-full flex items-center justify-center hover:bg-[#F3F1ED] cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-6 text-center font-mono text-xs font-medium tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item.productId, item.quantity + 1, tier)}
                              aria-label="Increase quantity"
                              className="w-7 h-full flex items-center justify-center hover:bg-[#F3F1ED] cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <span className="font-mono text-sm font-medium text-[#1F1D1B] tabular-nums">
                            {formatMoney(item.price * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </li>
                    );
                  })}
                </ul>
              </div>
            )
          ) : step === 'checkout' ? (
            <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-6">
              {!user ? (
                <div className="p-4 bg-[#F3F1ED] border border-[#1F1D1B]/10">
                  <p className="text-sm font-medium text-[#1F1D1B]">
                    Sign in to track your delivery
                  </p>
                  <p className="mt-1 text-xs text-[#6B655E] leading-relaxed">
                    Your receipt and live studio tracking alerts stay safely connected to your Google account.
                  </p>
                  <div className="mt-3">
                    <GoogleSignInButton onClick={() => void signIn()} label="Sign in with Google" />
                  </div>
                </div>
              ) : null}

              <fieldset className="space-y-3.5">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <legend className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#1F1D1B]">
                    Delivery details
                  </legend>
                  {savedAddresses.length > 0 ? (
                    <button
                      type="button"
                      onClick={handleUseNewAddress}
                      className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.12em] text-[#7A232E] hover:underline underline-offset-4 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" strokeWidth={2} />
                      <span>New Address</span>
                    </button>
                  ) : null}
                </div>

                {/* Saved addresses picker */}
                {savedAddresses.length > 0 ? (
                  <div className="space-y-2 pb-1">
                    <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#6B655E]">
                      Saved Addresses ({savedAddresses.length})
                    </p>
                    <div className="space-y-2">
                      {savedAddresses.map((saved) => {
                        const active = selectedAddressId === saved.id;
                        return (
                          <div
                            key={saved.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => applySavedAddress(saved)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                applySavedAddress(saved);
                              }
                            }}
                            className={`flex items-start gap-2.5 p-3 border cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#7A232E]/[0.04] border-[#7A232E]'
                                : 'bg-white border-[#E6E1D9] hover:border-[#B8B1A8]'
                            }`}
                          >
                            <MapPin
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                active ? 'text-[#7A232E]' : 'text-[#6B655E]'
                              }`}
                              strokeWidth={1.6}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[10px] font-medium uppercase tracking-[0.12em] px-1.5 py-0.5 bg-[#F3F1ED] text-[#1F1D1B]">
                                  {saved.label}
                                </span>
                                {active ? (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[#7A232E]">
                                    <Check className="w-3 h-3" strokeWidth={2.2} />
                                    Selected
                                  </span>
                                ) : null}
                              </div>
                              <p className="mt-1 text-[13px] font-medium text-[#1F1D1B] truncate">
                                {saved.customerName}{' '}
                                <span className="font-mono text-[11.5px] font-normal text-[#6B655E]">
                                  · {saved.phone}
                                </span>
                              </p>
                              <p className="text-[11.5px] text-[#6B655E] leading-snug line-clamp-2">
                                {saved.address}, {saved.city} — {saved.postalCode}
                              </p>
                            </div>
                            <button
                              type="button"
                              aria-label={`Delete ${saved.label} address`}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (selectedAddressId === saved.id) {
                                  setSelectedAddressId(null);
                                }
                                void deleteAddress(saved.id);
                              }}
                              className="p-1.5 text-[#6B655E] hover:text-[#7A232E] cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                <div>
                  <label htmlFor="checkout-name" className={labelCls}>
                    Full Name
                  </label>
                  <input
                    id="checkout-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    required
                    minLength={1}
                    maxLength={LIMITS.NAME_MAX}
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      setSelectedAddressId(null);
                    }}
                    placeholder="Enter your full name"
                    className={inputCls}
                  />
                </div>

                <div>
                  <label htmlFor="checkout-email" className={labelCls}>
                    Email Address
                  </label>
                  <div className="relative">
                    <input
                      id="checkout-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      minLength={3}
                      maxLength={200}
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.com"
                      className={`${inputCls} ${emailVerifiedByGoogle ? 'pr-9 border-[#105B3D]/50' : ''}`}
                    />
                    {emailVerifiedByGoogle ? (
                      <span
                        title="Verified via Google sign-in"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#105B3D]" strokeWidth={1.8} />
                      </span>
                    ) : null}
                  </div>
                  {emailVerifiedByGoogle ? (
                    <p className="mt-1 text-[11px] text-[#105B3D]">
                      Verified email from your Google account
                    </p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="checkout-phone" className={labelCls}>
                    Mobile Number (+91)
                  </label>
                  <div
                    className={`flex items-stretch bg-white border focus-within:border-[#7A232E] transition-colors ${
                      phoneStatus === 'invalid'
                        ? 'border-[#7A232E] focus-within:border-[#7A232E]'
                        : phoneStatus === 'valid'
                          ? 'border-[#105B3D] focus-within:border-[#105B3D]'
                          : 'border-[#E6E1D9]'
                    }`}
                  >
                    <span className="px-3 flex items-center text-sm font-mono font-medium text-[#3F3A35] bg-[#F3F1ED] border-r border-[#E6E1D9] select-none">
                      +91
                    </span>
                    <input
                      id="checkout-phone"
                      name="phone"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      pattern="[6-9][0-9]{9}"
                      required
                      minLength={10}
                      maxLength={10}
                      value={normalizedPhone}
                      onChange={(e) => {
                        setPhone(normalizeIndianPhone(e.target.value));
                        setSelectedAddressId(null);
                        setError('');
                      }}
                      placeholder="10-digit mobile number"
                      aria-invalid={phoneStatus === 'invalid'}
                      aria-describedby="phone-status"
                      className="flex-1 min-w-0 min-h-[44px] px-3 bg-white text-base sm:text-sm font-mono tabular-nums text-[#1F1D1B] placeholder:font-sans placeholder:text-[#6B655E]/70 focus:outline-none"
                    />
                    <span className="w-9 flex items-center justify-center shrink-0 pointer-events-none">
                      {phoneStatus === 'valid' ? (
                        <CheckCircle2 className="w-4 h-4 text-[#105B3D]" strokeWidth={1.8} />
                      ) : phoneStatus === 'invalid' ? (
                        <AlertCircle className="w-4 h-4 text-[#7A232E]" strokeWidth={1.8} />
                      ) : null}
                    </span>
                  </div>
                  {phoneStatus === 'valid' ? (
                    <p id="phone-status" className="mt-1 text-[11px] text-[#105B3D]">
                      Valid mobile number: {formatIndianPhoneDisplay(normalizedPhone)}
                    </p>
                  ) : phoneStatus === 'invalid' ? (
                    <p id="phone-status" className="mt-1 text-[11px] text-[#7A232E] font-medium">
                      Enter a valid 10-digit Indian mobile number starting with 6–9.
                    </p>
                  ) : phoneStatus === 'incomplete' ? (
                    <p id="phone-status" className="mt-1 text-[11px] text-[#6B655E]">
                      {10 - normalizedPhone.length} more digit{10 - normalizedPhone.length === 1 ? '' : 's'} required.
                    </p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="checkout-address" className={labelCls}>
                    Delivery Address
                  </label>
                  <input
                    id="checkout-address"
                    name="street-address"
                    type="text"
                    autoComplete="street-address"
                    required
                    minLength={3}
                    maxLength={LIMITS.ADDRESS_MAX}
                    value={address}
                    onChange={(e) => {
                      setAddress(e.target.value);
                      setSelectedAddressId(null);
                    }}
                    placeholder="House/Flat no., building, area, landmark"
                    className={inputCls}
                  />
                </div>

                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="checkout-city" className={labelCls}>
                        City &amp; State
                      </label>
                      <input
                        id="checkout-city"
                        name="address-level2"
                        type="text"
                        autoComplete="address-level2"
                        required
                        minLength={1}
                        maxLength={LIMITS.CITY_MAX}
                        value={city}
                        onChange={(e) => {
                          setCity(e.target.value);
                          setSelectedAddressId(null);
                        }}
                        placeholder="City & State"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label htmlFor="checkout-pin" className={labelCls}>
                        PIN Code
                      </label>
                      <div className="relative">
                        <input
                          id="checkout-pin"
                          name="postal-code"
                          type="text"
                          inputMode="numeric"
                          autoComplete="postal-code"
                          pattern="[1-9][0-9]{5}"
                          required
                          minLength={6}
                          maxLength={6}
                          value={postalCode}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                            setPostalCode(digits);
                            setSelectedAddressId(null);
                            setError('');
                          }}
                          placeholder="6-digit PIN"
                          aria-invalid={pinStatus === 'invalid'}
                          aria-describedby="pincode-status"
                          className={`${inputCls} pr-9 font-mono tabular-nums ${
                            pinStatus === 'invalid'
                              ? 'border-[#7A232E] focus:border-[#7A232E]'
                              : pinStatus === 'valid'
                                ? 'border-[#105B3D] focus:border-[#105B3D]'
                                : ''
                          }`}
                        />
                        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                          {pinStatus === 'checking' ? (
                            <Loader2 className="w-4 h-4 text-[#6B655E] animate-spin" />
                          ) : pinStatus === 'valid' ? (
                            <CheckCircle2 className="w-4 h-4 text-[#105B3D]" strokeWidth={1.8} />
                          ) : pinStatus === 'invalid' ? (
                            <AlertCircle className="w-4 h-4 text-[#7A232E]" strokeWidth={1.8} />
                          ) : null}
                        </span>
                      </div>
                    </div>
                  </div>
                  {pinMessage ? (
                    <p
                      id="pincode-status"
                      className={`text-[11px] leading-snug ${
                        pinStatus === 'valid'
                          ? 'text-[#105B3D]'
                          : pinStatus === 'invalid'
                            ? 'text-[#7A232E] font-medium'
                            : 'text-[#6B655E]'
                      }`}
                    >
                      {pinMessage}
                    </p>
                  ) : null}
                </div>

                {/* Save Address for Reuse */}
                {!selectedAddressId ? (
                  <div className="bg-[#F3F1ED]/70 border border-[#E6E1D9] p-3 space-y-2.5">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={saveForFuture}
                        onChange={(e) => setSaveForFuture(e.target.checked)}
                        className="accent-[#7A232E] w-4 h-4 shrink-0"
                      />
                      <span className="text-xs font-medium text-[#1F1D1B]">
                        Save this address for future orders
                      </span>
                    </label>

                    {saveForFuture ? (
                      <div className="space-y-2 pt-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(['Home', 'Work', 'Other'] as const).map((lbl) => (
                            <button
                              key={lbl}
                              type="button"
                              onClick={() => setAddressLabelChoice(lbl)}
                              className={`px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] border cursor-pointer transition-colors ${
                                addressLabelChoice === lbl
                                  ? 'bg-[#1F1D1B] border-[#1F1D1B] text-[#FAF9F7]'
                                  : 'bg-white border-[#E6E1D9] text-[#6B655E] hover:border-[#1F1D1B]'
                              }`}
                            >
                              {lbl}
                            </button>
                          ))}
                          <button
                            type="button"
                            disabled={savingAddress || !canSaveCurrentAddress}
                            onClick={() => void handleSaveAddressNow()}
                            className="ml-auto inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] border border-[#7A232E]/40 text-[#7A232E] bg-white hover:bg-[#7A232E] hover:text-[#FAF9F7] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                          >
                            <BookmarkPlus className="w-3 h-3" strokeWidth={1.8} />
                            <span>{savingAddress ? 'Saving...' : 'Save Now'}</span>
                          </button>
                        </div>
                        {addressLabelChoice === 'Other' ? (
                          <input
                            type="text"
                            maxLength={32}
                            value={customAddressLabel}
                            onChange={(e) => setCustomAddressLabel(e.target.value)}
                            placeholder="Label (e.g. Parents, Hostel)"
                            className="w-full min-h-[38px] px-3 rounded-none bg-white border border-[#E6E1D9] text-xs text-[#1F1D1B] placeholder:text-[#6B655E]/70 focus:outline-none focus:border-[#7A232E]"
                          />
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}
                <div>
                  <label htmlFor="checkout-note" className={labelCls}>
                    Greeting Card Note (Optional)
                  </label>
                  <input
                    id="checkout-note"
                    name="giftCardNote"
                    type="text"
                    maxLength={LIMITS.NOTE_MAX}
                    value={giftCardNote}
                    onChange={(e) => setGiftCardNote(e.target.value)}
                    placeholder="Write a message for the recipient"
                    className={inputCls}
                  />
                </div>
              </fieldset>

              <fieldset className="space-y-2.5">
                <legend className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#1F1D1B] flex items-center gap-1.5 mb-2">
                  <Lock className="w-3.5 h-3.5 text-[#7A232E]" strokeWidth={1.6} />
                  Payment method
                </legend>

                {[
                  {
                    id: 'upi' as const,
                    label: 'UPI (GPay, PhonePe, Paytm)',
                    desc: gatewayConfig.upiConfigured
                      ? 'Instant UPI transfer'
                      : 'Instant UPI transfer (Sandbox Mode)',
                    icon: Lock,
                  },
                  {
                    id: 'razorpay' as const,
                    label: 'Razorpay',
                    desc: gatewayConfig.razorpayConfigured
                      ? 'Cards, NetBanking & Wallets (Live)'
                      : 'Cards, NetBanking & Wallets (Test Mode)',
                    icon: CreditCard,
                  },
                  {
                    id: 'stripe' as const,
                    label: 'Stripe (Cards)',
                    desc: gatewayConfig.stripeConfigured
                      ? 'International & Indian cards (Live)'
                      : 'International & Indian cards (Test Mode)',
                    icon: CreditCard,
                  },
                  {
                    id: 'paypal' as const,
                    label: 'PayPal',
                    desc: gatewayConfig.paypalConfigured
                      ? `PayPal Express (${gatewayConfig.paypalMode})`
                      : 'PayPal Express (Sandbox Mode)',
                    icon: Lock,
                  },
                  {
                    id: 'cod' as const,
                    label: 'Cash on Delivery (COD)',
                    desc: 'Pay in cash when your bouquet arrives',
                    icon: Truck,
                  },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = paymentMethod === opt.id;
                  return (
                    <label
                      key={opt.id}
                      className={`flex items-start gap-3 p-3.5 border cursor-pointer transition-colors bg-white ${
                        active
                          ? 'border-[#7A232E]'
                          : 'border-[#E6E1D9] hover:border-[#B8B1A8]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value={opt.id}
                        checked={active}
                        onChange={() => setPaymentMethod(opt.id)}
                        className="mt-1 accent-[#7A232E]"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-[#1F1D1B]">{opt.label}</span>
                          <Icon className="w-4 h-4 text-[#6B655E]" strokeWidth={1.6} />
                        </div>
                        <span className="block text-xs text-[#6B655E] mt-0.5">{opt.desc}</span>
                      </div>
                    </label>
                  );
                })}

                {paymentMethod !== 'cod' ? (
                  <p className="text-xs text-[#6B655E] leading-relaxed pt-1">
                    When live merchant keys are not configured on the server, orders record a verified sandbox payment reference without charging any account.
                  </p>
                ) : null}
              </fieldset>

              {error ? <p className="text-xs text-[#7A232E] font-medium">{error}</p> : null}
            </form>
          ) : confirmedOrder ? (
            <div className="py-8 text-center space-y-5">
              <img
                src={BRAND_LOGO}
                alt={BRAND_NAME}
                className="h-16 w-auto aspect-[3/2] object-cover mx-auto border border-[#7A232E]/20"
              />
              <CheckCircle2 className="w-9 h-9 text-[#105B3D] mx-auto stroke-[1.6]" />
              <div>
                <h3 className="font-serif text-3xl font-medium text-[#1F1D1B]">
                  Order <span className="font-mono text-2xl">{confirmedOrder.orderNumber}</span>
                </h3>
                <p className="mt-1.5 text-sm text-[#6B655E]">
                  {BRAND_NAME} has received your order and will begin preparing it shortly.
                </p>
              </div>

              <div className="text-left bg-white border border-[#1F1D1B]/10 p-5 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#6B655E]">Payment</span>
                  <span className="font-medium capitalize text-[#1F1D1B]">
                    {confirmedOrder.paymentMethod === 'cod'
                      ? 'Cash on Delivery'
                      : confirmedOrder.paymentMethod}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#6B655E]">Reference</span>
                  <span className="font-mono text-xs text-[#1F1D1B] truncate">
                    {confirmedOrder.paymentRef}
                  </span>
                </div>
                <div className="flex justify-between pt-2.5 border-t border-[#1F1D1B]/10">
                  <span className="font-medium text-[#1F1D1B]">Total</span>
                  <span className="font-mono font-medium text-[#1F1D1B] tabular-nums">
                    {formatMoney(confirmedOrder.total)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  onOrderComplete(confirmedOrder);
                }}
                className="w-full min-h-[48px] rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.14em] hover:bg-[#5E1A23] active:scale-[0.98] transition-all cursor-pointer"
              >
                Track My Order
              </button>
            </div>
          ) : null}
        </div>

        {/* Sticky Footer totals & CTA */}
        {step !== 'done' && cart.length > 0 ? (
          <div className="px-5 pt-4 pb-5 pb-safe bg-[#FAF9F7] border-t border-[#1F1D1B]/10 space-y-3 shrink-0">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#6B655E]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatMoney(cartSubtotal)}</span>
              </div>
              <div className="flex justify-between text-[#6B655E]">
                <span>Delivery</span>
                <span className="font-mono tabular-nums">
                  {shippingFee === 0 ? 'Free' : formatMoney(shippingFee)}
                </span>
              </div>
              <div className="flex justify-between font-medium text-[#1F1D1B] pt-2 border-t border-[#1F1D1B]/10">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatMoney(orderTotal)}</span>
              </div>
            </div>

            {step === 'bag' ? (
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    setCartOpen(false);
                    openLoginPrompt('Sign in with your Google account to continue to checkout.');
                    return;
                  }
                  setStep('checkout');
                }}
                className="w-full min-h-[48px] rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.14em] hover:bg-[#5E1A23] active:scale-[0.98] transition-all cursor-pointer"
              >
                Continue to Checkout
              </button>
            ) : (
              <button
                type="submit"
                form="checkout-form"
                disabled={
                  submitting ||
                  !user ||
                  phoneStatus === 'invalid' ||
                  pinStatus === 'invalid' ||
                  pinStatus === 'checking'
                }
                className="w-full min-h-[48px] rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.12em] hover:bg-[#5E1A23] active:scale-[0.98] disabled:bg-[#E6E1D9] disabled:text-[#6B655E] disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                {submitting ? (
                  'Placing Order...'
                ) : (
                  <span>
                    {paymentMethod === 'cod'
                      ? 'Place COD Order'
                      : paymentMethod === 'upi'
                        ? 'Pay via UPI'
                        : paymentMethod === 'razorpay'
                          ? 'Pay via Razorpay'
                          : `Pay with ${paymentMethod === 'stripe' ? 'Stripe' : 'PayPal'}`}{' '}
                    · <span className="font-mono tracking-normal tabular-nums">{formatMoney(orderTotal)}</span>
                  </span>
                )}
              </button>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
