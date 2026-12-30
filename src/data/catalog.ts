import type {BroadcastNotification, Product} from '../types';

export const BRAND_NAME = 'Clockit';
export const BRAND_LOGO = '/assets/aistudio/957150399_2282131346049297_3725831861882254484_n_21c94abf.jpg';

export const STUDIO_IMAGES = {
  sunflower: '/assets/aistudio/WhatsApp_Image_2026-12-27_at_9.26.20_PM__1__8e857240.jpeg',
  blueVelvet: '/assets/aistudio/WhatsApp_Image_2026-12-27_at_9.26.20_PM_dbf5abb9.jpeg',
} as const;

export const STUDIO_IMAGE_OPTIONS = [
  {
    label: 'Golden Sunflower & Daisy Bouquet',
    url: STUDIO_IMAGES.sunflower,
  },
  {
    label: 'Royal Blue Velvet & Lily Bouquet',
    url: STUDIO_IMAGES.blueVelvet,
  },
];

// Authentic starter catalog in INR (₹) using the shop owner's real handmade flower photos.
export const STARTER_PRODUCTS: Omit<Product, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'golden-sunflower-bouquet',
    name: 'Golden Sunflower & Daisy Bouquet',
    category: 'Sunflower Series',
    description:
      'Hand-twisted plush chenille sunflowers with textured chocolate brown centers, framed by crisp white daisies and soft green stems. Wrapped in vintage newsprint paper with white sheer and brown satin ribbons — crafted to stay vibrant for years with zero watering.',
    materials: 'Plush chenille stems, floral wire, newsprint kraft wrap, dual satin ribbon',
    dimensions: 'Approx. 42 cm tall × 28 cm wide',
    price: 899,
    flashSalePrice: 899,
    isFlashSale: false,
    stock: 14,
    imageUrl: STUDIO_IMAGES.sunflower,
    tag: 'Signature Piece',
    active: true,
    ratingAvg: 0,
    reviewCount: 0,
  },
  {
    id: 'royal-blue-velvet-bouquet',
    name: 'Royal Blue Velvet & Lily Bouquet',
    category: 'Blue Velvet Series',
    description:
      'A handcrafted statement arrangement pairing a deep royal blue tulip, an evil-eye inspired daisy bloom, and sky-blue velvet lilies accented with tiny pearl-beaded blossoms. Finished in pleated ivory-gold wrapping paper, delicate lace trim, and a cobalt satin bow.',
    materials: 'Velvet chenille stems, pearl accents, pleated ivory-gold wrap, lace trim, satin bow',
    dimensions: 'Approx. 44 cm tall × 30 cm wide',
    price: 999,
    flashSalePrice: 999,
    isFlashSale: false,
    stock: 9,
    imageUrl: STUDIO_IMAGES.blueVelvet,
    tag: 'Limited Batch',
    active: true,
    ratingAvg: 0,
    reviewCount: 0,
  },
  {
    id: 'sunflower-birthday-edition',
    name: 'Sunflower Birthday Card Edition',
    category: 'Birthday Sets',
    description:
      'Our bestselling Golden Sunflower & Daisy bouquet paired with a personalized calligraphy birthday greeting card tucked cleanly behind the blooms. Leave your recipient name and message at checkout and we will prepare it before dispatch anywhere in India.',
    materials: 'Handmade chenille sunflowers, white daisies, kraft wrap, heavyweight greeting card',
    dimensions: 'Approx. 44 cm tall × 30 cm wide',
    price: 1099,
    flashSalePrice: 1099,
    isFlashSale: false,
    stock: 11,
    imageUrl: STUDIO_IMAGES.sunflower,
    tag: 'Custom Card',
    active: true,
    ratingAvg: 0,
    reviewCount: 0,
  },
  {
    id: 'blue-velvet-gift-edition',
    name: 'Blue Velvet Birthday Gift Set',
    category: 'Custom Gifts',
    description:
      'Made for memorable birthdays, anniversaries, and festive gifting across India: our Royal Blue Velvet tulip, daisy, and ice-blue lily arrangement presented with lace trim, gold-edged ivory fan wrap, cobalt ribbon bow, and a custom printed greeting card.',
    materials: 'Velvet chenille blooms, bead accents, ivory fan wrap, custom greeting card',
    dimensions: 'Approx. 46 cm tall × 32 cm wide',
    price: 1199,
    flashSalePrice: 1199,
    isFlashSale: false,
    stock: 7,
    imageUrl: STUDIO_IMAGES.blueVelvet,
    tag: 'Gift Ready',
    active: true,
    ratingAvg: 0,
    reviewCount: 0,
  },
];

export const DEFAULT_BROADCAST_PREVIEW: BroadcastNotification = {
  id: 'welcome-flash-sale',
  title: 'Festive Flash Sale — Flat ₹150 Off',
  message:
    'Save on our handmade Golden Sunflower & Royal Blue Velvet bouquets while this studio batch lasts. Custom birthday card and pan-India tracked shipping available.',
  kind: 'flash_sale',
  promoCode: 'BLOOM150',
};
