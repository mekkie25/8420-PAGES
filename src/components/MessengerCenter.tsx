import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  LogIn,
  MessageSquare,
  Send,
  ShoppingBag,
  Wrench,
} from 'lucide-react';
import { ChatMessage, Conversation } from '../types';
import {
  markConversationReadInCloud,
  sendChatMessageInCloud,
  subscribeToConversationMessages,
} from '../services/firestoreService';
import { SafetyNoticeBanner } from './SafetyNoticeBanner';

interface MessengerCenterProps {
  conversations: Conversation[];
  currentUserUid: string | null;
  currentUserName: string;
  isSignedIn: boolean;
  activeConversationId: string | null;
  onSelectConversation: (conversationId: string | null) => void;
  onSignIn: () => Promise<void>;
  onOpenListingContext: (conversation: Conversation) => void;
  conversationsError?: string | null;
  pendingDraftMessage?: string | null;
  onConsumePendingDraft?: () => void;
}

function formatFriendlyError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (raw.includes('permission') || raw.includes('PERMISSION_DENIED') || raw.startsWith('{')) {
    return 'Chat access is waiting for updated Firebase security rules to be published on this project, or this conversation belongs to another account.';
  }
  return raw || 'Could not load messages right now.';
}

export const MessengerCenter: React.FC<MessengerCenterProps> = ({
  conversations,
  currentUserUid,
  currentUserName,
  isSignedIn,
  activeConversationId,
  onSelectConversation,
  onSignIn,
  onOpenListingContext,
  conversationsError,
  pendingDraftMessage,
  onConsumePendingDraft,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [threadError, setThreadError] = useState('');
  const [draftText, setDraftText] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (pendingDraftMessage && pendingDraftMessage.trim()) {
      setDraftText(pendingDraftMessage);
      onConsumePendingDraft?.();
    }
  }, [pendingDraftMessage, onConsumePendingDraft]);

  const activeConversation = useMemo(() => {
    if (!activeConversationId) return conversations[0] || null;
    return conversations.find((c) => c.id === activeConversationId) || conversations[0] || null;
  }, [activeConversationId, conversations]);

  // Subscribe to real-time messages for the active conversation
  useEffect(() => {
    if (!isSignedIn || !currentUserUid || !activeConversation?.id) {
      setMessages([]);
      setThreadError('');
      return;
    }

    setLoadingMessages(true);
    setThreadError('');
    const unsubscribe = subscribeToConversationMessages(
      activeConversation.id,
      (list) => {
        setMessages(list);
        setLoadingMessages(false);
      },
      (err) => {
        setThreadError(formatFriendlyError(err));
        setLoadingMessages(false);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [isSignedIn, currentUserUid, activeConversation?.id]);

  // Mark active conversation read when viewing an unread thread
  useEffect(() => {
    if (!isSignedIn || !currentUserUid || !activeConversation) return;
    const isBuyer = activeConversation.buyerUid === currentUserUid;
    const myLastRead = isBuyer
      ? activeConversation.buyerLastReadAtMs
      : activeConversation.sellerLastReadAtMs;
    const hasUnread =
      Boolean(activeConversation.lastSenderUid) &&
      activeConversation.lastSenderUid !== currentUserUid &&
      activeConversation.lastMessageAtMs > myLastRead;

    if (hasUnread) {
      markConversationReadInCloud(activeConversation, currentUserUid).catch(() => {});
    }
  }, [isSignedIn, currentUserUid, activeConversation]);

  // Scroll to bottom when messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeConversation?.id]);

  if (!isSignedIn) {
    return (
      <div className="bg-white rounded-2xl border border-[#E5E3DC] p-8 max-w-xl mx-auto text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#EEF5F0] text-[#1B5E3F] flex items-center justify-center mx-auto">
          <MessageSquare size={24} />
        </div>
        <h1 className="font-display text-2xl font-bold text-[#181A1B]">
          8420 Pages In-App Messenger
        </h1>
        <p className="text-sm text-[#42464A] leading-relaxed">
          Sign in with Google to message local Postmasburg service providers and Buy &amp; Sell
          sellers directly inside the app — even outside phone call hours.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="min-h-[48px] px-6 py-3 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
        >
          <LogIn size={18} />
          <span>Sign in with Google</span>
        </button>
      </div>
    );
  }

  const handleSend = async (textToSend?: string) => {
    if (!currentUserUid || !activeConversation) return;
    const text = (textToSend ?? draftText).trim();
    if (!text || sending) return;

    setSending(true);
    setThreadError('');
    try {
      await sendChatMessageInCloud({
        conversation: activeConversation,
        senderUid: currentUserUid,
        senderName: currentUserName,
        text,
      });
      if (!textToSend) setDraftText('');
    } catch (err) {
      setThreadError(formatFriendlyError(err));
    } finally {
      setSending(false);
    }
  };

  const quickStarters =
    activeConversation?.contextType === 'product'
      ? [
          'Hi, is this item still available?',
          'Where in Postmasburg can I view or collect it?',
          'Is the price negotiable?',
        ]
      : [
          'Hi, are you available for a job or quote this week?',
          'What are your call-out rates in Postmasburg?',
          'Can you assist in my area?',
        ];

  const showMobileThread = Boolean(activeConversationId && activeConversation);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#1B5E3F]">
            8420 Pages Messenger
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#181A1B]">
            Messages
          </h1>
          <p className="text-sm text-[#5E6266]">
            Direct, private conversations with local service businesses and Buy &amp; Sell sellers.
          </p>
        </div>
      </div>

      {conversationsError && (
        <div className="p-4 rounded-xl bg-[#FEF9EC] border border-[#F5E0A3] text-xs sm:text-sm text-[#78350F]">
          {conversationsError}
        </div>
      )}

      {conversations.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E5E3DC] p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#FAF9F6] border border-[#E5E3DC] text-[#5E6266] flex items-center justify-center mx-auto">
            <MessageSquare size={22} />
          </div>
          <h2 className="font-display text-lg font-bold text-[#181A1B]">
            No conversations yet
          </h2>
          <p className="text-sm text-[#5E6266] max-w-md mx-auto">
            Open any service business or Buy &amp; Sell product and tap{' '}
            <strong>Contact through App</strong> to start a conversation here.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E5E3DC] overflow-hidden grid grid-cols-1 lg:grid-cols-[320px_1fr] min-h-[540px]">
          {/* Conversation List Pane */}
          <aside
            className={`border-b lg:border-b-0 lg:border-r border-[#E5E3DC] flex flex-col bg-[#FAF9F6]/60 ${
              showMobileThread ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <div className="px-4 py-3 border-b border-[#E5E3DC] bg-white flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
                Conversations ({conversations.length})
              </span>
            </div>

            <div className="divide-y divide-[#ECEAE3] overflow-y-auto max-h-[520px]">
              {conversations.map((conv) => {
                const isBuyer = conv.buyerUid === currentUserUid;
                const otherName = isBuyer ? conv.sellerName : conv.buyerName;
                const roleLabel = isBuyer ? 'Seller / Business' : 'Customer';
                const myLastRead = isBuyer ? conv.buyerLastReadAtMs : conv.sellerLastReadAtMs;
                const isUnread =
                  Boolean(conv.lastSenderUid) &&
                  conv.lastSenderUid !== currentUserUid &&
                  conv.lastMessageAtMs > myLastRead;
                const isSelected = activeConversation?.id === conv.id;

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => onSelectConversation(conv.id)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer space-y-1.5 ${
                      isSelected
                        ? 'bg-[#EEF5F0] border-l-4 border-l-[#1B5E3F]'
                        : 'bg-white hover:bg-[#FAF9F6]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-sm truncate ${
                          isUnread ? 'font-bold text-[#181A1B]' : 'font-semibold text-[#181A1B]'
                        }`}
                      >
                        {otherName}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isUnread && (
                          <span
                            className="w-2.5 h-2.5 rounded-full bg-[#1B5E3F]"
                            aria-label="Unread message"
                          />
                        )}
                        <span className="text-[11px] text-[#6B7075] tabular-nums">
                          {conv.lastMessageTimeLabel}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-[#5E6266]">
                      {conv.contextType === 'product' ? (
                        <ShoppingBag size={12} className="text-[#1B5E3F] shrink-0" />
                      ) : (
                        <Wrench size={12} className="text-[#1B5E3F] shrink-0" />
                      )}
                      <span className="truncate font-medium">
                        {roleLabel} · {conv.contextTitle}
                      </span>
                    </div>

                    <p
                      className={`text-xs truncate ${
                        isUnread ? 'font-semibold text-[#181A1B]' : 'text-[#5E6266]'
                      }`}
                    >
                      {conv.lastMessageText || 'No messages yet — tap to write'}
                    </p>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Active Conversation Thread Pane */}
          <section
            className={`flex flex-col min-h-[500px] max-h-[640px] ${
              showMobileThread ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {activeConversation ? (
              <>
                {/* Thread Header */}
                <div className="px-4 sm:px-5 py-3.5 border-b border-[#E5E3DC] bg-white flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectConversation(null)}
                      className="lg:hidden min-h-[38px] min-w-[38px] rounded-xl border border-[#E5E3DC] flex items-center justify-center text-[#181A1B] cursor-pointer"
                      aria-label="Back to conversation list"
                    >
                      <ArrowLeft size={17} />
                    </button>
                    <div className="min-w-0">
                      <h2 className="font-display text-base sm:text-lg font-bold text-[#181A1B] truncate">
                        {activeConversation.buyerUid === currentUserUid
                          ? activeConversation.sellerName
                          : activeConversation.buyerName}
                      </h2>
                      <p className="text-xs text-[#5E6266] flex items-center gap-1.5 truncate">
                        {activeConversation.contextType === 'product' ? (
                          <ShoppingBag size={12} className="text-[#1B5E3F] shrink-0" />
                        ) : (
                          <Wrench size={12} className="text-[#1B5E3F] shrink-0" />
                        )}
                        <span className="truncate">
                          {activeConversation.contextType === 'product' ? 'Item' : 'Service'}:{' '}
                          {activeConversation.contextTitle}
                        </span>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenListingContext(activeConversation)}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#D4D0C5] hover:border-[#181A1B] text-xs font-semibold text-[#181A1B] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <span className="hidden sm:inline">View listing</span>
                    <ExternalLink size={13} />
                  </button>
                </div>

                <SafetyNoticeBanner variant="chat" />

                {/* Messages Scroll Area */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-[#FAF9F6]">
                  {loadingMessages ? (
                    <p className="text-sm text-[#5E6266] text-center py-8">
                      Loading conversation...
                    </p>
                  ) : threadError ? (
                    <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#B91C1C]">
                      {threadError}
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="py-8 text-center space-y-4">
                      <p className="text-sm text-[#5E6266]">
                        Start your conversation about{' '}
                        <strong className="text-[#181A1B]">
                          {activeConversation.contextTitle}
                        </strong>
                        . Messages stay saved inside 8420 Pages.
                      </p>
                      <div className="flex flex-wrap justify-center gap-2">
                        {quickStarters.map((starter) => (
                          <button
                            key={starter}
                            type="button"
                            disabled={sending}
                            onClick={() => handleSend(starter)}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white border border-[#D4D0C5] hover:border-[#1B5E3F] text-xs font-medium text-[#181A1B] cursor-pointer"
                          >
                            {starter}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    messages.map((msg) => {
                      const isMine = msg.senderUid === currentUserUid;
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[82%] sm:max-w-[72%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-xs ${
                              isMine
                                ? 'bg-[#1B5E3F] text-white rounded-br-sm'
                                : 'bg-white border border-[#E5E3DC] text-[#181A1B] rounded-bl-sm'
                            }`}
                          >
                            {!isMine && (
                              <p className="text-[11px] font-semibold text-[#1B5E3F] mb-0.5">
                                {msg.senderName}
                              </p>
                            )}
                            <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                            <p
                              className={`text-[10px] mt-1 text-right tabular-nums ${
                                isMine ? 'text-white/75' : 'text-[#6B7075]'
                              }`}
                            >
                              {msg.timeLabel}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Composer */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                  className="p-3 sm:p-4 border-t border-[#E5E3DC] bg-white flex items-end gap-2.5"
                >
                  <textarea
                    rows={1}
                    maxLength={1000}
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder="Write a message..."
                    aria-label="Message text"
                    className="flex-1 min-h-[44px] max-h-28 px-3.5 py-2.5 rounded-xl border border-[#D4D0C5] bg-[#FAF9F6] focus:bg-white text-sm text-[#181A1B] resize-none focus:outline-none focus:border-[#1B5E3F]"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draftText.trim()}
                    className="min-h-[44px] px-4 sm:px-5 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Send size={16} />
                    <span>{sending ? 'Sending...' : 'Send'}</span>
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center p-6 text-sm text-[#5E6266]">
                Select a conversation on the left to start messaging.
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
