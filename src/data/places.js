/**
 * A curated Singapore gazetteer.
 *
 * Two jobs:
 *  1. Search fallback when OneMap rate-limits an unauthenticated request.
 *  2. The shelter and stop suggestions — every entry carries whether it is
 *     genuinely indoors and what an hour there typically costs, so a rain
 *     detour can be proposed with a price attached rather than as vague advice.
 *
 * `spend` is [low, high] SGD per person for a normal visit. `indoor: true`
 * means air-conditioned or fully covered — somewhere a storm can be waited out.
 */

// name, lat, lng, kind, indoor, spendLow, spendHigh, nearest rail station
const RAW = [
  // --- Malls / indoor, city core ---
  ['ION Orchard', 1.3040, 103.8318, 'mall', 1, 0, 40, 'Orchard'],
  ['Ngee Ann City / Takashimaya', 1.3029, 103.8348, 'mall', 1, 0, 40, 'Orchard'],
  ['Paragon', 1.3040, 103.8360, 'mall', 1, 0, 45, 'Orchard'],
  ['313@Somerset', 1.3009, 103.8386, 'mall', 1, 0, 30, 'Somerset'],
  ['Plaza Singapura', 1.3006, 103.8452, 'mall', 1, 0, 30, 'Dhoby Ghaut'],
  ['Bugis Junction', 1.2995, 103.8551, 'mall', 1, 0, 30, 'Bugis'],
  ['Bugis+', 1.2996, 103.8535, 'mall', 1, 0, 30, 'Bugis'],
  ['Raffles City', 1.2937, 103.8535, 'mall', 1, 0, 35, 'City Hall'],
  ['Suntec City', 1.2952, 103.8583, 'mall', 1, 0, 35, 'Promenade'],
  ['Marina Bay Sands Shoppes', 1.2837, 103.8607, 'mall', 1, 0, 60, 'Bayfront'],
  ['Funan', 1.2915, 103.8497, 'mall', 1, 0, 30, 'City Hall'],
  ['VivoCity', 1.2644, 103.8222, 'mall', 1, 0, 40, 'HarbourFront'],
  ['Jewel Changi Airport', 1.3601, 103.9895, 'mall', 1, 0, 45, 'Changi Airport'],
  ['Tampines Mall', 1.3527, 103.9448, 'mall', 1, 0, 30, 'Tampines'],
  ['Tampines One', 1.3543, 103.9430, 'mall', 1, 0, 30, 'Tampines'],
  ['Jurong Point', 1.3399, 103.7060, 'mall', 1, 0, 30, 'Boon Lay'],
  ['JEM', 1.3331, 103.7435, 'mall', 1, 0, 35, 'Jurong East'],
  ['Westgate', 1.3339, 103.7429, 'mall', 1, 0, 35, 'Jurong East'],
  ['NEX', 1.3506, 103.8722, 'mall', 1, 0, 30, 'Serangoon'],
  ['Junction 8', 1.3505, 103.8489, 'mall', 1, 0, 30, 'Bishan'],
  ['AMK Hub', 1.3695, 103.8480, 'mall', 1, 0, 30, 'Ang Mo Kio'],
  ['Causeway Point', 1.4360, 103.7863, 'mall', 1, 0, 30, 'Woodlands'],
  ['Northpoint City', 1.4294, 103.8358, 'mall', 1, 0, 30, 'Yishun'],
  ['Waterway Point', 1.4067, 103.9024, 'mall', 1, 0, 30, 'Punggol'],
  ['Compass One', 1.3922, 103.8949, 'mall', 1, 0, 30, 'Sengkang'],
  ['Paya Lebar Quarter', 1.3181, 103.8934, 'mall', 1, 0, 35, 'Paya Lebar'],
  ['Parkway Parade', 1.3013, 103.9053, 'mall', 1, 0, 30, 'Marine Parade'],
  ['i12 Katong', 1.3054, 103.9046, 'mall', 1, 0, 30, 'Marine Parade'],
  ['Bedok Mall', 1.3253, 103.9295, 'mall', 1, 0, 30, 'Bedok'],
  ['Clementi Mall', 1.3151, 103.7642, 'mall', 1, 0, 30, 'Clementi'],
  ['Star Vista', 1.3068, 103.7885, 'mall', 1, 0, 30, 'Buona Vista'],
  ['Great World City', 1.2936, 103.8318, 'mall', 1, 0, 35, 'Great World'],
  ['Holland Village Shopping Mall', 1.3113, 103.7955, 'mall', 1, 0, 30, 'Holland Village'],
  ['Hillion Mall', 1.3785, 103.7643, 'mall', 1, 0, 30, 'Bukit Panjang'],
  ['Lot One', 1.3853, 103.7454, 'mall', 1, 0, 30, 'Choa Chu Kang'],
  ['Century Square', 1.3521, 103.9435, 'mall', 1, 0, 30, 'Tampines'],
  ['White Sands', 1.3725, 103.9494, 'mall', 1, 0, 30, 'Pasir Ris'],
  ['The Seletar Mall', 1.3921, 103.8763, 'mall', 1, 0, 30, 'Fernvale'],
  ['Kallang Wave Mall', 1.3033, 103.8744, 'mall', 1, 0, 30, 'Stadium'],
  ['Velocity @ Novena Square', 1.3204, 103.8437, 'mall', 1, 0, 30, 'Novena'],
  ['United Square', 1.3116, 103.8434, 'mall', 1, 0, 30, 'Novena'],
  ['Mustafa Centre', 1.3105, 103.8567, 'mall', 1, 0, 40, 'Farrer Park'],
  ['Tekka Centre', 1.3062, 103.8497, 'hawker', 1, 4, 12, 'Little India'],

  // --- Hawker centres / cheap eats ---
  ['Maxwell Food Centre', 1.2803, 103.8449, 'hawker', 1, 4, 12, 'Maxwell'],
  ['Lau Pa Sat', 1.2807, 103.8504, 'hawker', 1, 5, 18, 'Telok Ayer'],
  ['Chinatown Complex Food Centre', 1.2823, 103.8434, 'hawker', 1, 3, 12, 'Chinatown'],
  ['Amoy Street Food Centre', 1.2794, 103.8467, 'hawker', 1, 4, 12, 'Telok Ayer'],
  ['Old Airport Road Food Centre', 1.3086, 103.8853, 'hawker', 1, 3, 12, 'Dakota'],
  ['Tiong Bahru Market', 1.2851, 103.8320, 'hawker', 1, 3, 12, 'Tiong Bahru'],
  ['Newton Food Centre', 1.3124, 103.8393, 'hawker', 1, 8, 25, 'Newton'],
  ['Adam Road Food Centre', 1.3255, 103.8145, 'hawker', 1, 4, 12, 'Botanic Gardens'],
  ['Golden Mile Food Centre', 1.3025, 103.8631, 'hawker', 1, 4, 14, 'Lavender'],
  ['Zion Riverside Food Centre', 1.2913, 103.8313, 'hawker', 1, 4, 12, 'Great World'],
  ['Chomp Chomp Food Centre', 1.3641, 103.8681, 'hawker', 1, 5, 15, 'Serangoon'],
  ['Bedok Interchange Hawker Centre', 1.3246, 103.9298, 'hawker', 1, 3, 12, 'Bedok'],
  ['Tampines Round Market', 1.3538, 103.9391, 'hawker', 1, 3, 10, 'Tampines West'],
  ['Ghim Moh Market', 1.3110, 103.7885, 'hawker', 1, 3, 10, 'Buona Vista'],
  ['Alexandra Village Food Centre', 1.2874, 103.8055, 'hawker', 1, 3, 12, 'Redhill'],
  ['Yishun Park Hawker Centre', 1.4227, 103.8375, 'hawker', 1, 4, 12, 'Yishun'],
  ['Jurong West Hawker Centre', 1.3399, 103.7050, 'hawker', 1, 3, 10, 'Boon Lay'],
  ['Marsiling Mall Food Centre', 1.4340, 103.7745, 'hawker', 1, 3, 10, 'Marsiling'],

  // --- Museums, galleries, libraries: rain-proof and cheap ---
  ['National Gallery Singapore', 1.2903, 103.8515, 'museum', 1, 0, 25, 'City Hall'],
  ['National Museum of Singapore', 1.2966, 103.8485, 'museum', 1, 0, 20, 'Bencoolen'],
  ['Asian Civilisations Museum', 1.2874, 103.8515, 'museum', 1, 0, 20, 'Raffles Place'],
  ['ArtScience Museum', 1.2863, 103.8593, 'museum', 1, 12, 30, 'Bayfront'],
  ['Peranakan Museum', 1.2946, 103.8489, 'museum', 1, 0, 18, 'Fort Canning'],
  ['Singapore Art Museum', 1.2976, 103.8510, 'museum', 1, 0, 20, 'Bras Basah'],
  ['National Library Singapore', 1.2977, 103.8546, 'library', 1, 0, 0, 'Bugis'],
  ['library@orchard', 1.3020, 103.8351, 'library', 1, 0, 0, 'Somerset'],
  ['library@harbourfront', 1.2645, 103.8215, 'library', 1, 0, 0, 'HarbourFront'],
  ['Tampines Regional Library', 1.3536, 103.9403, 'library', 1, 0, 0, 'Tampines'],
  ['Jurong Regional Library', 1.3339, 103.7401, 'library', 1, 0, 0, 'Jurong East'],
  ['Woodlands Regional Library', 1.4363, 103.7862, 'library', 1, 0, 0, 'Woodlands'],
  ['Science Centre Singapore', 1.3332, 103.7355, 'museum', 1, 10, 25, 'Chinese Garden'],
  ['Singapore City Gallery', 1.2799, 103.8446, 'museum', 1, 0, 0, 'Maxwell'],
  ['Malay Heritage Centre', 1.3025, 103.8590, 'museum', 1, 0, 12, 'Bugis'],
  ['Indian Heritage Centre', 1.3070, 103.8497, 'museum', 1, 0, 12, 'Little India'],
  ['Changi Airport Terminal 3', 1.3556, 103.9865, 'attraction', 1, 0, 25, 'Changi Airport'],

  // --- Outdoor: lovely, but exposed ---
  ['Gardens by the Bay', 1.2816, 103.8636, 'park', 0, 0, 28, 'Gardens by the Bay'],
  ['Cloud Forest & Flower Dome', 1.2846, 103.8659, 'attraction', 1, 20, 53, 'Gardens by the Bay'],
  ['Singapore Botanic Gardens', 1.3138, 103.8159, 'park', 0, 0, 15, 'Botanic Gardens'],
  ['Fort Canning Park', 1.2946, 103.8455, 'park', 0, 0, 0, 'Fort Canning'],
  ['East Coast Park', 1.3006, 103.9124, 'park', 0, 0, 20, 'Marine Terrace'],
  ['Marina Barrage', 1.2806, 103.8714, 'park', 0, 0, 0, 'Gardens by the Bay'],
  ['Henderson Waves', 1.2789, 103.8177, 'park', 0, 0, 0, 'Telok Blangah'],
  ['MacRitchie Reservoir', 1.3435, 103.8253, 'park', 0, 0, 0, 'Caldecott'],
  ['Singapore Zoo', 1.4043, 103.7930, 'attraction', 0, 30, 55, 'Springleaf'],
  ['Sentosa / Siloso Beach', 1.2560, 103.8140, 'attraction', 0, 5, 60, 'HarbourFront'],
  ['Merlion Park', 1.2868, 103.8545, 'attraction', 0, 0, 0, 'Raffles Place'],
  ['Clarke Quay', 1.2907, 103.8465, 'attraction', 0, 10, 50, 'Clarke Quay'],
  ['Haji Lane', 1.3009, 103.8593, 'attraction', 0, 5, 40, 'Bugis'],
  ['Sungei Buloh Wetland Reserve', 1.4463, 103.7290, 'park', 0, 0, 0, 'Kranji'],
  ['Pulau Ubin Jetty (Changi Point)', 1.3921, 103.9887, 'attraction', 0, 8, 25, 'Pasir Ris'],
  ['Jurong Lake Gardens', 1.3390, 103.7270, 'park', 0, 0, 0, 'Lakeside'],
  ['Punggol Waterway Park', 1.4054, 103.9091, 'park', 0, 0, 0, 'Punggol'],
  ['Coney Island', 1.4103, 103.9241, 'park', 0, 0, 0, 'Punggol'],
  ['Bukit Timah Nature Reserve', 1.3538, 103.7767, 'park', 0, 0, 0, 'Beauty World'],
  ['Southern Ridges (HortPark)', 1.2790, 103.7965, 'park', 0, 0, 0, 'Labrador Park'],
  ['Kampong Glam / Sultan Mosque', 1.3020, 103.8590, 'attraction', 0, 0, 20, 'Bugis'],
  ['Chinatown Street Market', 1.2833, 103.8443, 'attraction', 0, 5, 30, 'Chinatown'],
  ['Little India / Serangoon Road', 1.3068, 103.8496, 'attraction', 0, 5, 25, 'Little India'],
  ['Singapore Flyer', 1.2893, 103.8631, 'attraction', 0, 30, 45, 'Promenade'],
  ['Esplanade Waterfront', 1.2897, 103.8558, 'attraction', 0, 0, 20, 'Esplanade'],
  ['Robertson Quay', 1.2913, 103.8395, 'attraction', 0, 10, 45, 'Havelock'],
  ['Tiong Bahru Estate', 1.2856, 103.8288, 'attraction', 0, 5, 30, 'Tiong Bahru'],
  ['Katong / Joo Chiat', 1.3080, 103.9020, 'attraction', 0, 5, 30, 'Tanjong Katong'],
  ['Dempsey Hill', 1.3050, 103.8107, 'attraction', 0, 15, 60, 'Napier'],
  ['Labrador Nature Reserve', 1.2668, 103.8022, 'park', 0, 0, 0, 'Labrador Park'],

  // --- Transport anchors people type in ---
  ['Changi Airport Terminal 1', 1.3614, 103.9895, 'transport', 1, 0, 0, 'Changi Airport'],
  ['Changi Airport Terminal 4', 1.3384, 103.9832, 'transport', 1, 0, 0, 'Expo'],
  ['Singapore Cruise Centre', 1.2643, 103.8206, 'transport', 1, 0, 0, 'HarbourFront'],
  ['Woodlands Checkpoint', 1.4470, 103.7690, 'transport', 1, 0, 0, 'Woodlands North'],
  ['Tuas Checkpoint', 1.3480, 103.6360, 'transport', 1, 0, 0, 'Tuas Link'],
  ['Marina Bay Cruise Centre', 1.2653, 103.8626, 'transport', 1, 0, 0, 'Marina South Pier'],

  // --- Campuses / offices frequently used as origins ---
  ['Singapore Management University', 1.2963, 103.8502, 'campus', 1, 0, 0, 'Bras Basah'],
  ['National University of Singapore', 1.2966, 103.7764, 'campus', 1, 0, 0, 'Kent Ridge'],
  ['Nanyang Technological University', 1.3483, 103.6831, 'campus', 1, 0, 0, 'Pioneer'],
  ['Singapore General Hospital', 1.2795, 103.8353, 'health', 1, 0, 0, 'Outram Park'],
  ['Tan Tock Seng Hospital', 1.3213, 103.8459, 'health', 1, 0, 0, 'Novena'],
  ['Raffles Place Financial District', 1.2841, 103.8515, 'office', 1, 0, 0, 'Raffles Place'],
  ['Marina Bay Financial Centre', 1.2797, 103.8543, 'office', 1, 0, 0, 'Downtown'],
  ['Mapletree Business City', 1.2725, 103.7898, 'office', 1, 0, 0, 'Labrador Park'],
  ['Changi Business Park', 1.3346, 103.9648, 'office', 1, 0, 0, 'Expo'],
  ['one-north / Fusionopolis', 1.2995, 103.7876, 'office', 1, 0, 0, 'one-north'],
];

export const PLACES = RAW.map(([name, lat, lng, kind, indoor, lo, hi, mrt]) => ({
  name, lat, lng, kind,
  indoor: !!indoor,
  spend: [lo, hi],
  mrt,
  searchKey: name.toLowerCase(),
}));

/** Rough time people actually spend, used when fitting stops into a day. */
export const DWELL_MINUTES = {
  mall: 45, hawker: 40, museum: 75, library: 45, park: 50,
  attraction: 60, transport: 20, campus: 30, office: 30, health: 20, cafe: 30,
};

export const KIND_LABEL = {
  mall: 'Mall', hawker: 'Hawker centre', museum: 'Museum', library: 'Library',
  park: 'Park', attraction: 'Attraction', transport: 'Transport', campus: 'Campus',
  office: 'Office', health: 'Hospital', cafe: 'Café',
};

/**
 * Substring + token search over the gazetteer, with scores exposed so results
 * can be merged and ranked against rail stations and OneMap hits rather than
 * simply concatenated. Without shared scores, typing "Bugis" returns a shop
 * before it returns the MRT station.
 */
export function searchPlacesScored(query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const tokens = q.split(/\s+/).filter(Boolean);
  const scored = [];
  for (const p of PLACES) {
    // An exact name match beats even an exact station match, and takes no
    // length penalty: someone typing "Gardens by the Bay" means the gardens,
    // not the station underneath them. The router will find the station anyway.
    if (p.searchKey === q) {
      scored.push({ place: p, score: 101 });
      continue;
    }
    let score = 0;
    if (p.searchKey.startsWith(q)) score = 74;
    else if (p.searchKey.includes(q)) score = 58;
    else {
      const hits = tokens.filter((t) => p.searchKey.includes(t)).length;
      if (hits === tokens.length) score = 40;
      else if (hits > 0) score = 10 * hits;
    }
    if (score > 0) scored.push({ place: p, score: score - Math.min(8, p.name.length / 6) });
  }
  return scored.sort((a, b) => b.score - a.score);
}

export function searchPlaces(query, limit = 8) {
  return searchPlacesScored(query).slice(0, limit).map((s) => s.place);
}
