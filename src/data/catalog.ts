import type {BroadcastNotification} from '../types';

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

export const DEFAULT_BROADCAST_PREVIEW: BroadcastNotification = {
  id: 'welcome-flash-sale',
  title: 'Festive Flash Sale — Flat ₹150 Off',
  message:
    'Save on our handmade Golden Sunflower & Royal Blue Velvet bouquets while this studio batch lasts. Custom birthday card and pan-India tracked shipping available.',
  kind: 'flash_sale',
  promoCode: 'BLOOM150',
};
