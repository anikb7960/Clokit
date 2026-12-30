import {ArrowRight, Bell, Heart, Search, Star, X} from 'lucide-react';
import {useMemo, useState} from 'react';
import {AlertsView} from './components/AlertsView';
import {CartCheckoutDrawer} from './components/CartCheckoutDrawer';
import {ErrorBoundary} from './components/ErrorBoundary';
import {FaqAccordion} from './components/FaqAccordion';
import {Header} from './components/Header';
import {LoginPromptModal} from './components/LoginPromptModal';
import {LoginView} from './components/LoginView';
import {OrdersView} from './components/OrdersView';
import {ProductCard} from './components/ProductCard';
import {ProductDetailPage} from './components/ProductDetailPage';
import {PWAInstallButton} from './components/PWAInstallButton';
import {TrackOrderBanner} from './components/TrackOrderBanner';
import {WishlistView} from './components/WishlistView';
import {StoreProvider, useStore} from './context/StoreContext';
import {BRAND_LOGO, BRAND_NAME, STUDIO_IMAGES} from './data/catalog';
import {useOnlineStatus} from './hooks/usePWAInstall';
import {
  formatTimestamp,
  PRODUCT_CATEGORIES,
  type ActiveTab,
  type AdminSection,
  type Product,
  type ProductCategory,
} from './types';

function StoreShell() {
  const {
    user,
    openLoginPrompt,
    products,
    productsLoading,
    reviews,
    broadcasts,
    addToCart,
    wishlistIds,
    toggleWishlist,
    toasts,
    dismissToast,
    isCartOpen,
    setCartOpen,
  } = useStore();

  const isOnline = useOnlineStatus();

  const [activeTab, setActiveTab] = useState<ActiveTab>('shop');
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [wishlistOnly, setWishlistOnly] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [adminSection, setAdminSection] = useState<AdminSection>('overview');
  const [addProductTrigger, setAddProductTrigger] = useState(0);
  const [orderTrackQuery, setOrderTrackQuery] = useState('');

  const selectedProduct = useMemo(
    () => (selectedProductId ? products.find((p) => p.id === selectedProductId) || null : null),
    [products, selectedProductId],
  );
  const setSelectedProduct = (product: Product | null) => {
    setActiveTab('shop');
    setSelectedProductId(product ? product.id : null);
  };
  const handleTabChange = (tab: ActiveTab) => {
    if (tab !== 'orders') setOrderTrackQuery('');
    setActiveTab(tab);
    setSelectedProductId(null);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };
  const handleTrackOrder = (query: string) => {
    setOrderTrackQuery(query);
    setSelectedProductId(null);
    setActiveTab('orders');
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const latestBroadcast = user ? broadcasts[0] : undefined;

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.active) return false;
      if (wishlistOnly && !wishlistIds.includes(p.id)) return false;
      const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [products, selectedCategory, searchTerm, wishlistOnly, wishlistIds]);

  const scrollToCollection = () => {
    const el = document.getElementById('collection');
    el?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F7] text-[#1F1D1B]">
      {/* Slim dismissible heritage maroon flash-sale announcement bar */}
      {latestBroadcast && !bannerDismissed && activeTab === 'shop' ? (
        <div className="bg-[#7A232E] text-[#FAF9F7] h-9 px-4 flex items-center justify-center gap-3 text-[11px] uppercase tracking-[0.12em]">
          <button
            type="button"
            onClick={() => setActiveTab('alerts')}
            className="truncate hover:underline underline-offset-4 cursor-pointer"
          >
            {latestBroadcast.title}
            {latestBroadcast.promoCode ? (
              <>
                {' '}· Code{' '}
                <span className="font-mono font-medium tracking-normal normal-case">
                  {latestBroadcast.promoCode}
                </span>
              </>
            ) : null}
          </button>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="p-0.5 text-[#FAF9F7]/75 hover:text-[#FAF9F7] cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.6} />
          </button>
        </div>
      ) : null}

      <Header
        activeTab={activeTab}
        onTabChange={handleTabChange}
        adminSection={adminSection}
        onAdminSectionChange={(sec) => {
          setAdminSection(sec);
          window.scrollTo({top: 0, behavior: 'smooth'});
        }}
        onAdminAddItem={() => {
          setAdminSection('add_product');
          setActiveTab('admin');
          setAddProductTrigger((n) => n + 1);
          window.scrollTo({top: 0, behavior: 'smooth'});
        }}
      />

      <main className="flex-1 pb-24 md:pb-10">
        {activeTab === 'shop' ? (
          selectedProduct ? (
            <ProductDetailPage
              product={selectedProduct}
              onBack={() => setSelectedProductId(null)}
            />
          ) : (
          <>
            {/* Collection Section placed at the top for immediate shopping */}
            <section
              id="collection"
              className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-4 sm:pt-7 pb-14 sm:pb-20 scroll-mt-16"
            >
              <div className="mb-5">
                <div className="relative w-full md:max-w-sm">
                  <Search
                    className="w-3.5 h-3.5 text-[#6B655E] absolute left-0 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.6}
                  />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search bouquets..."
                    aria-label="Search bouquets"
                    className="w-full min-h-[40px] pl-6 pr-2 rounded-none bg-transparent border-b border-[#B8B1A8] text-sm text-[#1F1D1B] placeholder:text-[#6B655E]/75 focus:outline-none focus:border-[#7A232E]"
                  />
                </div>
              </div>

              {/* Clean underlined category tabs + Wishlist Only toggle */}
              <div className="flex items-center justify-between gap-4 border-b border-[#1F1D1B]/10 mb-7 overflow-x-auto no-scrollbar">
                <div
                  className="flex items-center gap-6 shrink-0"
                  role="tablist"
                  aria-label="Filter by category"
                >
                  {(['All', ...PRODUCT_CATEGORIES] as const).map((cat) => {
                    const active = selectedCategory === cat && !wishlistOnly;
                    return (
                      <button
                        key={cat}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setSelectedCategory(cat);
                          setWishlistOnly(false);
                        }}
                        className={`relative pb-3 text-[11px] font-medium uppercase tracking-[0.12em] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          active ? 'text-[#1F1D1B]' : 'text-[#6B655E] hover:text-[#1F1D1B]'
                        }`}
                      >
                        {cat}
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

                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      openLoginPrompt(
                        'Sign in with your Google account to view your saved wishlist.',
                        () => setWishlistOnly(true),
                      );
                      return;
                    }
                    setWishlistOnly((prev) => !prev);
                  }}
                  aria-pressed={wishlistOnly}
                  className={`relative pb-3 inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    wishlistOnly ? 'text-[#7A232E]' : 'text-[#6B655E] hover:text-[#1F1D1B]'
                  }`}
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${wishlistOnly ? 'fill-[#7A232E] text-[#7A232E]' : ''}`}
                    strokeWidth={1.6}
                  />
                  <span>
                    Wishlist Only{' '}
                    <span className="font-mono tabular-nums tracking-normal">
                      ({wishlistIds.length})
                    </span>
                  </span>
                  {wishlistOnly ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-[-1px] h-[2px] bg-[#7A232E]"
                    />
                  ) : null}
                </button>
              </div>

              {filteredProducts.length === 0 ? (
                <div className="py-16 text-center border border-[#1F1D1B]/10 bg-[#F3F1ED]/50">
                  {productsLoading ? (
                    <p className="font-serif text-2xl text-[#1F1D1B]">Loading bouquets...</p>
                  ) : !wishlistOnly && products.filter((p) => p.active).length === 0 ? (
                    <>
                      <p className="font-serif text-2xl text-[#1F1D1B]">
                        No bouquets available yet
                      </p>
                      <p className="mt-1.5 text-sm text-[#6B655E]">
                        New handmade bouquets will appear here as soon as they are added.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-serif text-2xl text-[#1F1D1B]">
                        {wishlistOnly
                          ? 'Your wishlist is empty'
                          : 'No bouquets match that search'}
                      </p>
                      <p className="mt-1.5 text-sm text-[#6B655E]">
                        {wishlistOnly
                          ? 'Tap the heart on any bouquet to save it here for later.'
                          : 'Try another keyword or clear your filters.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategory('All');
                          setSearchTerm('');
                          setWishlistOnly(false);
                        }}
                        className="mt-4 text-[11px] font-medium uppercase tracking-[0.14em] text-[#7A232E] underline underline-offset-4 cursor-pointer"
                      >
                        Show all bouquets
                      </button>
                    </>
                  )}
                </div>
              ) : (
                /* Crisp 2-column portrait grid on mobile, 4-column grid on desktop */
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3.5 gap-y-7 sm:gap-x-6 sm:gap-y-10">
                  {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onSelect={setSelectedProduct}
                      isWishlisted={wishlistIds.includes(product.id)}
                      onToggleWishlist={toggleWishlist}
                      onQuickAdd={(p) => {
                        if (!user) {
                          openLoginPrompt(
                            'Sign in with your Google account to add this bouquet to your bag.',
                            () => {
                              addToCart(p, 1);
                              setCartOpen(true);
                            },
                          );
                          return;
                        }
                        addToCart(p, 1);
                        setCartOpen(true);
                      }}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Editorial Heritage Hero */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20 border-t border-[#1F1D1B]/10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                {/* Copy column */}
                <div className="order-2 lg:order-1 lg:col-span-5 flex flex-col justify-center">
                  <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#7A232E]">
                    Small-batch chenille &amp; velvet florals
                  </p>
                  <h1 className="mt-4 font-serif text-[40px] sm:text-[52px] lg:text-[60px] font-medium tracking-[-0.02em] text-[#1F1D1B] leading-[1.03]">
                    Forever flowers, <em className="italic font-medium text-[#7A232E]">shaped by hand.</em>
                  </h1>
                  <p className="mt-5 text-[15px] text-[#3F3A35] leading-[1.7] max-w-md">
                    Twisted from plush chenille and velvet stems, finished with pleated paper wraps, satin bows, and a custom card tucked straight behind the blooms.
                  </p>

                  <div className="mt-8 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={scrollToCollection}
                      className="min-h-[48px] px-6 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.14em] inline-flex items-center gap-2.5 hover:bg-[#5E1A23] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                    >
                      <span>Explore Bouquets</span>
                      <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('alerts')}
                      className="min-h-[48px] px-5 rounded-none border border-[#1F1D1B]/20 bg-transparent text-[#1F1D1B] text-[11px] font-medium uppercase tracking-[0.14em] inline-flex items-center gap-2 hover:border-[#7A232E] hover:text-[#7A232E] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                    >
                      <Bell className="w-3.5 h-3.5 text-[#C79F56]" strokeWidth={1.75} />
                      <span>Flash Sale Alerts</span>
                    </button>
                  </div>

                  <p className="mt-7 pt-5 border-t border-[#1F1D1B]/10 text-[11px] uppercase tracking-[0.1em] text-[#6B655E] flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span>UPI &amp; Razorpay</span>
                    <span aria-hidden="true">·</span>
                    <span>Cash on delivery</span>
                    <span aria-hidden="true">·</span>
                    <span>Free delivery over ₹999</span>
                  </p>
                </div>

                {/* Dual real handmade bouquet photography showcase in sharp frames */}
                <div className="order-1 lg:order-2 lg:col-span-7 grid grid-cols-2 gap-3 sm:gap-5 items-stretch">
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(products[0] || null)}
                    className="group relative aspect-[3/4] sm:aspect-[4/5] w-full rounded-none overflow-hidden bg-[#F3F1ED] border border-[#1F1D1B]/10 text-left cursor-pointer"
                  >
                    <img
                      src={STUDIO_IMAGES.sunflower}
                      alt="Handmade Golden Sunflower and Daisy Chenille Bouquet"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.035]"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1F1D1B]/80 via-[#1F1D1B]/25 to-transparent p-3.5 sm:p-5">
                      <span className="block text-[10px] uppercase tracking-[0.14em] text-[#FAF9F7]/80">
                        Sunflower Series
                      </span>
                      <span className="block font-serif text-base sm:text-xl font-medium text-[#FAF9F7] leading-tight mt-0.5">
                        Golden Sunflower
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedProduct(products[1] || products[0] || null)}
                    className="group relative aspect-[3/4] sm:aspect-[4/5] w-full rounded-none overflow-hidden bg-[#F3F1ED] border border-[#1F1D1B]/10 text-left cursor-pointer sm:translate-y-6"
                  >
                    <img
                      src={STUDIO_IMAGES.blueVelvet}
                      alt="Handmade Royal Blue Velvet Tulip, Daisy and Lily Bouquet"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.035]"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1F1D1B]/80 via-[#1F1D1B]/25 to-transparent p-3.5 sm:p-5">
                      <span className="block text-[10px] uppercase tracking-[0.14em] text-[#FAF9F7]/80">
                        Blue Velvet Series
                      </span>
                      <span className="block font-serif text-base sm:text-xl font-medium text-[#FAF9F7] leading-tight mt-0.5">
                        Royal Blue Velvet
                      </span>
                    </div>
                  </button>
                </div>
              </div>
            </section>

            {/* Warm Sandstone Studio Craftsmanship Lookbook */}
            <section className="bg-[#F3F1ED] border-y border-[#1F1D1B]/10">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-16 sm:py-24">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
                  <div className="lg:col-span-6 space-y-6">
                    <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#7A232E]">
                      From our studio table
                    </p>
                    <h2 className="font-serif text-3xl sm:text-[44px] font-medium tracking-[-0.015em] text-[#1F1D1B] leading-[1.08]">
                      Thoughtful gifts that <em className="italic font-medium">never fade.</em>
                    </h2>
                    <p className="text-[15px] text-[#3F3A35] leading-[1.7] max-w-lg">
                      Fresh flowers last a weekend. Every {BRAND_NAME} arrangement is carefully shaped by hand using soft chenille and velvet stems, layered in vintage newsprint or ivory-gold fan paper, and tied with satin ribbons so it arrives looking straight out of a boutique flower bar.
                    </p>

                    <div className="grid grid-cols-2 gap-x-8 gap-y-6 pt-7 border-t border-[#1F1D1B]/10">
                      <div>
                        <h3 className="font-serif text-lg font-medium text-[#1F1D1B]">
                          Built to last
                        </h3>
                        <p className="mt-1 text-xs text-[#6B655E] leading-relaxed">
                          Zero watering, zero wilting, gentle indoor display for years.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-serif text-lg font-medium text-[#1F1D1B]">
                          Personal card
                        </h3>
                        <p className="mt-1 text-xs text-[#6B655E] leading-relaxed">
                          Add a birthday or keepsake message tucked inside the wrap.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-serif text-lg font-medium text-[#1F1D1B]">
                          Tracked delivery
                        </h3>
                        <p className="mt-1 text-xs text-[#6B655E] leading-relaxed">
                          Follow every step from crafting table to doorstep arrival.
                        </p>
                      </div>
                      <div>
                        <h3 className="font-serif text-lg font-medium text-[#1F1D1B]">
                          Flexible checkout
                        </h3>
                        <p className="mt-1 text-xs text-[#6B655E] leading-relaxed">
                          Pay securely with UPI, Razorpay, Stripe, PayPal, or COD.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-6 grid grid-cols-2 gap-3 sm:gap-5 items-center">
                    <div className="aspect-[4/5] rounded-none overflow-hidden bg-[#E6E1D9] border border-[#1F1D1B]/10">
                      <img
                        src={STUDIO_IMAGES.sunflower}
                        alt="Close view of newsprint-wrapped handmade sunflower bouquet"
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-full h-full object-cover object-bottom"
                      />
                    </div>
                    <div className="aspect-[4/5] rounded-none overflow-hidden bg-[#E6E1D9] border border-[#1F1D1B]/10 mt-6 sm:mt-10">
                      <img
                        src={STUDIO_IMAGES.blueVelvet}
                        alt="Close view of royal blue velvet tulip and lace trim"
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-full h-full object-cover object-center"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Customer Notes / Reviews */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-16 sm:py-20">
              <div className="flex items-baseline justify-between gap-4 mb-8">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#6B655E]">
                    Collector Stories
                  </p>
                  <h2 className="mt-1.5 font-serif text-3xl sm:text-[38px] font-medium text-[#1F1D1B]">
                    Customer Notes
                  </h2>
                </div>
                <span className="font-mono text-xs text-[#6B655E] tabular-nums shrink-0">
                  {user ? `${reviews.length} ${reviews.length === 1 ? 'note' : 'notes'}` : 'Sign in required'}
                </span>
              </div>

              {!user ? (
                <div className="border-t border-b border-[#1F1D1B]/10 py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <p className="text-sm text-[#6B655E] max-w-md">
                    Sign in with Google to view verified buyer notes, ratings, and saved orders.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      openLoginPrompt('Sign in with your Google account to view customer notes and reviews.')
                    }
                    className="self-start sm:self-auto text-[11px] font-medium uppercase tracking-[0.14em] text-[#7A232E] underline underline-offset-4 cursor-pointer whitespace-nowrap"
                  >
                    Sign in to view
                  </button>
                </div>
              ) : reviews.length === 0 ? (
                <div className="border-t border-b border-[#1F1D1B]/10 py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <p className="text-sm text-[#6B655E] max-w-md">
                    Verified buyer reviews appear here as customers share how their bouquet arrived. Open any arrangement to leave the first note.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(products[0] || null)}
                    className="self-start sm:self-auto text-[11px] font-medium uppercase tracking-[0.14em] text-[#7A232E] underline underline-offset-4 cursor-pointer whitespace-nowrap"
                  >
                    Write a review
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10 border-t border-[#1F1D1B]/10 pt-9">
                  {reviews.slice(0, 6).map((r) => (
                    <article key={r.id} className="flex flex-col gap-3">
                      <span className="inline-flex items-center gap-0.5 text-[#C79F56]">
                        {Array.from({length: 5}).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3.5 h-3.5 ${
                              i < r.rating ? 'fill-[#C79F56]' : 'text-[#E6E1D9]'
                            }`}
                          />
                        ))}
                      </span>
                      <p className="font-serif text-[20px] leading-snug text-[#1F1D1B]">
                        “{r.comment}”
                      </p>
                      <p className="mt-auto text-xs text-[#6B655E]">
                        {r.authorName} · {r.productName} · {formatTimestamp(r.createdAt)}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </section>

            {/* Frequently Asked Questions Accordion */}
            <FaqAccordion />

            {/* Dedicated Track Order Section */}
            <TrackOrderBanner onTrackOrder={handleTrackOrder} />
          </>
          )
        ) : activeTab === 'orders' ? (
          <OrdersView
            onShopClick={() => handleTabChange('shop')}
            initialQuery={orderTrackQuery}
          />
        ) : activeTab === 'wishlist' ? (
          <WishlistView
            onSelectProduct={setSelectedProduct}
            onShopClick={() => handleTabChange('shop')}
          />
        ) : activeTab === 'alerts' ? (
          <AlertsView onGoOrders={() => handleTabChange('orders')} />
        ) : (
          <LoginView
            adminSection={adminSection}
            onAdminSectionChange={(sec) => {
              setAdminSection(sec);
              window.scrollTo({top: 0, behavior: 'smooth'});
            }}
            addProductTrigger={addProductTrigger}
            onNavigateOrders={() => handleTabChange('orders')}
            onNavigateWishlist={() => handleTabChange('wishlist')}
            onNavigateAlerts={() => handleTabChange('alerts')}
          />
        )}
      </main>

      {/* Quiet Heritage Footer */}
      <footer className="border-t border-[#1F1D1B]/10 bg-[#F3F1ED]/70 mb-[58px] md:mb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-11 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-xs text-[#6B655E]">
          <div className="flex items-center gap-3.5">
            <img
              src={BRAND_LOGO}
              alt={BRAND_NAME}
              className="h-12 w-auto aspect-[3/2] object-cover border border-[#7A232E]/20 shrink-0"
            />
            <div>
              <span className="font-serif text-2xl font-medium text-[#7A232E]">
                {BRAND_NAME}
              </span>
              <p className="mt-0.5">
                Handmade artificial flowers · Pan-India delivery · UPI, Razorpay, Stripe, PayPal &amp; COD
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] uppercase tracking-[0.12em]">
            <button
              type="button"
              onClick={() => handleTabChange('shop')}
              className="hover:text-[#1F1D1B] cursor-pointer"
            >
              Shop
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('wishlist')}
              className="hover:text-[#1F1D1B] cursor-pointer"
            >
              Wishlist
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('orders')}
              className="hover:text-[#1F1D1B] cursor-pointer"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('alerts')}
              className="hover:text-[#1F1D1B] cursor-pointer"
            >
              Flash Sales
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedProductId(null);
                setActiveTab('shop');
                requestAnimationFrame(() => {
                  document.getElementById('faq')?.scrollIntoView({behavior: 'smooth'});
                });
              }}
              className="hover:text-[#1F1D1B] cursor-pointer"
            >
              FAQ
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('admin')}
              className="hover:text-[#1F1D1B] cursor-pointer"
            >
              Login
            </button>
            <PWAInstallButton variant="link" />
          </div>
        </div>
      </footer>

      {/* Shopping Bag & Secure Checkout Drawer */}
      <CartCheckoutDrawer onOrderComplete={() => handleTabChange('orders')} />

      {/* Login Required Popup Modal */}
      <LoginPromptModal />

      {/* Toast Notifications (anchored high when bag drawer is open so totals stay unobstructed) */}
      <div
        aria-live="polite"
        className={`fixed right-4 z-[60] flex flex-col gap-2 max-w-xs w-[calc(100vw-2rem)] pointer-events-none ${
          isCartOpen ? 'top-4 sm:top-[72px]' : 'bottom-[70px] md:bottom-5'
        }`}
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto bg-[#1F1D1B] text-[#FAF9F7] rounded-none border border-[#FAF9F7]/10 px-4 py-3 shadow-lg flex items-start justify-between gap-3 animate-sheet-up"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.1em] leading-snug">
                {t.title}
              </p>
              <p className="text-xs text-[#FAF9F7]/75 mt-0.5 leading-snug">{t.message}</p>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="p-0.5 text-[#FAF9F7]/70 hover:text-[#FAF9F7] cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Offline Notice */}
      {!isOnline ? (
        <div className="fixed bottom-[70px] md:bottom-5 left-4 z-40 rounded-none bg-[#C79F56] text-[#1F1D1B] px-4 py-2 text-[11px] font-medium uppercase tracking-[0.1em] shadow-md">
          Offline — viewing saved bouquets
        </div>
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <StoreShell />
      </StoreProvider>
    </ErrorBoundary>
  );
}
