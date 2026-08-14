import { CurrencyRate, SGLocation, WeatherCondition } from '../types';

export const CURRENCY_RATES: CurrencyRate[] = [
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', rateToSGD: 1.0 },
  { code: 'USD', name: 'US Dollar', symbol: '$', rateToSGD: 0.75 },
  { code: 'EUR', name: 'Euro', symbol: '€', rateToSGD: 0.69 },
  { code: 'GBP', name: 'British Pound', symbol: '£', rateToSGD: 0.59 },
  { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM', rateToSGD: 3.32 },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', rateToSGD: 1.15 },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', rateToSGD: 112.5 },
  { code: 'CNY', name: 'Chinese Yuan', symbol: '¥', rateToSGD: 5.42 },
  { code: 'KRW', name: 'South Korean Won', symbol: '₩', rateToSGD: 1010.0 },
  { code: 'HKD', name: 'Hong Kong Dollar', symbol: 'HK$', rateToSGD: 5.86 },
  { code: 'THB', name: 'Thai Baht', symbol: '฿', rateToSGD: 26.5 },
  { code: 'IDR', name: 'Indonesian Rupiah', symbol: 'Rp', rateToSGD: 11800.0 },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', rateToSGD: 62.4 },
];

export const POPULAR_SG_PRESETS = [
  {
    label: 'Marina Bay Sands ➔ Lau Pa Sat (Satay Street)',
    origin: 'Marina Bay Sands (Bayfront MRT)',
    destination: 'Lau Pa Sat & Telok Ayer',
    budget: 35,
    vibe: 'foodie' as const,
    description: 'Explore Marina Bay, then take a sheltered linkway to historic Lau Pa Sat for satay & kopi.',
  },
  {
    label: 'Orchard Road (ION) ➔ National Museum & Fort Canning',
    origin: 'ION Orchard (Orchard MRT)',
    destination: 'National Museum of Singapore (Dhoby Ghaut / Bencoolen)',
    budget: 45,
    vibe: 'heritage_culture' as const,
    description: 'Shop through Orchard underpasses, hop to Dhoby Ghaut and stroll air-conditioned museum galleries.',
  },
  {
    label: 'Chinatown (Chinatown Complex) ➔ Gardens by the Bay',
    origin: 'Chinatown Complex Hawker (Chinatown MRT)',
    destination: 'Gardens by the Bay (Gardens by the Bay MRT TEL)',
    budget: 50,
    vibe: 'balanced' as const,
    description: 'Authentic Michelin hawker eats followed by direct TEL line to the cooled Flower Dome & Cloud Forest.',
  },
  {
    label: 'Bugis Junction ➔ Kampong Glam & Haji Lane',
    origin: 'Bugis Junction (Bugis MRT)',
    destination: 'Kampong Glam (Sultan Mosque & Arab St)',
    budget: 30,
    vibe: 'heritage_culture' as const,
    description: 'Vibrant shophouses, Middle Eastern aroma, sheltered arcades, and trendy boutique alleyways.',
  },
  {
    label: 'Botanic Gardens (Tanglin) ➔ Dempsey Hill Cafes',
    origin: 'Singapore Botanic Gardens (Botanic Gardens MRT)',
    destination: 'Dempsey Hill Dining Enclave',
    budget: 60,
    vibe: 'nature_scenic' as const,
    description: 'UNESCO World Heritage lush green walks followed by cozy artisanal brunch spots.',
  },
  {
    label: 'Jewel Changi ➔ Katong & Joo Chiat Heritage Trail',
    origin: 'Jewel Changi Airport (Changi Airport MRT)',
    destination: 'Katong Peranakan Terraces (Marine Parade MRT TEL)',
    budget: 40,
    vibe: 'foodie' as const,
    description: 'The Rain Vortex indoor waterfall, followed by famous 328 Katong Laksa & pastel Peranakan houses.',
  }
];

export const SG_WEATHER_STATIONS: WeatherCondition[] = [
  { area: 'City / Downtown Core', forecast: 'Light Rain', tempC: 28.5, humidity: 84, psi: 42, rainChance: 70, rainIntensity: 'light', lat: 1.2838, lng: 103.8515 },
  { area: 'Marina Bay / Bayfront', forecast: 'Passing Showers', tempC: 29.0, humidity: 82, psi: 40, rainChance: 65, rainIntensity: 'light', lat: 1.2830, lng: 103.8600 },
  { area: 'Orchard / River Valley', forecast: 'Heavy Thundery Showers', tempC: 27.2, humidity: 91, psi: 38, rainChance: 85, rainIntensity: 'heavy', lat: 1.3048, lng: 103.8318 },
  { area: 'Chinatown / Outram', forecast: 'Moderate Rain', tempC: 27.8, humidity: 88, psi: 41, rainChance: 75, rainIntensity: 'moderate', lat: 1.2842, lng: 103.8438 },
  { area: 'Bugis / Kampong Glam', forecast: 'Cloudy', tempC: 29.5, humidity: 79, psi: 43, rainChance: 40, rainIntensity: 'none', lat: 1.3005, lng: 103.8560 },
  { area: 'Sentosa / HarbourFront', forecast: 'Fair (Day)', tempC: 31.0, humidity: 74, psi: 39, rainChance: 20, rainIntensity: 'none', lat: 1.2494, lng: 103.8303 },
  { area: 'Jurong East', forecast: 'Partly Cloudy', tempC: 30.5, humidity: 76, psi: 46, rainChance: 30, rainIntensity: 'none', lat: 1.3331, lng: 103.7423 },
  { area: 'Woodlands / North', forecast: 'Cloudy', tempC: 29.1, humidity: 80, psi: 45, rainChance: 45, rainIntensity: 'none', lat: 1.4360, lng: 103.7865 },
  { area: 'Changi / East Coast', forecast: 'Fair', tempC: 30.8, humidity: 75, psi: 38, rainChance: 15, rainIntensity: 'none', lat: 1.3644, lng: 103.9915 },
  { area: 'Bishan / Ang Mo Kio', forecast: 'Moderate Rain', tempC: 28.0, humidity: 86, psi: 44, rainChance: 70, rainIntensity: 'moderate', lat: 1.3508, lng: 103.8488 },
];

export const SG_KEY_LOCATIONS: SGLocation[] = [
  // MRT Nodes
  { name: 'Bayfront MRT (DT16/CE1)', lat: 1.2818, lng: 103.8591, category: 'mrt', isSheltered: true },
  { name: 'Raffles Place MRT (NS26/EW14)', lat: 1.2839, lng: 103.8515, category: 'mrt', isSheltered: true },
  { name: 'Telok Ayer MRT (DT18)', lat: 1.2822, lng: 103.8486, category: 'mrt', isSheltered: true },
  { name: 'Chinatown MRT (NE4/DT19)', lat: 1.2842, lng: 103.8438, category: 'mrt', isSheltered: true },
  { name: 'Orchard MRT (NS22/TE14)', lat: 1.3040, lng: 103.8318, category: 'mrt', isSheltered: true },
  { name: 'Somerset MRT (NS23)', lat: 1.3003, lng: 103.8390, category: 'mrt', isSheltered: true },
  { name: 'Dhoby Ghaut MRT (NS24/NE6/CC1)', lat: 1.2990, lng: 103.8457, category: 'mrt', isSheltered: true },
  { name: 'City Hall MRT (NS25/EW13)', lat: 1.2931, lng: 103.8522, category: 'mrt', isSheltered: true },
  { name: 'Bugis MRT (EW12/DT14)', lat: 1.3005, lng: 103.8560, category: 'mrt', isSheltered: true },
  { name: 'Promenade MRT (CC4/DT15)', lat: 1.2933, lng: 103.8604, category: 'mrt', isSheltered: true },
  { name: 'Gardens by the Bay MRT (TE22)', lat: 1.2778, lng: 103.8637, category: 'mrt', isSheltered: true },
  { name: 'Marina Bay MRT (NS27/CE2/TE20)', lat: 1.2764, lng: 103.8546, category: 'mrt', isSheltered: true },

  // Hawker Centres & Food Enclaves
  { name: 'Lau Pa Sat (Telok Ayer Market)', address: '18 Raffles Quay', lat: 1.2806, lng: 103.8504, category: 'hawker', isSheltered: true, mrtNearby: 'Telok Ayer / Raffles Place' },
  { name: 'Maxwell Food Centre', address: '1 Kadayanallur St', lat: 1.2803, lng: 103.8447, category: 'hawker', isSheltered: true, mrtNearby: 'Maxwell (TEL)' },
  { name: 'Amoy Street Food Centre', address: '7 Maxwell Rd', lat: 1.2792, lng: 103.8466, category: 'hawker', isSheltered: true, mrtNearby: 'Tanjong Pagar' },
  { name: 'Chinatown Complex Food Centre', address: '335 Smith St', lat: 1.2824, lng: 103.8433, category: 'hawker', isSheltered: true, mrtNearby: 'Chinatown' },
  { name: 'Old Airport Road Food Centre', address: '51 Old Airport Rd', lat: 1.3082, lng: 103.8858, category: 'hawker', isSheltered: true, mrtNearby: 'Dakota' },
  { name: 'Newton Food Centre', address: '500 Clemenceau Ave N', lat: 1.3125, lng: 103.8395, category: 'hawker', isSheltered: true, mrtNearby: 'Newton' },
  { name: 'Tiong Bahru Market', address: '30 Seng Poh Rd', lat: 1.2851, lng: 103.8322, category: 'hawker', isSheltered: true, mrtNearby: 'Tiong Bahru / Havelock' },
  { name: 'Tekka Centre', address: '665 Buffalo Rd', lat: 1.3065, lng: 103.8504, category: 'hawker', isSheltered: true, mrtNearby: 'Little India' },

  // Attractions & Cultural Spots
  { name: 'Marina Bay Sands & SkyPark', address: '10 Bayfront Ave', lat: 1.2838, lng: 103.8591, category: 'attraction', isSheltered: true, mrtNearby: 'Bayfront' },
  { name: 'Gardens by the Bay (Flower Dome & Cloud Forest)', address: '18 Marina Gardens Dr', lat: 1.2816, lng: 103.8636, category: 'attraction', isSheltered: true, mrtNearby: 'Bayfront / Gardens by the Bay' },
  { name: 'National Museum of Singapore', address: '93 Stamford Rd', lat: 1.2966, lng: 103.8488, category: 'culture', isSheltered: true, mrtNearby: 'Dhoby Ghaut / Bencoolen' },
  { name: 'National Gallery Singapore', address: '1 St Andrew’s Rd', lat: 1.2903, lng: 103.8519, category: 'culture', isSheltered: true, mrtNearby: 'City Hall' },
  { name: 'Sultan Mosque & Kampong Glam', address: '3 Muscat St', lat: 1.3023, lng: 103.8590, category: 'culture', isSheltered: false, mrtNearby: 'Bugis' },
  { name: 'Fort Canning Park (Underground Heritage Tunnel)', address: 'River Valley Rd', lat: 1.2954, lng: 103.8465, category: 'park', isSheltered: true, mrtNearby: 'Fort Canning' },
  { name: 'Singapore Botanic Gardens', address: '1 Cluny Rd', lat: 1.3138, lng: 103.8159, category: 'park', isSheltered: false, mrtNearby: 'Botanic Gardens' },
  { name: 'Jewel Changi (Rain Vortex & Canopy)', address: '78 Airport Blvd', lat: 1.3602, lng: 103.9897, category: 'attraction', isSheltered: true, mrtNearby: 'Changi Airport' },
  { name: 'Haji Lane & Arab Street', address: 'Haji Lane', lat: 1.3009, lng: 103.8588, category: 'culture', isSheltered: false, mrtNearby: 'Bugis' },
];

export const UNDERGROUND_SHELTERED_NETWORKS = [
  {
    name: 'CityLink Mall & Marina Square Link',
    description: 'Underground air-conditioned network connecting City Hall MRT to Esplanade MRT, Suntec City, and Marina Square.',
    lengthMeters: 850,
    walkTimeMin: 7,
    dryRating: '100% Weatherproof',
  },
  {
    name: 'Orchard Pedestrian Underpass Network',
    description: 'Fully connected underground linkways connecting ION Orchard, Wisma Atria, Ngee Ann City, Wheelock, and Shaw House.',
    lengthMeters: 1200,
    walkTimeMin: 10,
    dryRating: '100% Weatherproof',
  },
  {
    name: 'Marina Bay Financial Centre to Raffles Place / Downtown Link',
    description: 'Subterranean mall and concourse connecting Marina Bay MRT, Downtown MRT, Raffles Quay, and Lau Pa Sat via covered plazas.',
    lengthMeters: 650,
    walkTimeMin: 6,
    dryRating: '95% Weatherproof',
  },
  {
    name: 'Bugis Junction to Bugis+ Overhead Sheltered Bridge',
    description: 'Covered elevated link bridge with climate control spanning Victoria Street.',
    lengthMeters: 120,
    walkTimeMin: 2,
    dryRating: '100% Weatherproof',
  }
];

export const SINGSTAT_BENCHMARKS = {
  hawkerMealAvgSGD: 5.50,
  kopiOrTehAvgSGD: 1.60,
  cafeSpecialtyCoffeeAvgSGD: 6.80,
  mrtSingleTripAvgSGD: 1.45,
  busSingleTripAvgSGD: 1.35,
  museumAdmissionCitizenOrPR: 'Free (or $15 for Non-Resident)',
  gardensConservatoriesAvgSGD: 32.00,
  nightSatayPlateAvgSGD: 14.00,
};
