import {
  Bell,
  Lock,
  Plus,
  ShieldCheck,
  Star,
  Trash2,
} from 'lucide-react';
import {useMemo, useState, type FormEvent} from 'react';
import {useStore} from '../context/StoreContext';
import {STUDIO_IMAGE_OPTIONS, STUDIO_IMAGES} from '../data/catalog';
import {
  formatMoney,
  formatTimestamp,
  LIMITS,
  PRODUCT_CATEGORIES,
  type BroadcastKind,
  type Order,
  type OrderStatus,
  type Product,
  type ProductCategory,
} from '../types';

type AdminSection = 'overview' | 'products' | 'orders' | 'alerts' | 'reviews';

interface AdminPanelProps {
  adminSessionUsername?: string;
  onAdminLogout?: () => void;
}

export function AdminPanel({adminSessionUsername, onAdminLogout}: AdminPanelProps = {}) {
  const {
    user,
    authReady,
    isAdmin,
    signIn,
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

  const [section, setSection] = useState<AdminSection>('overview');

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
    const avgRating =
      reviews.length > 0
        ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
        : '—';
    return {revenue, openOrders, totalOrders: adminOrders.length, avgRating};
  }, [adminOrders, reviews]);

  const inputCls =
    'w-full min-h-[42px] px-3 rounded-none border border-[#E6E1D9] bg-white text-sm text-[#1F1D1B] placeholder:text-[#6B655E]/70 focus:outline-none focus:border-[#7A232E]';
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

  if (!hasCredentialSession && !user) {
    return (
      <section className="max-w-lg mx-auto px-4 sm:px-6 py-24 text-center">
        <Lock className="w-9 h-9 text-[#B8B1A8] stroke-1 mx-auto mb-4" />
        <h1 className="font-serif text-4xl font-medium text-[#1F1D1B]">Admin Panel</h1>
        <p className="mt-2.5 text-sm text-[#6B655E] leading-relaxed">
          Sign in with your authorized shop owner Google account to manage handmade bouquets, customer orders, flash sale alerts, and reviews.
        </p>
        <button
          type="button"
          onClick={() => void signIn()}
          className="mt-7 min-h-[46px] px-7 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.14em] hover:bg-[#5E1A23] cursor-pointer"
        >
          Sign in as Admin
        </button>
      </section>
    );
  }

  if (!hasCredentialSession && !isAdmin) {
    return (
      <section className="max-w-lg mx-auto px-4 sm:px-6 py-24 text-center">
        <ShieldCheck className="w-9 h-9 text-[#B8B1A8] stroke-1 mx-auto mb-4" />
        <h1 className="font-serif text-3xl font-medium text-[#1F1D1B]">
          Admin Access Restricted
        </h1>
        <p className="mt-2.5 text-sm text-[#6B655E] leading-relaxed">
          You are currently signed in as <strong>{user?.email}</strong>. Product and order management requires the shop owner account.
        </p>
        <button
          type="button"
          onClick={() => void signOut()}
          className="mt-6 min-h-[42px] px-5 rounded-none border border-[#7A232E] text-[#7A232E] text-[11px] font-medium uppercase tracking-[0.12em] hover:bg-[#7A232E] hover:text-[#FAF9F7] transition-colors cursor-pointer"
        >
          Switch Account
        </button>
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
    setSection('products');
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setProductError('');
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

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-12 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#1F1D1B]/10">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#6B655E]">
            Boutique Management
          </p>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-medium text-[#1F1D1B]">
            Studio Admin
          </h1>
          <p className="mt-1 text-sm text-[#6B655E]">
            Signed in as {adminSessionUsername || user?.email}
            {adminSessionUsername && isAdmin && user?.email ? ` · ${user.email}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {catalogIsPreview && isAdmin ? (
            <button
              type="button"
              onClick={() => void publishStarterCatalog()}
              className="min-h-[40px] px-4 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.12em] hover:bg-[#5E1A23] cursor-pointer whitespace-nowrap"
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
            className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#6B655E] hover:text-[#1F1D1B] underline underline-offset-4 cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </div>

      {!isAdmin && hasCredentialSession ? (
        <div className="bg-[#F3F1ED] border border-[#1F1D1B]/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-[#3F3A35] leading-relaxed">
            Connect your authorized shop owner Google account to sync live product, order, and notification updates with Firestore.
          </p>
          <button
            type="button"
            onClick={() => void signIn()}
            className="min-h-[38px] px-4 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.12em] hover:bg-[#5E1A23] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Connect Google
          </button>
        </div>
      ) : null}

      {/* Sharp Underlined Admin Tabs */}
      <div className="flex items-center gap-6 border-b border-[#1F1D1B]/10 overflow-x-auto no-scrollbar">
        {(
          [
            {id: 'overview', label: 'Overview'},
            {id: 'products', label: `Products (${products.length})`},
            {id: 'orders', label: `Orders (${adminOrders.length})`},
            {id: 'alerts', label: 'Push Alerts'},
            {id: 'reviews', label: `Reviews (${reviews.length})`},
          ] as {id: AdminSection; label: string}[]
        ).map((tab) => {
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`relative pb-3 text-[11px] font-medium uppercase tracking-[0.12em] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active ? 'text-[#1F1D1B]' : 'text-[#6B655E] hover:text-[#1F1D1B]'
              }`}
            >
              {tab.label}
              {active ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-[-1px] h-[2px] bg-[#7A232E]"
                />
              ) : null}
            </button>
          );
        })}
      </div>

      {section === 'overview' ? (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {label: 'Store Revenue', value: formatMoney(metrics.revenue)},
              {label: 'Open Orders', value: String(metrics.openOrders)},
              {label: 'Products Listed', value: String(products.length)},
              {label: 'Average Rating', value: metrics.avgRating},
            ].map((stat) => (
              <div
                key={stat.label}
                className="bg-white border border-[#1F1D1B]/10 rounded-none p-5"
              >
                <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#6B655E]">
                  {stat.label}
                </p>
                <p className="mt-2.5 font-mono text-2xl sm:text-3xl font-medium text-[#1F1D1B] tabular-nums">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          {catalogIsPreview ? (
            <div className="bg-[#F3F1ED] border border-[#1F1D1B]/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-serif text-2xl font-medium text-[#1F1D1B]">
                  Publish your handmade bouquet catalog
                </h2>
                <p className="mt-1 text-sm text-[#6B655E]">
                  Your storefront is showing the preview catalog built from your uploaded photos. Publish it to Firestore so you can edit prices, stock, flash sales, and accept customer reviews.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void publishStarterCatalog()}
                className="min-h-[42px] px-5 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.12em] hover:bg-[#5E1A23] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Publish 4 Listings
              </button>
            </div>
          ) : null}

          <div className="bg-white border border-[#1F1D1B]/10 p-5 sm:p-6">
            <h2 className="font-serif text-2xl font-medium text-[#1F1D1B] mb-4">
              Recent Orders
            </h2>
            {adminOrders.length === 0 ? (
              <p className="text-sm text-[#6B655E]">No customer orders yet.</p>
            ) : (
              <div className="overflow-x-auto">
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
                        <td className="py-3 text-[#6B655E] uppercase text-xs font-mono">
                          {o.paymentMethod}
                        </td>
                        <td
                          className={`py-3 capitalize font-medium text-xs uppercase tracking-[0.08em] ${
                            o.status === 'delivered' ? 'text-[#105B3D]' : 'text-[#7A232E]'
                          }`}
                        >
                          {o.status}
                        </td>
                        <td className="py-3 text-right font-mono font-medium text-[#1F1D1B] tabular-nums">
                          {formatMoney(o.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {section === 'products' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleSaveProduct}
            className="lg:col-span-5 bg-white border border-[#1F1D1B]/10 p-5 sm:p-6 space-y-4 h-fit"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl font-medium text-[#1F1D1B]">
                {editingId ? 'Edit Bouquet' : 'Add New Bouquet'}
              </h2>
              {editingId ? (
                <button
                  type="button"
                  onClick={resetProductForm}
                  className="text-[11px] uppercase tracking-[0.1em] text-[#6B655E] hover:text-[#1F1D1B] underline cursor-pointer"
                >
                  Cancel edit
                </button>
              ) : null}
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

            <div className="flex items-center gap-6 text-xs text-[#3F3A35]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pIsFlashSale}
                  onChange={(e) => setPIsFlashSale(e.target.checked)}
                  className="accent-[#7A232E]"
                />
                <span>Flash sale active</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pActive}
                  onChange={(e) => setPActive(e.target.checked)}
                  className="accent-[#7A232E]"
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
                className="w-full min-h-[38px] px-3 rounded-none border border-[#E6E1D9] bg-white text-xs focus:outline-none focus:border-[#7A232E]"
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
                className="w-full p-3 rounded-none border border-[#E6E1D9] bg-white text-sm focus:outline-none focus:border-[#7A232E]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                maxLength={LIMITS.TAG_MAX}
                value={pTag}
                onChange={(e) => setPTag(e.target.value)}
                placeholder="Short label (optional)"
                className="w-full min-h-[40px] px-3 rounded-none border border-[#E6E1D9] bg-white text-xs focus:outline-none focus:border-[#7A232E]"
              />
              <input
                type="text"
                maxLength={LIMITS.DIMENSIONS_MAX}
                value={pDimensions}
                onChange={(e) => setPDimensions(e.target.value)}
                placeholder="Size (e.g. 42 cm tall)"
                className="w-full min-h-[40px] px-3 rounded-none border border-[#E6E1D9] bg-white text-xs focus:outline-none focus:border-[#7A232E]"
              />
            </div>

            <input
              type="text"
              maxLength={LIMITS.MATERIALS_MAX}
              value={pMaterials}
              onChange={(e) => setPMaterials(e.target.value)}
              placeholder="Materials used"
              className="w-full min-h-[40px] px-3 rounded-none border border-[#E6E1D9] bg-white text-xs focus:outline-none focus:border-[#7A232E]"
            />

            {productError ? <p className="text-xs text-[#7A232E]">{productError}</p> : null}

            <button
              type="submit"
              disabled={productSaving}
              className="w-full min-h-[44px] rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 hover:bg-[#5E1A23] disabled:opacity-60 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {productSaving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Bouquet'}
              </span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {products.map((p) => (
              <div
                key={p.id}
                className="bg-white border border-[#1F1D1B]/10 p-4 flex items-center gap-4"
              >
                <img
                  src={p.imageUrl}
                  alt={p.name}
                  className="w-16 h-20 object-cover bg-[#F3F1ED] border border-[#1F1D1B]/10 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.08em] text-[#6B655E]">
                    <span>{p.category}</span>
                    {p.isFlashSale ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#7A232E] font-medium">Flash Sale</span>
                      </>
                    ) : null}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono normal-case tracking-normal tabular-nums">
                      {p.stock} in stock
                    </span>
                  </div>
                  <h3 className="font-serif text-lg font-medium text-[#1F1D1B] truncate mt-0.5">
                    {p.name}
                  </h3>
                  <p className="font-mono text-sm font-medium text-[#1F1D1B] tabular-nums mt-0.5">
                    {p.isFlashSale && p.flashSalePrice && p.flashSalePrice < p.price
                      ? `${formatMoney(p.flashSalePrice)} (was ${formatMoney(p.price)})`
                      : formatMoney(p.price)}
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => loadProductForEdit(p)}
                    className="min-h-[36px] px-3 rounded-none border border-[#E6E1D9] text-[11px] uppercase tracking-[0.1em] font-medium text-[#1F1D1B] hover:border-[#7A232E] cursor-pointer"
                  >
                    Edit
                  </button>
                  {!catalogIsPreview ? (
                    <button
                      type="button"
                      onClick={() => void deleteProduct(p.id)}
                      aria-label={`Delete ${p.name}`}
                      className="min-h-[36px] px-2.5 rounded-none border border-[#E6E1D9] text-[#6B655E] hover:text-[#7A232E] hover:border-[#7A232E] cursor-pointer"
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

      {section === 'orders' ? (
        <div className="space-y-4">
          {adminOrders.length === 0 ? (
            <p className="bg-white border border-[#1F1D1B]/10 p-8 text-center text-sm text-[#6B655E]">
              No orders have been placed yet.
            </p>
          ) : (
            adminOrders.map((order) => (
              <div
                key={order.id}
                className="bg-white border border-[#1F1D1B]/10 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B655E]">
                      <span className="font-mono font-medium text-[#1F1D1B] tabular-nums">
                        {order.orderNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatTimestamp(order.createdAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="uppercase font-mono">{order.paymentMethod}</span>
                    </div>
                    <p className="text-sm font-medium text-[#1F1D1B] mt-1">
                      {order.customerName} ({order.phone})
                    </p>
                    <p className="text-xs text-[#6B655E]">
                      {order.address}, {order.city} {order.postalCode}
                    </p>
                    {order.giftCardNote ? (
                      <p className="text-xs text-[#7A232E] mt-1">
                        Card note: “{order.giftCardNote}”
                      </p>
                    ) : null}
                  </div>
                  <span className="font-mono text-lg font-medium text-[#1F1D1B] tabular-nums">
                    {formatMoney(order.total)}
                  </span>
                </div>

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
                      placeholder="e.g. DLH-48291034 (Delhivery / Blue Dart)"
                      className="w-full min-h-[40px] px-3 rounded-none border border-[#E6E1D9] bg-white text-xs font-mono focus:outline-none focus:border-[#7A232E]"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Order status (sends push alert)</label>
                    <select
                      value={order.status}
                      onChange={(e) => handleStatusChange(order, e.target.value as OrderStatus)}
                      className="w-full min-h-[40px] px-2.5 rounded-none border border-[#E6E1D9] bg-white text-xs focus:outline-none focus:border-[#7A232E]"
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
                      className="w-full min-h-[40px] px-4 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.12em] hover:bg-[#5E1A23] cursor-pointer"
                    >
                      Save &amp; Notify Customer
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}

      {section === 'alerts' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleSendBroadcast}
            className="lg:col-span-5 bg-white border border-[#1F1D1B]/10 p-5 sm:p-6 space-y-4 h-fit"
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
              className="w-full p-3 rounded-none border border-[#E6E1D9] bg-white text-sm focus:outline-none focus:border-[#7A232E]"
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
              className="w-full min-h-[44px] rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 hover:bg-[#5E1A23] disabled:opacity-60 cursor-pointer"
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
