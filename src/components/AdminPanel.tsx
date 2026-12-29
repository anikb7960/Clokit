import {
  Bell,
  LayoutDashboard,
  Lock,
  Package,
  Pencil,
  Plus,
  ShoppingBag,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {useMemo, useState, type FormEvent} from 'react';
import {useStore} from '../context/StoreContext';
import {STUDIO_IMAGE_OPTIONS, STUDIO_IMAGES} from '../data/catalog';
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
  adminSessionUsername?: string;
  onAdminLogout?: () => void;
  activeSection?: AdminSection;
  onSectionChange?: (section: AdminSection) => void;
}

export function AdminPanel({
  adminSessionUsername,
  onAdminLogout,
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
    publishStarterCatalog,
    saveProduct,
    deleteProduct,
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
  const [pImageUrl, setPImageUrl] = useState<string>(STUDIO_IMAGES.sunflower);
  const [pTag, setPTag] = useState('Handmade');
  const [pActive, setPActive] = useState(true);
  const [productSaving, setProductSaving] = useState(false);
  const [productError, setProductError] = useState('');

  // Order tracking draft inputs
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});

  // Broadcast form state
  const [bTitle, setBTitle] = useState('');
  const [bMessage, setBMessage] = useState('');
  const [bKind, setBKind] = useState<BroadcastKind>('flash_sale');
  const [bPromo, setBPromo] = useState('');
  const [bSending, setBSending] = useState(false);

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

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'all') return adminOrders;
    return adminOrders.filter((o) => o.status === orderFilter);
  }, [adminOrders, orderFilter]);

  const inputCls =
    'w-full min-h-[42px] px-3 rounded-none border border-[#E6E1D9] bg-white text-base sm:text-sm text-[#1F1D1B] placeholder:text-[#6B655E]/70 focus:outline-none focus:border-[#7A232E]';
  const labelCls =
    'block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6B655E] mb-1.5';

  const hasCredentialSession = Boolean(adminSessionUsername);

  if (!authReady && !hasCredentialSession) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-sm text-[#6B655E]">
        Checking account permissions...
      </div>
    );
  }

  if (!hasCredentialSession) {
    return (
      <section className="max-w-lg mx-auto px-4 sm:px-6 py-24 text-center">
        <Lock className="w-9 h-9 text-[#B8B1A8] stroke-1 mx-auto mb-4" />
        <h1 className="font-serif text-3xl font-medium text-[#1F1D1B]">
          Admin Access Restricted
        </h1>
        <p className="mt-2.5 text-sm text-[#6B655E] leading-relaxed">
          Please sign in through the <strong>Admin</strong> tab using your shop owner username and password.
        </p>
      </section>
    );
  }

  const resetProductForm = () => {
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
    setPImageUrl(STUDIO_IMAGES.sunflower);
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
    setPImageUrl(product.imageUrl);
    setPTag(product.tag || '');
    setPActive(product.active);
    setProductError('');
    setShowMobileProductForm(true);
    setSection('products');
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setProductError('');
    if (!isAdmin) {
      setProductError('Sign in with your authorized store owner Google account first to save products.');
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
        imageUrl: pImageUrl,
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
    const tracking = trackingDrafts[order.id] ?? order.trackingNumber ?? '';
    void updateOrderStatus(order, nextStatus, tracking);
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
            <span className="font-medium text-[#1F1D1B]">{adminSessionUsername}</span>
            {isAdmin && user?.email ? ` · ${user.email}` : ''}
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
            onClick={() => {
              if (onAdminLogout) {
                onAdminLogout();
              } else {
                void signOut();
              }
            }}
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
                {isAdmin
                  ? 'No customer orders have been placed yet.'
                  : 'Sign in with your authorized store owner Google account to load live customer orders.'}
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
        </div>
      ) : null}

      {/* PRODUCTS */}
      {section === 'products' ? (
        <div className="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-8">
          {/* Mobile toggle button to open Add Bouquet form */}
          {!showMobileProductForm ? (
            <button
              type="button"
              onClick={() => setShowMobileProductForm(true)}
              className="lg:hidden w-full min-h-[46px] rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Bouquet</span>
            </button>
          ) : null}

          <form
            onSubmit={handleSaveProduct}
            className={`${
              showMobileProductForm ? 'block' : 'hidden lg:block'
            } lg:col-span-5 bg-white border border-[#1F1D1B]/10 p-4 sm:p-6 space-y-4 h-fit`}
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

            <div>
              <label className={labelCls}>Product photo</label>
              <div className="grid grid-cols-2 gap-2 mb-2">
                {STUDIO_IMAGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.url}
                    type="button"
                    onClick={() => setPImageUrl(opt.url)}
                    className={`flex items-center gap-2 p-1.5 rounded-none border text-left text-xs cursor-pointer ${
                      pImageUrl === opt.url
                        ? 'border-[#7A232E] bg-[#F3F1ED]'
                        : 'border-[#E6E1D9] bg-white'
                    }`}
                  >
                    <img
                      src={opt.url}
                      alt={opt.label}
                      className="w-8 h-10 object-cover shrink-0"
                    />
                    <span className="line-clamp-2 leading-tight">{opt.label}</span>
                  </button>
                ))}
              </div>
              <input
                type="text"
                required
                maxLength={LIMITS.IMAGE_URL_MAX}
                value={pImageUrl}
                onChange={(e) => setPImageUrl(e.target.value)}
                placeholder="Or paste image URL"
                className="w-full min-h-[40px] px-3 rounded-none border border-[#E6E1D9] bg-white text-base sm:text-xs focus:outline-none focus:border-[#7A232E]"
              />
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
              disabled={productSaving}
              className="w-full min-h-[46px] rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 hover:bg-[#5E1A23] disabled:opacity-60 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {productSaving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Bouquet'}
              </span>
            </button>
          </form>

          {/* Product Listing */}
          <div className="lg:col-span-7 space-y-3">
            {products.map((p) => (
              <div
                key={p.id}
                className="bg-white border border-[#1F1D1B]/10 p-3.5 sm:p-4 flex items-center gap-3.5"
              >
                <img
                  src={p.imageUrl}
                  alt={p.name}
                  className="w-16 h-20 object-cover bg-[#F3F1ED] border border-[#1F1D1B]/10 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] uppercase tracking-[0.08em] text-[#6B655E]">
                    <span>{p.category}</span>
                    {!p.active ? (
                      <span className="px-1.5 py-0.5 bg-[#F3F1ED] text-[#6B655E]">Hidden</span>
                    ) : null}
                    {p.isFlashSale ? (
                      <span className="px-1.5 py-0.5 bg-[#7A232E]/[0.08] text-[#7A232E] font-medium">
                        Flash Sale
                      </span>
                    ) : null}
                  </div>
                  <h3 className="font-serif text-[17px] sm:text-lg font-medium text-[#1F1D1B] truncate mt-0.5 leading-snug">
                    {p.name}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <span className="font-mono text-sm font-medium text-[#1F1D1B] tabular-nums">
                      {p.isFlashSale && p.flashSalePrice && p.flashSalePrice < p.price
                        ? formatMoney(p.flashSalePrice)
                        : formatMoney(p.price)}
                    </span>
                    {p.isFlashSale && p.flashSalePrice && p.flashSalePrice < p.price ? (
                      <span className="font-mono text-[11px] text-[#6B655E] line-through tabular-nums">
                        {formatMoney(p.price)}
                      </span>
                    ) : null}
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        p.stock <= 3 ? 'text-[#7A232E] font-medium' : 'text-[#6B655E]'
                      }`}
                    >
                      {p.stock} in stock
                    </span>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-1.5 sm:gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => loadProductForEdit(p)}
                    className="min-h-[38px] px-3 rounded-none border border-[#E6E1D9] text-[10.5px] uppercase tracking-[0.1em] font-medium text-[#1F1D1B] hover:border-[#7A232E] inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" strokeWidth={1.7} />
                    <span>Edit</span>
                  </button>
                  {!catalogIsPreview && isAdmin ? (
                    <button
                      type="button"
                      onClick={() => void deleteProduct(p.id)}
                      aria-label={`Delete ${p.name}`}
                      className="min-h-[38px] px-2.5 rounded-none border border-[#E6E1D9] text-[#6B655E] hover:text-[#7A232E] hover:border-[#7A232E] inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.6} />
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* ORDERS */}
      {section === 'orders' ? (
        <div className="space-y-4">
          {adminOrders.length > 0 ? (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {(
                [
                  {id: 'all', label: `All (${adminOrders.length})`},
                  {id: 'confirmed', label: 'Confirmed'},
                  {id: 'crafting', label: 'Crafting'},
                  {id: 'shipped', label: 'Shipped'},
                  {id: 'delivered', label: 'Delivered'},
                  {id: 'cancelled', label: 'Cancelled'},
                ] as {id: 'all' | OrderStatus; label: string}[]
              ).map((chip) => {
                const active = orderFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setOrderFilter(chip.id)}
                    className={`min-h-[34px] px-3 shrink-0 text-[10px] font-medium uppercase tracking-[0.1em] border transition-colors cursor-pointer ${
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
              {isAdmin
                ? 'No orders have been placed yet.'
                : 'Sign in with your authorized store owner Google account to view and manage customer orders.'}
            </p>
          ) : filteredOrders.length === 0 ? (
            <p className="bg-white border border-[#1F1D1B]/10 p-6 text-center text-sm text-[#6B655E]">
              No orders with status “{orderFilter}”.
            </p>
          ) : (
            filteredOrders.map((order) => (
              <div
                key={order.id}
                className="bg-white border border-[#1F1D1B]/10 p-4 sm:p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[13px] sm:text-sm font-medium text-[#1F1D1B] tabular-nums">
                        {order.orderNumber}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 text-[9.5px] uppercase tracking-[0.08em] font-medium border ${
                          ORDER_STATUS_BADGE[order.status]
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>
                    <p className="mt-1 text-[11.5px] text-[#6B655E]">
                      {formatTimestamp(order.createdAt)} ·{' '}
                      {PAYMENT_LABELS[order.paymentMethod] || order.paymentMethod.toUpperCase()} ·{' '}
                      {order.paymentStatus === 'paid_test'
                        ? 'Test Paid'
                        : order.paymentStatus === 'cod_pending'
                          ? 'Pay on Delivery'
                          : order.paymentStatus}
                    </p>
                    <p className="text-sm font-medium text-[#1F1D1B] mt-2">
                      {order.customerName}{' '}
                      <span className="font-mono text-xs font-normal text-[#6B655E]">
                        ({order.phone})
                      </span>
                    </p>
                    <p className="text-xs text-[#6B655E] leading-snug mt-0.5">
                      {order.address}, {order.city} — {order.postalCode}
                    </p>
                    {order.giftCardNote ? (
                      <p className="text-xs text-[#7A232E] mt-1.5 bg-[#7A232E]/[0.04] border border-[#7A232E]/15 px-2.5 py-1.5">
                        Card note: “{order.giftCardNote}”
                      </p>
                    ) : null}
                  </div>
                  <span className="shrink-0 font-mono text-[17px] sm:text-lg font-medium text-[#1F1D1B] tabular-nums">
                    {formatMoney(order.total)}
                  </span>
                </div>

                {/* Ordered items preview so admin sees what to pack */}
                {order.items?.length > 0 ? (
                  <ul className="divide-y divide-[#1F1D1B]/8 border-t border-[#1F1D1B]/10">
                    {order.items.map((item, idx) => (
                      <li key={`${item.productId}-${idx}`} className="py-2.5 flex items-center gap-3">
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-10 h-12 object-cover bg-[#F3F1ED] border border-[#1F1D1B]/10 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-[#1F1D1B] truncate">{item.name}</p>
                          <p className="font-mono text-[11px] text-[#6B655E] tabular-nums">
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

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-[#1F1D1B]/10">
                  <div>
                    <label className={labelCls}>Tracking number</label>
                    <input
                      type="text"
                      maxLength={LIMITS.TRACKING_MAX}
                      value={trackingDrafts[order.id] ?? order.trackingNumber ?? ''}
                      onChange={(e) =>
                        setTrackingDrafts((prev) => ({...prev, [order.id]: e.target.value}))
                      }
                      placeholder="e.g. DLH-48291034"
                      className="w-full min-h-[42px] px-3 rounded-none border border-[#E6E1D9] bg-white text-base sm:text-xs font-mono focus:outline-none focus:border-[#7A232E]"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Order status (sends alert)</label>
                    <select
                      value={order.status}
                      onChange={(e) => handleStatusChange(order, e.target.value as OrderStatus)}
                      className="w-full min-h-[42px] px-2.5 rounded-none border border-[#E6E1D9] bg-white text-base sm:text-xs focus:outline-none focus:border-[#7A232E]"
                    >
                      <option value="confirmed">Confirmed</option>
                      <option value="crafting">Handcrafting</option>
                      <option value="shipped">Shipped</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() => handleStatusChange(order, order.status)}
                      className="w-full min-h-[42px] px-4 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.12em] hover:bg-[#5E1A23] cursor-pointer"
                    >
                      Save &amp; Notify
                    </button>
                  </div>
                </div>
              </div>
            ))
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
