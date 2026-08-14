export interface CurrencyRate {
  code: string;
  name: string;
  symbol: string;
  rateToSGD: number; // 1 SGD = X foreign currency
}

export interface SGLocation {
  name: string;
  address?: string;
  lat: number;
  lng: number;
  mrtNearby?: string;
  isSheltered?: boolean;
  category: 'hawker' | 'attraction' | 'shopping' | 'park' | 'mrt' | 'culture' | 'cafe';
}

export interface WeatherCondition {
  area: string;
  forecast: 'Fair' | 'Fair (Day)' | 'Partly Cloudy' | 'Cloudy' | 'Light Rain' | 'Moderate Rain' | 'Heavy Thundery Showers' | 'Passing Showers';
  tempC: number;
  humidity: number;
  psi: number;
  rainChance: number; // 0 - 100%
  rainIntensity: 'none' | 'light' | 'moderate' | 'heavy';
  lat: number;
  lng: number;
}

export interface TransitLeg {
  mode: 'WALK' | 'MRT' | 'BUS' | 'SHELTERED_WALK' | 'UNDERGROUND_LINK';
  instruction: string;
  durationMin: number;
  distanceMeters: number;
  isCovered: boolean;
  mrtLine?: 'NSL' | 'EWL' | 'CCL' | 'DTL' | 'TEL' | 'NEL';
  busNumber?: string;
  startName: string;
  endName: string;
  coordinates: [number, number][]; // [lat, lng]
}

export interface RouteOption {
  id: string;
  title: string;
  type: 'standard' | 'sheltered_weather' | 'lifestyle_enrichment';
  totalDurationMin: number;
  walkDurationMin: number;
  shelteredPercentage: number; // 0 - 100%
  rainExposureRisk: 'Low' | 'Medium' | 'High';
  estimatedCostSGD: number;
  detourPenaltyMin: number; // Compared to fastest route
  detourVerdict: 'Direct' | 'Sensible (+2-5m)' | 'Optimal Rain Protection' | 'Unacceptable' | 'Leisurely (+10-15m)';
  summary: string;
  whyThisRoute: string;
  legs: TransitLeg[];
  suggestedStops?: {
    name: string;
    description: string;
    estimatedCostSGD: number;
    category: string;
    coordinates: [number, number];
  }[];
}

export interface DayPlanRequest {
  origin: string;
  destination: string;
  budgetAmount?: number;
  currency: string;
  timeOfDay: string;
  vibe: 'balanced' | 'foodie' | 'sheltered_rain_safe' | 'heritage_culture' | 'nature_scenic' | 'shopping_chill';
  travelCompanions?: string;
}

export interface ActivityItem {
  time: string;
  title: string;
  locationName: string;
  category: string;
  description: string;
  estimatedDurationMin: number;
  estimatedCostSGD: number;
  isIndoor: boolean;
  coordinates: [number, number];
  lifestyleTips: string[];
}

export interface DayPlanResponse {
  planTitle: string;
  summary: string;
  lifestyleConsultantNote: string;
  weatherSummary: {
    status: string;
    temperatureRange: string;
    rainAdvisory: string;
    uvOrPsi: string;
  };
  budgetSummary: {
    totalBudgetSGD: number;
    totalSpentSGD: number;
    currencyCode: string;
    totalSpentInCurrency: number;
    breakdown: {
      transportSGD: number;
      foodSGD: number;
      activitiesSGD: number;
      miscSGD: number;
    };
  };
  routes: RouteOption[];
  recommendedRouteId: string;
  itinerary: ActivityItem[];
  singaporeInsiderTips: string[];
}
