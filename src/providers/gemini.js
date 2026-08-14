/**
 * 08 Google Gemini — server-side only.
 *
 * The key lives in the environment and is sent as an `x-goog-api-key` header,
 * never a query string and never anywhere the browser can see it.
 *
 * Gemini writes the prose; it is deliberately not given the routing decision.
 * Times, fares, exposure and the detour verdict are all computed before the
 * model is called, and the model is told to use those numbers rather than
 * invent its own. If the key is absent or the call fails, a deterministic
 * brief built from the same numbers is used instead — the plan never depends
 * on the model being available.
 */

import { request } from '../http.js';
import { config } from '../config.js';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

export const hasKey = () => !!config.gemini.apiKey;

export async function generate(prompt, { temperature = 0.6, maxOutputTokens = 900, system } = {}) {
  if (!hasKey()) throw Object.assign(new Error('GEMINI_API_KEY not set'), { status: 401 });

  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature, maxOutputTokens, topP: 0.9 },
  };
  if (system) body.systemInstruction = { parts: [{ text: system }] };

  const res = await request(`${ENDPOINT}/${config.gemini.model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': config.gemini.apiKey },
    body,
    timeout: 25000,
    retries: 1,
  });

  const text = (res?.candidates?.[0]?.content?.parts || [])
    .map((p) => p.text || '')
    .join('')
    .trim();
  if (!text) throw new Error('Gemini returned no text');
  return text;
}
