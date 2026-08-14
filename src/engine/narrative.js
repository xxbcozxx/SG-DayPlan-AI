/**
 * The written brief.
 *
 * Gemini gets the finished plan as facts and is asked to narrate it. It is
 * explicitly forbidden from inventing times, fares or routes, because all of
 * those were already decided by the engine. If the key is missing or the call
 * fails, `deterministicBrief` produces the same information in prose built
 * from the same numbers — the page never shows an empty box.
 */

import * as gemini from '../providers/gemini.js';
import { format } from '../data/currency.js';

const SYSTEM = `You are a Singapore lifestyle consultant writing a short travel brief for someone about to set off on foot and by MRT.

Hard rules:
- Use ONLY the numbers in the supplied plan. Never invent a time, fare, station, line or place name.
- Do not propose a different route. The route has been decided by a routing engine that already accounts for rain exposure and a strict detour limit.
- Singapore specifics: distances are short, showers are heavy but brief, and the MRT is underground for most of the city centre.
- No emoji. No headings. No bullet points. No markdown.
- Two short paragraphs, 55-95 words in total. Second person, calm and practical.
- First paragraph: what the journey is and what the weather means for it.
- Second paragraph: one concrete suggestion about the stop or the timing, and what it costs.`;

export async function writeBrief(plan) {
  const facts = compactFacts(plan);
  if (!gemini.hasKey()) {
    return { text: deterministicBrief(plan), source: 'deterministic', note: 'Set GEMINI_API_KEY for an AI-written brief.' };
  }
  try {
    const text = await gemini.generate(
      `Plan facts (JSON):\n${JSON.stringify(facts, null, 2)}\n\nWrite the brief.`,
      { system: SYSTEM, temperature: 0.55, maxOutputTokens: 400 }
    );
    return { text: clean(text), source: 'gemini', model: process.env.GEMINI_MODEL || 'gemini-2.5-flash' };
  } catch (err) {
    return { text: deterministicBrief(plan), source: 'deterministic', note: `Gemini unavailable (${err.message}).` };
  }
}

/** Only what the model needs — keeps the prompt small and the facts unambiguous. */
function compactFacts(plan) {
  const r = plan.recommended;
  return {
    from: plan.origin.name,
    to: plan.destination.name,
    conditions: plan.conditions.summary,
    weatherAtStart: plan.origin.weather?.text,
    weatherAtEnd: plan.destination.weather?.text,
    journey: {
      totalMinutes: r.minutes,
      walkMinutes: r.walkMinutes,
      lines: r.lines.map((l) => l.short),
      transfers: r.transfers,
      minutesInTheOpen: r.exposedMinutes,
      expectedWetWalkingMinutes: r.rainExposure,
      why: r.why,
      steps: r.legs.map((l) => l.text),
    },
    detourLimitExplanation: plan.guard.explanation,
    rejectedAlternatives: plan.rejected.map((x) => `${x.label}: ${x.verdict.reason}`),
    waitInsteadOfWalking: plan.waitOption
      ? { minutes: plan.waitOption.waitMinutes, where: plan.waitOption.shelter?.name, advisable: plan.waitOption.verdict.accepted, reason: plan.waitOption.verdict.reason }
      : null,
    suggestedStops: plan.stops.map((s) => ({ name: s.name, type: s.kindLabel, indoor: s.indoor, typicalSpendSGD: s.typicalSGD })),
    money: {
      currency: plan.money.currency,
      fare: plan.money.display.fare,
      stops: plan.money.display.stops,
      total: plan.money.display.total,
      budget: plan.money.display.budget,
      withinBudget: plan.money.withinBudget,
    },
  };
}

export function deterministicBrief(plan) {
  const r = plan.recommended;
  const cur = plan.money.currency;
  const rates = null; // display values are already converted
  const money = (v) => format(v, 'SGD', null).replace('S$', cur === 'SGD' ? 'S$' : '');

  const mode =
    r.kind === 'walk'
      ? `a ${r.minutes}-minute walk`
      : `${r.minutes} minutes on the ${r.lines.map((l) => l.short).join(' then ')}${r.transfers ? ` with ${r.transfers} change${r.transfers > 1 ? 's' : ''}` : ''}`;

  const rain =
    r.rainExposure < 1
      ? `Conditions are working in your favour — ${plan.conditions.summary}, and only about ${Math.round(r.exposedMinutes)} minutes of this trip are out from under cover.`
      : `Expect roughly ${r.rainExposure} minutes of genuinely wet walking: ${plan.conditions.summary}. ${r.why}`;

  // Only call a rejected option "drier" if it actually was. Most rejections are
  // routes that were simply slower, and saying otherwise misdescribes the data.
  const drierReject = plan.rejected.find((x) => x.verdict.benefitMinutes > 0);
  const guardLine = drierReject
    ? ` A drier variation was considered and dropped — ${drierReject.verdict.reason}.`
    : plan.rejected.length
      ? ` ${plan.rejected.length} other route${plan.rejected.length > 1 ? 's were' : ' was'} checked and none improved on it.`
      : '';

  const wait =
    plan.waitOption?.verdict.accepted && plan.waitOption.shelter
      ? ` If you can, sit out the next ${plan.waitOption.waitMinutes} minutes at ${plan.waitOption.shelter.name} — the shower should have passed by then.`
      : '';

  const stop = plan.stops[0];
  const stopLine = stop
    ? ` ${stop.indoor ? 'Stay dry at' : 'Worth a detour:'} ${stop.name} (${stop.kindLabel.toLowerCase()}, about ${money(stop.typicalSGD)} a head, ${stop.detourMetres} m off your line).`
    : '';

  const budgetLine =
    plan.money.budgetSGD == null
      ? ` Fare is about ${money(plan.money.fareSGD)}.`
      : plan.money.withinBudget
        ? ` Fare plus that stop comes to about ${money(plan.money.totalSGD)}, leaving ${money(Math.max(0, plan.money.remainingSGD))} of your budget.`
        : ` Fare plus stops runs to ${money(plan.money.totalSGD)}, which is over your budget — the hawker option keeps it under.`;

  return `From ${plan.origin.name} to ${plan.destination.name} is ${mode}. ${rain}${guardLine}\n\n${wait ? wait.trim() + ' ' : ''}${stopLine.trim()}${budgetLine}`.trim();
}

function clean(text) {
  return String(text)
    .replace(/^#+\s*/gm, '')
    .replace(/^\s*[-*•]\s*/gm, '')
    .replace(/\*\*/g, '')
    .trim();
}
