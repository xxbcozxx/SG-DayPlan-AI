/**
 * Money and stops.
 *
 * The budget is a constraint, not decoration: stops are chosen to fit inside
 * what is left after the fare, and when nothing fits the app says so instead
 * of quietly suggesting something unaffordable.
 */

import { railFareSGD, taxiFareSGD, fareNote } from '../data/fares.js';
import { PLACES, DWELL_MINUTES, KIND_LABEL } from '../data/places.js';
import { haversine, midpoint } from './geo.js';
import { convert } from '../data/currency.js';

/** Cheapest of the leg midpoints — how far a place is from the journey itself. */
function distanceToRoute(place, journey, origin, destination) {
  const anchors = [origin, destination];
  for (const leg of journey.legs) {
    if (leg.fromPos) anchors.push(leg.fromPos);
    if (leg.toPos) anchors.push(leg.toPos);
    if (leg.fromPos && leg.toPos) anchors.push(midpoint(leg.fromPos, leg.toPos));
  }
  return Math.min(...anchors.map((a) => haversine(a, place)));
}

export function journeyCostSGD(journey, concession = 'adult') {
  if (journey.kind === 'walk') return 0;
  return railFareSGD(journey.railKm, concession);
}

/**
 * Rank stop suggestions along the route.
 *
 * Wet conditions push indoor places up hard; a sunny day lets parks and
 * street neighbourhoods compete. Everything is filtered by remaining budget
 * before it is ever shown.
 */
export function suggestStops({
  journey, origin, destination, conditions, remainingSGD, wet, limit = 3, maxDetourMetres = 900,
}) {
  const uv = conditions?.uvIndex?.value ?? 0;
  const hot = (conditions?.islandTemp ?? 0) >= 32 || uv >= 7;

  const scored = PLACES.map((place) => {
    // The destination is where you are going, not a stop along the way.
    if (haversine(place, destination) < 250 || haversine(place, origin) < 250) return null;

    const metres = distanceToRoute(place, journey, origin, destination);
    if (metres > maxDetourMetres) return null;

    const low = place.spend[0];
    const typical = (place.spend[0] + place.spend[1]) / 2;
    if (remainingSGD != null && low > remainingSGD) return null;

    let score = 100 - metres / 20;
    if (wet) score += place.indoor ? 35 : -45;
    if (hot && !place.indoor && place.kind === 'park') score -= 20;
    if (remainingSGD != null) {
      if (typical <= remainingSGD * 0.5) score += 12;
      else if (typical > remainingSGD) score -= 18;
    }
    if (place.kind === 'transport' || place.kind === 'office' || place.kind === 'health') score -= 60;

    return {
      name: place.name,
      kind: place.kind,
      kindLabel: KIND_LABEL[place.kind] || place.kind,
      indoor: place.indoor,
      lat: place.lat,
      lng: place.lng,
      mrt: place.mrt,
      detourMetres: Math.round(metres),
      dwellMinutes: DWELL_MINUTES[place.kind] || 40,
      spendSGD: place.spend,
      typicalSGD: Math.round(typical * 100) / 100,
      score: Math.round(score * 10) / 10,
    };
  }).filter(Boolean);

  scored.sort((a, b) => b.score - a.score);

  // Fit the shortlist to the wallet as well as the weather. Suggestions are
  // only useful if the whole set is affordable — a list that adds up to more
  // than the budget is just a list of things you cannot do.
  const picked = [];
  const kindCount = new Map();
  let spent = 0;
  for (const s of scored) {
    if (picked.length >= limit) break;
    const n = kindCount.get(s.kind) || 0;
    if (n >= 1) continue; // one of each kind keeps the shortlist varied
    if (remainingSGD != null && spent + s.typicalSGD > remainingSGD) continue;
    kindCount.set(s.kind, n + 1);
    spent += s.typicalSGD;
    picked.push(s);
  }

  // Budget too tight for anything ranked? Fall back to whatever is free.
  if (!picked.length && remainingSGD != null) {
    const free = scored.filter((s) => s.typicalSGD <= Math.max(0, remainingSGD)).slice(0, limit);
    return free;
  }
  return picked;
}

/** Full money picture for the plan, in SGD plus the user's display currency. */
export function buildBudget({ journey, stops, budgetSGD, concession, currency, rates }) {
  const fare = journeyCostSGD(journey, concession);
  const stopsTotal = stops.reduce((s, p) => s + p.typicalSGD, 0);
  const total = fare + stopsTotal;
  const taxiCompare = taxiFareSGD(journey.railKm + journey.walkMetres / 1000);

  const asDisplay = (sgd) => Math.round(convert(sgd, currency, rates) * 100) / 100;

  return {
    currency,
    fareSGD: round2(fare),
    stopsSGD: round2(stopsTotal),
    totalSGD: round2(total),
    budgetSGD: budgetSGD != null ? round2(budgetSGD) : null,
    remainingSGD: budgetSGD != null ? round2(budgetSGD - total) : null,
    withinBudget: budgetSGD == null ? null : total <= budgetSGD,
    taxiCompareSGD: round2(taxiCompare),
    display: {
      fare: asDisplay(fare),
      stops: asDisplay(stopsTotal),
      total: asDisplay(total),
      budget: budgetSGD != null ? asDisplay(budgetSGD) : null,
      remaining: budgetSGD != null ? asDisplay(budgetSGD - total) : null,
      taxiCompare: asDisplay(taxiCompare),
    },
    concession,
    note: fareNote(concession),
  };
}

const round2 = (n) => Math.round(n * 100) / 100;
