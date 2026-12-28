import {ArrowRight, Search, Truck} from 'lucide-react';
import {useState, type FormEvent} from 'react';
import {useStore} from '../context/StoreContext';

interface TrackOrderBannerProps {
  onTrackOrder: (orderQuery: string) => void;
}

export function TrackOrderBanner({onTrackOrder}: TrackOrderBannerProps) {
  const {user, openLoginPrompt} = useStore();
  const [query, setQuery] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (!user) {
      openLoginPrompt('Sign in with your Google account to track your order status.', () => {
        onTrackOrder(cleaned);
      });
      return;
    }
    onTrackOrder(cleaned);
  };

  return (
    <section
      id="track-order"
      className="bg-[#FAF9F7] border-t border-[#1F1D1B]/10 scroll-mt-16"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-3">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#7A232E] inline-flex items-center gap-2">
              <Truck className="w-3.5 h-3.5" strokeWidth={1.7} />
              <span>Order Tracking</span>
            </p>
            <h2 className="font-serif text-3xl sm:text-[38px] font-medium tracking-[-0.015em] text-[#1F1D1B] leading-[1.08]">
              Track your bouquet from studio to doorstep.
            </h2>
            <p className="text-sm text-[#6B655E] leading-relaxed max-w-md">
              Follow every stage—Confirmed, Handcrafting, Shipped, and Delivered—with live courier updates right inside your account.
            </p>
          </div>

          <div className="lg:col-span-6">
            <form
              onSubmit={handleSubmit}
              className="bg-white border border-[#1F1D1B]/12 p-5 sm:p-6 space-y-3.5"
            >
              <label
                htmlFor="home-track-order-input"
                className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#6B655E]"
              >
                Order ID or Tracking Number
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search
                    className="w-3.5 h-3.5 text-[#6B655E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.6}
                  />
                  <input
                    id="home-track-order-input"
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="e.g. PL-48219"
                    className="w-full h-11 pl-9 pr-3 rounded-none bg-[#FAF9F7] border border-[#E6E1D9] font-mono text-sm text-[#1F1D1B] placeholder:font-sans placeholder:text-[#6B655E]/70 focus:outline-none focus:border-[#7A232E]"
                  />
                </div>
                <button
                  type="submit"
                  className="h-11 px-6 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 hover:bg-[#5E1A23] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Track Order</span>
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.7} />
                </button>
              </div>
              <p className="text-[11px] text-[#6B655E]">
                {user
                  ? 'Leave blank to view all your active and past orders.'
                  : 'For your privacy, sign in with Google before viewing order details.'}
              </p>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
