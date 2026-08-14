/**
 * How much of a journey is actually spent out in the weather.
 *
 * Total travel time is the wrong thing to optimise in Singapore. A 40-minute
 * journey that is 4 minutes of open pavement and 36 minutes of underground
 * train beats a 30-minute journey that is 18 minutes of walking in a
 * thunderstorm. This module produces the exposure number that makes that
 * comparison possible.
 *
 * Sheltering assumptions are deliberately conservative: the covered-linkway
 * network is extensive but not universal, so a walk is never treated as
 * fully protected.
 */

import { midpoint, haversine } from './geo.js';
import { forecastAtPoint, psiAtPoint, tempAtPoint } from './weather.js';
import { isUnderground } from '../data/rail-network.js';
import { PLACES } from '../data/places.js';

const BASE_SHELTER = 0.3;      // covered walkways, HDB void decks, five-foot ways
const UNDERGROUND_BONUS = 0.25; // one end of the walk is a station concourse
const INDOOR_BONUS = 0.2;       // one end is a mall or similar
const MAX_SHELTER = 0.85;

function shelterFraction(leg) {
  let s = BASE_SHELTER;
  const endpoints = [leg.fromPos, leg.toPos].filter(Boolean);
  const names = [leg.from, leg.to].filter(Boolean);

  if (names.some((n) => /station$/i.test(n) && isUnderground(n.replace(/\s*station$/i, '')))) {
    s += UNDERGROUND_BONUS;
  }
  for (const pt of endpoints) {
    const indoorNear = PLACES.some((p) => p.indoor && haversine(pt, p) < 160);
    if (indoorNear) {
      s += INDOOR_BONUS;
      break;
    }
  }
  return Math.min(MAX_SHELTER, s);
}

function heatFactor(uvValue, tempC) {
  let f = 0.05;
  if (uvValue >= 8) f = 0.5;
  else if (uvValue >= 6) f = 0.35;
  else if (uvValue >= 3) f = 0.2;
  if (tempC >= 33) f += 0.25;
  else if (tempC >= 31) f += 0.15;
  return Math.min(0.8, f);
}

function airFactor(psiValue) {
  if (psiValue == null) return 0;
  if (psiValue > 200) return 0.8;
  if (psiValue > 100) return 0.4;
  if (psiValue > 55) return 0.15;
  return 0;
}

/**
 * Annotates a candidate journey with exposure and a comfort cost.
 * Mutates nothing — returns a new scored object.
 */
export function score(candidate, conditions, opts = {}) {
  const uvValue = conditions.uvIndex?.value ?? 0;
  let rainExposure = 0;
  let heatBurden = 0;
  let airBurden = 0;
  let exposedMinutes = 0;
  let wettestLeg = null;

  const legs = candidate.legs.map((leg) => {
    if (leg.mode !== 'walk') {
      return { ...leg, exposedMinutes: 0, shelter: 1, weather: null };
    }
    const mid = midpoint(leg.fromPos, leg.toPos);
    const fc = forecastAtPoint(conditions, mid);
    const psiHere = psiAtPoint(conditions, mid);
    const tempHere = tempAtPoint(conditions, mid) ?? 30;

    const shelter = shelterFraction(leg);
    const exposed = leg.minutes * (1 - shelter);

    const legRain = exposed * fc.probability;
    const legHeat = exposed * heatFactor(uvValue, tempHere);
    const legAir = exposed * airFactor(psiHere?.psi);

    rainExposure += legRain;
    heatBurden += legHeat;
    airBurden += legAir;
    exposedMinutes += exposed;

    if (!wettestLeg || legRain > wettestLeg.legRain) {
      wettestLeg = { legRain, area: fc.area, text: fc.text, probability: fc.probability, minutes: leg.minutes };
    }

    return {
      ...leg,
      shelter: Math.round(shelter * 100) / 100,
      exposedMinutes: Math.round(exposed * 10) / 10,
      weather: {
        area: fc.area, text: fc.text, probability: fc.probability,
        gaugeNote: fc.gaugeNote, tempC: tempHere ? Math.round(tempHere * 10) / 10 : null,
        psi: psiHere?.psi ?? null,
      },
    };
  });

  const transferPenalty = candidate.transfers * 0.4;
  const comfortCost =
    candidate.minutes + 1.8 * rainExposure + 0.9 * heatBurden + 0.8 * airBurden + transferPenalty;

  return {
    ...candidate,
    legs,
    exposedMinutes: Math.round(exposedMinutes * 10) / 10,
    rainExposure: Math.round(rainExposure * 10) / 10,
    heatBurden: Math.round(heatBurden * 10) / 10,
    airBurden: Math.round(airBurden * 10) / 10,
    comfortCost: Math.round(comfortCost * 10) / 10,
    wettestLeg,
    ...opts,
  };
}

/** One-line reason a journey is or is not comfortable, for the UI. */
export function exposureSummary(scored) {
  if (scored.exposedMinutes < 1) return 'Almost entirely under cover';
  const wet = scored.rainExposure;
  if (wet < 1) return `${Math.round(scored.exposedMinutes)} min in the open, low rain risk`;
  if (wet < 4) return `${Math.round(scored.exposedMinutes)} min in the open, some rain risk`;
  return `${Math.round(scored.exposedMinutes)} min in the open with rain likely`;
}
