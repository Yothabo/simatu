export type DiscoveryAppointmentMode = 'provider_location' | 'client_location' | 'remote';
export type DiscoveryPricingModel = 'fixed' | 'from' | 'range' | 'quote';
export type DiscoveryTravelFeeModel = 'none' | 'fixed' | 'per_km' | 'range' | 'quote';

export interface ClientDiscoveryInput {
  categorySlug: string;
  subcategorySlug: string;
  latitude?: number | null;
  longitude?: number | null;
  radiusKm?: number;
  mode?: DiscoveryAppointmentMode | null;
}

export interface DiscoveryPriceRange {
  currency: string;
  minimumAmount: number | null;
  maximumAmount: number | null;
  medianAmount?: number | null;
  pricedServices?: number;
  servicesWithKnownTravelFee?: number;
}

export interface DiscoveryMarketSummary {
  eligibleSpecialists: number;
  eligibleServices: number;
  quoteRequiredServices: number;
  missingPriceServices: number;
  providersWithPublishedSchedules: number;
  appointmentModes: Array<{ mode: DiscoveryAppointmentMode; providerCount: number }>;
  servicePriceRanges: DiscoveryPriceRange[];
  travelFeeRanges: DiscoveryPriceRange[];
  travelFees: {
    quoteRequired: number;
    noTravelFee: number;
    notSpecified: number;
  };
  availabilityLabel: string;
}

export interface DiscoverySummaryResponse {
  discoveryToken: string;
  expiresInSeconds: number;
  search: {
    categorySlug: string;
    subcategorySlug: string;
    preferredRadiusKm: number;
    locationProvided: boolean;
    appointmentMode: DiscoveryAppointmentMode | null;
  };
  market: DiscoveryMarketSummary;
}

export interface DiscoveryProviderService {
  offeringId: string;
  title: string;
  description: string;
  appointmentModes: DiscoveryAppointmentMode[];
  pricing: null | {
    model: DiscoveryPricingModel;
    currency: string;
    minimumAmount: number | null;
    maximumAmount: number | null;
    durationMinutes: number | null;
    conditions: string;
  };
  travelFee: null | {
    model: DiscoveryTravelFeeModel;
    currency: string;
    minimumAmount: number | null;
    maximumAmount: number | null;
    includedDistanceKm: number;
    conditions: string;
  };
  portfolioImage: null | { url: string; alt: string };
}

export interface DiscoveryProviderCard {
  providerId: string;
  displayName: string;
  publicSlug: string;
  biography: string;
  avatarUrl: string | null;
  serviceArea: string | null;
  distanceKm: number | null;
  availabilityIndicator: 'published_schedule' | 'contact_provider';
  services: DiscoveryProviderService[];
}

export interface DiscoveryProvidersResponse {
  page: number;
  pageSize: number;
  totalProviders: number;
  hasMore: boolean;
  sortMode: 'alphabetical_unranked';
  providers: DiscoveryProviderCard[];
}

export interface DiscoveryProvidersPageInput {
  token: string;
  page?: number;
  pageSize?: number;
}
