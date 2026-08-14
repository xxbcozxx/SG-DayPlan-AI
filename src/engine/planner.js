/**
 * The orchestrator.
 *
 * Order of operations matters: every number is computed here, deterministically,
 * before any language model is involved. The model writes the brief from these
 * numbers; it never decides the route, the fare, or whether a detour is
 * acceptable.
 */

import { resolvePlace, nearestShelter } from './resolve.js';
import { buildCandidates } from './router.js';
import { score, exposureSummary } from './exposure.js';
import { judge, judgeWait, allowanceFor, GUARD_RULES } from './guard.js';
import { collectConditions, describe, clearingOutlook, forecastAtPoint } from './weather.js';
import { suggestStops, buildBudget, journeyCostSGD } from './budget.js';
import { stationPos, LINES, STATION_CODES } from '../data/rail-network.js';
import { haversine, midpoint } from './geo.js';
import { convert } from '../data/currency.js';
import { config } from '../config.js';
import * as mas from '../providers/mas.js';
import * as lta from '../providers/lta.js';
import { settle } from '../http.js';

/** Leg geometry as [[lat,lng], ...] so the map can draw it directly. */
function geometryFor(leg) {
  if (leg.mode === 'walk') return [leg.fromPos, leg.toPos].map((p) => [p.lat, p.lng]);
  if (leg.mode === 'rail') {
    return (leg.path || []).map((name) => {
      const p = stationPos(name);
      return p ? [p.lat, p.lng] : null;
    }).filter(Boolean);
  }
  return [];
}

function describeLeg(leg) {
  if (leg.mode === 'walk') {
    return `Walk ${Math.round(leg.minutes)} min (${leg.metres} m) — ${leg.from} to ${leg.to}`;
  }
  if (leg.mode === 'rail') {
    return `${LINES[leg.line].short} ${leg.from} → ${leg.to}, ${leg.stops} stop${leg.stops === 1 ? '' : 's'}`;
  }
  if (leg.mode === 'transfer') {
    return `Change at ${leg.at} (${LINES[leg.fromLine].short} → ${LINES[leg.toLine].short})`;
  }
  return leg.mode;
}

function presentJourney(j) {
  return {
    id: j.id,
    kind: j.kind,
    label: j.label,
    minutes: Math.round(j.minutes),
    minutesExact: j.minutes,
    walkMinutes: j.walkMinutes,
    walkMetres: j.walkMetres,
    railKm: j.railKm,
    transfers: j.transfers,
    lines: j.lines.map((l) => ({ id: l, short: LINES[l].short, name: LINES[l].name, color: LINES[l].color })),
    exposedMinutes: j.exposedMinutes,
    rainExposure: j.rainExposure,
    heatBurden: j.heatBurden,
    comfortCost: j.comfortCost,
    exposureNote: exposureSummary(j),
    boardStation: j.boardStation || null,
    alightStation: j.alightStation || null,
    boardCodes: j.boardCodes || [],
    alightCodes: j.alightCodes || [],
    wettestLeg: j.wettestLeg,
    legs: j.legs.map((leg) => ({
      mode: leg.mode,
      text: describeLeg(leg),
      minutes: Math.round((leg.minutes || 0) * 10) / 10,
      metres: leg.metres ?? null,
      from: leg.from ?? leg.at ?? null,
      to: leg.to ?? leg.at ?? null,
      line: leg.line ?? null,
      lineShort: leg.line ? LINES[leg.line].short : null,
      color: leg.line ? LINES[leg.line].color : null,
      stops: leg.stops ?? null,
      shelter: leg.shelter ?? null,
      exposedMinutes: leg.exposedMinutes ?? 0,
      weather: leg.weather ?? null,
      geometry: geometryFor(leg),
    })),
  };
}

export async function buildPlan(input) {
  const {
    origin: originQuery,
    destination: destinationQuery,
    budget = null,
    currency = 'SGD',
    concession = 'adult',
    priority = 'balanced', // 'fastest' | 'balanced' | 'driest'
  } = input;

  const warnings = [];

  // 1. Where are we going?
  const [origin, destination] = await Promise.all([
    resolvePlace(originQuery, 'starting point'),
    resolvePlace(destinationQuery, 'destination'),
  ]);

  const straightLine = haversine(origin, destination);
  if (straightLine < 120) {
    warnings.push('Start and destination are almost the same place.');
  }

  // 2. Conditions and money, in parallel.
  const [conditions, rateInfo] = await Promise.all([collectConditions(), mas.rates()]);

  // 3. Every plausible way to make the trip.
  const candidates = buildCandidates(origin, destination).map((c) => score(c, conditions));
  if (!candidates.length) throw new Error('No route could be built between those points.');

  // 4. Baseline = what a normal router would hand you: the fastest option.
  const byTime = [...candidates].sort((a, b) => a.minutes - b.minutes);
  const baseline = byTime[0];

  // 5. Judge every other option against it. The guard decides what may be
  //    recommended; rejected options are kept, with their reason.
  const absCap = config.tuning.detourAbsCapMin;
  const evaluated = candidates
    .filter((c) => c.id !== baseline.id)
    .map((c) => ({ journey: c, verdict: judge(baseline, c, { absCap }) }));

  const accepted = evaluated.filter((e) => e.verdict.accepted);
  const rejected = evaluated.filter((e) => !e.verdict.accepted);

  // 6. Pick the recommendation.
  let recommended = baseline;
  let recommendedReason = 'Fastest option, and nothing drier is worth the extra time.';

  const rank = (j) =>
    priority === 'fastest' ? j.minutes
    : priority === 'driest' ? j.rainExposure * 4 + j.minutes * 0.5
    : j.comfortCost;

  const contenders = [{ journey: baseline, verdict: null }, ...accepted];
  contenders.sort((a, b) => rank(a.journey) - rank(b.journey));
  const winner = contenders[0];
  if (winner.journey.id !== baseline.id) {
    recommended = winner.journey;
    recommendedReason = winner.verdict.reason;
  } else if (baseline.rainExposure < 1) {
    recommendedReason = 'Fastest option, and it barely leaves cover.';
  }

  // 7. Would waiting beat moving? Only asked when the route is actually wet.
  let waitOption = null;
  const routeMid = midpoint(origin, destination);
  const outlook = clearingOutlook(conditions, routeMid);
  if (recommended.rainExposure >= 3) {
    const validEnd = conditions.validPeriod?.end ? new Date(conditions.validPeriod.end).getTime() : null;
    const untilNowcastEnds = validEnd ? Math.round((validEnd - Date.now()) / 60000) : 30;
    const waitMinutes = Math.max(15, Math.min(40, untilNowcastEnds));
    const residual = Math.round(recommended.rainExposure * 0.25 * 10) / 10;
    const verdict = judgeWait(recommended, waitMinutes, residual);
    const shelter = nearestShelter(origin) || nearestShelter(routeMid);
    waitOption = {
      waitMinutes,
      residualExposure: residual,
      verdict,
      shelter: shelter
        ? { name: shelter.place.name, metres: shelter.metres, kind: shelter.place.kind, lat: shelter.place.lat, lng: shelter.place.lng, spendSGD: shelter.place.spend }
        : null,
      outlook,
    };
  }

  // 8. Stops that fit the weather and the wallet.
  const fareSGD = journeyCostSGD(recommended, concession);
  const budgetSGD = budget == null || budget === '' ? null : toSGD(Number(budget), currency, rateInfo.rates);
  const remainingForStops = budgetSGD == null ? null : Math.max(0, budgetSGD - fareSGD);
  const wet = recommended.rainExposure >= 2 || conditions.wetAreas.length > 8;

  // Leave headroom rather than spending the budget to the last dollar — a plan
  // that leaves nothing for a drink on the way is not a plan anyone follows.
  const stops = suggestStops({
    journey: recommended, origin, destination, conditions,
    remainingSGD: remainingForStops == null ? null : remainingForStops * 0.8,
    wet, limit: 3,
  });

  const money = buildBudget({
    journey: recommended, stops, budgetSGD, concession,
    currency, rates: rateInfo.rates,
  });

  if (budgetSGD != null && money.withinBudget === false) {
    warnings.push('The suggested stops go over your budget — drop one, or pick the hawker option.');
  }

  // Honesty check. Rail covers most of the island, but not the reservoirs, the
  // offshore islands or the far end of Sentosa. When walking is all that is
  // left, say so instead of quietly presenting an hours-long trudge.
  if (recommended.kind === 'walk' && recommended.walkMinutes > 45) {
    warnings.push(
      `No rail connection links these two points, so this is a ${Math.round(recommended.walkMinutes)} minute walk. ` +
      `A bus or a taxi (about ${money.display.taxiCompare} ${currency}) will almost certainly be the better call.`
    );
  } else if (recommended.walkMinutes > 30) {
    warnings.push(`This route involves ${Math.round(recommended.walkMinutes)} minutes on foot — worth checking a bus for part of it.`);
  }

  // 9. Live transport intelligence, when a DataMall key exists.
  let liveTransport = { available: lta.hasKey(), alerts: null, note: null };
  if (lta.hasKey()) {
    const alerts = await settle('train-alerts', lta.trainServiceAlerts());
    if (alerts.ok) {
      const status = lta.affectedLines(alerts.data);
      const usedLines = recommended.lines.map((l) => LINES[l].short);
      liveTransport = {
        available: true,
        disrupted: status.disrupted,
        lines: status.lines,
        message: status.message,
        affectsRoute: status.disrupted && status.lines.some((l) => usedLines.some((u) => u.startsWith(l))),
      };
      if (liveTransport.affectsRoute) {
        warnings.push(`LTA reports a disruption on a line this route uses: ${status.message}`);
      }
    } else {
      liveTransport.note = /\b401\b/.test(alerts.error || '')
        ? 'LTA DataMall rejected the AccountKey (HTTP 401) — live train alerts are unavailable. Routing is unaffected.'
        : `LTA DataMall unavailable (${alerts.error}). Routing is unaffected.`;
    }
  } else {
    liveTransport.note = 'Set LTA_ACCOUNT_KEY for live train alerts and bus arrivals.';
  }

  const originWeather = forecastAtPoint(conditions, origin);
  const destWeather = forecastAtPoint(conditions, destination);

  return {
    generatedAt: new Date().toISOString(),
    input: { origin: originQuery, destination: destinationQuery, budget, currency, concession, priority },
    origin: { ...origin, weather: originWeather },
    destination: { ...destination, weather: destWeather },
    straightLineMetres: Math.round(straightLine),

    conditions: {
      summary: describe(conditions),
      fetchedAt: conditions.fetchedAt,
      validPeriod: conditions.validPeriod,
      tempC: conditions.islandTemp != null ? Math.round(conditions.islandTemp * 10) / 10 : null,
      humidity: conditions.islandHumidity != null ? Math.round(conditions.islandHumidity) : null,
      windKmh: conditions.islandWind != null ? Math.round(conditions.islandWind * 1.852) : null,
      uv: conditions.uvIndex,
      wetAreas: conditions.wetAreas,
      outlook,
      sources: Object.fromEntries(
        Object.entries(conditions.sources).map(([k, v]) => [k, v.ok ? 'ok' : `failed: ${v.error}`])
      ),
    },

    recommended: { ...presentJourney(recommended), why: recommendedReason },
    baselineId: baseline.id,
    alternatives: accepted
      .filter((a) => a.journey.id !== recommended.id)
      .map((a) => ({ ...presentJourney(a.journey), verdict: a.verdict })),
    rejected: rejected.map((r) => ({
      id: r.journey.id,
      label: r.journey.label,
      minutes: Math.round(r.journey.minutes),
      rainExposure: r.journey.rainExposure,
      verdict: r.verdict,
    })),
    guard: {
      rules: GUARD_RULES,
      absoluteCapMinutes: absCap,
      allowanceMinutes: Math.round(allowanceFor(baseline.minutes, absCap) * 10) / 10,
      baselineMinutes: Math.round(baseline.minutes),
      explanation:
        `A weather detour on this trip may add at most ${Math.round(allowanceFor(baseline.minutes, absCap))} minutes ` +
        `(the larger of 6 minutes or half the ${Math.round(baseline.minutes)}-minute journey, capped at ${absCap}). ` +
        `It must also cut at least 3 minutes of wet walking, and never spend more than 2.5 minutes of travel per minute of rain avoided.`,
    },

    waitOption,
    stops,
    money,
    rates: { live: rateInfo.live, asOf: rateInfo.asOf, note: rateInfo.note },
    liveTransport,
    warnings,
    stationCodes: {
      board: recommended.boardStation ? STATION_CODES[recommended.boardStation] || [] : [],
      alight: recommended.alightStation ? STATION_CODES[recommended.alightStation] || [] : [],
    },
  };
}

function toSGD(amount, currency, rates) {
  if (!Number.isFinite(amount)) return null;
  if (currency === 'SGD') return amount;
  const perSGD = rates?.[currency];
  if (!perSGD) return amount;
  return amount / perSGD;
}

export { convert };
