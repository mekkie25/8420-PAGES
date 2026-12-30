import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowUpDown,
  Ban,
  Banknote,
  Bell,
  Building2,
  CheckCircle2,
  Clock,
  CloudUpload,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  Flag,
  FolderPlus,
  LayoutDashboard,
  LogIn,
  Mail,
  MapPin,
  Palette,
  Phone,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  ShoppingBag,
  Siren,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  AdminTelemetryPayload,
  BanAppeal,
  ColorSchemeId,
  IntegrationStatus,
  ListingFlag,
  MarketplaceProduct,
  MarketplaceState,
  ProviderProfile,
} from '../types';
import { COLOR_SCHEMES, getColorSchemeDefinition } from '../utils/themeSchemes';
import { evaluateProfileCompleteness, isProviderLive } from '../utils/profileCompleteness';
import { ProviderAvatar, WorkPhotoTile } from './PortfolioVisual';
import { formatZarPrice } from './ProductsMarketplace';
import { FLAG_REASON_LABELS } from './FlagListingModal';
import {
  CategoryDistributionBars,
  DailySeriesRow,
  MultiSeriesTrendChart,
} from './OwnerAnalyticsCharts';
import { WaveLoader } from './WaveLoader';
import {
  getSmartProductScore,
  getSmartProviderMatchScore,
  getSmartTextMatchScore,
} from '../utils/smartSearch';

interface AdminPanelProps {
  state: MarketplaceState;
  isAdmin: boolean;
  isSignedIn: boolean;
  cloudSeeded: boolean;
  integrationStatus: IntegrationStatus;
  telemetry: AdminTelemetryPayload | null;
  telemetryLoading: boolean;
  telemetryError: string;
  onRefreshTelemetry: () => Promise<void>;
  onResolveCrash: (crashId: string) => Promise<void>;
  onClearCrashes: (onlyResolved: boolean) => Promise<void>;
  onSignIn: () => Promise<void>;
  onSeedCloud: () => Promise<void>;
  onApproveProvider: (
    providerId: string,
    status: 'approved' | 'rejected',
    reason?: string
  ) => Promise<void>;
  onToggleSubscription: (providerId: string, action: 'activate' | 'expire') => Promise<void>;
  onRecordManualPayment: (provider: ProviderProfile, amountZar: number) => Promise<void>;
  onUpdateMonthlyPrice: (newPriceZar: number) => Promise<void>;
  onAddCategory: (name: string) => Promise<void>;
  onSyncDefaultCategories: () => Promise<number>;
  onRenameCategory: (oldName: string, newName: string) => Promise<void>;
  onDeleteCategory: (name: string) => Promise<void>;
  onHandleReport: (
    reportId: string,
    reviewId: string,
    action: 'dismiss' | 'hide_review'
  ) => Promise<void>;
  onHandleListingFlag: (
    flag: ListingFlag,
    action: 'dismiss' | 'suspend_provider' | 'remove_product',
    note?: string
  ) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onDeleteProvider?: (provider: ProviderProfile, reason: string) => Promise<void>;
  onBanUser?: (payload: {
    targetUid: string;
    targetEmail?: string;
    targetPhone?: string;
    targetIdNumberHash?: string;
    targetBusinessName?: string;
    reason: string;
  }) => Promise<void>;
  onResolveBanAppeal?: (
    appeal: BanAppeal,
    decision: 'reinstated' | 'rejected',
    adminNote?: string
  ) => Promise<void>;
  onResetDemoData: () => Promise<void>;
  autoApproveListings?: boolean;
  autoApproveUpdatedAt?: string;
  onToggleAutoApprove?: (enabled: boolean) => Promise<void>;
  activeColorSchemeId?: ColorSchemeId;
  onUpdateColorScheme?: (schemeId: ColorSchemeId) => Promise<void>;
  emergencyNumbersVerifiedAt?: string;
  onMarkEmergencyNumbersVerified?: () => Promise<void>;
  onOpenEmergencyDirectory?: () => void;
}

type AdminSection =
  | 'overview'
  | 'appearance'
  | 'flags'
  | 'revenue'
  | 'users'
  | 'directory'
  | 'system'
  | 'categories';

const SECTION_META: Array<{ id: AdminSection; label: string; shortLabel: string }> = [
  { id: 'overview', label: 'Overview & Pulse', shortLabel: 'Overview' },
  { id: 'appearance', label: 'Appearance & Colors', shortLabel: 'Colors' },
  { id: 'flags', label: 'Flags & Trust', shortLabel: 'Flags' },
  { id: 'revenue', label: 'Revenue & Billing', shortLabel: 'Revenue' },
  { id: 'users', label: 'Users & Signups', shortLabel: 'Users' },
  { id: 'directory', label: 'Directory & Items', shortLabel: 'Directory' },
  { id: 'system', label: 'Backend & Crashes', shortLabel: 'System' },
  { id: 'categories', label: 'Categories & Leads', shortLabel: 'Categories' },
];

function formatUptime(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

function daysUntilDate(dateStr: string): number | null {
  if (!dateStr) return null;
  const targetMs = Date.parse(dateStr);
  if (Number.isNaN(targetMs)) return null;
  const todayMs = Date.parse(new Date().toISOString().slice(0, 10));
  return Math.round((targetMs - todayMs) / (24 * 60 * 60 * 1000));
}

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join(
    '\n'
  );
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  state,
  isAdmin,
  isSignedIn,
  cloudSeeded,
  integrationStatus,
  telemetry,
  telemetryLoading,
  telemetryError,
  onRefreshTelemetry,
  onResolveCrash,
  onClearCrashes,
  onSignIn,
  onSeedCloud,
  onApproveProvider,
  onToggleSubscription,
  onRecordManualPayment,
  onUpdateMonthlyPrice,
  onAddCategory,
  onSyncDefaultCategories,
  onRenameCategory,
  onDeleteCategory,
  onHandleReport,
  onHandleListingFlag,
  onDeleteProduct,
  onDeleteProvider,
  onBanUser,
  onResolveBanAppeal,
  onResetDemoData,
  autoApproveListings = false,
  autoApproveUpdatedAt = '',
  onToggleAutoApprove,
  activeColorSchemeId = 'classic-green',
  onUpdateColorScheme,
  emergencyNumbersVerifiedAt = '',
  onMarkEmergencyNumbersVerified,
  onOpenEmergencyDirectory,
}) => {
  const [section, setSection] = useState<AdminSection>('overview');
  const [previewSchemeId, setPreviewSchemeId] = useState<ColorSchemeId>(activeColorSchemeId);
  const [directorySubTab, setDirectorySubTab] = useState<'services' | 'products'>('services');
  const [providerFilter, setProviderFilter] = useState<
    'all' | 'pending' | 'approved' | 'expired' | 'rejected'
  >('all');
  const [serviceSort, setServiceSort] = useState<
    'priority' | 'newest' | 'oldest' | 'name_asc' | 'name_desc'
  >('priority');
  const [productSort, setProductSort] = useState<
    'newest' | 'oldest' | 'name_asc' | 'name_desc'
  >('newest');
  const [inspectProviderId, setInspectProviderId] = useState<string | null>(null);
  const [confirmApprovalAction, setConfirmApprovalAction] = useState<{
    type: 'approve' | 'reject';
    provider: ProviderProfile;
    reason: string;
  } | null>(null);
  const [directorySearch, setDirectorySearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [flagFilter, setFlagFilter] = useState<'all' | 'open' | 'resolved'>('open');
  const [userSearch, setUserSearch] = useState('');
  const [flagNotes, setFlagNotes] = useState<Record<string, string>>({});
  const [appealNotes, setAppealNotes] = useState<Record<string, string>>({});
  const [priceDraft, setPriceDraft] = useState(String(state.subscriptionMonthlyPriceZar));
  const [newCategory, setNewCategory] = useState('');
  const [renaming, setRenaming] = useState<{ oldName: string; value: string } | null>(null);
  const [rejectDrafts, setRejectDrafts] = useState<Record<string, string>>({});
  const [expandedCrashId, setExpandedCrashId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Admin 5-digit safety delete business modal
  const [deleteTargetProvider, setDeleteTargetProvider] = useState<ProviderProfile | null>(null);
  const [deleteSafetyCode, setDeleteSafetyCode] = useState('');
  const [deleteSafetyInput, setDeleteSafetyInput] = useState('');
  const [deleteReasonInput, setDeleteReasonInput] = useState('');
  const [deleteModalError, setDeleteModalError] = useState('');

  // Admin ban account modal
  const [banTarget, setBanTarget] = useState<{
    targetUid: string;
    targetEmail?: string;
    targetPhone?: string;
    targetIdNumberHash?: string;
    targetBusinessName?: string;
    label: string;
  } | null>(null);
  const [banReasonInput, setBanReasonInput] = useState('');
  const [banModalError, setBanModalError] = useState('');

  const liveProviders = useMemo(
    () => state.providers.filter((p) => isProviderLive(p)),
    [state.providers]
  );
  const pendingProviders = useMemo(
    () => state.providers.filter((p) => p.approvalStatus === 'pending'),
    [state.providers]
  );
  const activePaidProviders = useMemo(
    () => state.providers.filter((p) => p.subscriptionStatus === 'active'),
    [state.providers]
  );
  const expiredProviders = useMemo(
    () => state.providers.filter((p) => p.subscriptionStatus === 'expired'),
    [state.providers]
  );
  const rejectedProviders = useMemo(
    () => state.providers.filter((p) => p.approvalStatus === 'rejected'),
    [state.providers]
  );

  const openListingFlags = useMemo(
    () => state.listingFlags.filter((f) => f.status === 'open'),
    [state.listingFlags]
  );
  const openReviewReports = useMemo(
    () => state.reports.filter((r) => r.status === 'open'),
    [state.reports]
  );
  const openBanAppeals = useMemo(
    () => (state.banAppeals || []).filter((a) => a.status === 'open'),
    [state.banAppeals]
  );
  const activeBans = useMemo(
    () => (state.bans || []).filter((b) => b.status === 'active'),
    [state.bans]
  );
  const totalOpenModeration =
    openListingFlags.length + openReviewReports.length + openBanAppeals.length;

  const monthlyRecurringRevenue =
    activePaidProviders.length * state.subscriptionMonthlyPriceZar;
  const totalCollectedPayments = useMemo(
    () =>
      state.payments
        .filter((p) => p.status === 'completed')
        .reduce((sum, p) => sum + p.amountZar, 0),
    [state.payments]
  );
  const totalSiteViews = useMemo(
    () => state.providers.reduce((sum, p) => sum + (p.profileViews || 0), 0),
    [state.providers]
  );

  const todayStr = new Date().toISOString().slice(0, 10);
  const signupsToday = useMemo(
    () => state.users.filter((u) => u.createdAt === todayStr).length,
    [state.users, todayStr]
  );
  const listingsToday = useMemo(() => {
    const provToday = state.providers.filter((p) => p.joinedAt === todayStr).length;
    const prodToday = state.products.filter((p) => p.createdAt === todayStr).length;
    return provToday + prodToday;
  }, [state.providers, state.products, todayStr]);

  // Build 14-day combined analytics series
  const dailySeriesRows: DailySeriesRow[] = useMemo(() => {
    const trafficMap = new Map((telemetry?.traffic || []).map((t) => [t.date, t]));
    const rows: DailySeriesRow[] = [];
    for (let i = 13; i >= 0; i -= 1) {
      const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const t = trafficMap.get(date);
      const signups = state.users.filter((u) => u.createdAt === date).length;
      const listings =
        state.providers.filter((p) => p.joinedAt === date).length +
        state.products.filter((p) => p.createdAt === date).length;
      const bookings = state.requests.filter((r) => r.createdAt === date).length;
      rows.push({
        date,
        label: date.slice(5),
        visits: t?.visits || 0,
        uniqueVisitors: t?.uniqueVisitors || 0,
        signups,
        listings,
        bookings,
      });
    }
    return rows;
  }, [telemetry, state.users, state.providers, state.products, state.requests]);

  const avgListingsPerDay = useMemo(() => {
    const sum = dailySeriesRows.reduce((acc, r) => acc + r.listings, 0);
    return (sum / Math.max(1, dailySeriesRows.length)).toFixed(1);
  }, [dailySeriesRows]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { category: string; providersCount: number; requestsCount: number; viewsCount: number }
    >();
    const provCatMap = new Map<string, string>();
    for (const p of state.providers) {
      provCatMap.set(p.id, p.category);
      const entry = map.get(p.category) || {
        category: p.category,
        providersCount: 0,
        requestsCount: 0,
        viewsCount: 0,
      };
      entry.providersCount += 1;
      entry.viewsCount += p.profileViews || 0;
      map.set(p.category, entry);
    }
    for (const req of state.requests) {
      const cat = provCatMap.get(req.providerId);
      if (!cat) continue;
      const entry = map.get(cat);
      if (entry) entry.requestsCount += 1;
    }
    return Array.from(map.values()).sort((a, b) => b.viewsCount - a.viewsCount);
  }, [state.providers, state.requests]);

  const topViewedProviders = useMemo(
    () =>
      [...state.providers]
        .sort((a, b) => (b.profileViews || 0) - (a.profileViews || 0))
        .slice(0, 6),
    [state.providers]
  );

  const renewalSchedule = useMemo(() => {
    return [...state.providers]
      .filter((p) => p.approvalStatus === 'approved')
      .map((p) => ({
        provider: p,
        daysRemaining: daysUntilDate(p.subscriptionEndsAt),
      }))
      .sort((a, b) => {
        const da = a.daysRemaining ?? 9999;
        const db = b.daysRemaining ?? 9999;
        return da - db;
      });
  }, [state.providers]);

  const upcomingRenewalsCount = useMemo(
    () =>
      renewalSchedule.filter(
        (r) => r.daysRemaining !== null && r.daysRemaining <= 14
      ).length,
    [renewalSchedule]
  );

  const openFlagsByTargetId = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of openListingFlags) {
      counts.set(f.targetId, (counts.get(f.targetId) || 0) + 1);
    }
    return counts;
  }, [openListingFlags]);

  const sortedProviders = useMemo(() => {
    return [...state.providers].sort((a, b) => {
      if (serviceSort === 'newest') {
        return (b.joinedAt || '').localeCompare(a.joinedAt || '') || a.businessName.localeCompare(b.businessName);
      }
      if (serviceSort === 'oldest') {
        return (a.joinedAt || '').localeCompare(b.joinedAt || '') || a.businessName.localeCompare(b.businessName);
      }
      if (serviceSort === 'name_asc') {
        return a.businessName.localeCompare(b.businessName);
      }
      if (serviceSort === 'name_desc') {
        return b.businessName.localeCompare(a.businessName);
      }
      // Default 'priority'
      const flagsA = openFlagsByTargetId.get(a.id) || 0;
      const flagsB = openFlagsByTargetId.get(b.id) || 0;
      if (flagsB !== flagsA) return flagsB - flagsA;
      const order = { pending: 0, rejected: 1, approved: 2 };
      if (order[a.approvalStatus] !== order[b.approvalStatus]) {
        return order[a.approvalStatus] - order[b.approvalStatus];
      }
      return (b.joinedAt || '').localeCompare(a.joinedAt || '');
    });
  }, [state.providers, openFlagsByTargetId, serviceSort]);

  const filteredProviders = useMemo(() => {
    const q = directorySearch.trim();
    return sortedProviders
      .map((p) => {
        if (providerFilter === 'pending' && p.approvalStatus !== 'pending') {
          return { p, score: -1 };
        }
        if (
          providerFilter === 'approved' &&
          !(p.approvalStatus === 'approved' && p.subscriptionStatus === 'active')
        ) {
          return { p, score: -1 };
        }
        if (providerFilter === 'expired' && p.subscriptionStatus !== 'expired') {
          return { p, score: -1 };
        }
        if (providerFilter === 'rejected' && p.approvalStatus !== 'rejected') {
          return { p, score: -1 };
        }
        if (!q) return { p, score: 1 };
        const score = getSmartProviderMatchScore(p, q, state.reviews, state.categories);
        return { p, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => (q && serviceSort === 'priority' ? b.score - a.score : 0))
      .map((item) => item.p);
  }, [sortedProviders, providerFilter, directorySearch, serviceSort, state.reviews, state.categories]);

  const inspectedProvider = useMemo(
    () => (inspectProviderId ? state.providers.find((p) => p.id === inspectProviderId) || null : null),
    [inspectProviderId, state.providers]
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim();
    return [...state.products]
      .map((prod) => ({
        prod,
        score: q ? getSmartProductScore(prod, q) : 1,
      }))
      .filter((item) => item.score > 0)
      .sort((a, b) => {
        if (q && b.score !== a.score) return b.score - a.score;
        if (productSort === 'oldest') {
          return a.prod.createdAt.localeCompare(b.prod.createdAt) || a.prod.title.localeCompare(b.prod.title);
        }
        if (productSort === 'name_asc') {
          return a.prod.title.localeCompare(b.prod.title);
        }
        if (productSort === 'name_desc') {
          return b.prod.title.localeCompare(a.prod.title);
        }
        const fa = openFlagsByTargetId.get(a.prod.id) || 0;
        const fb = openFlagsByTargetId.get(b.prod.id) || 0;
        if (fb !== fa) return fb - fa;
        return b.prod.createdAt.localeCompare(a.prod.createdAt);
      })
      .map((item) => item.prod);
  }, [state.products, productSearch, productSort, openFlagsByTargetId]);

  const filteredFlags = useMemo(() => {
    return state.listingFlags.filter((f) => {
      if (flagFilter === 'open') return f.status === 'open';
      if (flagFilter === 'resolved') return f.status !== 'open';
      return true;
    });
  }, [state.listingFlags, flagFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim();
    return [...state.users]
      .map((u) => ({
        u,
        score: q ? getSmartTextMatchScore([u.displayName, u.area, u.uid], q) : 1,
      }))
      .filter((item) => item.score > 0)
      .sort((a, b) => {
        if (q && b.score !== a.score) return b.score - a.score;
        return b.u.createdAt.localeCompare(a.u.createdAt);
      })
      .map((item) => item.u);
  }, [state.users, userSearch]);

  if (!isSignedIn || !isAdmin) {
    return (
      <div className="bg-white rounded-2xl border border-[#E5E3DC] p-8 max-w-xl mx-auto text-center space-y-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#1B5E3F]">
          Website Owner Command Center
        </p>
        <h1 className="font-display text-2xl font-bold text-[#181A1B]">
          {isSignedIn ? 'Owner account required' : 'Sign in as Website Owner'}
        </h1>
        <p className="text-sm text-[#42464A] leading-relaxed">
          {!isSignedIn
            ? 'This private portal is reserved for the authorized Website Owner to monitor traffic, payments, signups, flagged listings, and system health.'
            : 'You are currently signed in with a regular customer or business account. Switch to the authorized Website Owner account to open the Owner Portal.'}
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

  const health = telemetry?.health;
  const crashes = telemetry?.crashes || [];
  const unresolvedCrashes = crashes.filter((c) => !c.resolved);
  const activeSectionMeta = SECTION_META.find((s) => s.id === section) || SECTION_META[0];

  const navIcon = (id: AdminSection) => {
    switch (id) {
      case 'overview':
        return <LayoutDashboard size={16} />;
      case 'appearance':
        return <Palette size={16} />;
      case 'flags':
        return <Flag size={16} />;
      case 'revenue':
        return <Banknote size={16} />;
      case 'users':
        return <Users size={16} />;
      case 'directory':
        return <Building2 size={16} />;
      case 'system':
        return <Server size={16} />;
      case 'categories':
        return <FolderPlus size={16} />;
    }
  };

  const navBadgeCount = (id: AdminSection): number => {
    if (id === 'flags') return totalOpenModeration;
    if (id === 'directory') return pendingProviders.length;
    if (id === 'system') return unresolvedCrashes.length;
    if (id === 'revenue') return upcomingRenewalsCount;
    return 0;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6 items-start">
      {/* LEFT COMMAND RAIL */}
      <aside className="bg-white rounded-2xl border border-[#E5E3DC] p-3 lg:sticky lg:top-6 space-y-3">
        <div className="px-2.5 py-2 border-b border-[#F0EEE8] hidden lg:block">
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#6B7075]">
            Owner Console
          </p>
          <p className="font-display text-base font-bold text-[#181A1B] mt-0.5">
            8420 Pages Control
          </p>
          <div className="mt-2 flex items-center gap-2 text-xs font-mono">
            <span
              className={`w-2 h-2 rounded-full ${
                health?.serverConnected ? 'bg-[#16A34A] animate-pulse' : 'bg-[#D97706]'
              }`}
            />
            <span className="text-[#42464A]">
              {health?.serverConnected ? 'Backend Connected' : 'Checking Backend...'}
            </span>
          </div>
        </div>

        <nav
          aria-label="Owner Portal sections"
          className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0"
        >
          {SECTION_META.map((item) => {
            const active = section === item.id;
            const badge = navBadgeCount(item.id);
            const isAlert =
              (item.id === 'flags' || item.id === 'system') && badge > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`min-h-[42px] px-3 py-2 rounded-xl text-xs sm:text-sm font-medium flex items-center justify-between gap-2.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#181A1B] text-white'
                    : 'text-[#42464A] hover:bg-[#FAF9F6] hover:text-[#181A1B]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  {navIcon(item.id)}
                  <span className="hidden lg:inline">{item.label}</span>
                  <span className="lg:hidden">{item.shortLabel}</span>
                </span>
                {badge > 0 && (
                  <span
                    className={`font-mono tabular-nums text-[11px] font-bold px-1.5 py-0.5 rounded-md ${
                      active
                        ? isAlert
                          ? 'bg-[#DC2626] text-white'
                          : 'bg-white/20 text-white'
                        : isAlert
                        ? 'bg-[#FEF2F2] text-[#DC2626]'
                        : 'bg-[#EFECE6] text-[#181A1B]'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:block pt-3 border-t border-[#F0EEE8] px-2 space-y-2">
          {!cloudSeeded && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                handleAction(onSeedCloud, 'Sample Postmasburg businesses saved to Firestore.')
              }
              className="w-full min-h-[40px] px-3 rounded-xl bg-[#1B5E3F] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <CloudUpload size={14} />
              <span>Seed Cloud Data</span>
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              handleAction(onResetDemoData, 'Sample Postmasburg data restored in Cloud Firestore.')
            }
            className="w-full min-h-[38px] px-3 rounded-xl border border-[#D4D0C5] hover:border-[#181A1B] text-xs font-medium text-[#42464A] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RefreshCw size={13} />
            <span>Reset Cloud Samples</span>
          </button>
        </div>
      </aside>

      {/* MAIN COMMAND VIEWPORT */}
      <div className="space-y-5 min-w-0">
        {/* Top Command Bar */}
        <header className="bg-white rounded-2xl border border-[#E5E3DC] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-mono text-[#6B7075] truncate">
              8420 Pages / Owner Portal / {activeSectionMeta.label}
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#181A1B] mt-0.5">
              {activeSectionMeta.label}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={telemetryLoading}
              onClick={() => onRefreshTelemetry()}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D4D0C5] hover:border-[#181A1B] text-xs font-semibold text-[#181A1B] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw size={14} className={telemetryLoading ? 'animate-spin' : ''} />
              <span>{telemetryLoading ? 'Refreshing...' : 'Refresh Live Stats'}</span>
            </button>
            {!cloudSeeded && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  handleAction(onSeedCloud, 'Sample businesses loaded into Cloud Firestore.')
                }
                className="lg:hidden min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1B5E3F] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <CloudUpload size={14} />
                <span>Seed Cloud</span>
              </button>
            )}
          </div>
        </header>

        {message && (
          <div className="p-3.5 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] text-sm font-medium text-[#1B5E3F]">
            {message}
          </div>
        )}
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C] flex items-start gap-2.5">
            <AlertTriangle size={17} className="text-[#DC2626] shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
        {telemetryError && (
          <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#7F1D1D] flex items-start gap-2">
            <AlertTriangle size={16} className="text-[#DC2626] shrink-0 mt-0.5" />
            <span>Live server telemetry note: {telemetryError}</span>
          </div>
        )}
        {telemetryLoading && (
          <div className="bg-white rounded-2xl border border-[#E5E3DC] px-4 py-2">
            <WaveLoader size="sm" label="Refreshing live telemetry..." />
          </div>
        )}

        {/* ============================================================== */}
        {/* 1. OVERVIEW & PULSE                                            */}
        {/* ============================================================== */}
        {section === 'overview' && (
          <div className="space-y-6">
            {/* KPI Matrix */}
            <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4 space-y-1">
                <p className="text-[11px] font-medium text-[#5E6266]">Visitors Today / Avg</p>
                <p className="font-mono text-2xl font-bold text-[#181A1B] tabular-nums">
                  {health?.dailyVisitorsToday ?? 0}
                  <span className="text-sm font-normal text-[#6B7075]">
                    {' '}
                    / {health?.avgVisitorsPerDay ?? 0}
                  </span>
                </p>
                <p className="text-[11px] font-mono tabular-nums text-[#1B5E3F]">
                  {health?.totalVisitsRecorded ?? 0} total visits
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4 space-y-1">
                <p className="text-[11px] font-medium text-[#5E6266]">Monthly Revenue (MRR)</p>
                <p className="font-mono text-2xl font-bold text-[#1B5E3F] tabular-nums">
                  R{monthlyRecurringRevenue.toLocaleString()}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-[#5E6266]">
                  {activePaidProviders.length} active · R{state.subscriptionMonthlyPriceZar}/mo
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4 space-y-1">
                <p className="text-[11px] font-medium text-[#5E6266]">Registered Users</p>
                <p className="font-mono text-2xl font-bold text-[#181A1B] tabular-nums">
                  {state.users.length}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-[#1D4ED8]">
                  +{signupsToday} signed up today
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4 space-y-1">
                <p className="text-[11px] font-medium text-[#5E6266]">Listings &amp; Products</p>
                <p className="font-mono text-2xl font-bold text-[#181A1B] tabular-nums">
                  {liveProviders.length}
                  <span className="text-sm font-normal text-[#6B7075]">
                    {' '}
                    + {state.products.length}
                  </span>
                </p>
                <p className="text-[11px] font-mono tabular-nums text-[#5E6266]">
                  {avgListingsPerDay}/day avg · +{listingsToday} today
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4 space-y-1">
                <p className="text-[11px] font-medium text-[#5E6266]">Flags &amp; Reports</p>
                <p
                  className={`font-mono text-2xl font-bold tabular-nums ${
                    totalOpenModeration > 0 ? 'text-[#DC2626]' : 'text-[#1B5E3F]'
                  }`}
                >
                  {totalOpenModeration}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-[#5E6266]">
                  {openListingFlags.length} listing · {openReviewReports.length} review
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4 space-y-1">
                <p className="text-[11px] font-medium text-[#5E6266]">Backend &amp; Crashes</p>
                <p
                  className={`font-mono text-2xl font-bold tabular-nums ${
                    unresolvedCrashes.length > 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
                  }`}
                >
                  {health?.crashCount ?? 0}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-[#5E6266]">
                  {health?.serverConnected
                    ? `Up ${formatUptime(health.uptimeSeconds)}`
                    : 'Connecting...'}
                </p>
              </div>
            </section>

            {/* Immediate Action Strip */}
            {(pendingProviders.length > 0 ||
              openListingFlags.length > 0 ||
              unresolvedCrashes.length > 0) && (
              <section className="bg-[#FEF2F2] rounded-2xl border border-[#FECACA] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle size={19} className="text-[#DC2626] shrink-0 mt-0.5" />
                  <div className="space-y-0.5 text-sm">
                    <p className="font-bold text-[#7F1D1D]">Owner Attention Required</p>
                    <p className="text-xs text-[#991B1B] font-mono tabular-nums">
                      {pendingProviders.length} business approvals waiting ·{' '}
                      {openListingFlags.length} open legitimacy flags ·{' '}
                      {unresolvedCrashes.length} unresolved crash alerts
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {openListingFlags.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSection('flags')}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#DC2626] text-white text-xs font-semibold cursor-pointer"
                    >
                      Inspect Flags ({openListingFlags.length})
                    </button>
                  )}
                  {pendingProviders.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSection('directory');
                        setDirectorySubTab('services');
                        setProviderFilter('pending');
                        setInspectProviderId(null);
                      }}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#B45309] text-white text-xs font-semibold cursor-pointer"
                    >
                      Review Approvals ({pendingProviders.length})
                    </button>
                  )}
                  {unresolvedCrashes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSection('system')}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#181A1B] text-white text-xs font-semibold cursor-pointer"
                    >
                      View Crashes ({unresolvedCrashes.length})
                    </button>
                  )}
                </div>
              </section>
            )}

            {/* Auto-Approve Listings Policy Switch */}
            <section className="bg-white rounded-2xl border border-[#E5E3DC] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-base font-bold text-[#181A1B]">
                    Auto-Approve New Business Listings
                  </h2>
                  <span
                    className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-bold ${
                      autoApproveListings
                        ? 'bg-[#EEF5F0] text-[#1B5E3F]'
                        : 'bg-[#FEF3C7] text-[#B45309]'
                    }`}
                  >
                    {autoApproveListings ? 'ON · INSTANT APPROVAL' : 'OFF · MANUAL REVIEW (0–3 DAYS)'}
                  </span>
                </div>
                <p className="text-xs text-[#5E6266] max-w-2xl leading-relaxed">
                  When enabled, new phone-verified business profiles go live immediately upon signup
                  (0–3 business days manual queue skipped). Automated{' '}
                  <strong>Restriction Mode</strong> profanity, illegal goods, weapons, adult
                  services, and scam screening remains strictly enforced before approval.
                  {autoApproveUpdatedAt ? ` Last updated: ${autoApproveUpdatedAt.slice(0, 10)}.` : ''}
                </p>
              </div>
              {onToggleAutoApprove && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    handleAction(
                      () => onToggleAutoApprove(!autoApproveListings),
                      !autoApproveListings
                        ? 'Auto-Approve enabled: safe new businesses approve automatically.'
                        : 'Auto-Approve disabled: new businesses require manual review (0–3 business days).'
                    )
                  }
                  className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    autoApproveListings
                      ? 'bg-[#181A1B] hover:bg-[#2C2F31] text-white'
                      : 'bg-[#1B5E3F] hover:bg-[#154A31] text-white'
                  }`}
                >
                  {autoApproveListings ? 'Switch to Manual Approval' : 'Turn Auto-Approve ON'}
                </button>
              )}
            </section>

            {/* 14-Day Traffic, Signups & Listings Chart */}
            <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0EEE8] pb-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#181A1B]">
                    14-Day Growth &amp; Traffic Pulse
                  </h2>
                  <p className="text-xs text-[#5E6266]">
                    Daily site visits, unique visitors, user registrations, and new listings across
                    Postmasburg.
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-[#5E6266]">
                  Total profile views: {totalSiteViews.toLocaleString()}
                </span>
              </div>
              <MultiSeriesTrendChart rows={dailySeriesRows} />
            </section>

            {/* Category Breakdown & Top Viewed Businesses */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4">
                <div className="border-b border-[#F0EEE8] pb-3">
                  <h2 className="font-display text-base font-bold text-[#181A1B]">
                    Category Supply &amp; Demand
                  </h2>
                  <p className="text-xs text-[#5E6266]">
                    Businesses, booking requests, and views per trade category.
                  </p>
                </div>
                <CategoryDistributionBars rows={categoryBreakdown} />
              </section>

              <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4">
                <div className="border-b border-[#F0EEE8] pb-3">
                  <h2 className="font-display text-base font-bold text-[#181A1B]">
                    Most Viewed Local Businesses
                  </h2>
                  <p className="text-xs text-[#5E6266]">
                    Top businesses ranked by profile views and booking activity.
                  </p>
                </div>
                <div className="divide-y divide-[#F0EEE8]">
                  {topViewedProviders.map((p) => (
                    <div
                      key={p.id}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#181A1B] truncate">{p.businessName}</p>
                        <p className="text-[#6B7075] truncate">
                          {p.category} · {p.approvalStatus.toUpperCase()}
                        </p>
                      </div>
                      <div className="font-mono tabular-nums text-right shrink-0">
                        <p className="font-bold text-[#181A1B]">{p.profileViews} views</p>
                        <p className="text-[#5E6266]">{p.requestsReceived} reqs</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* Recurring Owner Reminder: Verify Postmasburg 8420 Emergency Numbers + Quick Appearance Access */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <section className="rounded-2xl border border-[#F5E0A3] bg-[#FEF9EC] p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Siren size={19} className="text-[#DC2626] shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-base font-bold text-[#78350F]">
                          Emergency Numbers Verification Reminder
                        </h2>
                        <span className="px-2 py-0.5 rounded-md bg-white border border-[#F5E0A3] text-[11px] font-mono font-semibold text-[#92400E]">
                          {emergencyNumbersVerifiedAt
                            ? `Checked ${emergencyNumbersVerifiedAt.slice(0, 10)}`
                            : 'Check Recommended'}
                        </span>
                      </div>
                      <p className="text-xs text-[#78350F] leading-relaxed">
                        Monthly safety check: confirm that Tsantsabane Municipality fault lines,
                        SAPS Postmasburg (8420), Postmasburg Hospital / Postdene Clinic, and
                        surrounding Kathu / Kuruman / ZF Mgcawu emergency numbers remain accurate.
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {onMarkEmergencyNumbersVerified && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleAction(
                          onMarkEmergencyNumbersVerified,
                          'Emergency numbers marked as verified today.'
                        )
                      }
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#181A1B] hover:bg-black text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 size={14} />
                      <span>Confirm Numbers Up to Date</span>
                    </button>
                  )}
                  {onOpenEmergencyDirectory && (
                    <button
                      type="button"
                      onClick={onOpenEmergencyDirectory}
                      className="min-h-[38px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white hover:border-[#181A1B] text-xs font-semibold text-[#181A1B] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ExternalLink size={14} />
                      <span>Inspect Emergency Directory</span>
                    </button>
                  )}
                </div>
              </section>

              <section className="rounded-2xl border border-[#E5E3DC] bg-white p-5 flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h2 className="font-display text-base font-bold text-[#181A1B] inline-flex items-center gap-2">
                      <Palette size={17} className="text-[#1B5E3F]" />
                      <span>Website Color Scheme</span>
                    </h2>
                    <p className="text-xs text-[#5E6266]">
                      Current live theme:{' '}
                      <strong className="text-[#181A1B]">
                        {getColorSchemeDefinition(activeColorSchemeId).name}
                      </strong>
                      . Switch palettes anytime with live UI preview.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 pt-1">
                    {getColorSchemeDefinition(activeColorSchemeId).swatches.map((hex, i) => (
                      <span
                        key={i}
                        style={{ backgroundColor: hex }}
                        className="w-4 h-4 rounded-md border border-black/15"
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewSchemeId(activeColorSchemeId);
                      setSection('appearance');
                    }}
                    className="min-h-[38px] px-4 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Palette size={14} />
                    <span>Preview &amp; Switch Color Scheme</span>
                  </button>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* 1B. APPEARANCE & COLOR SCHEME SWITCHER WITH LIVE PREVIEW       */}
        {/* ============================================================== */}
        {section === 'appearance' && (() => {
          const previewDef = getColorSchemeDefinition(previewSchemeId);
          const isAlreadyLive = previewSchemeId === activeColorSchemeId;
          return (
            <div className="space-y-6">
              <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-5">
                <div className="border-b border-[#F0EEE8] pb-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#181A1B]">
                      Choose Site Color Scheme &amp; Preview Live
                    </h2>
                    <p className="text-xs text-[#5E6266]">
                      Select any palette below to preview how headers, buttons, badges, and cards
                      look alongside your new 8420 Pages logo before applying it site-wide.
                    </p>
                  </div>
                  {activeColorSchemeId !== 'classic-green' && onUpdateColorScheme && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setPreviewSchemeId('classic-green');
                        void handleAction(
                          () => onUpdateColorScheme('classic-green'),
                          'Restored Classic 8420 Green color scheme.'
                        );
                      }}
                      className="min-h-[38px] px-3.5 rounded-xl border border-[#D4D0C5] hover:border-[#181A1B] text-xs font-semibold text-[#42464A] cursor-pointer"
                    >
                      Reset to Classic Green
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-[360px_1fr] gap-6 items-start">
                  {/* Left: Palette Choices */}
                  <div className="space-y-2.5">
                    {COLOR_SCHEMES.map((scheme) => {
                      const isSelected = previewSchemeId === scheme.id;
                      const isLive = activeColorSchemeId === scheme.id;
                      return (
                        <button
                          key={scheme.id}
                          type="button"
                          onClick={() => setPreviewSchemeId(scheme.id)}
                          className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                            isSelected
                              ? 'border-[#181A1B] bg-[#FAF9F6] ring-2 ring-[#181A1B]/10'
                              : 'border-[#E5E3DC] bg-white hover:border-[#B5B1A6]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-sm font-bold text-[#181A1B]">
                              {scheme.name}
                            </span>
                            {isLive && (
                              <span className="px-2 py-0.5 rounded-md bg-[#EEF5F0] text-[#1B5E3F] text-[10px] font-bold uppercase tracking-wide shrink-0">
                                Live
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#5E6266] leading-snug">{scheme.tagline}</p>
                          <div className="flex items-center gap-1.5 pt-1">
                            {scheme.swatches.map((hex, i) => (
                              <span
                                key={i}
                                title={hex}
                                style={{ backgroundColor: hex }}
                                className="w-6 h-4 rounded-md border border-black/15"
                              />
                            ))}
                            <span className="ml-auto text-[11px] font-mono text-[#6B7075]">
                              {scheme.primary}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Right: Real-Time Interactive Preview Mockup */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#5E6266]">
                        Live Preview: {previewDef.name}
                      </p>
                      <span className="text-[11px] text-[#6B7075]">
                        Not live until you click Apply
                      </span>
                    </div>

                    <div
                      style={{ backgroundColor: previewDef.surfaceBg }}
                      className="rounded-2xl border border-[#D4D0C5] overflow-hidden shadow-sm"
                    >
                      {/* Mock Top Header Row */}
                      <div className="bg-white border-b border-[#E5E3DC] px-4 py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <img
                            src="/assets/logo-8420-transparent.png"
                            alt="8420 Pages logo preview"
                            className="w-9 h-9 object-contain shrink-0"
                          />
                          <span className="font-display text-sm font-extrabold tracking-tight text-[#181A1B]">
                            8420 PAGES
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            style={{
                              backgroundColor: previewDef.primarySoft,
                              color: previewDef.primary,
                              borderColor: previewDef.primarySoftBorder,
                            }}
                            className="relative px-2 py-1.5 rounded-lg border inline-flex items-center gap-1 text-[11px] font-bold"
                          >
                            <Bell size={13} />
                            <span>3</span>
                          </span>
                          <span
                            style={{ backgroundColor: previewDef.primary }}
                            className="px-3 py-1.5 rounded-lg text-white text-xs font-semibold"
                          >
                            Sign In
                          </span>
                        </div>
                      </div>

                      {/* Mock Nav Strip */}
                      <div
                        style={{ backgroundColor: previewDef.navStripBg }}
                        className="border-b border-[#EFECE6] px-4 flex items-center gap-4 text-xs font-medium text-[#5E6266]"
                      >
                        <span
                          style={{
                            color: previewDef.primary,
                            borderBottomColor: previewDef.primary,
                          }}
                          className="py-2.5 border-b-2 font-semibold"
                        >
                          Services
                        </span>
                        <span className="py-2.5">Buy &amp; Sell</span>
                        <span className="py-2.5 text-[#DC2626] font-semibold">Emergency</span>
                        <span className="py-2.5">Notifications</span>
                      </div>

                      {/* Mock Directory Body */}
                      <div className="p-4 space-y-3">
                        <div className="bg-white rounded-xl border border-[#E5E3DC] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <span
                              style={{
                                backgroundColor: previewDef.primarySoft,
                                color: previewDef.primary,
                              }}
                              className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide"
                            >
                              Verified Local Trade
                            </span>
                            <h3 className="font-display text-sm font-bold text-[#181A1B]">
                              Spark &amp; Volt Electrical Co.
                            </h3>
                            <p className="text-xs text-[#5E6266]">
                              Call-outs from <strong className="text-[#181A1B]">R350</strong> · 4.9 ★
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              style={{
                                borderColor: previewDef.primary,
                                color: previewDef.primary,
                              }}
                              className="px-3 py-1.5 rounded-lg border text-xs font-semibold bg-white"
                            >
                              Quick View
                            </span>
                            <span
                              style={{ backgroundColor: previewDef.primary }}
                              className="px-3 py-1.5 rounded-lg text-white text-xs font-semibold"
                            >
                              View Profile
                            </span>
                          </div>
                        </div>

                        {/* Mock Portal Banner */}
                        <div
                          style={{
                            backgroundColor: previewDef.portalBg,
                            borderColor: previewDef.portalBorder,
                          }}
                          className="rounded-xl border p-3.5 text-white flex items-center justify-between gap-3"
                        >
                          <div className="space-y-0.5">
                            <p
                              style={{ color: previewDef.accent }}
                              className="text-[11px] font-bold uppercase tracking-wide"
                            >
                              For Local Trades &amp; Businesses
                            </p>
                            <p className="font-display text-sm font-bold">
                              List your business in 8420 Pages
                            </p>
                          </div>
                          <span className="px-3 py-1.5 rounded-lg bg-white text-[#181A1B] text-xs font-bold shrink-0">
                            Get Listed
                          </span>
                        </div>
                      </div>
                    </div>

                    {onUpdateColorScheme && (
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <p className="text-xs text-[#5E6266]">
                          {isAlreadyLive
                            ? 'This color scheme is currently active across the website.'
                            : `Ready to switch the live website to "${previewDef.name}".`}
                        </p>
                        <button
                          type="button"
                          disabled={busy || isAlreadyLive}
                          onClick={() =>
                            handleAction(
                              () => onUpdateColorScheme(previewSchemeId),
                              `Website color scheme switched to "${previewDef.name}".`
                            )
                          }
                          className={`min-h-[42px] px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                            isAlreadyLive
                              ? 'bg-[#EFECE6] text-[#6B7075] cursor-default'
                              : 'bg-[#181A1B] hover:bg-black text-white'
                          }`}
                        >
                          {isAlreadyLive ? 'Currently Active ✓' : 'Apply Color Scheme Site-Wide'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Emergency Numbers Periodic Review Reminder Also Highlighted Here */}
              <section className="rounded-2xl border border-[#F5E0A3] bg-[#FEF9EC] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Clock size={18} className="text-[#B45309] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-[#78350F]">
                      Monthly Emergency Directory Checkup
                    </p>
                    <p className="text-xs text-[#92400E]">
                      {emergencyNumbersVerifiedAt
                        ? `Last confirmed up to date on ${emergencyNumbersVerifiedAt.slice(0, 10)}.`
                        : 'Not yet marked as verified — confirm Postmasburg (8420) numbers regularly.'}
                    </p>
                  </div>
                </div>
                {onMarkEmergencyNumbersVerified && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      handleAction(
                        onMarkEmergencyNumbersVerified,
                        'Emergency numbers confirmed up to date.'
                      )
                    }
                    className="min-h-[38px] px-4 rounded-xl bg-[#181A1B] text-white text-xs font-semibold cursor-pointer shrink-0"
                  >
                    Mark Checked Today
                  </button>
                )}
              </section>
            </div>
          );
        })()}

        {/* ============================================================== */}
        {/* 2. TRUST, FLAGS & COMPLAINTS                                   */}
        {/* ============================================================== */}
        {section === 'flags' && (
          <div className="space-y-6">
            {/* Blocked Accounts & Appeals */}
            <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4">
              <div className="border-b border-[#F0EEE8] pb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#181A1B] inline-flex items-center gap-2">
                    <Ban size={18} className="text-[#DC2626]" />
                    <span>
                      Blocked Accounts &amp; Appeals ({activeBans.length} active bans ·{' '}
                      {openBanAppeals.length} open appeals)
                    </span>
                  </h2>
                  <p className="text-xs text-[#5E6266]">
                    Accounts banned by UID, email, phone, and hashed SA ID. Review appeals below
                    and reinstate or decline.
                  </p>
                </div>
              </div>

              {(state.banAppeals || []).length === 0 ? (
                <p className="text-sm text-[#5E6266]">
                  {activeBans.length === 0
                    ? 'No blocked accounts or ban appeals on record.'
                    : `${activeBans.length} active account suspension(s) — no appeals submitted yet.`}
                </p>
              ) : (
                <div className="space-y-3">
                  {(state.banAppeals || []).map((appeal) => {
                    const linkedBan = (state.bans || []).find((b) => b.id === appeal.banId);
                    return (
                      <article
                        key={appeal.id}
                        className={`p-4 rounded-xl border space-y-2.5 ${
                          appeal.status === 'open'
                            ? 'border-[#F5E0A3] bg-[#FEF9EC]/60'
                            : 'border-[#E5E3DC] bg-white'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-sm">
                            <span className="font-semibold text-[#181A1B]">
                              {appeal.appellantName}
                            </span>{' '}
                            <span className="text-xs font-mono text-[#5E6266]">
                              · UID {appeal.uid.slice(0, 12)} · {appeal.createdAt}
                              {appeal.phone ? ` · ${appeal.phone}` : ''}
                            </span>
                          </div>
                          <span
                            className={`text-xs font-mono font-bold px-2 py-0.5 rounded-md ${
                              appeal.status === 'open'
                                ? 'bg-[#FEF3C7] text-[#B45309]'
                                : appeal.status === 'reinstated'
                                ? 'bg-[#EEF5F0] text-[#1B5E3F]'
                                : 'bg-[#FEE2E2] text-[#B91C1C]'
                            }`}
                          >
                            {appeal.status.toUpperCase()}
                          </span>
                        </div>
                        {linkedBan && (
                          <p className="text-xs text-[#B91C1C]">
                            <strong>Original Ban Reason:</strong> {linkedBan.reason}
                          </p>
                        )}
                        <p className="text-sm text-[#181A1B] bg-white p-3 rounded-lg border border-[#E5E3DC]">
                          {appeal.message}
                        </p>
                        {appeal.adminNote && (
                          <p className="text-xs text-[#1B5E3F] font-medium">
                            Decision note: {appeal.adminNote}
                          </p>
                        )}
                        {appeal.status === 'open' && onResolveBanAppeal && (
                          <div className="space-y-2 pt-1">
                            <input
                              type="text"
                              value={appealNotes[appeal.id] || ''}
                              onChange={(e) =>
                                setAppealNotes((prev) => ({
                                  ...prev,
                                  [appeal.id]: e.target.value,
                                }))
                              }
                              placeholder="Optional decision message shown to the user..."
                              className="w-full min-h-[38px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-xs"
                            />
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  handleAction(
                                    () =>
                                      onResolveBanAppeal(
                                        appeal,
                                        'reinstated',
                                        appealNotes[appeal.id]
                                      ),
                                    `Reinstated account for ${appeal.appellantName}.`
                                  )
                                }
                                className="min-h-[38px] px-3.5 rounded-xl bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                              >
                                Reinstate User
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  handleAction(
                                    () =>
                                      onResolveBanAppeal(
                                        appeal,
                                        'rejected',
                                        appealNotes[appeal.id]
                                      ),
                                    `Declined appeal for ${appeal.appellantName}.`
                                  )
                                }
                                className="min-h-[38px] px-3.5 rounded-xl border border-[#FECACA] text-[#B91C1C] text-xs font-semibold cursor-pointer"
                              >
                                Reject Appeal
                              </button>
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Business & Product Legitimacy Flags */}
            <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F0EEE8] pb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#181A1B]">
                    Business &amp; Listing Flags ({openListingFlags.length} open)
                  </h2>
                  <p className="text-xs text-[#5E6266]">
                    Community complaints reporting suspicious, counterfeit, or illegitimate listings.
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'open', label: `Open (${openListingFlags.length})` },
                      {
                        id: 'resolved',
                        label: `Resolved (${state.listingFlags.length - openListingFlags.length})`,
                      },
                      { id: 'all', label: `All (${state.listingFlags.length})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFlagFilter(f.id)}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                        flagFilter === f.id
                          ? 'bg-[#181A1B] text-white'
                          : 'border border-[#E5E3DC] text-[#5E6266]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredFlags.length === 0 ? (
                <div className="p-6 text-center text-sm text-[#5E6266] bg-[#FAF9F6] rounded-xl border border-[#ECEAE3]">
                  {flagFilter === 'open'
                    ? 'No open business or product flags right now. The marketplace is clean.'
                    : 'No flags match this filter.'}
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredFlags.map((flag) => (
                    <article
                      key={flag.id}
                      className={`p-4 rounded-xl border space-y-3 ${
                        flag.status === 'open'
                          ? 'border-[#FECACA] bg-[#FEF2F2]/40'
                          : 'border-[#E5E3DC] bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <Flag
                            size={16}
                            className={
                              flag.status === 'open' ? 'text-[#DC2626]' : 'text-[#1B5E3F]'
                            }
                          />
                          <span className="font-semibold text-[#181A1B]">
                            {flag.targetName}
                          </span>
                          <span className="text-xs font-mono text-[#5E6266]">
                            · {flag.targetType === 'provider' ? 'SERVICE BUSINESS' : 'BUY & SELL ITEM'} ·{' '}
                            {flag.createdAt}
                          </span>
                        </div>
                        <span
                          className={`text-xs font-mono font-bold px-2 py-0.5 rounded-md ${
                            flag.status === 'open'
                              ? 'bg-[#FEE2E2] text-[#B91C1C]'
                              : flag.status === 'action_taken'
                              ? 'bg-[#FEF3C7] text-[#B45309]'
                              : 'bg-[#EEF5F0] text-[#1B5E3F]'
                          }`}
                        >
                          {flag.status === 'open'
                            ? 'OPEN'
                            : flag.status === 'action_taken'
                            ? 'ACTION TAKEN'
                            : 'DISMISSED'}
                        </span>
                      </div>

                      <div className="text-xs text-[#42464A] space-y-1">
                        <p>
                          <strong>Category:</strong> {FLAG_REASON_LABELS[flag.reasonCategory]} ·{' '}
                          <strong>Reported by:</strong> {flag.reporterName}
                        </p>
                        <p className="text-sm text-[#181A1B] bg-white p-3 rounded-lg border border-[#E5E3DC]">
                          {flag.details}
                        </p>
                        {flag.resolutionNote && (
                          <p className="text-xs text-[#1B5E3F] font-medium">
                            Owner note: {flag.resolutionNote}
                          </p>
                        )}
                      </div>

                      {flag.status === 'open' && (
                        <div className="space-y-2.5 pt-1">
                          <input
                            type="text"
                            value={flagNotes[flag.id] || ''}
                            onChange={(e) =>
                              setFlagNotes((prev) => ({ ...prev, [flag.id]: e.target.value }))
                            }
                            placeholder="Optional owner resolution note (saved on record & shown if suspended)..."
                            className="w-full min-h-[38px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-xs"
                          />
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                handleAction(
                                  () =>
                                    onHandleListingFlag(flag, 'dismiss', flagNotes[flag.id]),
                                  `Dismissed flag on "${flag.targetName}".`
                                )
                              }
                              className="min-h-[40px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-xs font-semibold cursor-pointer"
                            >
                              Dismiss Flag (Keep Listing)
                            </button>
                            {flag.targetType === 'provider' ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  handleAction(
                                    () =>
                                      onHandleListingFlag(
                                        flag,
                                        'suspend_provider',
                                        flagNotes[flag.id]
                                      ),
                                    `Suspended business "${flag.targetName}" from public search.`
                                  )
                                }
                                className="min-h-[40px] px-4 rounded-xl bg-[#B91C1C] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <XCircle size={14} />
                                <span>Suspend &amp; Reject Business</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  handleAction(
                                    () =>
                                      onHandleListingFlag(
                                        flag,
                                        'remove_product',
                                        flagNotes[flag.id]
                                      ),
                                    `Removed Buy & Sell item "${flag.targetName}".`
                                  )
                                }
                                className="min-h-[40px] px-4 rounded-xl bg-[#B91C1C] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Trash2 size={14} />
                                <span>Remove Product Listing</span>
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>

            {/* Review Reports */}
            <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4">
              <div className="border-b border-[#F0EEE8] pb-3">
                <h2 className="font-display text-lg font-bold text-[#181A1B]">
                  Customer Review Reports ({openReviewReports.length} open)
                </h2>
                <p className="text-xs text-[#5E6266]">
                  Disputed or abusive customer reviews flagged for moderation.
                </p>
              </div>
              {state.reports.length === 0 ? (
                <p className="text-sm text-[#5E6266]">No review reports right now.</p>
              ) : (
                <div className="space-y-3">
                  {state.reports.map((rep) => (
                    <article
                      key={rep.id}
                      className="rounded-xl border border-[#E5E3DC] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-sm">
                          <ShieldAlert
                            size={16}
                            className={rep.status === 'open' ? 'text-[#B91C1C]' : 'text-[#1B5E3F]'}
                          />
                          <span className="font-semibold text-[#181A1B]">
                            Report on {rep.providerName}
                          </span>
                          <span className="text-xs font-mono text-[#5E6266] tabular-nums">
                            · {rep.createdAt}
                          </span>
                        </div>
                        <span
                          className={`text-xs font-mono font-bold ${
                            rep.status === 'open' ? 'text-[#B91C1C]' : 'text-[#1B5E3F]'
                          }`}
                        >
                          {rep.status === 'open'
                            ? 'NEEDS REVIEW'
                            : rep.status === 'action_taken'
                            ? 'REVIEW HIDDEN'
                            : 'DISMISSED'}
                        </span>
                      </div>

                      <div className="p-3 rounded-lg bg-[#FAF9F6] border border-[#ECEAE3] text-xs">
                        <p className="text-[#5E6266]">
                          Review by <strong>{rep.reviewAuthor}</strong>:
                        </p>
                        <p className="mt-1 text-sm text-[#181A1B]">“{rep.reviewComment}”</p>
                      </div>

                      <p className="text-xs text-[#42464A]">
                        <strong>Reported by {rep.reporterName} ({rep.reporterRole}):</strong>{' '}
                        {rep.reason}
                      </p>

                      {rep.status === 'open' && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              handleAction(
                                () => onHandleReport(rep.id, rep.reviewId, 'dismiss'),
                                'Report dismissed — review remains public.'
                              )
                            }
                            className="min-h-[38px] px-3.5 rounded-xl border border-[#D4D0C5] text-xs font-semibold cursor-pointer"
                          >
                            Keep review &amp; dismiss
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              handleAction(
                                () => onHandleReport(rep.id, rep.reviewId, 'hide_review'),
                                'Review hidden from public listing.'
                              )
                            }
                            className="min-h-[38px] px-3.5 rounded-xl bg-[#B91C1C] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <EyeOff size={14} />
                            <span>Hide review</span>
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ============================================================== */}
        {/* 3. REVENUE, BILLING & UPCOMING PAYMENTS                        */}
        {/* ============================================================== */}
        {section === 'revenue' && (
          <div className="space-y-6">
            {/* Revenue Summary + Monthly Price Setting */}
            <section className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4">
                <p className="text-xs text-[#5E6266]">Monthly Recurring (MRR)</p>
                <p className="font-mono text-2xl font-bold text-[#1B5E3F] tabular-nums mt-1">
                  R{monthlyRecurringRevenue.toLocaleString()}
                </p>
                <p className="text-[11px] font-mono text-[#5E6266] mt-0.5">
                  {activePaidProviders.length} active subscriptions
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4">
                <p className="text-xs text-[#5E6266]">Recorded Payments Total</p>
                <p className="font-mono text-2xl font-bold text-[#181A1B] tabular-nums mt-1">
                  R{totalCollectedPayments.toLocaleString()}
                </p>
                <p className="text-[11px] font-mono text-[#5E6266] mt-0.5">
                  {state.payments.length} ledger transactions
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4">
                <p className="text-xs text-[#5E6266]">Renewals Due ≤14 Days</p>
                <p className="font-mono text-2xl font-bold text-[#D97706] tabular-nums mt-1">
                  {upcomingRenewalsCount}
                </p>
                <p className="text-[11px] font-mono text-[#5E6266] mt-0.5">
                  {expiredProviders.length} currently expired
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4 space-y-2">
                <label className="block text-xs font-semibold text-[#181A1B]">
                  Monthly Listing Price (ZAR)
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    value={priceDraft}
                    onChange={(e) => setPriceDraft(e.target.value)}
                    className="w-full min-h-[38px] px-2.5 rounded-lg border border-[#D4D0C5] font-mono text-sm tabular-nums"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      const val = Number(priceDraft);
                      if (!Number.isFinite(val) || val < 0 || val > 10000) return;
                      handleAction(
                        () => onUpdateMonthlyPrice(Math.round(val)),
                        `Updated monthly listing fee to R${Math.round(val)}/mo.`
                      );
                    }}
                    className="min-h-[38px] px-3 rounded-lg bg-[#181A1B] text-white text-xs font-semibold cursor-pointer shrink-0"
                  >
                    Save
                  </button>
                </div>
              </div>
            </section>

            {/* Upcoming & Overdue Renewals */}
            <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4">
              <div className="border-b border-[#F0EEE8] pb-3">
                <h2 className="font-display text-lg font-bold text-[#181A1B]">
                  Upcoming Subscription Renewals &amp; Billing Dates
                </h2>
                <p className="text-xs text-[#5E6266]">
                  Approved businesses ordered by next renewal date. Activate +30 days or record a
                  manual EFT payment.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E3DC] text-[#5E6266] font-mono uppercase text-[11px]">
                      <th className="py-2.5 pr-4">Business</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Renews / Ends</th>
                      <th className="py-2.5 px-3">Timeline</th>
                      <th className="py-2.5 pl-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EEE8]">
                    {renewalSchedule.map(({ provider: p, daysRemaining }) => (
                      <tr key={p.id} className="hover:bg-[#FAF9F6]">
                        <td className="py-2.5 pr-4">
                          <p className="font-semibold text-[#181A1B]">{p.businessName}</p>
                          <p className="text-[#6B7075]">{p.ownerName}</p>
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold">
                          <span
                            className={
                              p.subscriptionStatus === 'active'
                                ? 'text-[#16A34A]'
                                : 'text-[#DC2626]'
                            }
                          >
                            {p.subscriptionStatus.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-[#181A1B]">
                          {p.subscriptionEndsAt || '—'}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums">
                          {daysRemaining === null ? (
                            '—'
                          ) : daysRemaining < 0 ? (
                            <span className="text-[#DC2626] font-semibold">
                              Overdue {Math.abs(daysRemaining)}d
                            </span>
                          ) : daysRemaining <= 7 ? (
                            <span className="text-[#D97706] font-semibold">
                              Due in {daysRemaining}d
                            </span>
                          ) : (
                            <span className="text-[#5E6266]">In {daysRemaining}d</span>
                          )}
                        </td>
                        <td className="py-2.5 pl-3 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              handleAction(
                                () =>
                                  onRecordManualPayment(
                                    p,
                                    state.subscriptionMonthlyPriceZar
                                  ),
                                `Recorded R${state.subscriptionMonthlyPriceZar} manual payment & extended ${p.businessName} for 30 days.`
                              )
                            }
                            className="min-h-[32px] px-2.5 rounded-lg bg-[#1B5E3F] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Record EFT +30d
                          </button>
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
                            className="min-h-[32px] px-2.5 rounded-lg border border-[#D4D0C5] text-[11px] font-medium cursor-pointer"
                          >
                            {p.subscriptionStatus === 'active' ? 'Expire' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Payment Transactions Ledger */}
            <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0EEE8] pb-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#181A1B]">
                    Payment Transactions Ledger ({state.payments.length})
                  </h2>
                  <p className="text-xs text-[#5E6266]">
                    When payments happened, which gateway processed them, and amount collected.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={state.payments.length === 0}
                  onClick={() =>
                    downloadCsv(
                      `8420-payments-${todayStr}.csv`,
                      ['Date', 'Business', 'Gateway', 'Amount ZAR', 'Status', 'Checkout ID'],
                      state.payments.map((pay) => [
                        pay.createdAt,
                        pay.businessName,
                        pay.gateway.toUpperCase(),
                        pay.amountZar,
                        pay.status,
                        pay.checkoutId || pay.id,
                      ])
                    )
                  }
                  className="min-h-[38px] px-3.5 rounded-xl border border-[#D4D0C5] disabled:opacity-45 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download size={14} />
                  <span>Export CSV</span>
                </button>
              </div>

              {state.payments.length === 0 ? (
                <p className="text-sm text-[#5E6266] py-4">
                  No subscription payments recorded yet. New PayFast, Yoco, Demo, and Manual EFT
                  payments appear here with exact timestamps.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E5E3DC] text-[#5E6266] font-mono uppercase text-[11px]">
                        <th className="py-2.5 pr-4">Date</th>
                        <th className="py-2.5 px-3">Business</th>
                        <th className="py-2.5 px-3">Gateway</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 pl-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0EEE8]">
                      {state.payments.map((pay) => (
                        <tr key={pay.id} className="hover:bg-[#FAF9F6]">
                          <td className="py-2.5 pr-4 font-mono tabular-nums text-[#5E6266]">
                            {pay.createdAt}
                          </td>
                          <td className="py-2.5 px-3">
                            <p className="font-semibold text-[#181A1B]">{pay.businessName}</p>
                            {pay.termsConsent && (
                              <p className="text-[11px] font-mono text-[#1B5E3F] mt-0.5">
                                Legal consent signed: {pay.termsConsent.signerName} ·{' '}
                                {pay.termsConsent.acceptedAt.slice(0, 10)} (v{pay.termsConsent.version})
                              </p>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono uppercase text-[#42464A]">
                            {pay.gateway}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold">
                            <span
                              className={
                                pay.status === 'completed'
                                  ? 'text-[#16A34A]'
                                  : pay.status === 'pending'
                                  ? 'text-[#D97706]'
                                  : 'text-[#DC2626]'
                              }
                            >
                              {pay.status.toUpperCase()}
                            </span>
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-bold text-[#181A1B]">
                            R{pay.amountZar.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {/* ============================================================== */}
        {/* 4. USERS & SIGNUPS                                             */}
        {/* ============================================================== */}
        {section === 'users' && (
          <div className="space-y-6">
            <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4">
                <p className="text-xs text-[#5E6266]">Total Registered Accounts</p>
                <p className="font-mono text-2xl font-bold text-[#181A1B] tabular-nums mt-1">
                  {state.users.length}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4">
                <p className="text-xs text-[#5E6266]">Signed Up Today</p>
                <p className="font-mono text-2xl font-bold text-[#1D4ED8] tabular-nums mt-1">
                  +{signupsToday}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4">
                <p className="text-xs text-[#5E6266]">Last 14 Days Signups</p>
                <p className="font-mono text-2xl font-bold text-[#1B5E3F] tabular-nums mt-1">
                  {dailySeriesRows.reduce((s, r) => s + r.signups, 0)}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4">
                <p className="text-xs text-[#5E6266]">Business Owners</p>
                <p className="font-mono text-2xl font-bold text-[#181A1B] tabular-nums mt-1">
                  {new Set(state.providers.map((p) => p.ownerUid)).size}
                </p>
              </div>
            </section>

            <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F0EEE8] pb-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#181A1B]">
                    Registered Residents &amp; Business Owners
                  </h2>
                  <p className="text-xs text-[#5E6266]">
                    Signup dates, neighbourhood areas, and linked businesses or Buy &amp; Sell
                    listings.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search
                      size={14}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7075]"
                    />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Filter users..."
                      className="min-h-[38px] pl-8 pr-3 rounded-xl border border-[#D4D0C5] text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={filteredUsers.length === 0}
                    onClick={() =>
                      downloadCsv(
                        `8420-users-${todayStr}.csv`,
                        ['Display Name', 'Area', 'Signed Up Date', 'Last Active', 'User ID'],
                        filteredUsers.map((u) => [
                          u.displayName,
                          u.area,
                          u.createdAt,
                          u.updatedAt,
                          u.uid,
                        ])
                      )
                    }
                    className="min-h-[38px] px-3.5 rounded-xl border border-[#D4D0C5] disabled:opacity-45 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download size={14} />
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>

              {filteredUsers.length === 0 ? (
                <p className="text-sm text-[#5E6266] py-4">
                  No user signup records found matching this filter.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E5E3DC] text-[#5E6266] font-mono uppercase text-[11px]">
                        <th className="py-2.5 pr-4">User</th>
                        <th className="py-2.5 px-3">Area</th>
                        <th className="py-2.5 px-3">Signed Up</th>
                        <th className="py-2.5 px-3">Role / Activity</th>
                        <th className="py-2.5 pl-3 text-right">Last Seen</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0EEE8]">
                      {filteredUsers.map((u) => {
                        const ownedProvs = state.providers.filter((p) => p.ownerUid === u.uid);
                        const ownedProds = state.products.filter((pr) => pr.sellerUid === u.uid);
                        return (
                          <tr key={u.uid} className="hover:bg-[#FAF9F6]">
                            <td className="py-2.5 pr-4">
                              <p className="font-semibold text-[#181A1B]">{u.displayName}</p>
                              <p className="font-mono text-[11px] text-[#6B7075]">{u.uid}</p>
                            </td>
                            <td className="py-2.5 px-3 text-[#42464A]">{u.area}</td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-[#181A1B]">
                              {u.createdAt}
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-[#42464A]">
                              {ownedProvs.length > 0
                                ? `Business Owner (${ownedProvs.length})`
                                : 'Customer'}
                              {ownedProds.length > 0 ? ` · ${ownedProds.length} items` : ''}
                            </td>
                            <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-[#6B7075]">
                              {u.updatedAt}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {/* ============================================================== */}
        {/* 5. DIRECTORY CONTROL (SERVICES & PRODUCTS SUB-TABS)            */}
        {/* ============================================================== */}
        {section === 'directory' && (
          <div className="space-y-5">
            {/* Sub-Tab Switcher: Services vs Products */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-[#E5E3DC] p-3 sm:p-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDirectorySubTab('services')}
                  className={`min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                    directorySubTab === 'services'
                      ? 'bg-[#1B5E3F] text-white'
                      : 'bg-[#FAF9F6] border border-[#E5E3DC] text-[#42464A] hover:border-[#181A1B]'
                  }`}
                >
                  <Building2 size={15} />
                  <span>Services ({state.providers.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDirectorySubTab('products')}
                  className={`min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                    directorySubTab === 'products'
                      ? 'bg-[#1B5E3F] text-white'
                      : 'bg-[#FAF9F6] border border-[#E5E3DC] text-[#42464A] hover:border-[#181A1B]'
                  }`}
                >
                  <ShoppingBag size={15} />
                  <span>Products ({state.products.length})</span>
                </button>
              </div>
              <p className="text-xs text-[#5E6266]">
                {directorySubTab === 'services'
                  ? 'Click Inspect on any business card to open its full profile and owner actions.'
                  : 'Moderate Buy & Sell marketplace items or suspend sellers.'}
              </p>
            </div>

            {/* SERVICES SUB-TAB */}
            {directorySubTab === 'services' && (
              <div className="space-y-6">
                {inspectedProvider ? (
                  /* FULL INSPECT VIEW */
                  (() => {
                    const p = inspectedProvider;
                    const comp = evaluateProfileCompleteness(p);
                    const live = isProviderLive(p);
                    const flagCount = openFlagsByTargetId.get(p.id) || 0;
                    const providerFlags = state.listingFlags.filter(
                      (f) => f.targetType === 'provider' && f.targetId === p.id
                    );

                    return (
                      <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 sm:p-6 space-y-5 shadow-xs">
                        {/* Top Bar: Back + Action Controls */}
                        <div className="flex flex-col gap-4 pb-4 border-b border-[#F0EEE8]">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <button
                              type="button"
                              onClick={() => setInspectProviderId(null)}
                              className="min-h-[40px] px-3.5 rounded-xl border border-[#D4D0C5] hover:border-[#181A1B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <ArrowLeft size={15} />
                              <span>Back to Services List</span>
                            </button>

                            <span
                              className={`text-xs font-mono font-bold px-2.5 py-1 rounded-lg ${
                                live
                                  ? 'bg-[#EEF5F0] text-[#1B5E3F]'
                                  : p.approvalStatus === 'pending'
                                  ? 'bg-[#FEF3C7] text-[#B45309]'
                                  : 'bg-[#FEE2E2] text-[#B91C1C]'
                              }`}
                            >
                              {live
                                ? 'LIVE ON SERVICES TAB'
                                : `HIDDEN · ${p.approvalStatus.toUpperCase()} / SUB ${p.subscriptionStatus.toUpperCase()}`}
                            </span>
                          </div>

                          {/* Top Action Buttons (Approve / Reject / Sub / Ban / Delete) */}
                          <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC]">
                            {p.approvalStatus !== 'approved' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  setConfirmApprovalAction({
                                    type: 'approve',
                                    provider: p,
                                    reason: '',
                                  })
                                }
                                className="min-h-[40px] px-4 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <CheckCircle2 size={14} />
                                <span>Approve</span>
                              </button>
                            )}

                            {p.approvalStatus !== 'rejected' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  setConfirmApprovalAction({
                                    type: 'reject',
                                    provider: p,
                                    reason:
                                      rejectDrafts[p.id] ||
                                      'Suspended / rejected by Website Owner',
                                  })
                                }
                                className="min-h-[40px] px-3.5 rounded-xl border border-[#FECACA] bg-white hover:bg-[#FEF2F2] text-[#B91C1C] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <XCircle size={14} />
                                <span>Reject / Suspend</span>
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
                              className="min-h-[40px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white hover:border-[#181A1B] text-xs font-semibold cursor-pointer"
                            >
                              {p.subscriptionStatus === 'active'
                                ? 'Mark Sub Expired'
                                : 'Activate Sub'}
                            </button>

                            {onBanUser && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setBanReasonInput(rejectDrafts[p.id] || '');
                                  setBanModalError('');
                                  setBanTarget({
                                    targetUid: p.ownerUid,
                                    targetEmail: p.email,
                                    targetPhone: p.phone,
                                    targetIdNumberHash: p.idNumberHash,
                                    targetBusinessName: p.businessName,
                                    label: `${p.businessName} (${p.ownerName})`,
                                  });
                                }}
                                className="min-h-[40px] px-3.5 rounded-xl border border-[#FECACA] bg-white text-[#B91C1C] hover:bg-[#FEF2F2] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Ban size={13} />
                                <span>Ban User</span>
                              </button>
                            )}

                            {onDeleteProvider && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setDeleteSafetyCode(
                                    String(Math.floor(10000 + Math.random() * 90000))
                                  );
                                  setDeleteSafetyInput('');
                                  setDeleteReasonInput('');
                                  setDeleteModalError('');
                                  setDeleteTargetProvider(p);
                                }}
                                className="min-h-[40px] px-3.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Trash2 size={13} />
                                <span>Delete</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Open Flag Alert Banner */}
                        {flagCount > 0 && (
                          <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#7F1D1D] flex items-start gap-2.5">
                            <AlertTriangle
                              size={17}
                              className="text-[#DC2626] shrink-0 mt-0.5"
                            />
                            <div className="space-y-1">
                              <p className="font-bold text-[#991B1B]">
                                {flagCount} Open Legitimacy Flag{flagCount > 1 ? 's' : ''}
                              </p>
                              {providerFlags
                                .filter((f) => f.status === 'open')
                                .map((f) => (
                                  <p key={f.id}>
                                    <strong>{FLAG_REASON_LABELS[f.reasonCategory]}:</strong>{' '}
                                    {f.details}
                                  </p>
                                ))}
                            </div>
                          </div>
                        )}

                        {/* Identity Header */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                          <ProviderAvatar
                            src={p.profilePhoto}
                            name={p.businessName}
                            shape={p.avatarShape}
                            sizeClass="w-16 h-16"
                          />
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[#5E6266]">
                              <span className="font-semibold text-[#1B5E3F]">{p.category}</span>
                              <span>·</span>
                              <span className="font-mono tabular-nums">
                                Profile {comp.percent}% complete
                              </span>
                              <span>·</span>
                              <span>Joined {p.joinedAt || '—'}</span>
                              <span>·</span>
                              <span className="font-mono tabular-nums">
                                {p.profileViews} views · {p.requestsReceived} reqs
                              </span>
                            </div>
                            <h2 className="font-display text-2xl font-bold text-[#181A1B]">
                              {p.businessName}
                            </h2>
                            <p className="text-sm text-[#42464A]">
                              Owner: <strong>{p.ownerName}</strong> ·{' '}
                              {p.qualifications || 'No qualifications entered'}
                            </p>
                          </div>
                        </div>

                        {/* Contact, Location & Completeness Breakdown */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                          <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] space-y-2">
                            <p className="font-semibold text-sm text-[#181A1B]">
                              Contact &amp; Location Details
                            </p>
                            <p className="flex items-center gap-2 text-[#42464A]">
                              <Phone size={14} className="text-[#1B5E3F] shrink-0" />
                              <span className="font-mono">{p.phone}</span>
                              <span
                                className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${
                                  p.phoneVerified
                                    ? 'bg-[#EEF5F0] text-[#1B5E3F]'
                                    : 'bg-[#FEE2E2] text-[#B91C1C]'
                                }`}
                              >
                                {p.phoneVerified ? 'VERIFIED' : 'UNVERIFIED'}
                              </span>
                            </p>
                            {p.email && (
                              <p className="flex items-center gap-2 text-[#42464A]">
                                <Mail size={14} className="text-[#1B5E3F] shrink-0" />
                                <span className="font-mono">{p.email}</span>
                              </p>
                            )}
                            <p className="flex items-center gap-2 text-[#42464A]">
                              <MapPin size={14} className="text-[#1B5E3F] shrink-0" />
                              <span>{p.serviceArea || 'Postmasburg (8420)'}</span>
                            </p>
                            <p className="text-[#5E6266] pt-1">
                              <strong>Channels:</strong>{' '}
                              {[
                                p.allowInAppChat !== false && 'In-App Chat',
                                p.allowCall !== false && 'Phone Call',
                                p.allowWhatsApp !== false && 'WhatsApp',
                                p.allowEmail !== false && p.email && 'Email',
                              ]
                                .filter(Boolean)
                                .join(' · ') || 'Default'}
                            </p>
                          </div>

                          <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] space-y-2">
                            <p className="font-semibold text-sm text-[#181A1B]">
                              Visibility &amp; Subscription Audit
                            </p>
                            <p className="text-[#42464A]">
                              <strong>Approval:</strong> {p.approvalStatus.toUpperCase()}
                              {p.rejectionReason ? ` (${p.rejectionReason})` : ''}
                            </p>
                            <p className="text-[#42464A]">
                              <strong>Subscription:</strong> {p.subscriptionStatus.toUpperCase()}
                              {p.subscriptionEndsAt ? ` · Ends ${p.subscriptionEndsAt}` : ''}
                            </p>
                            {!live && (
                              <p className="text-[#B91C1C] font-medium flex items-start gap-1.5">
                                <AlertTriangle size={14} className="text-[#DC2626] shrink-0 mt-0.5" />
                                <span>
                                  Hidden from Services tab:{' '}
                                  {p.approvalStatus === 'pending'
                                    ? 'needs Admin Approve'
                                    : p.approvalStatus === 'rejected'
                                    ? 'rejected / suspended'
                                    : !p.phoneVerified
                                    ? 'phone unverified'
                                    : !comp.isComplete
                                    ? `profile ${comp.percent}% complete (missing: ${comp.missingLabels.join(', ')})`
                                    : 'needs active subscription — click Activate Sub'}
                                </span>
                              </p>
                            )}
                          </div>
                        </div>

                        {/* About / Description */}
                        <div className="space-y-1.5">
                          <h3 className="font-semibold text-sm text-[#181A1B]">
                            Business Description
                          </h3>
                          <p className="text-sm text-[#42464A] leading-relaxed bg-[#FAF9F6] p-3.5 rounded-xl border border-[#E5E3DC]">
                            {p.description || 'No description provided.'}
                          </p>
                        </div>

                        {/* Service Catalog / Prices */}
                        {p.services && p.services.length > 0 && (
                          <div className="space-y-2">
                            <h3 className="font-semibold text-sm text-[#181A1B]">
                              Listed Services &amp; Prices ({p.services.length})
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                              {p.services.map((item) => (
                                <div
                                  key={item.id}
                                  className="p-3 rounded-xl border border-[#E5E3DC] flex items-center justify-between gap-2"
                                >
                                  <span className="font-medium text-[#181A1B]">{item.name}</span>
                                  <span className="font-mono font-bold text-[#1B5E3F] shrink-0">
                                    {item.priceRange ||
                                      (typeof item.unitPriceZar === 'number'
                                        ? `R${item.unitPriceZar}${item.unitLabel ? ` / ${item.unitLabel}` : ''}`
                                        : 'Quote')}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Legal Terms Consent Proof */}
                        {p.termsConsent ? (
                          <div className="p-3.5 rounded-xl bg-[#EEF5F0]/70 border border-[#C6DFCD] space-y-1.5 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-[#1B5E3F] inline-flex items-center gap-1.5">
                                <FileCheck2 size={14} />
                                Legal Terms &amp; Billing Consent Proof
                              </span>
                              <span className="font-mono text-[11px] text-[#42464A]">
                                Version {p.termsConsent.version} · Signed{' '}
                                {p.termsConsent.acceptedAt}
                              </span>
                            </div>
                            <p className="text-[#181A1B]">
                              <strong>Signed by:</strong> {p.termsConsent.signerName} ·{' '}
                              <strong>Plan:</strong>{' '}
                              {p.termsConsent.planType === 'monthly_recurring'
                                ? `Monthly recurring (Debit Day ${p.termsConsent.billingDayOfMonth || 1})`
                                : p.termsConsent.planType === 'multi_month'
                                ? `${p.termsConsent.months} months advance`
                                : '1-month standard'}{' '}
                              · <strong>Total:</strong> R{p.termsConsent.totalAmountZar}
                            </p>
                            <p className="text-[#42464A]">{p.termsConsent.summary}</p>
                          </div>
                        ) : (
                          <p className="text-xs font-mono text-[#6B7075] bg-[#FAF9F6] border border-[#E5E3DC] rounded-xl px-3 py-2">
                            No digital payment terms consent record captured for this listing yet.
                          </p>
                        )}

                        {/* Work Photos */}
                        {p.workPhotos.length > 0 && (
                          <div className="space-y-2">
                            <h3 className="font-semibold text-sm text-[#181A1B]">
                              Portfolio Work Photos ({p.workPhotos.length})
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              {p.workPhotos.map((wp) => (
                                <WorkPhotoTile key={wp.id} url={wp.url} caption={wp.caption} />
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Optional Rejection Reason Draft */}
                        {p.approvalStatus !== 'rejected' && (
                          <div className="space-y-1 pt-2 border-t border-[#F0EEE8]">
                            <label className="block text-xs font-semibold text-[#181A1B]">
                              Rejection / Suspension Note (optional — carried into confirmation dialog)
                            </label>
                            <input
                              type="text"
                              value={rejectDrafts[p.id] || ''}
                              onChange={(e) =>
                                setRejectDrafts((prev) => ({
                                  ...prev,
                                  [p.id]: e.target.value,
                                }))
                              }
                              placeholder="Optional rejection or suspension reason..."
                              className="w-full min-h-[40px] px-3 rounded-xl border border-[#D4D0C5] text-xs"
                            />
                          </div>
                        )}
                      </section>
                    );
                  })()
                ) : (
                  /* COMPACT SERVICES LIST VIEW */
                  <section className="space-y-4">
                    <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {(
                          [
                            { id: 'all', label: `All (${state.providers.length})` },
                            { id: 'pending', label: `Pending (${pendingProviders.length})` },
                            { id: 'approved', label: `Live (${liveProviders.length})` },
                            { id: 'expired', label: `Expired (${expiredProviders.length})` },
                            { id: 'rejected', label: `Rejected (${rejectedProviders.length})` },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setProviderFilter(f.id)}
                            className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold cursor-pointer ${
                              providerFilter === f.id
                                ? 'bg-[#181A1B] text-white'
                                : 'bg-[#FAF9F6] border border-[#E5E3DC] text-[#42464A]'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <div className="relative">
                          <ArrowUpDown
                            size={13}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7075] pointer-events-none"
                          />
                          <select
                            aria-label="Sort businesses"
                            value={serviceSort}
                            onChange={(e) =>
                              setServiceSort(
                                e.target.value as
                                  | 'priority'
                                  | 'newest'
                                  | 'oldest'
                                  | 'name_asc'
                                  | 'name_desc'
                              )
                            }
                            className="min-h-[38px] pl-8 pr-3 rounded-xl border border-[#D4D0C5] bg-white text-xs font-medium cursor-pointer"
                          >
                            <option value="priority">Sort: Priority (Pending / Flagged)</option>
                            <option value="newest">Sort: Latest to Oldest</option>
                            <option value="oldest">Sort: Oldest to Latest</option>
                            <option value="name_asc">Sort: Name (A–Z)</option>
                            <option value="name_desc">Sort: Name (Z–A)</option>
                          </select>
                        </div>

                        <div className="relative">
                          <Search
                            size={14}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7075]"
                          />
                          <input
                            type="text"
                            value={directorySearch}
                            onChange={(e) => setDirectorySearch(e.target.value)}
                            placeholder="Search business, trade, phone..."
                            className="w-full sm:w-56 min-h-[38px] pl-8 pr-3 rounded-xl border border-[#D4D0C5] text-xs"
                          />
                        </div>
                      </div>
                    </div>

                    {filteredProviders.length === 0 ? (
                      <div className="bg-white rounded-2xl border border-[#E5E3DC] p-6 text-sm text-[#5E6266]">
                        No businesses match this search or filter.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        {filteredProviders.map((p: ProviderProfile) => {
                          const live = isProviderLive(p);
                          const flagCount = openFlagsByTargetId.get(p.id) || 0;

                          return (
                            <article
                              key={p.id}
                              className={`bg-white rounded-2xl border p-4 flex items-center justify-between gap-3 transition-colors ${
                                flagCount > 0
                                  ? 'border-[#FECACA] bg-[#FEF2F2]/30'
                                  : p.approvalStatus === 'pending'
                                  ? 'border-[#D97706] bg-[#FFFDF7]'
                                  : 'border-[#E5E3DC]'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <ProviderAvatar
                                  src={p.profilePhoto}
                                  name={p.businessName}
                                  shape={p.avatarShape}
                                />
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                                    <span className="font-semibold text-[#1B5E3F] truncate">
                                      {p.category}
                                    </span>
                                    <span>·</span>
                                    <span
                                      className={`font-bold ${
                                        live
                                          ? 'text-[#1B5E3F]'
                                          : p.approvalStatus === 'pending'
                                          ? 'text-[#B45309]'
                                          : 'text-[#B91C1C]'
                                      }`}
                                    >
                                      {live ? 'LIVE' : p.approvalStatus.toUpperCase()}
                                    </span>
                                    {p.subscriptionStatus === 'expired' && (
                                      <span className="text-[#DC2626] font-bold">· SUB EXPIRED</span>
                                    )}
                                    {flagCount > 0 && (
                                      <span className="inline-flex items-center gap-0.5 text-[#DC2626] font-bold">
                                        · <AlertTriangle size={11} className="text-[#DC2626]" />
                                        {flagCount}
                                      </span>
                                    )}
                                  </div>
                                  <h3 className="font-display text-base font-bold text-[#181A1B] truncate">
                                    {p.businessName}
                                  </h3>
                                  <p className="text-xs text-[#5E6266] truncate">
                                    {p.ownerName} · {p.serviceArea || 'Postmasburg'}
                                  </p>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => setInspectProviderId(p.id)}
                                className="min-h-[40px] px-3.5 rounded-xl bg-[#181A1B] hover:bg-[#1B5E3F] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                              >
                                <Eye size={14} />
                                <span>Inspect</span>
                              </button>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </section>
                )}

                {/* Deleted Businesses & Removal Reasons Audit */}
                {!inspectedProvider && (
                  <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4">
                    <div className="border-b border-[#F0EEE8] pb-3">
                      <h2 className="font-display text-lg font-bold text-[#181A1B]">
                        Deleted Businesses &amp; Closure Reasons (
                        {(state.deletedBusinesses || []).length})
                      </h2>
                      <p className="text-xs text-[#5E6266]">
                        Permanent record of why business profiles were closed by owners or removed
                        by admin.
                      </p>
                    </div>
                    {(state.deletedBusinesses || []).length === 0 ? (
                      <p className="text-sm text-[#5E6266]">No deleted business records yet.</p>
                    ) : (
                      <div className="divide-y divide-[#F0EEE8]">
                        {(state.deletedBusinesses || []).map((rec) => (
                          <div
                            key={rec.id}
                            className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                          >
                            <div className="space-y-0.5">
                              <p className="font-semibold text-sm text-[#181A1B]">
                                {rec.businessName}{' '}
                                <span className="font-normal text-xs text-[#5E6266]">
                                  ({rec.category})
                                </span>
                              </p>
                              <p className="text-[#42464A]">
                                <strong>Reason:</strong> {rec.reason}
                              </p>
                            </div>
                            <div className="font-mono text-[11px] text-[#5E6266] sm:text-right shrink-0">
                              <p>Removed by: {rec.deletedByRole.toUpperCase()}</p>
                              <p>{rec.deletedAt}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}
              </div>
            )}

            {/* PRODUCTS SUB-TAB */}
            {directorySubTab === 'products' && (
              <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#F0EEE8] pb-3">
                  <div className="flex items-center gap-2">
                    <ShoppingBag size={18} className="text-[#1B5E3F]" />
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#181A1B]">
                        Buy &amp; Sell Products ({state.products.length})
                      </h2>
                      <p className="text-xs text-[#5E6266]">
                        Flagged items appear first in Latest sort. Remove counterfeit, scam, or
                        prohibited goods.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <div className="relative">
                      <ArrowUpDown
                        size={13}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7075] pointer-events-none"
                      />
                      <select
                        aria-label="Sort products"
                        value={productSort}
                        onChange={(e) =>
                          setProductSort(
                            e.target.value as 'newest' | 'oldest' | 'name_asc' | 'name_desc'
                          )
                        }
                        className="min-h-[38px] pl-8 pr-3 rounded-xl border border-[#D4D0C5] bg-white text-xs font-medium cursor-pointer"
                      >
                        <option value="newest">Sort: Latest to Oldest</option>
                        <option value="oldest">Sort: Oldest to Latest</option>
                        <option value="name_asc">Sort: Title (A–Z)</option>
                        <option value="name_desc">Sort: Title (Z–A)</option>
                      </select>
                    </div>
                    <div className="relative">
                      <Search
                        size={14}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7075]"
                      />
                      <input
                        type="text"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        placeholder="Search items or seller..."
                        className="w-full sm:w-56 min-h-[38px] pl-8 pr-3 rounded-xl border border-[#D4D0C5] text-xs"
                      />
                    </div>
                  </div>
                </div>

                {filteredProducts.length === 0 ? (
                  <p className="text-sm text-[#5E6266]">No products match your search.</p>
                ) : (
                  <div className="divide-y divide-[#F0EEE8]">
                    {filteredProducts.map((prod: MarketplaceProduct) => {
                      const flagCount = openFlagsByTargetId.get(prod.id) || 0;
                      const isSold = prod.status === 'sold';
                      return (
                        <div
                          key={prod.id}
                          className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {prod.photos[0] && (
                              <img
                                src={prod.photos[0]}
                                alt={prod.title}
                                className="w-16 h-12 rounded-lg object-cover shrink-0 border border-[#E5E3DC]"
                              />
                            )}
                            <div className="min-w-0">
                              <p className="text-xs text-[#5E6266] font-mono flex flex-wrap items-center gap-1.5">
                                <span>
                                  {prod.category} · {prod.area} ·{' '}
                                  <strong className={isSold ? 'text-[#DC2626]' : 'text-[#1B5E3F]'}>
                                    {isSold ? 'SOLD' : 'AVAILABLE'}
                                  </strong>
                                </span>
                                {prod.hiddenFromPublic && (
                                  <span className="text-[#6B7075]">· SELLER ARCHIVED</span>
                                )}
                                {flagCount > 0 && (
                                  <span className="inline-flex items-center gap-1 text-[#DC2626] font-bold">
                                    · <AlertTriangle size={12} className="text-[#DC2626]" />
                                    {flagCount} OPEN FLAG{flagCount > 1 ? 'S' : ''}
                                  </span>
                                )}
                              </p>
                              <p className="font-semibold text-sm text-[#181A1B] truncate">
                                {prod.title} —{' '}
                                {isSold ? (
                                  <>
                                    <span className="line-through text-[#6B7075]">
                                      {formatZarPrice(prod.priceZar)}
                                    </span>{' '}
                                    <span className="text-[#DC2626] font-bold">SOLD!</span>
                                  </>
                                ) : (
                                  formatZarPrice(prod.priceZar)
                                )}
                              </p>
                              <p className="text-xs text-[#42464A] truncate">
                                Seller: {prod.sellerName} ({prod.sellerPhone}) · {prod.createdAt}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
                            {onBanUser && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setBanReasonInput('');
                                  setBanModalError('');
                                  setBanTarget({
                                    targetUid: prod.sellerUid,
                                    targetEmail: prod.sellerEmail,
                                    targetPhone: prod.sellerPhone,
                                    label: `${prod.sellerName} (Seller of ${prod.title})`,
                                  });
                                }}
                                className="min-h-[38px] px-3 rounded-xl border border-[#D4D0C5] text-[#181A1B] hover:border-[#B91C1C] hover:text-[#B91C1C] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Ban size={13} />
                                <span>Ban Seller</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                handleAction(
                                  () => onDeleteProduct(prod.id),
                                  `Removed "${prod.title}" from Buy & Sell.`
                                )
                              }
                              className="min-h-[38px] px-3.5 rounded-xl border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Trash2 size={14} />
                              <span>Remove Item</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* 6. SYSTEM HEALTH, BACKEND CONNECTIVITY & CRASHES               */}
        {/* ============================================================== */}
        {section === 'system' && (
          <div className="space-y-6">
            {/* Live Connectivity & Server Telemetry */}
            <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4">
                <p className="text-xs text-[#5E6266]">Backend Status</p>
                <p className="font-mono text-xl font-bold text-[#16A34A] mt-1">
                  {health?.serverConnected ? 'CONNECTED' : 'CHECKING'}
                </p>
                <p className="text-[11px] font-mono text-[#5E6266] mt-0.5">
                  {health?.nodeVersion || 'Node'} · {health?.memoryMb ?? 0} MB RSS
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4">
                <p className="text-xs text-[#5E6266]">Server Uptime</p>
                <p className="font-mono text-xl font-bold text-[#181A1B] tabular-nums mt-1">
                  {health ? formatUptime(health.uptimeSeconds) : '—'}
                </p>
                <p className="text-[11px] font-mono text-[#5E6266] mt-0.5 truncate">
                  Since {health?.startedAt ? health.startedAt.slice(0, 16).replace('T', ' ') : '—'}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4">
                <p className="text-xs text-[#5E6266]">API Requests / Errors</p>
                <p className="font-mono text-xl font-bold text-[#181A1B] tabular-nums mt-1">
                  {health?.totalRequests ?? 0}
                  <span className="text-sm font-normal text-[#DC2626]">
                    {' '}
                    / {health?.apiErrorCount ?? 0} err
                  </span>
                </p>
                <p className="text-[11px] font-mono text-[#5E6266] mt-0.5">
                  HTTP 5xx monitored live
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4">
                <p className="text-xs text-[#5E6266]">Recorded Crashes</p>
                <p
                  className={`font-mono text-xl font-bold tabular-nums mt-1 ${
                    (health?.crashCount ?? 0) > 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
                  }`}
                >
                  {health?.crashCount ?? 0} total
                </p>
                <p className="text-[11px] font-mono text-[#5E6266] mt-0.5">
                  {unresolvedCrashes.length} unresolved
                </p>
              </div>
            </section>

            {/* Service Integration Connectivity Matrix */}
            <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4">
              <div className="border-b border-[#F0EEE8] pb-3 flex items-center gap-2">
                <Activity size={18} className="text-[#1B5E3F]" />
                <div>
                  <h2 className="font-display text-lg font-bold text-[#181A1B]">
                    Backend &amp; External Service Connectivity
                  </h2>
                  <p className="text-xs text-[#5E6266]">
                    Live status of database, smart search, restriction mode, payment gateways, and SMS providers.
                  </p>
                </div>
              </div>

              <div className="divide-y divide-[#F0EEE8] text-xs">
                {[
                  {
                    name: 'Express API Server',
                    detail: 'Handles search, payments, SMS OTP, and visitor telemetry',
                    status: health?.serverConnected ? 'CONNECTED' : 'OFFLINE',
                    ok: Boolean(health?.serverConnected),
                  },
                  {
                    name: 'Cloud Firestore Database',
                    detail: cloudSeeded
                      ? 'Seeded & synced with real-time rules deployed'
                      : 'Connected (waiting for initial sample seed)',
                    status: health?.firestoreConfigured ? 'CONNECTED' : 'NOT CONFIGURED',
                    ok: Boolean(health?.firestoreConfigured),
                  },
                  {
                    name: 'Smart Local Search',
                    detail:
                      'Phrase, synonym & profile cross-check matcher (zero external API keys)',
                    status: health?.smartSearchReady !== false ? 'ACTIVE · NO API KEY' : 'FALLBACK',
                    ok: true,
                  },
                  {
                    name: 'Restriction Mode (Safety Guard)',
                    detail:
                      'Automatically blocks drugs, prostitution/adult services, weapons, stolen goods, and scams',
                    status: 'STRICT · ACTIVE',
                    ok: true,
                  },
                  {
                    name: 'Payment Gateway (Paystack / PayFast / Yoco)',
                    detail: `Active mode: ${integrationStatus.payments.activeGateway.toUpperCase()}`,
                    status:
                      integrationStatus.payments.activeGateway === 'demo'
                        ? 'SANDBOX DEMO'
                        : 'LIVE GATEWAY',
                    ok: integrationStatus.payments.activeGateway !== 'demo',
                  },
                  {
                    name: 'SMS Verification (Twilio / Clickatell)',
                    detail: `Active mode: ${integrationStatus.sms.activeSmsProvider.toUpperCase()}`,
                    status:
                      integrationStatus.sms.activeSmsProvider === 'demo'
                        ? 'DEMO OTP'
                        : 'LIVE SMS',
                    ok: integrationStatus.sms.activeSmsProvider !== 'demo',
                  },
                ].map((row) => (
                  <div
                    key={row.name}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-semibold text-sm text-[#181A1B]">{row.name}</p>
                      <p className="text-[#5E6266]">{row.detail}</p>
                    </div>
                    <span
                      className={`font-mono font-bold text-[11px] px-2.5 py-1 rounded-md shrink-0 self-start sm:self-center ${
                        row.ok
                          ? 'bg-[#EEF5F0] text-[#16A34A]'
                          : 'bg-[#FEF9EC] text-[#D97706]'
                      }`}
                    >
                      {row.status}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* Crash & Error Log */}
            <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0EEE8] pb-3">
                <div className="flex items-center gap-2">
                  <AlertTriangle
                    size={18}
                    className={crashes.length > 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'}
                  />
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#181A1B]">
                      Crash &amp; Runtime Error Log ({crashes.length})
                    </h2>
                    <p className="text-xs text-[#5E6266]">
                      Automatic client React/JS crashes and unhandled server API exceptions.
                    </p>
                  </div>
                </div>

                {crashes.length > 0 && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleAction(
                          () => onClearCrashes(true),
                          'Cleared resolved crash entries.'
                        )
                      }
                      className="min-h-[36px] px-3 rounded-xl border border-[#D4D0C5] text-xs font-semibold cursor-pointer"
                    >
                      Clear Resolved
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleAction(() => onClearCrashes(false), 'Cleared all crash logs.')
                      }
                      className="min-h-[36px] px-3 rounded-xl border border-[#FECACA] text-[#B91C1C] text-xs font-semibold cursor-pointer"
                    >
                      Clear All
                    </button>
                  </div>
                )}
              </div>

              {crashes.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] text-sm text-[#1B5E3F] font-medium">
                  0 crashes recorded — both frontend and backend are running cleanly with zero
                  unhandled exceptions.
                </div>
              ) : (
                <div className="space-y-3">
                  {crashes.map((c) => {
                    const isExp = expandedCrashId === c.id;
                    return (
                      <div
                        key={c.id}
                        className={`p-4 rounded-xl border space-y-2 ${
                          c.resolved
                            ? 'border-[#E5E3DC] bg-[#FAF9F6] opacity-75'
                            : 'border-[#FECACA] bg-[#FEF2F2]/40'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                            <span
                              className={`font-bold px-2 py-0.5 rounded-md ${
                                c.resolved
                                  ? 'bg-[#EEF5F0] text-[#1B5E3F]'
                                  : 'bg-[#FEE2E2] text-[#B91C1C]'
                              }`}
                            >
                              {c.resolved ? 'RESOLVED' : c.severity.toUpperCase()}
                            </span>
                            <span className="text-[#42464A] uppercase">{c.source}</span>
                            <span>·</span>
                            <span className="tabular-nums text-[#5E6266]">
                              {c.timestamp.slice(0, 19).replace('T', ' ')}
                            </span>
                            {c.count > 1 && (
                              <>
                                <span>·</span>
                                <span className="font-bold text-[#DC2626] tabular-nums">
                                  {c.count}x
                                </span>
                              </>
                            )}
                            {c.path && (
                              <>
                                <span>·</span>
                                <span className="text-[#5E6266]">{c.path}</span>
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {c.stack && (
                              <button
                                type="button"
                                onClick={() => setExpandedCrashId(isExp ? null : c.id)}
                                className="min-h-[32px] px-2.5 rounded-lg border border-[#D4D0C5] bg-white text-[11px] font-medium cursor-pointer"
                              >
                                {isExp ? 'Hide stack' : 'Stack trace'}
                              </button>
                            )}
                            {!c.resolved && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  handleAction(
                                    () => onResolveCrash(c.id),
                                    'Crash marked as resolved.'
                                  )
                                }
                                className="min-h-[32px] px-2.5 rounded-lg bg-[#181A1B] text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Mark Resolved
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="text-sm font-medium text-[#181A1B] break-words">
                          {c.message}
                        </p>
                        {isExp && c.stack && (
                          <pre className="p-3 rounded-lg bg-[#181A1B] text-[#E5E7EB] text-[11px] font-mono overflow-x-auto whitespace-pre-wrap">
                            {c.stack}
                          </pre>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ============================================================== */}
        {/* 7. CATEGORIES & TOWN LEADS                                     */}
        {/* ============================================================== */}
        {section === 'categories' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#181A1B]">
                    Manage Postmasburg Categories ({state.categories.length})
                  </h2>
                  <p className="text-xs text-[#5E6266]">
                    Add new trades or rename existing ones.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    handleAction(async () => {
                      const added = await onSyncDefaultCategories();
                      setMessage(
                        added > 0
                          ? `Synced ${added} default categories to Firestore.`
                          : 'All default categories are already synced in Firestore.'
                      );
                    }, 'Default categories checked.')
                  }
                  className="min-h-[38px] px-3.5 rounded-xl border border-[#D4D0C5] hover:border-[#181A1B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw size={14} />
                  <span>Sync defaults</span>
                </button>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder="New category name (e.g. Borehole Drilling)"
                  className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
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
                  className="min-h-[42px] px-4 rounded-xl bg-[#1B5E3F] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <FolderPlus size={16} />
                  <span>Add</span>
                </button>
              </div>

              <div className="divide-y divide-[#F0EEE8] max-h-[520px] overflow-y-auto pr-1">
                {state.categories.map((cat) => {
                  const count = state.providers.filter((p) => p.category === cat).length;
                  const isRenaming = renaming?.oldName === cat;
                  return (
                    <div
                      key={cat}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      {isRenaming ? (
                        <div className="flex flex-1 items-center gap-2">
                          <input
                            type="text"
                            value={renaming.value}
                            onChange={(e) =>
                              setRenaming({ oldName: cat, value: e.target.value })
                            }
                            className="flex-1 min-h-[38px] px-3 rounded-lg border border-[#D4D0C5] text-sm"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleAction(async () => {
                                await onRenameCategory(cat, renaming.value);
                                setRenaming(null);
                              }, 'Category renamed.')
                            }
                            className="min-h-[38px] px-3 rounded-lg bg-[#181A1B] text-white text-xs font-semibold cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenaming(null)}
                            className="min-h-[38px] px-3 rounded-lg border border-[#D4D0C5] text-xs cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          <div>
                            <span className="font-medium text-sm text-[#181A1B]">{cat}</span>
                            <span className="text-xs font-mono text-[#6B7075] ml-2 tabular-nums">
                              {count}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setRenaming({ oldName: cat, value: cat })}
                              className="min-h-[34px] px-2.5 rounded-lg border border-[#D4D0C5] text-xs font-medium cursor-pointer"
                            >
                              Rename
                            </button>
                            <button
                              type="button"
                              disabled={count > 0}
                              onClick={() =>
                                handleAction(
                                  () => onDeleteCategory(cat),
                                  `Removed "${cat}".`
                                )
                              }
                              title={count > 0 ? 'Move providers first' : 'Remove unused category'}
                              className="min-h-[34px] px-2.5 rounded-lg border border-[#D4D0C5] disabled:opacity-40 text-xs text-[#B91C1C] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4">
              <div className="border-b border-[#F0EEE8] pb-3">
                <h2 className="font-display text-lg font-semibold text-[#181A1B]">
                  Unmatched Town Search Leads ({state.openTownRequests.length})
                </h2>
                <p className="text-xs text-[#5E6266]">
                  Requests residents posted when no listed business matched — signals which new
                  trades to recruit in Postmasburg.
                </p>
              </div>
              {state.openTownRequests.length === 0 ? (
                <p className="text-sm text-[#5E6266]">No town requests yet.</p>
              ) : (
                <div className="space-y-3">
                  {state.openTownRequests.map((tr) => (
                    <div
                      key={tr.id}
                      className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] p-4 space-y-1"
                    >
                      <p className="text-xs font-mono text-[#5E6266] tabular-nums">
                        {tr.createdAt} · {tr.customerName} ({tr.customerArea}) · {tr.categoryHint}
                      </p>
                      <p className="font-semibold text-sm text-[#181A1B]">
                        “{tr.searchQuery}”
                      </p>
                      <p className="text-xs text-[#42464A]">{tr.details}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {/* Admin Confirm 5-Digit Safety Business Deletion Modal */}
      {deleteTargetProvider && onDeleteProvider && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setDeleteModalError('');
              if (deleteSafetyInput.trim() !== deleteSafetyCode) {
                setDeleteModalError(`Enter the exact 5-digit safety number: ${deleteSafetyCode}`);
                return;
              }
              if (deleteReasonInput.trim().length < 5) {
                setDeleteModalError('Please enter a removal reason (at least 5 characters).');
                return;
              }
              const target = deleteTargetProvider;
              const reason = deleteReasonInput.trim();
              await handleAction(
                async () => {
                  await onDeleteProvider(target, reason);
                  setDeleteTargetProvider(null);
                },
                `Permanently deleted "${target.businessName}".`
              );
            }}
            className="bg-white rounded-2xl border border-[#E5E3DC] max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-[#B91C1C]">
                <AlertTriangle size={20} className="text-[#DC2626]" />
                <h3 className="font-display text-lg font-bold">Delete Business Listing</h3>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTargetProvider(null)}
                className="p-1 rounded-lg hover:bg-[#F3F1EB] cursor-pointer"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-[#42464A]">
              Permanently remove <strong>{deleteTargetProvider.businessName}</strong> from 8420
              Pages. Enter the 5-digit safety number and state the reason.
            </p>
            <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] text-center">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#5E6266] block">
                Safety number
              </span>
              <span className="font-mono text-2xl font-bold tracking-widest text-[#181A1B]">
                {deleteSafetyCode}
              </span>
            </div>
            <input
              type="text"
              inputMode="numeric"
              maxLength={5}
              value={deleteSafetyInput}
              onChange={(e) => setDeleteSafetyInput(e.target.value.replace(/\D/g, '').slice(0, 5))}
              placeholder="Enter 5-digit safety number"
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm font-mono"
            />
            <textarea
              rows={2}
              maxLength={400}
              value={deleteReasonInput}
              onChange={(e) => setDeleteReasonInput(e.target.value)}
              placeholder="Reason for permanent deletion *"
              className="w-full px-3.5 py-2 rounded-xl border border-[#D4D0C5] text-sm"
            />
            {deleteModalError && (
              <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-lg flex items-start gap-2">
                <AlertTriangle size={15} className="text-[#DC2626] shrink-0 mt-0.5" />
                <span>{deleteModalError}</span>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTargetProvider(null)}
                className="min-h-[40px] px-4 rounded-xl border border-[#D4D0C5] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[40px] px-4 rounded-xl bg-[#DC2626] text-white text-xs font-semibold cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Admin Two-Step Approve / Reject Confirmation Modal */}
      {confirmApprovalAction && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-[#E5E3DC] max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div
                className={`flex items-center gap-2 ${
                  confirmApprovalAction.type === 'approve' ? 'text-[#1B5E3F]' : 'text-[#B91C1C]'
                }`}
              >
                {confirmApprovalAction.type === 'approve' ? (
                  <CheckCircle2 size={20} />
                ) : (
                  <AlertTriangle size={20} className="text-[#DC2626]" />
                )}
                <h3 className="font-display text-lg font-bold">
                  {confirmApprovalAction.type === 'approve'
                    ? 'Confirm Business Approval'
                    : 'Confirm Reject / Suspend'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmApprovalAction(null)}
                className="p-1 rounded-lg hover:bg-[#F3F1EB] cursor-pointer"
                aria-label="Close confirmation"
              >
                <X size={18} />
              </button>
            </div>

            {confirmApprovalAction.type === 'approve' ? (
              <p className="text-sm text-[#42464A] leading-relaxed">
                Are you sure you want to approve{' '}
                <strong>{confirmApprovalAction.provider.businessName}</strong>? Once approved (and
                subscription is active), customers can view and contact this business on the Services
                tab.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#7F1D1D] flex items-start gap-2">
                  <AlertTriangle size={16} className="text-[#DC2626] shrink-0 mt-0.5" />
                  <span>
                    Are you sure you want to reject or suspend{' '}
                    <strong>{confirmApprovalAction.provider.businessName}</strong>? It will be
                    immediately hidden from public Services search.
                  </span>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#181A1B] mb-1">
                    Reason shown to business owner (optional)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={confirmApprovalAction.reason}
                    onChange={(e) =>
                      setConfirmApprovalAction((prev) =>
                        prev ? { ...prev, reason: e.target.value } : prev
                      )
                    }
                    placeholder="Reason for rejection or suspension..."
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D4D0C5] text-sm"
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmApprovalAction(null)}
                className="min-h-[40px] px-4 rounded-xl border border-[#D4D0C5] text-xs font-semibold cursor-pointer"
              >
                No, Go Back
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const action = confirmApprovalAction;
                  setConfirmApprovalAction(null);
                  if (action.type === 'approve') {
                    await handleAction(
                      () => onApproveProvider(action.provider.id, 'approved'),
                      `${action.provider.businessName} approved!`
                    );
                  } else {
                    const reasonText =
                      action.reason.trim() || 'Suspended / rejected by Website Owner';
                    await handleAction(
                      () => onApproveProvider(action.provider.id, 'rejected', reasonText),
                      `${action.provider.businessName} rejected & hidden.`
                    );
                  }
                }}
                className={`min-h-[40px] px-4 rounded-xl text-white text-xs font-semibold cursor-pointer ${
                  confirmApprovalAction.type === 'approve'
                    ? 'bg-[#1B5E3F] hover:bg-[#154A31]'
                    : 'bg-[#DC2626] hover:bg-[#B91C1C]'
                }`}
              >
                {confirmApprovalAction.type === 'approve'
                  ? 'Yes, Approve Business'
                  : 'Yes, Reject / Suspend'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Ban / Suspend Account Modal */}
      {banTarget && onBanUser && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBanModalError('');
              if (banReasonInput.trim().length < 5) {
                setBanModalError('Please write a clear ban reason (at least 5 characters).');
                return;
              }
              const target = banTarget;
              const reason = banReasonInput.trim();
              await handleAction(
                async () => {
                  await onBanUser({
                    targetUid: target.targetUid,
                    targetEmail: target.targetEmail,
                    targetPhone: target.targetPhone,
                    targetIdNumberHash: target.targetIdNumberHash,
                    targetBusinessName: target.targetBusinessName,
                    reason,
                  });
                  setBanTarget(null);
                },
                `Banned & suspended account for ${target.label}.`
              );
            }}
            className="bg-white rounded-2xl border border-[#E5E3DC] max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-[#B91C1C]">
                <AlertTriangle size={20} className="text-[#DC2626]" />
                <h3 className="font-display text-lg font-bold">Ban Account</h3>
              </div>
              <button
                type="button"
                onClick={() => setBanTarget(null)}
                className="p-1 rounded-lg hover:bg-[#F3F1EB] cursor-pointer"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-[#42464A]">
              Ban <strong>{banTarget.label}</strong>? This locks their account, email, phone number,
              and verified SA ID hash against re-registering or posting listings until an appeal is
              approved.
            </p>
            <textarea
              rows={3}
              maxLength={400}
              value={banReasonInput}
              onChange={(e) => setBanReasonInput(e.target.value)}
              placeholder="Explain why this account is being banned (shown to user when appealing) *"
              className="w-full px-3.5 py-2 rounded-xl border border-[#D4D0C5] text-sm"
            />
            {banModalError && (
              <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-lg flex items-start gap-2">
                <AlertTriangle size={15} className="text-[#DC2626] shrink-0 mt-0.5" />
                <span>{banModalError}</span>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBanTarget(null)}
                className="min-h-[40px] px-4 rounded-xl border border-[#D4D0C5] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[40px] px-4 rounded-xl bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
              >
                Confirm Account Ban
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
