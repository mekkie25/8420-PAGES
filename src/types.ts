export type UserRole = 'customer' | 'provider' | 'admin';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export type SubscriptionStatus = 'active' | 'expired';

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
}

export interface PortfolioPhoto {
  id: string;
  url: string;
  caption: string;
  subCategory?: string;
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
  phone: string;
  phoneVerified: boolean;
  email: string;
  profilePhoto: string;
  coverPhoto?: string;
  workPhotos: PortfolioPhoto[];
  yearsExperience: number;
  qualifications: string;
  approvalStatus: ApprovalStatus;
  rejectionReason?: string;
  subscriptionStatus: SubscriptionStatus;
  subscriptionEndsAt: string;
  profileViews: number;
  requestsReceived: number;
  joinedAt: string;
  contactStartTime?: string;
  contactEndTime?: string;
  allowInAppChat?: boolean;
  allowCall?: boolean;
  allowWhatsApp?: boolean;
  allowEmail?: boolean;
  websiteUrl?: string;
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

export type ProductCondition = 'New' | 'Like New' | 'Good Used' | 'Fair';

export interface MarketplaceProduct {
  id: string;
  sellerUid: string;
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
  status: 'available' | 'sold';
  createdAt: string;
  contactStartTime?: string;
  contactEndTime?: string;
  allowInAppChat?: boolean;
  allowCall?: boolean;
  allowWhatsApp?: boolean;
  allowEmail?: boolean;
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
  gateway: 'payfast' | 'yoco' | 'demo' | 'manual';
  amountZar: number;
  status: 'completed' | 'pending' | 'failed';
  checkoutId?: string;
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
    payfastConfigured: boolean;
    yocoConfigured: boolean;
    activeGateway: 'payfast' | 'yoco' | 'demo';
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
  subscriptionMonthlyPriceZar: number;
}

