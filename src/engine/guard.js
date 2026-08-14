/**
 * The detour guard.
 *
 * This is the rule that stops the app doing the thing every weather-aware
 * router does badly: turning a ten-minute walk into a forty-five-minute
 * detour because there is a cloud overhead. A detour has to be proportionate
 * to the trip it is replacing AND proportionate to the discomfort it removes.
 *
 * Three independent tests, all of which must pass:
 *
 *   1. PROPORTION — extra time may not exceed max(6 min, 50% of the direct
 *      journey), and never more than the absolute cap (20 min by default).
 *      A 10-minute walk therefore gets at most 6 extra minutes. A 45-minute
 *      detour is rejected before anything else is even considered.
 *
 *   2. WORTH IT — the detour must remove real exposure: at least 3 minutes of
 *      expected wet walking, and at least a third of what the direct route had.
 *      Swapping 8 minutes of drizzle for 7.5 minutes of drizzle is not a plan.
 *
 *   3. EXCHANGE RATE — you may not spend more than 2.5 minutes of extra travel
 *      per minute of wet walking saved. This is what kills the "technically
 *      drier, obviously stupid" suggestions.
 *
 * Rejected alternatives are kept and shown with their reason. Being told why
 * an option was discarded is more trustworthy than never seeing it.
 */

const FLOOR_MIN = 6;      // every trip gets at least this much slack
const RATIO = 0.5;        // ...or half its own length, whichever is larger
const MIN_BENEFIT_MIN = 3;
const MIN_BENEFIT_SHARE = 0.34;
const MAX_MINUTES_PER_MINUTE_SAVED = 2.5;

export function allowanceFor(baselineMinutes, absCap = 20) {
  return Math.min(absCap, Math.max(FLOOR_MIN, RATIO * baselineMinutes));
}

/**
 * @returns {{accepted:boolean, reason:string, extraMinutes:number, benefitMinutes:number, allowance:number}}
 */
export function judge(baseline, alternative, { absCap = 20 } = {}) {
  const extra = round1(alternative.minutes - baseline.minutes);
  const benefit = round1(baseline.rainExposure - alternative.rainExposure);
  const exposureSaved = round1(baseline.exposedMinutes - alternative.exposedMinutes);
  const allowance = round1(allowanceFor(baseline.minutes, absCap));

  const verdict = (accepted, reason) => ({
    accepted, reason, extraMinutes: extra, benefitMinutes: benefit,
    exposureSavedMinutes: exposureSaved, allowance,
  });

  // Free or faster and no worse — always fine.
  if (extra <= 0 && alternative.comfortCost <= baseline.comfortCost) {
    return verdict(true, extra < 0
      ? `${Math.abs(extra)} min faster and no more exposed`
      : 'same time, less exposure');
  }

  // 1. Proportion
  if (extra > allowance) {
    return verdict(false,
      `+${extra} min is out of proportion to a ${Math.round(baseline.minutes)} min trip (limit +${allowance} min)`);
  }

  // 2. Worth it
  if (benefit <= 0) {
    return verdict(false, `no drier than the direct route, and +${extra} min slower`);
  }
  if (benefit < MIN_BENEFIT_MIN) {
    return verdict(false, `saves only ${benefit} min of wet walking for +${extra} min`);
  }
  if (baseline.rainExposure > 0 && benefit < baseline.rainExposure * MIN_BENEFIT_SHARE) {
    return verdict(false, `cuts less than a third of the wet walking (${benefit} of ${baseline.rainExposure} min)`);
  }

  // 3. Exchange rate
  if (extra > benefit * MAX_MINUTES_PER_MINUTE_SAVED) {
    return verdict(false,
      `costs ${round1(extra / Math.max(benefit, 0.1))} min of travel per min of rain avoided`);
  }

  return verdict(true, `+${extra} min to avoid ${benefit} min of wet walking`);
}

/**
 * Waiting indoors is judged on its own terms.
 *
 * A detour spends time walking further; a wait spends it sitting down with a
 * coffee, and Singapore showers usually pass in half an hour. So waiting gets
 * a longer leash than detouring — but it still has to earn it by removing
 * most of the exposure, not a sliver of it.
 */
const WAIT_MIN_SHARE_REMOVED = 0.6;
const WAIT_MAX_MIN = 40;
const WAIT_FLOOR_MIN = 20;  // a Singapore shower is usually through in about this
const WAIT_RATE = 4;        // waiting sitting down is cheaper than walking further

export function judgeWait(baseline, waitMinutes, residualExposure) {
  const removed = round1(baseline.rainExposure - residualExposure);
  const share = baseline.rainExposure > 0 ? removed / baseline.rainExposure : 0;
  const allowance = round1(Math.min(WAIT_MAX_MIN, Math.max(WAIT_FLOOR_MIN, removed * WAIT_RATE)));

  const verdict = (accepted, reason) => ({
    accepted, reason, extraMinutes: round1(waitMinutes),
    benefitMinutes: removed, exposureSavedMinutes: 0, allowance,
  });

  if (removed < MIN_BENEFIT_MIN) return verdict(false, `only ${Math.max(0, removed)} min less wet walking`);
  if (share < WAIT_MIN_SHARE_REMOVED) return verdict(false, `still leaves most of the exposure`);
  if (waitMinutes > allowance) return verdict(false, `a ${Math.round(waitMinutes)} min wait is longer than the shower is worth`);

  return verdict(true, `wait ${Math.round(waitMinutes)} min indoors and skip ${removed} min of wet walking`);
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

export const GUARD_RULES = {
  floorMinutes: FLOOR_MIN,
  ratio: RATIO,
  minBenefitMinutes: MIN_BENEFIT_MIN,
  minBenefitShare: MIN_BENEFIT_SHARE,
  maxMinutesPerMinuteSaved: MAX_MINUTES_PER_MINUTE_SAVED,
};
