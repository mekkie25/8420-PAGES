import React, { useState } from 'react';
import {
  CheckCircle2,
  CloudUpload,
  EyeOff,
  FolderPlus,
  LogIn,
  RefreshCw,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  IntegrationStatus,
  MarketplaceProduct,
  MarketplaceState,
  ProviderProfile,
} from '../types';
import { evaluateProfileCompleteness, isProviderLive } from '../utils/profileCompleteness';
import { ProviderAvatar, WorkPhotoTile } from './PortfolioVisual';
import { formatZarPrice } from './ProductsMarketplace';

interface AdminPanelProps {
  state: MarketplaceState;
  isAdmin: boolean;
  isSignedIn: boolean;
  cloudSeeded: boolean;
  integrationStatus: IntegrationStatus;
  onSignIn: () => Promise<void>;
  onSeedCloud: () => Promise<void>;
  onApproveProvider: (
    providerId: string,
    status: 'approved' | 'rejected',
    reason?: string
  ) => Promise<void>;
  onToggleSubscription: (providerId: string, action: 'activate' | 'expire') => Promise<void>;
  onAddCategory: (name: string) => Promise<void>;
  onRenameCategory: (oldName: string, newName: string) => Promise<void>;
  onDeleteCategory: (name: string) => Promise<void>;
  onHandleReport: (reportId: string, reviewId: string, action: 'dismiss' | 'hide_review') => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onResetDemoData: () => Promise<void>;
}

type AdminTab = 'approvals' | 'products' | 'categories' | 'reports' | 'leads';

export const AdminPanel: React.FC<AdminPanelProps> = ({
  state,
  isAdmin,
  isSignedIn,
  cloudSeeded,
  integrationStatus,
  onSignIn,
  onSeedCloud,
  onApproveProvider,
  onToggleSubscription,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
  onHandleReport,
  onDeleteProduct,
  onResetDemoData,
}) => {
  const [tab, setTab] = useState<AdminTab>('approvals');
  const [providerFilter, setProviderFilter] = useState<'all' | 'pending' | 'approved' | 'expired_rejected'>('all');
  const [newCategory, setNewCategory] = useState('');
  const [renaming, setRenaming] = useState<{ oldName: string; value: string } | null>(null);
  const [rejectDrafts, setRejectDrafts] = useState<Record<string, string>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!isSignedIn || !isAdmin) {
    return (
      <div className="bg-white rounded-2xl border border-[#E5E3DC] p-8 max-w-xl mx-auto text-center space-y-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#1B5E3F]">
          Website Owner Portal
        </p>
        <h1 className="font-display text-2xl font-bold text-[#181A1B]">
          {isSignedIn ? 'Owner account required' : 'Sign in as Website Owner'}
        </h1>
        <p className="text-sm text-[#42464A] leading-relaxed">
          {!isSignedIn
            ? 'This private portal is for the owner of 8420 Pages (mypostcodepages@gmail.com) to approve new businesses, manage categories, and oversee the marketplace.'
            : 'You are currently signed in with a regular customer or business email. Switch to the Website Owner Google account (mypostcodepages@gmail.com) to open the Admin Portal.'}
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="min-h-[48px] px-6 py-3 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
        >
          <LogIn size={18} />
          <span>{isSignedIn ? 'Switch to Owner Google Account' : 'Sign in as Website Owner'}</span>
        </button>
      </div>
    );
  }

  const liveProviders = state.providers.filter((p) => isProviderLive(p));
  const pendingProviders = state.providers.filter((p) => p.approvalStatus === 'pending');
  const activePaidCount = state.providers.filter((p) => p.subscriptionStatus === 'active').length;
  const expiredCount = state.providers.filter((p) => p.subscriptionStatus === 'expired').length;
  const openReports = state.reports.filter((r) => r.status === 'open');
  const completedJobsCount = state.requests.filter(
    (r) => r.status === 'customer_confirmed'
  ).length;
  const monthlyRevenue = activePaidCount * state.subscriptionMonthlyPriceZar;
  const totalSiteViews = state.providers.reduce((sum, p) => sum + (p.profileViews || 0), 0);

  const sortedProviders = [...state.providers].sort((a, b) => {
    const order = { pending: 0, rejected: 1, approved: 2 };
    if (order[a.approvalStatus] !== order[b.approvalStatus]) {
      return order[a.approvalStatus] - order[b.approvalStatus];
    }
    return (b.joinedAt || '').localeCompare(a.joinedAt || '');
  });

  const filteredProviders = sortedProviders.filter((p) => {
    if (providerFilter === 'pending') return p.approvalStatus === 'pending';
    if (providerFilter === 'approved') return p.approvalStatus === 'approved' && p.subscriptionStatus === 'active';
    if (providerFilter === 'expired_rejected') {
      return p.approvalStatus === 'rejected' || p.subscriptionStatus === 'expired';
    }
    return true;
  });

  const handleAction = async (fn: () => Promise<void>, okText: string) => {
    setErrorMsg('');
    setMessage('');
    setBusy(true);
    try {
      await fn();
      setMessage(okText);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Cloud & Integrations Status Banner */}
      <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 text-sm">
          <p className="font-display font-semibold text-base text-[#181A1B]">
            Live Services Status
          </p>
          <p className="text-xs text-[#5E6266]">
            Cloud Database:{' '}
            <strong className={cloudSeeded ? 'text-[#1B5E3F]' : 'text-[#B45309]'}>
              {cloudSeeded ? 'Firestore Connected & Seeded' : 'Connected (Sample data not loaded yet)'}
            </strong>{' '}
            · Payments:{' '}
            <strong>
              {integrationStatus.payments.activeGateway === 'demo'
                ? 'Sandbox Demo (set PayFast/Yoco in Secrets)'
                : integrationStatus.payments.activeGateway.toUpperCase()}
            </strong>{' '}
            · SMS:{' '}
            <strong>
              {integrationStatus.sms.activeSmsProvider === 'demo'
                ? 'Demo OTP (set Twilio/Clickatell in Secrets)'
                : integrationStatus.sms.activeSmsProvider.toUpperCase()}
            </strong>
          </p>
        </div>

        {!cloudSeeded && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              handleAction(onSeedCloud, '19 sample Postmasburg providers saved to Firestore!')
            }
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1B5E3F] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer shrink-0"
          >
            <CloudUpload size={17} />
            <span>Load 19 Sample Businesses into Cloud</span>
          </button>
        )}
      </section>

      {/* Admin Header & Business Numbers */}
      <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 md:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#5E6266]">8420 Pages Town Administration</p>
            <h1 className="font-display text-2xl md:text-3xl font-bold text-[#181A1B]">
              Directory &amp; Trust Panel
            </h1>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              handleAction(onResetDemoData, 'Sample Postmasburg data restored in Cloud Firestore.')
            }
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D4D0C5] hover:border-[#181A1B] text-sm font-medium inline-flex items-center gap-2 cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw size={15} />
            <span>Reset Cloud Sample Data</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-4 border-t border-[#F0EEE8]">
          <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
            <span className="text-xs text-[#5E6266] block">Live listings</span>
            <span className="font-display text-2xl font-bold text-[#1B5E3F] tabular-nums">
              {liveProviders.length}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-[#FEF9EC] border border-[#F5E0A3]">
            <span className="text-xs text-[#78350F] block">Waiting approval</span>
            <span className="font-display text-2xl font-bold text-[#B45309] tabular-nums">
              {pendingProviders.length}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
            <span className="text-xs text-[#5E6266] block">Total site views</span>
            <span className="font-display text-2xl font-bold text-[#181A1B] tabular-nums">
              {totalSiteViews.toLocaleString()}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
            <span className="text-xs text-[#5E6266] block">Monthly billing</span>
            <span className="font-display text-2xl font-bold text-[#181A1B] tabular-nums">
              R{monthlyRevenue.toLocaleString()}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
            <span className="text-xs text-[#5E6266] block">Confirmed jobs</span>
            <span className="font-display text-2xl font-bold text-[#181A1B] tabular-nums">
              {completedJobsCount}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
            <span className="text-xs text-[#5E6266] block">Open reports</span>
            <span className="font-display text-2xl font-bold text-[#B91C1C] tabular-nums">
              {openReports.length}
            </span>
          </div>
        </div>
      </section>

      {pendingProviders.length > 0 && (
        <div className="p-4 rounded-2xl bg-[#FEF9EC] border border-[#F5E0A3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-[#78350F]">
              {pendingProviders.length}{' '}
              {pendingProviders.length === 1 ? 'business is' : 'businesses are'} waiting for your
              approval
            </p>
            <p className="text-xs text-[#78350F] mt-0.5">
              Pending businesses appear right at the top below. Inspect their details and click
              Approve to publish them.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setTab('approvals');
              setProviderFilter('pending');
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#B45309] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            Show Pending Only ({pendingProviders.length})
          </button>
        </div>
      )}

      {/* Admin Tabs */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-[#EFECE6] rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setTab('approvals')}
          className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium cursor-pointer whitespace-nowrap ${
            tab === 'approvals' ? 'bg-white text-[#181A1B] shadow-xs' : 'text-[#5E6266]'
          }`}
        >
          Providers ({state.providers.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('products')}
          className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium cursor-pointer whitespace-nowrap ${
            tab === 'products' ? 'bg-white text-[#181A1B] shadow-xs' : 'text-[#5E6266]'
          }`}
        >
          Products ({state.products.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('categories')}
          className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium cursor-pointer whitespace-nowrap ${
            tab === 'categories' ? 'bg-white text-[#181A1B] shadow-xs' : 'text-[#5E6266]'
          }`}
        >
          Categories ({state.categories.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('reports')}
          className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium cursor-pointer whitespace-nowrap ${
            tab === 'reports' ? 'bg-white text-[#181A1B] shadow-xs' : 'text-[#5E6266]'
          }`}
        >
          Reports ({openReports.length} open)
        </button>
        <button
          type="button"
          onClick={() => setTab('leads')}
          className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium cursor-pointer whitespace-nowrap ${
            tab === 'leads' ? 'bg-white text-[#181A1B] shadow-xs' : 'text-[#5E6266]'
          }`}
        >
          Town Requests ({state.openTownRequests.length})
        </button>
      </div>

      {message && (
        <div className="p-3.5 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] text-sm font-medium text-[#1B5E3F]">
          {message}
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
          {errorMsg}
        </div>
      )}

      {/* TAB 1: PROVIDER APPROVALS & SUBSCRIPTIONS */}
      {tab === 'approvals' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: `All Businesses (${state.providers.length})` },
                { id: 'pending', label: `Needs Approval (${pendingProviders.length})` },
                { id: 'approved', label: `Live (${liveProviders.length})` },
                { id: 'expired_rejected', label: `Expired / Rejected (${expiredCount})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setProviderFilter(f.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  providerFilter === f.id
                    ? 'bg-[#181A1B] text-white'
                    : 'bg-white border border-[#E5E3DC] text-[#42464A]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredProviders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E5E3DC] p-6 text-sm text-[#5E6266]">
              No businesses match this filter right now.
            </div>
          ) : (
            filteredProviders.map((p: ProviderProfile) => {
            const comp = evaluateProfileCompleteness(p);
            const isExpanded = expandedId === p.id;
            const live = isProviderLive(p);

            return (
              <article
                key={p.id}
                className={`bg-white rounded-2xl border p-5 space-y-4 ${
                  p.approvalStatus === 'pending' ? 'border-[#D97706] bg-[#FFFDF7]' : 'border-[#E5E3DC]'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <ProviderAvatar src={p.profilePhoto} name={p.businessName} />
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#5E6266]">
                        <span className="font-semibold text-[#181A1B]">{p.category}</span>
                        <span>·</span>
                        <span className="tabular-nums">Profile {comp.percent}%</span>
                        <span>·</span>
                        <span>{p.phoneVerified ? 'Phone verified' : 'Phone unverified'}</span>
                        <span>·</span>
                        <span
                          className={
                            p.subscriptionStatus === 'active'
                              ? 'text-[#1B5E3F] font-semibold'
                              : 'text-[#B91C1C] font-semibold'
                          }
                        >
                          Sub: {p.subscriptionStatus}
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#181A1B] mt-0.5">
                        {p.businessName}
                      </h3>
                      <p className="text-sm text-[#42464A]">
                        {p.ownerName} · <span className="font-mono">{p.phone}</span> ·{' '}
                        {p.qualifications || 'No qualifications entered'}
                      </p>
                      <p className="text-xs mt-1">
                        Approval status:{' '}
                        <strong
                          className={
                            p.approvalStatus === 'approved'
                              ? 'text-[#1B5E3F]'
                              : p.approvalStatus === 'pending'
                              ? 'text-[#B45309]'
                              : 'text-[#B91C1C]'
                          }
                        >
                          {p.approvalStatus.toUpperCase()}
                        </strong>{' '}
                        · {live ? 'Visible in search' : 'Hidden from search'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : p.id)}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D4D0C5] text-xs font-semibold cursor-pointer"
                    >
                      {isExpanded ? 'Hide details' : 'Inspect profile'}
                    </button>

                    {p.approvalStatus !== 'approved' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleAction(
                            () => onApproveProvider(p.id, 'approved'),
                            `${p.businessName} approved!`
                          )
                        }
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1B5E3F] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 size={15} />
                        <span>Approve</span>
                      </button>
                    )}

                    {p.approvalStatus !== 'rejected' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleAction(
                            () =>
                              onApproveProvider(
                                p.id,
                                'rejected',
                                rejectDrafts[p.id] || 'Did not meet verification check'
                              ),
                            `${p.businessName} rejected.`
                          )
                        }
                        className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#FECACA] text-[#B91C1C] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <XCircle size={15} />
                        <span>Reject</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleAction(
                          () =>
                            onToggleSubscription(
                              p.id,
                              p.subscriptionStatus === 'active' ? 'expire' : 'activate'
                            ),
                          `Updated subscription for ${p.businessName}.`
                        )
                      }
                      className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D4D0C5] text-xs font-medium cursor-pointer"
                    >
                      {p.subscriptionStatus === 'active' ? 'Mark sub expired' : 'Activate sub'}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="pt-4 border-t border-[#F0EEE8] space-y-4 text-sm">
                    <p className="text-[#42464A]">{p.description}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {p.workPhotos.map((wp) => (
                        <WorkPhotoTile key={wp.id} url={wp.url} caption={wp.caption} />
                      ))}
                    </div>
                    {p.approvalStatus !== 'rejected' && (
                      <input
                        type="text"
                        value={rejectDrafts[p.id] || ''}
                        onChange={(e) =>
                          setRejectDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                        placeholder="Optional rejection reason..."
                        className="w-full min-h-[40px] px-3 rounded-xl border border-[#D4D0C5] text-xs"
                      />
                    )}
                  </div>
                )}
              </article>
            );
          })
          )}
        </div>
      )}

      {/* TAB 1B: BUY & SELL PRODUCTS MODERATION */}
      {tab === 'products' && (
        <div className="space-y-4">
          {state.products.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E5E3DC] p-6 text-sm text-[#5E6266]">
              No products listed yet.
            </div>
          ) : (
            state.products.map((prod: MarketplaceProduct) => (
              <article
                key={prod.id}
                className="bg-white rounded-2xl border border-[#E5E3DC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {prod.photos[0] && (
                    <img
                      src={prod.photos[0]}
                      alt={prod.title}
                      className="w-20 h-16 rounded-xl object-cover shrink-0 border border-[#E5E3DC]"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs text-[#5E6266]">
                      {prod.category} · {prod.area} · {prod.condition} ·{' '}
                      <strong className={prod.status === 'sold' ? 'text-[#B91C1C]' : 'text-[#1B5E3F]'}>
                        {prod.status.toUpperCase()}
                      </strong>
                    </p>
                    <h3 className="font-display font-semibold text-base text-[#181A1B] truncate">
                      {prod.title} — {formatZarPrice(prod.priceZar)}
                    </h3>
                    <p className="text-xs text-[#42464A] truncate">
                      Seller: {prod.sellerName} ({prod.sellerPhone}) · {prod.createdAt}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    handleAction(
                      () => onDeleteProduct(prod.id),
                      `Removed "${prod.title}" from Buy & Sell.`
                    )
                  }
                  className="min-h-[40px] px-4 rounded-xl border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-center"
                >
                  <Trash2 size={14} />
                  <span>Remove Item</span>
                </button>
              </article>
            ))
          )}
        </div>
      )}

      {/* TAB 2: CATEGORIES */}
      {tab === 'categories' && (
        <div className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-5 max-w-2xl">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#181A1B]">
              Manage Postmasburg Categories
            </h2>
            <p className="text-xs text-[#5E6266]">
              Add new trades (such as Welding or Solar) or rename existing ones.
            </p>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="New category name (e.g. Welding & Gates)"
              className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (!newCategory.trim()) return;
                handleAction(async () => {
                  await onAddCategory(newCategory.trim());
                  setNewCategory('');
                }, 'Category added to Firestore.');
              }}
              className="min-h-[44px] px-4 rounded-xl bg-[#1B5E3F] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <FolderPlus size={16} />
              <span>Add</span>
            </button>
          </div>

          <div className="divide-y divide-[#F0EEE8]">
            {state.categories.map((cat) => {
              const count = state.providers.filter((p) => p.category === cat).length;
              const isRenaming = renaming?.oldName === cat;
              return (
                <div
                  key={cat}
                  className="py-3 flex flex-wrap items-center justify-between gap-2"
                >
                  {isRenaming ? (
                    <div className="flex flex-1 items-center gap-2">
                      <input
                        type="text"
                        value={renaming.value}
                        onChange={(e) => setRenaming({ oldName: cat, value: e.target.value })}
                        className="flex-1 min-h-[40px] px-3 rounded-lg border border-[#D4D0C5] text-sm"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleAction(async () => {
                            await onRenameCategory(cat, renaming.value);
                            setRenaming(null);
                          }, 'Category renamed.')
                        }
                        className="min-h-[40px] px-3 rounded-lg bg-[#181A1B] text-white text-xs font-semibold cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenaming(null)}
                        className="min-h-[40px] px-3 rounded-lg border border-[#D4D0C5] text-xs cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <div>
                        <span className="font-medium text-sm text-[#181A1B]">{cat}</span>
                        <span className="text-xs text-[#6B7075] ml-2 tabular-nums">
                          {count} {count === 1 ? 'provider' : 'providers'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setRenaming({ oldName: cat, value: cat })}
                          className="min-h-[38px] px-3 rounded-lg border border-[#D4D0C5] text-xs font-medium cursor-pointer"
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          disabled={count > 0}
                          onClick={() =>
                            handleAction(() => onDeleteCategory(cat), `Removed "${cat}".`)
                          }
                          title={count > 0 ? 'Move providers first' : 'Remove unused category'}
                          className="min-h-[38px] px-3 rounded-lg border border-[#D4D0C5] disabled:opacity-40 text-xs text-[#B91C1C] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 size={14} />
                          <span>Remove</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: REPORTS */}
      {tab === 'reports' && (
        <div className="space-y-4">
          {state.reports.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E5E3DC] p-8 text-center text-sm text-[#5E6266]">
              No review reports right now.
            </div>
          ) : (
            state.reports.map((rep) => (
              <article
                key={rep.id}
                className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm">
                    <ShieldAlert
                      size={18}
                      className={rep.status === 'open' ? 'text-[#B91C1C]' : 'text-[#1B5E3F]'}
                    />
                    <span className="font-semibold text-[#181A1B]">
                      Report on {rep.providerName}
                    </span>
                    <span className="text-xs text-[#5E6266] tabular-nums">· {rep.createdAt}</span>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      rep.status === 'open' ? 'text-[#B91C1C]' : 'text-[#1B5E3F]'
                    }`}
                  >
                    {rep.status === 'open'
                      ? 'Needs review'
                      : rep.status === 'action_taken'
                      ? 'Review hidden'
                      : 'Dismissed'}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] text-sm">
                  <p className="text-xs text-[#5E6266]">
                    Review by <strong>{rep.reviewAuthor}</strong>:
                  </p>
                  <p className="mt-1 text-[#181A1B]">“{rep.reviewComment}”</p>
                </div>

                <p className="text-sm text-[#42464A]">
                  <strong>Reported by {rep.reporterName} ({rep.reporterRole}):</strong> {rep.reason}
                </p>

                {rep.status === 'open' && (
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleAction(
                          () => onHandleReport(rep.id, rep.reviewId, 'dismiss'),
                          'Report dismissed — review remains public.'
                        )
                      }
                      className="min-h-[42px] px-4 py-2 rounded-xl border border-[#D4D0C5] text-xs font-semibold cursor-pointer"
                    >
                      Keep review &amp; dismiss report
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleAction(
                          () => onHandleReport(rep.id, rep.reviewId, 'hide_review'),
                          'Abusive review hidden from public listing.'
                        )
                      }
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#B91C1C] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <EyeOff size={15} />
                      <span>Hide review</span>
                    </button>
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      )}

      {/* TAB 4: OPEN TOWN REQUESTS */}
      {tab === 'leads' && (
        <div className="space-y-3">
          {state.openTownRequests.map((tr) => (
            <div key={tr.id} className="bg-white rounded-2xl border border-[#E5E3DC] p-5">
              <p className="text-xs text-[#5E6266] tabular-nums">
                {tr.createdAt} · {tr.customerName} ({tr.customerArea}) · Suggested category:{' '}
                {tr.categoryHint}
              </p>
              <p className="font-semibold text-base text-[#181A1B] mt-1">“{tr.searchQuery}”</p>
              <p className="text-sm text-[#42464A] mt-1">{tr.details}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
