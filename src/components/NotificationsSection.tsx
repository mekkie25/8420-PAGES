import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  BellRing,
  Briefcase,
  CalendarCheck,
  Check,
  CheckCheck,
  CheckSquare,
  MessageSquare,
  ShoppingBag,
  Square,
  Tag,
  Trash2,
} from 'lucide-react';
import { NotificationKind, ProductWatchAlert, UserNotificationItem } from '../types';

interface NotificationsSectionProps {
  isSignedIn: boolean;
  onSignIn: () => void;
  notifications: UserNotificationItem[];
  productAlerts: ProductWatchAlert[];
  onOpenNotification: (notif: UserNotificationItem) => void;
  onMarkRead: (notifId: string) => void;
  onMarkAllRead: () => void;
  onMarkSelectedRead: (notifIds: string[]) => void;
  onDeleteNotifications: (notifIds: string[]) => void;
  onRemoveProductAlert: (alertId: string) => void;
  onBrowseBuySell: () => void;
}

type NotificationFilter = 'all' | 'unread' | 'messages' | 'bookings' | 'business' | 'product_alert';

function getKindIcon(kind: NotificationKind) {
  switch (kind) {
    case 'message':
      return <MessageSquare size={17} className="text-[#1B5E3F]" />;
    case 'booking_approved':
    case 'booking_update':
    case 'quote_reply':
    case 'new_request':
      return <CalendarCheck size={17} className="text-[#0369A1]" />;
    case 'business_status':
      return <Briefcase size={17} className="text-[#B45309]" />;
    case 'product_alert':
      return <ShoppingBag size={17} className="text-[#1B5E3F]" />;
    default:
      return <Bell size={17} className="text-[#42464A]" />;
  }
}

function getKindBadgeLabel(kind: NotificationKind): string {
  switch (kind) {
    case 'message':
      return 'Message';
    case 'booking_approved':
      return 'Booking Approved';
    case 'booking_update':
      return 'Booking Update';
    case 'quote_reply':
      return 'Quote Update';
    case 'new_request':
      return 'New Request';
    case 'business_status':
      return 'Business Status';
    case 'product_alert':
      return 'Similar Item Listed';
    default:
      return 'Update';
  }
}

export const NotificationsSection: React.FC<NotificationsSectionProps> = ({
  isSignedIn,
  onSignIn,
  notifications,
  productAlerts,
  onOpenNotification,
  onMarkRead,
  onMarkAllRead,
  onMarkSelectedRead,
  onDeleteNotifications,
  onRemoveProductAlert,
  onBrowseBuySell,
}) => {
  const [filter, setFilter] = useState<NotificationFilter>('all');
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (filter === 'unread') return !n.read;
      if (filter === 'messages') return n.kind === 'message';
      if (filter === 'bookings') {
        return (
          n.kind === 'booking_approved' ||
          n.kind === 'booking_update' ||
          n.kind === 'quote_reply' ||
          n.kind === 'new_request'
        );
      }
      if (filter === 'business') return n.kind === 'business_status';
      if (filter === 'product_alert') return n.kind === 'product_alert';
      return true;
    });
  }, [notifications, filter]);

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((n) => selectedIds.includes(n.id));

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((n) => n.id));
    }
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    onDeleteNotifications(selectedIds);
    setSelectedIds([]);
    setSelectMode(false);
  };

  const handleBulkMarkRead = () => {
    if (selectedIds.length === 0) return;
    onMarkSelectedRead(selectedIds);
    setSelectedIds([]);
    setSelectMode(false);
  };

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="bg-white rounded-2xl border border-[#E5E3DC] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#EEF5F0] text-[#1B5E3F] flex items-center justify-center shrink-0">
              <BellRing size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-2xl font-bold text-[#181A1B]">
                  Notifications
                </h1>
                {unreadCount > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#DC2626] text-white tabular-nums">
                    {unreadCount} new
                  </span>
                )}
              </div>
              <p className="text-sm text-[#5E6266] mt-0.5">
                Messages, booking approvals, quote replies, listing reviews, and Buy &amp; Sell
                alerts — click any update to open it directly.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="min-h-[38px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white hover:border-[#1B5E3F] text-xs font-semibold text-[#181A1B] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCheck size={14} className="text-[#1B5E3F]" />
                <span>Mark all read</span>
              </button>
            )}

            {notifications.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectMode((prev) => !prev);
                  setSelectedIds([]);
                }}
                className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  selectMode
                    ? 'bg-[#181A1B] text-white border-[#181A1B]'
                    : 'bg-[#FAF9F6] text-[#181A1B] border-[#D4D0C5] hover:border-[#181A1B]'
                }`}
              >
                <CheckSquare size={14} />
                <span>{selectMode ? 'Cancel Select' : 'Select'}</span>
              </button>
            )}
          </div>
        </div>

        {!isSignedIn && (
          <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-[#42464A]">
              Sign in with Google to receive live notifications for incoming chats, bookings, quote
              replies, and similar-item Buy &amp; Sell alerts across devices.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="min-h-[40px] px-4 rounded-xl bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              Sign in with Google
            </button>
          </div>
        )}

        {/* Filter tabs */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#F0EEE8]">
          {[
            { id: 'all', label: `All (${notifications.length})` },
            { id: 'unread', label: `Unread (${unreadCount})` },
            { id: 'messages', label: 'Messages' },
            { id: 'bookings', label: 'Bookings & Quotes' },
            { id: 'business', label: 'Business Approvals' },
            { id: 'product_alert', label: 'Similar-Item Alerts' },
          ].map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilter(tab.id as NotificationFilter);
                  setSelectedIds([]);
                }}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#181A1B] text-white border-[#181A1B]'
                    : 'bg-white text-[#5E6266] border-[#E5E3DC] hover:border-[#181A1B]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Bulk Selection Toolbar */}
        {selectMode && filtered.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF9F6] border border-[#D4D0C5]">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={toggleSelectAll}
                className="min-h-[34px] px-3 rounded-lg bg-white border border-[#D4D0C5] text-xs font-semibold text-[#181A1B] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {allFilteredSelected ? (
                  <CheckSquare size={14} className="text-[#1B5E3F]" />
                ) : (
                  <Square size={14} />
                )}
                <span>{allFilteredSelected ? 'Deselect All' : 'Select All'}</span>
              </button>
              <span className="text-xs font-medium text-[#5E6266]">
                {selectedIds.length} selected
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={handleBulkMarkRead}
                className="min-h-[34px] px-3 rounded-lg bg-[#EEF5F0] border border-[#C6DFCD] text-[#1B5E3F] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <Check size={14} />
                <span>Mark Read</span>
              </button>
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={handleBulkDelete}
                className="min-h-[34px] px-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <Trash2 size={14} />
                <span>Delete Selected</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Notification List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E5E3DC] p-10 text-center space-y-2">
          <Bell size={28} className="mx-auto text-[#9CA3AF]" />
          <p className="font-display text-lg font-semibold text-[#181A1B]">
            You are all caught up
          </p>
          <p className="text-sm text-[#5E6266]">
            {filter === 'unread'
              ? 'No unread notifications right now.'
              : 'New messages, booking approvals, quote replies, and Buy & Sell watch matches will appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((notif) => {
            const isSelected = selectedIds.includes(notif.id);
            return (
              <div
                key={notif.id}
                className={`rounded-2xl border p-4 transition-colors flex items-start gap-3 ${
                  notif.read
                    ? 'bg-white border-[#E5E3DC]'
                    : 'bg-[#F4FAF6] border-[#B6DFC2]'
                }`}
              >
                {selectMode && (
                  <button
                    type="button"
                    onClick={() => toggleSelect(notif.id)}
                    aria-label={`Select ${notif.title}`}
                    className="mt-1 p-1 text-[#181A1B] cursor-pointer shrink-0"
                  >
                    {isSelected ? (
                      <CheckSquare size={18} className="text-[#1B5E3F]" />
                    ) : (
                      <Square size={18} className="text-[#6B7280]" />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    selectMode ? toggleSelect(notif.id) : onOpenNotification(notif)
                  }
                  className="flex-1 text-left flex items-start gap-3 cursor-pointer min-w-0"
                >
                  <div className="w-10 h-10 rounded-xl bg-white border border-[#E5E3DC] flex items-center justify-center shrink-0 mt-0.5">
                    {getKindIcon(notif.kind)}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-md bg-white border border-[#E5E3DC] text-[#42464A]">
                        {getKindBadgeLabel(notif.kind)}
                      </span>
                      {!notif.read && (
                        <span className="w-2 h-2 rounded-full bg-[#DC2626]" title="Unread" />
                      )}
                      <span className="text-xs text-[#6B7280] ml-auto">
                        {new Date(notif.createdAt).toLocaleString('en-ZA', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="font-display font-semibold text-base text-[#181A1B]">
                      {notif.title}
                    </p>
                    <p className="text-sm text-[#42464A] leading-relaxed">{notif.body}</p>
                    {!selectMode && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B5E3F] pt-0.5">
                        <span>Open details</span>
                        <ArrowRight size={13} />
                      </span>
                    )}
                  </div>
                </button>

                {!selectMode && (
                  <div className="flex flex-col sm:flex-row items-center gap-1.5 shrink-0">
                    {!notif.read && (
                      <button
                        type="button"
                        onClick={() => onMarkRead(notif.id)}
                        title="Mark as read"
                        className="min-h-[34px] px-2.5 rounded-lg border border-[#C6DFCD] bg-white hover:bg-[#EEF5F0] text-[#1B5E3F] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check size={13} />
                        <span className="hidden sm:inline">Read</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteNotifications([notif.id])}
                      title="Delete notification"
                      aria-label="Delete notification"
                      className="min-h-[34px] min-w-[34px] px-2 rounded-lg border border-[#FECACA] bg-white hover:bg-[#FEF2F2] text-[#DC2626] inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Active Similar-Item Product Watch Alerts */}
      <div className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Tag size={17} className="text-[#1B5E3F]" />
            <h2 className="font-display text-lg font-bold text-[#181A1B]">
              My Similar-Item Watch Alerts ({productAlerts.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onBrowseBuySell}
            className="text-xs font-semibold text-[#1B5E3F] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Browse Buy &amp; Sell</span>
            <ArrowRight size={13} />
          </button>
        </div>

        {productAlerts.length === 0 ? (
          <p className="text-xs sm:text-sm text-[#5E6266]">
            Saw a sold item you wanted in Buy &amp; Sell? Open any sold product and tap{' '}
            <strong>&ldquo;Notify me when something similar comes through&rdquo;</strong> to
            receive an automatic alert here when a matching item is listed.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {productAlerts.map((alert) => {
              const keywordsLabel = Array.isArray(alert.keywords)
                ? alert.keywords.join(', ')
                : alert.keywords;
              return (
                <div
                  key={alert.id}
                  className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-[#181A1B] truncate">
                      {alert.sourceTitle || alert.title || keywordsLabel}
                    </p>
                    <p className="text-xs text-[#5E6266]">
                      {alert.category} · Watching for: {keywordsLabel}
                    </p>
                  </div>
                <button
                  type="button"
                  onClick={() => onRemoveProductAlert(alert.id)}
                  title="Stop watching"
                  className="min-h-[34px] px-2.5 rounded-lg border border-[#FECACA] bg-white hover:bg-[#FEF2F2] text-[#DC2626] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Trash2 size={13} />
                  <span>Remove</span>
                </button>
              </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
