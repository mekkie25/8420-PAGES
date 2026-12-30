export type UserRole = 'customer' | 'provider' | 'admin';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export type SubscriptionStatus = 'active' | 'expired';

export type ListingTier = 'basic' | 'featured';

export type RegistrationIdType = 'sa_id' | 'cipc';

export type ServicePricingMode = 'fixed' | 'per_unit';

export interface ServiceItem {
  id: string;
  name: string;
  priceRange: string;
  subCategory?: string;
  pricingMode?: ServicePricingMode;
  unitPriceZar?: number;
  unitLabel?: string;
  minQty?: number;
  maxQty?: number;
  packSummary?: string;
  description?: string;
  imageUrl?: string;
  servesLabel?: string;
  allergens?: string;
  dietaryNotes?: string;
}

export interface PortfolioPhoto {
  id: string;
  url: string;
  caption: string;
  subCategory?: string;
}

export type ProfileSectionKind =
  | 'services'
  | 'products'
  | 'prices'
  | 'contact'
  | 'reviews'
  | 'qualifications'
  | 'portfolio'
  | 'hours'
  | 'custom';

export interface ProfileSectionEntry {
  id: string;
  heading: string;
  detail?: string;
  badge?: string;
}

export interface ProfileSectionConfig {
  id: string;
  kind: ProfileSectionKind;
  title: string;
  enabled: boolean;
  content?: string;
  entries: ProfileSectionEntry[];
}

export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export interface DayScheduleEntry {
  closed: boolean;
  openTime: string;
  closeTime: string;
}

export type WorkingSchedule = Record<DayKey, DayScheduleEntry>;

export type SpecialOccasionReason =
  | 'illness'
  | 'important_function'
  | 'holiday_leave'
  | 'special_hours'
  | 'other';

export interface SpecialOccasionItem {
  id: string;
  startDate: string;
  endDate?: string;
  reasonType: SpecialOccasionReason;
  title: string;
  status: 'closed' | 'custom_hours';
  openTime?: string;
  closeTime?: string;
  note?: string;
}

export type PublicHolidayMode =
  | 'closed'
  | 'open_standard'
  | 'reduced_hours'
  | 'by_appointment';

export interface PublicHolidayPolicy {
  enabled: boolean;
  mode: PublicHolidayMode;
  openTime?: string;
  closeTime?: string;
  note?: string;
}

export type AvatarShape =
  | 'square'
  | 'circle'
  | 'rounded'
  | 'pentagon'
  | 'hexagon'
  | 'octagon'
  | 'star'
  | 'shield';

export type CoverFitMode = 'cover' | 'contain_border';

export type CoverAspectPreset = 'facebook' | 'instagram' | 'wide' | 'free';

export interface AttachmentDoc {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
  sizeBytes?: number;
  uploadedAt?: string;
}

export interface ExternalLinkItem {
  id: string;
  label: string;
  url: string;
}

export interface QualificationItem {
  id: string;
  name: string;
  level: string;
  institution: string;
  year?: string;
  attachment?: AttachmentDoc;
}

export type SubscriptionBillingPlanType =
  | 'one_off'
  | 'monthly_recurring'
  | 'multi_month';

export interface SubscriptionBillingPlan {
  planType: SubscriptionBillingPlanType;
  months: number;
  billingDayOfMonth?: number;
  totalAmountZar?: number;
  acceptedTermsAt?: string;
}

export interface TermsConsentRecord {
  accepted: boolean;
  acceptedAt: string;
  version: string;
  signerName: string;
  businessName: string;
  planType: SubscriptionBillingPlanType;
  months: number;
  billingDayOfMonth?: number;
  totalAmountZar: number;
  summary: string;
}

export interface ProviderProfile {
  id: string;
  ownerUid: string;
  businessName: string;
  ownerName: string;
  category: string;
  description: string;
  services: ServiceItem[];
  serviceArea: string;
  workingHours: string;
  workingSchedule?: WorkingSchedule;
  specialOccasions?: SpecialOccasionItem[];
  publicHolidayPolicy?: PublicHolidayPolicy;
  phone: string;
  phoneVerified: boolean;
  email: string;
  profilePhoto: string;
  avatarShape?: AvatarShape;
  coverPhoto?: string;
  coverFitMode?: CoverFitMode;
  coverAspectPreset?: CoverAspectPreset;
  workPhotos: PortfolioPhoto[];
  typedPriceList?: string;
  priceListAttachments?: AttachmentDoc[];
  yearsExperience: number;
  qualifications: string;
  qualificationsList?: QualificationItem[];
  profileSections?: ProfileSectionConfig[];
  approvalStatus: ApprovalStatus;
  rejectionReason?: string;
  subscriptionStatus: SubscriptionStatus;
  subscriptionEndsAt: string;
  subscriptionPlan?: SubscriptionBillingPlan;
  termsConsent?: TermsConsentRecord;
  profileViews: number;
  requestsReceived: number;
  joinedAt: string;
  contactStartTime?: string;
  contactEndTime?: string;
  allowInAppChat?: boolean;
  allowCall?: boolean;
  allowWhatsApp?: boolean;
  allowEmail?: boolean;
  contactInstructions?: string;
  websiteUrl?: string;
  customLinks?: ExternalLinkItem[];
  idNumberHash?: string;
  idNumberMasked?: string;
  registrationIdType?: RegistrationIdType;
  listingTier?: ListingTier;
  cipcRegistered?: boolean;
  tradeCertified?: boolean;
  consentAcceptedAt?: string;
  publishedAt?: string;
  hasExtraPriceFiles?: boolean;
  popularServiceIds?: string[];
  showRecentWorkInQuickView?: boolean;
  createdAt?: string;
}

export type RequestStatus =
  | 'sent'
  | 'accepted'
  | 'declined'
  | 'provider_completed'
  | 'customer_confirmed';

export interface ServiceRequest {
  id: string;
  customerId: string;
  customerUid: string;
  customerName: string;
  customerPhone: string;
  customerArea: string;
  providerId: string;
  providerOwnerUid: string;
  providerName: string;
  serviceNeeded: string;
  details: string;
  preferredTime: string;
  status: RequestStatus;
  createdAt: string;
  updatedAt: string;
  reviewId?: string;
}

export interface Review {
  id: string;
  requestId: string;
  providerId: string;
  providerOwnerUid: string;
  customerId: string;
  customerUid: string;
  customerName: string;
  rating: number;
  comment: string;
  serviceName: string;
  createdAt: string;
  providerReply?: string;
  providerRepliedAt?: string;
  hiddenByAdmin: boolean;
}

export interface ReviewReport {
  id: string;
  reviewId: string;
  providerId: string;
  providerName: string;
  reviewAuthor: string;
  reviewComment: string;
  reporterUid: string;
  reporterRole: UserRole;
  reporterName: string;
  reason: string;
  status: 'open' | 'dismissed' | 'action_taken';
  createdAt: string;
}

export interface OpenTownRequest {
  id: string;
  customerId: string;
  customerUid: string;
  customerName: string;
  customerArea: string;
  searchQuery: string;
  categoryHint: string;
  details: string;
  notifiedProviderIds: string[];
  notifiedProviderOwnerUids: string[];
  createdAt: string;
}

export interface SearchHistoryEntry {
  id: string;
  query: string;
  matchCount: number;
  timestamp: string;
}

export interface SearchMatchResult {
  provider: ProviderProfile;
  relevanceTier: number;
  reason: string;
  avgRating: number;
  reviewCount: number;
}

export interface SearchResponse {
  query: string;
  matches: SearchMatchResult[];
  noGoodMatch: boolean;
  helpfulMessage: string;
  suggestedCategory: string;
  usedAi: boolean;
}

export interface CustomerAccount {
  id: string;
  uid: string;
  name: string;
  phone: string;
  email?: string;
  area: string;
}

export type ProductCondition =
  | 'New'
  | 'Like New'
  | 'Good Used'
  | 'Fair'
  | 'Old / Worn'
  | 'For Parts / Damaged'
  | (string & {});

export interface ProductSpecs {
  // Vehicles & Parts / Bicycles & Motorcycles
  vehicleMake?: string;
  vehicleModel?: string;
  vehicleYear?: number;
  vehicleMileageKm?: number;
  vehicleBodyType?: string;
  vehicleTransmission?: string;
  vehicleFuelType?: string;
  vehiclePapersUpToDate?: string;
  vehicleServiceHistory?: string;
  vehicleSaleOption?: string;

  // Clothing & Kids / Baby & Nursery
  clothingTarget?: string;
  clothingType?: string;
  clothingSize?: string;
  clothingBrand?: string;
  clothingColour?: string;

  // Property & Rentals
  propertyListingType?: string;
  propertyType?: string;
  propertyBedrooms?: number;
  propertyBathrooms?: number;
  propertyParking?: string;
  propertyFurnished?: string;
  propertyUtilities?: string;
  propertyPetFriendly?: string;
  externalUrl?: string;
}

export interface MarketplaceProduct {
  id: string;
  sellerUid: string;
  sellerName: string;
  sellerPhone: string;
  sellerWhatsApp?: string;
  sellerEmail?: string;
  title: string;
  priceZar: number;
  previousPriceZar?: number;
  category: string;
  condition: ProductCondition;
  area: string;
  description: string;
  photos: string[];
  status: 'available' | 'sold';
  hiddenFromPublic?: boolean;
  createdAt: string;
  contactStartTime?: string;
  contactEndTime?: string;
  allowInAppChat?: boolean;
  allowCall?: boolean;
  allowWhatsApp?: boolean;
  allowEmail?: boolean;
  contactInstructions?: string;
  specs?: ProductSpecs;
}

export interface SellerReview {
  id: string;
  sellerUid: string;
  sellerName: string;
  productId?: string;
  productTitle?: string;
  reviewerUid: string;
  reviewerName: string;
  rating: number;
  comment: string;
  sellerReply?: string;
  sellerRepliedAt?: string;
  hiddenByAdmin: boolean;
  createdAt: string;
}

export type ConversationContextType = 'service' | 'product' | 'general';

export interface Conversation {
  id: string;
  participantUids: string[];
  buyerUid: string;
  buyerName: string;
  sellerUid: string;
  sellerName: string;
  contextType: ConversationContextType;
  contextId: string;
  contextTitle: string;
  lastMessageText: string;
  lastSenderUid: string;
  lastMessageAtMs: number;
  buyerLastReadAtMs: number;
  sellerLastReadAtMs: number;
  lastMessageTimeLabel: string;
}

export interface ChatMessage {
  id: string;
  senderUid: string;
  senderName: string;
  text: string;
  createdAtMs: number;
  timeLabel: string;
}

export type ListingFlagTargetType = 'provider' | 'product';

export type ListingFlagReason =
  | 'suspected_scam'
  | 'counterfeit_or_illegal'
  | 'fake_contact'
  | 'unresponsive'
  | 'impersonation'
  | 'harassment_or_spam'
  | 'other';

export interface ListingFlag {
  id: string;
  targetType: ListingFlagTargetType;
  targetId: string;
  targetName: string;
  targetOwnerUid: string;
  reporterUid: string;
  reporterName: string;
  reasonCategory: ListingFlagReason;
  details: string;
  status: 'open' | 'dismissed' | 'action_taken';
  resolutionNote?: string;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  providerId: string;
  businessName: string;
  providerOwnerUid: string;
  gateway: 'paystack' | 'payfast' | 'yoco' | 'demo' | 'manual';
  amountZar: number;
  status: 'completed' | 'pending' | 'failed';
  checkoutId?: string;
  termsConsent?: TermsConsentRecord;
  createdAt: string;
  createdAtMs: number;
}

export interface AdminUserSummary {
  uid: string;
  displayName: string;
  area: string;
  createdAt: string;
  updatedAt: string;
}

export interface DailyTrafficPoint {
  date: string;
  visits: number;
  uniqueVisitors: number;
  apiErrors: number;
}

export interface CrashLogEntry {
  id: string;
  source: 'client' | 'server';
  severity: 'crash' | 'error';
  message: string;
  stack?: string;
  path?: string;
  resolved: boolean;
  timestamp: string;
  timestampMs: number;
  count: number;
}

export interface IntegrationStatus {
  payments: {
    paystackConfigured: boolean;
    payfastConfigured: boolean;
    yocoConfigured: boolean;
    activeGateway: 'paystack' | 'payfast' | 'yoco' | 'demo';
  };
  sms: {
    twilioConfigured: boolean;
    clickatellConfigured: boolean;
    activeSmsProvider: 'twilio' | 'clickatell' | 'demo';
  };
}

export interface BackendHealthSnapshot {
  serverConnected: boolean;
  uptimeSeconds: number;
  startedAt: string;
  nodeVersion: string;
  memoryMb: number;
  totalRequests: number;
  apiErrorCount: number;
  crashCount: number;
  unresolvedCrashCount: number;
  firestoreConfigured: boolean;
  smartSearchReady: boolean;
  payments: IntegrationStatus['payments'];
  sms: IntegrationStatus['sms'];
  dailyVisitorsToday: number;
  avgVisitorsPerDay: number;
  totalVisitsRecorded: number;
  lastVisitAt?: string;
}

export interface AdminTelemetryPayload {
  health: BackendHealthSnapshot;
  traffic: DailyTrafficPoint[];
  crashes: CrashLogEntry[];
}

export interface DeletedBusinessRecord {
  id: string;
  providerId: string;
  businessName: string;
  ownerUid: string;
  ownerName: string;
  ownerEmail?: string;
  ownerPhone?: string;
  category: string;
  reason: string;
  deletedByUid: string;
  deletedByRole: 'owner' | 'admin';
  deletedAt: string;
}

export interface BanRecord {
  id: string;
  targetUid: string;
  targetEmail?: string;
  targetPhone?: string;
  targetIdNumberHash?: string;
  targetBusinessName?: string;
  reason: string;
  status: 'active' | 'lifted';
  bannedByUid: string;
  lockIds?: string[];
  createdAt: string;
}

export interface BanAppeal {
  id: string;
  banId: string;
  uid: string;
  appellantName: string;
  email?: string;
  phone?: string;
  message: string;
  status: 'open' | 'reinstated' | 'rejected';
  adminNote?: string;
  createdAt: string;
}

export interface SavedProfileEntry {
  targetType: 'provider' | 'product';
  targetId: string;
  title: string;
  subtitle: string;
  phone?: string;
  savedAt: string;
}

export interface SavedNumberEntry {
  id: string;
  label: string;
  phone: string;
  category?: string;
  note?: string;
  providerId?: string;
  savedAt: string;
}

export interface ProductWatchAlert {
  id: string;
  sourceProductId: string;
  title?: string;
  sourceTitle?: string;
  category: string;
  keywords: string | string[];
  maxPriceZar?: number;
  createdAt: string;
}

export type NotificationKind =
  | 'message'
  | 'booking_approved'
  | 'booking_update'
  | 'quote_reply'
  | 'new_request'
  | 'business_status'
  | 'product_alert';

export type NotificationTarget =
  | {
      kind: 'view';
      view:
        | 'messages'
        | 'customer'
        | 'provider'
        | 'products'
        | 'home'
        | 'emergency'
        | 'saved'
        | 'notifications'
        | 'onboarding';
      conversationId?: string;
      providerId?: string;
    }
  | { kind: 'product'; productId: string }
  | { kind: 'provider'; providerId: string };

export interface UserNotificationItem {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  target: NotificationTarget;
}

export interface UserSavedLibrary {
  savedProfiles: SavedProfileEntry[];
  savedNumbers: SavedNumberEntry[];
  productAlerts?: ProductWatchAlert[];
  readNotificationKeys?: string[];
  dismissedNotificationKeys?: string[];
  updatedAt: string;
}

export type ColorSchemeId =
  | 'classic-green'
  | 'logo-navy-gold'
  | 'coastal-teal'
  | 'karoo-terracotta'
  | 'midnight-indigo';

export interface MarketplaceState {
  providers: ProviderProfile[];
  categories: string[];
  requests: ServiceRequest[];
  reviews: Review[];
  reports: ReviewReport[];
  openTownRequests: OpenTownRequest[];
  products: MarketplaceProduct[];
  listingFlags: ListingFlag[];
  payments: PaymentRecord[];
  users: AdminUserSummary[];
  sellerReviews: SellerReview[];
  deletedBusinesses?: DeletedBusinessRecord[];
  bans?: BanRecord[];
  banAppeals?: BanAppeal[];
  subscriptionMonthlyPriceZar: number;
  autoApproveListings?: boolean;
  autoApproveUpdatedAt?: string;
  colorSchemeId?: ColorSchemeId;
  emergencyNumbersVerifiedAt?: string;
}

