import {Eye, RotateCcw} from 'lucide-react';
import {useMemo, useState} from 'react';
import {BRAND_LOGO, BRAND_NAME} from '../data/catalog';
import {LIMITS} from '../types';

type CardStyleId = 'ivory' | 'kraft' | 'royal';

interface CardStyle {
  id: CardStyleId;
  label: string;
  bgClass: string;
  borderClass: string;
  innerBorderClass: string;
  inkClass: string;
  mutedInkClass: string;
  accentClass: string;
}

const CARD_STYLES: CardStyle[] = [
  {
    id: 'ivory',
    label: 'Ivory Cotton',
    bgClass: 'bg-gradient-to-br from-[#FCFBF8] to-[#F3EFE6]',
    borderClass: 'border-[#C79F56]/45',
    innerBorderClass: 'border-[#C79F56]/30',
    inkClass: 'text-[#1F1D1B]',
    mutedInkClass: 'text-[#6B655E]',
    accentClass: 'text-[#7A232E]',
  },
  {
    id: 'kraft',
    label: 'Newsprint',
    bgClass: 'bg-gradient-to-br from-[#F1EBD9] to-[#E5DAC1]',
    borderClass: 'border-[#3F3A35]/25',
    innerBorderClass: 'border-[#3F3A35]/15',
    inkClass: 'text-[#2B241E]',
    mutedInkClass: 'text-[#635648]',
    accentClass: 'text-[#7A232E]',
  },
  {
    id: 'royal',
    label: 'Royal Lace',
    bgClass: 'bg-gradient-to-br from-[#F8F9FC] to-[#ECEFF6]',
    borderClass: 'border-[#1E325C]/30',
    innerBorderClass: 'border-[#1E325C]/18',
    inkClass: 'text-[#17264A]',
    mutedInkClass: 'text-[#556483]',
    accentClass: 'text-[#1E325C]',
  },
];

const QUICK_NOTES: {label: string; text: string}[] = [
  {label: 'Birthday', text: 'Happy Birthday! May your year bloom with joy.'},
  {label: 'Anniversary', text: 'For every season we have shared—forever blooms.'},
  {label: 'Thank You', text: 'A small forever bouquet to say thank you.'},
];

interface GiftCardPreviewProps {
  value: string;
  onChange: (value: string) => void;
  productImageUrl: string;
  productName: string;
}

export function GiftCardPreview({
  value,
  onChange,
  productImageUrl,
  productName,
}: GiftCardPreviewProps) {
  const [styleId, setStyleId] = useState<CardStyleId>('ivory');
  const [sender, setSender] = useState('');
  const [showTuckedPreview, setShowTuckedPreview] = useState(false);

  const activeStyle = useMemo(
    () => CARD_STYLES.find((s) => s.id === styleId) || CARD_STYLES[0],
    [styleId],
  );

  // Combine message & optional sender into one string within LIMITS.NOTE_MAX for checkout compatibility
  const handleMessageChange = (nextMessage: string) => {
    const cleanSender = sender.trim();
    const suffix = cleanSender ? ` — ${cleanSender}` : '';
    const maxMsgLen = Math.max(0, LIMITS.NOTE_MAX - suffix.length);
    const clipped = nextMessage.slice(0, maxMsgLen);
    onChange(clipped ? `${clipped}${suffix}` : '');
  };

  const handleSenderChange = (nextSender: string) => {
    setSender(nextSender);
    const currentMsg = extractMessage(value, sender);
    const cleanSender = nextSender.trim();
    if (!currentMsg) {
      onChange('');
      return;
    }
    const suffix = cleanSender ? ` — ${cleanSender}` : '';
    onChange(`${currentMsg.slice(0, Math.max(0, LIMITS.NOTE_MAX - suffix.length))}${suffix}`);
  };

  const displayMessage = extractMessage(value, sender);
  const displaySender = sender.trim();
  const isEmpty = !displayMessage.trim();

  const textSizeClass =
    displayMessage.length > 130
      ? 'text-[16px] sm:text-[18px] leading-[1.45]'
      : displayMessage.length > 70
        ? 'text-[19px] sm:text-[22px] leading-[1.38]'
        : 'text-[23px] sm:text-[27px] leading-[1.3]';

  return (
    <div className="pt-5 border-t border-[#1F1D1B]/10 space-y-4">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-serif text-[21px] font-medium text-[#1F1D1B] leading-tight">
            Custom Greeting Card
          </h3>
          <p className="text-xs text-[#6B655E]">
            Complimentary handwritten card tucked right behind the blooms.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowTuckedPreview((prev) => !prev)}
          aria-pressed={showTuckedPreview}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-none border border-[#1F1D1B]/15 bg-white text-[10px] font-medium uppercase tracking-[0.12em] text-[#1F1D1B] hover:border-[#7A232E] hover:text-[#7A232E] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Eye className="w-3.5 h-3.5" strokeWidth={1.6} />
          <span>{showTuckedPreview ? 'Flat Card' : 'Preview in Bouquet'}</span>
        </button>
      </div>

      {/* Paper Style Selector (underlined tabs) */}
      <div
        className="flex items-center gap-5 border-b border-[#1F1D1B]/10 overflow-x-auto no-scrollbar"
        role="radiogroup"
        aria-label="Greeting card paper style"
      >
        {CARD_STYLES.map((style) => {
          const active = style.id === styleId;
          return (
            <button
              key={style.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setStyleId(style.id)}
              className={`relative pb-2.5 text-[11px] font-medium uppercase tracking-[0.1em] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active ? 'text-[#1F1D1B]' : 'text-[#6B655E] hover:text-[#1F1D1B]'
              }`}
            >
              {style.label}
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

      {/* Live Interactive Stationery Preview */}
      {showTuckedPreview ? (
        <div className="relative aspect-[16/10] w-full overflow-hidden border border-[#1F1D1B]/10 bg-[#F3F1ED]">
          <img
            src={productImageUrl}
            alt={`Card preview tucked inside ${productName}`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#1F1D1B]/20 via-transparent to-[#1F1D1B]/45" />
          <div
            className={`absolute left-1/2 top-4 -translate-x-1/2 -rotate-2 w-[78%] max-w-[300px] aspect-[16/10] border shadow-lg p-3 transition-all duration-300 ${activeStyle.bgClass} ${activeStyle.borderClass}`}
          >
            <div
              className={`w-full h-full border px-3 py-2 flex flex-col items-center justify-between text-center ${activeStyle.innerBorderClass}`}
            >
              <span
                className={`inline-flex items-center gap-1.5 text-[8px] font-medium uppercase tracking-[0.2em] ${activeStyle.mutedInkClass}`}
              >
                <img
                  src={BRAND_LOGO}
                  alt={BRAND_NAME}
                  className="h-3.5 w-auto object-cover border border-[#7A232E]/20"
                />
                {BRAND_NAME}
              </span>
              <p
                className={`font-serif italic font-medium line-clamp-3 leading-snug ${
                  isEmpty ? activeStyle.mutedInkClass + ' opacity-65' : activeStyle.inkClass
                } text-[15px] sm:text-[17px]`}
              >
                {isEmpty ? 'Happy Birthday, Maya!' : displayMessage}
              </p>
              <span
                className={`text-[10px] font-serif italic ${activeStyle.accentClass} min-h-[14px]`}
              >
                {displaySender ? `With love, ${displaySender}` : ' '}
              </span>
            </div>
          </div>
          <span className="absolute bottom-2.5 right-3 text-[10px] uppercase tracking-[0.12em] text-[#FAF9F7]/90">
            Tucked placement preview
          </span>
        </div>
      ) : (
        <div
          className={`relative aspect-[16/10] w-full border p-3 sm:p-4 transition-colors duration-300 ${activeStyle.bgClass} ${activeStyle.borderClass}`}
        >
          <div
            className={`w-full h-full border px-5 py-4 flex flex-col items-center justify-between text-center ${activeStyle.innerBorderClass}`}
          >
            <div className="flex items-center gap-2">
              <span className={`w-4 h-px bg-current opacity-30 ${activeStyle.mutedInkClass}`} />
              <img
                src={BRAND_LOGO}
                alt={BRAND_NAME}
                className="h-5 w-auto object-cover border border-[#7A232E]/20"
              />
              <span
                className={`text-[9px] font-medium uppercase tracking-[0.22em] ${activeStyle.mutedInkClass}`}
              >
                {BRAND_NAME}
              </span>
              <span className={`w-4 h-px bg-current opacity-30 ${activeStyle.mutedInkClass}`} />
            </div>

            <div className="my-auto py-2 max-w-sm overflow-hidden">
              <p
                className={`font-serif italic font-medium break-words whitespace-pre-wrap transition-all ${textSizeClass} ${
                  isEmpty ? activeStyle.mutedInkClass + ' opacity-60' : activeStyle.inkClass
                }`}
              >
                {isEmpty ? 'Your handwritten message appears here...' : displayMessage}
              </p>
            </div>

            <div className="w-full flex items-end justify-between gap-2 text-[11px]">
              <span className={`font-mono text-[9px] uppercase tracking-[0.1em] ${activeStyle.mutedInkClass} opacity-75`}>
                {activeStyle.label}
              </span>
              <span
                className={`font-serif italic text-[14px] ${activeStyle.accentClass} min-h-[20px]`}
              >
                {displaySender ? `— ${displaySender}` : ''}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Inputs */}
      <div className="space-y-3">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="pdp-gift-note"
              className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#6B655E]"
            >
              Your Handwritten Note (Optional)
            </label>
            <span className="font-mono text-[10px] text-[#6B655E] tabular-nums">
              {value.length}/{LIMITS.NOTE_MAX}
            </span>
          </div>
          <textarea
            id="pdp-gift-note"
            rows={2}
            maxLength={LIMITS.NOTE_MAX}
            value={displayMessage}
            onChange={(e) => handleMessageChange(e.target.value)}
            placeholder="Write a birthday wish, note, or keepsake message..."
            className="w-full px-3.5 py-2.5 rounded-none bg-white border border-[#E6E1D9] text-sm text-[#1F1D1B] placeholder:text-[#6B655E]/70 focus:outline-none focus:border-[#7A232E] resize-none"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1">
            <label
              htmlFor="pdp-gift-sender"
              className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#6B655E] mb-1.5"
            >
              Signed From (Optional)
            </label>
            <input
              id="pdp-gift-sender"
              type="text"
              maxLength={40}
              value={sender}
              onChange={(e) => handleSenderChange(e.target.value)}
              placeholder="e.g. Anik"
              className="w-full h-10 px-3.5 rounded-none bg-white border border-[#E6E1D9] text-sm text-[#1F1D1B] placeholder:text-[#6B655E]/70 focus:outline-none focus:border-[#7A232E]"
            />
          </div>

          {(displayMessage || sender) ? (
            <button
              type="button"
              onClick={() => {
                setSender('');
                onChange('');
              }}
              className="h-10 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-none border border-[#E6E1D9] bg-white text-[11px] font-medium uppercase tracking-[0.1em] text-[#6B655E] hover:border-[#7A232E] hover:text-[#7A232E] transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3 h-3" strokeWidth={1.6} />
              <span>Clear</span>
            </button>
          ) : null}
        </div>

        {/* Quick occasion note starters */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-0.5 text-[11px] text-[#6B655E]">
          <span className="uppercase tracking-[0.1em] text-[10px]">Ideas:</span>
          {QUICK_NOTES.map((note, idx) => (
            <span key={note.label} className="inline-flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleMessageChange(note.text)}
                className="text-[#1F1D1B] underline underline-offset-4 decoration-[#C79F56] hover:text-[#7A232E] cursor-pointer transition-colors"
              >
                {note.label}
              </button>
              {idx < QUICK_NOTES.length - 1 ? <span aria-hidden="true">·</span> : null}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function extractMessage(combined: string, sender: string): string {
  const cleanSender = sender.trim();
  if (!cleanSender) return combined;
  const suffix = ` — ${cleanSender}`;
  if (combined.endsWith(suffix)) {
    return combined.slice(0, combined.length - suffix.length);
  }
  return combined;
}
