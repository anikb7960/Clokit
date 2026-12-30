import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Flower2,
  Heart,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  Trash2,
} from 'lucide-react';
import {useEffect, useState, type FormEvent} from 'react';
import {useStore} from '../context/StoreContext';
import {GiftCardPreview} from './GiftCardPreview';
import {
  formatMoney,
  formatTimestamp,
  getEffectivePrice,
  getSizeTierOption,
  getTieredPrice,
  LIMITS,
  SIZE_TIERS,
  type Product,
  type SizeTier,
} from '../types';

interface ProductDetailPageProps {
  product: Product;
  onBack: () => void;
}

export function ProductDetailPage({product, onBack}: ProductDetailPageProps) {
  const {
    user,
    isAdmin,
    openLoginPrompt,
    reviews,
    addToCart,
    setCartOpen,
    openCheckout,
    submitReview,
    deleteReview,
    catalogIsPreview,
    wishlistIds,
    toggleWishlist,
    getProductGallery,
  } = useStore();

  const [quantity, setQuantity] = useState(1);
  const [selectedTier, setSelectedTier] = useState<SizeTier>('standard');
  const [giftNote, setGiftNote] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [galleryImages, setGalleryImages] = useState<string[]>([product.imageUrl]);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setQuantity(1);
    setSelectedTier('standard');
    setGiftNote('');
    setRating(5);
    setComment('');
    setReviewError('');
    setGalleryImages([product.imageUrl]);
    setActiveImageIdx(0);
    setImgError(false);
    window.scrollTo({top: 0, behavior: 'smooth'});

    void getProductGallery(product.id).then((urls) => {
      if (cancelled) return;
      if (urls.length > 0) {
        setGalleryImages(urls);
        setActiveImageIdx(0);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [product.id, product.imageUrl, getProductGallery]);

  const currentImageUrl = galleryImages[activeImageIdx] || product.imageUrl;
  const hasGallery = galleryImages.length > 1;

  const selectImage = (idx: number) => {
    const next = (idx + galleryImages.length) % galleryImages.length;
    setActiveImageIdx(next);
    setImgError(false);
  };

  const isWishlisted = wishlistIds.includes(product.id);
  const productReviews = reviews.filter((r) => r.productId === product.id);
  const baseEffectivePrice = getEffectivePrice(product);
  const hasDiscount = baseEffectivePrice < product.price;
  const activeTierOption = getSizeTierOption(selectedTier);
  const effectivePrice = getTieredPrice(baseEffectivePrice, selectedTier);
  const regularTierPrice = getTieredPrice(product.price, selectedTier);
  const lineTotal = effectivePrice * quantity;
  const outOfStock = product.stock <= 0;
  const skuLabel = product.id.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 14);
  const freeShipping = lineTotal >= 999;

  const metaItems: Array<{label: string; className?: string; hideOnMobile?: boolean}> = [
    {label: 'Handmade'},
    {label: product.category},
    ...(hasDiscount
      ? [{label: 'Flash Sale', className: 'text-[#7A232E] font-medium'}]
      : product.tag
        ? [{label: product.tag}]
        : []),
    ...(skuLabel
      ? [{label: skuLabel, className: 'font-mono', hideOnMobile: true}]
      : []),
  ];

  const handleBuyNow = () => {
    if (!user) {
      openLoginPrompt('Sign in with your Google account to buy this bouquet and continue to checkout.', () => {
        addToCart(product, quantity, giftNote, selectedTier);
        openCheckout();
      });
      return;
    }
    addToCart(product, quantity, giftNote, selectedTier);
    openCheckout();
  };

  const handleAddToBag = () => {
    if (!user) {
      openLoginPrompt('Sign in with your Google account to add this bouquet to your bag.', () => {
        addToCart(product, quantity, giftNote, selectedTier);
        setCartOpen(true);
      });
      return;
    }
    addToCart(product, quantity, giftNote, selectedTier);
    setCartOpen(true);
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setReviewError('');
    setSubmitting(true);
    try {
      await submitReview(product, rating, comment);
      setComment('');
      setRating(5);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to save review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <article className="bg-[#FAF9F7] max-w-6xl mx-auto">
      {/* Desktop back navigation row (mobile uses floating buttons on the photo) */}
      <div className="hidden lg:flex px-10 py-3 items-center justify-between border-b border-[#1F1D1B]/10">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] text-[#6B655E] hover:text-[#1F1D1B] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.7} />
          <span>Back to Shop</span>
        </button>

        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
          aria-pressed={isWishlisted}
          className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-[#1F1D1B] hover:text-[#7A232E] transition-colors cursor-pointer"
        >
          <Heart
            className={`w-4 h-4 ${
              isWishlisted ? 'fill-[#7A232E] text-[#7A232E]' : 'text-[#1F1D1B]'
            }`}
            strokeWidth={1.6}
          />
          <span>{isWishlisted ? 'Saved' : 'Save'}</span>
        </button>
      </div>

      {/* Main layout: compact edge-to-edge photo on mobile, sticky 2-column gallery on desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 lg:gap-12 lg:px-10 lg:py-10">
        {/* Product Photo Gallery */}
        <div className="lg:col-span-6">
          <div className="lg:sticky lg:top-24 space-y-2.5">
            <div className="relative aspect-square max-h-[340px] sm:aspect-[4/3] sm:max-h-[420px] lg:aspect-[4/5] lg:max-h-none w-full bg-[#F3F1ED] overflow-hidden border-b lg:border border-[#1F1D1B]/10">
              {!imgError ? (
                <img
                  src={currentImageUrl}
                  alt={`${product.name}${hasGallery ? ` — photo ${activeImageIdx + 1} of ${galleryImages.length}` : ''}`}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-[#6B655E]">
                  <Flower2 className="w-12 h-12 stroke-1 mb-2" />
                  <span>{product.name}</span>
                </div>
              )}

              {/* Floating white back arrow on mobile photo corner */}
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to shop"
                className="lg:hidden absolute top-3 left-3 w-9 h-9 flex items-center justify-center bg-white/95 border border-[#1F1D1B]/10 text-[#1F1D1B] active:scale-95 transition-transform cursor-pointer"
              >
                <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={1.6} />
              </button>

              {/* Floating white heart on mobile photo corner */}
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                aria-pressed={isWishlisted}
                className="lg:hidden absolute top-3 right-3 w-9 h-9 flex items-center justify-center bg-white/95 border border-[#1F1D1B]/10 text-[#1F1D1B] active:scale-95 transition-transform cursor-pointer"
              >
                <Heart
                  className={`w-[18px] h-[18px] ${
                    isWishlisted ? 'fill-[#7A232E] text-[#7A232E]' : 'text-[#1F1D1B]'
                  }`}
                  strokeWidth={1.6}
                />
              </button>

              {/* Gallery Prev / Next Arrows */}
              {hasGallery ? (
                <>
                  <button
                    type="button"
                    onClick={() => selectImage(activeImageIdx - 1)}
                    aria-label="Previous photo"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center bg-white/90 hover:bg-white border border-[#1F1D1B]/15 text-[#1F1D1B] active:scale-95 transition-all cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" strokeWidth={1.7} />
                  </button>
                  <button
                    type="button"
                    onClick={() => selectImage(activeImageIdx + 1)}
                    aria-label="Next photo"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center bg-white/90 hover:bg-white border border-[#1F1D1B]/15 text-[#1F1D1B] active:scale-95 transition-all cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" strokeWidth={1.7} />
                  </button>

                  {/* Indicator Dots */}
                  <div className="sm:hidden absolute bottom-2.5 inset-x-0 flex items-center justify-center gap-1.5 pointer-events-none">
                    {galleryImages.map((_, idx) => (
                      <span
                        key={idx}
                        aria-hidden="true"
                        className={`h-1.5 transition-all ${
                          idx === activeImageIdx
                            ? 'w-4 bg-[#7A232E]'
                            : 'w-1.5 bg-white/85 border border-[#1F1D1B]/20'
                        }`}
                      />
                    ))}
                  </div>
                </>
              ) : null}
            </div>

            {/* Thumbnail Strip */}
            {hasGallery ? (
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar px-4 sm:px-6 lg:px-0">
                {galleryImages.map((src, idx) => (
                  <button
                    key={`${idx}-${src.slice(0, 28)}`}
                    type="button"
                    onClick={() => selectImage(idx)}
                    aria-label={`View photo ${idx + 1}`}
                    aria-current={idx === activeImageIdx ? 'true' : undefined}
                    className={`relative w-14 h-[70px] sm:w-16 sm:h-20 shrink-0 bg-[#F3F1ED] border overflow-hidden transition-opacity cursor-pointer ${
                      idx === activeImageIdx
                        ? 'border-[#7A232E] opacity-100'
                        : 'border-[#1F1D1B]/15 opacity-65 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={src}
                      alt={`${product.name} thumbnail ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-center"
                    />
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        {/* Product Details Column */}
        <div className="lg:col-span-6 px-4 sm:px-6 lg:px-0 pt-3.5 pb-8 lg:pt-0 lg:pb-12 space-y-3.5 lg:space-y-5">
          {/* Metadata breadcrumb line (separator rendered before items so no trailing dot ever wraps) */}
          <p className="text-[11px] sm:text-xs text-[#6B655E] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-snug">
            {metaItems.map((item, idx) => (
              <span
                key={`${item.label}-${idx}`}
                className={`${item.hideOnMobile ? 'hidden sm:inline-flex' : 'inline-flex'} items-center gap-1.5`}
              >
                {idx > 0 ? <span aria-hidden="true">·</span> : null}
                <span className={item.className}>{item.label}</span>
              </span>
            ))}
          </p>

          {/* Title + Right-aligned monospace price */}
          <div className="flex items-start justify-between gap-3">
            <h1 className="font-serif text-[26px] sm:text-[34px] lg:text-[38px] font-medium text-[#1F1D1B] leading-[1.08] tracking-[-0.015em]">
              {product.name}
            </h1>
            <div className="text-right shrink-0 font-mono tabular-nums pt-0.5">
              <span className="block text-[19px] sm:text-[22px] lg:text-[24px] font-medium text-[#1F1D1B]">
                {formatMoney(effectivePrice)}
              </span>
              {hasDiscount ? (
                <span className="block text-[11px] sm:text-xs text-[#6B655E] line-through mt-0.5">
                  {formatMoney(regularTierPrice)}
                </span>
              ) : null}
            </div>
          </div>

          {/* Short highlight tagline */}
          {product.materials || product.dimensions ? (
            <p className="text-[12.5px] sm:text-[14px] text-[#6B655E] leading-snug -mt-1.5 lg:-mt-2 line-clamp-2 sm:line-clamp-none">
              {[product.materials, product.dimensions].filter(Boolean).join(' · ')}
            </p>
          ) : null}

          {/* Ready-to-ship & Shipping line */}
          <div className="flex items-center justify-between gap-3 text-[11.5px] sm:text-[12px] pt-0.5">
            <span className={outOfStock ? 'text-[#7A232E] font-medium' : 'text-[#1F1D1B]'}>
              {outOfStock ? 'Currently sold out' : `${product.stock} ready to ship`}
            </span>
            <span className="text-[#6B655E] text-right">
              {freeShipping ? 'Free pan-India shipping' : 'Free shipping over ₹999'}
            </span>
          </div>

          {/* Bouquet Size Tier Selector */}
          <div className="pt-1 space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#6B655E]">
                Bouquet Size
              </span>
              <span className="text-[11px] text-[#6B655E]">
                {activeTierOption.label} · {activeTierOption.subtitle}
              </span>
            </div>
            <div
              role="radiogroup"
              aria-label="Bouquet size tier"
              className="grid grid-cols-3 gap-2"
            >
              {SIZE_TIERS.map((tier) => {
                const selected = selectedTier === tier.id;
                const tierPrice = getTieredPrice(baseEffectivePrice, tier.id);
                const priceDiff = tierPrice - baseEffectivePrice;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setSelectedTier(tier.id)}
                    className={`px-2.5 py-2.5 sm:px-3 sm:py-3 rounded-none border text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#7A232E] bg-[#7A232E]/[0.04]'
                        : 'border-[#E6E1D9] bg-white hover:border-[#1F1D1B]/35'
                    }`}
                  >
                    <span
                      className={`block text-[11px] font-medium uppercase tracking-[0.09em] ${
                        selected ? 'text-[#7A232E]' : 'text-[#1F1D1B]'
                      }`}
                    >
                      {tier.label}
                    </span>
                    <span className="block mt-1 font-mono text-[13.5px] sm:text-sm font-medium text-[#1F1D1B] tabular-nums">
                      {formatMoney(tierPrice)}
                    </span>
                    <span className="block mt-0.5 font-mono text-[10px] text-[#6B655E] tabular-nums">
                      {priceDiff === 0 ? 'Base' : `+${formatMoney(priceDiff)}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Side-by-side Primary Action Buttons */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 pt-0.5">
            <button
              type="button"
              disabled={outOfStock}
              onClick={handleBuyNow}
              className="h-11 lg:h-12 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[13px] font-medium inline-flex items-center justify-center gap-2 hover:bg-[#5E1A23] active:scale-[0.98] disabled:bg-[#E6E1D9] disabled:text-[#6B655E] disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <CreditCard className="w-4 h-4 shrink-0" strokeWidth={1.6} />
              <span>{outOfStock ? 'Sold Out' : 'Buy Now'}</span>
            </button>
            <button
              type="button"
              disabled={outOfStock}
              onClick={handleAddToBag}
              className="h-11 lg:h-12 rounded-none bg-[#1F1D1B] text-[#FAF9F7] text-[13px] font-medium inline-flex items-center justify-center gap-2 hover:bg-[#3F3A35] active:scale-[0.98] disabled:bg-[#E6E1D9] disabled:text-[#6B655E] disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" strokeWidth={1.6} />
              <span>Add to Bag</span>
            </button>
          </div>

          {/* Hairline divider + Full Admin Description */}
          <div className="pt-4 lg:pt-5 border-t border-[#1F1D1B]/10 space-y-4">
            <p className="text-[14px] sm:text-[15px] text-[#3F3A35] leading-[1.65] lg:leading-[1.7] whitespace-pre-line">
              {product.description}
            </p>

            {/* Quantity Selector */}
            <div className="pt-2 flex items-center justify-between gap-4">
              <div>
                <span className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6B655E]">
                  Quantity
                </span>
                {quantity > 1 ? (
                  <span className="block font-mono text-[11.5px] text-[#1F1D1B] tabular-nums mt-0.5">
                    Total {formatMoney(lineTotal)}
                  </span>
                ) : null}
              </div>
              <div className="flex items-center justify-between border border-[#E6E1D9] bg-white h-10 w-32">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-10 h-full flex items-center justify-center text-[#1F1D1B] hover:bg-[#F3F1ED] cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono text-sm font-medium tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))
                  }
                  aria-label="Increase quantity"
                  className="w-10 h-full flex items-center justify-center text-[#1F1D1B] hover:bg-[#F3F1ED] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Interactive Handwritten Gift Message Card Preview */}
            <GiftCardPreview
              key={product.id}
              value={giftNote}
              onChange={setGiftNote}
              productImageUrl={product.imageUrl}
              productName={product.name}
            />
          </div>

          {/* Complete Listing Details pushed by Admin */}
          <section className="pt-5 lg:pt-6 border-t border-[#1F1D1B]/10">
            <h2 className="font-serif text-[22px] lg:text-2xl font-medium text-[#1F1D1B] mb-3 lg:mb-4">
              Product Details
            </h2>
            <dl className="divide-y divide-[#1F1D1B]/10 border-y border-[#1F1D1B]/10 text-[13px] lg:text-sm">
              <div className="py-2.5 lg:py-3 flex justify-between gap-4">
                <dt className="text-[#6B655E] shrink-0">Category</dt>
                <dd className="text-[#1F1D1B] font-medium text-right">{product.category}</dd>
              </div>
              <div className="py-2.5 lg:py-3 flex justify-between gap-4">
                <dt className="text-[#6B655E] shrink-0">Listing Code</dt>
                <dd className="font-mono text-xs text-[#1F1D1B] text-right pt-0.5">{skuLabel}</dd>
              </div>
              {product.tag ? (
                <div className="py-2.5 lg:py-3 flex justify-between gap-4">
                  <dt className="text-[#6B655E] shrink-0">Edition / Label</dt>
                  <dd className="text-[#1F1D1B] text-right">{product.tag}</dd>
                </div>
              ) : null}
              {product.materials ? (
                <div className="py-2.5 lg:py-3 flex justify-between gap-4">
                  <dt className="text-[#6B655E] shrink-0">Materials</dt>
                  <dd className="text-[#1F1D1B] text-right max-w-[65%]">{product.materials}</dd>
                </div>
              ) : null}
              {product.dimensions ? (
                <div className="py-2.5 lg:py-3 flex justify-between gap-4">
                  <dt className="text-[#6B655E] shrink-0">Size / Dimensions</dt>
                  <dd className="text-[#1F1D1B] text-right">{product.dimensions}</dd>
                </div>
              ) : null}
              <div className="py-2.5 lg:py-3 flex justify-between gap-4">
                <dt className="text-[#6B655E] shrink-0">Selected Size</dt>
                <dd className="text-[#1F1D1B] font-medium text-right">
                  {activeTierOption.label} ({activeTierOption.subtitle})
                </dd>
              </div>
              <div className="py-2.5 lg:py-3 flex justify-between gap-4">
                <dt className="text-[#6B655E] shrink-0">Regular Price</dt>
                <dd className="font-mono text-[#1F1D1B] text-right tabular-nums">
                  {formatMoney(regularTierPrice)}
                </dd>
              </div>
              {hasDiscount ? (
                <div className="py-2.5 lg:py-3 flex justify-between gap-4">
                  <dt className="text-[#6B655E] shrink-0">Flash Sale Price</dt>
                  <dd className="font-mono font-medium text-[#7A232E] text-right tabular-nums">
                    {formatMoney(effectivePrice)}
                  </dd>
                </div>
              ) : null}
              <div className="py-2.5 lg:py-3 flex justify-between gap-4">
                <dt className="text-[#6B655E] shrink-0">Stock Available</dt>
                <dd className="font-mono text-[#1F1D1B] text-right tabular-nums">
                  {outOfStock ? 'Out of stock' : `${product.stock} ready to ship`}
                </dd>
              </div>
              <div className="py-2.5 lg:py-3 flex justify-between gap-4">
                <dt className="text-[#6B655E] shrink-0">Payments</dt>
                <dd className="text-[#1F1D1B] text-right">UPI, Razorpay, Cards, PayPal, COD</dd>
              </div>
              {product.reviewCount > 0 ? (
                <div className="py-2.5 lg:py-3 flex justify-between gap-4">
                  <dt className="text-[#6B655E] shrink-0">Customer Rating</dt>
                  <dd className="inline-flex items-center gap-1 font-mono text-[#1F1D1B]">
                    <Star className="w-3.5 h-3.5 fill-[#C79F56] text-[#C79F56]" />
                    {product.ratingAvg.toFixed(1)} ({product.reviewCount})
                  </dd>
                </div>
              ) : null}
            </dl>
          </section>

          {/* Customer Reviews */}
          <section className="pt-6 border-t border-[#1F1D1B]/10">
            <div className="flex items-baseline justify-between">
              <h2 className="font-serif text-2xl font-medium text-[#1F1D1B]">
                {user ? `Customer Notes (${productReviews.length})` : 'Customer Notes'}
              </h2>
              {user && product.reviewCount > 0 ? (
                <span className="font-mono text-xs text-[#6B655E] tabular-nums">
                  {product.ratingAvg.toFixed(1)} avg
                </span>
              ) : null}
            </div>

            {!user ? (
              <div className="mt-4 bg-white border border-[#1F1D1B]/10 p-5 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-xs text-[#6B655E] leading-relaxed">
                  Sign in with Google to view verified customer notes and leave your own review.
                </span>
                <button
                  type="button"
                  onClick={() => openLoginPrompt('Sign in with your Google account to view and write bouquet reviews.')}
                  className="min-h-[38px] px-4 rounded-none border border-[#7A232E] text-[#7A232E] text-[11px] font-medium uppercase tracking-[0.12em] hover:bg-[#7A232E] hover:text-[#FAF9F7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            ) : (
              <>
                {productReviews.length === 0 ? (
                  <p className="mt-3 text-sm text-[#6B655E]">
                    No reviews yet. Be the first customer to share a note on this bouquet.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-[#1F1D1B]/10">
                    {productReviews.map((r) => (
                      <li key={r.id} className="py-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs text-[#6B655E]">
                            <span className="font-medium text-[#1F1D1B]">{r.authorName}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatTimestamp(r.createdAt)}</span>
                          </div>
                          <div className="flex items-center gap-2">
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
                            {isAdmin || (user && user.uid === r.userId) ? (
                              <button
                                type="button"
                                onClick={() => void deleteReview(r.id)}
                                aria-label="Delete review"
                                className="p-1 text-[#6B655E] hover:text-[#7A232E] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ) : null}
                          </div>
                        </div>
                        <p className="mt-1.5 text-sm text-[#3F3A35] leading-relaxed">{r.comment}</p>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-5 pt-4 border-t border-[#1F1D1B]/10">
                  <form onSubmit={handleReviewSubmit} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-[#1F1D1B]">
                      Leave a review
                    </span>
                    <div
                      className="flex items-center gap-0.5"
                      role="radiogroup"
                      aria-label="Rating"
                    >
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          aria-label={`${star} star${star > 1 ? 's' : ''}`}
                          className="p-1.5 cursor-pointer"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              star <= rating
                                ? 'fill-[#C79F56] text-[#C79F56]'
                                : 'text-[#B8B1A8]'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    maxLength={LIMITS.REVIEW_MAX}
                    required
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share how the bouquet looked and arrived..."
                    className="w-full p-3.5 rounded-none bg-white border border-[#E6E1D9] text-sm text-[#1F1D1B] placeholder:text-[#6B655E]/70 focus:outline-none focus:border-[#7A232E]"
                  />
                  {catalogIsPreview ? (
                    <p className="text-xs text-[#7A232E]">
                      Publish the starter catalog from Admin before saving live reviews.
                    </p>
                  ) : null}
                  {reviewError ? <p className="text-xs text-[#7A232E]">{reviewError}</p> : null}
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[42px] px-5 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.12em] hover:bg-[#5E1A23] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {submitting ? 'Posting...' : 'Post Review'}
                  </button>
                  </form>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </article>
  );
}
