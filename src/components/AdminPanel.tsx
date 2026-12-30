import {
  Bell,
  ExternalLink,
  LayoutDashboard,
  Loader2,
  Lock,
  Package,
  Pencil,
  Phone,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Trash2,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import {useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent} from 'react';
import {useStore} from '../context/StoreContext';
import {STUDIO_IMAGE_OPTIONS, STUDIO_IMAGES} from '../data/catalog';
import {auth, BOOTSTRAPPED_ADMIN_EMAIL, BOOTSTRAPPED_ADMIN_UIDS} from '../firebase';
import {compressImageFile, isValidImageSrc} from '../utils/imageCompress';
import {
  formatEkartTracking,
  getEkartTrackUrl,
  parseEkartTracking,
} from '../utils/shipping';
import {
  formatMoney,
  formatTimestamp,
  LIMITS,
  PRODUCT_CATEGORIES,
  type AdminSection,
  type BroadcastKind,
  type Order,
  type OrderStatus,
  type Product,
  type ProductCategory,
} from '../types';

const PAYMENT_LABELS: Record<string, string> = {
  upi: 'UPI',
  razorpay: 'Razorpay',
  stripe: 'Stripe',
  paypal: 'PayPal',
  cod: 'COD',
};

const ORDER_STATUS_BADGE: Record<OrderStatus, string> = {
  confirmed: 'text-[#7A232E] border-[#7A232E]/25 bg-[#7A232E]/[0.05]',
  crafting: 'text-[#8F6E30] border-[#C79F56]/40 bg-[#C79F56]/[0.09]',
  shipped: 'text-[#1F1D1B] border-[#1F1D1B]/25 bg-[#F3F1ED]',
  delivered: 'text-[#105B3D] border-[#105B3D]/25 bg-[#105B3D]/[0.06]',
  cancelled: 'text-[#6B655E] border-[#1F1D1B]/15 bg-[#F3F1ED]',
};

interface AdminPanelProps {
  activeSection?: AdminSection;
  onSectionChange?: (section: AdminSection) => void;
}

export function AdminPanel({
  activeSection,
  onSectionChange,
}: AdminPanelProps = {}) {
  const {
    user,
    authReady,
    isAdmin,
    signOut,
    products,
    catalogIsPreview,
    adminOrders,
    reviews,
    broadcasts,
    adminMembers,
    addAdminMember,
    removeAdminMember,
    publishStarterCatalog,
    saveProduct,
    deleteProduct,
    getProductGallery,
    updateOrderStatus,
    sendBroadcast,
    deleteBroadcast,
    deleteReview,
  } = useStore();

  const [internalSection, setInternalSection] = useState<AdminSection>('overview');
  const section = activeSection ?? internalSection;
  const setSection = (next: AdminSection) => {
    setInternalSection(next);
    onSectionChange?.(next);
  };
  const [showMobileProductForm, setShowMobileProductForm] = useState(false);
  const [orderFilter, setOrderFilter] = useState<'all' | OrderStatus>('all');
  const [productFilter, setProductFilter] = useState<'all' | 'flash' | 'low' | 'hidden'>('all');

  // Product form state
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [pName, setPName] = useState('');
  const [pCategory, setPCategory] = useState<ProductCategory>('Sunflower Series');
  const [pDescription, setPDescription] = useState('');
  const [pMaterials, setPMaterials] = useState('');
  const [pDimensions, setPDimensions] = useState('');
  const [pPrice, setPPrice] = useState('899');
  const [pFlashPrice, setPFlashPrice] = useState('749');
  const [pIsFlashSale, setPIsFlashSale] = useState(false);
  const [pStock, setPStock] = useState('10');
  const [pImages, setPImages] = useState<string[]>([STUDIO_IMAGES.sunflower]);
  const [pImageUrlDraft, setPImageUrlDraft] = useState('');
  const [pImagesLoading, setPImagesLoading] = useState(false);
  const [pImagesCompressing, setPImagesCompressing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const galleryReqRef = useRef(0);
  const [pTag, setPTag] = useState('Handmade');
  const [pActive, setPActive] = useState(true);
  const [productSaving, setProductSaving] = useState(false);
  const [productError, setProductError] = useState('');

  // Order tracking & Ekart delivery state
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});
  const [shippingConfig, setShippingConfig] = useState<{
    mode: 'live' | 'sandbox';
    configured: boolean;
    pickupLocation?: string;
  } | null>(null);
  const [showShippingSetup, setShowShippingSetup] = useState(false);
  const [shippingVerifyBusy, setShippingVerifyBusy] = useState(false);
  const [shippingVerifyResult, setShippingVerifyResult] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [shippingBusyId, setShippingBusyId] = useState<string | null>(null);
  const [shippingFeedback, setShippingFeedback] = useState<
    Record<string, {text: string; kind: 'ok' | 'err'}>
  >({});

  const handleVerifyEkart = async () => {
    setShippingVerifyResult(null);
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setShippingVerifyResult({ok: false, text: 'Sign in again to test Ekart.'});
      return;
    }
    setShippingVerifyBusy(true);
    try {
      const idToken = await currentUser.getIdToken();
      const res = await fetch('/api/shipping/ekart/verify', {
        method: 'POST',
        headers: {Authorization: `Bearer ${idToken}`},
      });
      const data = (await res.json()) as {
        ok?: boolean;
        mode?: 'live' | 'sandbox';
        pickupLocation?: string;
        message?: string;
        error?: string;
      };
      if (data.ok && data.mode === 'live') {
        setShippingConfig({
          mode: 'live',
          configured: true,
          pickupLocation: data.pickupLocation,
        });
        setShippingVerifyResult({
          ok: true,
          text: data.message || 'Connected to Ekart Elite API successfully.',
        });
      } else {
        setShippingVerifyResult({
          ok: false,
          text: data.error || data.message || 'Ekart credentials could not be verified.',
        });
      }
    } catch {
      setShippingVerifyResult({
        ok: false,
        text: 'Unable to reach the server verification endpoint.',
      });
    } finally {
      setShippingVerifyBusy(false);
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    fetch('/api/shipping/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && (data.mode === 'live' || data.mode === 'sandbox')) {
          setShippingConfig({
            mode: data.mode,
            configured: Boolean(data.configured),
            pickupLocation:
              typeof data.pickupLocation === 'string' ? data.pickupLocation : undefined,
          });
        }
      })
      .catch(() => {
        // Leave shipping status hidden if API is unreachable
      });
    return () => {
      active = false;
    };
  }, [isAdmin]);

  // Broadcast form state
  const [bTitle, setBTitle] = useState('');
  const [bMessage, setBMessage] = useState('');
  const [bKind, setBKind] = useState<BroadcastKind>('flash_sale');
  const [bPromo, setBPromo] = useState('');
  const [bSending, setBSending] = useState(false);

  // Admin Access form state
  const [showAdminAccess, setShowAdminAccess] = useState(false);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [adminAccessSaving, setAdminAccessSaving] = useState(false);
  const [adminAccessError, setAdminAccessError] = useState('');

  const metrics = useMemo(() => {
    const revenue = adminOrders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + o.total, 0);
    const openOrders = adminOrders.filter(
      (o) => o.status === 'confirmed' || o.status === 'crafting' || o.status === 'shipped',
    ).length;
    const lowStock = products.filter((p) => p.stock <= 3).length;
    const avgRating =
      reviews.length > 0
        ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
        : '—';
    return {revenue, openOrders, lowStock, totalOrders: adminOrders.length, avgRating};
  }, [adminOrders, products, reviews]);

  const orderFilterCounts = useMemo(() => {
    const counts: Record<'all' | OrderStatus, number> = {
      all: adminOrders.length,
      confirmed: 0,
      crafting: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    for (const o of adminOrders) counts[o.status] += 1;
    return counts;
  }, [adminOrders]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'all') return adminOrders;
    return adminOrders.filter((o) => o.status === orderFilter);
  }, [adminOrders, orderFilter]);

  const productFilterCounts = useMemo(() => {
    const flash = products.filter((p) => p.isFlashSale).length;
    const low = products.filter((p) => p.stock <= 3).length;
    const hidden = products.filter((p) => !p.active).length;
    return {all: products.length, flash, low, hidden};
  }, [products]);

  const filteredProducts = useMemo(() => {
    if (productFilter === 'flash') return products.filter((p) => p.isFlashSale);
    if (productFilter === 'low') return products.filter((p) => p.stock <= 3);
    if (productFilter === 'hidden') return products.filter((p) => !p.active);
    return products;
  }, [products, productFilter]);

  const inputCls =
    'w-full min-h-[42px] px-3 rounded-none border border-[#E6E1D9] bg-white text-base sm:text-sm text-[#1F1D1B] placeholder:text-[#6B655E]/70 focus:outline-none focus:border-[#7A232E]';
  const labelCls =
    'block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6B655E] mb-1.5';

  const isOwnerAdmin = Boolean(
    (user?.emailVerified && user?.email === BOOTSTRAPPED_ADMIN_EMAIL) ||
      (user?.uid && BOOTSTRAPPED_ADMIN_UIDS.includes(user.uid)),
  );

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-sm text-[#6B655E]">
        Checking account permissions...
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <section className="max-w-lg mx-auto px-4 sm:px-6 py-24 text-center">
        <Lock className="w-9 h-9 text-[#B8B1A8] stroke-1 mx-auto mb-4" />
        <h1 className="font-serif text-3xl font-medium text-[#1F1D1B]">
          Admin Access Restricted
        </h1>
        <p className="mt-2.5 text-sm text-[#6B655E] leading-relaxed">
          Please sign in through the <strong>Admin</strong> tab using your authorized admin email and password.
        </p>
      </section>
    );
  }

  const handleAddAdminMember = async (e: FormEvent) => {
    e.preventDefault();
    setAdminAccessError('');
    setAdminAccessSaving(true);
    try {
      await addAdminMember(newAdminUid, newAdminEmail, newAdminName);
      setNewAdminUid('');
      setNewAdminEmail('');
      setNewAdminName('');
    } catch (err) {
      setAdminAccessError(err instanceof Error ? err.message : 'Unable to add admin.');
    } finally {
      setAdminAccessSaving(false);
    }
  };

  const resetProductForm = () => {
    galleryReqRef.current += 1;
    setEditingId(undefined);
    setPName('');
    setPCategory('Sunflower Series');
    setPDescription('');
    setPMaterials('');
    setPDimensions('');
    setPPrice('899');
    setPFlashPrice('749');
    setPIsFlashSale(false);
    setPStock('10');
    setPImages([STUDIO_IMAGES.sunflower]);
    setPImageUrlDraft('');
    setPImagesLoading(false);
    setPImagesCompressing(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setPTag('Handmade');
    setPActive(true);
    setProductError('');
    setShowMobileProductForm(false);
  };

  const openNewProductForm = () => {
    resetProductForm();
    setShowMobileProductForm(true);
    setSection('products');
  };

  const loadProductForEdit = (product: Product) => {
    const reqId = ++galleryReqRef.current;
    setEditingId(product.id);
    setPName(product.name);
    setPCategory(product.category);
    setPDescription(product.description);
    setPMaterials(product.materials || '');
    setPDimensions(product.dimensions || '');
    setPPrice(String(product.price));
    setPFlashPrice(String(product.flashSalePrice || product.price));
    setPIsFlashSale(product.isFlashSale);
    setPStock(String(product.stock));
    setPImages([product.imageUrl]);
    setPImageUrlDraft('');
    setPImagesLoading(true);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setPTag(product.tag || '');
    setPActive(product.active);
    setProductError('');
    setShowMobileProductForm(true);
    setSection('products');
    window.scrollTo({top: 0, behavior: 'smooth'});

    void getProductGallery(product.id)
      .then((urls) => {
        if (galleryReqRef.current !== reqId) return;
        if (urls.length > 0) {
          setPImages(urls.slice(0, LIMITS.GALLERY_MAX_IMAGES));
        }
      })
      .finally(() => {
        if (galleryReqRef.current === reqId) setPImagesLoading(false);
      });
  };

  const handleFilesSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files ?? []);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (fileList.length === 0) return;

    const remaining = LIMITS.GALLERY_MAX_IMAGES - pImages.length;
    if (remaining <= 0) {
      setProductError(`You can upload up to ${LIMITS.GALLERY_MAX_IMAGES} photos per product.`);
      return;
    }

    const toProcess = fileList.slice(0, remaining);
    setProductError('');
    setPImagesCompressing(true);
    const added: string[] = [];
    let firstError = '';
    try {
      for (const file of toProcess) {
        try {
          const dataUrl = await compressImageFile(file);
          added.push(dataUrl);
        } catch (err) {
          if (!firstError) {
            firstError = err instanceof Error ? err.message : 'Unable to process image.';
          }
        }
      }
      if (added.length > 0) {
        setPImages((prev) => [...prev, ...added].slice(0, LIMITS.GALLERY_MAX_IMAGES));
      }
      if (firstError) {
        setProductError(firstError);
      } else if (fileList.length > remaining) {
        setProductError(
          `Only the first ${remaining} photo${remaining === 1 ? '' : 's'} fit (max ${LIMITS.GALLERY_MAX_IMAGES}).`,
        );
      }
    } finally {
      setPImagesCompressing(false);
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = pImageUrlDraft.trim();
    if (!trimmed) return;
    if (pImages.length >= LIMITS.GALLERY_MAX_IMAGES) {
      setProductError(`Maximum ${LIMITS.GALLERY_MAX_IMAGES} photos per product.`);
      return;
    }
    if (!isValidImageSrc(trimmed)) {
      setProductError('Please paste a valid https://, http://, or /assets/ image URL.');
      return;
    }
    if (trimmed.length > LIMITS.GALLERY_URL_MAX) {
      setProductError('Image URL is too long.');
      return;
    }
    if (pImages.includes(trimmed)) {
      setPImageUrlDraft('');
      return;
    }
    setProductError('');
    setPImages((prev) => [...prev, trimmed].slice(0, LIMITS.GALLERY_MAX_IMAGES));
    setPImageUrlDraft('');
  };

  const handleTogglePresetImage = (url: string) => {
    setProductError('');
    setPImages((prev) => {
      if (prev.includes(url)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== url);
      }
      if (prev.length >= LIMITS.GALLERY_MAX_IMAGES) {
        setProductError(`Remove a photo first to add more (max ${LIMITS.GALLERY_MAX_IMAGES}).`);
        return prev;
      }
      return [...prev, url];
    });
  };

  const handleRemoveImage = (index: number) => {
    setProductError('');
    setPImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSetCoverImage = (index: number) => {
    if (index <= 0) return;
    setPImages((prev) => {
      const target = prev[index];
      if (!target) return prev;
      return [target, ...prev.filter((_, i) => i !== index)];
    });
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setProductError('');
    if (!isAdmin) {
      setProductError('Please sign in with an authorized admin email and password to save products.');
      return;
    }
    if (pImages.length === 0) {
      setProductError('Please add at least 1 product photo.');
      return;
    }
    const numPrice = Number(pPrice);
    const numFlash = Number(pFlashPrice);
    if (!Number.isFinite(numPrice) || numPrice <= 0) {
      setProductError('Please enter a valid positive price.');
      return;
    }
    if (pIsFlashSale && (!Number.isFinite(numFlash) || numFlash <= 0 || numFlash >= numPrice)) {
      setProductError('Flash sale price must be lower than the regular price.');
      return;
    }
    setProductSaving(true);
    try {
      await saveProduct({
        id: editingId,
        name: pName,
        category: pCategory,
        description: pDescription,
        materials: pMaterials,
        dimensions: pDimensions,
        price: numPrice,
        flashSalePrice: numFlash,
        isFlashSale: pIsFlashSale,
        stock: Number(pStock),
        imageUrl: pImages[0],
        galleryUrls: pImages,
        tag: pTag,
        active: pActive,
      });
      resetProductForm();
    } catch (err) {
      setProductError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setProductSaving(false);
    }
  };

  const handleStatusChange = (order: Order, nextStatus: OrderStatus) => {
    const parsed = parseEkartTracking(order.trackingNumber);
    const awb = trackingDrafts[order.id] !== undefined ? trackingDrafts[order.id] : parsed.awb;
    const formatted = formatEkartTracking(awb, LIMITS.TRACKING_MAX);
    void updateOrderStatus(order, nextStatus, formatted);
  };

  const handleCreateShipment = async (order: Order) => {
    setShippingFeedback((prev) => {
      const next = {...prev};
      delete next[order.id];
      return next;
    });
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setShippingFeedback((prev) => ({
        ...prev,
        [order.id]: {text: 'Sign in again to book an Ekart shipment.', kind: 'err'},
      }));
      return;
    }

    setShippingBusyId(order.id);
    try {
      const idToken = await currentUser.getIdToken();
      const res = await fetch('/api/shipping/ekart/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          customerEmail: order.customerEmail,
          phone: order.phone,
          address: order.address,
          city: order.city,
          postalCode: order.postalCode,
          paymentMethod: order.paymentMethod,
          subtotal: order.subtotal,
          total: order.total,
          items: order.items.map((item) => ({
            productId: item.productId,
            name: item.name,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
          })),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        awb?: string;
        trackingValue?: string;
        mode?: 'live' | 'sandbox';
        message?: string;
      };
      if (!res.ok || !data.awb) {
        throw new Error(data.error || 'Could not book shipment via Ekart.');
      }

      const trackingValue = (
        data.trackingValue || formatEkartTracking(data.awb, LIMITS.TRACKING_MAX)
      ).slice(0, LIMITS.TRACKING_MAX);

      setTrackingDrafts((prev) => ({...prev, [order.id]: data.awb || ''}));

      const nextStatus: OrderStatus =
        order.status === 'confirmed' || order.status === 'crafting' ? 'shipped' : order.status;
      await updateOrderStatus(order, nextStatus, trackingValue);

      setShippingFeedback((prev) => ({
        ...prev,
        [order.id]: {
          text:
            data.message ||
            (data.mode === 'sandbox'
              ? `Sandbox Ekart booking saved (${data.awb}).`
              : `Booked with Ekart (${data.awb}).`),
          kind: 'ok',
        },
      }));
    } catch (err) {
      setShippingFeedback((prev) => ({
        ...prev,
        [order.id]: {
          text: err instanceof Error ? err.message : 'Unable to book Ekart shipment right now.',
          kind: 'err',
        },
      }));
    } finally {
      setShippingBusyId(null);
    }
  };

  const handleSendBroadcast = async (e: FormEvent) => {
    e.preventDefault();
    if (!bTitle.trim() || !bMessage.trim()) return;
    setBSending(true);
    try {
      await sendBroadcast(bTitle, bMessage, bKind, bPromo);
      setBTitle('');
      setBMessage('');
      setBPromo('');
    } finally {
      setBSending(false);
    }
  };

  const navTabs: {
    id: AdminSection;
    mobileLabel: string;
    desktopLabel: string;
    count?: number;
    icon: typeof LayoutDashboard;
  }[] = [
    {
      id: 'overview',
      mobileLabel: 'Home',
      desktopLabel: 'Overview',
      icon: LayoutDashboard,
    },
    {
      id: 'products',
      mobileLabel: 'Items',
      desktopLabel: `Products (${products.length})`,
      count: products.length,
      icon: Package,
    },
    {
      id: 'orders',
      mobileLabel: 'Orders',
      desktopLabel: `Orders (${adminOrders.length})`,
      count: adminOrders.length,
      icon: ShoppingBag,
    },
    {
      id: 'alerts',
      mobileLabel: 'Alerts',
      desktopLabel: 'Push Alerts',
      icon: Bell,
    },
    {
      id: 'reviews',
      mobileLabel: 'Reviews',
      desktopLabel: `Reviews (${reviews.length})`,
      count: reviews.length,
      icon: Star,
    },
  ];

  return (
    <section className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-10 pt-3.5 pb-6 sm:py-12 space-y-3.5 sm:space-y-7">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 pb-3 sm:pb-6 border-b border-[#1F1D1B]/10">
        <div className="min-w-0">
          <p className="text-[9.5px] sm:text-[11px] font-medium uppercase tracking-[0.16em] text-[#7A232E]">
            Boutique Management
          </p>
          <h1 className="mt-0.5 font-serif text-[25px] sm:text-4xl font-medium text-[#1F1D1B] leading-[1.08]">
            Studio Admin
          </h1>
          <p className="mt-0.5 text-[11.5px] sm:text-sm text-[#6B655E] truncate">
            {user?.email || 'Authorized Admin'}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0 pt-0.5">
          {catalogIsPreview && isAdmin ? (
            <button
              type="button"
              onClick={() => void publishStarterCatalog()}
              className="hidden sm:inline-flex min-h-[40px] px-4 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.12em] hover:bg-[#5E1A23] cursor-pointer whitespace-nowrap items-center"
            >
              Publish Starter Catalog
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => void signOut()}
            className="min-h-[36px] flex items-center text-[10.5px] sm:text-[11px] font-medium uppercase tracking-[0.12em] text-[#6B655E] hover:text-[#7A232E] underline underline-offset-4 cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </div>

      {/* Desktop Underlined Tabs (mobile navigation sits in the fixed bottom bar) */}
      <nav
        aria-label="Admin sections"
        className="hidden sm:flex items-center gap-7 border-b border-[#1F1D1B]/10"
      >
        {navTabs.map((tab) => {
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`relative pb-3 pt-1 flex items-center justify-center transition-colors cursor-pointer ${
                active ? 'text-[#1F1D1B]' : 'text-[#6B655E] hover:text-[#1F1D1B]'
              }`}
            >
              <span className="text-[11px] font-medium uppercase tracking-[0.12em] whitespace-nowrap">
                {tab.desktopLabel}
              </span>
              {active ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-[-1px] h-[2px] bg-[#7A232E]"
                />
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* OVERVIEW */}
      {section === 'overview' ? (
        <div className="space-y-3 sm:space-y-6">
          {/* Interactive Hairline 2x2 KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#1F1D1B]/10 border border-[#1F1D1B]/10">
            <button
              type="button"
              onClick={() => setSection('orders')}
              className="bg-white hover:bg-[#FAF9F7] active:bg-[#F3F1ED] px-3.5 py-3 sm:p-5 text-left transition-colors cursor-pointer"
            >
              <p className="text-[9.5px] sm:text-[10px] font-medium uppercase tracking-[0.12em] text-[#6B655E]">
                Store Revenue
              </p>
              <p className="mt-1 sm:mt-2 font-mono text-[21px] sm:text-3xl font-medium text-[#1F1D1B] tabular-nums leading-tight">
                {formatMoney(metrics.revenue)}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setSection('orders')}
              className="bg-white hover:bg-[#FAF9F7] active:bg-[#F3F1ED] px-3.5 py-3 sm:p-5 text-left transition-colors cursor-pointer"
            >
              <p className="text-[9.5px] sm:text-[10px] font-medium uppercase tracking-[0.12em] text-[#6B655E]">
                Open Orders
              </p>
              <p
                className={`mt-1 sm:mt-2 font-mono text-[21px] sm:text-3xl font-medium tabular-nums leading-tight ${
                  metrics.openOrders > 0 ? 'text-[#7A232E]' : 'text-[#1F1D1B]'
                }`}
              >
                {metrics.openOrders}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setSection('products')}
              className="bg-white hover:bg-[#FAF9F7] active:bg-[#F3F1ED] px-3.5 py-3 sm:p-5 text-left transition-colors cursor-pointer"
            >
              <p className="text-[9.5px] sm:text-[10px] font-medium uppercase tracking-[0.12em] text-[#6B655E]">
                Products Listed
              </p>
              <div className="mt-1 sm:mt-2 flex items-baseline gap-2">
                <p className="font-mono text-[21px] sm:text-3xl font-medium text-[#1F1D1B] tabular-nums leading-tight">
                  {products.length}
                </p>
                {metrics.lowStock > 0 ? (
                  <span className="text-[10px] text-[#7A232E] font-medium">
                    {metrics.lowStock} low
                  </span>
                ) : null}
              </div>
            </button>
            <button
              type="button"
              onClick={() => setSection('reviews')}
              className="bg-white hover:bg-[#FAF9F7] active:bg-[#F3F1ED] px-3.5 py-3 sm:p-5 text-left transition-colors cursor-pointer"
            >
              <p className="text-[9.5px] sm:text-[10px] font-medium uppercase tracking-[0.12em] text-[#6B655E]">
                Avg Rating
              </p>
              <p className="mt-1 sm:mt-2 font-mono text-[21px] sm:text-3xl font-medium text-[#1F1D1B] tabular-nums leading-tight">
                {metrics.avgRating}
              </p>
            </button>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <button
              type="button"
              onClick={openNewProductForm}
              className="min-h-[40px] sm:min-h-[44px] px-2 bg-[#1F1D1B] text-[#FAF9F7] text-[9.5px] sm:text-[11px] font-medium uppercase tracking-[0.09em] hover:bg-[#7A232E] active:scale-[0.98] transition-all inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Add Item</span>
            </button>
            <button
              type="button"
              onClick={() => setSection('orders')}
              className="min-h-[40px] sm:min-h-[44px] px-2 bg-white border border-[#1F1D1B]/15 text-[#1F1D1B] text-[9.5px] sm:text-[11px] font-medium uppercase tracking-[0.09em] hover:border-[#7A232E] hover:text-[#7A232E] active:scale-[0.98] transition-all inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
              <span>Orders</span>
            </button>
            <button
              type="button"
              onClick={() => setSection('alerts')}
              className="min-h-[40px] sm:min-h-[44px] px-2 bg-white border border-[#1F1D1B]/15 text-[#1F1D1B] text-[9.5px] sm:text-[11px] font-medium uppercase tracking-[0.09em] hover:border-[#7A232E] hover:text-[#7A232E] active:scale-[0.98] transition-all inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Bell className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
              <span>Alert</span>
            </button>
          </div>

          {catalogIsPreview && isAdmin ? (
            <div className="bg-[#F3F1ED] border border-[#1F1D1B]/10 p-3.5 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-serif text-[19px] sm:text-2xl font-medium text-[#1F1D1B] leading-snug">
                  Publish 4 starter bouquets
                </h2>
                <p className="mt-0.5 text-[11.5px] sm:text-sm text-[#6B655E] leading-snug">
                  Save to Firestore to edit prices, stock, flash sales, and accept reviews.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void publishStarterCatalog()}
                className="w-full sm:w-auto min-h-[40px] px-5 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[10.5px] sm:text-[11px] font-medium uppercase tracking-[0.12em] hover:bg-[#5E1A23] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Publish 4 Listings
              </button>
            </div>
          ) : null}

          {/* Recent Orders */}
          <div className="bg-white border border-[#1F1D1B]/10 p-3.5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-4">
              <h2 className="font-serif text-[20px] sm:text-2xl font-medium text-[#1F1D1B]">
                Recent Orders
              </h2>
              {adminOrders.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setSection('orders')}
                  className="text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#7A232E] hover:underline underline-offset-4 cursor-pointer"
                >
                  View all
                </button>
              ) : null}
            </div>

            {adminOrders.length === 0 ? (
              <p className="text-xs sm:text-sm text-[#6B655E]">
                No customer orders have been placed yet.
              </p>
            ) : (
              <>
                {/* Mobile Cards */}
                <div className="sm:hidden divide-y divide-[#1F1D1B]/10">
                  {adminOrders.slice(0, 5).map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setSection('orders')}
                      className="w-full py-3 flex items-start justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-medium text-[#1F1D1B] tabular-nums">
                            {o.orderNumber}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 text-[9.5px] uppercase tracking-[0.08em] font-medium border ${
                              ORDER_STATUS_BADGE[o.status]
                            }`}
                          >
                            {o.status}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#3F3A35] truncate">
                          {o.customerName} · {PAYMENT_LABELS[o.paymentMethod] || o.paymentMethod}
                        </p>
                      </div>
                      <span className="font-mono text-sm font-medium text-[#1F1D1B] tabular-nums shrink-0">
                        {formatMoney(o.total)}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#1F1D1B]/10 text-[10px] uppercase tracking-[0.12em] text-[#6B655E]">
                        <th className="pb-2.5 font-medium">Order</th>
                        <th className="pb-2.5 font-medium">Customer</th>
                        <th className="pb-2.5 font-medium">Payment</th>
                        <th className="pb-2.5 font-medium">Status</th>
                        <th className="pb-2.5 font-medium text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1F1D1B]/10">
                      {adminOrders.slice(0, 6).map((o) => (
                        <tr key={o.id}>
                          <td className="py-3 font-mono text-xs font-medium text-[#1F1D1B] tabular-nums">
                            {o.orderNumber}
                          </td>
                          <td className="py-3 text-[#3F3A35]">{o.customerName}</td>
                          <td className="py-3 text-[#6B655E] text-xs font-mono">
                            {PAYMENT_LABELS[o.paymentMethod] || o.paymentMethod.toUpperCase()}
                          </td>
                          <td className="py-3">
                            <span
                              className={`px-1.5 py-0.5 text-[10px] uppercase tracking-[0.08em] font-medium border ${
                                ORDER_STATUS_BADGE[o.status]
                              }`}
                            >
                              {o.status}
                            </span>
                          </td>
                          <td className="py-3 text-right font-mono font-medium text-[#1F1D1B] tabular-nums">
                            {formatMoney(o.total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {/* Collapsible Admin Access Manager (authorize additional emails / UIDs) */}
          <div className="bg-white border border-[#1F1D1B]/10">
            <button
              type="button"
              onClick={() => setShowAdminAccess((v) => !v)}
              className="w-full px-3.5 py-3 sm:px-6 sm:py-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F7] cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 text-[#7A232E] shrink-0" strokeWidth={1.6} />
                <span className="font-serif text-[17px] sm:text-xl font-medium text-[#1F1D1B] truncate">
                  Admin Access
                </span>
                <span className="font-mono text-[10px] text-[#6B655E] tabular-nums">
                  ({adminMembers.length + 1})
                </span>
              </span>
              <span className="text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#7A232E] shrink-0">
                {showAdminAccess ? 'Hide' : 'Manage'}
              </span>
            </button>

            {showAdminAccess ? (
              <div className="px-3.5 pb-4 sm:px-6 sm:pb-6 pt-2 border-t border-[#1F1D1B]/10 space-y-4">
                <ul className="divide-y divide-[#1F1D1B]/10 text-xs">
                  <li className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-[#1F1D1B] truncate">{BOOTSTRAPPED_ADMIN_EMAIL}</p>
                      <p className="text-[11px] text-[#6B655E]">Primary owner</p>
                    </div>
                    <span className="text-[10px] uppercase tracking-[0.08em] text-[#105B3D] font-medium shrink-0">
                      Owner
                    </span>
                  </li>
                  {adminMembers.map((member) => (
                    <li key={member.uid} className="py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-[#1F1D1B] truncate">{member.email}</p>
                        <p className="font-mono text-[10.5px] text-[#6B655E] truncate">
                          {member.displayName} · {member.uid}
                        </p>
                      </div>
                      {isOwnerAdmin ? (
                        <button
                          type="button"
                          onClick={() => void removeAdminMember(member.uid)}
                          aria-label={`Remove ${member.email}`}
                          className="p-1.5 text-[#6B655E] hover:text-[#7A232E] cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>

                <form onSubmit={handleAddAdminMember} className="space-y-2.5 pt-2 border-t border-[#1F1D1B]/10">
                  <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#6B655E]">
                    Authorize another email/password admin
                  </p>
                  <input
                    type="text"
                    required
                    value={newAdminUid}
                    onChange={(e) => {
                      setNewAdminUid(e.target.value);
                      setAdminAccessError('');
                    }}
                    placeholder="Firebase User UID"
                    className={`${inputCls} font-mono text-xs`}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="email"
                      required
                      value={newAdminEmail}
                      onChange={(e) => {
                        setNewAdminEmail(e.target.value);
                        setAdminAccessError('');
                      }}
                      placeholder="Admin email"
                      className={inputCls}
                    />
                    <input
                      type="text"
                      value={newAdminName}
                      onChange={(e) => setNewAdminName(e.target.value)}
                      placeholder="Name (optional)"
                      className={inputCls}
                    />
                  </div>
                  {adminAccessError ? (
                    <p className="text-xs text-[#7A232E] font-medium">{adminAccessError}</p>
                  ) : null}
                  <button
                    type="submit"
                    disabled={adminAccessSaving}
                    className="w-full sm:w-auto min-h-[40px] px-5 bg-[#1F1D1B] text-[#FAF9F7] text-[10.5px] font-medium uppercase tracking-[0.12em] hover:bg-[#7A232E] disabled:opacity-60 cursor-pointer"
                  >
                    {adminAccessSaving ? 'Saving...' : 'Grant Admin Access'}
                  </button>
                </form>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* PRODUCTS */}
      {section === 'products' ? (
        <div className="space-y-3 lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-8">
          {/* Compact Mobile Header + Add Action */}
          {!showMobileProductForm ? (
            <div className="lg:hidden space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-serif text-[21px] font-medium text-[#1F1D1B] leading-tight">
                    Bouquets{' '}
                    <span className="font-mono text-sm font-normal text-[#6B655E] tabular-nums">
                      ({products.length})
                    </span>
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={openNewProductForm}
                  className="min-h-[38px] px-3.5 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[10.5px] font-medium uppercase tracking-[0.12em] inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>Add Item</span>
                </button>
              </div>

              {products.length > 0 ? (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {(
                    [
                      {id: 'all', label: `All (${productFilterCounts.all})`, show: true},
                      {
                        id: 'flash',
                        label: `Flash Sale (${productFilterCounts.flash})`,
                        show: productFilterCounts.flash > 0,
                      },
                      {
                        id: 'low',
                        label: `Low Stock (${productFilterCounts.low})`,
                        show: productFilterCounts.low > 0,
                      },
                      {
                        id: 'hidden',
                        label: `Hidden (${productFilterCounts.hidden})`,
                        show: productFilterCounts.hidden > 0,
                      },
                    ] as {id: 'all' | 'flash' | 'low' | 'hidden'; label: string; show: boolean}[]
                  )
                    .filter((chip) => chip.show)
                    .map((chip) => {
                      const active = productFilter === chip.id;
                      return (
                        <button
                          key={chip.id}
                          type="button"
                          onClick={() => setProductFilter(chip.id)}
                          className={`min-h-[32px] px-2.5 shrink-0 text-[10px] font-medium uppercase tracking-[0.09em] border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1F1D1B] border-[#1F1D1B] text-[#FAF9F7]'
                              : 'bg-white border-[#E6E1D9] text-[#6B655E]'
                          }`}
                        >
                          {chip.label}
                        </button>
                      );
                    })}
                </div>
              ) : null}
            </div>
          ) : null}

          <form
            onSubmit={handleSaveProduct}
            className={`${
              showMobileProductForm ? 'block' : 'hidden lg:block'
            } lg:col-span-5 bg-white border border-[#1F1D1B]/10 p-3.5 sm:p-6 space-y-4 h-fit`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif text-2xl font-medium text-[#1F1D1B]">
                {editingId ? 'Edit Bouquet' : 'Add New Bouquet'}
              </h2>
              <button
                type="button"
                onClick={resetProductForm}
                className="inline-flex items-center gap-1 text-[10.5px] uppercase tracking-[0.1em] text-[#6B655E] hover:text-[#1F1D1B] cursor-pointer"
              >
                {editingId ? (
                  <>
                    <X className="w-3.5 h-3.5" />
                    <span>Cancel edit</span>
                  </>
                ) : (
                  <span className="lg:hidden inline-flex items-center gap-1">
                    <X className="w-3.5 h-3.5" />
                    Close
                  </span>
                )}
              </button>
            </div>

            <div>
              <label className={labelCls}>Title</label>
              <input
                type="text"
                required
                minLength={LIMITS.NAME_MIN}
                maxLength={LIMITS.NAME_MAX}
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                placeholder="e.g. Sunflower Mini Desk Bouquet"
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Category</label>
                <select
                  value={pCategory}
                  onChange={(e) => setPCategory(e.target.value as ProductCategory)}
                  className={inputCls}
                >
                  {PRODUCT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Stock</label>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  required
                  value={pStock}
                  onChange={(e) => setPStock(e.target.value)}
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Price (₹)</label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  required
                  value={pPrice}
                  onChange={(e) => setPPrice(e.target.value)}
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={labelCls}>Flash Sale Price (₹)</label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  value={pFlashPrice}
                  onChange={(e) => setPFlashPrice(e.target.value)}
                  disabled={!pIsFlashSale}
                  className={`${inputCls} font-mono tabular-nums disabled:bg-[#F3F1ED] disabled:text-[#6B655E]`}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-xs text-[#3F3A35]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pIsFlashSale}
                  onChange={(e) => setPIsFlashSale(e.target.checked)}
                  className="accent-[#7A232E] w-4 h-4"
                />
                <span>Flash sale active</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pActive}
                  onChange={(e) => setPActive(e.target.checked)}
                  className="accent-[#7A232E] w-4 h-4"
                />
                <span>Visible in store</span>
              </label>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#6B655E]">
                  Product photos ({pImages.length}/{LIMITS.GALLERY_MAX_IMAGES})
                </label>
                {pImagesLoading ? (
                  <span className="text-[10px] text-[#6B655E]">Loading saved photos...</span>
                ) : pImages.length > 0 ? (
                  <span className="text-[10px] text-[#6B655E]">First photo is cover</span>
                ) : null}
              </div>

              {/* Uploaded / Attached Thumbnail Grid */}
              {pImages.length > 0 ? (
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {pImages.map((src, idx) => (
                    <div
                      key={`${idx}-${src.slice(0, 32)}`}
                      className={`relative aspect-[4/5] bg-[#F3F1ED] border overflow-hidden group ${
                        idx === 0 ? 'border-[#7A232E]' : 'border-[#E6E1D9]'
                      }`}
                    >
                      <img
                        src={src}
                        alt={`Product photo ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(idx)}
                        aria-label={`Remove photo ${idx + 1}`}
                        className="absolute top-1 right-1 w-5 h-5 bg-white/95 border border-[#1F1D1B]/15 text-[#1F1D1B] hover:text-[#7A232E] hover:border-[#7A232E] flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3 h-3" strokeWidth={2} />
                      </button>
                      {idx === 0 ? (
                        <span className="absolute inset-x-0 bottom-0 py-0.5 bg-[#7A232E] text-[#FAF9F7] text-[9px] font-medium uppercase tracking-[0.1em] text-center">
                          Cover
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSetCoverImage(idx)}
                          className="absolute inset-x-0 bottom-0 py-0.5 bg-[#1F1D1B]/80 hover:bg-[#7A232E] text-[#FAF9F7] text-[9px] font-medium uppercase tracking-[0.08em] text-center transition-colors cursor-pointer"
                        >
                          Set cover
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : null}

              {/* Multi-file Upload Button */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => void handleFilesSelected(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={pImages.length >= LIMITS.GALLERY_MAX_IMAGES || pImagesCompressing}
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[42px] px-3 rounded-none border border-dashed border-[#1F1D1B]/25 bg-[#FAF9F7] hover:border-[#7A232E] hover:text-[#7A232E] disabled:opacity-55 disabled:cursor-not-allowed text-[11px] font-medium uppercase tracking-[0.1em] text-[#1F1D1B] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 shrink-0" strokeWidth={1.7} />
                <span>
                  {pImagesCompressing
                    ? 'Optimizing photos...'
                    : pImages.length >= LIMITS.GALLERY_MAX_IMAGES
                      ? `Maximum ${LIMITS.GALLERY_MAX_IMAGES} photos reached`
                      : `Upload photos (up to ${LIMITS.GALLERY_MAX_IMAGES})`}
                </span>
              </button>

              {/* Paste Image URL Row */}
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={LIMITS.GALLERY_URL_MAX}
                  value={pImageUrlDraft}
                  onChange={(e) => setPImageUrlDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddImageUrl();
                    }
                  }}
                  placeholder="Or paste image URL (https://...)"
                  className="flex-1 min-w-0 min-h-[38px] px-3 rounded-none border border-[#E6E1D9] bg-white text-base sm:text-xs focus:outline-none focus:border-[#7A232E]"
                />
                <button
                  type="button"
                  disabled={!pImageUrlDraft.trim() || pImages.length >= LIMITS.GALLERY_MAX_IMAGES}
                  onClick={handleAddImageUrl}
                  className="min-h-[38px] px-3.5 rounded-none border border-[#1F1D1B]/20 bg-white text-[10.5px] font-medium uppercase tracking-[0.1em] text-[#1F1D1B] hover:border-[#7A232E] hover:text-[#7A232E] disabled:opacity-45 disabled:cursor-not-allowed shrink-0 cursor-pointer"
                >
                  Add
                </button>
              </div>

              {/* Studio Presets */}
              <div className="pt-0.5">
                <p className="text-[10px] text-[#6B655E] mb-1.5">Studio presets (tap to add or remove)</p>
                <div className="grid grid-cols-2 gap-2">
                  {STUDIO_IMAGE_OPTIONS.map((opt) => {
                    const selected = pImages.includes(opt.url);
                    return (
                      <button
                        key={opt.url}
                        type="button"
                        onClick={() => handleTogglePresetImage(opt.url)}
                        className={`flex items-center gap-2 p-1.5 rounded-none border text-left text-xs transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#7A232E] bg-[#F3F1ED]'
                            : 'border-[#E6E1D9] bg-white hover:border-[#1F1D1B]/30'
                        }`}
                      >
                        <img
                          src={opt.url}
                          alt={opt.label}
                          className="w-8 h-10 object-cover shrink-0"
                        />
                        <span className="line-clamp-2 leading-tight">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div>
              <label className={labelCls}>Description</label>
              <textarea
                rows={3}
                required
                minLength={LIMITS.DESC_MIN}
                maxLength={LIMITS.DESC_MAX}
                value={pDescription}
                onChange={(e) => setPDescription(e.target.value)}
                placeholder="Describe blooms, wrapping paper, ribbons, and gift appeal..."
                className="w-full p-3 rounded-none border border-[#E6E1D9] bg-white text-base sm:text-sm focus:outline-none focus:border-[#7A232E]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                maxLength={LIMITS.TAG_MAX}
                value={pTag}
                onChange={(e) => setPTag(e.target.value)}
                placeholder="Short label"
                className="w-full min-h-[40px] px-3 rounded-none border border-[#E6E1D9] bg-white text-base sm:text-xs focus:outline-none focus:border-[#7A232E]"
              />
              <input
                type="text"
                maxLength={LIMITS.DIMENSIONS_MAX}
                value={pDimensions}
                onChange={(e) => setPDimensions(e.target.value)}
                placeholder="Size (42 cm)"
                className="w-full min-h-[40px] px-3 rounded-none border border-[#E6E1D9] bg-white text-base sm:text-xs focus:outline-none focus:border-[#7A232E]"
              />
            </div>

            <input
              type="text"
              maxLength={LIMITS.MATERIALS_MAX}
              value={pMaterials}
              onChange={(e) => setPMaterials(e.target.value)}
              placeholder="Materials used"
              className="w-full min-h-[40px] px-3 rounded-none border border-[#E6E1D9] bg-white text-base sm:text-xs focus:outline-none focus:border-[#7A232E]"
            />

            {productError ? <p className="text-xs text-[#7A232E] font-medium">{productError}</p> : null}

            <button
              type="submit"
              disabled={productSaving || pImagesCompressing}
              className="w-full min-h-[46px] rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 hover:bg-[#5E1A23] disabled:opacity-60 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {productSaving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Bouquet'}
              </span>
            </button>
          </form>

          {/* Product Listing */}
          <div className={`${showMobileProductForm ? 'hidden lg:block' : 'block'} lg:col-span-7`}>
            {filteredProducts.length === 0 ? (
              <div className="bg-white border border-[#1F1D1B]/10 p-6 text-center space-y-2">
                <p className="text-sm text-[#6B655E]">
                  {products.length === 0
                    ? 'No bouquets listed yet.'
                    : 'No bouquets match this filter.'}
                </p>
                {productFilter !== 'all' ? (
                  <button
                    type="button"
                    onClick={() => setProductFilter('all')}
                    className="text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#7A232E] underline underline-offset-4 cursor-pointer"
                  >
                    Show all bouquets
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="bg-white border border-[#1F1D1B]/10 divide-y divide-[#1F1D1B]/10 lg:bg-transparent lg:border-0 lg:divide-y-0 lg:space-y-3">
                {filteredProducts.map((p) => {
                  const hasFlash =
                    p.isFlashSale && p.flashSalePrice != null && p.flashSalePrice < p.price;
                  const displayPrice = hasFlash ? p.flashSalePrice! : p.price;
                  return (
                    <div
                      key={p.id}
                      onClick={() => loadProductForEdit(p)}
                      className="p-3 sm:p-4 flex items-start sm:items-center gap-3 sm:gap-3.5 bg-white lg:border lg:border-[#1F1D1B]/10 hover:bg-[#FAF9F7] active:bg-[#F3F1ED] transition-colors cursor-pointer"
                    >
                      <div className="relative w-[62px] h-[78px] sm:w-16 sm:h-20 bg-[#F3F1ED] border border-[#1F1D1B]/10 shrink-0 overflow-hidden">
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          className={`w-full h-full object-cover ${!p.active ? 'opacity-50' : ''}`}
                        />
                        {hasFlash ? (
                          <span className="absolute inset-x-0 bottom-0 py-0.5 bg-[#7A232E] text-[#FAF9F7] text-[8px] font-medium uppercase tracking-[0.1em] text-center">
                            Sale
                          </span>
                        ) : !p.active ? (
                          <span className="absolute inset-x-0 bottom-0 py-0.5 bg-[#1F1D1B]/80 text-[#FAF9F7] text-[8px] font-medium uppercase tracking-[0.1em] text-center">
                            Hidden
                          </span>
                        ) : null}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 text-[9.5px] sm:text-[10px] uppercase tracking-[0.09em] text-[#6B655E] leading-tight">
                          <span className="truncate">{p.category}</span>
                          {hasFlash ? (
                            <>
                              <span aria-hidden="true" className="text-[#1F1D1B]/25">
                                ·
                              </span>
                              <span className="text-[#7A232E] font-medium shrink-0">Flash</span>
                            </>
                          ) : null}
                          {!p.active ? (
                            <>
                              <span aria-hidden="true" className="text-[#1F1D1B]/25">
                                ·
                              </span>
                              <span className="text-[#6B655E] font-medium shrink-0">Hidden</span>
                            </>
                          ) : null}
                        </div>

                        <h3 className="font-serif text-[16px] sm:text-lg font-medium text-[#1F1D1B] line-clamp-2 lg:truncate mt-0.5 leading-[1.2]">
                          {p.name}
                        </h3>

                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
                            <span className="font-mono text-[13.5px] sm:text-sm font-medium text-[#1F1D1B] tabular-nums">
                              {formatMoney(displayPrice)}
                            </span>
                            {hasFlash ? (
                              <span className="font-mono text-[10.5px] sm:text-[11px] text-[#6B655E] line-through tabular-nums">
                                {formatMoney(p.price)}
                              </span>
                            ) : null}
                            <span
                              className={`font-mono text-[10.5px] sm:text-[11px] tabular-nums ${
                                p.stock <= 3 ? 'text-[#7A232E] font-medium' : 'text-[#6B655E]'
                              }`}
                            >
                              {p.stock <= 0 ? 'Sold out' : `${p.stock} left`}
                            </span>
                          </div>

                          {/* Compact inline mobile action buttons */}
                          <div className="flex lg:hidden items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                loadProductForEdit(p);
                              }}
                              aria-label={`Edit ${p.name}`}
                              className="w-8 h-8 rounded-none border border-[#E6E1D9] bg-white text-[#1F1D1B] hover:border-[#7A232E] hover:text-[#7A232E] inline-flex items-center justify-center cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" strokeWidth={1.6} />
                            </button>
                            {!catalogIsPreview && isAdmin ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void deleteProduct(p.id);
                                }}
                                aria-label={`Delete ${p.name}`}
                                className="w-8 h-8 rounded-none border border-[#E6E1D9] bg-white text-[#6B655E] hover:text-[#7A232E] hover:border-[#7A232E] inline-flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                              </button>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      {/* Desktop action buttons */}
                      <div className="hidden lg:flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            loadProductForEdit(p);
                          }}
                          className="min-h-[38px] px-3 rounded-none border border-[#E6E1D9] text-[10.5px] uppercase tracking-[0.1em] font-medium text-[#1F1D1B] hover:border-[#7A232E] inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" strokeWidth={1.7} />
                          <span>Edit</span>
                        </button>
                        {!catalogIsPreview && isAdmin ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void deleteProduct(p.id);
                            }}
                            aria-label={`Delete ${p.name}`}
                            className="min-h-[38px] px-2.5 rounded-none border border-[#E6E1D9] text-[#6B655E] hover:text-[#7A232E] hover:border-[#7A232E] inline-flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={1.6} />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* ORDERS */}
      {section === 'orders' ? (
        <div className="space-y-2.5 sm:space-y-4">
          {/* Compact Mobile Header */}
          <div className="lg:hidden flex items-center justify-between gap-3">
            <h2 className="font-serif text-[21px] font-medium text-[#1F1D1B] leading-tight">
              Orders{' '}
              <span className="font-mono text-sm font-normal text-[#6B655E] tabular-nums">
                ({adminOrders.length})
              </span>
            </h2>
            {metrics.openOrders > 0 ? (
              <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-[#7A232E]">
                {metrics.openOrders} open
              </span>
            ) : null}
          </div>

          {/* Ekart Delivery Partner status bar */}
          {shippingConfig ? (
            <div className="bg-white border border-[#1F1D1B]/10 px-3 py-2 sm:px-4 sm:py-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Truck className="w-3.5 h-3.5 text-[#7A232E] shrink-0" strokeWidth={1.7} />
                  <span className="text-[10.5px] sm:text-xs font-medium text-[#1F1D1B] truncate">
                    Ekart Logistics
                  </span>
                  <span
                    className={`px-1.5 py-0.5 text-[9px] uppercase tracking-[0.08em] font-medium border shrink-0 ${
                      shippingConfig.mode === 'live'
                        ? 'text-[#105B3D] border-[#105B3D]/25 bg-[#105B3D]/[0.06]'
                        : 'text-[#8F6E30] border-[#C79F56]/40 bg-[#C79F56]/[0.09]'
                    }`}
                  >
                    {shippingConfig.mode === 'live' ? 'Live' : 'Sandbox'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowShippingSetup((prev) => !prev)}
                  className="text-[10px] font-medium uppercase tracking-[0.1em] text-[#7A232E] underline underline-offset-4 cursor-pointer shrink-0"
                >
                  {showShippingSetup ? 'Hide' : 'Setup'}
                </button>
              </div>
              {showShippingSetup ? (
                <div className="mt-2 pt-2 border-t border-[#1F1D1B]/10 text-[11px] sm:text-xs text-[#6B655E] space-y-2">
                  <p>
                    Add these Ekart Elite API server environment variables in Vercel or AI Studio
                    Secrets to switch from Sandbox to live Ekart pickups and tracking:
                  </p>
                  <p className="font-mono text-[10.5px] text-[#1F1D1B] break-words">
                    EKART_CLIENT_ID, EKART_USERNAME, EKART_PASSWORD
                    <span className="text-[#6B655E]">
                      {' '}
                      (optional: EKART_PICKUP_LOCATION, EKART_SELLER_NAME)
                    </span>
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      disabled={shippingVerifyBusy}
                      onClick={() => void handleVerifyEkart()}
                      className="min-h-[32px] px-2.5 rounded-none border border-[#1F1D1B]/25 bg-[#FAF9F7] text-[#1F1D1B] text-[10px] font-medium uppercase tracking-[0.09em] hover:border-[#7A232E] hover:text-[#7A232E] disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {shippingVerifyBusy ? (
                        <Loader2 className="w-3 h-3 animate-spin" strokeWidth={1.8} />
                      ) : null}
                      <span>{shippingVerifyBusy ? 'Checking...' : 'Test Ekart Connection'}</span>
                    </button>
                    {shippingVerifyResult ? (
                      <span
                        className={`text-[11px] ${
                          shippingVerifyResult.ok ? 'text-[#105B3D]' : 'text-[#7A232E]'
                        }`}
                      >
                        {shippingVerifyResult.text}
                      </span>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {adminOrders.length > 0 ? (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(
                [
                  {id: 'all', label: `All (${orderFilterCounts.all})`, show: true},
                  {
                    id: 'confirmed',
                    label:
                      orderFilterCounts.confirmed > 0
                        ? `Confirmed (${orderFilterCounts.confirmed})`
                        : 'Confirmed',
                    show: true,
                  },
                  {
                    id: 'crafting',
                    label:
                      orderFilterCounts.crafting > 0
                        ? `Crafting (${orderFilterCounts.crafting})`
                        : 'Crafting',
                    show: true,
                  },
                  {
                    id: 'shipped',
                    label:
                      orderFilterCounts.shipped > 0
                        ? `Shipped (${orderFilterCounts.shipped})`
                        : 'Shipped',
                    show: true,
                  },
                  {
                    id: 'delivered',
                    label:
                      orderFilterCounts.delivered > 0
                        ? `Delivered (${orderFilterCounts.delivered})`
                        : 'Delivered',
                    show: true,
                  },
                  {
                    id: 'cancelled',
                    label:
                      orderFilterCounts.cancelled > 0
                        ? `Cancelled (${orderFilterCounts.cancelled})`
                        : 'Cancelled',
                    show: orderFilterCounts.cancelled > 0 || orderFilter === 'cancelled',
                  },
                ] as {id: 'all' | OrderStatus; label: string; show: boolean}[]
              )
                .filter((chip) => chip.show)
                .map((chip) => {
                  const active = orderFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setOrderFilter(chip.id)}
                      className={`min-h-[32px] px-2.5 sm:min-h-[34px] sm:px-3 shrink-0 text-[10px] font-medium uppercase tracking-[0.09em] border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1F1D1B] border-[#1F1D1B] text-[#FAF9F7]'
                          : 'bg-white border-[#E6E1D9] text-[#6B655E] hover:border-[#1F1D1B]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
            </div>
          ) : null}

          {adminOrders.length === 0 ? (
            <p className="bg-white border border-[#1F1D1B]/10 p-6 sm:p-8 text-center text-sm text-[#6B655E]">
              No orders have been placed yet.
            </p>
          ) : filteredOrders.length === 0 ? (
            <div className="bg-white border border-[#1F1D1B]/10 p-6 text-center space-y-2">
              <p className="text-sm text-[#6B655E]">No orders with status “{orderFilter}”.</p>
              <button
                type="button"
                onClick={() => setOrderFilter('all')}
                className="text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#7A232E] underline underline-offset-4 cursor-pointer"
              >
                Show all orders
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 sm:space-y-4">
              {filteredOrders.map((order) => (
                <div
                  key={order.id}
                  className="bg-white border border-[#1F1D1B]/10 p-3 sm:p-5 space-y-2.5 sm:space-y-4"
                >
                  {/* Order Top Row: Number + Status + Total */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[13px] sm:text-sm font-medium text-[#1F1D1B] tabular-nums">
                          {order.orderNumber}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 text-[9px] sm:text-[9.5px] uppercase tracking-[0.08em] font-medium border ${
                            ORDER_STATUS_BADGE[order.status]
                          }`}
                        >
                          {order.status}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10.5px] sm:text-[11.5px] text-[#6B655E]">
                        {formatTimestamp(order.createdAt)} ·{' '}
                        {PAYMENT_LABELS[order.paymentMethod] || order.paymentMethod.toUpperCase()} ·{' '}
                        {order.paymentStatus === 'paid_test'
                          ? 'Test Paid'
                          : order.paymentStatus === 'cod_pending'
                            ? 'Pay on Delivery'
                            : order.paymentStatus}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[16px] sm:text-lg font-medium text-[#1F1D1B] tabular-nums">
                      {formatMoney(order.total)}
                    </span>
                  </div>

                  {/* Customer & Address */}
                  <div className="pt-2 border-t border-[#1F1D1B]/8">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
                      <p className="text-[13.5px] sm:text-sm font-medium text-[#1F1D1B]">
                        {order.customerName}
                      </p>
                      <a
                        href={`tel:${order.phone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-[#7A232E] hover:underline underline-offset-2"
                      >
                        <Phone className="w-3 h-3 shrink-0" strokeWidth={1.7} />
                        <span>{order.phone}</span>
                      </a>
                    </div>
                    <p className="text-[11.5px] sm:text-xs text-[#6B655E] leading-snug mt-0.5">
                      {order.address}, {order.city} — {order.postalCode}
                    </p>
                    {order.giftCardNote ? (
                      <p className="text-[11.5px] sm:text-xs text-[#7A232E] mt-1.5 bg-[#7A232E]/[0.04] border border-[#7A232E]/15 px-2.5 py-1.5">
                        Card note: “{order.giftCardNote}”
                      </p>
                    ) : null}
                  </div>

                  {/* Ordered items preview so admin sees what to pack */}
                  {order.items?.length > 0 ? (
                    <ul className="divide-y divide-[#1F1D1B]/8 border-t border-[#1F1D1B]/8">
                      {order.items.map((item, idx) => (
                        <li
                          key={`${item.productId}-${idx}`}
                          className="py-2 flex items-center gap-2.5 sm:gap-3"
                        >
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="w-9 h-11 sm:w-10 sm:h-12 object-cover bg-[#F3F1ED] border border-[#1F1D1B]/10 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-[#1F1D1B] line-clamp-1">
                              {item.name}
                            </p>
                            <p className="font-mono text-[10.5px] sm:text-[11px] text-[#6B655E] tabular-nums">
                              Qty {item.quantity} × {formatMoney(item.unitPrice)}
                            </p>
                          </div>
                          <span className="font-mono text-xs font-medium text-[#1F1D1B] tabular-nums shrink-0">
                            {formatMoney(item.unitPrice * item.quantity)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {/* Compact Action Controls: Ekart AWB, status + Save, 1-click Ekart booking */}
                  {(() => {
                    const parsed = parseEkartTracking(order.trackingNumber);
                    const draftAwb =
                      trackingDrafts[order.id] !== undefined ? trackingDrafts[order.id] : parsed.awb;
                    const trackUrl = getEkartTrackUrl(draftAwb);
                    const isBooking = shippingBusyId === order.id;
                    const feedback = shippingFeedback[order.id];
                    const canBookShipment = order.status !== 'cancelled' && order.status !== 'delivered';

                    return (
                      <div className="space-y-2 pt-2.5 border-t border-[#1F1D1B]/10">
                        <div>
                          <label className="flex items-center justify-between text-[9.5px] sm:text-[10px] font-medium uppercase tracking-[0.11em] text-[#6B655E] mb-1">
                            <span>Ekart Tracking ID / AWB</span>
                            <span className="text-[#7A232E]">Ekart</span>
                          </label>
                          <input
                            type="text"
                            maxLength={64}
                            value={draftAwb}
                            onChange={(e) =>
                              setTrackingDrafts((prev) => ({...prev, [order.id]: e.target.value}))
                            }
                            placeholder="e.g. FMPC4829103421"
                            className="w-full min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-3 rounded-none border border-[#E6E1D9] bg-white text-sm sm:text-xs font-mono focus:outline-none focus:border-[#7A232E]"
                          />
                        </div>

                        <div className="grid grid-cols-12 gap-2">
                          <div className="col-span-7 sm:col-span-6">
                            <label className="block text-[9.5px] sm:text-[10px] font-medium uppercase tracking-[0.11em] text-[#6B655E] mb-1">
                              Status
                            </label>
                            <select
                              value={order.status}
                              onChange={(e) =>
                                handleStatusChange(order, e.target.value as OrderStatus)
                              }
                              className="w-full min-h-[38px] sm:min-h-[42px] px-2 sm:px-2.5 rounded-none border border-[#E6E1D9] bg-white text-xs focus:outline-none focus:border-[#7A232E]"
                            >
                              <option value="confirmed">Confirmed</option>
                              <option value="crafting">Handcrafting</option>
                              <option value="shipped">Shipped</option>
                              <option value="delivered">Delivered</option>
                              <option value="cancelled">Cancelled</option>
                            </select>
                          </div>
                          <div className="col-span-5 sm:col-span-6 flex items-end">
                            <button
                              type="button"
                              onClick={() => handleStatusChange(order, order.status)}
                              className="w-full min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-4 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.1em] sm:tracking-[0.12em] hover:bg-[#5E1A23] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                            >
                              Save &amp; Notify
                            </button>
                          </div>
                        </div>

                        {canBookShipment || trackUrl ? (
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            {canBookShipment ? (
                              <button
                                type="button"
                                disabled={isBooking}
                                onClick={() => void handleCreateShipment(order)}
                                className="min-h-[34px] px-2.5 rounded-none border border-[#1F1D1B]/25 bg-[#FAF9F7] text-[#1F1D1B] text-[10px] font-medium uppercase tracking-[0.09em] hover:border-[#7A232E] hover:text-[#7A232E] disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                {isBooking ? (
                                  <Loader2 className="w-3 h-3 animate-spin" strokeWidth={1.8} />
                                ) : (
                                  <Truck className="w-3 h-3" strokeWidth={1.7} />
                                )}
                                <span>
                                  {isBooking
                                    ? 'Booking...'
                                    : parsed.awb
                                      ? 'Re-book Ekart'
                                      : 'Ship via Ekart'}
                                </span>
                              </button>
                            ) : (
                              <span />
                            )}

                            {trackUrl ? (
                              <a
                                href={trackUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-h-[34px] px-2 inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.1em] text-[#7A232E] hover:underline underline-offset-4"
                              >
                                <span>Track on Ekart</span>
                                <ExternalLink className="w-3 h-3" strokeWidth={1.7} />
                              </a>
                            ) : null}
                          </div>
                        ) : null}

                        {feedback ? (
                          <p
                            className={`text-[11px] leading-snug px-2.5 py-1.5 border ${
                              feedback.kind === 'ok'
                                ? 'text-[#105B3D] border-[#105B3D]/25 bg-[#105B3D]/[0.05]'
                                : 'text-[#7A232E] border-[#7A232E]/25 bg-[#7A232E]/[0.05]'
                            }`}
                          >
                            {feedback.text}
                          </p>
                        ) : null}
                      </div>
                    );
                  })()}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* PUSH ALERTS */}
      {section === 'alerts' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
          <form
            onSubmit={handleSendBroadcast}
            className="lg:col-span-5 bg-white border border-[#1F1D1B]/10 p-4 sm:p-6 space-y-4 h-fit"
          >
            <h2 className="font-serif text-2xl font-medium text-[#1F1D1B]">
              Send Push Notification
            </h2>
            <p className="text-xs text-[#6B655E] leading-relaxed">
              Broadcast a flash sale, restock, or announcement directly to shoppers’ Alerts feed and enabled devices.
            </p>
            <select
              value={bKind}
              onChange={(e) => setBKind(e.target.value as BroadcastKind)}
              className={inputCls}
            >
              <option value="flash_sale">Flash Sale</option>
              <option value="restock">Restock Alert</option>
              <option value="announcement">Announcement</option>
            </select>
            <input
              type="text"
              required
              maxLength={LIMITS.TITLE_MAX}
              value={bTitle}
              onChange={(e) => setBTitle(e.target.value)}
              placeholder="Headline (e.g. 24-Hour Sunflower Flash Sale)"
              className={inputCls}
            />
            <textarea
              rows={3}
              required
              maxLength={LIMITS.MESSAGE_MAX}
              value={bMessage}
              onChange={(e) => setBMessage(e.target.value)}
              placeholder="Short message for customers..."
              className="w-full p-3 rounded-none border border-[#E6E1D9] bg-white text-base sm:text-sm focus:outline-none focus:border-[#7A232E]"
            />
            <input
              type="text"
              maxLength={LIMITS.PROMO_MAX}
              value={bPromo}
              onChange={(e) => setBPromo(e.target.value)}
              placeholder="Promo code (optional, e.g. BLOOM150)"
              className={`${inputCls} font-mono uppercase`}
            />
            <button
              type="submit"
              disabled={bSending}
              className="w-full min-h-[46px] rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 hover:bg-[#5E1A23] disabled:opacity-60 cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>{bSending ? 'Sending...' : 'Broadcast Alert'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {broadcasts.length === 0 ? (
              <p className="bg-white border border-[#1F1D1B]/10 p-6 text-sm text-[#6B655E]">
                No custom alerts broadcast yet.
              </p>
            ) : (
              broadcasts.map((b) => (
                <div
                  key={b.id}
                  className="bg-white border border-[#1F1D1B]/10 p-4 flex items-start justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B655E]">
                      <span className="font-medium text-[#1F1D1B]">{b.title}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatTimestamp(b.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-sm text-[#3F3A35]">{b.message}</p>
                    {b.promoCode ? (
                      <p className="mt-1 text-xs font-mono text-[#7A232E]">Code: {b.promoCode}</p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteBroadcast(b.id)}
                    aria-label="Delete alert"
                    className="p-2 text-[#6B655E] hover:text-[#7A232E] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={1.6} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      {/* REVIEWS */}
      {section === 'reviews' ? (
        <div className="bg-white border border-[#1F1D1B]/10 divide-y divide-[#1F1D1B]/10">
          {reviews.length === 0 ? (
            <p className="p-6 text-sm text-[#6B655E]">No customer reviews submitted yet.</p>
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="p-4 sm:p-5 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B655E]">
                    <span className="font-medium text-[#1F1D1B]">{r.authorName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{r.productName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-0.5 text-[#C79F56] font-mono tabular-nums">
                      <Star className="w-3 h-3 fill-[#C79F56]" />
                      {r.rating}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[#3F3A35]">{r.comment}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteReview(r.id)}
                  aria-label="Remove review"
                  className="p-2 text-[#6B655E] hover:text-[#7A232E] cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" strokeWidth={1.6} />
                </button>
              </div>
            ))
          )}
        </div>
      ) : null}
    </section>
  );
}
