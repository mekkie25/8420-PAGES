import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Bookmark,
  ChevronDown,
  ChevronRight,
  HelpCircle,
  MessageCircleQuestion,
  Search,
  ShieldAlert,
  ShoppingBag,
  Siren,
  Store,
  UserCheck,
  X,
} from 'lucide-react';

type GuideTargetView =
  | 'home'
  | 'products'
  | 'emergency'
  | 'saved'
  | 'notifications'
  | 'messages'
  | 'customer'
  | 'onboarding';

interface FaqItem {
  id: string;
  question: string;
  steps: string[];
  keywords: string;
  actionLabel?: string;
  actionView?: GuideTargetView;
  focusSearch?: boolean;
}

interface HelpSection {
  id: string;
  title: string;
  subtitle: string;
  targetView?: GuideTargetView;
  actionLabel?: string;
  icon: React.ReactNode;
  faqs: FaqItem[];
}

interface GuideChatbotWidgetProps {
  currentView: string;
  onNavigate: (view: GuideTargetView) => void;
  onFocusSearch: () => void;
}

const HELP_SECTIONS: HelpSection[] = [
  {
    id: 'buy-sell',
    title: 'Buy & Sell Marketplace',
    subtitle: 'Post items, change an item price, watch sold items & message sellers.',
    targetView: 'products',
    actionLabel: 'Open Buy & Sell',
    icon: <ShoppingBag size={18} className="text-[#1B5E3F]" />,
    faqs: [
      {
        id: 'change-item-price',
        question: "How do I change my item's price or edit my ad?",
        keywords:
          'price change update edit listing item ad cost rand money lower drop modify sell',
        steps: [
          'Sign in with the same Google account you used when posting the item.',
          'Open the Buy & Sell tab (and tick "My Listings" under Categories, or open the item from My Bookings / Business Portal).',
          'Click on your item to open its full page, then tap the dark "Edit Listing" (pencil) button.',
          'Enter the new amount under "Price (in Rand)". If you lowered the price, you can optionally tick the "Price Drop" checkbox to show the old price crossed out.',
          'Tap "Save Changes" — the updated price goes live immediately for everyone in Postmasburg.',
        ],
        actionLabel: 'Go to Buy & Sell',
        actionView: 'products',
      },
      {
        id: 'post-item-free',
        question: 'How do I sell an item on Buy & Sell?',
        keywords: 'sell post advertise upload photo product free item couch car tool',
        steps: [
          'Open the Buy & Sell tab and tap the green "Sell an Item (Free)" button.',
          'Sign in with Google if prompted so only you can edit or mark your item Sold later.',
          'Add your photos, item title, category, condition, price (or tick Free), and your contact preference (in-app chat, WhatsApp, or phone).',
          'Preview your card and tap "Publish Item" — posting in Buy & Sell is 100% free.',
        ],
        actionLabel: 'Open Buy & Sell',
        actionView: 'products',
      },
      {
        id: 'mark-sold-hide',
        question: 'How do I mark an item as Sold or remove it?',
        keywords: 'sold delete remove hide sold out finished bought',
        steps: [
          'Sign in and open your item in Buy & Sell (or in your Business / Customer portal).',
          'At the bottom of your item page, tap "Mark as Sold" so buyers know it is no longer available.',
          'If you want it hidden from public view completely, tap "Hide from Public" or "Delete Listing".',
        ],
      },
      {
        id: 'watch-sold-item',
        question: 'An item is already Sold — how do I get notified when a similar one is posted?',
        keywords: 'sold notify me alert watch similar couch fridge next time notification',
        steps: [
          'Open the sold item in Buy & Sell.',
          'Click the "Notify me when something similar comes through" button.',
          'As soon as a seller lists a similar item in that category or title keywords, an alert appears in your Notifications bell and Notifications tab.',
        ],
        actionLabel: 'Check Notifications',
        actionView: 'notifications',
      },
      {
        id: 'contact-seller',
        question: 'How do I contact a seller and meet safely?',
        keywords: 'message call whatsapp chat seller contact buy safe meetup sketchy',
        steps: [
          'Tap any item card in Buy & Sell to view the full listing.',
          'Use "Chat on 8420 Pages" inside the app (or Call / WhatsApp if enabled).',
          'Meet only in busy, well-lit public places during daylight — never go alone to isolated or sketchy areas, and never pay upfront deposits before inspecting the item in person.',
        ],
      },
    ],
  },
  {
    id: 'safety-antiscam',
    title: 'Stay Safe & Avoid Scams',
    subtitle: 'Public meetups, fake proof-of-payment traps, deposits & reporting scammers.',
    targetView: 'products',
    actionLabel: 'Browse Buy & Sell Safely',
    icon: <ShieldAlert size={18} className="text-[#DC2626]" />,
    faqs: [
      {
        id: 'safe-meetup-spots',
        question: 'Where and how should I meet someone for a Buy & Sell deal?',
        keywords: 'meet meetup sketchy unsafe area daylight public friend stolen check item',
        steps: [
          '8420 Pages actively screens listings and bans scammers whenever reported, but bad actors can still slip through—so always stay alert.',
          'Meet during daylight in busy, well-lit public spots (like shopping centres or petrol stations), never in isolated or sketchy areas or inside strangers’ homes.',
          'Bring a friend or family member for high-value items (cars, phones, power tools) and tell someone where you are going.',
          'Inspect and test the item thoroughly, check serial numbers/vehicle papers, and walk away immediately if anything feels wrong.',
        ],
      },
      {
        id: 'avoid-deposit-eft-scams',
        question: 'How do buyers and sellers avoid deposit, eWallet, and fake proof-of-payment scams?',
        keywords: 'scam fraud deposit ewallet cashsend proof payment fake eft screenshot courier',
        steps: [
          'Buyers: NEVER pay deposits, holding fees, eWallet/CashSend, vouchers, or courier fees upfront before inspecting the item in real life.',
          'Sellers: NEVER hand over goods based on an EFT screenshot, SMS, or PDF proof of payment—wait until the money reflects as cleared, available funds inside your own bank app.',
          'Watch out for "someone else is coming right now, pay to hold" pressure, courier/insurance fee tricks, or "I overpaid, refund the difference" scams.',
          'Service clients: Get quotes in writing first and avoid paying big cash/EFT deposits before materials arrive at your gate.',
        ],
      },
      {
        id: 'what-if-scammer',
        question: 'Someone looks suspicious or tried to scam me — what should I do?',
        keywords: 'ban report flag scammer fraud suspicious otp pin emergency police',
        steps: [
          'Stop messaging or paying immediately and never share OTP codes, bank PINs, or card details.',
          'Tap "Report / Flag Listing" on the item or business profile so the 8420 Pages admin can investigate and permanently ban the account.',
          'If you feel physically unsafe or a crime occurred, open the Emergency tab to call SAPS Postmasburg (053 313 9300) or 10111.',
        ],
        actionLabel: 'Open Emergency Numbers',
        actionView: 'emergency',
      },
    ],
  },
  {
    id: 'services',
    title: 'Finding & Booking Services',
    subtitle: 'Smart search in 4 languages, instant estimates, quotes & reviews.',
    targetView: 'home',
    actionLabel: 'Open Services Directory',
    icon: <Search size={18} className="text-[#1B5E3F]" />,
    faqs: [
      {
        id: 'smart-search',
        question: 'Why did a business not show up when I searched, or what words can I type?',
        keywords: 'search find electricity plumber afrikaans zulu xhosa spelling typo',
        steps: [
          'Type any everyday word in the top search bar — English, Afrikaans, isiXhosa, or isiZulu works (for example "electricity", "krag", "umane", "water leak", "loodgieter", or "cake").',
          'Even if a word is slightly misspelled, smart search matches related trades and services automatically.',
          'If you are viewing a filtered category, tap "All Categories" to search across every business in Postmasburg.',
        ],
        actionLabel: 'Jump to Search Bar',
        actionView: 'home',
        focusSearch: true,
      },
      {
        id: 'instant-estimate-remove',
        question: 'How do I get a quote or remove one job from my Instant Estimate?',
        keywords: 'quote estimate price list remove untick delete clear job booking',
        steps: [
          'Open a business profile and click any listed services under their Services / Price List to build an Instant Estimate.',
          'Want to remove just one job without wiping everything? Tap the small trash/remove button next to that individual service line in the estimate box.',
          'Tap "Request Quote / Book" to send the exact service list and your area to the business.',
        ],
      },
      {
        id: 'quick-view-arrows',
        question: 'How do I flip between businesses without losing my place on the list?',
        keywords: 'swipe arrow quick view back top scroll continuous lost place',
        steps: [
          'Click "Quick View" on any service card, then use the left and right arrows to browse the next or previous business smoothly.',
          'To open a full profile, click "View Profile" (or "More..." under their popular services).',
          'When you tap "Back to Businesses", 8420 Pages returns you right back to the exact scroll spot where you left off.',
        ],
      },
      {
        id: 'leave-review',
        question: 'How do verified reviews work?',
        keywords: 'review rating star comment trusted feedback verified',
        steps: [
          'Only bookings requested through 8420 Pages and marked completed unlock verified reviews — this prevents fake ratings.',
          'Once a provider marks your job done, go to "My Bookings" or their profile to rate them (1–5 stars) and share your feedback.',
        ],
        actionLabel: 'Open My Bookings',
        actionView: 'customer',
      },
    ],
  },
  {
    id: 'business-owners',
    title: 'Business Profiles & Listing (Sellers)',
    subtitle: 'List your business, add top services, optional photos & reply to quotes.',
    targetView: 'onboarding',
    actionLabel: 'Open Business Portal',
    icon: <Store size={18} className="text-[#1B5E3F]" />,
    faqs: [
      {
        id: 'list-business',
        question: 'How do I list my local trade or business on 8420 Pages?',
        keywords: 'list business add company register onboard plumber electrician',
        steps: [
          'Tap "List Your Business" at the top of the page and sign in with your Google account.',
          'Fill in your business name, category, Postmasburg operating area, and contact details (phone, email, or in-app messaging).',
          'Add your top services and prices — these appear as your top popular services on your Quick View card.',
        ],
        actionLabel: 'List Your Business',
        actionView: 'onboarding',
      },
      {
        id: 'popular-services-photos',
        question: 'How do I choose which top services or recent work photos show in Quick View?',
        keywords: 'top 3 top 4 popular services recent work photos optional hide toggle',
        steps: [
          'Open the "Business Portal" and select your business.',
          'Add your popular services in the Services / Price List editor — the top items appear on your Quick View card with a "More..." button linking directly to your full list.',
          'Under Recent Work Photos, you can toggle "Optional — show/hide photos in Quick View" off at any time if you prefer a text-only card.',
        ],
        actionLabel: 'Open Business Portal',
        actionView: 'onboarding',
      },
      {
        id: 'reply-quote-booking',
        question: 'How do I reply to a customer quote request or booking?',
        keywords: 'quote reply booking accept approve message customer notification',
        steps: [
          'Open "Business Portal" (or click a notification alert in your Notifications bell).',
          'Accept or decline the booking request, or tap "Message Customer" to reply with a custom quote.',
          'The customer immediately receives a notification and can click it to jump straight back to your business profile.',
        ],
      },
    ],
  },
  {
    id: 'notifications-saved',
    title: 'Notifications, Messages & Saved Items',
    subtitle: 'Bell alerts, clicking notifications to open profiles & bulk deleting saved items.',
    targetView: 'notifications',
    actionLabel: 'Open Notifications',
    icon: <Bell size={18} className="text-[#0369A1]" />,
    faqs: [
      {
        id: 'notification-bell',
        question: 'Where do I see new messages, booking approvals, quotes & watch alerts?',
        keywords: 'bell badge unread notifications quote reply booking approved alert',
        steps: [
          'Look at the Notification Bell icon in the top-right header — the red number shows your unread alerts from any page.',
          'Click the bell (or the Notifications tab) to see new chat messages, approved bookings, quote replies, and Buy & Sell watch alerts.',
          'Tap any notification row to jump directly to that exact business profile, item listing, or chat thread.',
        ],
        actionLabel: 'View Notifications',
        actionView: 'notifications',
      },
      {
        id: 'bulk-delete-saved',
        question: 'How do I delete multiple saved numbers, profiles, or notifications at once?',
        keywords: 'select all delete multiple bulk saved numbers history engagements',
        steps: [
          'Open the "Saved" or "Notifications" tab.',
          'Tap the "Select" button at the top of the list (such as Saved Profiles, Saved Numbers, Previous Engagements, or Notifications).',
          'Tick the items you want to remove (or tap "Select All") and tap "Delete Selected" to clean them up in one click.',
        ],
        actionLabel: 'Open Saved Library',
        actionView: 'saved',
      },
    ],
  },
  {
    id: 'emergency-8420',
    title: 'Postmasburg (8420) Emergency Numbers',
    subtitle: 'Police, Hospital, Fire, Municipal Water/Power faults & surrounding areas.',
    targetView: 'emergency',
    actionLabel: 'Open Emergency Directory',
    icon: <Siren size={18} className="text-[#DC2626]" />,
    faqs: [
      {
        id: 'postmasburg-emergency-how',
        question: 'How do I call Postmasburg police, hospital, fire, or water/power faults quickly?',
        keywords: 'emergency 8420 postmasburg police saps hospital fire water electricity tsantsabane',
        steps: [
          'Tap the red "Emergency" tab in the navigation bar.',
          'Postmasburg 8420 (Tsantsabane) numbers appear at the top — including SAPS Postmasburg (053 313 9300), Postmasburg Hospital (053 313 0663), Fire (053 311 6666), and Water/Electricity fault lines.',
          'Tap the red "Call" button on any card to dial immediately from your phone, or tap "Save Number" to keep it in your Saved Library.',
        ],
        actionLabel: 'Open Emergency Tab',
        actionView: 'emergency',
      },
      {
        id: 'surrounding-towns',
        question: 'Does the Emergency tab include nearby towns around Postmasburg?',
        keywords: 'kathu kuruman danielskuil lime acres olifantshoek griekwastad kimberley surrounding',
        steps: [
          'Yes — tap "Surrounding Areas" at the top of the Emergency tab.',
          'You will find verified numbers for Daniëlskuil, Lime Acres, Olifantshoek, Kathu (including Lenmed Private Hospital), Kuruman, Griekwastad, ZF Mgcawu Disaster Management, and Kimberley.',
        ],
        actionLabel: 'View Surrounding Areas',
        actionView: 'emergency',
      },
    ],
  },
  {
    id: 'account-troubleshooting',
    title: 'Account, Sign-In & Troubleshooting',
    subtitle: 'Sign-in popups, password/email errors, reporting suspicious ads.',
    targetView: 'customer',
    actionLabel: 'Open My Bookings',
    icon: <UserCheck size={18} className="text-[#181A1B]" />,
    faqs: [
      {
        id: 'signin-popup',
        question: 'Google Sign-In did not open or closed immediately — how do I fix it?',
        keywords: 'login sign in google popup blocked error account cant sign in',
        steps: [
          'Click "Sign In" in the top-right corner and choose "Continue with Google".',
          'If your phone or browser blocked the popup window, tap "Allow popups" when prompted, or try opening 8420 Pages directly in Chrome or Safari instead of inside another app (like Facebook or WhatsApp browser).',
          'You can browse Services, Buy & Sell, and Emergency numbers freely without signing in.',
        ],
      },
      {
        id: 'report-listing',
        question: 'How do I report a suspicious business or Buy & Sell listing?',
        keywords: 'report flag scam fake listing complaint fraud safety',
        steps: [
          'Open the business profile or Buy & Sell item page.',
          'Tap the "Report / Flag Listing" option near the bottom of the details.',
          'Select the reason and submit — the website owner reviews flagged listings from the Owner Portal.',
        ],
      },
    ],
  },
];

export const GuideChatbotWidget: React.FC<GuideChatbotWidgetProps> = ({
  onNavigate,
  onFocusSearch,
}) => {
  const [open, setOpen] = useState(false);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [expandedFaqIds, setExpandedFaqIds] = useState<Record<string, boolean>>({});
  const [searchTerm, setSearchTerm] = useState('');

  const selectedSection = useMemo(
    () => HELP_SECTIONS.find((s) => s.id === selectedSectionId) || null,
    [selectedSectionId]
  );

  const searchResults = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
    const hits: Array<{ section: HelpSection; faq: FaqItem; score: number }> = [];

    for (const section of HELP_SECTIONS) {
      for (const faq of section.faqs) {
        const haystack =
          `${section.title} ${faq.question} ${faq.keywords} ${faq.steps.join(' ')}`.toLowerCase();
        let score = 0;
        if (haystack.includes(q)) score += 10;
        for (const tok of tokens) {
          if (haystack.includes(tok)) score += 3;
        }
        if (score > 0) {
          hits.push({ section, faq, score });
        }
      }
    }

    return hits.sort((a, b) => b.score - a.score);
  }, [searchTerm]);

  const toggleFaq = (faqId: string) => {
    setExpandedFaqIds((prev) => ({
      ...prev,
      [faqId]: !prev[faqId],
    }));
  };

  const handleAction = (view?: GuideTargetView, focusSearch?: boolean) => {
    if (view) {
      onNavigate(view);
    }
    if (focusSearch) {
      setTimeout(() => onFocusSearch(), 140);
    }
    setOpen(false);
  };

  const handleOpenSection = (section: HelpSection) => {
    setSelectedSectionId(section.id);
    if (section.faqs.length > 0) {
      setExpandedFaqIds((prev) => ({
        ...prev,
        [section.faqs[0].id]: true,
      }));
    }
  };

  return (
    <>
      {/* Floating Help Trigger */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open 8420 Pages Help and FAQs"
          className="fixed bottom-[62px] right-3 md:bottom-5 md:right-5 z-30 min-h-[36px] sm:min-h-[44px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-[#181A1B] hover:bg-[#1B5E3F] text-white shadow-lg border border-white/15 inline-flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
        >
          <MessageCircleQuestion size={16} className="sm:w-[18px] sm:h-[18px]" />
          <span className="sm:hidden">Help</span>
          <span className="hidden sm:inline">Help &amp; FAQs</span>
        </button>
      )}

      {/* Sectioned Help & FAQ Drawer */}
      {open && (
        <div
          className="fixed bottom-16 right-3 left-3 sm:left-auto sm:w-[430px] md:bottom-5 md:right-5 z-50 bg-white rounded-2xl border border-[#D4D0C5] shadow-2xl flex flex-col max-h-[84vh] overflow-hidden"
          role="dialog"
          aria-label="8420 Pages Help and Frequently Asked Questions"
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-[#181A1B] text-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <HelpCircle size={20} className="text-[#86EFAC] shrink-0" />
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold leading-tight truncate">
                  {selectedSection ? selectedSection.title : '8420 Pages Help & FAQs'}
                </h2>
                <p className="text-[11px] text-white/75 truncate">
                  {selectedSection
                    ? `${selectedSection.faqs.length} step-by-step guides`
                    : 'Choose a section or search any question'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close help guide"
              className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-white/15 flex items-center justify-center cursor-pointer shrink-0"
            >
              <X size={18} />
            </button>
          </div>

          {/* Instant Offline-Proof FAQ Search */}
          <div className="p-3 bg-white border-b border-[#E5E3DC]">
            <div className="relative">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7075]"
              />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search e.g. change price, mark sold, emergency..."
                className="w-full min-h-[40px] pl-9 pr-8 rounded-xl border border-[#D4D0C5] bg-[#FAF9F6] focus:bg-white text-sm text-[#181A1B]"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="Clear FAQ search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6B7075] hover:text-[#181A1B] cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          {/* Body: Search Results OR Selected Section FAQs OR All Sections */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF9F6]">
            {searchTerm.trim() ? (
              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wide text-[#5E6266]">
                  {searchResults.length > 0
                    ? `${searchResults.length} matching FAQ${searchResults.length === 1 ? '' : 's'}`
                    : 'No matching FAQs found'}
                </p>
                {searchResults.length === 0 ? (
                  <div className="p-4 rounded-xl bg-white border border-[#E5E3DC] text-sm text-[#5E6266] space-y-2">
                    <p>
                      Try shorter words like <strong>price</strong>, <strong>sold</strong>,{' '}
                      <strong>quote</strong>, <strong>emergency</strong>, or browse the sections.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      className="min-h-[34px] px-3 rounded-lg bg-[#181A1B] text-white text-xs font-semibold cursor-pointer"
                    >
                      Show All Sections
                    </button>
                  </div>
                ) : (
                  searchResults.map(({ section, faq }) => (
                    <div
                      key={faq.id}
                      className="rounded-xl bg-white border border-[#E5E3DC] p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-[#1B5E3F]">
                          {section.title}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-[#181A1B] leading-snug">
                        {faq.question}
                      </h3>
                      <ol className="space-y-1.5 text-xs text-[#34383C] leading-relaxed list-decimal list-inside">
                        {faq.steps.map((step, idx) => (
                          <li key={idx}>{step}</li>
                        ))}
                      </ol>
                      {faq.actionView && faq.actionLabel && (
                        <button
                          type="button"
                          onClick={() => handleAction(faq.actionView, faq.focusSearch)}
                          className="min-h-[36px] px-3 rounded-lg bg-[#1B5E3F] hover:bg-[#154A31] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>{faq.actionLabel}</span>
                          <ArrowRight size={13} />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            ) : selectedSection ? (
              <div className="space-y-3">
                {/* Back & Go-to-page header */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedSectionId(null)}
                    className="min-h-[36px] px-3 rounded-xl bg-white border border-[#D4D0C5] hover:border-[#181A1B] text-xs font-semibold text-[#181A1B] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft size={14} />
                    <span>All Sections</span>
                  </button>
                  {selectedSection.targetView && selectedSection.actionLabel && (
                    <button
                      type="button"
                      onClick={() => handleAction(selectedSection.targetView)}
                      className="min-h-[36px] px-3 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{selectedSection.actionLabel}</span>
                      <ArrowRight size={13} />
                    </button>
                  )}
                </div>

                {/* FAQ Accordion List for this section */}
                <div className="space-y-2">
                  {selectedSection.faqs.map((faq) => {
                    const isExpanded = Boolean(expandedFaqIds[faq.id]);
                    return (
                      <div
                        key={faq.id}
                        className="rounded-xl bg-white border border-[#E5E3DC] overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => toggleFaq(faq.id)}
                          aria-expanded={isExpanded}
                          className="w-full text-left p-3.5 flex items-start justify-between gap-3 hover:bg-[#FAF9F6] cursor-pointer"
                        >
                          <span className="text-sm font-bold text-[#181A1B] leading-snug">
                            {faq.question}
                          </span>
                          <ChevronDown
                            size={17}
                            className={`text-[#5E6266] shrink-0 mt-0.5 transition-transform ${
                              isExpanded ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isExpanded && (
                          <div className="px-3.5 pb-3.5 pt-1 border-t border-[#F0EEE8] space-y-2.5">
                            <ol className="space-y-1.5 text-xs text-[#34383C] leading-relaxed list-decimal list-inside">
                              {faq.steps.map((step, idx) => (
                                <li key={idx}>{step}</li>
                              ))}
                            </ol>
                            {faq.actionView && faq.actionLabel && (
                              <button
                                type="button"
                                onClick={() => handleAction(faq.actionView, faq.focusSearch)}
                                className="min-h-[36px] px-3 rounded-lg bg-[#1B5E3F] hover:bg-[#154A31] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <span>{faq.actionLabel}</span>
                                <ArrowRight size={13} />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wide text-[#5E6266]">
                  Tap a section to see FAQs &amp; step-by-step fixes
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {HELP_SECTIONS.map((section) => (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => handleOpenSection(section)}
                      className="w-full text-left p-3.5 rounded-xl bg-white border border-[#E5E3DC] hover:border-[#1B5E3F] flex items-center gap-3 cursor-pointer transition-colors"
                    >
                      <div className="w-10 h-10 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] flex items-center justify-center shrink-0">
                        {section.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-bold text-[#181A1B] leading-snug truncate">
                            {section.title}
                          </p>
                          <span className="px-2 py-0.5 rounded-md bg-[#EEF5F0] text-[#1B5E3F] text-[10px] font-bold shrink-0">
                            {section.faqs.length} FAQs
                          </span>
                        </div>
                        <p className="text-xs text-[#5E6266] leading-snug mt-0.5">
                          {section.subtitle}
                        </p>
                      </div>
                      <ChevronRight size={16} className="text-[#1B5E3F] shrink-0" />
                    </button>
                  ))}
                </div>

                {/* Quick Saved Library direct link for convenience */}
                <button
                  type="button"
                  onClick={() => handleAction('saved')}
                  className="w-full mt-1 p-3 rounded-xl border border-dashed border-[#D4D0C5] bg-white hover:border-[#181A1B] flex items-center justify-between gap-2 text-xs font-semibold text-[#181A1B] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Bookmark size={14} className="text-[#1B5E3F]" />
                    <span>Jump straight to Saved Profiles &amp; Numbers</span>
                  </span>
                  <ArrowRight size={14} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
