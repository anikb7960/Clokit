import {Flower2, Heart} from 'lucide-react';
import {useState} from 'react';
import {formatMoney, getEffectivePrice, type Product} from '../types';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  isWishlisted: boolean;
  onToggleWishlist: (productId: string) => void;
}

export function ProductCard({
  product,
  onSelect,
  onQuickAdd,
  isWishlisted,
  onToggleWishlist,
}: ProductCardProps) {
  const [imgError, setImgError] = useState(false);
  const effectivePrice = getEffectivePrice(product);
  const hasDiscount = effectivePrice < product.price;
  const outOfStock = product.stock <= 0;
  const metaRight = hasDiscount ? 'Flash Sale' : product.tag || '';

  return (
    <article className="group flex flex-col h-full">
      {/* Clean portrait image frame with ONLY the crisp white top-right heart button */}
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-none bg-[#F3F1ED]">
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="block w-full h-full cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1F1D1B]"
          aria-label={`View ${product.name}`}
        >
          {!imgError ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-[#F3F1ED] text-[#6B655E]">
              <Flower2 className="w-8 h-8 stroke-1 mb-2" />
              <span className="text-xs font-medium">{product.name}</span>
            </div>
          )}
        </button>

        {/* Crisp white square Wishlist button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product.id);
          }}
          aria-label={
            isWishlisted
              ? `Remove ${product.name} from wishlist`
              : `Save ${product.name} to wishlist`
          }
          aria-pressed={isWishlisted}
          className="absolute top-2.5 right-2.5 w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-none bg-white text-[#1F1D1B] hover:text-[#7A232E] active:scale-[0.94] transition-all cursor-pointer"
        >
          <Heart
            className={`w-[17px] h-[17px] transition-colors ${
              isWishlisted ? 'fill-[#7A232E] text-[#7A232E]' : 'text-[#1F1D1B]'
            }`}
            strokeWidth={1.6}
          />
        </button>
      </div>

      {/* Compact editorial metadata below photo */}
      <div className="flex flex-col flex-1 pt-2.5">
        <p className="text-[11px] sm:text-xs text-[#6B655E] leading-snug truncate">
          {product.category}
          {metaRight ? (
            <>
              {' '}·{' '}
              <span className={hasDiscount ? 'text-[#7A232E] font-medium' : ''}>
                {metaRight}
              </span>
            </>
          ) : null}
        </p>

        <button
          type="button"
          onClick={() => onSelect(product)}
          className="mt-1 text-left text-[13px] sm:text-[15px] font-medium leading-[1.3] tracking-[-0.01em] text-[#1F1D1B] hover:text-[#7A232E] transition-colors cursor-pointer line-clamp-2"
        >
          {product.name}
        </button>

        <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
          <span className="text-[13px] sm:text-[14px] font-normal text-[#1F1D1B]">
            {formatMoney(effectivePrice)}
          </span>
          {hasDiscount ? (
            <span className="text-[11px] text-[#6B655E] line-through">
              {formatMoney(product.price)}
            </span>
          ) : null}
        </div>

        {/* Bottom dual action row: Solid charcoal Add + Outlined View */}
        <div className="mt-auto pt-3 flex items-center gap-2">
          <button
            type="button"
            disabled={outOfStock}
            onClick={(e) => {
              e.stopPropagation();
              onQuickAdd(product);
            }}
            aria-label={`Add ${product.name} to bag`}
            className="flex-1 h-9 sm:h-10 rounded-none bg-[#1F1D1B] text-[#FAF9F7] text-[12px] sm:text-[13px] font-medium hover:bg-[#7A232E] active:scale-[0.98] disabled:bg-[#E6E1D9] disabled:text-[#6B655E] disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
          >
            {outOfStock ? 'Sold out' : 'Add'}
          </button>
          <button
            type="button"
            onClick={() => onSelect(product)}
            aria-label={`View details for ${product.name}`}
            className="h-9 sm:h-10 px-3 sm:px-4 rounded-none border border-[#E6E1D9] bg-white text-[#1F1D1B] text-[12px] sm:text-[13px] font-normal hover:border-[#1F1D1B] active:scale-[0.98] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            View
          </button>
        </div>
      </div>
    </article>
  );
}
