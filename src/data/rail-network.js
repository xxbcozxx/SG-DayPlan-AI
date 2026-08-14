/**
 * Singapore rail network as a routable graph.
 *
 * Why this is bundled rather than fetched: OneMap's public-transport routing
 * needs a minted token, and LTA DataMall needs an AccountKey. Neither is
 * guaranteed, and a journey planner that stops working when a key expires is
 * not a journey planner. This graph keeps the core product keyless; official
 * routing layers on top when credentials exist.
 *
 * Coordinates are station centroids (~100 m accuracy) — well inside the noise
 * of walking-speed assumptions. `ug` marks underground stations, which matters
 * for rain exposure: an underground platform means the walk ends indoors.
 */

// name: [lat, lng, underground]
export const STATIONS = {
  // --- North South Line ---
  'Jurong East': [1.3331, 103.7422, 0],
  'Bukit Batok': [1.349, 103.7495, 0],
  'Bukit Gombak': [1.3588, 103.7518, 0],
  'Choa Chu Kang': [1.3854, 103.7443, 0],
  'Yew Tee': [1.3971, 103.7472, 0],
  Kranji: [1.4251, 103.762, 0],
  Marsiling: [1.4327, 103.774, 0],
  Woodlands: [1.4369, 103.7865, 0],
  Admiralty: [1.4406, 103.801, 0],
  Sembawang: [1.4491, 103.82, 0],
  Canberra: [1.4432, 103.8296, 0],
  Yishun: [1.4295, 103.8351, 0],
  Khatib: [1.4172, 103.8329, 0],
  'Yio Chu Kang': [1.3819, 103.8449, 0],
  'Ang Mo Kio': [1.37, 103.8495, 0],
  Bishan: [1.3511, 103.8485, 0],
  Braddell: [1.3405, 103.8467, 1],
  'Toa Payoh': [1.3327, 103.8474, 1],
  Novena: [1.3204, 103.8438, 1],
  Newton: [1.3128, 103.8383, 1],
  Orchard: [1.304, 103.8318, 1],
  Somerset: [1.3005, 103.839, 1],
  'Dhoby Ghaut': [1.2989, 103.8463, 1],
  'City Hall': [1.2931, 103.852, 1],
  'Raffles Place': [1.2841, 103.8515, 1],
  'Marina Bay': [1.2761, 103.8546, 1],
  'Marina South Pier': [1.2712, 103.8632, 0],

  // --- East West Line + Changi branch ---
  'Pasir Ris': [1.373, 103.9493, 0],
  Tampines: [1.3545, 103.9454, 0],
  Simei: [1.3433, 103.9532, 0],
  'Tanah Merah': [1.3272, 103.9465, 0],
  Bedok: [1.324, 103.93, 0],
  Kembangan: [1.321, 103.9128, 0],
  Eunos: [1.3197, 103.9032, 0],
  'Paya Lebar': [1.3177, 103.8925, 0],
  Aljunied: [1.3164, 103.8829, 0],
  Kallang: [1.3115, 103.8714, 0],
  Lavender: [1.3072, 103.863, 1],
  Bugis: [1.3005, 103.856, 1],
  'Tanjong Pagar': [1.2765, 103.8459, 1],
  'Outram Park': [1.2803, 103.8395, 1],
  'Tiong Bahru': [1.2861, 103.827, 1],
  Redhill: [1.2897, 103.8168, 0],
  Queenstown: [1.2945, 103.806, 0],
  Commonwealth: [1.3025, 103.7982, 0],
  'Buona Vista': [1.3072, 103.7902, 0],
  Dover: [1.3114, 103.7786, 0],
  Clementi: [1.3151, 103.7652, 0],
  'Chinese Garden': [1.3424, 103.7325, 0],
  Lakeside: [1.3444, 103.7208, 0],
  'Boon Lay': [1.3386, 103.7061, 0],
  Pioneer: [1.3376, 103.6974, 0],
  'Joo Koon': [1.3277, 103.6785, 0],
  'Gul Circle': [1.3196, 103.6605, 0],
  'Tuas Crescent': [1.321, 103.6491, 0],
  'Tuas West Road': [1.33, 103.6396, 0],
  'Tuas Link': [1.3402, 103.6366, 0],
  Expo: [1.3354, 103.9624, 0],
  'Changi Airport': [1.3575, 103.9879, 1],

  // --- North East Line ---
  HarbourFront: [1.2653, 103.8221, 1],
  Chinatown: [1.2846, 103.8443, 1],
  'Clarke Quay': [1.2885, 103.8467, 1],
  'Little India': [1.3067, 103.8492, 1],
  'Farrer Park': [1.3124, 103.8542, 1],
  'Boon Keng': [1.3194, 103.8618, 1],
  'Potong Pasir': [1.3313, 103.8686, 1],
  Woodleigh: [1.3392, 103.8709, 1],
  Serangoon: [1.3497, 103.8735, 1],
  Kovan: [1.3601, 103.885, 1],
  Hougang: [1.3714, 103.8925, 1],
  Buangkok: [1.3828, 103.8931, 1],
  Sengkang: [1.3916, 103.8953, 1],
  Punggol: [1.4052, 103.9024, 1],
  'Punggol Coast': [1.4155, 103.907, 1],

  // --- Circle Line ---
  'Bras Basah': [1.2969, 103.8508, 1],
  Esplanade: [1.2934, 103.8557, 1],
  Promenade: [1.2931, 103.8613, 1],
  'Nicoll Highway': [1.2997, 103.8637, 1],
  Stadium: [1.3028, 103.8753, 1],
  Mountbatten: [1.3062, 103.8825, 1],
  Dakota: [1.3082, 103.8885, 1],
  MacPherson: [1.3266, 103.89, 1],
  'Tai Seng': [1.3358, 103.888, 1],
  Bartley: [1.3427, 103.8797, 1],
  'Lorong Chuan': [1.3517, 103.8642, 1],
  Marymount: [1.3491, 103.8395, 1],
  Caldecott: [1.3378, 103.8395, 1],
  'Botanic Gardens': [1.3224, 103.8153, 1],
  'Farrer Road': [1.3174, 103.8074, 1],
  'Holland Village': [1.312, 103.7961, 1],
  'one-north': [1.2995, 103.7873, 1],
  'Kent Ridge': [1.2934, 103.7845, 1],
  'Haw Par Villa': [1.283, 103.7817, 1],
  'Pasir Panjang': [1.2761, 103.7915, 1],
  'Labrador Park': [1.2723, 103.8027, 1],
  'Telok Blangah': [1.2707, 103.8097, 1],
  Bayfront: [1.282, 103.8592, 1],

  // --- Downtown Line ---
  'Bukit Panjang': [1.3784, 103.762, 1],
  Cashew: [1.3694, 103.7644, 1],
  Hillview: [1.3624, 103.7674, 1],
  'Hume': [1.3546, 103.7716, 1],
  'Beauty World': [1.3415, 103.7758, 1],
  'King Albert Park': [1.3357, 103.7833, 1],
  'Sixth Avenue': [1.3311, 103.7973, 1],
  'Tan Kah Kee': [1.326, 103.8074, 1],
  Stevens: [1.3199, 103.8259, 1],
  Rochor: [1.3038, 103.8524, 1],
  Downtown: [1.2794, 103.8529, 1],
  'Telok Ayer': [1.2822, 103.8481, 1],
  'Fort Canning': [1.2921, 103.8442, 1],
  Bencoolen: [1.2985, 103.8503, 1],
  'Jalan Besar': [1.3054, 103.8555, 1],
  Bendemeer: [1.3138, 103.8623, 1],
  'Geylang Bahru': [1.3214, 103.8714, 1],
  Mattar: [1.3269, 103.8834, 1],
  Ubi: [1.3299, 103.8996, 1],
  'Kaki Bukit': [1.335, 103.9088, 1],
  'Bedok North': [1.3348, 103.918, 1],
  'Bedok Reservoir': [1.3364, 103.933, 1],
  'Tampines West': [1.3455, 103.9384, 1],
  'Tampines East': [1.3563, 103.9546, 1],
  'Upper Changi': [1.3417, 103.9614, 1],

  // --- Thomson East Coast Line ---
  'Woodlands North': [1.4482, 103.7856, 1],
  'Woodlands South': [1.4275, 103.7935, 1],
  Springleaf: [1.3977, 103.8181, 1],
  Lentor: [1.3846, 103.8362, 1],
  Mayflower: [1.372, 103.8367, 1],
  'Bright Hill': [1.3627, 103.833, 1],
  'Upper Thomson': [1.3543, 103.8329, 1],
  Napier: [1.3067, 103.8194, 1],
  'Orchard Boulevard': [1.3022, 103.8241, 1],
  'Great World': [1.2939, 103.8318, 1],
  Havelock: [1.288, 103.834, 1],
  Maxwell: [1.2807, 103.8446, 1],
  'Shenton Way': [1.2775, 103.8494, 1],
  'Gardens by the Bay': [1.279, 103.8676, 1],
  'Tanjong Rhu': [1.2939, 103.8749, 1],
  'Katong Park': [1.2985, 103.8853, 1],
  'Tanjong Katong': [1.2996, 103.8963, 1],
  'Marine Parade': [1.3025, 103.9053, 1],
  'Marine Terrace': [1.3068, 103.9155, 1],
  Siglap: [1.311, 103.927, 1],
  Bayshore: [1.3134, 103.9432, 1],

  // --- Bukit Panjang LRT ---
  'South View': [1.3805, 103.7453, 0],
  'Keat Hong': [1.3786, 103.749, 0],
  'Teck Whye': [1.3767, 103.7537, 0],
  Phoenix: [1.3786, 103.758, 0],
  Petir: [1.3777, 103.7663, 0],
  Pending: [1.376, 103.7713, 0],
  Bangkit: [1.38, 103.7727, 0],
  Fajar: [1.3845, 103.7707, 0],
  Segar: [1.3877, 103.7695, 0],
  Jelapang: [1.3866, 103.7645, 0],
  Senja: [1.3826, 103.7622, 0],

  // --- Sengkang LRT ---
  Compassvale: [1.3947, 103.9004, 0],
  Rumbia: [1.3913, 103.9058, 0],
  Bakau: [1.388, 103.9053, 0],
  Kangkar: [1.3838, 103.9024, 0],
  Ranggung: [1.3838, 103.8977, 0],
  'Cheng Lim': [1.3963, 103.8938, 0],
  Farmway: [1.3971, 103.8892, 0],
  Kupang: [1.3982, 103.8812, 0],
  Thanggam: [1.3971, 103.8756, 0],
  Fernvale: [1.3919, 103.8763, 0],
  Layar: [1.3921, 103.88, 0],
  Tongkang: [1.3894, 103.8858, 0],
  Renjong: [1.387, 103.89, 0],

  // --- Punggol LRT ---
  Cove: [1.3993, 103.9058, 0],
  Meridian: [1.397, 103.9088, 0],
  'Coral Edge': [1.3939, 103.9127, 0],
  Riviera: [1.3945, 103.9163, 0],
  Kadaloor: [1.3996, 103.9165, 0],
  Oasis: [1.4023, 103.9124, 0],
  Damai: [1.4053, 103.9086, 0],
  'Sam Kee': [1.4097, 103.9051, 0],
  'Punggol Point': [1.417, 103.9065, 0],
  Samudera: [1.4159, 103.9022, 0],
  Nibong: [1.4118, 103.9003, 0],
  Sumang: [1.4085, 103.8985, 0],
  'Soo Teck': [1.4053, 103.8975, 0],
};

/**
 * Ordered station sequences. `speed` is the effective km/h including
 * acceleration and dwell; `headway` is the typical wait in minutes.
 */
export const LINES = {
  NS: {
    name: 'North South', short: 'NSL', color: '#d42e12', speed: 43, headway: 3.5,
    stations: ['Jurong East','Bukit Batok','Bukit Gombak','Choa Chu Kang','Yew Tee','Kranji','Marsiling','Woodlands','Admiralty','Sembawang','Canberra','Yishun','Khatib','Yio Chu Kang','Ang Mo Kio','Bishan','Braddell','Toa Payoh','Novena','Newton','Orchard','Somerset','Dhoby Ghaut','City Hall','Raffles Place','Marina Bay','Marina South Pier'],
  },
  EW: {
    name: 'East West', short: 'EWL', color: '#009645', speed: 43, headway: 3.5,
    stations: ['Pasir Ris','Tampines','Simei','Tanah Merah','Bedok','Kembangan','Eunos','Paya Lebar','Aljunied','Kallang','Lavender','Bugis','City Hall','Raffles Place','Tanjong Pagar','Outram Park','Tiong Bahru','Redhill','Queenstown','Commonwealth','Buona Vista','Dover','Clementi','Jurong East','Chinese Garden','Lakeside','Boon Lay','Pioneer','Joo Koon','Gul Circle','Tuas Crescent','Tuas West Road','Tuas Link'],
  },
  CG: {
    name: 'Changi Airport Branch', short: 'CGL', color: '#009645', speed: 40, headway: 7,
    stations: ['Tanah Merah', 'Expo', 'Changi Airport'],
  },
  NE: {
    name: 'North East', short: 'NEL', color: '#9900aa', speed: 44, headway: 3.5,
    stations: ['HarbourFront','Outram Park','Chinatown','Clarke Quay','Dhoby Ghaut','Little India','Farrer Park','Boon Keng','Potong Pasir','Woodleigh','Serangoon','Kovan','Hougang','Buangkok','Sengkang','Punggol','Punggol Coast'],
  },
  CC: {
    name: 'Circle', short: 'CCL', color: '#fa9e0d', speed: 40, headway: 4,
    stations: ['Dhoby Ghaut','Bras Basah','Esplanade','Promenade','Nicoll Highway','Stadium','Mountbatten','Dakota','Paya Lebar','MacPherson','Tai Seng','Bartley','Serangoon','Lorong Chuan','Bishan','Marymount','Caldecott','Botanic Gardens','Farrer Road','Holland Village','Buona Vista','one-north','Kent Ridge','Haw Par Villa','Pasir Panjang','Labrador Park','Telok Blangah','HarbourFront'],
  },
  CE: {
    name: 'Circle Extension', short: 'CCL', color: '#fa9e0d', speed: 40, headway: 5,
    stations: ['Promenade', 'Bayfront', 'Marina Bay'],
  },
  DT: {
    name: 'Downtown', short: 'DTL', color: '#005ec4', speed: 42, headway: 3.5,
    stations: ['Bukit Panjang','Cashew','Hillview','Hume','Beauty World','King Albert Park','Sixth Avenue','Tan Kah Kee','Botanic Gardens','Stevens','Newton','Little India','Rochor','Bugis','Promenade','Bayfront','Downtown','Telok Ayer','Chinatown','Fort Canning','Bencoolen','Jalan Besar','Bendemeer','Geylang Bahru','Mattar','MacPherson','Ubi','Kaki Bukit','Bedok North','Bedok Reservoir','Tampines West','Tampines','Tampines East','Upper Changi','Expo'],
  },
  TE: {
    name: 'Thomson East Coast', short: 'TEL', color: '#9d5b25', speed: 45, headway: 4,
    stations: ['Woodlands North','Woodlands','Woodlands South','Springleaf','Lentor','Mayflower','Bright Hill','Upper Thomson','Caldecott','Stevens','Napier','Orchard Boulevard','Orchard','Great World','Havelock','Outram Park','Maxwell','Shenton Way','Marina Bay','Gardens by the Bay','Tanjong Rhu','Katong Park','Tanjong Katong','Marine Parade','Marine Terrace','Siglap','Bayshore'],
  },
  BP: {
    name: 'Bukit Panjang LRT', short: 'BPLRT', color: '#748477', speed: 25, headway: 5,
    stations: ['Choa Chu Kang','South View','Keat Hong','Teck Whye','Phoenix','Bukit Panjang','Petir','Pending','Bangkit','Fajar','Segar','Jelapang','Senja','Bukit Panjang'],
  },
  SE: {
    name: 'Sengkang LRT East', short: 'SKLRT', color: '#748477', speed: 24, headway: 6,
    stations: ['Sengkang', 'Compassvale', 'Rumbia', 'Bakau', 'Kangkar', 'Ranggung', 'Sengkang'],
  },
  SW: {
    name: 'Sengkang LRT West', short: 'SKLRT', color: '#748477', speed: 24, headway: 6,
    stations: ['Sengkang','Cheng Lim','Farmway','Kupang','Thanggam','Fernvale','Layar','Tongkang','Renjong','Sengkang'],
  },
  PE: {
    name: 'Punggol LRT East', short: 'PGLRT', color: '#748477', speed: 24, headway: 6,
    stations: ['Punggol', 'Cove', 'Meridian', 'Coral Edge', 'Riviera', 'Kadaloor', 'Oasis', 'Damai', 'Punggol'],
  },
  PW: {
    name: 'Punggol LRT West', short: 'PGLRT', color: '#748477', speed: 24, headway: 6,
    stations: ['Punggol','Sam Kee','Punggol Point','Samudera','Nibong','Sumang','Soo Teck','Punggol'],
  },
};

/**
 * Station codes, for display and for search ("NS24" should find Dhoby Ghaut).
 *
 * The network reserves numbers for stations that were never built or are not
 * open yet, so codes are NOT the position in the list: NS6, NE2, CC18, TE10
 * and TE21 are all unused. Those gaps are declared here, and the LRT
 * interchanges carry letter codes instead of numbers.
 */
const CODE_START = { NS: 1, EW: 1, CG: 0, NE: 1, CC: 1, CE: 0, DT: 1, TE: 1, BP: 1, SE: 0, SW: 0, PE: 0, PW: 0 };
const CODE_SKIPS = { NS: [6], NE: [2], CC: [18], TE: [10, 21] };
const CODE_ALIAS = {
  'SE:Sengkang': 'STC', 'SW:Sengkang': 'STC',
  'PE:Punggol': 'PTC', 'PW:Punggol': 'PTC',
};

export const STATION_CODES = (() => {
  const out = {};
  const push = (name, code) => {
    (out[name] ||= []);
    if (!out[name].includes(code)) out[name].push(code);
  };
  for (const [id, line] of Object.entries(LINES)) {
    const skips = new Set(CODE_SKIPS[id] || []);
    const seen = new Set(); // loop lines list their terminus twice — code it once
    let n = CODE_START[id] ?? 1;
    for (const name of line.stations) {
      if (seen.has(name)) continue;
      seen.add(name);
      const alias = CODE_ALIAS[`${id}:${name}`];
      if (alias) {
        push(name, alias);
        continue;
      }
      while (skips.has(n)) n++;
      push(name, `${id}${n}`);
      n++;
    }
  }
  return out;
})();

export const stationNames = Object.keys(STATIONS);
export const stationPos = (name) => {
  const s = STATIONS[name];
  return s ? { lat: s[0], lng: s[1] } : null;
};
export const isUnderground = (name) => !!(STATIONS[name] && STATIONS[name][2]);

/** Which lines serve a station. */
export const LINES_AT = (() => {
  const out = {};
  for (const [id, line] of Object.entries(LINES)) {
    for (const name of line.stations) {
      (out[name] ||= new Set()).add(id);
    }
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...v]]));
})();
