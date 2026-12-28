import {Flower2, Heart, Minus, Plus, ShieldCheck, Star, Trash2, Truck, X} from 'lucide-react';
import {useEffect, useState, type FormEvent} from 'react';
import {useStore} from '../context/StoreContext';
import {
  formatMoney,
  formatTimestamp,
  getEffectivePrice,
  LIMITS,
  type Product,
} from '../types';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
}

export function ProductDetailModal({product, onClose}: ProductDetailModalProps) {
  const {
    user,
    isAdmin,
    signIn,
    reviews,
    addToCart,
    setCartOpen,
    submitReview,
    deleteReview,
    catalogIsPreview,
    wishlistIds,
    toggleWishlist,
  } = useStore();

  const [quantity, setQuantity] = useState(1);
  const [giftNote, setGiftNote] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setQuantity(1);
    setGiftNote('');
    setRating(5);
    setComment('');
    setReviewError('');
    setImgError(false);
  }, [product?.id]);

  if (!product) return null;

  const isWishlisted = wishlistIds.includes(product.id);
  const productReviews = reviews.filter((r) => r.productId === product.id);
  const effectivePrice = getEffectivePrice(product);
  const hasDiscount = effectivePrice < product.price;
  const outOfStock = product.stock <= 0;

  const handleAddAndOpen = () => {
    addToCart(product, quantity, giftNote);
    onClose();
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
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1F1D1B]/50 backdrop-blur-[2px] p-0 sm:p-5 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] bg-[#FAF9F7] rounded-t-2xl sm:rounded-none overflow-hidden flex flex-col border border-[#1F1D1B]/10 animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle + slim sheet header */}
        <div className="shrink-0 bg-[#FAF9F7] border-b border-[#1F1D1B]/10">
          <div className="sm:hidden w-10 h-1 rounded-full bg-[#B8B1A8] mx-auto mt-2.5" />
          <div className="flex items-center justify-between px-5 py-2.5 sm:py-3.5">
            <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#6B655E]">
              {product.category}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product details"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#1F1D1B] hover:bg-[#F3F1ED] active:scale-[0.94] transition-all cursor-pointer"
            >
              <X className="w-5 h-5" strokeWidth={1.6} />
            </button>
          </div>
        </div>

        {/* Scrollable content body */}
        <div className="flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 md:grid-cols-2">
            {/* Bouquet Photo */}
            <div className="aspect-[4/5] w-full bg-[#F3F1ED] md:sticky md:top-0 border-b md:border-b-0 md:border-r border-[#1F1D1B]/10">
              {!imgError ? (
                <img
                  src={product.imageUrl}
                  alt={product.name}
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
            </div>

            {/* Editorial Details & Reviews */}
            <div className="p-5 sm:p-8 flex flex-col gap-6 pb-8">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.1em] text-[#6B655E]">
                  {hasDiscount ? (
                    <span className="text-[#7A232E] font-medium">Flash Sale</span>
                  ) : (
                    <span>{product.tag || 'Handmade Edition'}</span>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="font-mono normal-case tracking-normal tabular-nums">
                    {outOfStock ? 'Out of stock' : `${product.stock} available`}
                  </span>
                  {product.reviewCount > 0 ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-[#1F1D1B] font-mono normal-case tracking-normal tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-[#C79F56] text-[#C79F56]" />
                        {product.ratingAvg.toFixed(1)} ({product.reviewCount})
                      </span>
                    </>
                  ) : null}
                </div>

                <div className="mt-2 flex items-start justify-between gap-3">
                  <h2
                    id="pdp-title"
                    className="font-serif text-[28px] sm:text-[34px] font-medium text-[#1F1D1B] leading-[1.12] tracking-[-0.015em]"
                  >
                    {product.name}
                  </h2>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(product.id)}
                    aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                    aria-pressed={isWishlisted}
                    className="shrink-0 w-10 h-10 flex items-center justify-center border border-[#1F1D1B]/15 hover:border-[#7A232E] transition-colors cursor-pointer"
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        isWishlisted ? 'fill-[#7A232E] text-[#7A232E]' : 'text-[#1F1D1B]'
                      }`}
                      strokeWidth={1.6}
                    />
                  </button>
                </div>

                <div className="mt-3 flex items-baseline gap-3 font-mono tabular-nums">
                  <span className="text-2xl font-medium text-[#1F1D1B]">
                    {formatMoney(effectivePrice)}
                  </span>
                  {hasDiscount ? (
                    <span className="text-sm text-[#6B655E] line-through">
                      {formatMoney(product.price)}
                    </span>
                  ) : null}
                </div>

                <p className="mt-4 text-[14.5px] text-[#3F3A35] leading-relaxed">
                  {product.description}
                </p>

                <dl className="mt-5 pt-4 border-t border-[#1F1D1B]/10 grid grid-cols-1 gap-2.5 text-xs text-[#6B655E]">
                  {product.materials ? (
                    <div className="flex flex-col sm:flex-row sm:gap-2">
                      <dt className="font-medium uppercase tracking-[0.1em] text-[#1F1D1B] shrink-0">
                        Materials
                      </dt>
                      <dd>{product.materials}</dd>
                    </div>
                  ) : null}
                  {product.dimensions ? (
                    <div className="flex flex-col sm:flex-row sm:gap-2">
                      <dt className="font-medium uppercase tracking-[0.1em] text-[#1F1D1B] shrink-0">
                        Size
                      </dt>
                      <dd>{product.dimensions}</dd>
                    </div>
                  ) : null}
                </dl>

                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#6B655E]">
                  <span className="inline-flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#7A232E]" strokeWidth={1.6} />
                    Free pan-India delivery over ₹999
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#7A232E]" strokeWidth={1.6} />
                    UPI, Razorpay, Cards &amp; COD
                  </span>
                </div>
              </div>

              {/* Greeting Card Note */}
              <div>
                <label
                  htmlFor="pdp-gift-note"
                  className="block text-[11px] font-medium uppercase tracking-[0.1em] text-[#1F1D1B] mb-2"
                >
                  Handwritten greeting card note (optional)
                </label>
                <input
                  id="pdp-gift-note"
                  type="text"
                  maxLength={LIMITS.NOTE_MAX}
                  value={giftNote}
                  onChange={(e) => setGiftNote(e.target.value)}
                  placeholder="e.g. Happy Birthday, Maya!"
                  className="w-full min-h-[44px] px-3.5 rounded-none bg-white border border-[#E6E1D9] text-sm text-[#1F1D1B] placeholder:text-[#6B655E]/70 focus:outline-none focus:border-[#7A232E]"
                />
              </div>

              {/* Desktop inline purchase CTA (mobile uses sticky footer bar below) */}
              <div className="hidden md:flex items-center gap-3">
                <div className="flex items-center border border-[#1F1D1B]/15 rounded-none bg-white h-12">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="w-10 h-full flex items-center justify-center text-[#1F1D1B] hover:bg-[#F3F1ED] cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-8 text-center font-mono text-sm font-medium tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))}
                    aria-label="Increase quantity"
                    className="w-10 h-full flex items-center justify-center text-[#1F1D1B] hover:bg-[#F3F1ED] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={handleAddAndOpen}
                  className="flex-1 h-12 px-6 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.14em] hover:bg-[#5E1A23] active:scale-[0.98] disabled:bg-[#E6E1D9] disabled:text-[#6B655E] disabled:cursor-not-allowed transition-all cursor-pointer whitespace-nowrap"
                >
                  {outOfStock ? (
                    'Sold Out'
                  ) : (
                    <span>
                      Add to Bag ·{' '}
                      <span className="font-mono tracking-normal tabular-nums">
                        {formatMoney(effectivePrice * quantity)}
                      </span>
                    </span>
                  )}
                </button>
              </div>

              {/* Customer Reviews */}
              <section className="pt-6 border-t border-[#1F1D1B]/10">
                <div className="flex items-baseline justify-between">
                  <h3 className="font-serif text-xl font-medium text-[#1F1D1B]">
                    Customer Notes ({productReviews.length})
                  </h3>
                  {product.reviewCount > 0 ? (
                    <span className="font-mono text-xs text-[#6B655E] tabular-nums">
                      {product.ratingAvg.toFixed(1)} avg
                    </span>
                  ) : null}
                </div>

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
                  {!user ? (
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs text-[#6B655E]">
                        Sign in to leave a verified customer review.
                      </span>
                      <button
                        type="button"
                        onClick={() => void signIn()}
                        className="min-h-[38px] px-4 rounded-none border border-[#7A232E] text-[#7A232E] text-[11px] font-medium uppercase tracking-[0.12em] hover:bg-[#7A232E] hover:text-[#FAF9F7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Sign In
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleReviewSubmit} className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-[#1F1D1B]">
                          Leave a review
                        </span>
                        <div className="flex items-center gap-0.5" role="radiogroup" aria-label="Rating">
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
                      {reviewError ? (
                        <p className="text-xs text-[#7A232E]">{reviewError}</p>
                      ) : null}
                      <button
                        type="submit"
                        disabled={submitting}
                        className="min-h-[42px] px-5 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.12em] hover:bg-[#5E1A23] disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        {submitting ? 'Posting...' : 'Post Review'}
                      </button>
                    </form>
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>

        {/* Sticky mobile thumb-zone purchase bar */}
        <div className="md:hidden shrink-0 px-4 pt-3 pb-4 pb-safe bg-[#FAF9F7]/96 backdrop-blur-md border-t border-[#1F1D1B]/10 flex items-center gap-3">
          <div className="flex items-center border border-[#1F1D1B]/15 rounded-none bg-white h-12 shrink-0">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="Decrease quantity"
              className="w-9 h-full flex items-center justify-center text-[#1F1D1B] active:bg-[#F3F1ED] cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="w-6 text-center font-mono text-sm font-medium tabular-nums">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))}
              aria-label="Increase quantity"
              className="w-9 h-full flex items-center justify-center text-[#1F1D1B] active:bg-[#F3F1ED] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            type="button"
            disabled={outOfStock}
            onClick={handleAddAndOpen}
            className="flex-1 h-12 px-5 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.12em] active:scale-[0.98] disabled:bg-[#E6E1D9] disabled:text-[#6B655E] transition-all cursor-pointer whitespace-nowrap"
          >
            {outOfStock ? (
              'Sold Out'
            ) : (
              <span>
                Add ·{' '}
                <span className="font-mono tracking-normal tabular-nums">
                  {formatMoney(effectivePrice * quantity)}
                </span>
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
