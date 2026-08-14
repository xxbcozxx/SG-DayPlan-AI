/**
 * Public transport fares.
 *
 * Singapore charges by total journey distance, not per boarding: transfers
 * inside one journey do not restart the fare. The routing engine produces one
 * journey, so the whole rail distance goes through the table once.
 *
 * These are adult card fares. Treat as an estimate — LTA revises them, and the
 * app labels every fare "est." for that reason.
 */

// [max km, adult card fare SGD]
const TABLE = [
  [3.2, 1.19], [4.2, 1.29], [5.2, 1.40], [6.2, 1.50], [7.2, 1.59],
  [8.2, 1.66], [9.2, 1.73], [10.2, 1.77], [11.2, 1.81], [12.2, 1.85],
  [13.2, 1.89], [14.2, 1.93], [15.2, 1.97], [16.2, 2.01], [17.2, 2.05],
  [18.2, 2.09], [19.2, 2.13], [20.2, 2.17], [21.2, 2.21], [22.2, 2.25],
  [23.2, 2.29], [24.2, 2.33], [25.2, 2.37], [26.2, 2.41], [27.2, 2.45],
  [28.2, 2.49], [29.2, 2.53], [30.2, 2.57], [31.2, 2.61], [32.2, 2.65],
];
const MAX_FARE = 2.69;

export const CONCESSION = {
  adult: { label: 'Adult (card)', multiplier: 1 },
  student: { label: 'Student', multiplier: 0.45 },
  senior: { label: 'Senior citizen', multiplier: 0.5 },
  workfare: { label: 'Workfare / PWD', multiplier: 0.5 },
};

export function railFareSGD(distanceKm, concession = 'adult') {
  if (!distanceKm || distanceKm <= 0) return 0;
  const row = TABLE.find(([maxKm]) => distanceKm <= maxKm);
  const base = row ? row[1] : MAX_FARE;
  const mult = CONCESSION[concession]?.multiplier ?? 1;
  return Math.round(base * mult * 100) / 100;
}

/**
 * Rough taxi/ride-hail cost, only ever shown as the "you could just cab it"
 * comparison so the walk-vs-wait trade-off has a price ceiling.
 */
export function taxiFareSGD(distanceKm, { surge = 1 } = {}) {
  if (!distanceKm || distanceKm <= 0) return 0;
  const flagdown = 4.4;
  const perKm = 0.75; // blended metered + booking fee
  return Math.round((flagdown + distanceKm * perKm) * surge * 100) / 100;
}

export function fareNote(concession = 'adult') {
  const label = CONCESSION[concession]?.label || 'Adult (card)';
  const base = 'Charged on total journey distance — transfers within one journey do not restart the fare.';
  return concession === 'adult'
    ? `${label} fare. ${base}`
    : `${label} fare, estimated from the adult card fare. ${base} Concession rates vary by scheme; check your card.`;
}
