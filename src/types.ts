export type UserRole = 'customer' | 'provider' | 'admin';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export type SubscriptionStatus = 'active' | 'expired';

export interface ServiceItem {
  id: string;
  name: string;
  priceRange: string;
}

export interface PortfolioPhoto {
  id: string;
  url: string;
  caption: string;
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
  title: string;
  priceZar: number;
  category: string;
  condition: ProductCondition;
  area: string;
  description: string;
  photos: string[];
  status: 'available' | 'sold';
  createdAt: string;
}

export interface MarketplaceState {
  providers: ProviderProfile[];
  categories: string[];
  requests: ServiceRequest[];
  reviews: Review[];
  reports: ReviewReport[];
  openTownRequests: OpenTownRequest[];
  products: MarketplaceProduct[];
  subscriptionMonthlyPriceZar: number;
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
