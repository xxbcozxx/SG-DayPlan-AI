/**
 * Journey generation.
 *
 * Dijkstra runs over (station, line) states rather than plain stations, so a
 * transfer is an explicit edge that can be charged for. Riding five stops on
 * one line should beat riding two stops and changing twice, and only a
 * state graph expresses that.
 *
 * Alternatives are produced by re-running the search with the previous
 * winner's busiest line banned. That yields genuinely different journeys
 * (a different corridor), not cosmetic variations of the same one.
 */

import { LINES, LINES_AT, STATIONS, STATION_CODES, isUnderground, stationPos } from '../data/rail-network.js';
import { haversine, walkMinutes, walkDistanceMetres, km } from './geo.js';

const TRANSFER_MIN = 3.2;       // platform-to-platform walk at a typical interchange
const ACCESS_WALK_MAX_M = 1300; // beyond this, walking to a station stops being sensible
const MAX_DIRECT_WALK_M = 3200; // beyond this we never propose walking the whole way

/** adjacency: "Station|LINE" -> [{ to, line, minutes, metres }] */
const GRAPH = (() => {
  const g = new Map();
  const add = (key, edge) => {
    if (!g.has(key)) g.set(key, []);
    g.get(key).push(edge);
  };
  for (const [id, line] of Object.entries(LINES)) {
    for (let i = 0; i < line.stations.length - 1; i++) {
      const a = line.stations[i];
      const b = line.stations[i + 1];
      if (a === b) continue;
      const pa = stationPos(a);
      const pb = stationPos(b);
      if (!pa || !pb) continue;
      const metres = haversine(pa, pb) * 1.12; // track is not a straight line
      const minutes = (km(metres) / line.speed) * 60 + 0.55; // + dwell
      add(`${a}|${id}`, { to: b, line: id, minutes, metres });
      add(`${b}|${id}`, { to: a, line: id, minutes, metres });
    }
  }
  return g;
})();

const stationList = Object.keys(STATIONS);

export function nearbyStations(point, limit = 4, maxMetres = ACCESS_WALK_MAX_M) {
  return stationList
    .map((name) => ({ name, metres: haversine(point, stationPos(name)) }))
    .filter((s) => s.metres <= maxMetres)
    .sort((a, b) => a.metres - b.metres)
    .slice(0, limit);
}

/**
 * Widen the search until a station is found.
 *
 * A fixed radius is what turns "Punggol to Sentosa" into a five-hour walk:
 * Siloso Beach is 1.4 km from HarbourFront, just outside a 1.3 km cutoff, so
 * the rail search returns nothing and walking is all that is left. Places that
 * are genuinely far from a station still deserve a train — the long access
 * walk is priced into the journey and loses on its own merits if it is silly.
 */
const ACCESS_TIERS = [ACCESS_WALK_MAX_M, 2600, 5200];

function accessStations(point, limit = 4) {
  for (const radius of ACCESS_TIERS) {
    const found = nearbyStations(point, limit, radius);
    if (found.length) return found;
  }
  return [];
}

function priorityPop(queue) {
  let bestIdx = 0;
  for (let i = 1; i < queue.length; i++) if (queue[i].cost < queue[bestIdx].cost) bestIdx = i;
  return queue.splice(bestIdx, 1)[0];
}

/**
 * Cheapest rail path between two sets of stations, in minutes of in-system time
 * (wait + ride + transfers). Access/egress walking is added by the caller.
 */
function searchRail(accessSet, egressSet, banned = new Set()) {
  const dist = new Map();
  const prev = new Map();
  const queue = [];

  for (const [name, accessCost] of accessSet) {
    for (const lineId of LINES_AT[name] || []) {
      if (banned.has(lineId)) continue;
      const key = `${name}|${lineId}`;
      const cost = accessCost + LINES[lineId].headway / 2;
      if (cost < (dist.get(key) ?? Infinity)) {
        dist.set(key, cost);
        prev.set(key, null);
        queue.push({ key, cost });
      }
    }
  }

  let best = null;
  const settled = new Set();

  while (queue.length) {
    const node = priorityPop(queue);
    if (settled.has(node.key)) continue;
    settled.add(node.key);
    if (node.cost > (dist.get(node.key) ?? Infinity)) continue;

    const [station, lineId] = node.key.split('|');

    if (egressSet.has(station)) {
      const total = node.cost + egressSet.get(station);
      if (!best || total < best.total) best = { total, key: node.key };
    }
    if (best && node.cost > best.total) break;

    // stay on the line
    for (const edge of GRAPH.get(node.key) || []) {
      if (banned.has(edge.line)) continue;
      const nk = `${edge.to}|${edge.line}`;
      const nc = node.cost + edge.minutes;
      if (nc < (dist.get(nk) ?? Infinity)) {
        dist.set(nk, nc);
        prev.set(nk, { from: node.key, edge });
        queue.push({ key: nk, cost: nc });
      }
    }
    // change lines here
    for (const otherLine of LINES_AT[station] || []) {
      if (otherLine === lineId || banned.has(otherLine)) continue;
      const nk = `${station}|${otherLine}`;
      const nc = node.cost + TRANSFER_MIN + LINES[otherLine].headway / 2;
      if (nc < (dist.get(nk) ?? Infinity)) {
        dist.set(nk, nc);
        prev.set(nk, { from: node.key, edge: { to: station, line: otherLine, transfer: true, minutes: TRANSFER_MIN + LINES[otherLine].headway / 2 } });
        queue.push({ key: nk, cost: nc });
      }
    }
  }

  if (!best) return null;

  // walk the chain back to the boarding state
  const chain = [];
  let cursor = best.key;
  while (cursor) {
    const step = prev.get(cursor);
    if (!step) break;
    chain.unshift({ node: cursor, ...step });
    cursor = step.from;
  }
  const boardKey = chain.length ? chain[0].from : best.key;
  return {
    boardStation: boardKey.split('|')[0],
    alightStation: best.key.split('|')[0],
    inSystemMinutes: best.total - (egressSet.get(best.key.split('|')[0]) || 0),
    chain,
  };
}

/** Turn the raw chain into human-sized ride/transfer legs. */
function chainToRideLegs(result) {
  const legs = [];
  let current = null;
  let station = result.boardStation;
  let lineId = null;

  const firstEdge = result.chain.find((c) => !c.edge.transfer);
  lineId = firstEdge ? firstEdge.edge.line : (LINES_AT[station] || [])[0];

  const startLeg = (line, from) => ({
    mode: 'rail', line, lineName: LINES[line].name, lineShort: LINES[line].short,
    color: LINES[line].color, from, to: from, stops: 0, minutes: LINES[line].headway / 2,
    waitMinutes: LINES[line].headway / 2, path: [from],
  });

  current = startLeg(lineId, station);

  for (const step of result.chain) {
    if (step.edge.transfer) {
      if (current.stops > 0) legs.push(current);
      legs.push({
        mode: 'transfer', at: step.edge.to, minutes: TRANSFER_MIN,
        fromLine: current.line, toLine: step.edge.line,
      });
      current = startLeg(step.edge.line, step.edge.to);
    } else {
      current.to = step.edge.to;
      current.stops += 1;
      current.minutes += step.edge.minutes;
      current.path.push(step.edge.to);
    }
  }
  if (current.stops > 0) legs.push(current);
  return legs;
}

function walkLeg(from, to, fromName, toName, kind = 'walk') {
  const metres = walkDistanceMetres(from, to);
  return {
    mode: kind,
    from: fromName, to: toName,
    fromPos: from, toPos: to,
    metres: Math.round(metres),
    minutes: walkMinutes(haversine(from, to)),
    path: [from, to],
  };
}

function assemble(id, kind, legs, meta = {}) {
  const minutes = legs.reduce((s, l) => s + (l.minutes || 0), 0);
  const walkM = legs.filter((l) => l.mode === 'walk').reduce((s, l) => s + l.metres, 0);
  const railKm = legs
    .filter((l) => l.mode === 'rail')
    .reduce((s, l) => {
      let d = 0;
      for (let i = 0; i < l.path.length - 1; i++) d += haversine(stationPos(l.path[i]), stationPos(l.path[i + 1])) * 1.12;
      return s + d;
    }, 0) / 1000;
  return {
    id, kind, legs,
    minutes: Math.round(minutes * 10) / 10,
    walkMetres: Math.round(walkM),
    walkMinutes: Math.round(legs.filter((l) => l.mode === 'walk').reduce((s, l) => s + l.minutes, 0) * 10) / 10,
    railKm: Math.round(railKm * 100) / 100,
    transfers: legs.filter((l) => l.mode === 'transfer').length,
    lines: [...new Set(legs.filter((l) => l.mode === 'rail').map((l) => l.line))],
    ...meta,
  };
}

/**
 * Build every plausible journey between two points.
 * Returns candidates unsorted — scoring happens in the exposure model.
 */
export function buildCandidates(origin, destination) {
  const candidates = [];
  const directMetres = walkDistanceMetres(origin, destination);

  // 1. Walk the whole way, when that is a real option.
  if (directMetres <= MAX_DIRECT_WALK_M) {
    candidates.push(
      assemble('walk-direct', 'walk', [walkLeg(origin, destination, origin.name, destination.name)], {
        label: 'Walk the whole way',
      })
    );
  }

  // 2. Rail journeys. Try several boarding/alighting stations so the search can
  //    trade a longer walk for a much shorter ride.
  const access = accessStations(origin, 4);
  const egress = accessStations(destination, 4);

  if (access.length && egress.length) {
    const accessSet = new Map(access.map((s) => [s.name, walkMinutes(s.metres)]));
    const egressSet = new Map(egress.map((s) => [s.name, walkMinutes(s.metres)]));

    const bannedSets = [new Set()];
    const seen = new Set();

    for (let round = 0; round < 4; round++) {
      const banned = bannedSets[round];
      if (!banned) break;
      const found = searchRail(accessSet, egressSet, banned);
      if (!found) continue;
      if (found.boardStation === found.alightStation) continue;

      const rideLegs = chainToRideLegs(found);
      if (!rideLegs.length) continue;

      const boardPos = stationPos(found.boardStation);
      const alightPos = stationPos(found.alightStation);
      const accessMetres = haversine(origin, boardPos);
      const egressMetres = haversine(destination, alightPos);

      const legs = [];
      if (accessMetres > 90) legs.push(walkLeg(origin, boardPos, origin.name, `${found.boardStation} station`));
      legs.push(...rideLegs);
      if (egressMetres > 90) legs.push(walkLeg(alightPos, destination, `${found.alightStation} station`, destination.name));

      const signature = rideLegs.filter((l) => l.mode === 'rail').map((l) => `${l.line}:${l.from}>${l.to}`).join('|');
      if (seen.has(signature)) {
        bannedSets.push(new Set([...banned, ...pickBanCandidate(rideLegs, banned)]));
        continue;
      }
      seen.add(signature);

      const lineNames = [...new Set(rideLegs.filter((l) => l.mode === 'rail').map((l) => LINES[l.line].short))];
      candidates.push(
        assemble(`rail-${round}`, 'transit', legs, {
          label: lineNames.join(' → '),
          boardStation: found.boardStation,
          alightStation: found.alightStation,
          boardCodes: STATION_CODES[found.boardStation] || [],
          alightCodes: STATION_CODES[found.alightStation] || [],
        })
      );

      bannedSets.push(new Set([...banned, ...pickBanCandidate(rideLegs, banned)]));
    }
  }

  // 3. Nothing on rails: walking is the only honest answer left. Say so
  //    plainly rather than presenting a three-hour trudge as a plan.
  if (!candidates.length) {
    const walk = assemble('walk-fallback', 'walk', [walkLeg(origin, destination, origin.name, destination.name)], {
      label: 'Walk — no rail connection between these points',
      noTransitFound: true,
    });
    candidates.push(walk);
  }

  return candidates;
}

/** Ban the line the winning journey leaned on most, to force a new corridor. */
function pickBanCandidate(rideLegs, alreadyBanned) {
  const byLine = new Map();
  for (const leg of rideLegs) {
    if (leg.mode !== 'rail') continue;
    byLine.set(leg.line, (byLine.get(leg.line) || 0) + leg.minutes);
  }
  const ranked = [...byLine.entries()].sort((a, b) => b[1] - a[1]).map(([l]) => l).filter((l) => !alreadyBanned.has(l));
  return ranked.slice(0, 1);
}

export { MAX_DIRECT_WALK_M, ACCESS_WALK_MAX_M, isUnderground };
