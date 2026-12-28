import {Heart} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import {BRAND_LOGO, BRAND_NAME} from '../data/catalog';
import type {Product} from '../types';
import {ProductCard} from './ProductCard';

interface WishlistViewProps {
  onSelectProduct: (product: Product) => void;
  onShopClick: () => void;
}

export function WishlistView({onSelectProduct, onShopClick}: WishlistViewProps) {
  const {
    user,
    authReady,
    signIn,
    products,
    wishlistIds,
    toggleWishlist,
    addToCart,
    setCartOpen,
    openLoginPrompt,
  } = useStore();

  if (!authReady) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 text-center text-sm text-[#6B655E]">
        Loading your wishlist...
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
        <Heart className="w-6 h-6 text-[#7A232E] stroke-[1.5] mx-auto mb-2" />
        <h1 className="font-serif text-4xl font-medium text-[#1F1D1B]">
          Your Wishlist
        </h1>
        <p className="mt-2.5 text-sm text-[#6B655E] leading-relaxed">
          Sign in with Google to view your saved bouquets and move favorites straight to your bag.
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

  const savedProducts = products.filter((p) => p.active && wishlistIds.includes(p.id));

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#1F1D1B]/10 mb-8">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#6B655E]">
            Saved Bouquets
          </p>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-medium text-[#1F1D1B]">
            Your Wishlist
          </h1>
          <p className="mt-1 text-sm text-[#6B655E]">
            {savedProducts.length === 0
              ? 'Save your favorite handmade arrangements to revisit anytime.'
              : `${savedProducts.length} ${savedProducts.length === 1 ? 'bouquet' : 'bouquets'} saved for later.`}
          </p>
        </div>

        <button
          type="button"
          onClick={onShopClick}
          className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#7A232E] underline underline-offset-4 cursor-pointer whitespace-nowrap"
        >
          Continue Shopping
        </button>
      </div>

      {savedProducts.length === 0 ? (
        <div className="py-16 sm:py-20 text-center border border-[#1F1D1B]/10 bg-[#F3F1ED]/50 px-4">
          <Heart className="w-8 h-8 text-[#B8B1A8] stroke-1 mx-auto mb-3" />
          <p className="font-serif text-3xl font-medium text-[#1F1D1B]">
            Your wishlist is empty
          </p>
          <p className="mt-1.5 text-sm text-[#6B655E] max-w-sm mx-auto">
            Tap the heart icon on any sunflower or velvet bouquet to keep it here.
          </p>
          <button
            type="button"
            onClick={onShopClick}
            className="mt-6 min-h-[44px] px-6 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.14em] hover:bg-[#5E1A23] active:scale-[0.98] transition-all cursor-pointer"
          >
            Explore Bouquets
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3.5 gap-y-7 sm:gap-x-6 sm:gap-y-10">
          {savedProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onSelect={onSelectProduct}
              isWishlisted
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
  );
}
