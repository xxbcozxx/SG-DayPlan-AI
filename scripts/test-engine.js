/**
 * Engine checks. Run with: node scripts/test-engine.js
 *
 * The important one is the detour guard, tested against synthetic weather so
 * it can be proven in dry season: the "10-minute walk becomes a 45-minute
 * detour" case must be rejected, every time, regardless of how wet it is.
 */

import { judge, judgeWait, allowanceFor } from '../src/engine/guard.js';
import { buildCandidates } from '../src/engine/router.js';
import { score } from '../src/engine/exposure.js';
import { railFareSGD } from '../src/data/fares.js';
import { resolvePlace } from '../src/engine/resolve.js';

let pass = 0;
let fail = 0;

function check(name, condition, detail = '') {
  if (condition) {
    pass++;
    console.log(`  ok    ${name}`);
  } else {
    fail++;
    console.log(`  FAIL  ${name} ${detail}`);
  }
}

const J = (minutes, rainExposure, exposedMinutes = rainExposure * 1.6) => ({
  minutes, rainExposure, exposedMinutes,
  comfortCost: minutes + 1.8 * rainExposure,
});

console.log('\n— Detour guard —');

// The scenario from the brief: a 10-minute walk must never become a 45-minute detour.
{
  const base = J(10, 5);
  const absurd = J(45, 0);
  const v = judge(base, absurd, { absCap: 20 });
  check('10 min walk -> 45 min detour is rejected', !v.accepted, JSON.stringify(v));
  check('   ...with a proportionality reason', /out of proportion/.test(v.reason), v.reason);
  check('   ...allowance on a 10 min trip is 6 min', allowanceFor(10, 20) === 6, String(allowanceFor(10, 20)));
}

// A proportionate, genuinely drier alternative should be accepted.
{
  const base = J(10, 5);
  const good = J(15, 1);
  const v = judge(base, good, { absCap: 20 });
  check('10 min -> 15 min saving 4 min of rain is accepted', v.accepted, v.reason);
}

// Same extra minutes, but barely drier: rejected on the exchange rate.
{
  const base = J(10, 5);
  const marginal = J(16, 4.2);
  const v = judge(base, marginal, { absCap: 20 });
  check('barely-drier alternative is rejected', !v.accepted, v.reason);
}

// Long journeys get a bigger allowance, but never more than the cap.
{
  check('60 min trip allowance is capped at 20', allowanceFor(60, 20) === 20);
  check('40 min trip allowance is 20', allowanceFor(40, 20) === 20);
  check('24 min trip allowance is 12', allowanceFor(24, 20) === 12);
  const v = judge(J(60, 12), J(85, 2), { absCap: 20 });
  check('60 -> 85 min exceeds the 20 min cap and is rejected', !v.accepted, v.reason);
  const w = judge(J(60, 12), J(75, 2), { absCap: 20 });
  check('60 -> 75 min within cap, big rain saving, accepted', w.accepted, w.reason);
}

// Faster and drier is always fine.
{
  const v = judge(J(30, 8), J(28, 3), { absCap: 20 });
  check('faster and drier is accepted', v.accepted, v.reason);
}

// Waiting gets its own, longer leash — but must clear most of the exposure.
{
  const a = judgeWait(J(12, 8), 20, 2);
  check('waiting 20 min to clear 6 min of rain is accepted', a.accepted, a.reason);
  const b = judgeWait(J(12, 8), 25, 6);
  check('waiting that leaves most exposure is rejected', !b.accepted, b.reason);
  const c = judgeWait(J(12, 4), 40, 1);
  check('40 min wait for 3 min saved is rejected', !c.accepted, c.reason);
  const d = judgeWait(J(12, 8), 38, 2);
  check('38 min wait for 6 min saved is rejected', !d.accepted, d.reason);
}

console.log('\n— Fares —');
check('3 km ride is $1.19', railFareSGD(3) === 1.19, String(railFareSGD(3)));
check('12 km ride is $1.85', railFareSGD(12) === 1.85, String(railFareSGD(12)));
check('40 km ride hits the cap', railFareSGD(40) === 2.69, String(railFareSGD(40)));
check('student fare is discounted', railFareSGD(12, 'student') < railFareSGD(12));
check('zero distance is free', railFareSGD(0) === 0);

console.log('\n— Routing —');
{
  const origin = { lat: 1.2841, lng: 103.8515, name: 'Raffles Place' };
  const dest = { lat: 1.3545, lng: 103.9454, name: 'Tampines' };
  const candidates = buildCandidates(origin, dest);
  check('produces more than one candidate', candidates.length > 1, `got ${candidates.length}`);
  check('candidates are distinct corridors',
    new Set(candidates.map((c) => c.lines.join('+'))).size === candidates.length,
    candidates.map((c) => c.lines.join('+')).join(' | '));
  check('no candidate walks the whole 12 km', !candidates.some((c) => c.kind === 'walk'));
  const fastest = candidates.sort((a, b) => a.minutes - b.minutes)[0];
  check('Raffles Place to Tampines is 25-60 min', fastest.minutes > 25 && fastest.minutes < 60, `${fastest.minutes} min`);
}
{
  const a = { lat: 1.2841, lng: 103.8515, name: 'Raffles Place' };
  const b = { lat: 1.2868, lng: 103.8545, name: 'Merlion Park' };
  const candidates = buildCandidates(a, b);
  check('short hop offers a direct walk', candidates.some((c) => c.kind === 'walk'));
  const walk = candidates.find((c) => c.kind === 'walk');
  check('   ...and it is a few minutes, not an hour', walk.minutes < 12, `${walk.minutes} min`);
}

console.log('\n— Rain scenario (synthetic weather) —');
{
  // Force a thunderstorm over the whole island so exposure is real.
  const conditions = {
    areas: [{ name: 'City', label_location: { latitude: 1.29, longitude: 103.85 } }],
    forecastByArea: new Map([['City', 'Thundery Showers']]),
    gauges: { points: [{ id: 'S1', name: 'Test', lat: 1.29, lng: 103.85, value: 2.4 }] },
    temps: { points: [] }, humids: { points: [] }, winds: { points: [] },
    psiRegions: [], psiReadings: null,
    uvIndex: { value: 2 }, islandTemp: 28, wetAreas: ['City'],
    dayRecord: null, validPeriod: null,
  };

  const a = { lat: 1.2841, lng: 103.8515, name: 'Raffles Place' };
  const b = { lat: 1.2868, lng: 103.8545, name: 'Merlion Park' };
  const scored = buildCandidates(a, b).map((c) => score(c, conditions));
  const base = scored.sort((x, y) => x.minutes - y.minutes)[0];

  check('a short walk in a storm registers exposure', base.rainExposure > 0.5, `${base.rainExposure} min`);

  const verdicts = scored.slice(1).map((c) => judge(base, c, { absCap: 20 }));
  const bad = scored.slice(1).filter((c, i) => verdicts[i].accepted && c.minutes - base.minutes > 6);
  check('no accepted alternative adds more than the 6 min allowance', bad.length === 0,
    bad.map((c) => `${c.label} +${(c.minutes - base.minutes).toFixed(1)}`).join(', '));

  console.log(`        baseline: ${base.minutes} min, ${base.rainExposure} min wet`);
  for (let i = 0; i < verdicts.length; i++) {
    console.log(`        ${scored[i + 1].label}: ${scored[i + 1].minutes} min -> ${verdicts[i].accepted ? 'ACCEPT' : 'reject'} (${verdicts[i].reason})`);
  }
}

console.log('\n— Place resolution —');
{
  const jewel = await resolvePlace('Jewel');
  check('"Jewel" resolves to Jewel Changi Airport', /Jewel/.test(jewel.name), jewel.name);
  const station = await resolvePlace('NS24');
  check('station code NS24 resolves to Dhoby Ghaut', /Dhoby Ghaut/.test(station.name), station.name);
  const coords = await resolvePlace('1.3000,103.8500');
  check('coordinates resolve directly', coords.source === 'coordinates', coords.source);

  let threw = false;
  try { await resolvePlace(''); } catch { threw = true; }
  check('empty input throws a clear error', threw);

  threw = false;
  try { await resolvePlace('1.3,120.5'); } catch { threw = true; }
  check('coordinates outside Singapore are refused', threw);
}

console.log('\n— Station codes —');
{
  const { STATION_CODES } = await import('../src/data/rail-network.js');
  // The network reserves unused numbers; codes must reflect that, not list order.
  check('Dhoby Ghaut is NS24 / NE6 / CC1',
    ['NS24', 'NE6', 'CC1'].every((c) => STATION_CODES['Dhoby Ghaut'].includes(c)),
    STATION_CODES['Dhoby Ghaut'].join('/'));
  check('Raffles Place is NS26 / EW14',
    ['NS26', 'EW14'].every((c) => STATION_CODES['Raffles Place'].includes(c)),
    STATION_CODES['Raffles Place'].join('/'));
  check('Botanic Gardens is CC19 / DT9 (CC18 is unused)',
    ['CC19', 'DT9'].every((c) => STATION_CODES['Botanic Gardens'].includes(c)),
    STATION_CODES['Botanic Gardens'].join('/'));
  check('Outram Park is EW16 / NE3 / TE17 (NE2 unused)',
    ['EW16', 'NE3', 'TE17'].every((c) => STATION_CODES['Outram Park'].includes(c)),
    STATION_CODES['Outram Park'].join('/'));
  check('Kranji is NS7 (NS6 is unused)', STATION_CODES['Kranji'].includes('NS7'), STATION_CODES['Kranji'].join('/'));
  check('Sengkang uses the STC interchange code', STATION_CODES['Sengkang'].includes('STC'), STATION_CODES['Sengkang'].join('/'));
  check('Punggol uses the PTC interchange code', STATION_CODES['Punggol'].includes('PTC'), STATION_CODES['Punggol'].join('/'));
}

console.log(`\n${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
