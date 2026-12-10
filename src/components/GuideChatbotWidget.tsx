import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Bookmark,
  HelpCircle,
  MessageCircleQuestion,
  PlusCircle,
  Search,
  Send,
  ShoppingBag,
  Siren,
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

interface GuideMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  suggestedView?: GuideTargetView;
  isConfigNotice?: boolean;
}

interface GuideChatbotWidgetProps {
  currentView: string;
  onNavigate: (view: GuideTargetView) => void;
  onFocusSearch: () => void;
}

const QUICK_GUIDE_LINKS: Array<{
  id: string;
  title: string;
  subtitle: string;
  view?: GuideTargetView;
  focusSearch?: boolean;
  icon: React.ReactNode;
}> = [
  {
    id: 'find-service',
    title: 'Find a Plumber, Electrician or Help',
    subtitle: 'Type what you need in English, Afrikaans, Xhosa or Zulu.',
    view: 'home',
    focusSearch: true,
    icon: <Search size={17} className="text-[#1B5E3F]" />,
  },
  {
    id: 'buy-sell',
    title: 'Buy & Sell Marketplace',
    subtitle: 'Browse local items or watch sold items for similar listings.',
    view: 'products',
    icon: <ShoppingBag size={17} className="text-[#1B5E3F]" />,
  },
  {
    id: 'emergency',
    title: 'Plettenberg Bay & SA Emergency',
    subtitle: 'Police, Ambulance, Sea Rescue, Fire & 24h municipal numbers.',
    view: 'emergency',
    icon: <Siren size={17} className="text-[#DC2626]" />,
  },
  {
    id: 'notifications',
    title: 'Check Notifications & Alerts',
    subtitle: 'See new messages, approved bookings, quotes & similar items.',
    view: 'notifications',
    icon: <Bell size={17} className="text-[#0369A1]" />,
  },
  {
    id: 'saved',
    title: 'Saved Numbers & Profiles',
    subtitle: 'Call saved contacts or manage your saved businesses & items.',
    view: 'saved',
    icon: <Bookmark size={17} className="text-[#181A1B]" />,
  },
  {
    id: 'list-business',
    title: 'List Your Business on 8420 Pages',
    subtitle: 'Create your business profile and get bookings & messages.',
    view: 'onboarding',
    icon: <PlusCircle size={17} className="text-[#1B5E3F]" />,
  },
];

const VIEW_LABELS: Record<GuideTargetView, string> = {
  home: 'Services Directory',
  products: 'Buy & Sell',
  emergency: 'Emergency Numbers',
  saved: 'Saved Library',
  notifications: 'Notifications',
  messages: 'Messages',
  customer: 'My Bookings',
  onboarding: 'List Your Business',
};

export const GuideChatbotWidget: React.FC<GuideChatbotWidgetProps> = ({
  currentView,
  onNavigate,
  onFocusSearch,
}) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [aiAvailable, setAiAvailable] = useState<boolean | null>(null);
  const [messages, setMessages] = useState<GuideMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hello! Tap any big button below to jump straight to that part of 8420 Pages, or ask a question about how to use the site.',
    },
  ]);

  useEffect(() => {
    if (!open || aiAvailable !== null) return;
    fetch('/api/guide-chat/status')
      .then((res) => res.json())
      .then((data) => setAiAvailable(Boolean(data?.configured)))
      .catch(() => setAiAvailable(false));
  }, [open, aiAvailable]);

  const handleQuickJump = (link: (typeof QUICK_GUIDE_LINKS)[number]) => {
    if (link.view) {
      onNavigate(link.view);
    }
    if (link.focusSearch) {
      setTimeout(() => onFocusSearch(), 120);
    }
    setOpen(false);
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || busy) return;

    const userMsg: GuideMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setBusy(true);

    try {
      const res = await fetch('/api/guide-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          currentView,
          history: messages.slice(-6).map((m) => ({
            role: m.role,
            text: m.text,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 503) setAiAvailable(false);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text:
              data.error ||
              'Live AI chat is not active on this server yet. Please use the large shortcut buttons above to jump straight to any section.',
            isConfigNotice: true,
          },
        ]);
        return;
      }

      setAiAvailable(true);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply || 'Use the buttons above to open any section.',
          suggestedView: data.suggestedView,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: 'Could not reach the guide service right now. You can still use the shortcut buttons above anytime.',
          isConfigNotice: true,
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {/* Floating Help Trigger */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open 8420 Pages Help Guide"
          className="fixed bottom-16 right-4 md:bottom-5 md:right-5 z-40 min-h-[46px] px-4 py-2.5 rounded-full bg-[#181A1B] hover:bg-[#1B5E3F] text-white shadow-lg border border-white/15 inline-flex items-center gap-2 text-sm font-semibold cursor-pointer transition-colors"
        >
          <MessageCircleQuestion size={18} />
          <span>Need Help?</span>
        </button>
      )}

      {/* Accessible Guide Drawer */}
      {open && (
        <div
          className="fixed bottom-16 right-3 left-3 sm:left-auto sm:w-[400px] md:bottom-5 md:right-5 z-50 bg-white rounded-2xl border border-[#D4D0C5] shadow-2xl flex flex-col max-h-[82vh] overflow-hidden"
          role="dialog"
          aria-label="8420 Pages Guide"
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-[#181A1B] text-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <HelpCircle size={20} className="text-[#86EFAC]" />
              <div>
                <h2 className="font-display text-base font-bold leading-tight">
                  8420 Pages Easy Guide
                </h2>
                <p className="text-[11px] text-white/75">
                  Tap a button to go there, or ask a question
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close help guide"
              className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-white/15 flex items-center justify-center cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#FAF9F6]">
            {/* Always-free large clickable shortcuts for all ages */}
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-[#5E6266]">
                Quick Shortcuts — Tap to open
              </p>
              <div className="grid grid-cols-1 gap-2">
                {QUICK_GUIDE_LINKS.map((link) => (
                  <button
                    key={link.id}
                    type="button"
                    onClick={() => handleQuickJump(link)}
                    className="w-full text-left p-3 rounded-xl bg-white border border-[#E5E3DC] hover:border-[#1B5E3F] flex items-center gap-3 cursor-pointer transition-colors"
                  >
                    <div className="w-9 h-9 rounded-lg bg-[#FAF9F6] border border-[#ECEAE3] flex items-center justify-center shrink-0">
                      {link.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-[#181A1B] leading-snug">
                        {link.title}
                      </p>
                      <p className="text-xs text-[#5E6266] leading-snug mt-0.5">
                        {link.subtitle}
                      </p>
                    </div>
                    <ArrowRight size={16} className="text-[#1B5E3F] shrink-0" />
                  </button>
                ))}
              </div>
            </div>

            {/* Conversation History */}
            <div className="space-y-2.5 pt-2 border-t border-[#E5E3DC]">
              <p className="text-xs font-bold uppercase tracking-wide text-[#5E6266]">
                Ask the Guide
              </p>
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-3 rounded-xl text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#181A1B] text-white ml-6'
                      : msg.isConfigNotice
                        ? 'bg-[#FFFBEB] border border-[#FDE68A] text-[#78350F] mr-4'
                        : 'bg-white border border-[#E5E3DC] text-[#181A1B] mr-4'
                  }`}
                >
                  <p>{msg.text}</p>
                  {msg.suggestedView && (
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate(msg.suggestedView!);
                        setOpen(false);
                      }}
                      className="mt-2 min-h-[36px] px-3 py-1 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Open {VIEW_LABELS[msg.suggestedView]}</span>
                      <ArrowRight size={13} />
                    </button>
                  )}
                </div>
              ))}
              {busy && (
                <p className="text-xs text-[#5E6266] italic">Checking guide...</p>
              )}
            </div>
          </div>

          {/* Ask Input */}
          <form
            onSubmit={handleAsk}
            className="p-3 bg-white border-t border-[#E5E3DC] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask e.g. How do I watch a sold item?"
              className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-[#D4D0C5] bg-[#FAF9F6] focus:bg-white text-sm text-[#181A1B]"
            />
            <button
              type="submit"
              disabled={!input.trim() || busy}
              aria-label="Send guide question"
              className="min-h-[42px] px-3.5 rounded-xl bg-[#1B5E3F] hover:bg-[#14472F] text-white font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
