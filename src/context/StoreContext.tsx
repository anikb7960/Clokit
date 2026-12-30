import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {STARTER_PRODUCTS} from '../data/catalog';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  BOOTSTRAPPED_ADMIN_UIDS,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  getEffectivePrice,
  getSizeTierOption,
  getTieredPrice,
  LIMITS,
  type BroadcastKind,
  type BroadcastNotification,
  type CartItem,
  type Order,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
  type Product,
  type ProductCategory,
  type ProductImage,
  type Review,
  type SavedAddress,
  type SizeTier,
  type UserNotification,
} from '../types';
import {isValidImageSrc, shrinkCoverImageIfNeeded} from '../utils/imageCompress';

export interface ToastMessage {
  id: string;
  title: string;
  message: string;
  kind: 'info' | 'success' | 'alert' | 'error';
}

interface PlaceOrderInput {
  customerName: string;
  customerEmail: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  giftCardNote: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentRef: string;
  shippingFee: number;
}

export interface SaveAddressInput {
  id?: string;
  label: string;
  customerName: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
}

interface ProductInput {
  id?: string;
  name: string;
  category: ProductCategory;
  description: string;
  materials: string;
  dimensions: string;
  price: number;
  flashSalePrice: number;
  isFlashSale: boolean;
  stock: number;
  imageUrl: string;
  galleryUrls?: string[];
  tag: string;
  active: boolean;
}

export interface AdminMember {
  uid: string;
  email: string;
  displayName: string;
  createdAt?: unknown;
}

export interface EmailAdminSignInResult {
  ok: boolean;
  error?: string;
  errorCode?: string;
  unauthorizedUid?: string;
  unauthorizedEmail?: string;
}

interface StoreContextValue {
  // Auth
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  isPasswordAdmin: boolean;
  signIn: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<EmailAdminSignInResult>;
  sendAdminPasswordReset: (email: string) => Promise<{ok: boolean; message: string}>;
  signOut: () => Promise<void>;
  authError: string;
  authErrorCode: string;
  clearAuthError: () => void;
  loginPromptOpen: boolean;
  loginPromptReason: string;
  openLoginPrompt: (reason?: string, onSuccess?: () => void) => void;
  closeLoginPrompt: () => void;

  // Data
  products: Product[];
  catalogIsPreview: boolean;
  productsLoading: boolean;
  reviews: Review[];
  customerOrders: Order[];
  adminOrders: Order[];
  broadcasts: BroadcastNotification[];
  userNotifications: UserNotification[];
  savedAddresses: SavedAddress[];
  unreadCount: number;

  // Cart & Wishlist
  wishlistIds: string[];
  toggleWishlist: (productId: string) => void;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  isCartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  cartInitialStep: 'bag' | 'checkout';
  openCheckout: () => void;
  addToCart: (product: Product, quantity?: number, giftNote?: string, sizeTier?: SizeTier) => void;
  updateCartQuantity: (productId: string, quantity: number, sizeTier?: SizeTier) => void;
  removeFromCart: (productId: string, sizeTier?: SizeTier) => void;
  clearCart: () => void;

  // Push Notifications & Toasts
  notificationPermission: NotificationPermission | 'unsupported';
  requestPushPermission: () => Promise<void>;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (title: string, message: string, kind?: ToastMessage['kind']) => void;

  // Customer Actions
  placeOrder: (input: PlaceOrderInput) => Promise<Order>;
  cancelOrder: (orderId: string) => Promise<void>;
  submitReview: (product: Product, rating: number, comment: string) => Promise<void>;
  deleteReview: (reviewId: string) => Promise<void>;
  markNotificationRead: (notifId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  saveAddress: (input: SaveAddressInput) => Promise<SavedAddress>;
  deleteAddress: (addressId: string) => Promise<void>;

  // Admin Actions
  publishStarterCatalog: () => Promise<void>;
  saveProduct: (input: ProductInput) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  getProductGallery: (productId: string) => Promise<string[]>;
  updateOrderStatus: (
    order: Order,
    status: OrderStatus,
    trackingNumber: string,
    paymentStatus?: PaymentStatus,
  ) => Promise<void>;
  sendBroadcast: (
    title: string,
    message: string,
    kind: BroadcastKind,
    promoCode?: string,
  ) => Promise<void>;
  deleteBroadcast: (broadcastId: string) => Promise<void>;
  adminMembers: AdminMember[];
  addAdminMember: (uid: string, email: string, displayName: string) => Promise<void>;
  removeAdminMember: (uid: string) => Promise<void>;
  refreshPublicCatalog: () => Promise<void>;
}

const CART_STORAGE_KEY = 'petal_loom_cart_v1';
const WISHLIST_STORAGE_KEY = 'petal_loom_wishlist_v1';
const StoreContext = createContext<StoreContextValue | null>(null);

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function makeOrderNumber(): string {
  const num = Math.floor(10000 + Math.random() * 90000);
  return `PL-${num}`;
}

function isTransientOfflineError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as {code?: unknown}).code || '').toLowerCase()
      : '';
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    code === 'unavailable' ||
    msg.includes('the client is offline') ||
    msg.includes('could not reach cloud firestore backend')
  );
}

function triggerNativeNotification(title: string, body: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      void navigator.serviceWorker.ready.then((reg) =>
        reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
        }),
      );
    } else {
      new Notification(title, {body, icon: '/pwa-192x192.png'});
    }
  } catch {
    // Some iframe sandboxes restrict native Notification popups; in-app toast always renders.
  }
}

export function StoreProvider({children}: {children: ReactNode}) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminMembers, setAdminMembers] = useState<AdminMember[]>([]);

  const [firestoreProducts, setFirestoreProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [broadcasts, setBroadcasts] = useState<BroadcastNotification[]>([]);
  const [userNotifications, setUserNotifications] = useState<UserNotification[]>([]);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);

  const [isCartOpen, setCartOpenRaw] = useState(false);
  const [cartInitialStep, setCartInitialStep] = useState<'bag' | 'checkout'>('bag');
  const [loginPromptOpen, setLoginPromptOpen] = useState(false);
  const [loginPromptReason, setLoginPromptReason] = useState('');
  const [authError, setAuthError] = useState('');
  const [authErrorCode, setAuthErrorCode] = useState('');
  const pendingActionRef = useRef<(() => void) | null>(null);
  const hydratedUidRef = useRef<string | null>(null);
  const emailAuthInFlightRef = useRef(false);

  const clearAuthError = useCallback(() => {
    setAuthError('');
    setAuthErrorCode('');
  }, []);

  const openLoginPrompt = useCallback((reason?: string, onSuccess?: () => void) => {
    setAuthError('');
    setAuthErrorCode('');
    setLoginPromptReason(
      reason ||
        'Sign in with your Google account to view your saved data, add bouquets to your bag, and place orders.',
    );
    pendingActionRef.current = onSuccess ?? null;
    setLoginPromptOpen(true);
  }, []);

  const closeLoginPrompt = useCallback(() => {
    pendingActionRef.current = null;
    setAuthError('');
    setAuthErrorCode('');
    setLoginPromptOpen(false);
  }, []);

  const setCartOpen = useCallback(
    (open: boolean) => {
      if (!open) {
        setCartInitialStep('bag');
        setCartOpenRaw(false);
        return;
      }
      if (!auth.currentUser) {
        openLoginPrompt('Sign in with your Google account to view your shopping bag.', () => {
          setCartInitialStep('bag');
          setCartOpenRaw(true);
        });
        return;
      }
      setCartInitialStep('bag');
      setCartOpenRaw(true);
    },
    [openLoginPrompt],
  );

  const openCheckout = useCallback(() => {
    if (!auth.currentUser) {
      openLoginPrompt('Sign in with your Google account to continue to checkout.', () => {
        setCartInitialStep('checkout');
        setCartOpenRaw(true);
      });
      return;
    }
    setCartInitialStep('checkout');
    setCartOpenRaw(true);
  }, [openLoginPrompt]);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported',
  );

  // Never hydrate or show bag/wishlist data when signed out.
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);

  // Remove legacy unscoped guest storage keys so logged-out sessions never display stale data.
  useEffect(() => {
    try {
      window.localStorage.removeItem(CART_STORAGE_KEY);
      window.localStorage.removeItem(WISHLIST_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (!user || hydratedUidRef.current !== user.uid) return;
    try {
      window.localStorage.setItem(
        `${WISHLIST_STORAGE_KEY}_${user.uid}`,
        JSON.stringify(wishlistIds),
      );
    } catch {
      // ignore storage quota errors
    }
  }, [user, wishlistIds]);

  const knownBroadcastIds = useRef<Set<string> | null>(null);
  const knownNotifIds = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!user || hydratedUidRef.current !== user.uid) return;
    try {
      window.localStorage.setItem(`${CART_STORAGE_KEY}_${user.uid}`, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [user, cart]);

  const pushToast = useCallback(
    (title: string, message: string, kind: ToastMessage['kind'] = 'info') => {
      const id = makeSafeId('toast');
      setToasts((prev) => [{id, title, message, kind}, ...prev].slice(0, 4));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5200);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const requestPushPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      pushToast(
        'In-app alerts active',
        'Your browser does not support system push alerts, so flash sale and order updates will appear right inside the app.',
        'info',
      );
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
      if (permission === 'granted') {
        pushToast(
          'Push alerts enabled',
          'You will receive notifications for flash sales and order tracking updates.',
          'success',
        );
        triggerNativeNotification(
          'Clockit alerts enabled',
          'We will notify you about new flash sales and order status updates.',
        );
      } else {
        pushToast(
          'System alerts blocked',
          'You can still view every flash sale and order update in the Alerts tab.',
          'info',
        );
      }
    } catch {
      pushToast(
        'In-app alerts active',
        'All flash sale and order notifications are live in your Alerts tab.',
        'info',
      );
    }
  }, [pushToast]);

  // Auth listener & profile/admin resolution
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        hydratedUidRef.current = null;
        setIsAdmin(false);
        setCart([]);
        setWishlistIds([]);
        setCartOpenRaw(false);
        setCartInitialStep('bag');
        setReviews([]);
        setBroadcasts([]);
        setCustomerOrders([]);
        setAdminOrders([]);
        setUserNotifications([]);
        setSavedAddresses([]);
        setAdminMembers([]);
        knownBroadcastIds.current = null;
        knownNotifIds.current = null;
        setAuthReady(true);
        return;
      }

      // Hydrate user-scoped cart and wishlist strictly after sign-in
      if (hydratedUidRef.current !== nextUser.uid) {
        let nextCart: CartItem[] = [];
        let nextWishlist: string[] = [];
        try {
          const savedCart = window.localStorage.getItem(`${CART_STORAGE_KEY}_${nextUser.uid}`);
          if (savedCart) {
            const parsed = JSON.parse(savedCart) as CartItem[];
            if (Array.isArray(parsed)) nextCart = parsed;
          }
          const savedWishlist = window.localStorage.getItem(
            `${WISHLIST_STORAGE_KEY}_${nextUser.uid}`,
          );
          if (savedWishlist) {
            const parsed = JSON.parse(savedWishlist) as string[];
            if (Array.isArray(parsed)) nextWishlist = parsed;
          }
        } catch {
          // ignore storage errors
        }
        hydratedUidRef.current = nextUser.uid;
        setCart(nextCart);
        setWishlistIds(nextWishlist);
      }

      // Resume any pending gated action (e.g. Add to Bag / Buy Now) after sign-in
      setLoginPromptOpen(false);
      if (pendingActionRef.current) {
        const resume = pendingActionRef.current;
        pendingActionRef.current = null;
        resume();
      }

      const isBootstrapped =
        (Boolean(nextUser.emailVerified) && nextUser.email === BOOTSTRAPPED_ADMIN_EMAIL) ||
        BOOTSTRAPPED_ADMIN_UIDS.includes(nextUser.uid);
      let adminFlag = isBootstrapped;

      if (!adminFlag) {
        try {
          const adminDoc = await getDoc(doc(db, 'admins', nextUser.uid));
          adminFlag = adminDoc.exists();
        } catch {
          adminFlag = false;
        }
      }

      // If an email/password sign-in flow is verifying role right now, let it handle rejection cleanly
      if (!emailAuthInFlightRef.current) {
        const isPasswordOnly =
          nextUser.providerData.some((p) => p.providerId === 'password') &&
          !nextUser.providerData.some((p) => p.providerId === 'google.com');
        if (isPasswordOnly && !adminFlag) {
          setIsAdmin(false);
          await firebaseSignOut(auth);
          setAuthReady(true);
          return;
        }
      }
      setIsAdmin(adminFlag);

      // Ensure user profile doc exists (non-blocking)
      if (nextUser.emailVerified && nextUser.email) {
        const userRef = doc(db, 'users', nextUser.uid);
        try {
          const snap = await getDoc(userRef);
          if (!snap.exists()) {
            await setDoc(userRef, {
              uid: nextUser.uid,
              displayName: (nextUser.displayName || 'Customer').slice(0, LIMITS.NAME_MAX),
              email: nextUser.email.slice(0, 200),
              role: 'customer',
              notificationsEnabled: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          console.warn('Could not sync user profile:', err);
        }
      }

      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Load public catalog (one-time fetch, refreshable)
  const refreshPublicCatalog = useCallback(async () => {
    setProductsLoading(true);
    try {
      const pq = query(collection(db, 'products'), limit(50));
      const snap = await getDocs(pq);
      const list = snap.docs.map((d) => d.data() as Product);
      list.sort((a, b) => Number(b.isFlashSale) - Number(a.isFlashSale));
      setFirestoreProducts(list);
    } catch (err) {
      if (isTransientOfflineError(err)) {
        console.warn('Firestore temporarily unreachable; showing starter bouquets until online.');
      } else {
        handleFirestoreError(err, OperationType.LIST, 'products');
      }
    } finally {
      setProductsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshPublicCatalog();
  }, [refreshPublicCatalog]);

  // Authenticated reviews (only load after login so customer data stays gated)
  const uid = user?.uid;
  const refreshReviews = useCallback(async () => {
    if (!auth.currentUser) {
      setReviews([]);
      return;
    }
    try {
      const rq = query(collection(db, 'reviews'), orderBy('createdAt', 'desc'), limit(50));
      const snap = await getDocs(rq);
      setReviews(snap.docs.map((d) => d.data() as Review));
    } catch {
      try {
        const rqFallback = query(collection(db, 'reviews'), limit(50));
        const snap = await getDocs(rqFallback);
        setReviews(snap.docs.map((d) => d.data() as Review));
      } catch (err) {
        console.warn('Unable to load reviews:', err);
      }
    }
  }, []);

  useEffect(() => {
    if (!authReady || !uid) {
      setReviews([]);
      return;
    }
    void refreshReviews();
  }, [authReady, uid, refreshReviews]);

  // Authenticated broadcasts (flash sales push alerts — hidden until login)
  useEffect(() => {
    if (!authReady || !uid) {
      setBroadcasts([]);
      knownBroadcastIds.current = null;
      return;
    }
    const bq = query(collection(db, 'broadcasts'), orderBy('createdAt', 'desc'), limit(25));
    const unsubscribe = onSnapshot(
      bq,
      (snapshot) => {
        const items = snapshot.docs.map((d) => d.data() as BroadcastNotification);
        if (knownBroadcastIds.current === null) {
          knownBroadcastIds.current = new Set(items.map((i) => i.id));
        } else {
          for (const item of items) {
            if (!knownBroadcastIds.current.has(item.id)) {
              knownBroadcastIds.current.add(item.id);
              pushToast(item.title, item.message, 'alert');
              triggerNativeNotification(item.title, item.message);
            }
          }
        }
        setBroadcasts(items);
      },
      (error) => {
        console.warn('Broadcast listener error:', error);
      },
    );
    return unsubscribe;
  }, [authReady, uid, pushToast]);

  // Authenticated customer orders (live sync for instant tracking updates)
  useEffect(() => {
    if (!authReady || !uid) return;
    const oq = query(collection(db, 'orders'), where('userId', '==', uid), limit(50));
    const unsubscribe = onSnapshot(
      oq,
      (snapshot) => {
        const list = snapshot.docs.map((d) => d.data() as Order);
        list.sort((a, b) => {
          const ta =
            a.createdAt && typeof a.createdAt === 'object' && 'seconds' in a.createdAt
              ? Number((a.createdAt as {seconds: number}).seconds)
              : 0;
          const tb =
            b.createdAt && typeof b.createdAt === 'object' && 'seconds' in b.createdAt
              ? Number((b.createdAt as {seconds: number}).seconds)
              : 0;
          return tb - ta;
        });
        setCustomerOrders(list);
      },
      (error) => {
        if (isTransientOfflineError(error)) {
          console.warn('Customer orders listener waiting to reconnect.');
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'orders');
      },
    );
    return unsubscribe;
  }, [authReady, uid]);

  // Authenticated private order tracking notifications
  useEffect(() => {
    if (!authReady || !uid) return;
    const path = `users/${uid}/notifications`;
    const nq = query(collection(db, path), orderBy('createdAt', 'desc'), limit(40));
    const unsubscribe = onSnapshot(
      nq,
      (snapshot) => {
        const list = snapshot.docs.map((d) => d.data() as UserNotification);
        if (knownNotifIds.current === null) {
          knownNotifIds.current = new Set(list.map((n) => n.id));
        } else {
          for (const item of list) {
            if (!knownNotifIds.current.has(item.id)) {
              knownNotifIds.current.add(item.id);
              pushToast(item.title, item.message, 'success');
              triggerNativeNotification(item.title, item.message);
            }
          }
        }
        setUserNotifications(list);
      },
      (error) => {
        console.warn('Notification listener error:', error);
      },
    );
    return unsubscribe;
  }, [authReady, uid, pushToast]);

  // Authenticated private saved delivery addresses
  useEffect(() => {
    if (!authReady || !uid) {
      setSavedAddresses([]);
      return;
    }
    const path = `users/${uid}/addresses`;
    const aq = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(15));
    const unsubscribe = onSnapshot(
      aq,
      (snapshot) => {
        setSavedAddresses(snapshot.docs.map((d) => d.data() as SavedAddress));
      },
      (error) => {
        console.warn('Saved addresses listener error:', error);
      },
    );
    return unsubscribe;
  }, [authReady, uid]);

  // Admin live orders feed
  useEffect(() => {
    if (!authReady || !uid || !isAdmin) return;
    const aq = query(collection(db, 'orders'), limit(100));
    const unsubscribe = onSnapshot(
      aq,
      (snapshot) => {
        const list = snapshot.docs.map((d) => d.data() as Order);
        list.sort((a, b) => {
          const ta =
            a.createdAt && typeof a.createdAt === 'object' && 'seconds' in a.createdAt
              ? Number((a.createdAt as {seconds: number}).seconds)
              : 0;
          const tb =
            b.createdAt && typeof b.createdAt === 'object' && 'seconds' in b.createdAt
              ? Number((b.createdAt as {seconds: number}).seconds)
              : 0;
          return tb - ta;
        });
        setAdminOrders(list);
      },
      (error) => {
        if (isTransientOfflineError(error)) {
          console.warn('Admin orders listener waiting to reconnect.');
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'orders');
      },
    );
    return unsubscribe;
  }, [authReady, uid, isAdmin]);

  // Admin members roster (only loaded for authorized admins)
  useEffect(() => {
    if (!authReady || !uid || !isAdmin) {
      setAdminMembers([]);
      return;
    }
    const mq = query(collection(db, 'admins'), limit(25));
    const unsubscribe = onSnapshot(
      mq,
      (snapshot) => {
        setAdminMembers(snapshot.docs.map((d) => d.data() as AdminMember));
      },
      (error) => {
        if (isTransientOfflineError(error)) return;
        console.warn('Admin roster listener error:', error);
      },
    );
    return unsubscribe;
  }, [authReady, uid, isAdmin]);

  // Compute live ratings on products from the reviews collection
  const catalogIsPreview = firestoreProducts.length === 0;
  const products = useMemo<Product[]>(() => {
    const base = catalogIsPreview
      ? STARTER_PRODUCTS.map((p) => ({...p}))
      : firestoreProducts.map((p) => ({...p}));
    const stats = new Map<string, {sum: number; count: number}>();
    for (const r of reviews) {
      const cur = stats.get(r.productId) ?? {sum: 0, count: 0};
      cur.sum += r.rating;
      cur.count += 1;
      stats.set(r.productId, cur);
    }
    return base.map((p) => {
      const s = stats.get(p.id);
      return s
        ? {...p, ratingAvg: Number((s.sum / s.count).toFixed(1)), reviewCount: s.count}
        : p;
    });
  }, [catalogIsPreview, firestoreProducts, reviews]);

  const signIn = useCallback(async () => {
    setAuthError('');
    setAuthErrorCode('');
    try {
      await signInWithPopup(auth, googleProvider);
      pushToast('Signed in', 'Welcome to Clockit.', 'success');
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as {code?: unknown}).code || '')
          : '';
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      let friendly = 'Google sign-in could not be completed. Please try again.';

      if (code === 'auth/unauthorized-domain') {
        friendly = host
          ? `This domain (${host}) is not authorized for Google Sign-In yet. Add it in Firebase Console → Authentication → Settings → Authorized domains.`
          : 'This domain is not authorized for Google Sign-In yet. Add your deployed domain in Firebase Console → Authentication → Settings → Authorized domains.';
      } else if (code === 'auth/popup-blocked') {
        friendly =
          'Your browser blocked the Google sign-in popup. Please allow popups for this site and tap Continue with Google again.';
      } else if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        friendly = 'Sign-in window closed before finishing.';
      } else if (code === 'auth/network-request-failed') {
        friendly = 'Network error while connecting to Google. Check your connection and retry.';
      } else if (code === 'auth/operation-not-allowed') {
        friendly =
          'Google Sign-In is disabled in Firebase Authentication. Enable Google under Sign-in method in Firebase Console.';
      } else if (error instanceof Error && error.message) {
        friendly = error.message;
      }

      setAuthErrorCode(code);
      setAuthError(friendly);
      pushToast('Sign-in failed', friendly, 'error');
    }
  }, [pushToast]);

  const signInWithEmail = useCallback(
    async (rawEmail: string, password: string): Promise<EmailAdminSignInResult> => {
      const cleanEmail = rawEmail.trim();
      if (!cleanEmail || !password) {
        return {ok: false, error: 'Enter both admin email and password.'};
      }
      emailAuthInFlightRef.current = true;
      try {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        const isBootstrapped =
          (Boolean(cred.user.emailVerified) && cred.user.email === BOOTSTRAPPED_ADMIN_EMAIL) ||
          BOOTSTRAPPED_ADMIN_UIDS.includes(cred.user.uid);
        let adminFlag = isBootstrapped;
        if (!adminFlag) {
          try {
            const adminDoc = await getDoc(doc(db, 'admins', cred.user.uid));
            adminFlag = adminDoc.exists();
          } catch {
            adminFlag = false;
          }
        }
        if (!adminFlag) {
          const deniedUid = cred.user.uid;
          const deniedEmail = cred.user.email || cleanEmail;
          await firebaseSignOut(auth);
          setIsAdmin(false);
          return {
            ok: false,
            unauthorizedUid: deniedUid,
            unauthorizedEmail: deniedEmail,
            error: `This email (${deniedEmail}) is not authorized as an admin yet.`,
          };
        }
        setIsAdmin(true);
        pushToast('Admin signed in', `Welcome, ${cred.user.email || cleanEmail}.`, 'success');
        return {ok: true};
      } catch (error) {
        const code =
          typeof error === 'object' && error !== null && 'code' in error
            ? String((error as {code?: unknown}).code || '')
            : '';
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        let friendly = 'Admin sign-in failed. Please check your email and password.';

        if (code === 'auth/operation-not-allowed') {
          friendly =
            'Email/Password sign-in is not enabled yet. Open Firebase Console → Authentication → Sign-in method and enable Email/Password.';
        } else if (
          code === 'auth/invalid-credential' ||
          code === 'auth/wrong-password' ||
          code === 'auth/user-not-found'
        ) {
          friendly = 'Invalid admin email or password.';
        } else if (code === 'auth/invalid-email') {
          friendly = 'Please enter a valid email address.';
        } else if (code === 'auth/too-many-requests') {
          friendly = 'Too many failed attempts. Please wait a few minutes and try again.';
        } else if (code === 'auth/user-disabled') {
          friendly = 'This admin account has been disabled in Firebase Authentication.';
        } else if (code === 'auth/unauthorized-domain') {
          friendly = host
            ? `This domain (${host}) is not authorized in Firebase Authentication → Settings → Authorized domains.`
            : 'This domain is not authorized in Firebase Authentication.';
        } else if (code === 'auth/network-request-failed') {
          friendly = 'Network error while signing in. Check your connection and try again.';
        }
        return {ok: false, error: friendly, errorCode: code};
      } finally {
        emailAuthInFlightRef.current = false;
      }
    },
    [pushToast],
  );

  const sendAdminPasswordReset = useCallback(
    async (rawEmail: string): Promise<{ok: boolean; message: string}> => {
      const cleanEmail = rawEmail.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return {ok: false, message: 'Enter your admin email address first.'};
      }
      try {
        await sendPasswordResetEmail(auth, cleanEmail);
        pushToast('Reset link sent', `Check ${cleanEmail} for a password reset email.`, 'success');
        return {
          ok: true,
          message: `Password reset email sent to ${cleanEmail}. Check your inbox (and spam folder).`,
        };
      } catch (error) {
        const code =
          typeof error === 'object' && error !== null && 'code' in error
            ? String((error as {code?: unknown}).code || '')
            : '';
        if (code === 'auth/invalid-email') {
          return {ok: false, message: 'Please enter a valid email address.'};
        }
        if (code === 'auth/too-many-requests') {
          return {ok: false, message: 'Too many requests. Please wait a few minutes and try again.'};
        }
        return {
          ok: false,
          message: 'Could not send reset email. Make sure this email exists in Firebase Authentication → Users.',
        };
      }
    },
    [pushToast],
  );

  const isPasswordAdmin = useMemo(
    () =>
      Boolean(
        user &&
          isAdmin &&
          user.providerData.some((p) => p.providerId === 'password') &&
          !user.providerData.some((p) => p.providerId === 'google.com'),
      ),
    [user, isAdmin],
  );

  const signOut = useCallback(async () => {
    setAuthError('');
    setAuthErrorCode('');
    await firebaseSignOut(auth);
    pushToast('Signed out', 'You have been signed out safely.', 'info');
  }, [pushToast]);

  // Cart actions (strictly require signed-in user; open Login popup otherwise)
  const addToCart = useCallback(
    (product: Product, quantity = 1, giftNote = '', sizeTier: SizeTier = 'standard') => {
      if (!auth.currentUser) {
        openLoginPrompt('Sign in with your Google account to add bouquets to your bag.', () => {
          addToCart(product, quantity, giftNote, sizeTier);
        });
        return;
      }
      const tierOption = getSizeTierOption(sizeTier);
      const price = getTieredPrice(getEffectivePrice(product), sizeTier);
      setCart((prev) => {
        const idx = prev.findIndex(
          (item) =>
            item.productId === product.id && (item.sizeTier || 'standard') === sizeTier,
        );
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            price,
            sizeTier,
            quantity: Math.min(20, updated[idx].quantity + quantity),
            giftNote: giftNote.trim().slice(0, LIMITS.NOTE_MAX) || updated[idx].giftNote,
          };
          return updated;
        }
        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            price,
            imageUrl: product.imageUrl,
            category: product.category,
            quantity: Math.max(1, Math.min(20, quantity)),
            giftNote: giftNote.trim().slice(0, LIMITS.NOTE_MAX),
            sizeTier,
          },
        ];
      });
      pushToast(
        'Added to bag',
        sizeTier === 'standard' ? product.name : `${product.name} · ${tierOption.label}`,
        'success',
      );
    },
    [openLoginPrompt, pushToast],
  );

  const updateCartQuantity = useCallback(
    (productId: string, quantity: number, sizeTier: SizeTier = 'standard') => {
      if (!auth.currentUser) {
        openLoginPrompt('Sign in with your Google account to update your bag.');
        return;
      }
      const matchesLine = (item: CartItem) =>
        item.productId === productId && (item.sizeTier || 'standard') === sizeTier;
      if (quantity <= 0) {
        setCart((prev) => prev.filter((item) => !matchesLine(item)));
        return;
      }
      setCart((prev) =>
        prev.map((item) =>
          matchesLine(item) ? {...item, quantity: Math.min(20, quantity)} : item,
        ),
      );
    },
    [openLoginPrompt],
  );

  const removeFromCart = useCallback(
    (productId: string, sizeTier: SizeTier = 'standard') => {
      if (!auth.currentUser) {
        openLoginPrompt('Sign in with your Google account to update your bag.');
        return;
      }
      setCart((prev) =>
        prev.filter(
          (item) =>
            !(item.productId === productId && (item.sizeTier || 'standard') === sizeTier),
        ),
      );
    },
    [openLoginPrompt],
  );

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const toggleWishlist = useCallback(
    (productId: string) => {
      if (!auth.currentUser) {
        openLoginPrompt('Sign in with your Google account to save bouquets to your wishlist.', () => {
          setWishlistIds((prev) => (prev.includes(productId) ? prev : [...prev, productId]));
        });
        return;
      }
      setWishlistIds((prev) => {
        const exists = prev.includes(productId);
        const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
        pushToast(
          exists ? 'Removed from wishlist' : 'Saved to wishlist',
          exists ? 'Updated your saved bouquets.' : 'Find it anytime under Wishlist Only.',
          'info',
        );
        return next;
      });
    },
    [openLoginPrompt, pushToast],
  );

  const visibleCart = useMemo(() => (user ? cart : []), [user, cart]);
  const visibleWishlistIds = useMemo(() => (user ? wishlistIds : []), [user, wishlistIds]);
  const cartCount = useMemo(
    () => visibleCart.reduce((sum, i) => sum + i.quantity, 0),
    [visibleCart],
  );
  const cartSubtotal = useMemo(
    () => visibleCart.reduce((sum, i) => sum + i.price * i.quantity, 0),
    [visibleCart],
  );

  const unreadCount = useMemo(
    () => userNotifications.filter((n) => !n.read).length,
    [userNotifications],
  );

  // Place order atomically with initial customer order-confirmation notification
  const placeOrder = useCallback(
    async (input: PlaceOrderInput): Promise<Order> => {
      if (!auth.currentUser) {
        throw new Error('Please sign in before placing your order.');
      }
      if (cart.length === 0) {
        throw new Error('Your shopping bag is empty.');
      }
      const orderId = makeSafeId('ord');
      const notifId = makeSafeId('ntf');
      const orderNumber = makeOrderNumber();
      const subtotal = Number(cartSubtotal.toFixed(2));
      const shippingFee = Number(Math.max(0, input.shippingFee).toFixed(2));
      const total = Number((subtotal + shippingFee).toFixed(2));

      const cleanName = input.customerName.trim().slice(0, LIMITS.NAME_MAX);
      const cleanEmail = input.customerEmail.trim().slice(0, 200);
      let rawPhoneDigits = input.phone.replace(/\D/g, '');
      if (rawPhoneDigits.length === 12 && rawPhoneDigits.startsWith('91')) {
        rawPhoneDigits = rawPhoneDigits.slice(2);
      } else if (rawPhoneDigits.length === 11 && rawPhoneDigits.startsWith('0')) {
        rawPhoneDigits = rawPhoneDigits.slice(1);
      }
      const cleanAddress = input.address.trim().slice(0, LIMITS.ADDRESS_MAX);
      const cleanCity = input.city.trim().slice(0, LIMITS.CITY_MAX);
      const cleanPostal = input.postalCode.trim().slice(0, LIMITS.POSTAL_MAX);

      if (cleanName.length < 1 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        throw new Error('Please enter your name and a valid email address.');
      }
      if (!/^[6-9][0-9]{9}$/.test(rawPhoneDigits) || /^([6-9])\1{9}$/.test(rawPhoneDigits)) {
        throw new Error('Please enter a valid 10-digit Indian mobile number starting with 6–9.');
      }
      if (cleanAddress.length < 3 || cleanCity.length < 1 || cleanPostal.length < 1) {
        throw new Error('Please fill in your complete delivery address.');
      }
      const cleanPhone = `+91 ${rawPhoneDigits}`.slice(0, LIMITS.PHONE_MAX);

      const orderPayload = {
        id: orderId,
        orderNumber,
        userId: auth.currentUser.uid,
        customerName: cleanName,
        customerEmail: cleanEmail,
        phone: cleanPhone,
        address: cleanAddress,
        city: cleanCity,
        postalCode: cleanPostal,
        giftCardNote: input.giftCardNote.trim().slice(0, LIMITS.NOTE_MAX),
        paymentMethod: input.paymentMethod,
        paymentStatus: input.paymentStatus,
        paymentRef: String(input.paymentRef || '').slice(0, 120),
        subtotal,
        shippingFee,
        total,
        status: 'confirmed' as OrderStatus,
        trackingNumber: '',
        items: cart.slice(0, LIMITS.MAX_ORDER_ITEMS).map((item) => {
          const tier = item.sizeTier || 'standard';
          const tierLabel = tier !== 'standard' ? ` (${getSizeTierOption(tier).label})` : '';
          return {
            productId: item.productId,
            name: `${item.name}${tierLabel}`.slice(0, LIMITS.NAME_MAX + 20),
            unitPrice: Number(item.price),
            quantity: Math.max(1, Math.round(item.quantity)),
            imageUrl: item.imageUrl,
            giftNote: String(item.giftNote || '').slice(0, LIMITS.NOTE_MAX),
          };
        }),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const notifPayload = {
        id: notifId,
        orderId,
        orderNumber,
        title: `Order ${orderNumber} Confirmed`,
        message: 'Thank you for your order. Our studio will begin handcrafting your bouquet soon.',
        status: 'confirmed' as OrderStatus,
        read: false,
        createdAt: serverTimestamp(),
      };

      try {
        await setDoc(doc(db, 'orders', orderId), orderPayload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
      }

      // Send initial order-confirmation notification cleanly (non-fatal if blocked)
      try {
        await setDoc(doc(db, 'users', auth.currentUser.uid, 'notifications', notifId), notifPayload);
      } catch (notifErr) {
        console.warn('Could not create initial order notification:', notifErr);
      }

      clearCart();
      return {...orderPayload, createdAt: new Date(), updatedAt: new Date()};
    },
    [cart, cartSubtotal, clearCart],
  );

  const cancelOrder = useCallback(
    async (orderId: string) => {
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
        pushToast('Order cancelled', 'Your order has been cancelled.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [pushToast],
  );

  const submitReview = useCallback(
    async (product: Product, rating: number, comment: string) => {
      if (!auth.currentUser) {
        throw new Error('Please sign in with Google to leave a review.');
      }
      if (catalogIsPreview) {
        throw new Error(
          'Publish the starter catalog from the Admin Panel first so customer reviews can be saved to the database.',
        );
      }
      const cleanComment = comment.trim().slice(0, LIMITS.REVIEW_MAX);
      if (cleanComment.length < LIMITS.REVIEW_MIN) {
        throw new Error('Please write a short review (at least 4 characters).');
      }
      const reviewId = makeSafeId('rev');
      const payload = {
        id: reviewId,
        productId: product.id,
        productName: product.name.slice(0, LIMITS.NAME_MAX),
        userId: auth.currentUser.uid,
        authorName: (auth.currentUser.displayName || 'Verified Customer').slice(0, LIMITS.AUTHOR_MAX),
        rating: Math.max(1, Math.min(5, Math.round(rating))),
        comment: cleanComment,
        createdAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'reviews', reviewId), payload);
        pushToast('Review published', 'Thank you for sharing your feedback.', 'success');
        await refreshReviews();
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `reviews/${reviewId}`);
      }
    },
    [catalogIsPreview, pushToast, refreshReviews],
  );

  const deleteReview = useCallback(
    async (reviewId: string) => {
      try {
        await deleteDoc(doc(db, 'reviews', reviewId));
        pushToast('Review removed', 'The review has been deleted.', 'info');
        await refreshReviews();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `reviews/${reviewId}`);
      }
    },
    [pushToast, refreshReviews],
  );

  const markNotificationRead = useCallback(async (notifId: string) => {
    if (!auth.currentUser) return;
    const path = `users/${auth.currentUser.uid}/notifications/${notifId}`;
    try {
      await updateDoc(doc(db, path), {read: true});
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    if (!auth.currentUser) return;
    const unread = userNotifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      for (const n of unread) {
        batch.update(doc(db, 'users', auth.currentUser.uid, 'notifications', n.id), {read: true});
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${auth.currentUser.uid}/notifications`);
    }
  }, [userNotifications]);

  // ---- Admin actions ----
  const publishStarterCatalog = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const batch = writeBatch(db);
      for (const item of STARTER_PRODUCTS) {
        batch.set(doc(db, 'products', item.id), {
          ...item,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await refreshPublicCatalog();
      pushToast(
        'Catalog published',
        'All 4 handmade bouquet listings are now live in Firestore.',
        'success',
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products');
    }
  }, [isAdmin, pushToast, refreshPublicCatalog]);

  const getProductGallery = useCallback(async (productId: string): Promise<string[]> => {
    try {
      const gq = query(
        collection(db, 'products', productId, 'gallery'),
        orderBy('sortOrder', 'asc'),
        limit(LIMITS.GALLERY_MAX_IMAGES),
      );
      const snap = await getDocs(gq);
      return snap.docs
        .map((d) => (d.data() as ProductImage).url)
        .filter((u) => typeof u === 'string' && isValidImageSrc(u));
    } catch {
      return [];
    }
  }, []);

  const saveProduct = useCallback(
    async (input: ProductInput) => {
      if (!isAdmin) throw new Error('Admin access required.');
      const id = input.id && input.id.trim() ? input.id.trim() : makeSafeId('bouquet');
      const existing = firestoreProducts.find((p) => p.id === id);

      const rawList = (
        input.galleryUrls && input.galleryUrls.length > 0 ? input.galleryUrls : [input.imageUrl]
      )
        .map((u) => u.trim())
        .filter((u) => u.length > 0)
        .slice(0, LIMITS.GALLERY_MAX_IMAGES);

      if (rawList.length === 0) {
        throw new Error('Add at least one product photo.');
      }
      for (const u of rawList) {
        if (!isValidImageSrc(u)) {
          throw new Error('Product photos must be uploaded images or valid https:// links.');
        }
        if (u.length > LIMITS.GALLERY_URL_MAX) {
          throw new Error('One of the photos is too large. Please upload a smaller image.');
        }
      }

      const coverUrl = await shrinkCoverImageIfNeeded(rawList[0], LIMITS.IMAGE_URL_MAX - 10000);

      const basePayload = {
        id,
        name: input.name.trim().slice(0, LIMITS.NAME_MAX),
        category: input.category,
        description: input.description.trim().slice(0, LIMITS.DESC_MAX),
        materials: input.materials.trim().slice(0, LIMITS.MATERIALS_MAX),
        dimensions: input.dimensions.trim().slice(0, LIMITS.DIMENSIONS_MAX),
        price: Number(input.price),
        flashSalePrice: Number(input.isFlashSale ? input.flashSalePrice : input.price),
        isFlashSale: Boolean(input.isFlashSale),
        stock: Math.max(0, Math.round(input.stock)),
        imageUrl: coverUrl,
        tag: input.tag.trim().slice(0, LIMITS.TAG_MAX),
        active: Boolean(input.active),
        ratingAvg: existing?.ratingAvg ?? 0,
        reviewCount: existing?.reviewCount ?? 0,
      };

      try {
        if (existing) {
          await updateDoc(doc(db, 'products', id), {
            name: basePayload.name,
            category: basePayload.category,
            description: basePayload.description,
            materials: basePayload.materials,
            dimensions: basePayload.dimensions,
            price: basePayload.price,
            flashSalePrice: basePayload.flashSalePrice,
            isFlashSale: basePayload.isFlashSale,
            stock: basePayload.stock,
            imageUrl: basePayload.imageUrl,
            tag: basePayload.tag,
            active: basePayload.active,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'products', id), {
            ...basePayload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        // Sync up to 5 ordered gallery slots cleanly
        const galleryBatch = writeBatch(db);
        rawList.forEach((url, idx) => {
          const slotId = `img-${idx}`;
          galleryBatch.set(doc(db, 'products', id, 'gallery', slotId), {
            id: slotId,
            url,
            sortOrder: idx,
            createdAt: serverTimestamp(),
          });
        });
        for (let idx = rawList.length; idx < LIMITS.GALLERY_MAX_IMAGES; idx += 1) {
          galleryBatch.delete(doc(db, 'products', id, 'gallery', `img-${idx}`));
        }
        await galleryBatch.commit();

        pushToast(
          existing ? 'Product updated' : 'Product created',
          basePayload.name,
          'success',
        );
        await refreshPublicCatalog();
      } catch (err) {
        handleFirestoreError(
          err,
          existing ? OperationType.UPDATE : OperationType.CREATE,
          `products/${id}`,
        );
      }
    },
    [firestoreProducts, isAdmin, pushToast, refreshPublicCatalog],
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      if (!isAdmin) return;
      try {
        const galleryBatch = writeBatch(db);
        for (let idx = 0; idx < LIMITS.GALLERY_MAX_IMAGES; idx += 1) {
          galleryBatch.delete(doc(db, 'products', productId, 'gallery', `img-${idx}`));
        }
        await galleryBatch.commit().catch(() => {});
        await deleteDoc(doc(db, 'products', productId));
        pushToast('Product deleted', 'Removed from catalog.', 'info');
        await refreshPublicCatalog();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
      }
    },
    [isAdmin, pushToast, refreshPublicCatalog],
  );

  const updateOrderStatus = useCallback(
    async (
      order: Order,
      status: OrderStatus,
      trackingNumber: string,
      paymentStatus?: PaymentStatus,
    ) => {
      if (!isAdmin) return;
      const cleanTracking = trackingNumber.trim().slice(0, LIMITS.TRACKING_MAX);
      const statusCopy: Record<OrderStatus, {title: string; message: string}> = {
        confirmed: {
          title: `Order ${order.orderNumber} Confirmed`,
          message: 'Your order is confirmed and queued in our flower studio.',
        },
        crafting: {
          title: `Handcrafting ${order.orderNumber}`,
          message: 'Our artisan is hand-twisting and arranging your bouquet right now.',
        },
        shipped: {
          title: `Order ${order.orderNumber} Shipped`,
          message: cleanTracking
            ? `Your bouquet is on its way! Tracking number: ${cleanTracking}.`
            : 'Your bouquet has been packed securely and dispatched.',
        },
        delivered: {
          title: `Order ${order.orderNumber} Delivered`,
          message: 'Your handmade bouquet has been delivered. Enjoy your forever blooms!',
        },
        cancelled: {
          title: `Order ${order.orderNumber} Cancelled`,
          message: 'This order was cancelled. Reach out if you have any questions.',
        },
      };

      const notifId = makeSafeId('ntf');
      try {
        const batch = writeBatch(db);
        const updates: Record<string, unknown> = {
          status,
          trackingNumber: cleanTracking,
          updatedAt: serverTimestamp(),
        };
        if (paymentStatus) updates.paymentStatus = paymentStatus;
        batch.update(doc(db, 'orders', order.id), updates);
        batch.set(doc(db, 'users', order.userId, 'notifications', notifId), {
          id: notifId,
          orderId: order.id,
          orderNumber: order.orderNumber,
          title: statusCopy[status].title,
          message: statusCopy[status].message,
          status,
          read: false,
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        pushToast('Order updated', `${order.orderNumber} moved to ${status}.`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
      }
    },
    [isAdmin, pushToast],
  );

  const sendBroadcast = useCallback(
    async (title: string, message: string, kind: BroadcastKind, promoCode = '') => {
      if (!isAdmin) return;
      const id = makeSafeId('bcast');
      try {
        await setDoc(doc(db, 'broadcasts', id), {
          id,
          title: title.trim().slice(0, LIMITS.TITLE_MAX),
          message: message.trim().slice(0, LIMITS.MESSAGE_MAX),
          kind,
          promoCode: promoCode.trim().toUpperCase().slice(0, LIMITS.PROMO_MAX),
          createdAt: serverTimestamp(),
        });
        pushToast('Notification sent', 'Customers will receive this alert immediately.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `broadcasts/${id}`);
      }
    },
    [isAdmin, pushToast],
  );

  const deleteBroadcast = useCallback(
    async (broadcastId: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'broadcasts', broadcastId));
        pushToast('Alert deleted', 'Broadcast notification removed.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `broadcasts/${broadcastId}`);
      }
    },
    [isAdmin, pushToast],
  );

  const saveAddress = useCallback(
    async (input: SaveAddressInput): Promise<SavedAddress> => {
      if (!auth.currentUser) {
        throw new Error('Please sign in with Google to save delivery addresses.');
      }
      const cleanLabel = (input.label.trim() || 'Home').slice(0, 32);
      const cleanName = input.customerName.trim().slice(0, LIMITS.NAME_MAX);
      let rawPhoneDigits = input.phone.replace(/\D/g, '');
      if (rawPhoneDigits.length === 12 && rawPhoneDigits.startsWith('91')) {
        rawPhoneDigits = rawPhoneDigits.slice(2);
      } else if (rawPhoneDigits.length === 11 && rawPhoneDigits.startsWith('0')) {
        rawPhoneDigits = rawPhoneDigits.slice(1);
      }
      const cleanAddress = input.address.trim().slice(0, LIMITS.ADDRESS_MAX);
      const cleanCity = input.city.trim().slice(0, LIMITS.CITY_MAX);
      const cleanPostal = input.postalCode.replace(/\D/g, '').slice(0, 6);

      if (cleanName.length < 1) {
        throw new Error('Please enter the recipient full name.');
      }
      if (!/^[6-9][0-9]{9}$/.test(rawPhoneDigits) || /^([6-9])\1{9}$/.test(rawPhoneDigits)) {
        throw new Error('Please enter a valid 10-digit Indian mobile number starting with 6–9.');
      }
      if (cleanAddress.length < 3 || cleanCity.length < 1) {
        throw new Error('Please enter the delivery address and city.');
      }
      if (!/^[1-9][0-9]{5}$/.test(cleanPostal)) {
        throw new Error('Please enter a valid 6-digit Indian PIN code.');
      }

      const cleanPhone = `+91 ${rawPhoneDigits}`.slice(0, LIMITS.PHONE_MAX);
      const uidNow = auth.currentUser.uid;
      const isUpdate = Boolean(input.id);
      const addressId = input.id && /^[a-zA-Z0-9_-]{1,128}$/.test(input.id)
        ? input.id
        : makeSafeId('addr');
      const ref = doc(db, `users/${uidNow}/addresses/${addressId}`);

      try {
        if (isUpdate) {
          await updateDoc(ref, {
            label: cleanLabel,
            customerName: cleanName,
            phone: cleanPhone,
            address: cleanAddress,
            city: cleanCity,
            postalCode: cleanPostal,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            id: addressId,
            label: cleanLabel,
            customerName: cleanName,
            phone: cleanPhone,
            address: cleanAddress,
            city: cleanCity,
            postalCode: cleanPostal,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        return {
          id: addressId,
          label: cleanLabel,
          customerName: cleanName,
          phone: cleanPhone,
          address: cleanAddress,
          city: cleanCity,
          postalCode: cleanPostal,
        };
      } catch (err) {
        handleFirestoreError(
          err,
          isUpdate ? OperationType.UPDATE : OperationType.CREATE,
          `users/${uidNow}/addresses/${addressId}`,
        );
      }
    },
    [],
  );

  const deleteAddress = useCallback(
    async (addressId: string) => {
      if (!auth.currentUser) return;
      const uidNow = auth.currentUser.uid;
      try {
        await deleteDoc(doc(db, `users/${uidNow}/addresses/${addressId}`));
        pushToast('Address removed', 'Deleted from your saved addresses.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${uidNow}/addresses/${addressId}`);
      }
    },
    [pushToast],
  );

  const addAdminMember = useCallback(
    async (rawUid: string, rawEmail: string, rawDisplayName: string) => {
      if (!isAdmin) throw new Error('Admin access required.');
      const cleanUid = rawUid.trim();
      const cleanEmail = rawEmail.trim().slice(0, 200);
      const cleanName = (rawDisplayName.trim() || cleanEmail.split('@')[0] || 'Admin').slice(
        0,
        LIMITS.NAME_MAX,
      );
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid)) {
        throw new Error('Enter a valid Firebase User UID (letters, numbers, - or _).');
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        throw new Error('Enter a valid admin email address.');
      }
      try {
        await setDoc(doc(db, 'admins', cleanUid), {
          uid: cleanUid,
          email: cleanEmail,
          displayName: cleanName,
          createdAt: serverTimestamp(),
        });
        pushToast('Admin added', `${cleanEmail} can now sign in to Studio Admin.`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `admins/${cleanUid}`);
      }
    },
    [isAdmin, pushToast],
  );

  const removeAdminMember = useCallback(
    async (memberUid: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'admins', memberUid));
        pushToast('Admin removed', 'Access revoked.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `admins/${memberUid}`);
      }
    },
    [isAdmin, pushToast],
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      user,
      authReady,
      isAdmin,
      isPasswordAdmin,
      signIn,
      signInWithEmail,
      sendAdminPasswordReset,
      signOut,
      authError,
      authErrorCode,
      clearAuthError,
      loginPromptOpen,
      loginPromptReason,
      openLoginPrompt,
      closeLoginPrompt,
      products,
      catalogIsPreview,
      productsLoading,
      reviews,
      customerOrders,
      adminOrders,
      broadcasts,
      userNotifications,
      savedAddresses,
      unreadCount,
      wishlistIds: visibleWishlistIds,
      toggleWishlist,
      cart: visibleCart,
      cartCount,
      cartSubtotal,
      isCartOpen,
      setCartOpen,
      cartInitialStep,
      openCheckout,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      notificationPermission,
      requestPushPermission,
      toasts,
      dismissToast,
      pushToast,
      placeOrder,
      cancelOrder,
      submitReview,
      deleteReview,
      markNotificationRead,
      markAllNotificationsRead,
      saveAddress,
      deleteAddress,
      publishStarterCatalog,
      saveProduct,
      deleteProduct,
      getProductGallery,
      updateOrderStatus,
      sendBroadcast,
      deleteBroadcast,
      adminMembers,
      addAdminMember,
      removeAdminMember,
      refreshPublicCatalog,
    }),
    [
      user,
      authReady,
      isAdmin,
      isPasswordAdmin,
      signIn,
      signInWithEmail,
      sendAdminPasswordReset,
      signOut,
      authError,
      authErrorCode,
      clearAuthError,
      loginPromptOpen,
      loginPromptReason,
      openLoginPrompt,
      closeLoginPrompt,
      products,
      catalogIsPreview,
      productsLoading,
      reviews,
      customerOrders,
      adminOrders,
      broadcasts,
      userNotifications,
      savedAddresses,
      unreadCount,
      visibleWishlistIds,
      toggleWishlist,
      visibleCart,
      cartCount,
      cartSubtotal,
      isCartOpen,
      setCartOpen,
      cartInitialStep,
      openCheckout,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      notificationPermission,
      requestPushPermission,
      toasts,
      dismissToast,
      pushToast,
      placeOrder,
      cancelOrder,
      submitReview,
      deleteReview,
      markNotificationRead,
      markAllNotificationsRead,
      saveAddress,
      deleteAddress,
      publishStarterCatalog,
      saveProduct,
      deleteProduct,
      getProductGallery,
      updateOrderStatus,
      sendBroadcast,
      deleteBroadcast,
      adminMembers,
      addAdminMember,
      removeAdminMember,
      refreshPublicCatalog,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
