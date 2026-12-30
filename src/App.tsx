import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Bookmark,
  Check,
  ChevronDown,
  ClipboardList,
  Copy,
  Home,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  QrCode,
  Search,
  Send,
  Shield,
  ShoppingBag,
  Siren,
  Store,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  AdminTelemetryPayload,
  BanAppeal,
  BanRecord,
  ColorSchemeId,
  Conversation,
  ConversationContextType,
  CustomerAccount,
  IntegrationStatus,
  ListingFlag,
  ListingFlagReason,
  ListingFlagTargetType,
  MarketplaceProduct,
  MarketplaceState,
  ProductWatchAlert,
  ProfileSectionKind,
  ProviderProfile,
  SavedNumberEntry,
  SavedProfileEntry,
  SearchHistoryEntry,
  SearchResponse,
  SubscriptionBillingPlan,
  TermsConsentRecord,
  UserNotificationItem,
  UserSavedLibrary,
} from './types';
import { INITIAL_CATEGORIES, INITIAL_MARKETPLACE_STATE, mergeCategoryLists } from './data/seedData';
import { getCategoryIcon } from './components/PortfolioVisual';
import { ADMIN_BOOTSTRAP_EMAIL, auth, FIREBASE_PROJECT_ID, googleProvider } from './firebase';
import {
  adminAddCategoryInCloud,
  adminBanAccountInCloud,
  adminDeleteCategoryInCloud,
  adminHandleReportInCloud,
  adminMarkEmergencyNumbersVerifiedInCloud,
  adminRenameCategoryInCloud,
  adminResolveBanAppealInCloud,
  adminResolveListingFlagInCloud,
  adminSetProviderApprovalInCloud,
  adminSyncDefaultCategoriesInCloud,
  adminUpdateAutoApproveInCloud,
  adminUpdateColorSchemeInCloud,
  adminUpdateSubscriptionPriceInCloud,
  checkBanLocksInCloud,
  createListingFlagInCloud,
  createOpenTownRequestInCloud,
  createPaymentRecordInCloud,
  createProductInCloud,
  createProviderInCloud,
  createSellerReviewInCloud,
  createServiceRequestInCloud,
  deleteProductInCloud,
  deleteProviderWithReasonInCloud,
  ensureConversationInCloud,
  ensureUserDocs,
  incrementProviderViewInCloud,
  loadMarketplaceFromCloud,
  loadProviderPriceListFilesInCloud,
  loadUserSavedLibraryInCloud,
  readLocalColorScheme,
  readLocalEmergencyVerifiedAt,
  readLocalSavedLibrary,
  replyToReviewInCloud,
  replyToSellerReviewInCloud,
  reportReviewInCloud,
  saveUserProfileDetails,
  saveUserSavedLibraryInCloud,
  seedSampleDirectoryToCloud,
  submitBanAppealInCloud,
  submitVerifiedReviewAtomicInCloud,
  subscribeToUserConversations,
  updateProductInCloud,
  updateProductStatusInCloud,
  updateProductVisibilityInCloud,
  updateProviderInCloud,
  updateRequestStatusInCloud,
  writeLocalSavedLibrary,
} from './services/firestoreService';
import {
  getProviderMinPrice,
  getProviderRatingStats,
  isProviderLive,
} from './utils/profileCompleteness';
import { applyColorSchemeToDocument } from './utils/themeSchemes';
import { ProviderCard } from './components/ProviderCard';
import { ProviderQuickViewModal } from './components/ProviderQuickViewModal';
import { ProviderProfilePage } from './components/ProviderProfilePage';
import { CustomerDashboard } from './components/CustomerDashboard';
const ProviderDashboard = React.lazy(() =>
  import('./components/ProviderDashboard').then((m) => ({ default: m.ProviderDashboard }))
);
const ProviderOnboardingWizard = React.lazy(() =>
  import('./components/ProviderOnboardingWizard').then((m) => ({
    default: m.ProviderOnboardingWizard,
  }))
);
const AdminPanel = React.lazy(() =>
  import('./components/AdminPanel').then((m) => ({ default: m.AdminPanel }))
);
const EmergencyTab = React.lazy(() =>
  import('./components/EmergencyTab').then((m) => ({ default: m.EmergencyTab }))
);
const LegalModal = React.lazy(() =>
  import('./components/LegalModal').then((m) => ({ default: m.LegalModal }))
);
import { ProductsMarketplace } from './components/ProductsMarketplace';
import { SellProductModal, SellProductPayload } from './components/SellProductModal';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductProfilePage } from './components/ProductProfilePage';
import { MessengerCenter } from './components/MessengerCenter';
import { FlagListingModal } from './components/FlagListingModal';
import { BanNoticeCard } from './components/BanNoticeCard';
import type { LegalTab } from './components/LegalModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ShareAppModal } from './components/ShareAppModal';
import { WaveLoader } from './components/WaveLoader';
import { SitePopupAdModal } from './components/SitePopupAdModal';
import { SavedSection } from './components/SavedSection';
import { NotificationsSection } from './components/NotificationsSection';
import { GuideChatbotWidget } from './components/GuideChatbotWidget';
import {
  IntroBookSplash,
  markIntroSplashPlayed,
  shouldPlayIntroSplash,
} from './components/IntroBookSplash';
import {
  filterCategoriesSmart,
  matchAlertToProduct,
  runSmartLocalSearch,
} from './utils/smartSearch';
import { checkProhibitedContent } from './utils/contentModeration';
import {
  BrowseMode,
  BrowseModeToggle,
  LISTINGS_PER_PAGE,
  PaginationBar,
} from './components/PaginationControls';

type AppView =
  | 'home'
  | 'products'
  | 'product_profile'
  | 'emergency'
  | 'saved'
  | 'notifications'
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

const QUICK_SEARCH_EXAMPLES = [
  'My geyser is leaking',
  'Birthday cake baker',
  'Bakkie service',
  'Tax return help',
];

function resolveLegalTabFromLocation(): LegalTab | null {
  if (typeof window === 'undefined') return null;
  const path = window.location.pathname.toLowerCase();
  const param = new URLSearchParams(window.location.search).get('legal')?.toLowerCase();
  if (path === '/terms' || param === 'terms') return 'terms';
  if (path === '/privacy' || param === 'privacy') return 'privacy';
  if (
    path === '/notice-and-takedown' ||
    path === '/takedown' ||
    param === 'takedown'
  ) {
    return 'takedown';
  }
  return null;
}

function normalizeSavedPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('27') && digits.length >= 11) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

function readLocalSearchHistory(uid: string): SearchHistoryEntry[] {
  try {
    const raw = localStorage.getItem(`8420_search_history_v1_${uid || 'guest'}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SearchHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

function writeLocalSearchHistory(uid: string, list: SearchHistoryEntry[]): void {
  try {
    localStorage.setItem(`8420_search_history_v1_${uid || 'guest'}`, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

const DEFAULT_INTEGRATION_STATUS: IntegrationStatus = {
  payments: {
    paystackConfigured: false,
    payfastConfigured: false,
    yocoConfigured: false,
    activeGateway: 'demo',
  },
  sms: { twilioConfigured: false, clickatellConfigured: false, activeSmsProvider: 'demo' },
};

function addMonthsIsoDate(currentEndsAt: string | undefined, months: number): string {
  const safeMonths = Math.max(1, Math.min(24, Math.round(months || 1)));
  const todayStr = new Date().toISOString().slice(0, 10);
  const baseStr =
    currentEndsAt && /^\d{4}-\d{2}-\d{2}$/.test(currentEndsAt) && currentEndsAt > todayStr
      ? currentEndsAt
      : todayStr;
  const [y, m, d] = baseStr.split('-').map((n) => parseInt(n, 10));
  const targetMonthIndex = m - 1 + safeMonths;
  const targetYear = y + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d, lastDayOfTargetMonth);
  return new Date(Date.UTC(targetYear, normalizedMonth, clampedDay)).toISOString().slice(0, 10);
}

export default function App() {
  const [showIntroSplash, setShowIntroSplash] = useState(() => shouldPlayIntroSplash());
  const [activeColorSchemeId, setActiveColorSchemeId] = useState<ColorSchemeId>(() =>
    readLocalColorScheme()
  );
  const [authReady, setAuthReady] = useState(false);
  const [bootProgress, setBootProgress] = useState(14);
  const [transitionState, setTransitionState] = useState<{
    active: boolean;
    progress: number;
    label: string;
  }>({ active: false, progress: 0, label: 'Loading 8420 PAGES...' });
  const transitionTimersRef = useRef<number[]>([]);
  const scrollPositionsRef = useRef<{ home: number; products: number }>({
    home: 0,
    products: 0,
  });
  const profileReturnViewRef = useRef<AppView>('home');
  const processedCheckoutsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    applyColorSchemeToDocument(activeColorSchemeId);
  }, [activeColorSchemeId]);

  const handleFinishIntroSplash = useCallback(() => {
    markIntroSplashPlayed();
    setShowIntroSplash(false);
  }, []);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [customer, setCustomer] = useState<CustomerAccount>({
    id: 'guest',
    uid: 'guest',
    name: 'Guest Resident',
    phone: '',
    area: 'Postmasburg Town Centre',
  });

  const [state, setState] = useState<MarketplaceState>(() => ({
    ...INITIAL_MARKETPLACE_STATE,
    colorSchemeId: readLocalColorScheme(),
    emergencyNumbersVerifiedAt: readLocalEmergencyVerifiedAt(),
  }));
  const [categoryDocs, setCategoryDocs] = useState<Array<{ id: string; name: string }>>([]);
  const [cloudSeeded, setCloudSeeded] = useState(false);
  const [integrationStatus, setIntegrationStatus] = useState<IntegrationStatus>(
    DEFAULT_INTEGRATION_STATUS
  );
  const [statusBanner, setStatusBanner] = useState('');

  const [view, setView] = useState<AppView>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileMenuOpen]);
  const [showPopupAd, setShowPopupAd] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('8420_safety_popup_dismissed_v1') !== '1';
    } catch {
      return true;
    }
  });
  const dismissPopupAd = () => {
    try {
      sessionStorage.setItem('8420_safety_popup_dismissed_v1', '1');
    } catch {
      // Ignore storage error
    }
    setShowPopupAd(false);
  };
  const [savedLibrary, setSavedLibrary] = useState<UserSavedLibrary>(() =>
    readLocalSavedLibrary('guest')
  );

  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginModalError, setLoginModalError] = useState('');
  const [unauthorizedDomainHost, setUnauthorizedDomainHost] = useState<string | null>(null);
  const [copiedDomainHost, setCopiedDomainHost] = useState(false);
  const [postLoginView, setPostLoginView] = useState<AppView | 'sell' | null>(null);
  const [selectedProviderId, setSelectedProviderId] = useState<string>('prov-1');
  const [quickViewItem, setQuickViewItem] = useState<{
    providerId: string;
    matchReason?: string;
  } | null>(null);
  const [activeProfileProviderId, setActiveProfileProviderId] = useState<string | null>(null);
  const [profileInitialSectionKind, setProfileInitialSectionKind] = useState<
    ProfileSectionKind | undefined
  >(undefined);
  const heroSearchInputRef = useRef<HTMLInputElement | null>(null);
  const [showSellModal, setShowSellModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<MarketplaceProduct | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<MarketplaceProduct | null>(null);
  const [activeProductProfileId, setActiveProductProfileId] = useState<string | null>(null);
  const [productSwipeCategory, setProductSwipeCategory] = useState<string>('All');
  const [productOrderIds, setProductOrderIds] = useState<string[]>([]);
  const [legalTab, setLegalTab] = useState<LegalTab | null>(() => resolveLegalTabFromLocation());
  const [showShareModal, setShowShareModal] = useState(false);
  const [activeBan, setActiveBan] = useState<BanRecord | null>(null);
  const [showBanModal, setShowBanModal] = useState(false);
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
  const [searchProgress, setSearchProgress] = useState(0);
  const [searchError, setSearchError] = useState('');
  const [searchResult, setSearchResult] = useState<SearchResponse | null>(null);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [serviceCatMenuOpen, setServiceCatMenuOpen] = useState(false);
  const [serviceCatSearch, setServiceCatSearch] = useState('');
  const serviceCatDropdownRef = useRef<HTMLDivElement | null>(null);
  const [ratingFilter, setRatingFilter] = useState<'all' | '4_plus' | 'weekends'>('all');
  const [serviceSort, setServiceSort] = useState<ServiceSortOption>('highest_rated');
  const [searchHistory, setSearchHistory] = useState<SearchHistoryEntry[]>(() =>
    readLocalSearchHistory('guest')
  );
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

  useEffect(() => {
    if (!serviceCatMenuOpen) {
      setServiceCatSearch('');
      return;
    }
    const handleOutside = (ev: MouseEvent) => {
      if (
        serviceCatDropdownRef.current &&
        !serviceCatDropdownRef.current.contains(ev.target as Node)
      ) {
        setServiceCatMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [serviceCatMenuOpen]);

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
          sellerReviews: loaded.sellerReviews,
          deletedBusinesses: loaded.deletedBusinesses,
          bans: loaded.bans,
          banAppeals: loaded.banAppeals,
          subscriptionMonthlyPriceZar: loaded.monthlyPriceZar,
          autoApproveListings: loaded.autoApproveListings,
          autoApproveUpdatedAt: loaded.autoApproveUpdatedAt,
          colorSchemeId: loaded.colorSchemeId,
          emergencyNumbersVerifiedAt: loaded.emergencyNumbersVerifiedAt,
        });
        if (loaded.colorSchemeId) {
          setActiveColorSchemeId(loaded.colorSchemeId);
        }
        if (uid && !adminFlag) {
          const matchedActiveBan =
            loaded.bans.find((b) => b.targetUid === uid && b.status === 'active') || null;
          if (matchedActiveBan) {
            setActiveBan(matchedActiveBan);
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err || '');
        if (msg.includes('client is offline') || msg.includes('unavailable')) {
          console.warn('Firestore temporarily unreachable; using local fallback data.');
        } else {
          console.error('Could not load Firestore state:', err);
        }
      }
    },
    []
  );

  // Boot percentage ramp while auth & cloud directory load
  useEffect(() => {
    if (authReady) {
      setBootProgress(100);
      return;
    }
    const timer = window.setInterval(() => {
      setBootProgress((prev) => (prev < 92 ? Math.min(92, prev + 11) : prev));
    }, 160);
    return () => window.clearInterval(timer);
  }, [authReady]);

  // URL route sync for legal pages (/terms, /privacy, /notice-and-takedown)
  useEffect(() => {
    const handlePop = () => {
      setLegalTab(resolveLegalTabFromLocation());
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const openLegalPage = useCallback((tab: LegalTab) => {
    setLegalTab(tab);
    setMobileMenuOpen(false);
    try {
      const nextPath =
        tab === 'terms'
          ? '/terms'
          : tab === 'privacy'
          ? '/privacy'
          : '/notice-and-takedown';
      if (window.location.pathname !== nextPath) {
        window.history.pushState({}, '', nextPath);
      }
    } catch {
      // Ignore history errors
    }
  }, []);

  const closeLegalPage = useCallback(() => {
    setLegalTab(null);
    try {
      const p = window.location.pathname.toLowerCase();
      if (
        p === '/terms' ||
        p === '/privacy' ||
        p === '/notice-and-takedown' ||
        p === '/takedown'
      ) {
        window.history.pushState({}, '', '/');
      }
    } catch {
      // Ignore history errors
    }
  }, []);

  // Instant view navigation by default; reserve WaveLoader only for explicit long async operations
  const navigateWithLoader = useCallback(
    (
      nextView: AppView,
      label = 'Loading page...',
      beforeSwitch?: () => void,
      options?: { restoreScrollY?: number; showLoader?: boolean }
    ) => {
      transitionTimersRef.current.forEach((id) => window.clearTimeout(id));
      transitionTimersRef.current = [];
      setMobileMenuOpen(false);

      const applySwitch = () => {
        if (beforeSwitch) beforeSwitch();
        setView(nextView);
        if (typeof options?.restoreScrollY === 'number') {
          const targetY = Math.max(0, options.restoreScrollY);
          window.requestAnimationFrame(() => {
            window.scrollTo({ top: targetY, behavior: 'auto' });
            window.setTimeout(() => {
              window.scrollTo({ top: targetY, behavior: 'auto' });
            }, 60);
          });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      };

      if (!options?.showLoader) {
        setTransitionState({ active: false, progress: 0, label: 'Loading 8420 PAGES...' });
        applySwitch();
        return;
      }

      setTransitionState({ active: true, progress: 22, label });

      const t1 = window.setTimeout(() => {
        setTransitionState((prev) => ({ ...prev, progress: 64 }));
        applySwitch();
      }, 140);

      const t2 = window.setTimeout(() => {
        setTransitionState((prev) => ({ ...prev, progress: 100 }));
      }, 260);

      const t3 = window.setTimeout(() => {
        setTransitionState({ active: false, progress: 0, label: 'Loading 8420 PAGES...' });
      }, 380);

      transitionTimersRef.current.push(t1, t2, t3);
    },
    []
  );

  // Saved Library helpers (Saved Profiles + Saved Numbers + Previous Engagements)
  const updateSavedLibrary = useCallback(
    (updater: (prev: UserSavedLibrary) => UserSavedLibrary) => {
      const uid = firebaseUser?.uid || 'guest';
      setSavedLibrary((prev) => {
        const next: UserSavedLibrary = {
          ...updater(prev),
          updatedAt: new Date().toISOString(),
        };
        writeLocalSavedLibrary(uid, next);
        if (firebaseUser?.uid) {
          saveUserSavedLibraryInCloud(firebaseUser.uid, next).catch(() => {});
        }
        return next;
      });
    },
    [firebaseUser]
  );

  const isProfileSaved = useCallback(
    (targetType: 'provider' | 'product', targetId: string) =>
      savedLibrary.savedProfiles.some(
        (p) => p.targetType === targetType && p.targetId === targetId
      ),
    [savedLibrary.savedProfiles]
  );

  const isNumberSaved = useCallback(
    (phone?: string) => {
      if (!phone) return false;
      const norm = normalizeSavedPhone(phone);
      if (!norm) return false;
      return savedLibrary.savedNumbers.some((n) => normalizeSavedPhone(n.phone) === norm);
    },
    [savedLibrary.savedNumbers]
  );

  const handleToggleSaveProfile = useCallback(
    (entry: Omit<SavedProfileEntry, 'savedAt'>) => {
      const exists = savedLibrary.savedProfiles.some(
        (p) => p.targetType === entry.targetType && p.targetId === entry.targetId
      );
      updateSavedLibrary((prev) => ({
        ...prev,
        savedProfiles: exists
          ? prev.savedProfiles.filter(
              (p) => !(p.targetType === entry.targetType && p.targetId === entry.targetId)
            )
          : [
              { ...entry, savedAt: new Date().toISOString() },
              ...prev.savedProfiles,
            ],
      }));
      setStatusBanner(
        exists
          ? `Removed "${entry.title}" from Saved.`
          : `Saved "${entry.title}" to your Saved section.`
      );
    },
    [savedLibrary.savedProfiles, updateSavedLibrary]
  );

  const handleSaveNumber = useCallback(
    (payload: {
      label: string;
      phone: string;
      category?: string;
      note?: string;
      providerId?: string;
    }) => {
      const cleanPhone = payload.phone.trim();
      if (!cleanPhone) return;
      const norm = normalizeSavedPhone(cleanPhone);
      updateSavedLibrary((prev) => {
        const existingIdx = prev.savedNumbers.findIndex(
          (n) => normalizeSavedPhone(n.phone) === norm
        );
        if (existingIdx >= 0) {
          const next = [...prev.savedNumbers];
          next[existingIdx] = {
            ...next[existingIdx],
            label: payload.label.trim() || next[existingIdx].label,
            category: payload.category?.trim() || next[existingIdx].category,
            note: payload.note || next[existingIdx].note,
            providerId: payload.providerId || next[existingIdx].providerId,
          };
          return { ...prev, savedNumbers: next };
        }
        const newEntry: SavedNumberEntry = {
          id: `num-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          label: payload.label.trim() || 'Local Contact',
          phone: cleanPhone,
          ...(payload.category?.trim() ? { category: payload.category.trim() } : {}),
          note: payload.note,
          providerId: payload.providerId,
          savedAt: new Date().toISOString(),
        };
        return { ...prev, savedNumbers: [newEntry, ...prev.savedNumbers] };
      });
      setStatusBanner(`Saved contact number for ${payload.label} to Saved Numbers.`);
    },
    [updateSavedLibrary]
  );

  const handleRemoveSavedNumber = useCallback(
    (id: string) => {
      updateSavedLibrary((prev) => ({
        ...prev,
        savedNumbers: prev.savedNumbers.filter((n) => n.id !== id),
      }));
    },
    [updateSavedLibrary]
  );

  const handleBulkRemoveSavedProfiles = useCallback(
    (items: Array<{ targetType: 'provider' | 'product'; targetId: string }>) => {
      if (items.length === 0) return;
      const keySet = new Set(items.map((item) => `${item.targetType}:${item.targetId}`));
      updateSavedLibrary((prev) => ({
        ...prev,
        savedProfiles: prev.savedProfiles.filter(
          (p) => !keySet.has(`${p.targetType}:${p.targetId}`)
        ),
      }));
      setStatusBanner(`Removed ${items.length} saved item(s).`);
    },
    [updateSavedLibrary]
  );

  const handleBulkRemoveSavedNumbers = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      updateSavedLibrary((prev) => ({
        ...prev,
        savedNumbers: prev.savedNumbers.filter((n) => !idSet.has(n.id)),
      }));
      setStatusBanner(`Removed ${ids.length} saved contact number(s).`);
    },
    [updateSavedLibrary]
  );

  const handleBulkDeleteEngagements = useCallback(
    (items: Array<{ kind: 'request' | 'conversation' | 'review' | 'search'; id: string }>) => {
      if (items.length === 0) return;
      const searchIdsToRemove = new Set(
        items.filter((i) => i.kind === 'search').map((i) => i.id)
      );
      if (searchIdsToRemove.size > 0) {
        const uid = firebaseUser?.uid || 'guest';
        setSearchHistory((prev) => {
          const next = prev.filter((h) => !searchIdsToRemove.has(h.id));
          writeLocalSearchHistory(uid, next);
          return next;
        });
      }
      const dismissKeys = items
        .filter((i) => i.kind !== 'search')
        .map((i) => `eng:${i.kind}:${i.id}`);
      if (dismissKeys.length > 0) {
        updateSavedLibrary((prev) => {
          const merged = new Set([...(prev.dismissedNotificationKeys || []), ...dismissKeys]);
          return {
            ...prev,
            dismissedNotificationKeys: Array.from(merged),
          };
        });
      }
      setStatusBanner(`Removed ${items.length} engagement history item(s).`);
    },
    [firebaseUser, updateSavedLibrary]
  );

  const hasSimilarProductAlert = useCallback(
    (product: MarketplaceProduct) =>
      (savedLibrary.productAlerts || []).some((a) => a.sourceProductId === product.id),
    [savedLibrary.productAlerts]
  );

  const handleToggleSimilarProductAlert = useCallback(
    (product: MarketplaceProduct) => {
      const existing = (savedLibrary.productAlerts || []).find(
        (a) => a.sourceProductId === product.id
      );
      if (existing) {
        updateSavedLibrary((prev) => ({
          ...prev,
          productAlerts: (prev.productAlerts || []).filter((a) => a.id !== existing.id),
        }));
        setStatusBanner(`Stopped watching for items similar to "${product.title}".`);
        return;
      }
      const nextAlert: ProductWatchAlert = {
        id: `alert-${Date.now()}`,
        sourceProductId: product.id,
        title: product.title,
        sourceTitle: product.title,
        category: product.category,
        keywords: product.title,
        createdAt: new Date().toISOString(),
      };
      updateSavedLibrary((prev) => ({
        ...prev,
        productAlerts: [
          nextAlert,
          ...(prev.productAlerts || []).filter((a) => a.sourceProductId !== product.id),
        ],
      }));
      setStatusBanner(
        `Watching for items similar to "${product.title}". Check Notifications when one is listed.`
      );
    },
    [savedLibrary.productAlerts, updateSavedLibrary]
  );

  const handleRemoveProductAlert = useCallback(
    (alertId: string) => {
      updateSavedLibrary((prev) => ({
        ...prev,
        productAlerts: (prev.productAlerts || []).filter((a) => a.id !== alertId),
      }));
      setStatusBanner('Watch alert removed.');
    },
    [updateSavedLibrary]
  );

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      try {
        if (user) {
          setSearchHistory(readLocalSearchHistory(user.uid));
          let syncedPhone = '';
          try {
            const account = await ensureUserDocs(
              user.uid,
              user.displayName || 'Postmasburg Resident',
              user.email || ''
            );
            syncedPhone = account.phone || '';
            setCustomer(account);
          } catch (err) {
            console.warn('Could not sync user profile document yet:', err);
            setCustomer({
              id: user.uid,
              uid: user.uid,
              name: user.displayName || 'Postmasburg Resident',
              phone: '',
              email: user.email || '',
              area: 'Postmasburg Town Centre',
            });
          }
          loadUserSavedLibraryInCloud(user.uid)
            .then((lib) => setSavedLibrary(lib))
            .catch(() => {});
          const adminFlag =
            Boolean(user.emailVerified) &&
            user.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();
          await refreshCloud(user.uid, adminFlag);
          if (adminFlag) {
            setActiveBan(null);
          } else {
            const foundBan = await checkBanLocksInCloud({
              uid: user.uid,
              email: user.email || '',
              phone: syncedPhone,
            }).catch(() => null);
            setActiveBan(foundBan);
          }
        } else {
          setCustomer({
            id: 'guest',
            uid: 'guest',
            name: 'Guest Resident',
            phone: '',
            area: 'Postmasburg Town Centre',
          });
          setSavedLibrary(readLocalSavedLibrary('guest'));
          setSearchHistory(readLocalSearchHistory('guest'));
          setActiveBan(null);
          await refreshCloud(undefined, false);
        }
      } finally {
        setAuthReady(true);
      }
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

  const notifications = useMemo<UserNotificationItem[]>(() => {
    const readSet = new Set(savedLibrary.readNotificationKeys || []);
    const dismissedSet = new Set(savedLibrary.dismissedNotificationKeys || []);
    const items: UserNotificationItem[] = [];
    const uid = firebaseUser?.uid || null;

    if (uid) {
      // 1. Incoming chat messages & quote replies
      for (const conv of conversations) {
        if (!conv.lastSenderUid || conv.lastSenderUid === uid || !conv.lastMessageText) {
          continue;
        }
        const isBuyer = conv.buyerUid === uid;
        const myLastRead = isBuyer ? conv.buyerLastReadAtMs : conv.sellerLastReadAtMs;
        const id = `notif:msg:${conv.id}:${conv.lastMessageAtMs}`;
        if (dismissedSet.has(id)) continue;
        const otherName = isBuyer ? conv.sellerName : conv.buyerName;
        const tsMs = conv.lastMessageAtMs || Date.now();
        const isQuoteReply =
          conv.contextType === 'service' &&
          isBuyer &&
          /\b(quote|quoted|estimate|estimated|price|pricing|cost|total|callout|call-out|r\s*\d+)\b/i.test(
            conv.lastMessageText
          );
        items.push({
          id,
          kind: isQuoteReply ? 'quote_reply' : 'message',
          title: isQuoteReply ? `Quote reply from ${otherName}` : `Message from ${otherName}`,
          body: `${conv.contextTitle}: "${conv.lastMessageText.slice(0, 120)}"`,
          createdAt: new Date(tsMs).toISOString(),
          read: tsMs <= myLastRead || readSet.has(id),
          target: { kind: 'view', view: 'messages', conversationId: conv.id },
        });
      }

      // 2. Customer booking & quote status updates (navigate directly to provider profile)
      for (const req of state.requests) {
        if (req.customerUid !== uid) continue;
        if (req.status === 'sent') continue;
        const id = `notif:req:${req.id}:${req.status}`;
        if (dismissedSet.has(id)) continue;
        const isQuoteReq = /\b(quote|estimate|custom)\b/i.test(
          `${req.serviceNeeded} ${req.details}`
        );
        const titleMap: Record<string, string> = {
          accepted: isQuoteReq
            ? `Quote reply from ${req.providerName}`
            : `Booking approved by ${req.providerName}`,
          provider_completed: `${req.providerName} marked your job completed`,
          customer_confirmed: `Job confirmed completed with ${req.providerName}`,
          declined: isQuoteReq
            ? `Quote update from ${req.providerName}`
            : `Booking update from ${req.providerName}`,
        };
        const createdMs = Date.parse(req.createdAt);
        items.push({
          id,
          kind:
            req.status === 'accepted' && isQuoteReq
              ? 'quote_reply'
              : req.status === 'accepted'
              ? 'booking_approved'
              : 'booking_update',
          title: titleMap[req.status] || `Update from ${req.providerName}`,
          body: `${req.serviceNeeded} · ${req.preferredTime}`,
          createdAt: Number.isFinite(createdMs) ? req.createdAt : new Date().toISOString(),
          read: readSet.has(id),
          target: { kind: 'provider', providerId: req.providerId },
        });
      }

      // 3. Business owner status & incoming job requests
      const myProviders = state.providers.filter((p) => p.ownerUid === uid);
      const myProviderIds = new Set(myProviders.map((p) => p.id));
      for (const prov of myProviders) {
        if (prov.approvalStatus !== 'approved' && prov.approvalStatus !== 'rejected') continue;
        const id = `notif:biz:${prov.id}:${prov.approvalStatus}`;
        if (dismissedSet.has(id)) continue;
        const createdIso = prov.createdAt || prov.joinedAt || '';
        const createdMs = Date.parse(createdIso);
        items.push({
          id,
          kind: 'business_status',
          title:
            prov.approvalStatus === 'approved'
              ? `${prov.businessName} approved`
              : `${prov.businessName} needs attention`,
          body:
            prov.approvalStatus === 'approved'
              ? 'Your business profile has been approved and is ready for local customers.'
              : prov.rejectionReason ||
                'Your listing needs updates before going live. Open Business Portal to check.',
          createdAt: Number.isFinite(createdMs) ? createdIso : new Date().toISOString(),
          read: readSet.has(id),
          target: { kind: 'view', view: 'provider', providerId: prov.id },
        });
      }

      for (const req of state.requests) {
        if (!myProviderIds.has(req.providerId)) continue;
        if (req.status !== 'sent' && req.status !== 'customer_confirmed') continue;
        const id = `notif:bizreq:${req.id}:${req.status}`;
        if (dismissedSet.has(id)) continue;
        const createdMs = Date.parse(req.createdAt);
        items.push({
          id,
          kind: req.status === 'sent' ? 'new_request' : 'booking_update',
          title:
            req.status === 'sent'
              ? `New booking request for ${req.providerName}`
              : `${req.customerName} confirmed job completion`,
          body: `${req.customerName} (${req.customerArea}) · ${req.serviceNeeded}`,
          createdAt: Number.isFinite(createdMs) ? req.createdAt : new Date().toISOString(),
          read: readSet.has(id),
          target: { kind: 'view', view: 'provider', providerId: req.providerId },
        });
      }
    }

    // 4. Similar Buy & Sell Watch Alerts (available to signed-in & guest users)
    for (const alert of savedLibrary.productAlerts || []) {
      for (const prod of state.products) {
        if (prod.status !== 'available' || prod.hiddenFromPublic) continue;
        if (alert.sourceProductId && prod.id === alert.sourceProductId) continue;
        if (!matchAlertToProduct(alert, prod)) continue;
        const id = `notif:prod:${alert.id}:${prod.id}`;
        if (dismissedSet.has(id)) continue;
        const createdMs = Date.parse(prod.createdAt || '');
        const watchLabel =
          alert.sourceTitle ||
          alert.title ||
          (Array.isArray(alert.keywords) ? alert.keywords.join(', ') : alert.keywords);
        items.push({
          id,
          kind: 'product_alert',
          title: `Similar item listed: ${prod.title}`,
          body: `Matches your watch for "${watchLabel}" · R${prod.priceZar} in ${prod.area}`,
          createdAt: Number.isFinite(createdMs) ? prod.createdAt : new Date().toISOString(),
          read: readSet.has(id),
          target: { kind: 'product', productId: prod.id },
        });
      }
    }

    return items.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }, [
    conversations,
    firebaseUser,
    savedLibrary.dismissedNotificationKeys,
    savedLibrary.productAlerts,
    savedLibrary.readNotificationKeys,
    state.products,
    state.providers,
    state.requests,
  ]);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const visibleEngagementRequests = useMemo(() => {
    if (!firebaseUser?.uid) return [];
    const dismissed = new Set(savedLibrary.dismissedNotificationKeys || []);
    return state.requests.filter(
      (r) => r.customerUid === firebaseUser.uid && !dismissed.has(`eng:request:${r.id}`)
    );
  }, [firebaseUser, savedLibrary.dismissedNotificationKeys, state.requests]);

  const visibleEngagementReviews = useMemo(() => {
    if (!firebaseUser?.uid) return [];
    const dismissed = new Set(savedLibrary.dismissedNotificationKeys || []);
    return state.reviews.filter(
      (r) => r.customerUid === firebaseUser.uid && !dismissed.has(`eng:review:${r.id}`)
    );
  }, [firebaseUser, savedLibrary.dismissedNotificationKeys, state.reviews]);

  const visibleEngagementConversations = useMemo(() => {
    const dismissed = new Set(savedLibrary.dismissedNotificationKeys || []);
    return conversations.filter((c) => !dismissed.has(`eng:conversation:${c.id}`));
  }, [conversations, savedLibrary.dismissedNotificationKeys]);

  const handleMarkNotificationRead = useCallback(
    (notifId: string) => {
      updateSavedLibrary((prev) => {
        const merged = new Set([...(prev.readNotificationKeys || []), notifId]);
        return { ...prev, readNotificationKeys: Array.from(merged) };
      });
    },
    [updateSavedLibrary]
  );

  const handleMarkSelectedNotificationsRead = useCallback(
    (notifIds: string[]) => {
      if (notifIds.length === 0) return;
      updateSavedLibrary((prev) => {
        const merged = new Set([...(prev.readNotificationKeys || []), ...notifIds]);
        return { ...prev, readNotificationKeys: Array.from(merged) };
      });
    },
    [updateSavedLibrary]
  );

  const handleMarkAllNotificationsRead = useCallback(() => {
    const allIds = notifications.map((n) => n.id);
    if (allIds.length === 0) return;
    handleMarkSelectedNotificationsRead(allIds);
  }, [handleMarkSelectedNotificationsRead, notifications]);

  const handleDeleteNotifications = useCallback(
    (notifIds: string[]) => {
      if (notifIds.length === 0) return;
      updateSavedLibrary((prev) => {
        const merged = new Set([...(prev.dismissedNotificationKeys || []), ...notifIds]);
        return { ...prev, dismissedNotificationKeys: Array.from(merged) };
      });
    },
    [updateSavedLibrary]
  );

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
    const checkoutId =
      params.get('checkoutId') || params.get('reference') || params.get('trxref');
    const providerId = params.get('providerId');
    const gatewayParam = params.get('gateway');
    if (paymentState === 'success' && checkoutId && providerId) {
      if (processedCheckoutsRef.current.has(checkoutId)) return;
      processedCheckoutsRef.current.add(checkoutId);

      fetch('/api/payments/verify-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          checkoutId,
          ...(gatewayParam ? { gateway: gatewayParam } : {}),
        }),
      })
        .then((r) => r.json())
        .then(
          async (res: {
            verified?: boolean;
            gateway?: 'paystack' | 'payfast' | 'yoco' | 'demo';
            amountZar?: number;
            billingPlan?: SubscriptionBillingPlan;
          }) => {
            if (res.verified) {
              let storedPlan: SubscriptionBillingPlan | undefined;
              let storedTermsConsent: TermsConsentRecord | undefined;
              try {
                const rawPlan = sessionStorage.getItem(`8420_pending_checkout_plan_${checkoutId}`);
                if (rawPlan) {
                  storedPlan = JSON.parse(rawPlan) as SubscriptionBillingPlan;
                  sessionStorage.removeItem(`8420_pending_checkout_plan_${checkoutId}`);
                }
                const rawTerms = sessionStorage.getItem(`8420_pending_checkout_terms_${checkoutId}`);
                if (rawTerms) {
                  storedTermsConsent = JSON.parse(rawTerms) as TermsConsentRecord;
                  sessionStorage.removeItem(`8420_pending_checkout_terms_${checkoutId}`);
                }
              } catch {
                // Ignore sessionStorage access issues
              }
              const resolvedPlan = res.billingPlan || storedPlan;
              const monthsCovered =
                resolvedPlan?.planType === 'multi_month'
                  ? Math.max(2, Math.min(24, Math.round(resolvedPlan.months || 3)))
                  : 1;
              const prov = state.providers.find((p) => p.id === providerId);
              const subEnd = addMonthsIsoDate(prov?.subscriptionEndsAt, monthsCovered);
              const paidAmount =
                typeof res.amountZar === 'number' && res.amountZar > 0
                  ? res.amountZar
                  : resolvedPlan?.totalAmountZar || state.subscriptionMonthlyPriceZar * monthsCovered;

              await updateProviderInCloud(providerId, {
                subscriptionStatus: 'active',
                subscriptionEndsAt: subEnd,
                ...(resolvedPlan ? { subscriptionPlan: resolvedPlan } : {}),
                ...(storedTermsConsent ? { termsConsent: storedTermsConsent } : {}),
              });
              let receiptSaved = true;
              await createPaymentRecordInCloud({
                providerId,
                businessName: prov?.businessName || 'Local Business',
                providerOwnerUid: prov?.ownerUid || firebaseUser.uid,
                gateway:
                  res.gateway ||
                  (gatewayParam === 'paystack'
                    ? 'paystack'
                    : gatewayParam === 'yoco'
                    ? 'yoco'
                    : gatewayParam === 'payfast'
                    ? 'payfast'
                    : 'demo'),
                amountZar: paidAmount,
                status: 'completed',
                checkoutId,
                ...(storedTermsConsent ? { termsConsent: storedTermsConsent } : {}),
              }).catch(() => {
                receiptSaved = false;
              });
              await refreshCloud(firebaseUser.uid, isAdmin);
              const baseMessage =
                resolvedPlan?.planType === 'monthly_recurring'
                  ? `Payment verified! Monthly recurring subscription active (auto-debit day ${resolvedPlan.billingDayOfMonth || 1}).`
                  : monthsCovered > 1
                  ? `Payment verified! Your ${monthsCovered}-month advance listing is active until ${subEnd}.`
                  : `Payment verified! Your listing is active until ${subEnd}.`;
              setStatusBanner(
                receiptSaved
                  ? baseMessage
                  : `${baseMessage} (Note: payment receipt log could not be saved — keep reference ${checkoutId}.)`
              );
            } else {
              setStatusBanner('Payment is still pending confirmation.');
            }
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        )
        .catch(() => {
          processedCheckoutsRef.current.delete(checkoutId);
          setStatusBanner('Could not verify payment right now. Please refresh or contact support with your payment reference.');
        });
    }
  }, [authReady, firebaseUser, isAdmin, refreshCloud, state.providers, state.subscriptionMonthlyPriceZar]);

  const formatSignInError = (err: unknown): string => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (code === 'auth/unauthorized-domain') {
      const currentHost =
        typeof window !== 'undefined' && window.location?.hostname
          ? window.location.hostname
          : 'this app domain';
      setUnauthorizedDomainHost(currentHost);
      setCopiedDomainHost(false);
      return `Google Sign-In is blocked on preview domain "${currentHost}". Open https://8420.pages.dev or add this host to Firebase Authorized domains.`;
    }
    setUnauthorizedDomainHost(null);
    if (code === 'auth/popup-blocked') {
      return 'Google sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return 'Google sign-in window was closed before completing sign-in. Please try again.';
    }
    return 'Google sign-in could not complete. Please try again.';
  };

  const handleCopyUnauthorizedDomain = () => {
    if (!unauthorizedDomainHost || !navigator.clipboard) return;
    navigator.clipboard
      .writeText(unauthorizedDomainHost)
      .then(() => {
        setCopiedDomainHost(true);
        window.setTimeout(() => setCopiedDomainHost(false), 2200);
      })
      .catch(() => {});
  };

  const signInWithGooglePopup = async () => {
    try {
      const res = await signInWithPopup(auth, googleProvider);
      setUnauthorizedDomainHost(null);
      setLoginModalError('');
      return res;
    } catch (err) {
      const message = formatSignInError(err);
      console.warn('Google Sign-In did not complete:', message);
      throw new Error(message);
    }
  };

  const handleSignIn = async () => {
    try {
      setLoginModalError('');
      await signInWithGooglePopup();
    } catch (err) {
      const msg = err instanceof Error ? err.message : formatSignInError(err);
      setStatusBanner(msg);
      setLoginModalError(msg);
    }
  };

  const handlePortalSignIn = async (targetView: AppView, forceNewLogin = false) => {
    try {
      setLoginModalError('');
      if (!firebaseUser || forceNewLogin) {
        await signInWithGooglePopup();
      }
      const pendingAction = postLoginView;
      setPostLoginView(null);
      setShowLoginModal(false);
      if (pendingAction === 'sell' && targetView !== 'admin') {
        navigateWithLoader('products', 'Opening Buy & Sell...', () => {
          setEditingProduct(null);
          setShowSellModal(true);
        });
        return;
      }
      const nextView: AppView =
        pendingAction && pendingAction !== 'sell' && targetView !== 'admin'
          ? pendingAction
          : targetView;
      navigateWithLoader(nextView, 'Opening your portal...');
    } catch (err) {
      const msg = err instanceof Error ? err.message : formatSignInError(err);
      setLoginModalError(msg);
      setStatusBanner(msg);
    }
  };

  const handleAddMyServicesClick = () => {
    if (firebaseUser) {
      if (activeBan && !isAdmin) {
        setShowBanModal(true);
        return;
      }
      navigateWithLoader('onboarding', 'Opening business registration...');
      return;
    }
    setLoginModalError('');
    setPostLoginView('onboarding');
    setShowLoginModal(true);
  };

  const handleSellProductClick = () => {
    if (firebaseUser) {
      if (activeBan && !isAdmin) {
        setShowBanModal(true);
        return;
      }
      setEditingProduct(null);
      setShowSellModal(true);
      return;
    }
    setLoginModalError('');
    setPostLoginView('sell');
    setShowLoginModal(true);
  };

  const handleCheckBanForSignup = async (opts: {
    phone?: string;
    email?: string;
    idNumber?: string;
  }): Promise<BanRecord | null> => {
    if (isAdmin) return null;
    const found = await checkBanLocksInCloud({
      uid: firebaseUser?.uid,
      email: opts.email || firebaseUser?.email || customer.email,
      phone: opts.phone || customer.phone,
      idNumber: opts.idNumber,
    }).catch(() => null);
    if (found) {
      setActiveBan(found);
    }
    return found;
  };

  const handleSubmitBanAppeal = async (payload: {
    ban: BanRecord;
    message: string;
    phone?: string;
  }) => {
    if (!firebaseUser) {
      throw new Error('Please sign in first.');
    }
    const created = await submitBanAppealInCloud({
      ban: payload.ban,
      uid: firebaseUser.uid,
      appellantName: customer.name || firebaseUser.displayName || 'Postmasburg Resident',
      email: firebaseUser.email || customer.email || '',
      phone: payload.phone || customer.phone || '',
      message: payload.message,
    });
    setState((prev) => ({
      ...prev,
      banAppeals: [created, ...(prev.banAppeals || []).filter((a) => a.id !== created.id)],
    }));
  };

  const handleDeleteProvider = async (
    providerOrId: ProviderProfile | string,
    reason: string,
    role: 'owner' | 'admin'
  ) => {
    if (!firebaseUser) throw new Error('Please sign in first.');
    const target =
      typeof providerOrId === 'string'
        ? state.providers.find((p) => p.id === providerOrId)
        : providerOrId;
    if (!target) throw new Error('Business listing not found.');

    const deletedRecord = await deleteProviderWithReasonInCloud(
      target,
      reason,
      firebaseUser.uid,
      role
    );
    const remainingProviders = state.providers.filter((p) => p.id !== target.id);
    setState((prev) => ({
      ...prev,
      providers: remainingProviders.filter((p) => p.id !== target.id),
      deletedBusinesses: [deletedRecord, ...(prev.deletedBusinesses || [])],
    }));
    if (selectedProviderId === target.id) {
      const nextOwned = remainingProviders.find((p) => p.ownerUid === firebaseUser.uid);
      setSelectedProviderId(nextOwned?.id || remainingProviders[0]?.id || 'prov-1');
    }
    if (activeProfileProviderId === target.id) {
      setActiveProfileProviderId(null);
      setView('home');
    }
    setStatusBanner(`"${target.businessName}" has been permanently removed.`);
  };

  const handleAdminBanUser = async (payload: {
    targetUid: string;
    targetEmail?: string;
    targetPhone?: string;
    targetIdNumberHash?: string;
    targetBusinessName?: string;
    reason: string;
  }) => {
    if (!firebaseUser || !isAdmin) throw new Error('Admin sign-in required.');
    const suspendProviderIds = state.providers
      .filter((p) => p.ownerUid === payload.targetUid)
      .map((p) => p.id);
    await adminBanAccountInCloud({
      ...payload,
      bannedByUid: firebaseUser.uid,
      suspendProviderIds,
    });
    await refreshCloud(firebaseUser.uid, isAdmin);
    setStatusBanner(
      `Account suspended and ${suspendProviderIds.length} business listing(s) blocked.`
    );
  };

  const handleAdminResolveBanAppeal = async (
    appeal: BanAppeal,
    decision: 'reinstated' | 'rejected',
    adminNote?: string
  ) => {
    if (!firebaseUser || !isAdmin) throw new Error('Admin sign-in required.');
    await adminResolveBanAppealInCloud(appeal, decision, adminNote);
    await refreshCloud(firebaseUser.uid, isAdmin);
    setStatusBanner(
      decision === 'reinstated'
        ? `Reinstated ${appeal.appellantName} and lifted account locks.`
        : `Rejected appeal from ${appeal.appellantName}.`
    );
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveBan(null);
    setShowBanModal(false);
    setView('home');
  };

  const liveProviders = useMemo(() => {
    return state.providers.filter((p) => isProviderLive(p));
  }, [state.providers]);

  const allServiceCategories = useMemo(
    () => mergeCategoryLists(INITIAL_CATEGORIES, state.categories),
    [state.categories]
  );

  const fixedNonOtherServiceCategories = useMemo(
    () => new Set(allServiceCategories.filter((c) => c !== 'Other Services')),
    [allServiceCategories]
  );

  const visibleServiceCategories = useMemo(
    () => filterCategoriesSmart(allServiceCategories, serviceCatSearch, 'service'),
    [allServiceCategories, serviceCatSearch]
  );

  const browsableProviders = useMemo(() => {
    const filtered = liveProviders.filter((p) => {
      if (selectedCategories.length > 0) {
        const matchesDirect = selectedCategories.includes(p.category);
        const matchesOtherFallback =
          selectedCategories.includes('Other Services') &&
          !fixedNonOtherServiceCategories.has(p.category);
        if (!matchesDirect && !matchesOtherFallback) return false;
      }
      if (ratingFilter === 'weekends') {
        if (p.workingSchedule) {
          const openSat = !p.workingSchedule.sat?.closed;
          const openSun = !p.workingSchedule.sun?.closed;
          if (!openSat && !openSun) return false;
        } else {
          const hrs = p.workingHours.toLowerCase();
          if (!hrs.includes('sat') && !hrs.includes('sun') && !hrs.includes('weekend')) {
            return false;
          }
        }
      }
      return true;
    });

    const enriched = filtered
      .map((p) => {
        const stats = getProviderRatingStats(p.id, state.reviews);
        const minPrice = getProviderMinPrice(p);
        return {
          provider: p,
          ...stats,
          minPrice,
        };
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
  }, [
    liveProviders,
    selectedCategories,
    fixedNonOtherServiceCategories,
    ratingFilter,
    serviceSort,
    state.reviews,
  ]);

  useEffect(() => {
    setServicesPage(1);
  }, [selectedCategories, ratingFilter, serviceSort]);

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

  const orderedBrowseProducts = useMemo(() => {
    if (productOrderIds.length === 0) return state.products;
    const byId = new Map(state.products.map((p) => [p.id, p]));
    const ordered: MarketplaceProduct[] = [];
    const seen = new Set<string>();
    for (const id of productOrderIds) {
      const item = byId.get(id);
      if (item) {
        ordered.push(item);
        seen.add(id);
      }
    }
    for (const p of state.products) {
      if (!seen.has(p.id)) ordered.push(p);
    }
    return ordered;
  }, [productOrderIds, state.products]);

  const activeProductProfile = activeProductProfileId
    ? state.products.find((p) => p.id === activeProductProfileId) || null
    : null;

  const runSearch = async (queryText: string) => {
    const trimmed = queryText.trim();
    if (!trimmed) return;
    setSearchInput(trimmed);
    setView('home');
    setSearchError('');
    setTownRequestSent(false);

    const mod = checkProhibitedContent([{ label: 'search', text: trimmed }]);
    if (!mod.allowed) {
      setSearchResult(null);
      setSearchError(
        mod.reason ||
          'This search contains prohibited items or services and is blocked by Restriction Mode.'
      );
      return;
    }

    setSearching(true);
    setSearchProgress(20);
    const searchTicker = window.setInterval(() => {
      setSearchProgress((prev) => (prev < 90 ? Math.min(90, prev + 14) : prev));
    }, 150);
    try {
      let typed: SearchResponse;
      try {
        const res = await fetch('/api/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: trimmed,
            providers: state.providers,
            reviews: state.reviews,
            categories: allServiceCategories,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Search could not complete.');
        }
        typed = data as SearchResponse;
      } catch {
        typed = runSmartLocalSearch({
          query: trimmed,
          providers: state.providers,
          reviews: state.reviews,
          categories: allServiceCategories,
        });
      }

      setSearchProgress(100);
      setSearchResult(typed);
      setTownRequestCategory(typed.suggestedCategory || state.categories[0] || 'Plumbing');
      setTownRequestDetails(trimmed);
      setSearchHistory((prev) => {
        const next = [
          {
            id: `hist-${Date.now()}`,
            query: trimmed,
            matchCount: typed.matches.length,
            timestamp: 'Just now',
          },
          ...prev.filter((h) => h.query.toLowerCase() !== trimmed.toLowerCase()).slice(0, 9),
        ];
        writeLocalSearchHistory(firebaseUser?.uid || 'guest', next);
        return next;
      });
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Smart search failed.');
    } finally {
      window.clearInterval(searchTicker);
      setSearching(false);
    }
  };

  const handleOpenQuickView = (providerId: string, matchReason?: string) => {
    if (view === 'home') {
      scrollPositionsRef.current.home = window.scrollY;
    }
    setQuickViewItem({ providerId, matchReason });
  };

  const handleOpenFullProfile = async (
    providerId: string,
    initialSection?: ProfileSectionKind
  ) => {
    if (view === 'home' && !quickViewItem) {
      scrollPositionsRef.current.home = window.scrollY;
    }
    if (view !== 'profile') {
      profileReturnViewRef.current = view;
    }
    const prov = state.providers.find((p) => p.id === providerId);
    navigateWithLoader(
      'profile',
      `Opening ${prov?.businessName || 'business profile'}...`,
      () => {
        setQuickViewItem(null);
        setProfileInitialSectionKind(initialSection);
        setActiveProfileProviderId(providerId);
      }
    );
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

  const handleOpenNotification = (notif: UserNotificationItem) => {
    handleMarkNotificationRead(notif.id);
    if (notif.target.kind === 'product') {
      const targetProductId = notif.target.productId;
      const prod = state.products.find((p) => p.id === targetProductId);
      if (prod) {
        handleOpenProductProfile(prod);
      } else {
        navigateWithLoader('products', 'Opening Buy & Sell...');
      }
      return;
    }
    if (notif.target.kind === 'provider') {
      void handleOpenFullProfile(notif.target.providerId);
      return;
    }
    if (notif.target.conversationId) {
      setActiveConversationId(notif.target.conversationId);
    }
    if (notif.target.providerId) {
      setSelectedProviderId(notif.target.providerId);
    }
    navigateWithLoader(notif.target.view, 'Opening notification...');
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
      const cred = await signInWithGooglePopup();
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
    activeUser
      .getIdToken()
      .then((idToken) =>
        fetch('/api/sms/notify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            phone: provider.phone,
            message: `8420 Pages: New job request from ${activeCustomer.name} (${payload.customerArea}) for ${payload.serviceNeeded}.`,
          }),
        })
      )
      .catch(() => {});

    const activeAdmin =
      Boolean(activeUser.emailVerified) &&
      activeUser.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();
    await refreshCloud(activeUser.uid, activeAdmin);
  };

  const handlePostOpenTownRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchResult) return;
    const mod = checkProhibitedContent([
      { label: 'searchQuery', text: searchResult.query },
      { label: 'categoryHint', text: townRequestCategory },
      { label: 'details', text: townRequestDetails },
    ]);
    if (!mod.allowed) {
      setStatusBanner(mod.reason || 'Prohibited requests are blocked by Restriction Mode.');
      return;
    }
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
    gateway: 'paystack' | 'payfast' | 'yoco' | 'auto',
    billingPlan?: SubscriptionBillingPlan,
    termsConsent?: TermsConsentRecord
  ) => {
    const monthsCovered =
      billingPlan?.planType === 'multi_month'
        ? Math.max(2, Math.min(24, Math.round(billingPlan.months || 3)))
        : 1;
    const normalizedPlan: SubscriptionBillingPlan = billingPlan
      ? {
          ...billingPlan,
          months: monthsCovered,
          totalAmountZar:
            billingPlan.totalAmountZar ?? state.subscriptionMonthlyPriceZar * monthsCovered,
        }
      : {
          planType: 'one_off',
          months: 1,
          totalAmountZar: state.subscriptionMonthlyPriceZar,
        };
    const amountZar = Math.max(
      1,
      Math.round(normalizedPlan.totalAmountZar ?? state.subscriptionMonthlyPriceZar * monthsCovered)
    );

    const res = await fetch('/api/payments/create-checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        providerId: provider.id,
        businessName: provider.businessName,
        email: provider.email,
        amountZar,
        gateway,
        billingPlan: normalizedPlan,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not start checkout.');

    if (data.checkoutId) {
      try {
        sessionStorage.setItem(
          `8420_pending_checkout_plan_${data.checkoutId}`,
          JSON.stringify(normalizedPlan)
        );
        if (termsConsent) {
          sessionStorage.setItem(
            `8420_pending_checkout_terms_${data.checkoutId}`,
            JSON.stringify(termsConsent)
          );
        }
      } catch {
        // Ignore sessionStorage write errors
      }
    }

    if (
      (data.mode === 'paystack_redirect' || data.mode === 'yoco_redirect') &&
      data.checkoutUrl
    ) {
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
    const effectivePlan: SubscriptionBillingPlan = verified.billingPlan || normalizedPlan;
    const effectiveMonths =
      effectivePlan.planType === 'multi_month'
        ? Math.max(2, Math.min(24, Math.round(effectivePlan.months || monthsCovered)))
        : 1;
    const subEnd = addMonthsIsoDate(provider.subscriptionEndsAt, effectiveMonths);

    await updateProviderInCloud(provider.id, {
      subscriptionStatus: 'active',
      subscriptionEndsAt: subEnd,
      subscriptionPlan: effectivePlan,
      ...(termsConsent ? { termsConsent } : {}),
    });
    await createPaymentRecordInCloud({
      providerId: provider.id,
      businessName: provider.businessName,
      providerOwnerUid: provider.ownerUid || firebaseUser?.uid || 'unknown',
      gateway: 'demo',
      amountZar: typeof verified.amountZar === 'number' ? verified.amountZar : amountZar,
      status: 'completed',
      checkoutId: data.checkoutId,
      ...(termsConsent ? { termsConsent } : {}),
    }).catch(() => {});
    if (firebaseUser) {
      await refreshCloud(firebaseUser.uid, isAdmin);
    }
  };

  const handleCreateProduct = async (payload: SellProductPayload) => {
    let activeUser = firebaseUser;
    if (!activeUser) {
      const cred = await signInWithGooglePopup();
      activeUser = cred.user;
      const account = await ensureUserDocs(
        activeUser.uid,
        activeUser.displayName || 'Postmasburg Resident',
        activeUser.email || ''
      );
      setCustomer(account);
    }

    if (activeBan && !isAdmin) {
      setShowBanModal(true);
      throw new Error('Your account is currently suspended and cannot post new items.');
    }

    const created = await createProductInCloud(activeUser.uid, payload);
    setState((prev) => ({
      ...prev,
      products: [created, ...prev.products.filter((p) => p.id !== created.id)],
    }));
    setEditingProduct(null);
    setShowSellModal(false);
    setView('products');
    setStatusBanner(`"${created.title}" is now live in Postmasburg Buy & Sell!`);
  };

  const handleOpenEditProduct = (product: MarketplaceProduct) => {
    setEditingProduct(product);
    setShowSellModal(true);
  };

  const handleUpdateProduct = async (productId: string, payload: SellProductPayload) => {
    const updatedPatch = await updateProductInCloud(productId, payload);
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) => (p.id === productId ? { ...p, ...updatedPatch } : p)),
    }));
    setSelectedProduct((prev) =>
      prev && prev.id === productId ? { ...prev, ...updatedPatch } : prev
    );
    setEditingProduct(null);
    setShowSellModal(false);
    setStatusBanner(`"${updatedPatch.title || 'Your listing'}" has been updated!`);
  };

  const handleToggleProductSold = async (product: MarketplaceProduct) => {
    const nextStatus: 'available' | 'sold' = product.status === 'sold' ? 'available' : 'sold';
    await updateProductStatusInCloud(product.id, nextStatus);
    const nextHidden = nextStatus === 'available' ? false : Boolean(product.hiddenFromPublic);
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.id === product.id ? { ...p, status: nextStatus, hiddenFromPublic: nextHidden } : p
      ),
    }));
    setSelectedProduct((prev) =>
      prev && prev.id === product.id
        ? { ...prev, status: nextStatus, hiddenFromPublic: nextHidden }
        : prev
    );
  };

  const handleToggleProductHiddenFromPublic = async (product: MarketplaceProduct) => {
    const nextHidden = !product.hiddenFromPublic;
    await updateProductVisibilityInCloud(product.id, nextHidden);
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.id === product.id ? { ...p, hiddenFromPublic: nextHidden } : p
      ),
    }));
    setSelectedProduct((prev) =>
      prev && prev.id === product.id ? { ...prev, hiddenFromPublic: nextHidden } : prev
    );
    setStatusBanner(
      nextHidden
        ? `"${product.title}" moved to your backend Sold History only (hidden from public Buy & Sell).`
        : `"${product.title}" is visible in Buy & Sell again.`
    );
  };

  const handleDeleteProduct = async (productId: string) => {
    await deleteProductInCloud(productId);
    setState((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== productId),
    }));
    setSelectedProduct((prev) => (prev && prev.id === productId ? null : prev));
    if (activeProductProfileId === productId) {
      setActiveProductProfileId(null);
      setView('products');
    }
  };

  const handleOpenProductQuickLook = (
    product: MarketplaceProduct,
    activeCategoryScope = 'All',
    orderedList?: MarketplaceProduct[]
  ) => {
    if (view === 'products') {
      scrollPositionsRef.current.products = window.scrollY;
    }
    setProductSwipeCategory(activeCategoryScope || 'All');
    if (orderedList && orderedList.length > 0) {
      setProductOrderIds(orderedList.map((p) => p.id));
    } else if (!orderedList) {
      setProductOrderIds([]);
    }
    setSelectedProduct(product);
  };

  const handleOpenProductProfile = (product: MarketplaceProduct) => {
    if (view === 'products' && !selectedProduct) {
      scrollPositionsRef.current.products = window.scrollY;
    }
    navigateWithLoader('product_profile', `Loading ${product.title}...`, () => {
      setSelectedProduct(null);
      setActiveProductProfileId(product.id);
    });
  };

  const handleNavigateProduct = (nextProduct: MarketplaceProduct) => {
    if (selectedProduct) {
      setSelectedProduct(nextProduct);
    }
    if (view === 'product_profile') {
      setActiveProductProfileId(nextProduct.id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSubmitSellerReview = async (payload: {
    sellerUid: string;
    sellerName: string;
    productId: string;
    productTitle: string;
    rating: number;
    comment: string;
  }) => {
    let activeUser = firebaseUser;
    let activeCustomer = customer;
    if (!activeUser) {
      const cred = await signInWithGooglePopup();
      activeUser = cred.user;
      activeCustomer = await ensureUserDocs(
        activeUser.uid,
        activeUser.displayName || 'Postmasburg Resident',
        activeUser.email || ''
      );
      setCustomer(activeCustomer);
    }
    if (payload.sellerUid === activeUser.uid) {
      throw new Error('You cannot review your own seller profile.');
    }
    const created = await createSellerReviewInCloud({
      sellerUid: payload.sellerUid,
      sellerName: payload.sellerName,
      productId: payload.productId,
      productTitle: payload.productTitle,
      reviewerUid: activeUser.uid,
      reviewerName: activeCustomer.name || activeUser.displayName || 'Postmasburg Resident',
      rating: payload.rating,
      comment: payload.comment,
    });
    setState((prev) => ({
      ...prev,
      sellerReviews: [created, ...prev.sellerReviews.filter((r) => r.id !== created.id)],
    }));
  };

  const handleReplySellerReview = async (reviewId: string, reply: string) => {
    await replyToSellerReviewInCloud(reviewId, reply);
    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => ({
      ...prev,
      sellerReviews: prev.sellerReviews.map((r) =>
        r.id === reviewId ? { ...r, sellerReply: reply, sellerRepliedAt: today } : r
      ),
    }));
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
      try {
        const cred = await signInWithGooglePopup();
        activeUser = cred.user;
        activeCustomer = await ensureUserDocs(
          activeUser.uid,
          activeUser.displayName || 'Postmasburg Resident',
          activeUser.email || ''
        );
        setCustomer(activeCustomer);
      } catch (err) {
        setStatusBanner(err instanceof Error ? err.message : formatSignInError(err));
        return;
      }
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

  const isBusinessPortal = view === 'provider' || view === 'onboarding';
  const isOwnerPortal = view === 'admin';

  if (!authReady && !showIntroSplash) {
    return (
      <WaveLoader
        fullScreen
        progress={bootProgress}
        label="Loading 8420 PAGES directory..."
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F9F9F7] text-[#181A1B] pb-16 md:pb-0 overflow-x-hidden">
      {showIntroSplash && <IntroBookSplash onComplete={handleFinishIntroSplash} />}
      {!showIntroSplash && transitionState.active && (
        <WaveLoader
          fullScreen
          progress={transitionState.progress}
          label={transitionState.label}
        />
      )}
      {/* SEPARATE PORTAL TOP HEADERS */}
      {isOwnerPortal ? (
        <header className="bg-[#181A1B] text-white border-b border-[#2D3134]">
          <div className="max-w-6xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white p-0.5 shrink-0 flex items-center justify-center">
                <img
                  src="/assets/logo-8420-transparent.png"
                  alt="8420 Pages"
                  className="w-full h-full object-contain"
                />
              </div>
              <Shield size={18} className="text-[#4ADE80] shrink-0 hidden sm:block" />
              <div className="min-w-0">
                <span className="font-display text-base sm:text-lg font-bold tracking-tight block truncate">
                  8420 Pages · Website Owner Portal
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => navigateWithLoader('notifications', 'Opening Notifications...')}
                aria-label={`Notifications (${unreadNotificationsCount} unread)`}
                title="View notifications"
                className="relative min-h-[40px] px-2.5 py-2 rounded-xl border border-white/25 hover:bg-white/10 text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Bell size={16} />
                {unreadNotificationsCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#DC2626] text-white text-[10px] font-bold leading-none tabular-nums">
                    {unreadNotificationsCount}
                  </span>
                )}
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
              <div className="w-10 h-10 rounded-xl bg-white p-0.5 shrink-0 flex items-center justify-center">
                <img
                  src="/assets/logo-8420-transparent.png"
                  alt="8420 Pages"
                  className="w-full h-full object-contain"
                />
              </div>
              <Store size={18} className="text-[#86EFAC] shrink-0 hidden sm:block" />
              <div className="min-w-0">
                <span className="font-display text-base sm:text-lg font-bold tracking-tight block truncate">
                  8420 Pages · Business Owner Portal
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => navigateWithLoader('notifications', 'Opening Notifications...')}
                aria-label={`Notifications (${unreadNotificationsCount} unread)`}
                title="View notifications"
                className="relative min-h-[40px] px-2.5 py-2 rounded-xl border border-white/25 hover:bg-white/10 text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Bell size={16} />
                {unreadNotificationsCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#DC2626] text-white text-[10px] font-bold leading-none tabular-nums">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>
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
        <header className="relative z-40 bg-white border-b border-[#E5E3DC]">
          {/* Row 1: Brand + Right Action Controls (fitted cleanly on mobile 320px+) */}
          <div className="w-full max-w-6xl mx-auto px-2.5 sm:px-4 h-14 md:h-[72px] flex items-center justify-between gap-1.5 sm:gap-2 md:gap-4">
            <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="md:hidden min-h-[38px] min-w-[38px] sm:min-h-[44px] sm:min-w-[44px] rounded-lg sm:rounded-xl border border-[#E5E3DC] bg-white flex items-center justify-center text-[#181A1B] cursor-pointer shrink-0"
                aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
              </button>
              <button
                type="button"
                onClick={() => navigateWithLoader('home', 'Opening Services directory...')}
                className="inline-flex items-center gap-1.5 sm:gap-2.5 font-display font-bold tracking-tight text-[#181A1B] min-w-0 cursor-pointer"
              >
                <img
                  src="/assets/logo-8420-transparent.png"
                  alt="8420 Pages logo"
                  className="w-7 h-7 sm:w-10 sm:h-10 object-contain shrink-0"
                />
                <div className="flex flex-col items-start leading-none min-w-0">
                  <span className="font-display text-[13px] min-[380px]:text-sm sm:text-lg md:text-xl font-extrabold tracking-tight text-[#181A1B] truncate">
                    8420 PAGES
                  </span>
                  <span className="hidden sm:block text-[10px] font-semibold tracking-wider uppercase text-[#5E6266] mt-0.5">
                    Postmasburg · 8420
                  </span>
                </div>
              </button>
            </div>

            <div className="flex items-center gap-1 sm:gap-1.5 md:gap-2 shrink-0">
              <PWAInstallButton />
              {/* Persistent Top Notification Bell Widget */}
              <button
                type="button"
                onClick={() => navigateWithLoader('notifications', 'Opening Notifications...')}
                aria-label={`Notifications (${unreadNotificationsCount} unread)`}
                title="Open notifications & alerts"
                className={`relative inline-flex items-center justify-center gap-1 min-h-[36px] min-w-[36px] sm:min-h-[42px] px-2 sm:px-2.5 rounded-lg md:rounded-xl border text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                  view === 'notifications'
                    ? 'border-[#1B5E3F] bg-[#EEF5F0] text-[#1B5E3F]'
                    : 'border-[#D4D0C5] bg-white text-[#181A1B] hover:border-[#1B5E3F]'
                }`}
              >
                <Bell className="w-4 h-4" />
                {unreadNotificationsCount > 0 && (
                  <span className="px-1 py-0.5 rounded-full bg-[#DC2626] text-white text-[10px] font-bold leading-none tabular-nums">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowShareModal(true)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[36px] min-w-[36px] sm:min-h-[42px] px-2 md:px-3 py-1.5 rounded-lg md:rounded-xl border border-[#D4D0C5] bg-white text-[#181A1B] hover:border-[#181A1B] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Share link, download printable QR poster, or save to home screen"
              >
                <QrCode className="w-4 h-4 text-[#1B5E3F]" />
                <span className="hidden sm:inline">Share / QR</span>
              </button>
              {firebaseUser ? (
                <>
                  <button
                    type="button"
                    onClick={handleAddMyServicesClick}
                    className="hidden sm:inline-flex items-center justify-center min-h-[42px] px-3.5 py-1.5 rounded-xl border border-[#1B5E3F] text-[#1B5E3F] hover:bg-[#EEF5F0] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    List Your Business
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLoginModal(true)}
                    className="inline-flex items-center justify-center min-h-[36px] sm:min-h-[42px] px-2 sm:px-3 md:px-3.5 py-1 sm:py-1.5 rounded-lg md:rounded-xl bg-[#181A1B] text-white text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer max-w-[96px] sm:max-w-none"
                  >
                    <span className="truncate sm:hidden">{customer.name.split(' ')[0]}</span>
                    <span className="hidden sm:inline">{customer.name.split(' ')[0]} · Portals</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleAddMyServicesClick}
                    className="hidden sm:inline-flex items-center justify-center min-h-[42px] px-3.5 py-1.5 rounded-xl border border-[#D4D0C5] text-[#181A1B] hover:border-[#181A1B] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    List Your Business
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLoginModal(true)}
                    className="min-h-[36px] sm:min-h-[42px] px-2.5 sm:px-3.5 md:px-4 py-1 sm:py-1.5 rounded-lg md:rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1 md:gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                    <span>Sign In</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Row 2: Dedicated Desktop Navigation Strip (prevents logo/nav overlap at every viewport width) */}
          <div className="hidden md:block border-t border-[#F0EEE8] bg-[#FAF9F6]/70">
            <nav
              aria-label="Primary navigation"
              className="w-full max-w-6xl mx-auto px-4 flex items-center gap-3 lg:gap-5 text-[13px] font-medium text-[#5E6266] overflow-x-auto"
            >
              <button
                type="button"
                onClick={() => navigateWithLoader('home', 'Opening Services directory...')}
                className={`min-h-[42px] inline-flex items-center hover:text-[#181A1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  view === 'home' || view === 'profile'
                    ? 'text-[#1B5E3F] font-semibold border-[#1B5E3F]'
                    : 'border-transparent'
                }`}
              >
                Services
              </button>
              <button
                type="button"
                onClick={() => navigateWithLoader('products', 'Opening Buy & Sell...')}
                className={`min-h-[42px] inline-flex items-center hover:text-[#181A1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  view === 'products' || view === 'product_profile'
                    ? 'text-[#1B5E3F] font-semibold border-[#1B5E3F]'
                    : 'border-transparent'
                }`}
              >
                Buy &amp; Sell
              </button>
              <button
                type="button"
                onClick={() => navigateWithLoader('emergency', 'Opening Emergency directory...')}
                className={`min-h-[42px] inline-flex items-center gap-1.5 hover:text-[#B91C1C] transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  view === 'emergency'
                    ? 'text-[#DC2626] font-semibold border-[#DC2626]'
                    : 'border-transparent'
                }`}
              >
                <Siren size={14} className="text-[#DC2626]" />
                <span>Emergency</span>
              </button>
              <button
                type="button"
                onClick={() => navigateWithLoader('saved', 'Opening your Saved items...')}
                className={`min-h-[42px] hover:text-[#181A1B] transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer border-b-2 ${
                  view === 'saved'
                    ? 'text-[#1B5E3F] font-semibold border-[#1B5E3F]'
                    : 'border-transparent'
                }`}
              >
                <Bookmark size={14} />
                <span>Saved</span>
                {(savedLibrary.savedProfiles.length > 0 || savedLibrary.savedNumbers.length > 0) && (
                  <span className="px-1.5 py-0.5 rounded-md bg-[#EEF5F0] text-[#1B5E3F] text-[10px] font-bold leading-none tabular-nums">
                    {savedLibrary.savedProfiles.length + savedLibrary.savedNumbers.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => navigateWithLoader('notifications', 'Opening Notifications...')}
                className={`min-h-[42px] hover:text-[#181A1B] transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer border-b-2 ${
                  view === 'notifications'
                    ? 'text-[#1B5E3F] font-semibold border-[#1B5E3F]'
                    : 'border-transparent'
                }`}
              >
                <Bell size={14} />
                <span>Notifications</span>
                {unreadNotificationsCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-[#DC2626] text-white text-[10px] font-bold leading-none tabular-nums">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => navigateWithLoader('messages', 'Opening Messages...')}
                className={`min-h-[42px] hover:text-[#181A1B] transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer border-b-2 ${
                  view === 'messages'
                    ? 'text-[#1B5E3F] font-semibold border-[#1B5E3F]'
                    : 'border-transparent'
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
                onClick={() => navigateWithLoader('customer', 'Opening My Bookings...')}
                className={`min-h-[42px] inline-flex items-center hover:text-[#181A1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  view === 'customer'
                    ? 'text-[#1B5E3F] font-semibold border-[#1B5E3F]'
                    : 'border-transparent'
                }`}
              >
                My Bookings
              </button>
              <button
                type="button"
                onClick={() => navigateWithLoader('provider', 'Opening Business Portal...')}
                className="min-h-[42px] inline-flex items-center hover:text-[#181A1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 border-transparent"
              >
                Business Portal
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => navigateWithLoader('admin', 'Opening Owner Admin...')}
                  className="min-h-[42px] inline-flex items-center text-[#1B5E3F] font-semibold hover:text-[#154A31] transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 border-transparent"
                >
                  Owner Admin
                </button>
              )}
            </nav>
          </div>

          {/* Clean Mobile Navigation Overlay Drawer (isolated scroll — never reveals background page underneath) */}
          {mobileMenuOpen && (
            <div
              className="fixed inset-x-0 top-14 bottom-14 z-40 md:hidden bg-white border-t border-[#E5E3DC] overflow-y-auto overscroll-contain px-3 py-3"
              role="dialog"
              aria-modal="true"
              aria-label="Mobile menu"
            >
              <div className="grid grid-cols-1 gap-1.5 text-[13px] font-semibold">
                <button
                  type="button"
                  onClick={() => navigateWithLoader('home', 'Opening Services directory...')}
                  className="w-full min-h-[42px] px-3.5 rounded-xl text-left flex items-center justify-between bg-[#FAF9F6] text-[#181A1B] cursor-pointer"
                >
                  <span>Services Directory</span>
                  <Home size={16} className="text-[#1B5E3F]" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateWithLoader('products', 'Opening Buy & Sell...')}
                  className="w-full min-h-[42px] px-3.5 rounded-xl text-left flex items-center justify-between bg-[#FAF9F6] text-[#181A1B] cursor-pointer"
                >
                  <span>Buy &amp; Sell</span>
                  <ShoppingBag size={16} className="text-[#1B5E3F]" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateWithLoader('emergency', 'Opening Emergency directory...')}
                  className="w-full min-h-[42px] px-3.5 rounded-xl text-left flex items-center justify-between bg-[#FEF2F2] border border-[#FECACA] text-[#7F1D1D] cursor-pointer"
                >
                  <span>Emergency (Postmasburg 8420 &amp; SA)</span>
                  <Siren size={16} className="text-[#DC2626]" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateWithLoader('notifications', 'Opening Notifications...')}
                  className="w-full min-h-[42px] px-3.5 rounded-xl text-left flex items-center justify-between bg-[#FAF9F6] text-[#181A1B] cursor-pointer"
                >
                  <span>
                    Notifications{' '}
                    {unreadNotificationsCount > 0 ? `(${unreadNotificationsCount} new)` : ''}
                  </span>
                  <Bell size={16} className="text-[#0369A1]" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateWithLoader('saved', 'Opening Saved items...')}
                  className="w-full min-h-[42px] px-3.5 rounded-xl text-left flex items-center justify-between bg-[#FAF9F6] text-[#181A1B] cursor-pointer"
                >
                  <span>Saved Profiles &amp; Numbers</span>
                  <Bookmark size={16} className="text-[#1B5E3F]" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateWithLoader('messages', 'Opening Messages...')}
                  className="w-full min-h-[42px] px-3.5 rounded-xl text-left flex items-center justify-between bg-[#FAF9F6] text-[#181A1B] cursor-pointer"
                >
                  <span>
                    Messages {unreadMessagesCount > 0 ? `(${unreadMessagesCount})` : ''}
                  </span>
                  <MessageSquare size={16} className="text-[#1B5E3F]" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateWithLoader('customer', 'Opening My Bookings...')}
                  className="w-full min-h-[42px] px-3.5 rounded-xl text-left flex items-center justify-between bg-[#FAF9F6] text-[#181A1B] cursor-pointer"
                >
                  <span>My Bookings</span>
                  <ClipboardList size={16} className="text-[#1B5E3F]" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateWithLoader('provider', 'Opening Business Portal...')}
                  className="w-full min-h-[42px] px-3.5 rounded-xl text-left flex items-center justify-between bg-[#FAF9F6] text-[#181A1B] cursor-pointer"
                >
                  <span>Business Portal</span>
                  <Store size={16} className="text-[#1B5E3F]" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleAddMyServicesClick();
                  }}
                  className="w-full min-h-[42px] px-3.5 rounded-xl text-left flex items-center justify-between bg-[#1B5E3F] text-white cursor-pointer"
                >
                  <span>List Your Business</span>
                  <Plus size={16} />
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => navigateWithLoader('admin', 'Opening Owner Admin...')}
                    className="w-full min-h-[42px] px-3.5 rounded-xl text-left flex items-center justify-between bg-[#181A1B] text-white cursor-pointer"
                  >
                    <span>Owner Admin</span>
                    <Shield size={16} />
                  </button>
                )}
              </div>
            </div>
          )}
        </header>
      )}

      <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-4 py-3.5 sm:py-6 space-y-4 md:space-y-6">
        <React.Suspense
          fallback={
            <div className="py-12 text-center text-sm text-[#5E6266]">Loading...</div>
          }
        >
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

        {statusBanner && (() => {
          const isWarningBanner =
            statusBanner.includes('Authorized domains') ||
            statusBanner.includes('authorized domains') ||
            statusBanner.includes('not authorized') ||
            statusBanner.includes('blocked') ||
            statusBanner.includes('could not') ||
            statusBanner.includes('Blocked');
          return (
            <div
              className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs sm:text-sm font-medium ${
                isWarningBanner
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#7F1D1D]'
                  : 'bg-[#EEF5F0] border-[#C6DFCD] text-[#1B5E3F]'
              }`}
            >
              <div className="flex items-start gap-2 min-w-0 flex-1">
                {isWarningBanner && (
                  <AlertTriangle size={16} className="text-[#DC2626] shrink-0 mt-0.5" />
                )}
                <span className="break-words [overflow-wrap:anywhere] min-w-0">
                  {statusBanner}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:shrink-0 pl-6 sm:pl-0">
                {unauthorizedDomainHost &&
                  (statusBanner.includes('Authorized domains') ||
                    statusBanner.includes('authorized domains')) && (
                    <button
                      type="button"
                      onClick={handleCopyUnauthorizedDomain}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#FECACA] text-xs font-semibold text-[#7F1D1D] hover:bg-[#FEE2E2] cursor-pointer whitespace-nowrap"
                    >
                      {copiedDomainHost ? <Check size={13} /> : <Copy size={13} />}
                      <span>{copiedDomainHost ? 'Domain Copied' : 'Copy Domain'}</span>
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => setStatusBanner('')}
                  className="text-xs underline cursor-pointer shrink-0 whitespace-nowrap"
                >
                  Dismiss
                </button>
              </div>
            </div>
          );
        })()}

        {/* HOME VIEW (SERVICES SECTION) */}
        {view === 'home' && (
          <div className="space-y-4 md:space-y-7">
            <section className="rounded-2xl md:rounded-3xl overflow-hidden border border-[#E5E3DC] bg-[#0B2239] relative shadow-sm">
              <img
                src="/assets/aistudio/Postmasburg_Sunset_Welcome_Banner__1__cabd057a.png"
                alt="Postmasburg 1893–1993 stone monument and water tower at sunset"
                className="absolute inset-0 w-full h-full object-cover object-[78%_center] md:object-[82%_center]"
              />
              <div
                className="absolute inset-0 bg-gradient-to-r from-[#071B30]/92 via-[#071B30]/65 to-[#071B30]/25"
                aria-hidden="true"
              />

              <div className="relative z-10 p-3.5 sm:p-6 md:px-8 md:py-7 space-y-2.5 sm:space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] sm:text-sm font-semibold text-[#E2F4EA] drop-shadow-xs">
                    Postmasburg (8420) Trade Directory · Northern Cape
                  </p>
                  <button
                    type="button"
                    onClick={handleAddMyServicesClick}
                    className="w-fit sm:w-auto min-h-[34px] sm:min-h-[42px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm border border-white/20"
                  >
                    <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span>Add My Services</span>
                  </button>
                </div>

                <div className="w-full md:max-w-[65%] space-y-2 sm:space-y-2.5">
                  <h1 className="font-display text-lg sm:text-3xl md:text-[2.15rem] font-bold text-white leading-[1.15] [text-wrap:balance] drop-shadow-sm">
                    Find trusted local help in Postmasburg
                  </h1>
                  <p className="text-[11px] sm:text-sm text-white/90 leading-snug max-w-xl drop-shadow-xs">
                    Describe what you need in plain words — we check local services, price lists,
                    and verified customer reviews.
                  </p>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      runSearch(searchInput);
                    }}
                    className="flex items-center gap-1.5 bg-white rounded-xl p-1 border border-white/30 shadow-sm max-w-xl"
                  >
                    <div className="flex-1 flex items-center gap-1.5 pl-2 min-w-0">
                      <Search className="w-4 h-4 text-[#5E6266] shrink-0" />
                      <input
                        ref={heroSearchInputRef}
                        type="text"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder="Search geyser, bakkie, electrical..."
                        aria-label="Search local services"
                        className="w-full min-h-[36px] sm:min-h-[42px] text-xs sm:text-sm text-[#181A1B] placeholder:text-[#6E7378] focus:outline-none bg-transparent min-w-0"
                      />
                      {searchInput && (
                        <button
                          type="button"
                          onClick={() => {
                            setSearchInput('');
                            setSearchResult(null);
                            setSearchError('');
                          }}
                          className="min-h-[30px] min-w-[30px] flex items-center justify-center text-[#6B7075] hover:text-[#181A1B] cursor-pointer shrink-0"
                          aria-label="Clear search"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <button
                      type="submit"
                      disabled={searching}
                      className="min-h-[34px] sm:min-h-[40px] px-3 sm:px-4 py-1.5 rounded-lg bg-[#1B5E3F] hover:bg-[#154A31] disabled:opacity-60 text-white font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5 hidden sm:inline" />
                      <span>{searching ? `${searchProgress}%` : 'Find Help'}</span>
                    </button>
                  </form>

                  <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 pt-0.5">
                    {QUICK_SEARCH_EXAMPLES.map((example) => (
                      <button
                        key={example}
                        type="button"
                        onClick={() => runSearch(example)}
                        className="min-h-[28px] sm:min-h-[32px] px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-lg bg-[#071B30]/60 hover:bg-[#1B5E3F] text-white text-[11px] sm:text-xs font-medium border border-white/25 backdrop-blur-xs transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {example}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {searching && (
              <WaveLoader
                fullScreen
                progress={searchProgress}
                label="Searching 8420 PAGES directory..."
              />
            )}

            {searchError && (
              <div className="p-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C] flex items-start gap-2.5">
                <AlertTriangle size={18} className="text-[#DC2626] shrink-0 mt-0.5" />
                <span>{searchError}</span>
              </div>
            )}

            {searchResult && (
              <section className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#1B5E3F]">
                      Smart search results · Cross-checked across profiles, phrases &amp; verified
                      reviews
                    </p>
                    <h2 className="font-display text-2xl font-bold text-[#181A1B]">
                      Results for “{searchResult.query}”
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchResult(null);
                      setSearchInput('');
                      setSearchError('');
                    }}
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
                    {searchResult.matches.map((m, idx) => (
                      <ProviderCard
                        key={m.provider.id}
                        provider={m.provider}
                        avgRating={m.avgRating}
                        reviewCount={m.reviewCount}
                        matchReason={m.reason}
                        isRecommended={idx === 0 && m.relevanceTier >= 2}
                        isSaved={isProfileSaved('provider', m.provider.id)}
                        onToggleSave={(p) =>
                          handleToggleSaveProfile({
                            targetType: 'provider',
                            targetId: p.id,
                            title: p.businessName,
                            subtitle: `${p.category} · ${p.ownerName}`,
                            phone: p.phone,
                          })
                        }
                        onSelect={(p) => handleOpenQuickView(p.id, m.reason)}
                      />
                    ))}
                  </div>
                )}
              </section>
            )}

            <section ref={servicesSectionRef} className="space-y-4 md:space-y-5 scroll-mt-4">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-2 md:gap-3">
                <div>
                  <h2 className="font-display text-lg sm:text-xl md:text-2xl font-bold text-[#181A1B]">
                    Postmasburg Trades &amp; Local Businesses
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5E6266] mt-0.5">
                    Browse approved local businesses, price lists, and verified customer reviews in
                    8420.
                  </p>
                </div>
                <div className="flex items-center justify-between sm:justify-start gap-2 md:gap-3">
                  <span className="text-xs md:text-sm font-medium text-[#5E6266] tabular-nums">
                    {browsableProviders.length === 0
                      ? `0 of ${liveProviders.length}`
                      : servicesBrowseMode === 'continuous'
                      ? `All ${browsableProviders.length} live`
                      : `${(safeServicesPage - 1) * LISTINGS_PER_PAGE + 1}–${Math.min(
                          safeServicesPage * LISTINGS_PER_PAGE,
                          browsableProviders.length
                        )} of ${browsableProviders.length}`}
                  </span>
                  <BrowseModeToggle
                    mode={servicesBrowseMode}
                    onChange={handleServicesBrowseModeChange}
                  />
                </div>
              </div>

              {/* CLEAN DROPDOWN FILTER & SORT BAR */}
              <div className="bg-white rounded-xl md:rounded-2xl border border-[#E5E3DC] p-3 md:p-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 lg:flex lg:flex-wrap lg:items-end gap-2.5 md:gap-3">
                  <div className="relative lg:min-w-[230px]" ref={serviceCatDropdownRef}>
                    <span className="block text-[11px] font-semibold text-[#5E6266] mb-1">
                      Category
                    </span>
                    <button
                      type="button"
                      id="service-cat-select"
                      onClick={() => setServiceCatMenuOpen((prev) => !prev)}
                      className={`w-full min-h-[38px] md:min-h-[42px] px-2.5 md:px-3 rounded-xl border text-xs md:text-sm font-medium text-[#181A1B] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        selectedCategories.length > 0
                          ? 'border-[#1B5E3F] bg-[#EEF5F0]/50'
                          : 'border-[#D4D0C5] bg-white hover:border-[#1B5E3F]'
                      }`}
                    >
                      <span className="truncate">
                        {selectedCategories.length === 0
                          ? `All categories (${liveProviders.length})`
                          : selectedCategories.length === 1
                          ? selectedCategories[0]
                          : `${selectedCategories.length} categories`}
                      </span>
                      <ChevronDown size={15} className="shrink-0 text-[#1B5E3F]" />
                    </button>

                    {serviceCatMenuOpen && (
                      <div className="absolute left-0 right-0 sm:right-auto sm:w-80 mt-1.5 z-30 bg-white rounded-xl border border-[#D4D0C5] shadow-xl p-2 space-y-1.5 max-h-80 overflow-y-auto">
                        <div className="sticky top-0 bg-white pt-0.5 pb-1.5 space-y-1.5 border-b border-[#F0EEE8] z-10">
                          <div className="flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-lg border border-[#D4D0C5] focus-within:border-[#1B5E3F] bg-[#FAF9F6]">
                            <Search size={13} className="text-[#5E6266] shrink-0" />
                            <input
                              type="text"
                              value={serviceCatSearch}
                              onChange={(e) => setServiceCatSearch(e.target.value)}
                              placeholder="Smart search categories (e.g. car, leak)..."
                              aria-label="Search service categories"
                              className="w-full bg-transparent text-xs text-[#181A1B] focus:outline-none py-1.5"
                            />
                            {serviceCatSearch && (
                              <button
                                type="button"
                                onClick={() => setServiceCatSearch('')}
                                aria-label="Clear category search"
                                className="text-[#5E6266] hover:text-[#181A1B] cursor-pointer"
                              >
                                <X size={13} />
                              </button>
                            )}
                          </div>
                          <div className="flex items-center justify-between px-1 text-[11px]">
                            <span className="font-semibold text-[#5E6266]">
                              {serviceCatSearch.trim()
                                ? `${visibleServiceCategories.length} matching categories`
                                : `All service categories (${allServiceCategories.length})`}
                            </span>
                            {selectedCategories.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setSelectedCategories([])}
                                className="font-semibold text-[#1B5E3F] hover:underline cursor-pointer"
                              >
                                Clear all
                              </button>
                            )}
                          </div>
                        </div>
                        {!serviceCatSearch.trim() && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCategories([]);
                              setServiceCatMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-xs cursor-pointer ${
                              selectedCategories.length === 0
                                ? 'bg-[#EEF5F0] text-[#1B5E3F] font-semibold'
                                : 'hover:bg-[#FAF9F6] text-[#181A1B]'
                            }`}
                          >
                            <span>All categories</span>
                            <span className="tabular-nums">{liveProviders.length}</span>
                          </button>
                        )}
                        {visibleServiceCategories.length === 0 ? (
                          <p className="px-2 py-3 text-xs text-[#5E6266] text-center">
                            No categories match &ldquo;{serviceCatSearch}&rdquo;.
                          </p>
                        ) : (
                          visibleServiceCategories.map((cat) => {
                            const count = liveProviders.filter((p) =>
                              cat === 'Other Services'
                                ? p.category === 'Other Services' ||
                                  !fixedNonOtherServiceCategories.has(p.category)
                                : p.category === cat
                            ).length;
                            const checked = selectedCategories.includes(cat);
                            const CatIcon = getCategoryIcon(cat);
                            return (
                              <label
                                key={cat}
                                className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-[#FAF9F6] text-xs cursor-pointer"
                              >
                                <span className="flex items-center gap-2 text-[#181A1B] min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      setSelectedCategories((prev) =>
                                        prev.includes(cat)
                                          ? prev.filter((c) => c !== cat)
                                          : [...prev, cat]
                                      )
                                    }
                                    className="accent-[#1B5E3F] w-4 h-4 shrink-0"
                                  />
                                  <CatIcon className="w-3.5 h-3.5 text-[#1B5E3F] shrink-0" />
                                  <span className="truncate">{cat}</span>
                                </span>
                                <span className="text-[#5E6266] tabular-nums shrink-0">
                                  {count}
                                </span>
                              </label>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>

                  <div className="lg:min-w-[165px]">
                    <label
                      htmlFor="service-rating-select"
                      className="block text-[11px] font-semibold text-[#5E6266] mb-1"
                    >
                      Rating &amp; hours
                    </label>
                    <select
                      id="service-rating-select"
                      value={ratingFilter}
                      onChange={(e) =>
                        setRatingFilter(e.target.value as 'all' | '4_plus' | 'weekends')
                      }
                      className="w-full min-h-[38px] md:min-h-[42px] px-2.5 md:px-3 rounded-xl border border-[#D4D0C5] bg-white text-xs md:text-sm text-[#181A1B] focus:outline-none focus:border-[#1B5E3F]"
                    >
                      <option value="all">All ratings &amp; hours</option>
                      <option value="4_plus">4.0★ &amp; above</option>
                      <option value="weekends">Open weekends</option>
                    </select>
                  </div>

                  <div className="lg:min-w-[175px]">
                    <label
                      htmlFor="service-sort-select"
                      className="block text-[11px] font-semibold text-[#5E6266] mb-1"
                    >
                      Sort by
                    </label>
                    <select
                      id="service-sort-select"
                      value={serviceSort}
                      onChange={(e) => setServiceSort(e.target.value as ServiceSortOption)}
                      className="w-full min-h-[38px] md:min-h-[42px] px-2.5 md:px-3 rounded-xl border border-[#D4D0C5] bg-white text-xs md:text-sm text-[#181A1B] focus:outline-none focus:border-[#1B5E3F]"
                    >
                      <option value="highest_rated">Highest rated</option>
                      <option value="alpha_asc">Name (A to Z)</option>
                      <option value="alpha_desc">Name (Z to A)</option>
                      <option value="price_asc">Price: lowest first</option>
                      <option value="price_desc">Price: highest first</option>
                    </select>
                  </div>

                  {(selectedCategories.length > 0 ||
                    ratingFilter !== 'all' ||
                    serviceSort !== 'highest_rated') && (
                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategories([]);
                          setServiceCatMenuOpen(false);
                          setRatingFilter('all');
                          setServiceSort('highest_rated');
                        }}
                        className="w-full sm:w-auto min-h-[42px] px-3.5 rounded-xl border border-[#D4D0C5] hover:border-[#181A1B] text-xs font-semibold text-[#42464A] cursor-pointer whitespace-nowrap"
                      >
                        Reset
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {browsableProviders.length === 0 ? (
                <div className="bg-white rounded-2xl border border-[#E5E3DC] p-6 md:p-8 text-center space-y-3">
                  <p className="font-display text-base md:text-lg font-bold text-[#181A1B]">
                    No listed businesses match those filters yet
                  </p>
                  <p className="text-xs md:text-sm text-[#5E6266] max-w-md mx-auto">
                    Try resetting your trade category or rating filter, or search above to notify
                    local providers.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategories([]);
                      setServiceCatMenuOpen(false);
                      setRatingFilter('all');
                    }}
                    className="w-full md:w-auto min-h-[44px] px-5 py-2 rounded-xl bg-[#181A1B] text-white text-xs md:text-sm font-semibold cursor-pointer"
                  >
                    Show all live businesses
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
                  {visibleServices.map(({ provider, avgRating, reviewCount }) => (
                    <ProviderCard
                      key={provider.id}
                      provider={provider}
                      avgRating={avgRating}
                      reviewCount={reviewCount}
                      isSaved={isProfileSaved('provider', provider.id)}
                      onToggleSave={(p) =>
                        handleToggleSaveProfile({
                          targetType: 'provider',
                          targetId: p.id,
                          title: p.businessName,
                          subtitle: `${p.category} · ${p.ownerName}`,
                          phone: p.phone,
                        })
                      }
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

            {/* INVITING LOCAL BUSINESS OWNER CALLOUT */}
            <section className="rounded-2xl md:rounded-3xl bg-[#14281D] text-white p-5 md:p-7 flex flex-col md:flex-row md:items-center justify-between gap-4 border border-[#214230]">
              <div className="space-y-1 max-w-xl">
                <p className="text-xs font-semibold text-[#A7D7BA]">
                  For Postmasburg Trades &amp; Small Businesses
                </p>
                <h3 className="font-display text-lg md:text-2xl font-bold leading-snug">
                  Own a local skill or business in 8420?
                </h3>
                <p className="text-xs md:text-sm text-[#D7E6DD] leading-relaxed">
                  Create your business profile, showcase prices and photos, and appear in
                  Postmasburg searches for R{state.subscriptionMonthlyPriceZar}/month.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddMyServicesClick}
                className="w-full md:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-white hover:bg-[#EEF5F0] text-[#14281D] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>List Your Business</span>
              </button>
            </section>
          </div>
        )}

        {/* BUY & SELL PRODUCTS VIEW */}
        {view === 'products' && (
          <ProductsMarketplace
            products={state.products}
            sellerReviews={state.sellerReviews}
            currentUserUid={firebaseUser?.uid || null}
            savedProductIds={
              new Set(
                savedLibrary.savedProfiles
                  .filter((s) => s.targetType === 'product')
                  .map((s) => s.targetId)
              )
            }
            onToggleSaveProduct={(prod) =>
              handleToggleSaveProfile({
                targetType: 'product',
                targetId: prod.id,
                title: prod.title,
                subtitle: `Buy & Sell · ${prod.category} · R${prod.priceZar}`,
                phone: prod.sellerPhone,
              })
            }
            onOpenSellModal={handleSellProductClick}
            onSelectProduct={(p, scope, orderedList) =>
              handleOpenProductQuickLook(p, scope, orderedList)
            }
          />
        )}

        {/* PLETTENBERG BAY & SOUTH AFRICA EMERGENCY SERVICES TAB */}
        {view === 'emergency' && (
          <EmergencyTab
            savedNumbers={savedLibrary.savedNumbers}
            lastVerifiedAt={state.emergencyNumbersVerifiedAt}
            onSaveNumber={(entry) =>
              handleSaveNumber({
                label: entry.label,
                phone: entry.phone,
                category: entry.category,
                note: entry.notes,
              })
            }
          />
        )}

        {/* NOTIFICATIONS & WATCH ALERTS TAB */}
        {view === 'notifications' && (
          <NotificationsSection
            isSignedIn={Boolean(firebaseUser)}
            onSignIn={handleSignIn}
            notifications={notifications}
            productAlerts={savedLibrary.productAlerts || []}
            onOpenNotification={handleOpenNotification}
            onMarkRead={handleMarkNotificationRead}
            onMarkAllRead={handleMarkAllNotificationsRead}
            onMarkSelectedRead={handleMarkSelectedNotificationsRead}
            onDeleteNotifications={handleDeleteNotifications}
            onRemoveProductAlert={handleRemoveProductAlert}
            onBrowseBuySell={() => navigateWithLoader('products', 'Opening Buy & Sell...')}
          />
        )}

        {/* SAVED PROFILES, SAVED NUMBERS & PREVIOUS ENGAGEMENTS */}
        {view === 'saved' && (
          <SavedSection
            savedProfiles={savedLibrary.savedProfiles}
            savedNumbers={savedLibrary.savedNumbers}
            providers={state.providers}
            products={state.products}
            categories={allServiceCategories}
            requests={visibleEngagementRequests}
            reviews={visibleEngagementReviews}
            conversations={visibleEngagementConversations}
            searchHistory={searchHistory}
            onBack={() => navigateWithLoader('home', 'Returning to directory...')}
            onOpenProvider={(prov) => handleOpenFullProfile(prov.id)}
            onOpenProduct={(prod) => handleOpenProductProfile(prod)}
            onOpenMessenger={() => navigateWithLoader('messages', 'Opening Messenger...')}
            onContactInApp={(params) => handleStartConversation(params)}
            onRunSearchQuery={(query) => {
              navigateWithLoader('home', 'Running saved search...');
              void runSearch(query);
            }}
            onRemoveSavedProfile={(targetType, targetId) =>
              updateSavedLibrary((prev) => ({
                ...prev,
                savedProfiles: prev.savedProfiles.filter(
                  (p) => !(p.targetType === targetType && p.targetId === targetId)
                ),
              }))
            }
            onBulkRemoveSavedProfiles={handleBulkRemoveSavedProfiles}
            onAddSavedNumber={(label, phone, note, category) =>
              handleSaveNumber({ label, phone, note, category })
            }
            onRemoveSavedNumber={handleRemoveSavedNumber}
            onBulkRemoveSavedNumbers={handleBulkRemoveSavedNumbers}
            onBulkDeleteEngagements={handleBulkDeleteEngagements}
            onNavigateTrades={() => navigateWithLoader('home', 'Opening Services directory...')}
          />
        )}

        {/* FULL PRODUCT & SELLER PROFILE PAGE */}
        {view === 'product_profile' && activeProductProfile && (
          <ProductProfilePage
            product={activeProductProfile}
            allProducts={orderedBrowseProducts}
            providers={state.providers}
            sellerReviews={state.sellerReviews}
            swipeCategory={productSwipeCategory}
            currentUserUid={firebaseUser?.uid || null}
            currentUserName={customer.name}
            isSignedIn={Boolean(firebaseUser)}
            isSaved={isProfileSaved('product', activeProductProfile.id)}
            onToggleSave={(prod) =>
              handleToggleSaveProfile({
                targetType: 'product',
                targetId: prod.id,
                title: prod.title,
                subtitle: `Buy & Sell · ${prod.category} · R${prod.priceZar}`,
                phone: prod.sellerPhone,
              })
            }
            hasSimilarAlert={hasSimilarProductAlert(activeProductProfile)}
            onToggleSimilarAlert={handleToggleSimilarProductAlert}
            canManage={
              isAdmin ||
              (Boolean(firebaseUser?.uid) && activeProductProfile.sellerUid === firebaseUser?.uid)
            }
            onBack={() =>
              navigateWithLoader('products', 'Returning to Buy & Sell...', undefined, {
                restoreScrollY: scrollPositionsRef.current.products,
              })
            }
            onChangeSwipeCategory={setProductSwipeCategory}
            onNavigateProduct={handleNavigateProduct}
            onContactSellerInApp={(prod, initialDraftMessage) =>
              handleStartConversation({
                sellerUid: prod.sellerUid,
                sellerName: prod.sellerName,
                contextType: 'product',
                contextId: prod.id,
                contextTitle: prod.title,
                initialDraftMessage,
              })
            }
            onEditProduct={handleOpenEditProduct}
            onToggleSold={handleToggleProductSold}
            onToggleHiddenFromPublic={handleToggleProductHiddenFromPublic}
            onDelete={(prod) => handleDeleteProduct(prod.id)}
            onFlagProduct={(prod) =>
              setFlagTarget({
                targetType: 'product',
                targetId: prod.id,
                targetName: prod.title,
                targetOwnerUid: prod.sellerUid,
              })
            }
            onOpenBusinessProfile={(providerId) => handleOpenFullProfile(providerId)}
            onSignIn={handleSignIn}
            onSubmitSellerReview={handleSubmitSellerReview}
            onReplySellerReview={handleReplySellerReview}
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
                navigateWithLoader('products', 'Opening product...', () => {
                  if (prod) setSelectedProduct(prod);
                });
              } else if (conv.contextType === 'service') {
                const prov = state.providers.find((p) => p.id === conv.contextId);
                if (prov) {
                  handleOpenFullProfile(prov.id);
                } else {
                  navigateWithLoader('home', 'Opening Services...');
                }
              } else {
                navigateWithLoader('home', 'Opening Services...');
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
            initialSectionKind={profileInitialSectionKind}
            isSaved={isProfileSaved('provider', activeProfileProvider.id)}
            savedNumberAlready={isNumberSaved(activeProfileProvider.phone)}
            onToggleSave={(p) =>
              handleToggleSaveProfile({
                targetType: 'provider',
                targetId: p.id,
                title: p.businessName,
                subtitle: `${p.category} · ${p.ownerName}`,
                phone: p.phone,
              })
            }
            onSaveNumber={(p) =>
              handleSaveNumber({
                label: p.businessName,
                phone: p.phone,
                category: p.category,
                note: p.category,
                providerId: p.id,
              })
            }
            onLoadExtraPriceFiles={loadProviderPriceListFilesInCloud}
            onBack={() => {
              const returnView = profileReturnViewRef.current;
              if (returnView === 'home') {
                navigateWithLoader('home', 'Returning to directory...', undefined, {
                  restoreScrollY: scrollPositionsRef.current.home,
                });
              } else {
                navigateWithLoader(returnView, 'Returning...');
              }
            }}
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
            onEditProduct={handleOpenEditProduct}
            onOpenSellModal={handleSellProductClick}
            unreadMessagesCount={unreadMessagesCount}
            onOpenMessages={() => navigateWithLoader('messages', 'Opening Messages...')}
          />
        )}

        {/* PROVIDER DASHBOARD */}
        {view === 'provider' && (
          <ProviderDashboard
            providers={state.providers}
            products={state.products}
            conversations={conversations}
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
            activeBan={isAdmin ? null : activeBan}
            banAppeals={state.banAppeals}
            onSubmitBanAppeal={handleSubmitBanAppeal}
            onStartNewProvider={handleAddMyServicesClick}
            onOpenSellModal={handleSellProductClick}
            onSelectProduct={(p) => setSelectedProduct(p)}
            onEditProduct={handleOpenEditProduct}
            onToggleProductSold={handleToggleProductSold}
            onToggleProductHidden={handleToggleProductHiddenFromPublic}
            onDeleteProduct={handleDeleteProduct}
            onDeleteProvider={(providerId, reason) =>
              handleDeleteProvider(providerId, reason, 'owner')
            }
            onLoadExtraPriceFiles={loadProviderPriceListFilesInCloud}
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
            existingProviders={state.providers}
            isSignedIn={Boolean(firebaseUser)}
            userUid={firebaseUser?.uid || null}
            userEmail={firebaseUser?.email || ''}
            userName={firebaseUser?.displayName || ''}
            integrationStatus={integrationStatus}
            activeBan={isAdmin ? null : activeBan}
            banAppeals={state.banAppeals}
            onSubmitBanAppeal={handleSubmitBanAppeal}
            onCheckBanForSignup={handleCheckBanForSignup}
            onSignIn={handleSignIn}
            onCancel={() => navigateWithLoader('provider', 'Opening Business Portal...')}
            onBackToHome={() => navigateWithLoader('home', 'Opening Services directory...')}
            onCompleteSignup={async (providerData: Partial<ProviderProfile>) => {
              if (!firebaseUser) throw new Error('Please sign in with Google first.');
              const created = await createProviderInCloud(firebaseUser.uid, providerData, {
                autoApproveListings: state.autoApproveListings,
              });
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
            autoApproveListings={Boolean(state.autoApproveListings)}
            autoApproveUpdatedAt={state.autoApproveUpdatedAt}
            activeColorSchemeId={activeColorSchemeId}
            emergencyNumbersVerifiedAt={state.emergencyNumbersVerifiedAt}
            onUpdateColorScheme={async (schemeId: ColorSchemeId) => {
              if (!cloudSeeded && isAdmin) {
                await seedSampleDirectoryToCloud(false).catch(() => {});
              }
              const applied = await adminUpdateColorSchemeInCloud(schemeId);
              setActiveColorSchemeId(applied);
              setState((prev) => ({
                ...prev,
                colorSchemeId: applied,
              }));
              setStatusBanner('Website color scheme updated.');
            }}
            onMarkEmergencyNumbersVerified={async () => {
              if (!cloudSeeded && isAdmin) {
                await seedSampleDirectoryToCloud(false).catch(() => {});
              }
              const verifiedIso = await adminMarkEmergencyNumbersVerifiedInCloud();
              setState((prev) => ({
                ...prev,
                emergencyNumbersVerifiedAt: verifiedIso,
              }));
              setStatusBanner('Emergency directory marked as verified up to date.');
            }}
            onOpenEmergencyDirectory={() =>
              navigateWithLoader('emergency', 'Opening Emergency directory...')
            }
            onToggleAutoApprove={async (enabled: boolean) => {
              if (!cloudSeeded && isAdmin) {
                await seedSampleDirectoryToCloud(false);
              }
              const updatedAt = await adminUpdateAutoApproveInCloud(enabled);
              setState((prev) => ({
                ...prev,
                autoApproveListings: enabled,
                autoApproveUpdatedAt: updatedAt,
              }));
              if (firebaseUser) await refreshCloud(firebaseUser.uid, isAdmin);
            }}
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
            onDeleteProvider={(provider, reason) =>
              handleDeleteProvider(provider, reason, 'admin')
            }
            onBanUser={handleAdminBanUser}
            onResolveBanAppeal={handleAdminResolveBanAppeal}
            onResetDemoData={async () => {
              await seedSampleDirectoryToCloud(true);
              if (firebaseUser) await refreshCloud(firebaseUser.uid, isAdmin);
            }}
          />
        )}
        </React.Suspense>
      </main>

      <footer className="border-t border-[#E5E3DC] bg-white py-6 px-4 text-xs text-[#5E6266]">
        <div className="w-full max-w-6xl mx-auto space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <p className="font-medium text-[#181A1B]">
              8420 PAGES · Local Trade Directory &amp; Noticeboard for Postmasburg, Northern Cape ·{' '}
              <a
                href="mailto:mypostcodepages@gmail.com"
                className="text-[#1B5E3F] underline underline-offset-4"
              >
                mypostcodepages@gmail.com
              </a>
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => openLegalPage('terms')}
                className="min-h-[36px] hover:text-[#181A1B] underline underline-offset-4 cursor-pointer"
              >
                Terms of Use
              </button>
              <button
                type="button"
                onClick={() => openLegalPage('privacy')}
                className="min-h-[36px] hover:text-[#181A1B] underline underline-offset-4 cursor-pointer"
              >
                POPIA Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => openLegalPage('takedown')}
                className="min-h-[36px] hover:text-[#181A1B] underline underline-offset-4 cursor-pointer"
              >
                Notice &amp; Takedown Policy
              </button>
              <button
                type="button"
                onClick={() => setShowShareModal(true)}
                className="min-h-[36px] hover:text-[#181A1B] underline underline-offset-4 cursor-pointer"
              >
                Share &amp; QR Poster
              </button>
              <button
                type="button"
                onClick={() => navigateWithLoader('provider', 'Opening Business Portal...')}
                className="min-h-[36px] hover:text-[#181A1B] underline underline-offset-4 cursor-pointer"
              >
                Business Owner Login
              </button>
              <button
                type="button"
                onClick={() => navigateWithLoader('admin', 'Opening Owner Admin...')}
                className="min-h-[36px] hover:text-[#181A1B] underline underline-offset-4 cursor-pointer"
              >
                Website Owner Login
              </button>
            </div>
          </div>
          <p className="text-[11px] sm:text-xs text-[#42464A] leading-relaxed border-t border-[#F0EEE8] pt-3">
            8420 PAGES is an online advertising directory operating in Postmasburg, Northern Cape. We
            act strictly as an intermediary noticeboard and do not employ, endorse, or guarantee any
            listed tradesperson or service provider. All quotes, payments, and workmanship
            agreements are strictly between the customer and the service provider.
          </p>
        </div>
      </footer>

      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5E3DC] h-14 pb-safe grid grid-cols-6"
      >
        <button
          type="button"
          onClick={() => navigateWithLoader('home', 'Opening Services directory...')}
          className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            view === 'home' || view === 'profile' ? 'text-[#1B5E3F] font-semibold' : 'text-[#5E6266]'
          }`}
        >
          <Home size={16} />
          <span className="text-[10px]">Services</span>
        </button>
        <button
          type="button"
          onClick={() => navigateWithLoader('products', 'Opening Buy & Sell...')}
          className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            view === 'products' || view === 'product_profile'
              ? 'text-[#1B5E3F] font-semibold'
              : 'text-[#5E6266]'
          }`}
        >
          <ShoppingBag size={16} />
          <span className="text-[10px]">Buy &amp; Sell</span>
        </button>
        <button
          type="button"
          onClick={() => navigateWithLoader('emergency', 'Opening Emergency directory...')}
          className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            view === 'emergency' ? 'text-[#DC2626] font-semibold' : 'text-[#5E6266]'
          }`}
        >
          <Siren size={16} className={view === 'emergency' ? 'text-[#DC2626]' : ''} />
          <span className="text-[10px]">Emergency</span>
        </button>
        <button
          type="button"
          onClick={() => navigateWithLoader('notifications', 'Opening Notifications...')}
          className={`relative flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            view === 'notifications' ? 'text-[#1B5E3F] font-semibold' : 'text-[#5E6266]'
          }`}
        >
          <div className="relative">
            <Bell size={16} />
            {unreadNotificationsCount > 0 && (
              <span className="absolute -top-1 -right-2 px-1 rounded-full bg-[#DC2626] text-white text-[9px] font-bold leading-tight tabular-nums">
                {unreadNotificationsCount}
              </span>
            )}
          </div>
          <span className="text-[10px]">Alerts</span>
        </button>
        <button
          type="button"
          onClick={() => navigateWithLoader('messages', 'Opening Messages...')}
          className={`relative flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            view === 'messages' ? 'text-[#1B5E3F] font-semibold' : 'text-[#5E6266]'
          }`}
        >
          <div className="relative">
            <MessageSquare size={16} />
            {unreadMessagesCount > 0 && (
              <span className="absolute -top-1 -right-2 px-1 rounded-full bg-[#1B5E3F] text-white text-[9px] font-bold leading-tight tabular-nums">
                {unreadMessagesCount}
              </span>
            )}
          </div>
          <span className="text-[10px]">Messages</span>
        </button>
        <button
          type="button"
          onClick={() => navigateWithLoader('saved', 'Opening Saved items...')}
          className={`relative flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            view === 'saved' ? 'text-[#1B5E3F] font-semibold' : 'text-[#5E6266]'
          }`}
        >
          <Bookmark size={16} />
          <span className="text-[10px]">Saved</span>
        </button>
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
                  {postLoginView === 'onboarding'
                    ? 'Sign in to add your services'
                    : postLoginView === 'sell'
                    ? 'Sign in to sell an item for free'
                    : 'Choose how you want to sign in'}
                </h2>
                <p className="text-xs text-[#5E6266] mt-0.5">
                  {postLoginView === 'onboarding'
                    ? 'Sign in with Google and you will go straight to setting up your local service listing.'
                    : postLoginView === 'sell'
                    ? 'Sign in with Google first so buyers can contact you through 8420 Pages and only you can edit or mark your item Sold.'
                    : 'Browsing the directory is always free with no login needed.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowLoginModal(false);
                  setPostLoginView(null);
                  setLoginModalError('');
                }}
                className="min-h-[38px] min-w-[38px] rounded-xl border border-[#E5E3DC] flex items-center justify-center cursor-pointer"
                aria-label="Close login options"
              >
                <X size={18} />
              </button>
            </div>

            {loginModalError && (
              <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#7F1D1D] leading-relaxed space-y-2">
                <div className="flex items-start gap-2 min-w-0">
                  <AlertTriangle size={16} className="text-[#DC2626] shrink-0 mt-0.5" />
                  <span className="break-words [overflow-wrap:anywhere] min-w-0">
                    {loginModalError}
                  </span>
                </div>
                {unauthorizedDomainHost &&
                  (loginModalError.includes('Authorized domains') ||
                    loginModalError.includes('authorized domains')) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 pl-6">
                      <code className="text-[11px] bg-white/80 border border-[#FECACA] px-2 py-0.5 rounded truncate max-w-[210px]">
                        {unauthorizedDomainHost}
                      </code>
                      <button
                        type="button"
                        onClick={handleCopyUnauthorizedDomain}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#FECACA] text-[11px] font-semibold text-[#7F1D1D] hover:bg-[#FEE2E2] cursor-pointer shrink-0"
                      >
                        {copiedDomainHost ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copiedDomainHost ? 'Copied' : 'Copy Domain'}</span>
                      </button>
                    </div>
                  )}
              </div>
            )}

            <div className="space-y-3">
              {/* 1. Customer Login */}
              <div className="p-4 rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <UserIcon size={18} className="text-[#1B5E3F]" />
                  <h3 className="font-semibold text-sm text-[#181A1B]">Customer Account</h3>
                </div>
                <p className="text-xs text-[#5E6266]">
                  Book local providers, post items for free in Buy &amp; Sell, and message sellers.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handlePortalSignIn('customer', false)}
                    className="min-h-[40px] px-4 rounded-xl bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                  >
                    {firebaseUser
                      ? postLoginView === 'onboarding'
                        ? 'Continue to Add Services'
                        : postLoginView === 'sell'
                        ? 'Continue to Sell an Item'
                        : 'Open My Bookings'
                      : postLoginView === 'onboarding'
                      ? 'Sign in & Add Services'
                      : postLoginView === 'sell'
                      ? 'Sign in & Sell Item'
                      : 'Sign in as Customer'}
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
                    {firebaseUser
                      ? postLoginView === 'onboarding'
                        ? 'Continue to Add My Services'
                        : postLoginView === 'sell'
                        ? 'Continue to Sell an Item'
                        : 'Open Business Portal'
                      : postLoginView === 'onboarding'
                      ? 'Sign in & Add My Services'
                      : postLoginView === 'sell'
                      ? 'Sign in & Sell Item'
                      : 'Sign in as Business Owner'}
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
                  Private portal for the authorized Website Owner account to approve new
                  businesses, manage categories, and check site reports.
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
                      Switch to Owner Account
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
          allProviders={browsableProviders.map((entry) => entry.provider)}
          reviews={state.reviews}
          matchReason={quickViewItem?.matchReason}
          isSaved={isProfileSaved('provider', quickViewProvider.id)}
          onToggleSave={(p) =>
            handleToggleSaveProfile({
              targetType: 'provider',
              targetId: p.id,
              title: p.businessName,
              subtitle: `${p.category} · ${p.ownerName}`,
              phone: p.phone,
            })
          }
          onSaveNumber={(p) =>
            handleSaveNumber({
              label: p.businessName,
              phone: p.phone,
              category: p.category,
              note: p.category,
              providerId: p.id,
            })
          }
          onClose={() => setQuickViewItem(null)}
          onNavigateProvider={(nextProv) => setQuickViewItem({ providerId: nextProv.id })}
          onOpenFullProfile={(p) => handleOpenFullProfile(p.id)}
          onOpenProviderServices={(p) => handleOpenFullProfile(p.id, 'services')}
          onContactInApp={(p) =>
            handleStartConversation({
              sellerUid: p.ownerUid,
              sellerName: p.businessName,
              contextType: 'service',
              contextId: p.id,
              contextTitle: p.businessName,
            })
          }
        />
      )}

      {showSellModal && (
        <SellProductModal
          key={editingProduct?.id || 'new-product'}
          customer={customer}
          isSignedIn={Boolean(firebaseUser)}
          editingProduct={editingProduct}
          onClose={() => {
            setEditingProduct(null);
            setShowSellModal(false);
          }}
          onSubmitProduct={handleCreateProduct}
          onUpdateProduct={handleUpdateProduct}
        />
      )}

      {selectedProduct && (
        <ProductDetailModal
          product={selectedProduct}
          allProducts={orderedBrowseProducts}
          sellerReviews={state.sellerReviews}
          swipeCategory={productSwipeCategory}
          isSaved={isProfileSaved('product', selectedProduct.id)}
          onToggleSave={(prod) =>
            handleToggleSaveProfile({
              targetType: 'product',
              targetId: prod.id,
              title: prod.title,
              subtitle: `Buy & Sell · ${prod.category} · R${prod.priceZar}`,
              phone: prod.sellerPhone,
            })
          }
          hasSimilarAlert={hasSimilarProductAlert(selectedProduct)}
          onToggleSimilarAlert={handleToggleSimilarProductAlert}
          onChangeSwipeCategory={setProductSwipeCategory}
          onNavigateProduct={handleNavigateProduct}
          onOpenFullProfile={handleOpenProductProfile}
          onClose={() => setSelectedProduct(null)}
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

      <SitePopupAdModal
        open={showPopupAd}
        monthlyPriceZar={state.subscriptionMonthlyPriceZar}
        onClose={dismissPopupAd}
        onNavigateTrades={() => {
          dismissPopupAd();
          navigateWithLoader('home', 'Opening Services directory...');
        }}
        onOpenSaved={() => {
          dismissPopupAd();
          navigateWithLoader('saved', 'Opening your Saved items...');
        }}
        onListBusiness={() => {
          dismissPopupAd();
          handleAddMyServicesClick();
        }}
      />

      {legalTab && (
        <React.Suspense fallback={null}>
          <LegalModal
            activeTab={legalTab}
            monthlyPriceZar={state.subscriptionMonthlyPriceZar}
            onChangeTab={(nextTab) => openLegalPage(nextTab)}
            onClose={closeLegalPage}
          />
        </React.Suspense>
      )}
      {showShareModal && (
        <ShareAppModal onClose={() => setShowShareModal(false)} />
      )}
      {showBanModal && activeBan && !isAdmin && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Account suspended notice"
        >
          <div className="w-full max-w-xl bg-white rounded-2xl border border-[#E5E3DC] p-4 sm:p-5 space-y-3 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#181A1B]">
                Listing Restricted · Account Status
              </h2>
              <button
                type="button"
                onClick={() => setShowBanModal(false)}
                className="min-h-[34px] min-w-[34px] rounded-xl border border-[#E5E3DC] flex items-center justify-center cursor-pointer"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>
            <BanNoticeCard
              ban={activeBan}
              existingAppeals={state.banAppeals}
              onSubmitAppeal={handleSubmitBanAppeal}
              onBack={() => setShowBanModal(false)}
            />
          </div>
        </div>
      )}
      {!isOwnerPortal && (
        <GuideChatbotWidget
          currentView={view}
          onNavigate={(targetView) => {
            if (targetView === 'onboarding') {
              handleAddMyServicesClick();
              return;
            }
            navigateWithLoader(targetView, 'Opening section...');
          }}
          onFocusSearch={() => {
            setView('home');
            setTimeout(() => {
              heroSearchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              heroSearchInputRef.current?.focus();
            }, 180);
          }}
        />
      )}
      <OfflineIndicator />
    </div>
  );
}
