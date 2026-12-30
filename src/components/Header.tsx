import {
  Heart,
  LayoutDashboard,
  Package,
  Plus,
  ShoppingBag,
  Star,
  Store,
  User,
} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import {BRAND_LOGO, BRAND_NAME} from '../data/catalog';
import type {ActiveTab, AdminSection} from '../types';
import {PWAInstallButton} from './PWAInstallButton';

interface HeaderProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  adminSection?: AdminSection;
  onAdminSectionChange?: (section: AdminSection) => void;
  onAdminAddItem?: () => void;
}

export function Header({
  activeTab,
  onTabChange,
  adminSection = 'overview',
  onAdminSectionChange,
  onAdminAddItem,
}: HeaderProps) {
  const {
    cartCount,
    setCartOpen,
    wishlistIds,
    user,
    isPasswordAdmin,
    products,
    adminOrders,
    reviews,
  } = useStore();
  const isSignedIn = Boolean(user);
  const isAdminMobileNav = Boolean(isPasswordAdmin && onAdminSectionChange);
  const wishlistCount = user ? wishlistIds.length : 0;

  const navItems: {id: ActiveTab; label: string; badge?: number}[] = [
    {id: 'shop', label: 'Shop'},
    {id: 'orders', label: 'Orders'},
    {id: 'wishlist', label: 'Wishlist', badge: wishlistCount > 0 ? wishlistCount : undefined},
    {id: 'admin', label: isSignedIn ? 'Account' : 'Login'},
  ];

  return (
    <>
      {/* Strict 3-zone heritage boutique top navigation bar */}
      <header className="sticky top-0 z-30 h-16 bg-[#FAF9F7]/95 backdrop-blur-md border-b border-[#1F1D1B]/10">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-3 lg:gap-6">
          {/* Zone 1: Uploaded Clockit brand logo */}
          <button
            type="button"
            onClick={() => onTabChange('shop')}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7A232E]"
            aria-label={`${BRAND_NAME} home`}
          >
            <img
              src={BRAND_LOGO}
              alt={BRAND_NAME}
              className="h-10 sm:h-11 w-auto aspect-[3/2] object-cover object-center border border-[#7A232E]/20"
            />
            <span className="font-serif text-[22px] sm:text-[25px] font-medium tracking-[-0.02em] text-[#7A232E] whitespace-nowrap">
              {BRAND_NAME}
            </span>
          </button>

          {/* Zone 2: Desktop single-line uppercase navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-5 lg:gap-9 text-[11px] font-medium uppercase tracking-[0.14em] text-[#6B655E]"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[#1F1D1B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7A232E] ${
                    isActive
                      ? 'text-[#1F1D1B] underline underline-offset-[10px] decoration-[#7A232E] decoration-[1.5px]'
                      : ''
                  }`}
                >
                  {item.label}
                  {item.badge ? (
                    <span className="ml-1.5 font-mono text-[10px] font-medium text-[#7A232E] tabular-nums">
                      ({item.badge})
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Install App button (left of Bag, learnora.in style) + primary bag button */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <PWAInstallButton variant="header" />
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="min-h-[38px] sm:min-h-[40px] px-3 sm:px-4 py-2 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.12em] flex items-center gap-1.5 sm:gap-2 hover:bg-[#5E1A23] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7A232E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F7]"
              aria-label={`Open shopping bag with ${cartCount} items`}
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span className="font-mono tabular-nums tracking-normal">Bag ({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile bottom thumb-zone tab bar */}
      <nav
        aria-label={isAdminMobileNav ? 'Admin navigation' : 'Mobile navigation'}
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#FAF9F7]/95 backdrop-blur-md border-t border-[#1F1D1B]/10 pb-safe"
      >
        {isAdminMobileNav ? (
          <div className="grid grid-cols-5 h-[58px] items-stretch">
            {(
              [
                {id: 'overview', label: 'Home', icon: LayoutDashboard},
                {id: 'products', label: 'Items', icon: Package, badge: products.length},
              ] as {id: AdminSection; label: string; icon: typeof LayoutDashboard; badge?: number}[]
            ).map((item) => {
              const Icon = item.icon;
              const active = activeTab === 'admin' && adminSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onAdminSectionChange?.(item.id);
                    onTabChange('admin');
                  }}
                  className={`relative flex flex-col items-center justify-center min-h-[44px] text-[10px] font-medium uppercase tracking-[0.06em] transition-colors active:scale-[0.96] cursor-pointer ${
                    active ? 'text-[#7A232E]' : 'text-[#6B655E]'
                  }`}
                >
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 w-9 h-[2px] bg-[#7A232E]"
                    />
                  ) : null}
                  <span className="relative">
                    <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2 : 1.5} />
                    {item.badge && item.badge > 0 ? (
                      <span
                        aria-hidden="true"
                        className="absolute -top-1.5 -right-3 min-w-[15px] h-[15px] px-1 rounded-full bg-[#7A232E] text-[#FAF9F7] font-mono text-[9px] font-medium flex items-center justify-center tabular-nums leading-none"
                      >
                        {item.badge}
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-1 leading-none whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                if (onAdminAddItem) {
                  onAdminAddItem();
                } else {
                  onAdminSectionChange?.('add_product');
                  onTabChange('admin');
                }
              }}
              aria-label="Add item"
              title="Add item"
              className={`relative flex flex-col items-center justify-center min-h-[44px] text-[10px] font-medium uppercase tracking-[0.06em] active:scale-[0.94] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7A232E] ${
                activeTab === 'admin' && adminSection === 'add_product'
                  ? 'text-[#7A232E]'
                  : 'text-[#6B655E]'
              }`}
            >
              {activeTab === 'admin' && adminSection === 'add_product' ? (
                <span
                  aria-hidden="true"
                  className="absolute top-0 w-9 h-[2px] bg-[#7A232E]"
                />
              ) : null}
              <span
                className={`-mt-4 w-10 h-10 rounded-full ring-4 ring-[#FAF9F7] shadow-[0_4px_14px_-2px_rgba(122,35,46,0.4)] transition-colors flex items-center justify-center ${
                  activeTab === 'admin' && adminSection === 'add_product'
                    ? 'bg-[#5E1A23] text-[#FAF9F7]'
                    : 'bg-[#7A232E] text-[#FAF9F7] hover:bg-[#5E1A23]'
                }`}
              >
                <Plus className="w-[19px] h-[19px]" strokeWidth={2.2} />
              </span>
              <span className="mt-1 leading-none whitespace-nowrap">Add</span>
            </button>

            {(
              [
                {id: 'orders', label: 'Orders', icon: ShoppingBag, badge: adminOrders.length},
                {id: 'reviews', label: 'Reviews', icon: Star, badge: reviews.length},
              ] as {id: AdminSection; label: string; icon: typeof LayoutDashboard; badge?: number}[]
            ).map((item) => {
              const Icon = item.icon;
              const active = activeTab === 'admin' && adminSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onAdminSectionChange?.(item.id);
                    onTabChange('admin');
                  }}
                  className={`relative flex flex-col items-center justify-center min-h-[44px] text-[10px] font-medium uppercase tracking-[0.06em] transition-colors active:scale-[0.96] cursor-pointer ${
                    active ? 'text-[#7A232E]' : 'text-[#6B655E]'
                  }`}
                >
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 w-9 h-[2px] bg-[#7A232E]"
                    />
                  ) : null}
                  <span className="relative">
                    <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2 : 1.5} />
                    {item.badge && item.badge > 0 ? (
                      <span
                        aria-hidden="true"
                        className="absolute -top-1.5 -right-3 min-w-[15px] h-[15px] px-1 rounded-full bg-[#7A232E] text-[#FAF9F7] font-mono text-[9px] font-medium flex items-center justify-center tabular-nums leading-none"
                      >
                        {item.badge}
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-1 leading-none whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-4 h-[58px]">
            {[
              {id: 'shop' as const, label: 'Shop', icon: Store},
              {id: 'orders' as const, label: 'Orders', icon: Package},
              {id: 'wishlist' as const, label: 'Wishlist', icon: Heart, badge: wishlistCount},
              {id: 'admin' as const, label: isSignedIn ? 'Account' : 'Login', icon: User},
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`relative flex flex-col items-center justify-center min-h-[44px] text-[10px] font-medium uppercase tracking-[0.08em] transition-colors active:scale-[0.96] cursor-pointer ${
                    active ? 'text-[#7A232E]' : 'text-[#6B655E]'
                  }`}
                >
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 w-9 h-[2px] bg-[#7A232E]"
                    />
                  ) : null}
                  <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2 : 1.5} />
                  <span className="mt-1 leading-none whitespace-nowrap">{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <>
                      <span className="sr-only">{item.badge} saved</span>
                      <span
                        aria-hidden="true"
                        className="absolute top-2 right-[22%] font-mono text-[10px] font-medium text-[#7A232E] tabular-nums"
                      >
                        {item.badge}
                      </span>
                    </>
                  ) : null}
                </button>
              );
            })}
          </div>
        )}
      </nav>
    </>
  );
}
