import {Minus, Plus} from 'lucide-react';
import {useState} from 'react';
import {BRAND_NAME} from '../data/catalog';

type FaqTopic = 'All' | 'Bouquet Care' | 'Custom Colors' | 'Delivery';

interface FaqItem {
  id: string;
  topic: Exclude<FaqTopic, 'All'>;
  question: string;
  answer: string;
}

const FAQ_TOPICS: FaqTopic[] = ['All', 'Bouquet Care', 'Custom Colors', 'Delivery'];

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'care-dust',
    topic: 'Bouquet Care',
    question: 'How do I clean dust off chenille and velvet bouquets?',
    answer:
      'Gently flick petals with a soft, dry makeup brush or use cool, low-speed air from a hairdryer held about 30 cm away. Avoid water, wet wipes, or harsh sprays so the plush fibers keep their velvet texture and crisp edges.',
  },
  {
    id: 'care-display',
    topic: 'Bouquet Care',
    question: 'Where should I display my bouquet so the colors stay vibrant?',
    answer:
      'Keep your arrangement indoors away from harsh direct sunlight, damp bathrooms, and open stove steam. Displayed on a shaded shelf, desk, or bedside table, Clockit blooms hold their shape and color for years.',
  },
  {
    id: 'care-reshape',
    topic: 'Bouquet Care',
    question: 'Can I gently reshape the stems or petals after unboxing?',
    answer:
      'Yes. Each bloom is built around a flexible wire core wrapped in soft chenille, so you can lightly adjust petal angles, fan out the leaves, and straighten ribbons by hand to give it a freshly arranged look.',
  },
  {
    id: 'custom-colors',
    topic: 'Custom Colors',
    question: 'Can I request custom flower colors, wrap paper, or satin ribbon shades?',
    answer:
      'Absolutely. Most Sunflower and Blue Velvet designs can be handcrafted in alternate shades—such as blush pink, lavender, ivory, deep maroon, or pastel yellow—along with matching newsprint, lace, or gold-trimmed fan wraps. Mention your preferred palette in the order note at checkout.',
  },
  {
    id: 'custom-cards',
    topic: 'Custom Colors',
    question: 'Is a personalized handwritten gift card included with custom orders?',
    answer:
      'Every bouquet includes a complimentary custom card tucked straight behind the blooms. You can type your message and preview the card style—Ivory Cotton, Newsprint, or Royal Lace—directly on any product page before checkout.',
  },
  {
    id: 'custom-lead-time',
    topic: 'Custom Colors',
    question: 'Do custom color combinations take longer to craft?',
    answer:
      'Custom palettes are twisted and wrapped to order in small batches. Please allow 1–2 extra crafting days beyond our standard dispatch window so we can match your shades and finish every ribbon cleanly.',
  },
  {
    id: 'delivery-timeline',
    topic: 'Delivery',
    question: 'How long does pan-India crafting and delivery take?',
    answer:
      'Ready-to-ship bouquets dispatch within 24–48 hours. Estimated transit is 3–5 business days for metro cities and 5–7 business days for tier-2 and regional PIN codes across India. You can track each stage from your Orders tab.',
  },
  {
    id: 'delivery-shipping',
    topic: 'Delivery',
    question: 'How much is shipping, and do you verify my PIN code?',
    answer:
      'Shipping is free pan-India on orders of ₹999 and above. During checkout we verify your 6-digit India Post PIN code live to confirm courier serviceability and help prevent delivery delays or mistaken addresses.',
  },
  {
    id: 'delivery-packaging',
    topic: 'Delivery',
    question: 'How are bouquets protected during transit?',
    answer:
      `Each ${BRAND_NAME} bouquet is secured inside a structured protective box with soft inner cushioning so pleated wraps, lace trims, and delicate petals arrive crisp and gift-ready right out of the parcel.`,
  },
];

export function FaqAccordion() {
  const [selectedTopic, setSelectedTopic] = useState<FaqTopic>('All');
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0].id);

  const visibleItems =
    selectedTopic === 'All'
      ? FAQ_ITEMS
      : FAQ_ITEMS.filter((item) => item.topic === selectedTopic);

  const handleTopicChange = (topic: FaqTopic) => {
    setSelectedTopic(topic);
    const nextList =
      topic === 'All' ? FAQ_ITEMS : FAQ_ITEMS.filter((item) => item.topic === topic);
    if (nextList.length > 0 && !nextList.some((item) => item.id === openId)) {
      setOpenId(nextList[0].id);
    }
  };

  const toggleItem = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <section
      id="faq"
      className="bg-[#F3F1ED]/60 border-t border-[#1F1D1B]/10 scroll-mt-16"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-start">
          {/* Left editorial intro */}
          <div className="lg:col-span-4 space-y-4">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#7A232E]">
              Good to Know
            </p>
            <h2 className="font-serif text-3xl sm:text-[40px] font-medium tracking-[-0.015em] text-[#1F1D1B] leading-[1.08]">
              Care, custom colors &amp; delivery.
            </h2>
            <p className="text-sm text-[#6B655E] leading-relaxed max-w-sm">
              Quick answers about keeping handmade chenille and velvet florals crisp, requesting bespoke shades, and what to expect after you place an order.
            </p>
          </div>

          {/* Right topic filter tabs + hairline accordion */}
          <div className="lg:col-span-8">
            <div
              role="tablist"
              aria-label="Filter FAQ by topic"
              className="flex items-center gap-5 sm:gap-7 overflow-x-auto no-scrollbar border-b border-[#1F1D1B]/12 mb-2"
            >
              {FAQ_TOPICS.map((topic) => {
                const active = selectedTopic === topic;
                return (
                  <button
                    key={topic}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleTopicChange(topic)}
                    className={`relative pb-3 text-[11px] font-medium uppercase tracking-[0.14em] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active ? 'text-[#1F1D1B]' : 'text-[#6B655E] hover:text-[#1F1D1B]'
                    }`}
                  >
                    {topic}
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

            <div className="divide-y divide-[#1F1D1B]/12 border-b border-[#1F1D1B]/12">
              {visibleItems.map((item) => {
                const isOpen = openId === item.id;
                const panelId = `faq-panel-${item.id}`;
                const buttonId = `faq-trigger-${item.id}`;

                return (
                  <div key={item.id}>
                    <h3 className="m-0">
                      <button
                        id={buttonId}
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => toggleItem(item.id)}
                        className="w-full py-4 sm:py-5 flex items-start justify-between gap-4 text-left group cursor-pointer"
                      >
                        <span className="min-w-0">
                          <span className="block text-[10px] font-medium uppercase tracking-[0.14em] text-[#7A232E] mb-1">
                            {item.topic}
                          </span>
                          <span className="block font-serif text-[20px] sm:text-[22px] font-medium text-[#1F1D1B] leading-snug group-hover:text-[#7A232E] transition-colors">
                            {item.question}
                          </span>
                        </span>
                        <span
                          aria-hidden="true"
                          className={`mt-1 w-8 h-8 shrink-0 flex items-center justify-center border transition-colors ${
                            isOpen
                              ? 'border-[#7A232E] bg-[#7A232E] text-[#FAF9F7]'
                              : 'border-[#1F1D1B]/15 text-[#1F1D1B] group-hover:border-[#7A232E] group-hover:text-[#7A232E]'
                          }`}
                        >
                          {isOpen ? (
                            <Minus className="w-3.5 h-3.5" strokeWidth={1.7} />
                          ) : (
                            <Plus className="w-3.5 h-3.5" strokeWidth={1.7} />
                          )}
                        </span>
                      </button>
                    </h3>

                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                        isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <p className="pb-5 pr-8 sm:pr-12 text-[14px] sm:text-[14.5px] text-[#3F3A35] leading-[1.7]">
                          {item.answer}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
