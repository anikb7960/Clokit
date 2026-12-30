export type ProductCategory =
  | 'Sunflower Series'
  | 'Blue Velvet Series'
  | 'Birthday Sets'
  | 'Custom Gifts';

export type OrderStatus =
  | 'confirmed'
  | 'crafting'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'upi' | 'razorpay' | 'stripe' | 'paypal' | 'cod';
export type PaymentStatus = 'paid_test' | 'paid' | 'cod_pending' | 'refunded';
export type BroadcastKind = 'flash_sale' | 'announcement' | 'restock';

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Sunflower Series',
  'Blue Velvet Series',
  'Birthday Sets',
  'Custom Gifts',
];

export const VALID_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

export const LIMITS = {
  NAME_MIN: 2,
  NAME_MAX: 120,
  DESC_MIN: 10,
  DESC_MAX: 1200,
  MATERIALS_MAX: 300,
  DIMENSIONS_MAX: 120,
  TAG_MAX: 40,
  IMAGE_URL_MAX: 180000,
  GALLERY_URL_MAX: 250000,
  GALLERY_MAX_IMAGES: 5,
  REVIEW_MIN: 4,
  REVIEW_MAX: 800,
  AUTHOR_MAX: 80,
  NOTE_MAX: 240,
  PHONE_MAX: 32,
  ADDRESS_MAX: 300,
  CITY_MAX: 100,
  POSTAL_MAX: 24,
  TRACKING_MAX: 80,
  TITLE_MAX: 100,
  MESSAGE_MAX: 320,
  PROMO_MAX: 32,
  MAX_ORDER_ITEMS: 20,
} as const;

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  description: string;
  materials?: string;
  dimensions?: string;
  price: number;
  flashSalePrice?: number;
  isFlashSale: boolean;
  stock: number;
  imageUrl: string;
  tag?: string;
  active: boolean;
  ratingAvg: number;
  reviewCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProductImage {
  id: string;
  url: string;
  sortOrder: number;
  createdAt?: unknown;
}

export interface Review {
  id: string;
  productId: string;
  productName: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt?: unknown;
}

export type SizeTier = 'standard' | 'deluxe' | 'grand';

export interface SizeTierOption {
  id: SizeTier;
  label: string;
  subtitle: string;
  multiplier: number;
}

export const SIZE_TIERS: SizeTierOption[] = [
  {id: 'standard', label: 'Standard', subtitle: 'Classic wrap', multiplier: 1},
  {id: 'deluxe', label: 'Deluxe', subtitle: 'Fuller bouquet', multiplier: 1.4},
  {id: 'grand', label: 'Grand', subtitle: 'Statement size', multiplier: 1.85},
];

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  imageUrl: string;
  category: ProductCategory;
  quantity: number;
  giftNote: string;
  sizeTier?: SizeTier;
}

export interface OrderItem {
  productId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  imageUrl: string;
  giftNote: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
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
  subtotal: number;
  shippingFee: number;
  total: number;
  status: OrderStatus;
  trackingNumber: string;
  items: OrderItem[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BroadcastNotification {
  id: string;
  title: string;
  message: string;
  kind: BroadcastKind;
  promoCode?: string;
  createdAt?: unknown;
}

export interface UserNotification {
  id: string;
  orderId: string;
  orderNumber: string;
  title: string;
  message: string;
  status: OrderStatus;
  read: boolean;
  createdAt?: unknown;
}

export interface SavedAddress {
  id: string;
  label: string;
  customerName: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: 'customer' | 'admin';
  notificationsEnabled: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ActiveTab = 'shop' | 'orders' | 'wishlist' | 'alerts' | 'admin';
export type AdminSection = 'overview' | 'products' | 'add_product' | 'orders' | 'alerts' | 'reviews';

export function formatMoney(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}

export function getEffectivePrice(product: Product): number {
  if (
    product.isFlashSale &&
    typeof product.flashSalePrice === 'number' &&
    product.flashSalePrice > 0 &&
    product.flashSalePrice < product.price
  ) {
    return product.flashSalePrice;
  }
  return product.price;
}

export function getSizeTierOption(tier: SizeTier = 'standard'): SizeTierOption {
  return SIZE_TIERS.find((t) => t.id === tier) ?? SIZE_TIERS[0];
}

export function getTieredPrice(basePrice: number, tier: SizeTier = 'standard'): number {
  if (tier === 'standard') return basePrice;
  const option = getSizeTierOption(tier);
  return Math.round(basePrice * option.multiplier);
}

export function formatTimestamp(value: unknown): string {
  if (!value) return 'Just now';
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as {toDate: () => Date}).toDate === 'function') {
    const date = (value as {toDate: () => Date}).toDate();
    return date.toLocaleDateString('en-IN', {day: 'numeric', month: 'short', year: 'numeric'});
  }
  if (value instanceof Date) {
    return value.toLocaleDateString('en-IN', {day: 'numeric', month: 'short', year: 'numeric'});
  }
  return 'Recent';
}
