import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  ArrowDown,
  ArrowDownAZ,
  ArrowDownZA,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  ClipboardList,
  DollarSign,
  Home,
  LogIn,
  LogOut,
  MessageSquare,
  Plus,
  Search,
  Send,
  Shield,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  AdminTelemetryPayload,
  Conversation,
  ConversationContextType,
  CustomerAccount,
  IntegrationStatus,
  ListingFlag,
  ListingFlagReason,
  ListingFlagTargetType,
  MarketplaceProduct,
  MarketplaceState,
  ProductCondition,
  ProviderProfile,
  SearchHistoryEntry,
  SearchResponse,
} from './types';
import { INITIAL_MARKETPLACE_STATE } from './data/seedData';
import { ADMIN_BOOTSTRAP_EMAIL, auth, googleProvider } from './firebase';
import {
  adminAddCategoryInCloud,
  adminDeleteCategoryInCloud,
  adminHandleReportInCloud,
  adminRenameCategoryInCloud,
  adminResolveListingFlagInCloud,
  adminSetProviderApprovalInCloud,
  adminSyncDefaultCategoriesInCloud,
  adminUpdateSubscriptionPriceInCloud,
  createListingFlagInCloud,
  createOpenTownRequestInCloud,
  createPaymentRecordInCloud,
  createProductInCloud,
  createProviderInCloud,
  createServiceRequestInCloud,
  deleteProductInCloud,
  ensureConversationInCloud,
  ensureUserDocs,
  incrementProviderViewInCloud,
  loadMarketplaceFromCloud,
  replyToReviewInCloud,
  reportReviewInCloud,
  saveUserProfileDetails,
  seedSampleDirectoryToCloud,
  submitVerifiedReviewAtomicInCloud,
  subscribeToUserConversations,
  updateProductStatusInCloud,
  updateProviderInCloud,
  updateRequestStatusInCloud,
} from './services/firestoreService';
import {
  getProviderMinPrice,
  getProviderRatingStats,
  isProviderLive,
} from './utils/profileCompleteness';
import { ProviderCard } from './components/ProviderCard';
import { ProviderQuickViewModal } from './components/ProviderQuickViewModal';
import { ProviderProfilePage } from './components/ProviderProfilePage';
import { CustomerDashboard } from './components/CustomerDashboard';
import { ProviderDashboard } from './components/ProviderDashboard';
import { ProviderOnboardingWizard } from './components/ProviderOnboardingWizard';
import { AdminPanel } from './components/AdminPanel';
import { getCategoryIcon } from './components/PortfolioVisual';
import { ProductCard, ProductsMarketplace } from './components/ProductsMarketplace';
import { SellProductModal } from './components/SellProductModal';
import { ProductDetailModal } from './components/ProductDetailModal';
import { MessengerCenter } from './components/MessengerCenter';
import { FlagListingModal } from './components/FlagListingModal';
import {
  BrowseMode,
  BrowseModeToggle,
  LISTINGS_PER_PAGE,
  PaginationBar,
} from './components/PaginationControls';

type AppView =
  | 'home'
  | 'products'
  | 'messages'
  | 'profile'
  | 'customer'
  | 'provider'
  | 'onboarding'
  | 'admin';

type ServiceSortOption =
  | 'highest_rated'
  | 'alpha_asc'
  | 'alpha_desc'
  | 'price_asc'
  | 'price_desc';

const SERVICE_SORT_OPTIONS: Array<{
  value: ServiceSortOption;
  label: string;
  showText?: boolean;
}> = [
  { value: 'highest_rated', label: 'Highest rated', showText: true },
  { value: 'alpha_asc', label: 'Alphabetically (A to Z)' },
  { value: 'alpha_desc', label: 'Reverse alphabetical (Z to A)' },
  { value: 'price_asc', label: 'Price lowest to highest' },
  { value: 'price_desc', label: 'Price highest to lowest' },
];

function renderServiceSortIcon(option: ServiceSortOption) {
  switch (option) {
    case 'alpha_asc':
      return <ArrowDownAZ size={18} />;
    case 'alpha_desc':
      return <ArrowDownZA size={18} />;
    case 'price_asc':
      return (
        <span className="inline-flex items-center -space-x-0.5">
          <DollarSign size={16} />
          <ArrowUp size={15} />
        </span>
      );
    case 'price_desc':
      return (
        <span className="inline-flex items-center -space-x-0.5">
          <DollarSign size={16} />
          <ArrowDown size={15} />
        </span>
      );
    case 'highest_rated':
    default:
      return <Star size={15} />;
  }
}

const SERVICE_AREA_FILTERS = [
  'All areas',
  'Postmasburg Town',
  'Newton',
  'Postdene',
  'Boichoko',
  'Beeshoek',
  'Groenwater',
  'Industrial',
];

const QUICK_SEARCH_EXAMPLES = [
  'my geyser is leaking',
  'someone to bake a birthday cake',
  'a plumber who works weekends',
  'help with my tax return',
  'my bakkie needs a service',
];

const DEFAULT_INTEGRATION_STATUS: IntegrationStatus = {
  payments: { payfastConfigured: false, yocoConfigured: false, activeGateway: 'demo' },
  sms: { twilioConfigured: false, clickatellConfigured: false, activeSmsProvider: 'demo' },
};

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [customer, setCustomer] = useState<CustomerAccount>({
    id: 'guest',
    uid: 'guest',
    name: 'Guest Resident',
    phone: '',
    area: 'Postmasburg Town Centre',
  });

  const [state, setState] = useState<MarketplaceState>(INITIAL_MARKETPLACE_STATE);
  const [categoryDocs, setCategoryDocs] = useState<Array<{ id: string; name: string }>>([]);
  const [cloudSeeded, setCloudSeeded] = useState(false);
  const [integrationStatus, setIntegrationStatus] = useState<IntegrationStatus>(
    DEFAULT_INTEGRATION_STATUS
  );
  const [statusBanner, setStatusBanner] = useState('');

  const [view, setView] = useState<AppView>('home');
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [selectedProviderId, setSelectedProviderId] = useState<string>('prov-1');
  const [quickViewItem, setQuickViewItem] = useState<{
    providerId: string;
    matchReason?: string;
  } | null>(null);
  const [activeProfileProviderId, setActiveProfileProviderId] = useState<string | null>(null);
  const [showSellModal, setShowSellModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<MarketplaceProduct | null>(null);
  const [flagTarget, setFlagTarget] = useState<{
    targetType: ListingFlagTargetType;
    targetId: string;
    targetName: string;
    targetOwnerUid: string;
  } | null>(null);

  // Owner Admin Telemetry state
  const [telemetry, setTelemetry] = useState<AdminTelemetryPayload | null>(null);
  const [telemetryLoading, setTelemetryLoading] = useState(false);
  const [telemetryError, setTelemetryError] = useState('');

  // In-app messenger state
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [conversationsError, setConversationsError] = useState<string | null>(null);
  const [pendingChatDraft, setPendingChatDraft] = useState<string | null>(null);

  // Search state
  const [searchInput, setSearchInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchResult, setSearchResult] = useState<SearchResponse | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedAreaFilter, setSelectedAreaFilter] = useState<string>('All areas');
  const [ratingFilter, setRatingFilter] = useState<'all' | '4_plus' | 'weekends'>('all');
  const [serviceSort, setServiceSort] = useState<ServiceSortOption>('highest_rated');
  const [filterSortTab, setFilterSortTab] = useState<'filter' | 'sort'>('filter');
  const [showAllCategoryChips, setShowAllCategoryChips] = useState(false);
  const [searchHistory, setSearchHistory] = useState<SearchHistoryEntry[]>([]);
  const [servicesBrowseMode, setServicesBrowseMode] = useState<BrowseMode>(() => {
    try {
      return localStorage.getItem('8420_services_browse_mode') === 'continuous'
        ? 'continuous'
        : 'paged';
    } catch {
      return 'paged';
    }
  });
  const [servicesPage, setServicesPage] = useState(1);
  const servicesSectionRef = useRef<HTMLElement | null>(null);

  // No-match open town request form
  const [townRequestDetails, setTownRequestDetails] = useState('');
  const [townRequestCategory, setTownRequestCategory] = useState('Plumbing');
  const [townRequestSent, setTownRequestSent] = useState(false);

  const isAdmin =
    Boolean(firebaseUser?.emailVerified) &&
    firebaseUser?.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();

  const refreshCloud = useCallback(
    async (uid?: string, adminFlag = false) => {
      try {
        const loaded = await loadMarketplaceFromCloud({ uid, isAdmin: adminFlag });
        setCloudSeeded(loaded.seeded);
        setCategoryDocs(loaded.categoryDocs);
        setState({
          providers: loaded.providers,
          categories: loaded.categories,
          requests: loaded.requests,
          reviews: loaded.reviews,
          reports: loaded.reports,
          openTownRequests: loaded.openTownRequests,
          products: loaded.products,
          listingFlags: loaded.listingFlags,
          payments: loaded.payments,
          users: loaded.users,
          subscriptionMonthlyPriceZar: loaded.monthlyPriceZar,
        });
      } catch (err) {
        console.error('Could not load Firestore state:', err);
      }
    },
    []
  );

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        const account = await ensureUserDocs(
          user.uid,
          user.displayName || 'Postmasburg Resident',
          user.email || ''
        );
        setCustomer(account);
        const adminFlag =
          Boolean(user.emailVerified) &&
          user.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();
        await refreshCloud(user.uid, adminFlag);
      } else {
        setCustomer({
          id: 'guest',
          uid: 'guest',
          name: 'Guest Resident',
          phone: '',
          area: 'Postmasburg Town Centre',
        });
        await refreshCloud(undefined, false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [refreshCloud]);

  // Subscribe to real-time in-app conversations for signed-in user
  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setConversations([]);
      setActiveConversationId(null);
      setConversationsError(null);
      return;
    }
    const unsubscribe = subscribeToUserConversations(
      firebaseUser.uid,
      (list) => {
        setConversations(list);
        setConversationsError(null);
      },
      (err) => {
        const raw = err instanceof Error ? err.message : String(err || '');
        if (raw.includes('permission') || raw.includes('PERMISSION_DENIED') || raw.startsWith('{')) {
          setConversationsError(
            'Could not sync in-app messages due to database permissions.'
          );
        } else {
          setConversationsError(raw || 'Could not load conversations.');
        }
      }
    );
    return () => {
      unsubscribe();
    };
  }, [authReady, firebaseUser]);

  const unreadMessagesCount = useMemo(() => {
    if (!firebaseUser) return 0;
    const uid = firebaseUser.uid;
    return conversations.filter((c) => {
      const isBuyer = c.buyerUid === uid;
      const myLastRead = isBuyer ? c.buyerLastReadAtMs : c.sellerLastReadAtMs;
      return Boolean(c.lastSenderUid) && c.lastSenderUid !== uid && c.lastMessageAtMs > myLastRead;
    }).length;
  }, [conversations, firebaseUser]);

  // Fetch payment & SMS gateway status
  useEffect(() => {
    fetch('/api/integrations/status')
      .then((r) => r.json())
      .then((data: IntegrationStatus) => setIntegrationStatus(data))
      .catch(() => {});
  }, []);

  // Record one site visit per browser session
  useEffect(() => {
    try {
      const sessionFlag = '8420_visit_recorded';
      if (sessionStorage.getItem(sessionFlag)) return;
      sessionStorage.setItem(sessionFlag, '1');
      let visitorId = localStorage.getItem('8420_visitor_id');
      if (!visitorId) {
        visitorId = `v_${Math.random().toString(36).slice(2, 12)}_${Date.now().toString(36)}`;
        localStorage.setItem('8420_visitor_id', visitorId);
      }
      fetch('/api/telemetry/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitorId }),
      }).catch(() => {});
    } catch {
      // Non-fatal if storage is blocked
    }
  }, []);

  const fetchOwnerTelemetry = useCallback(async () => {
    if (!firebaseUser || !isAdmin) return;
    setTelemetryLoading(true);
    setTelemetryError('');
    try {
      const token = await firebaseUser.getIdToken();
      const resp = await fetch('/api/admin/telemetry', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Could not load server telemetry.');
      }
      setTelemetry(data as AdminTelemetryPayload);
    } catch (err) {
      setTelemetryError(err instanceof Error ? err.message : 'Telemetry unavailable.');
    } finally {
      setTelemetryLoading(false);
    }
  }, [firebaseUser, isAdmin]);

  useEffect(() => {
    if (view === 'admin' && isAdmin && firebaseUser) {
      fetchOwnerTelemetry();
    }
  }, [view, isAdmin, firebaseUser, fetchOwnerTelemetry]);

  const handleResolveCrash = async (crashId: string) => {
    if (!firebaseUser || !isAdmin) return;
    const token = await firebaseUser.getIdToken();
    const resp = await fetch(`/api/admin/telemetry/crashes/${encodeURIComponent(crashId)}/resolve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || 'Could not resolve crash.');
    setTelemetry(data as AdminTelemetryPayload);
  };

  const handleClearCrashes = async (onlyResolved: boolean) => {
    if (!firebaseUser || !isAdmin) return;
    const token = await firebaseUser.getIdToken();
    const resp = await fetch('/api/admin/telemetry/crashes/clear', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ onlyResolved }),
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || 'Could not clear crashes.');
    setTelemetry(data as AdminTelemetryPayload);
  };

  // Verify PayFast/Yoco return redirect if user returned from external checkout
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const params = new URLSearchParams(window.location.search);
    const paymentState = params.get('payment');
    const checkoutId = params.get('checkoutId');
    const providerId = params.get('providerId');
    const gatewayParam = params.get('gateway');
    if (paymentState === 'success' && checkoutId && providerId) {
      fetch('/api/payments/verify-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ checkoutId }),
      })
        .then((r) => r.json())
        .then(async (res: { verified?: boolean; gateway?: 'payfast' | 'yoco' | 'demo' }) => {
          if (res.verified) {
            const subEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
              .toISOString()
              .slice(0, 10);
            await updateProviderInCloud(providerId, {
              subscriptionStatus: 'active',
              subscriptionEndsAt: subEnd,
            });
            const prov = state.providers.find((p) => p.id === providerId);
            await createPaymentRecordInCloud({
              providerId,
              businessName: prov?.businessName || 'Local Business',
              providerOwnerUid: prov?.ownerUid || firebaseUser.uid,
              gateway:
                res.gateway ||
                (gatewayParam === 'yoco'
                  ? 'yoco'
                  : gatewayParam === 'payfast'
                  ? 'payfast'
                  : 'demo'),
              amountZar: state.subscriptionMonthlyPriceZar,
              status: 'completed',
              checkoutId,
            }).catch(() => {});
            await refreshCloud(firebaseUser.uid, isAdmin);
            setStatusBanner('Payment verified! Your monthly listing subscription is now active.');
          } else {
            setStatusBanner('Payment is still pending confirmation.');
          }
          window.history.replaceState({}, document.title, window.location.pathname);
        })
        .catch(() => {});
    }
  }, [authReady, firebaseUser, isAdmin, refreshCloud, state.providers, state.subscriptionMonthlyPriceZar]);

  const formatSignInError = (err: unknown): string => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (code === 'auth/unauthorized-domain') {
      return 'This domain is not authorized for Google Sign-In in Firebase Authentication yet.';
    }
    if (code === 'auth/popup-blocked') {
      return 'Google sign-in popup was blocked by your browser. Please allow popups and try again.';
    }
    return 'Google sign-in popup was closed or blocked. Please try again.';
  };

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error('Sign-in failed:', err);
      setStatusBanner(formatSignInError(err));
    }
  };

  const handlePortalSignIn = async (targetView: AppView, forceNewLogin = false) => {
    try {
      if (!firebaseUser || forceNewLogin) {
        await signInWithPopup(auth, googleProvider);
      }
      setShowLoginModal(false);
      setView(targetView);
    } catch (err) {
      console.error('Sign-in failed:', err);
      setStatusBanner(formatSignInError(err));
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setView('home');
  };

  const liveProviders = useMemo(() => {
    return state.providers.filter((p) => isProviderLive(p));
  }, [state.providers]);

  const browsableProviders = useMemo(() => {
    const filtered = liveProviders.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (selectedAreaFilter !== 'All areas') {
        const areaHay = p.serviceArea.toLowerCase();
        const needle = selectedAreaFilter.toLowerCase();
        if (!areaHay.includes(needle)) return false;
      }
      if (ratingFilter === 'weekends') {
        const hrs = p.workingHours.toLowerCase();
        if (!hrs.includes('sat') && !hrs.includes('sun') && !hrs.includes('weekend')) {
          return false;
        }
      }
      return true;
    });

    const enriched = filtered
      .map((p) => {
        const stats = getProviderRatingStats(p.id, state.reviews);
        const minPrice = getProviderMinPrice(p);
        return { provider: p, ...stats, minPrice };
      })
      .filter((entry) => {
        if (ratingFilter === '4_plus') {
          return entry.avgRating >= 4;
        }
        return true;
      });

    return enriched.sort((a, b) => {
      switch (serviceSort) {
        case 'alpha_asc':
          return a.provider.businessName.localeCompare(b.provider.businessName);
        case 'alpha_desc':
          return b.provider.businessName.localeCompare(a.provider.businessName);
        case 'price_asc': {
          if (a.minPrice === null && b.minPrice === null) {
            return a.provider.businessName.localeCompare(b.provider.businessName);
          }
          if (a.minPrice === null) return 1;
          if (b.minPrice === null) return -1;
          if (a.minPrice !== b.minPrice) return a.minPrice - b.minPrice;
          return b.avgRating - a.avgRating;
        }
        case 'price_desc': {
          if (a.minPrice === null && b.minPrice === null) {
            return a.provider.businessName.localeCompare(b.provider.businessName);
          }
          if (a.minPrice === null) return 1;
          if (b.minPrice === null) return -1;
          if (b.minPrice !== a.minPrice) return b.minPrice - a.minPrice;
          return b.avgRating - a.avgRating;
        }
        case 'highest_rated':
        default:
          if (b.avgRating !== a.avgRating) return b.avgRating - a.avgRating;
          if (b.reviewCount !== a.reviewCount) return b.reviewCount - a.reviewCount;
          return a.provider.businessName.localeCompare(b.provider.businessName);
      }
    });
  }, [liveProviders, selectedCategory, selectedAreaFilter, ratingFilter, serviceSort, state.reviews]);

  useEffect(() => {
    setServicesPage(1);
  }, [selectedCategory, selectedAreaFilter, ratingFilter, serviceSort]);

  const totalServicePages = Math.max(1, Math.ceil(browsableProviders.length / LISTINGS_PER_PAGE));
  const safeServicesPage = Math.min(servicesPage, totalServicePages);

  const visibleServices = useMemo(() => {
    if (servicesBrowseMode === 'continuous') return browsableProviders;
    const start = (safeServicesPage - 1) * LISTINGS_PER_PAGE;
    return browsableProviders.slice(start, start + LISTINGS_PER_PAGE);
  }, [servicesBrowseMode, browsableProviders, safeServicesPage]);

  const handleServicesBrowseModeChange = (mode: BrowseMode) => {
    setServicesBrowseMode(mode);
    setServicesPage(1);
    try {
      localStorage.setItem('8420_services_browse_mode', mode);
    } catch {
      // Ignore storage failures
    }
  };

  const handleServicesPageChange = (page: number) => {
    setServicesPage(page);
    servicesSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const quickViewProvider = quickViewItem
    ? state.providers.find((p) => p.id === quickViewItem.providerId) || null
    : null;
  const activeProfileProvider = activeProfileProviderId
    ? state.providers.find((p) => p.id === activeProfileProviderId) || null
    : null;

  const runSearch = async (queryText: string) => {
    const trimmed = queryText.trim();
    if (!trimmed) return;
    setSearchInput(trimmed);
    setView('home');
    setSearching(true);
    setSearchError('');
    setTownRequestSent(false);

    try {
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: trimmed,
          providers: state.providers,
          reviews: state.reviews,
          categories: state.categories,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Search could not complete.');
      }
      const typed = data as SearchResponse;
      setSearchResult(typed);
      setTownRequestCategory(typed.suggestedCategory || state.categories[0] || 'Plumbing');
      setTownRequestDetails(trimmed);
      setSearchHistory((prev) => [
        {
          id: `hist-${Date.now()}`,
          query: trimmed,
          matchCount: typed.matches.length,
          timestamp: 'Just now',
        },
        ...prev.filter((h) => h.query.toLowerCase() !== trimmed.toLowerCase()).slice(0, 9),
      ]);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Smart search failed.');
    } finally {
      setSearching(false);
    }
  };

  const handleOpenQuickView = (providerId: string, matchReason?: string) => {
    setQuickViewItem({ providerId, matchReason });
  };

  const handleOpenFullProfile = async (providerId: string) => {
    setQuickViewItem(null);
    setActiveProfileProviderId(providerId);
    setView('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (firebaseUser && cloudSeeded) {
      await incrementProviderViewInCloud(providerId);
      setState((prev) => ({
        ...prev,
        providers: prev.providers.map((p) =>
          p.id === providerId ? { ...p, profileViews: p.profileViews + 1 } : p
        ),
      }));
    }
  };

  const handleSendRequest = async (payload: {
    providerId: string;
    serviceNeeded: string;
    details: string;
    preferredTime: string;
    customerArea: string;
  }) => {
    let activeUser = firebaseUser;
    let activeCustomer = customer;
    if (!activeUser) {
      const cred = await signInWithPopup(auth, googleProvider);
      activeUser = cred.user;
      activeCustomer = await ensureUserDocs(
        activeUser.uid,
        activeUser.displayName || 'Postmasburg Resident',
        activeUser.email || ''
      );
      setCustomer(activeCustomer);
    }
    if (!cloudSeeded) {
      throw new Error(
        'Cloud database has sample data in preview mode. Sign in as Website Owner and load sample data into Cloud Firestore first.'
      );
    }
    const provider = state.providers.find((p) => p.id === payload.providerId);
    if (!provider) throw new Error('Provider not found.');

    await createServiceRequestInCloud({
      customerUid: activeUser.uid,
      customerName: activeCustomer.name,
      customerPhone: activeCustomer.phone || 'Not provided',
      customerArea: payload.customerArea,
      provider,
      serviceNeeded: payload.serviceNeeded,
      details: payload.details,
      preferredTime: payload.preferredTime,
    });

    // Trigger optional SMS alert if Twilio/Clickatell is configured
    fetch('/api/sms/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: provider.phone,
        message: `8420 Pages: New job request from ${activeCustomer.name} (${payload.customerArea}) for ${payload.serviceNeeded}.`,
      }),
    }).catch(() => {});

    const activeAdmin =
      Boolean(activeUser.emailVerified) &&
      activeUser.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();
    await refreshCloud(activeUser.uid, activeAdmin);
  };

  const handlePostOpenTownRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchResult) return;
    if (!firebaseUser) {
      await handleSignIn();
      return;
    }
    const matching = liveProviders.filter(
      (p) => p.category.toLowerCase() === townRequestCategory.toLowerCase()
    );
    await createOpenTownRequestInCloud({
      customerUid: firebaseUser.uid,
      customerName: customer.name,
      customerArea: customer.area,
      searchQuery: searchResult.query,
      categoryHint: townRequestCategory,
      details: townRequestDetails.trim() || searchResult.query,
      matchingProviders: matching,
    });
    setTownRequestSent(true);
    await refreshCloud(firebaseUser.uid, isAdmin);
  };

  const handleActivateCheckout = async (
    provider: ProviderProfile,
    gateway: 'payfast' | 'yoco' | 'auto'
  ) => {
    const res = await fetch('/api/payments/create-checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        providerId: provider.id,
        businessName: provider.businessName,
        email: provider.email,
        amountZar: state.subscriptionMonthlyPriceZar,
        gateway,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not start checkout.');

    if (data.mode === 'yoco_redirect' && data.checkoutUrl) {
      window.location.href = data.checkoutUrl;
      return;
    }

    if (data.mode === 'payfast_form' && data.actionUrl && data.formFields) {
      const formEl = document.createElement('form');
      formEl.method = 'POST';
      formEl.action = data.actionUrl;
      Object.entries(data.formFields as Record<string, string>).forEach(([k, v]) => {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = k;
        input.value = v;
        formEl.appendChild(input);
      });
      document.body.appendChild(formEl);
      formEl.submit();
      return;
    }

    // Sandbox Demo checkout verification
    const verifyRes = await fetch('/api/payments/verify-checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ checkoutId: data.checkoutId }),
    });
    const verified = await verifyRes.json();
    if (!verifyRes.ok || !verified.verified) {
      throw new Error('Demo checkout verification failed.');
    }
    const subEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    await updateProviderInCloud(provider.id, {
      subscriptionStatus: 'active',
      subscriptionEndsAt: subEnd,
    });
    await createPaymentRecordInCloud({
      providerId: provider.id,
      businessName: provider.businessName,
      providerOwnerUid: provider.ownerUid || firebaseUser?.uid || 'unknown',
      gateway: 'demo',
      amountZar: state.subscriptionMonthlyPriceZar,
      status: 'completed',
      checkoutId: data.checkoutId,
    }).catch(() => {});
    if (firebaseUser) {
      await refreshCloud(firebaseUser.uid, isAdmin);
    }
  };

  const handleCreateProduct = async (payload: {
    sellerName: string;
    sellerPhone: string;
    sellerEmail?: string;
    title: string;
    priceZar: number;
    category: string;
    condition: ProductCondition;
    area: string;
    description: string;
    photos: string[];
    contactStartTime?: string;
    contactEndTime?: string;
    allowInAppChat?: boolean;
    allowCall?: boolean;
    allowWhatsApp?: boolean;
    allowEmail?: boolean;
  }) => {
    let activeUser = firebaseUser;
    if (!activeUser) {
      const cred = await signInWithPopup(auth, googleProvider);
      activeUser = cred.user;
      const account = await ensureUserDocs(
        activeUser.uid,
        activeUser.displayName || 'Postmasburg Resident',
        activeUser.email || ''
      );
      setCustomer(account);
    }

    const created = await createProductInCloud(activeUser.uid, payload);
    setState((prev) => ({
      ...prev,
      products: [created, ...prev.products.filter((p) => p.id !== created.id)],
    }));
    setShowSellModal(false);
    setView('products');
    setStatusBanner(`"${created.title}" is now live in Postmasburg Buy & Sell!`);
  };

  const handleToggleProductSold = async (product: MarketplaceProduct) => {
    const nextStatus: 'available' | 'sold' = product.status === 'sold' ? 'available' : 'sold';
    await updateProductStatusInCloud(product.id, nextStatus);
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) => (p.id === product.id ? { ...p, status: nextStatus } : p)),
    }));
    setSelectedProduct((prev) => (prev && prev.id === product.id ? { ...prev, status: nextStatus } : prev));
  };

  const handleDeleteProduct = async (productId: string) => {
    await deleteProductInCloud(productId);
    setState((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== productId),
    }));
    setSelectedProduct((prev) => (prev && prev.id === productId ? null : prev));
  };

  const handleStartConversation = async (params: {
    sellerUid: string;
    sellerName: string;
    contextType: ConversationContextType;
    contextId: string;
    contextTitle: string;
    initialDraftMessage?: string;
  }) => {
    let activeUser = firebaseUser;
    let activeCustomer = customer;
    if (!activeUser) {
      const cred = await signInWithPopup(auth, googleProvider);
      activeUser = cred.user;
      activeCustomer = await ensureUserDocs(
        activeUser.uid,
        activeUser.displayName || 'Postmasburg Resident',
        activeUser.email || ''
      );
      setCustomer(activeCustomer);
    }

    const sellerUid = params.sellerUid || `seller-${params.contextId}`;
    if (sellerUid === activeUser.uid) {
      setStatusBanner(
        'This is your own listing. Opened your Messages inbox so you can reply to customers.'
      );
      setQuickViewItem(null);
      setSelectedProduct(null);
      setView('messages');
      return;
    }

    const conv = await ensureConversationInCloud({
      buyerUid: activeUser.uid,
      buyerName: activeCustomer.name || activeUser.displayName || 'Postmasburg Resident',
      sellerUid,
      sellerName: params.sellerName,
      contextType: params.contextType,
      contextId: params.contextId,
      contextTitle: params.contextTitle,
    });

    if (params.initialDraftMessage) {
      setPendingChatDraft(params.initialDraftMessage);
    }
    setConversations((prev) => [conv, ...prev.filter((c) => c.id !== conv.id)]);
    setActiveConversationId(conv.id);
    setQuickViewItem(null);
    setSelectedProduct(null);
    setView('messages');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const availableProducts = useMemo(
    () => state.products.filter((p) => p.status === 'available'),
    [state.products]
  );

  const isBusinessPortal = view === 'provider' || view === 'onboarding';
  const isOwnerPortal = view === 'admin';

  return (
    <div className="min-h-screen flex flex-col bg-[#F9F9F7] text-[#181A1B] pb-20 md:pb-0">
      {/* SEPARATE PORTAL TOP HEADERS */}
      {isOwnerPortal ? (
        <header className="bg-[#181A1B] text-white border-b border-[#2D3134]">
          <div className="max-w-6xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <Shield size={20} className="text-[#4ADE80] shrink-0" />
              <div className="min-w-0">
                <span className="font-display text-base sm:text-lg font-bold tracking-tight block truncate">
                  8420 Pages · Website Owner Portal
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setView('home')}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-white/25 hover:bg-white/10 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft size={15} />
                <span>Public Website</span>
              </button>
              {firebaseUser ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <LogOut size={14} />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <LogIn size={14} />
                  <span>Owner Sign In</span>
                </button>
              )}
            </div>
          </div>
        </header>
      ) : isBusinessPortal ? (
        <header className="bg-[#14281D] text-white border-b border-[#214230]">
          <div className="max-w-6xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <Store size={20} className="text-[#86EFAC] shrink-0" />
              <div className="min-w-0">
                <span className="font-display text-base sm:text-lg font-bold tracking-tight block truncate">
                  8420 Pages · Business Owner Portal
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setView('messages')}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-white/25 hover:bg-white/10 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <MessageSquare size={15} />
                <span>Messages{unreadMessagesCount > 0 ? ` (${unreadMessagesCount})` : ''}</span>
              </button>
              <button
                type="button"
                onClick={() => setView('home')}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-white/25 hover:bg-white/10 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft size={15} />
                <span>Public Website</span>
              </button>
              {firebaseUser ? (
                <button
                  type="button"
                  onClick={() => setShowLoginModal(true)}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  {firebaseUser.email?.split('@')[0] || 'Account'} · Switch
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <LogIn size={14} />
                  <span>Business Sign In</span>
                </button>
              )}
            </div>
          </div>
        </header>
      ) : (
        <header className="bg-white border-b border-[#E5E3DC]">
          <div className="max-w-6xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-6">
            <button
              type="button"
              onClick={() => setView('home')}
              className="font-display text-xl font-bold tracking-tight text-[#181A1B] whitespace-nowrap shrink-0 cursor-pointer"
            >
              8420 Pages
            </button>

            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5E6266]">
              <button
                type="button"
                onClick={() => setView('home')}
                className={`hover:text-[#181A1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'home' || view === 'profile'
                    ? 'text-[#1B5E3F] underline underline-offset-8'
                    : ''
                }`}
              >
                Services
              </button>
              <button
                type="button"
                onClick={() => setView('products')}
                className={`hover:text-[#181A1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'products' ? 'text-[#1B5E3F] underline underline-offset-8' : ''
                }`}
              >
                Buy &amp; Sell
              </button>
              <button
                type="button"
                onClick={() => setView('messages')}
                className={`hover:text-[#181A1B] transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
                  view === 'messages' ? 'text-[#1B5E3F] underline underline-offset-8' : ''
                }`}
              >
                <span>Messages</span>
                {unreadMessagesCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-[#1B5E3F] text-white text-[10px] font-bold leading-none tabular-nums">
                    {unreadMessagesCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setView('customer')}
                className={`hover:text-[#181A1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'customer' ? 'text-[#1B5E3F] underline underline-offset-8' : ''
                }`}
              >
                My Bookings
              </button>
              <button
                type="button"
                onClick={() => setView('provider')}
                className="hover:text-[#181A1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Business Portal
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setView('admin')}
                  className="text-[#1B5E3F] font-semibold hover:text-[#154A31] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Owner Admin
                </button>
              )}
            </nav>

            <div className="flex items-center gap-2.5 shrink-0">
              {firebaseUser ? (
                <>
                  <button
                    type="button"
                    onClick={() => setView('onboarding')}
                    className="hidden sm:inline-flex min-h-[40px] px-3.5 py-2 rounded-xl border border-[#1B5E3F] text-[#1B5E3F] hover:bg-[#EEF5F0] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    List Your Business
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLoginModal(true)}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#181A1B] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {customer.name.split(' ')[0]} · Portals
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setView('onboarding')}
                    className="hidden sm:inline-flex min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D4D0C5] text-[#181A1B] hover:border-[#181A1B] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    List Your Business
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLoginModal(true)}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <LogIn size={16} />
                    <span>Sign In</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </header>
      )}

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 md:px-6 py-6 md:py-8 space-y-6">
        {/* Account & Cloud Status Toolbar (shown when signed in or inside private portals) */}
        {authReady && (firebaseUser || isBusinessPortal || isOwnerPortal) && (
          <div className="bg-white rounded-2xl border border-[#E5E3DC] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {firebaseUser ? (
              <>
                <p className="text-sm text-[#42464A]">
                  Signed in as <strong className="text-[#181A1B]">{customer.name}</strong>{' '}
                  <span className="text-[#6B7075]">
                    ({firebaseUser.email}) {isAdmin ? '· Website Owner' : ''}
                  </span>
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {!cloudSeeded && isAdmin && (
                    <button
                      type="button"
                      onClick={async () => {
                        setStatusBanner('Loading 19 Postmasburg sample businesses into Cloud Firestore...');
                        try {
                          await seedSampleDirectoryToCloud(false);
                          await refreshCloud(firebaseUser.uid, isAdmin);
                          setStatusBanner('Sample Postmasburg businesses loaded into Cloud Firestore!');
                        } catch (err) {
                          setStatusBanner(
                            err instanceof Error
                              ? `Could not load cloud data: ${err.message}`
                              : 'Could not load cloud data.'
                          );
                        }
                      }}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                    >
                      Load Sample Businesses into Cloud
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowLoginModal(true)}
                    className="min-h-[38px] px-3.5 rounded-xl border border-[#D4D0C5] text-xs font-medium cursor-pointer"
                  >
                    Switch portal / account
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="min-h-[38px] px-3.5 rounded-xl border border-[#D4D0C5] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut size={14} />
                    <span>Sign out</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm text-[#42464A]">
                  Sign in with your Google account to access this portal.
                </p>
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="min-h-[38px] px-4 rounded-xl bg-[#1B5E3F] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
                >
                  <LogIn size={14} />
                  <span>Sign in with Google</span>
                </button>
              </>
            )}
          </div>
        )}

        {statusBanner && (
          <div className="p-3.5 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] flex items-center justify-between gap-3 text-sm font-medium text-[#1B5E3F]">
            <span>{statusBanner}</span>
            <button
              type="button"
              onClick={() => setStatusBanner('')}
              className="text-xs underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* HOME VIEW (SERVICES SECTION) */}
        {view === 'home' && (
          <div className="space-y-10">
            <section className="rounded-3xl overflow-hidden border border-[#E5E3DC] bg-[#181A1B] relative">
              <img
                src="/src/assets/images/postmasburg_hero_town_1796719209603.jpg"
                alt="Postmasburg main street in morning sunlight"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-55"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#111314]/95 via-[#111314]/75 to-[#111314]/55"
                aria-hidden="true"
              />

              <div className="relative z-10 p-6 sm:p-8 md:p-12 max-w-3xl space-y-5">
                <div className="space-y-2.5">
                  <p className="text-sm font-medium text-[#D5E8DC]">
                    Postmasburg (8420) Local Directory · {liveProviders.length} verified businesses
                  </p>
                  <h1 className="font-display text-3xl sm:text-4xl md:text-5xl font-bold text-white leading-[1.12] [text-wrap:balance]">
                    Tell us what you need help with in Postmasburg
                  </h1>
                  <p className="text-base text-[#E5E7EB] leading-relaxed max-w-2xl">
                    Type in your own everyday words. We match you with trusted local plumbers,
                    bakers, mechanics, electricians, and tutors with verified reviews.
                  </p>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runSearch(searchInput);
                  }}
                  className="bg-white rounded-2xl p-2 flex flex-col sm:flex-row gap-2 shadow-lg"
                >
                  <div className="flex-1 flex items-center gap-3 px-3">
                    <Search size={20} className="text-[#5E6266] shrink-0" />
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="e.g. my geyser is leaking, or a baker for a birthday cake"
                      aria-label="Describe what service you need"
                      className="w-full min-h-[48px] text-base text-[#181A1B] placeholder:text-[#7A7E82] focus:outline-none bg-transparent"
                    />
                    {searchInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchInput('');
                          setSearchResult(null);
                          setSearchError('');
                        }}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#6B7075] hover:text-[#181A1B] cursor-pointer"
                        aria-label="Clear search"
                      >
                        <X size={18} />
                      </button>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={searching}
                    className="min-h-[48px] px-6 py-3 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] disabled:opacity-60 text-white font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Sparkles size={18} />
                    <span>{searching ? 'Searching...' : 'Find Help'}</span>
                  </button>
                </form>

                <div className="space-y-2">
                  <p className="text-xs text-[#D1D5DB]">Tap an example to try smart search:</p>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_SEARCH_EXAMPLES.map((example) => (
                      <button
                        key={example}
                        type="button"
                        onClick={() => runSearch(example)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white/14 hover:bg-white/24 text-white text-xs sm:text-sm font-medium border border-white/20 transition-colors cursor-pointer"
                      >
                        “{example}”
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {searchError && (
              <div className="p-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
                {searchError}
              </div>
            )}

            {searchResult && (
              <section className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#1B5E3F]">
                      Smart search results · Ranked by best fit, verified rating &amp; reviews
                    </p>
                    <h2 className="font-display text-2xl font-bold text-[#181A1B]">
                      Results for “{searchResult.query}”
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSearchResult(null)}
                    className="min-h-[40px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm font-medium cursor-pointer"
                  >
                    Show all businesses
                  </button>
                </div>

                {searchResult.noGoodMatch || searchResult.matches.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-[#E5E3DC] p-6 md:p-8 space-y-5">
                    <div className="space-y-1.5 max-w-2xl">
                      <h3 className="font-display text-xl font-bold text-[#181A1B]">
                        No exact match listed yet
                      </h3>
                      <p className="text-sm md:text-base text-[#42464A] leading-relaxed">
                        {searchResult.helpfulMessage}
                      </p>
                    </div>

                    {townRequestSent ? (
                      <div className="p-4 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] text-sm text-[#1B5E3F] font-medium">
                        Your town request is saved! Matching Postmasburg providers will see it in
                        their dashboard.
                      </div>
                    ) : (
                      <form
                        onSubmit={handlePostOpenTownRequest}
                        className="p-5 rounded-2xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-4 max-w-2xl"
                      >
                        <p className="font-semibold text-sm text-[#181A1B]">
                          Post a request to notify matching Postmasburg providers
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium mb-1">
                              Closest category
                            </label>
                            <select
                              value={townRequestCategory}
                              onChange={(e) => setTownRequestCategory(e.target.value)}
                              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                            >
                              {state.categories.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-medium mb-1">Your area</label>
                            <input
                              type="text"
                              readOnly
                              value={customer.area}
                              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D4D0C5] bg-white/70 text-sm text-[#5E6266]"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1">
                            Tell providers what you need
                          </label>
                          <textarea
                            rows={2}
                            value={townRequestDetails}
                            onChange={(e) => setTownRequestDetails(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                          />
                        </div>
                        <button
                          type="submit"
                          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                        >
                          <Send size={16} />
                          <span>
                            {firebaseUser
                              ? 'Notify matching providers'
                              : 'Sign in & notify matching providers'}
                          </span>
                        </button>
                      </form>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {searchResult.matches.map((m) => (
                      <ProviderCard
                        key={m.provider.id}
                        provider={m.provider}
                        avgRating={m.avgRating}
                        reviewCount={m.reviewCount}
                        matchReason={m.reason}
                        onSelect={(p) => handleOpenQuickView(p.id, m.reason)}
                      />
                    ))}
                  </div>
                )}
              </section>
            )}

            <section ref={servicesSectionRef} className="space-y-5 scroll-mt-4">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#181A1B]">
                    Browse trusted Postmasburg businesses
                  </h2>
                  <p className="text-sm text-[#5E6266] mt-0.5">
                    Only 100% complete, phone-verified, admin-approved businesses with active
                    listings appear here.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm font-medium text-[#5E6266] tabular-nums">
                    {browsableProviders.length === 0
                      ? `0 of ${liveProviders.length} live`
                      : servicesBrowseMode === 'continuous'
                      ? `Showing all ${browsableProviders.length} of ${liveProviders.length} live`
                      : `Showing ${(safeServicesPage - 1) * LISTINGS_PER_PAGE + 1}–${Math.min(
                          safeServicesPage * LISTINGS_PER_PAGE,
                          browsableProviders.length
                        )} of ${browsableProviders.length} live`}
                  </span>
                  <BrowseModeToggle
                    mode={servicesBrowseMode}
                    onChange={handleServicesBrowseModeChange}
                  />
                </div>
              </div>

              {/* FILTER & SORTER TABS PANEL */}
              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0EEE8] pb-3">
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC]">
                    <button
                      type="button"
                      onClick={() => setFilterSortTab('filter')}
                      className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        filterSortTab === 'filter'
                          ? 'bg-[#181A1B] text-white'
                          : 'text-[#5E6266] hover:text-[#181A1B]'
                      }`}
                    >
                      <SlidersHorizontal size={14} />
                      <span>Filter</span>
                      {(selectedCategory !== 'All' ||
                        selectedAreaFilter !== 'All areas' ||
                        ratingFilter !== 'all') && (
                        <span className="ml-0.5 px-1.5 py-0.5 rounded-md bg-[#1B5E3F] text-white text-[10px] font-bold">
                          {[
                            selectedCategory !== 'All',
                            selectedAreaFilter !== 'All areas',
                            ratingFilter !== 'all',
                          ].filter(Boolean).length}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterSortTab('sort')}
                      className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        filterSortTab === 'sort'
                          ? 'bg-[#1B5E3F] text-white'
                          : 'text-[#5E6266] hover:text-[#181A1B]'
                      }`}
                    >
                      <ArrowUpDown size={14} />
                      <span>Sort</span>
                      <span className="inline-flex items-center opacity-90">
                        {renderServiceSortIcon(serviceSort)}
                      </span>
                    </button>
                  </div>

                  {(selectedCategory !== 'All' ||
                    selectedAreaFilter !== 'All areas' ||
                    ratingFilter !== 'all' ||
                    serviceSort !== 'highest_rated') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('All');
                        setSelectedAreaFilter('All areas');
                        setRatingFilter('all');
                        setServiceSort('highest_rated');
                      }}
                      className="min-h-[36px] px-3 rounded-lg border border-[#D4D0C5] hover:border-[#181A1B] text-xs font-medium text-[#42464A] cursor-pointer"
                    >
                      Reset filters &amp; sort
                    </button>
                  )}
                </div>

                {filterSortTab === 'filter' ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label
                          htmlFor="service-cat-select"
                          className="block text-xs font-semibold text-[#5E6266] mb-1"
                        >
                          Category ({state.categories.length} trades)
                        </label>
                        <select
                          id="service-cat-select"
                          value={selectedCategory}
                          onChange={(e) => setSelectedCategory(e.target.value)}
                          className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm text-[#181A1B]"
                        >
                          <option value="All">All Categories ({liveProviders.length})</option>
                          {state.categories.map((cat) => {
                            const count = liveProviders.filter((p) => p.category === cat).length;
                            return (
                              <option key={cat} value={cat}>
                                {cat} ({count})
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="service-area-select"
                          className="block text-xs font-semibold text-[#5E6266] mb-1"
                        >
                          Postmasburg Area
                        </label>
                        <select
                          id="service-area-select"
                          value={selectedAreaFilter}
                          onChange={(e) => setSelectedAreaFilter(e.target.value)}
                          className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm text-[#181A1B]"
                        >
                          {SERVICE_AREA_FILTERS.map((area) => (
                            <option key={area} value={area}>
                              {area}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="service-rating-select"
                          className="block text-xs font-semibold text-[#5E6266] mb-1"
                        >
                          Rating &amp; Availability
                        </label>
                        <select
                          id="service-rating-select"
                          value={ratingFilter}
                          onChange={(e) =>
                            setRatingFilter(e.target.value as 'all' | '4_plus' | 'weekends')
                          }
                          className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm text-[#181A1B]"
                        >
                          <option value="all">All ratings &amp; hours</option>
                          <option value="4_plus">4.0★ &amp; above only</option>
                          <option value="weekends">Open weekends (Sat/Sun)</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#5E6266]">
                          Quick category browse
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowAllCategoryChips((prev) => !prev)}
                          className="text-xs font-semibold text-[#1B5E3F] hover:underline cursor-pointer"
                        >
                          {showAllCategoryChips
                            ? 'Collapse categories'
                            : `Show all ${state.categories.length} categories`}
                        </button>
                      </div>

                      <div
                        className={
                          showAllCategoryChips
                            ? 'flex flex-wrap items-center gap-2'
                            : 'flex items-center gap-2 overflow-x-auto pb-1'
                        }
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedCategory('All')}
                          className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            selectedCategory === 'All'
                              ? 'bg-[#181A1B] text-white'
                              : 'bg-[#FAF9F6] border border-[#E5E3DC] text-[#42464A] hover:border-[#181A1B]'
                          }`}
                        >
                          All Categories ({liveProviders.length})
                        </button>
                        {state.categories.map((cat) => {
                          const Icon = getCategoryIcon(cat);
                          const count = liveProviders.filter((p) => p.category === cat).length;
                          const active = selectedCategory === cat;
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => setSelectedCategory(cat)}
                              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#1B5E3F] text-white'
                                  : 'bg-[#FAF9F6] border border-[#E5E3DC] text-[#42464A] hover:border-[#1B5E3F]'
                              }`}
                            >
                              <Icon size={14} />
                              <span>
                                {cat} ({count})
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold text-[#5E6266]">
                      Sort Postmasburg services by
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      {SERVICE_SORT_OPTIONS.map((option) => {
                        const active = serviceSort === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => setServiceSort(option.value)}
                            aria-pressed={active}
                            aria-label={option.label}
                            title={option.label}
                            className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#1B5E3F] text-white'
                                : 'bg-[#FAF9F6] border border-[#E5E3DC] text-[#42464A] hover:border-[#181A1B]'
                            }`}
                          >
                            {renderServiceSortIcon(option.value)}
                            {option.showText && <span>{option.label}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {browsableProviders.length === 0 ? (
                <div className="bg-white rounded-2xl border border-[#E5E3DC] p-8 text-center space-y-3">
                  <p className="font-display text-lg font-bold text-[#181A1B]">
                    No listed businesses match those filters yet
                  </p>
                  <p className="text-sm text-[#5E6266] max-w-md mx-auto">
                    Try resetting your category, area, or rating filter, or post a smart search
                    above to notify local providers.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('All');
                      setSelectedAreaFilter('All areas');
                      setRatingFilter('all');
                    }}
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-[#181A1B] text-white text-sm font-semibold cursor-pointer"
                  >
                    Show all live businesses
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {visibleServices.map(({ provider, avgRating, reviewCount }) => (
                    <ProviderCard
                      key={provider.id}
                      provider={provider}
                      avgRating={avgRating}
                      reviewCount={reviewCount}
                      onSelect={(p) => handleOpenQuickView(p.id)}
                    />
                  ))}
                </div>
              )}

              {servicesBrowseMode === 'paged' && (
                <PaginationBar
                  currentPage={safeServicesPage}
                  totalItems={browsableProviders.length}
                  onPageChange={handleServicesPageChange}
                  itemLabel="businesses"
                />
              )}
            </section>

            {/* BUY & SELL PREVIEW STRIP ON HOME PAGE */}
            <section className="pt-4 border-t border-[#E5E3DC] space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#1B5E3F]">
                    Free Postmasburg Marketplace
                  </p>
                  <h2 className="font-display text-2xl font-bold text-[#181A1B]">
                    Latest items for sale in 8420
                  </h2>
                  <p className="text-sm text-[#5E6266] mt-0.5">
                    Post used furniture, tools, appliances, or free giveaways to neighbours at zero cost.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowSellModal(true)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus size={16} />
                    <span>Post Item Free</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setView('products');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D4D0C5] hover:border-[#181A1B] bg-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>See all items ({state.products.length})</span>
                    <ArrowRight size={16} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {availableProducts.slice(0, 3).map((prod) => (
                  <ProductCard
                    key={prod.id}
                    product={prod}
                    onSelect={(p) => setSelectedProduct(p)}
                  />
                ))}
              </div>
            </section>
          </div>
        )}

        {/* BUY & SELL PRODUCTS VIEW */}
        {view === 'products' && (
          <ProductsMarketplace
            products={state.products}
            currentUserUid={firebaseUser?.uid || null}
            onSelectProduct={(p) => setSelectedProduct(p)}
            onOpenSellModal={() => setShowSellModal(true)}
          />
        )}

        {/* IN-APP MESSENGER VIEW */}
        {view === 'messages' && (
          <MessengerCenter
            conversations={conversations}
            currentUserUid={firebaseUser?.uid || null}
            currentUserName={customer.name}
            isSignedIn={Boolean(firebaseUser)}
            activeConversationId={activeConversationId}
            onSelectConversation={setActiveConversationId}
            onSignIn={handleSignIn}
            conversationsError={conversationsError}
            pendingDraftMessage={pendingChatDraft}
            onConsumePendingDraft={() => setPendingChatDraft(null)}
            onOpenListingContext={(conv) => {
              if (conv.contextType === 'product') {
                const prod = state.products.find((p) => p.id === conv.contextId);
                setView('products');
                if (prod) setSelectedProduct(prod);
              } else if (conv.contextType === 'service') {
                const prov = state.providers.find((p) => p.id === conv.contextId);
                if (prov) {
                  handleOpenFullProfile(prov.id);
                } else {
                  setView('home');
                }
              } else {
                setView('home');
              }
            }}
          />
        )}

        {/* FULL COMPANY PROFILE & BOOKING VIEW */}
        {view === 'profile' && activeProfileProvider && (
          <ProviderProfilePage
            provider={activeProfileProvider}
            reviews={state.reviews}
            requests={state.requests}
            customer={customer}
            onBack={() => setView('home')}
            onContactInApp={(prov, initialDraftMessage) =>
              handleStartConversation({
                sellerUid: prov.ownerUid,
                sellerName: prov.businessName,
                contextType: 'service',
                contextId: prov.id,
                contextTitle: prov.businessName,
                initialDraftMessage,
              })
            }
            onSendRequest={handleSendRequest}
            onReportReview={async (reviewId, reason) => {
              if (!firebaseUser) {
                await handleSignIn();
                return;
              }
              const rev = state.reviews.find((r) => r.id === reviewId);
              if (!rev) return;
              await reportReviewInCloud({
                review: rev,
                providerName: activeProfileProvider.businessName,
                reporterUid: firebaseUser.uid,
                reporterRole: 'customer',
                reporterName: customer.name,
                reason,
              });
              await refreshCloud(firebaseUser.uid, isAdmin);
            }}
            onFlagProvider={(prov) =>
              setFlagTarget({
                targetType: 'provider',
                targetId: prov.id,
                targetName: prov.businessName,
                targetOwnerUid: prov.ownerUid,
              })
            }
          />
        )}

        {/* CUSTOMER DASHBOARD */}
        {view === 'customer' && (
          <CustomerDashboard
            customer={customer}
            isSignedIn={Boolean(firebaseUser)}
            onSignIn={handleSignIn}
            onSaveProfile={async (displayName, area, phone) => {
              if (!firebaseUser) return;
              await saveUserProfileDetails(
                firebaseUser.uid,
                displayName,
                area,
                phone,
                firebaseUser.email || ''
              );
              setCustomer((prev) => ({ ...prev, name: displayName, area, phone }));
            }}
            requests={state.requests}
            openTownRequests={state.openTownRequests}
            reviews={state.reviews}
            providers={state.providers}
            products={state.products}
            searchHistory={searchHistory}
            onConfirmCompleted={async (requestId) => {
              await updateRequestStatusInCloud(requestId, 'customer_confirmed');
              if (firebaseUser) await refreshCloud(firebaseUser.uid, isAdmin);
            }}
            onSubmitReview={async ({ requestId, rating, comment }) => {
              if (!firebaseUser) return;
              const req = state.requests.find((r) => r.id === requestId);
              if (!req) throw new Error('Request not found.');
              await submitVerifiedReviewAtomicInCloud({
                request: req,
                customerUid: firebaseUser.uid,
                rating,
                comment,
              });
              await refreshCloud(firebaseUser.uid, isAdmin);
            }}
            onRunHistorySearch={(q) => runSearch(q)}
            onOpenProvider={(id) => handleOpenFullProfile(id)}
            onSelectProduct={(p) => setSelectedProduct(p)}
            onOpenSellModal={() => setShowSellModal(true)}
            unreadMessagesCount={unreadMessagesCount}
            onOpenMessages={() => setView('messages')}
          />
        )}

        {/* PROVIDER DASHBOARD */}
        {view === 'provider' && (
          <ProviderDashboard
            providers={state.providers}
            products={state.products}
            currentUserUid={firebaseUser?.uid || null}
            isAdmin={isAdmin}
            isSignedIn={Boolean(firebaseUser)}
            selectedProviderId={selectedProviderId}
            onSelectProviderId={setSelectedProviderId}
            onSignIn={handleSignIn}
            categories={state.categories}
            requests={state.requests}
            openTownRequests={state.openTownRequests}
            reviews={state.reviews}
            monthlyPriceZar={state.subscriptionMonthlyPriceZar}
            integrationStatus={integrationStatus}
            onStartNewProvider={() => setView('onboarding')}
            onOpenSellModal={() => setShowSellModal(true)}
            onSelectProduct={(p) => setSelectedProduct(p)}
            onToggleProductSold={handleToggleProductSold}
            onDeleteProduct={handleDeleteProduct}
            onUpdateRequestStatus={async (requestId, status) => {
              await updateRequestStatusInCloud(requestId, status);
              if (firebaseUser) await refreshCloud(firebaseUser.uid, isAdmin);
            }}
            onReplyReview={async (reviewId, _providerId, reply) => {
              await replyToReviewInCloud(reviewId, reply);
              if (firebaseUser) await refreshCloud(firebaseUser.uid, isAdmin);
            }}
            onReportReview={async (reviewId, reason, reporterName) => {
              if (!firebaseUser) return;
              const rev = state.reviews.find((r) => r.id === reviewId);
              if (!rev) return;
              const prov = state.providers.find((p) => p.id === rev.providerId);
              await reportReviewInCloud({
                review: rev,
                providerName: prov?.businessName || 'Local Provider',
                reporterUid: firebaseUser.uid,
                reporterRole: 'provider',
                reporterName,
                reason,
              });
              await refreshCloud(firebaseUser.uid, isAdmin);
            }}
            onSaveProfile={async (providerId, updates) => {
              await updateProviderInCloud(providerId, updates);
              if (firebaseUser) await refreshCloud(firebaseUser.uid, isAdmin);
            }}
            onActivateCheckout={handleActivateCheckout}
            onExpireSubscription={async (providerId) => {
              await updateProviderInCloud(providerId, {
                subscriptionStatus: 'expired',
                subscriptionEndsAt: new Date(Date.now() - 86400000).toISOString().slice(0, 10),
              });
              if (firebaseUser) await refreshCloud(firebaseUser.uid, isAdmin);
            }}
            unreadMessagesCount={unreadMessagesCount}
            onOpenMessages={() => setView('messages')}
          />
        )}

        {/* PROVIDER ONBOARDING WIZARD */}
        {view === 'onboarding' && (
          <ProviderOnboardingWizard
            categories={state.categories}
            monthlyPriceZar={state.subscriptionMonthlyPriceZar}
            isSignedIn={Boolean(firebaseUser)}
            userEmail={firebaseUser?.email || ''}
            userName={firebaseUser?.displayName || ''}
            integrationStatus={integrationStatus}
            onSignIn={handleSignIn}
            onCancel={() => setView('provider')}
            onCompleteSignup={async (providerData: Partial<ProviderProfile>) => {
              if (!firebaseUser) throw new Error('Please sign in with Google first.');
              const created = await createProviderInCloud(firebaseUser.uid, providerData);
              await refreshCloud(firebaseUser.uid, isAdmin);
              setSelectedProviderId(created.id);
              return created;
            }}
            onActivateCheckout={handleActivateCheckout}
          />
        )}

        {/* ADMIN PANEL */}
        {view === 'admin' && (
          <AdminPanel
            state={state}
            isAdmin={isAdmin}
            isSignedIn={Boolean(firebaseUser)}
            cloudSeeded={cloudSeeded}
            integrationStatus={integrationStatus}
            telemetry={telemetry}
            telemetryLoading={telemetryLoading}
            telemetryError={telemetryError}
            onRefreshTelemetry={fetchOwnerTelemetry}
            onResolveCrash={handleResolveCrash}
            onClearCrashes={handleClearCrashes}
            onSignIn={handleSignIn}
            onSeedCloud={async () => {
              await seedSampleDirectoryToCloud(false);
              if (firebaseUser) await refreshCloud(firebaseUser.uid, isAdmin);
            }}
            onApproveProvider={async (id, approvalStatus, rejectionReason) => {
              if (!cloudSeeded && isAdmin) {
                await seedSampleDirectoryToCloud(false);
              }
              await adminSetProviderApprovalInCloud(id, approvalStatus, rejectionReason);
              if (firebaseUser) await refreshCloud(firebaseUser.uid, isAdmin);
            }}
            onToggleSubscription={async (id, action) => {
              if (!cloudSeeded && isAdmin) {
                await seedSampleDirectoryToCloud(false);
              }
              await updateProviderInCloud(id, {
                subscriptionStatus: action === 'activate' ? 'active' : 'expired',
                subscriptionEndsAt:
                  action === 'activate'
                    ? new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
                    : new Date(Date.now() - 86400000).toISOString().slice(0, 10),
              });
              if (firebaseUser) await refreshCloud(firebaseUser.uid, isAdmin);
            }}
            onRecordManualPayment={async (provider, amountZar) => {
              if (!cloudSeeded && isAdmin) {
                await seedSampleDirectoryToCloud(false);
              }
              const subEnd = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
              await updateProviderInCloud(provider.id, {
                subscriptionStatus: 'active',
                subscriptionEndsAt: subEnd,
              });
              await createPaymentRecordInCloud({
                providerId: provider.id,
                businessName: provider.businessName,
                providerOwnerUid: provider.ownerUid || firebaseUser?.uid || 'unknown',
                gateway: 'manual',
                amountZar,
                status: 'completed',
              });
              if (firebaseUser) await refreshCloud(firebaseUser.uid, isAdmin);
            }}
            onUpdateMonthlyPrice={async (newPriceZar) => {
              if (!cloudSeeded && isAdmin) {
                await seedSampleDirectoryToCloud(false);
              }
              await adminUpdateSubscriptionPriceInCloud(newPriceZar);
              if (firebaseUser) await refreshCloud(firebaseUser.uid, isAdmin);
            }}
            onAddCategory={async (name) => {
              if (!cloudSeeded && isAdmin) {
                await seedSampleDirectoryToCloud(false);
              }
              await adminAddCategoryInCloud(name);
              if (firebaseUser) await refreshCloud(firebaseUser.uid, isAdmin);
            }}
            onSyncDefaultCategories={async () => {
              if (!cloudSeeded && isAdmin) {
                await seedSampleDirectoryToCloud(false);
              }
              const count = await adminSyncDefaultCategoriesInCloud(
                categoryDocs.map((c) => c.name)
              );
              if (firebaseUser) await refreshCloud(firebaseUser.uid, isAdmin);
              return count;
            }}
            onRenameCategory={async (oldName, newName) => {
              if (!cloudSeeded && isAdmin) {
                await seedSampleDirectoryToCloud(false);
              }
              const docObj = categoryDocs.find((c) => c.name === oldName);
              const fallbackId = oldName
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '')
                .slice(0, 60);
              const targetId = docObj?.id || fallbackId;
              if (!targetId) throw new Error('Category not found.');
              await adminRenameCategoryInCloud(targetId, oldName, newName, state.providers);
              if (firebaseUser) await refreshCloud(firebaseUser.uid, isAdmin);
            }}
            onDeleteCategory={async (name) => {
              if (!cloudSeeded && isAdmin) {
                await seedSampleDirectoryToCloud(false);
              }
              const docObj = categoryDocs.find((c) => c.name === name);
              const fallbackId = name
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '')
                .slice(0, 60);
              const targetId = docObj?.id || fallbackId;
              if (!targetId) throw new Error('Category not found.');
              await adminDeleteCategoryInCloud(targetId);
              if (firebaseUser) await refreshCloud(firebaseUser.uid, isAdmin);
            }}
            onHandleReport={async (reportId, reviewId, action) => {
              if (!cloudSeeded && isAdmin) {
                await seedSampleDirectoryToCloud(false);
              }
              await adminHandleReportInCloud(reportId, reviewId, action);
              if (firebaseUser) await refreshCloud(firebaseUser.uid, isAdmin);
            }}
            onHandleListingFlag={async (flag: ListingFlag, action, note) => {
              if (!cloudSeeded && isAdmin) {
                await seedSampleDirectoryToCloud(false);
              }
              await adminResolveListingFlagInCloud(flag, action, note);
              if (firebaseUser) await refreshCloud(firebaseUser.uid, isAdmin);
            }}
            onDeleteProduct={async (productId) => {
              await handleDeleteProduct(productId);
            }}
            onResetDemoData={async () => {
              await seedSampleDirectoryToCloud(true);
              if (firebaseUser) await refreshCloud(firebaseUser.uid, isAdmin);
            }}
          />
        )}
      </main>

      <footer className="border-t border-[#E5E3DC] bg-white py-6 px-4 md:px-6 text-xs text-[#5E6266]">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>8420 Pages · Built for Postmasburg residents and local small businesses.</p>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setView('provider')}
              className="hover:text-[#181A1B] underline underline-offset-4 cursor-pointer"
            >
              Business Owner Login
            </button>
            <button
              type="button"
              onClick={() => setView('admin')}
              className="hover:text-[#181A1B] underline underline-offset-4 cursor-pointer"
            >
              Website Owner Login
            </button>
          </div>
        </div>
      </footer>

      <nav
        aria-label="Mobile navigation"
        className={`md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5E3DC] h-16 pb-safe grid ${
          isAdmin ? 'grid-cols-6' : 'grid-cols-5'
        }`}
      >
        <button
          type="button"
          onClick={() => setView('home')}
          className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            view === 'home' || view === 'profile' ? 'text-[#1B5E3F] font-semibold' : 'text-[#5E6266]'
          }`}
        >
          <Home size={19} />
          <span className="text-[11px]">Services</span>
        </button>
        <button
          type="button"
          onClick={() => setView('products')}
          className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            view === 'products' ? 'text-[#1B5E3F] font-semibold' : 'text-[#5E6266]'
          }`}
        >
          <ShoppingBag size={19} />
          <span className="text-[11px]">Buy &amp; Sell</span>
        </button>
        <button
          type="button"
          onClick={() => setView('messages')}
          className={`relative flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            view === 'messages' ? 'text-[#1B5E3F] font-semibold' : 'text-[#5E6266]'
          }`}
        >
          <div className="relative">
            <MessageSquare size={19} />
            {unreadMessagesCount > 0 && (
              <span className="absolute -top-1 -right-2 px-1 rounded-full bg-[#1B5E3F] text-white text-[9px] font-bold leading-tight tabular-nums">
                {unreadMessagesCount}
              </span>
            )}
          </div>
          <span className="text-[11px]">Messages</span>
        </button>
        <button
          type="button"
          onClick={() => setView('customer')}
          className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            view === 'customer' ? 'text-[#1B5E3F] font-semibold' : 'text-[#5E6266]'
          }`}
        >
          <ClipboardList size={19} />
          <span className="text-[11px]">Bookings</span>
        </button>
        <button
          type="button"
          onClick={() => setView('provider')}
          className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            view === 'provider' || view === 'onboarding'
              ? 'text-[#1B5E3F] font-semibold'
              : 'text-[#5E6266]'
          }`}
        >
          <Store size={19} />
          <span className="text-[11px]">Business</span>
        </button>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setView('admin')}
            className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              view === 'admin' ? 'text-[#1B5E3F] font-semibold' : 'text-[#5E6266]'
            }`}
          >
            <Shield size={19} />
            <span className="text-[11px]">Owner</span>
          </button>
        )}
      </nav>

      {/* 3-PORTAL LOGIN CHOOSER MODAL */}
      {showLoginModal && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Choose your 8420 Pages login"
        >
          <div className="bg-white w-full max-w-lg rounded-2xl border border-[#E5E3DC] p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#181A1B]">
                  Choose how you want to sign in
                </h2>
                <p className="text-xs text-[#5E6266] mt-0.5">
                  Browsing the directory is always free with no login needed.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLoginModal(false)}
                className="min-h-[38px] min-w-[38px] rounded-xl border border-[#E5E3DC] flex items-center justify-center cursor-pointer"
                aria-label="Close login options"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3">
              {/* 1. Customer Login */}
              <div className="p-4 rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <UserIcon size={18} className="text-[#1B5E3F]" />
                  <h3 className="font-semibold text-sm text-[#181A1B]">Customer Account</h3>
                </div>
                <p className="text-xs text-[#5E6266]">
                  Book local providers, track your service requests, and leave verified reviews.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handlePortalSignIn('customer', false)}
                    className="min-h-[40px] px-4 rounded-xl bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                  >
                    {firebaseUser ? 'Open My Bookings' : 'Sign in as Customer'}
                  </button>
                  {firebaseUser && (
                    <button
                      type="button"
                      onClick={() => handlePortalSignIn('customer', true)}
                      className="min-h-[40px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-xs font-medium cursor-pointer"
                    >
                      Switch Google account
                    </button>
                  )}
                </div>
              </div>

              {/* 2. Business Owner Portal */}
              <div className="p-4 rounded-xl border border-[#C6DFCD] bg-[#EEF5F0]/55 space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <Store size={18} className="text-[#1B5E3F]" />
                  <h3 className="font-semibold text-sm text-[#181A1B]">Business Owner Portal</h3>
                </div>
                <p className="text-xs text-[#42464A]">
                  Separate portal for business owners to see listing traffic, requests, verified
                  reviews, and monthly subscription.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handlePortalSignIn('provider', false)}
                    className="min-h-[40px] px-4 rounded-xl bg-[#14281D] text-white text-xs font-semibold cursor-pointer"
                  >
                    {firebaseUser ? 'Open Business Portal' : 'Sign in as Business Owner'}
                  </button>
                  {firebaseUser && (
                    <button
                      type="button"
                      onClick={() => handlePortalSignIn('provider', true)}
                      className="min-h-[40px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-xs font-medium cursor-pointer"
                    >
                      Use another Google account
                    </button>
                  )}
                </div>
              </div>

              {/* 3. Website Owner Portal */}
              <div className="p-4 rounded-xl border border-[#D4D0C5] bg-white space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <Shield size={18} className="text-[#181A1B]" />
                  <h3 className="font-semibold text-sm text-[#181A1B]">Website Owner (Admin)</h3>
                </div>
                <p className="text-xs text-[#5E6266]">
                  Private portal for mypostcodepages@gmail.com to approve new businesses, manage
                  categories, and check site reports.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handlePortalSignIn('admin', false)}
                    className="min-h-[40px] px-4 rounded-xl bg-[#181A1B] text-white text-xs font-semibold cursor-pointer"
                  >
                    {isAdmin ? 'Open Website Owner Portal' : 'Sign in as Website Owner'}
                  </button>
                  {firebaseUser && !isAdmin && (
                    <button
                      type="button"
                      onClick={() => handlePortalSignIn('admin', true)}
                      className="min-h-[40px] px-3 rounded-xl border border-[#D4D0C5] text-xs font-medium cursor-pointer"
                    >
                      Switch to Owner Gmail
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {quickViewProvider && (
        <ProviderQuickViewModal
          provider={quickViewProvider}
          reviews={state.reviews}
          matchReason={quickViewItem?.matchReason}
          onClose={() => setQuickViewItem(null)}
          onOpenFullProfile={(p) => handleOpenFullProfile(p.id)}
          onContactInApp={(p) =>
            handleStartConversation({
              sellerUid: p.ownerUid,
              sellerName: p.businessName,
              contextType: 'service',
              contextId: p.id,
              contextTitle: p.businessName,
            })
          }
          onFlagProvider={(p) =>
            setFlagTarget({
              targetType: 'provider',
              targetId: p.id,
              targetName: p.businessName,
              targetOwnerUid: p.ownerUid,
            })
          }
        />
      )}

      {showSellModal && (
        <SellProductModal
          customer={customer}
          isSignedIn={Boolean(firebaseUser)}
          onClose={() => setShowSellModal(false)}
          onSubmitProduct={handleCreateProduct}
        />
      )}

      {selectedProduct && (
        <ProductDetailModal
          product={selectedProduct}
          canManage={
            isAdmin || (Boolean(firebaseUser?.uid) && selectedProduct.sellerUid === firebaseUser?.uid)
          }
          onClose={() => setSelectedProduct(null)}
          onContactSellerInApp={(prod) =>
            handleStartConversation({
              sellerUid: prod.sellerUid,
              sellerName: prod.sellerName,
              contextType: 'product',
              contextId: prod.id,
              contextTitle: prod.title,
            })
          }
          onToggleSold={handleToggleProductSold}
          onDelete={(prod) => handleDeleteProduct(prod.id)}
          onFlagProduct={(prod) =>
            setFlagTarget({
              targetType: 'product',
              targetId: prod.id,
              targetName: prod.title,
              targetOwnerUid: prod.sellerUid,
            })
          }
        />
      )}

      {flagTarget && (
        <FlagListingModal
          targetType={flagTarget.targetType}
          targetName={flagTarget.targetName}
          isSignedIn={Boolean(firebaseUser)}
          onClose={() => setFlagTarget(null)}
          onSignIn={handleSignIn}
          onSubmit={async (reasonCategory: ListingFlagReason, details: string) => {
            if (!firebaseUser) {
              throw new Error('Please sign in first.');
            }
            const created = await createListingFlagInCloud({
              targetType: flagTarget.targetType,
              targetId: flagTarget.targetId,
              targetName: flagTarget.targetName,
              targetOwnerUid: flagTarget.targetOwnerUid,
              reporterUid: firebaseUser.uid,
              reporterName: customer.name,
              reasonCategory,
              details,
            });
            setState((prev) => ({
              ...prev,
              listingFlags: [created, ...prev.listingFlags],
            }));
          }}
        />
      )}
    </div>
  );
}
