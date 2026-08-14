/**
 * Server-Side Gemini AI Reasoning & Lifestyle Router
 * - Calls Gemini API server-side with x-goog-api-key in header (never in query string or browser)
 * - Uses supported active models: gemini-3.1-flash-lite, gemini-flash-latest, gemini-3.7-flash
 */

import { GoogleGenAI, Type } from '@google/genai';
import { DayPlanResponse, RouteOption } from '../src/types.ts';
import { SG_KEY_LOCATIONS, CURRENCY_RATES } from '../src/data/singaporeData.ts';

// Valid active models from the Gemini API model specification
const ACTIVE_GEMINI_MODELS = ['gemini-3.1-flash-lite', 'gemini-flash-latest', 'gemini-3.7-flash'];

export const geminiService = {
  // Direct REST implementation using x-goog-api-key header with model fallback
  async generateContentRest(prompt: string, apiKey: string, model: string = 'gemini-3.1-flash-lite') {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
        'User-Agent': 'aistudio-build',
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini REST error (${model}) ${res.status}: ${errText}`);
    }

    const data = await res.json();
    const candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    return candidateText;
  },

  // Generates Singapore Day Plan with live weather & transit context
  async generateDayPlan(params: {
    origin: string;
    destination: string;
    budgetAmount: number;
    currency: string;
    timeOfDay: string;
    vibe: string;
    liveContext?: {
      weatherForecast?: string;
      rainfallAlert?: boolean;
      exchangeRate?: number;
    };
  }): Promise<DayPlanResponse | null> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return null;

    const targetRate = CURRENCY_RATES.find((c) => c.code === params.currency) || CURRENCY_RATES[0];
    const budgetInSGD = params.budgetAmount
      ? params.currency === 'SGD'
        ? params.budgetAmount
        : params.budgetAmount / targetRate.rateToSGD
      : 50;

    const prompt = `You are an expert Singapore Lifestyle Consultant and Senior Public Transit Specialist.
Plan an optimal day plan and transit route for a user traveling within Singapore:
- Origin: "${params.origin}"
- Destination: "${params.destination}"
- Target Budget: ${params.budgetAmount} ${params.currency} (approx $${budgetInSGD.toFixed(2)} SGD)
- Time of Day: ${params.timeOfDay}
- Lifestyle Vibe: ${params.vibe}
- Live Weather Data: ${params.liveContext?.weatherForecast || 'Intermittent tropical showers'}

CRITICAL CONSTRAINTS:
1. "Do NOT suggest alternative routes that are ridiculously out of way."
   Example: If direct walk is 10 mins, a rain-safe route MUST NOT be a 40-min detour! It should only add +2 to +5 mins (e.g. 12-14 mins total via covered walkway, underground MRT concourse, or 1-stop MRT hop).
2. Clearly contrast 3 route choices:
   - "sheltered_weather" (optimal rain shelter, 80-100% covered, +2 to +5m sensible detour max)
   - "standard" (direct route, minimal duration, but exposed to rain)
   - "lifestyle_enrichment" (minor pleasant +5 to +8m detour stopping at a famous hawker, kopi stall or scenic shophouse)
3. Return realistic Singapore coordinates [lat, lng] near Singapore downtown / central region (around lat: 1.28 to 1.36, lng: 103.80 to 103.99).
4. Provide structured JSON according to the schema.`;

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    // Try models in order: gemini-3.1-flash-lite -> gemini-flash-latest -> gemini-3.7-flash
    for (const modelName of ACTIVE_GEMINI_MODELS) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: {
            systemInstruction:
              'You are a Singapore Lifestyle Consultant & Transit Router. Always output strictly valid JSON conforming to the requested DayPlan schema.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                planTitle: { type: Type.STRING },
                summary: { type: Type.STRING },
                lifestyleConsultantNote: { type: Type.STRING },
                weatherSummary: {
                  type: Type.OBJECT,
                  properties: {
                    status: { type: Type.STRING },
                    temperatureRange: { type: Type.STRING },
                    rainAdvisory: { type: Type.STRING },
                    uvOrPsi: { type: Type.STRING },
                  },
                  required: ['status', 'temperatureRange', 'rainAdvisory', 'uvOrPsi'],
                },
                budgetSummary: {
                  type: Type.OBJECT,
                  properties: {
                    totalBudgetSGD: { type: Type.NUMBER },
                    totalSpentSGD: { type: Type.NUMBER },
                    currencyCode: { type: Type.STRING },
                    totalSpentInCurrency: { type: Type.NUMBER },
                    breakdown: {
                      type: Type.OBJECT,
                      properties: {
                        transportSGD: { type: Type.NUMBER },
                        foodSGD: { type: Type.NUMBER },
                        activitiesSGD: { type: Type.NUMBER },
                        miscSGD: { type: Type.NUMBER },
                      },
                      required: ['transportSGD', 'foodSGD', 'activitiesSGD', 'miscSGD'],
                    },
                  },
                  required: ['totalBudgetSGD', 'totalSpentSGD', 'currencyCode', 'totalSpentInCurrency', 'breakdown'],
                },
                routes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      title: { type: Type.STRING },
                      type: { type: Type.STRING },
                      totalDurationMin: { type: Type.NUMBER },
                      walkDurationMin: { type: Type.NUMBER },
                      shelteredPercentage: { type: Type.NUMBER },
                      rainExposureRisk: { type: Type.STRING },
                      estimatedCostSGD: { type: Type.NUMBER },
                      detourPenaltyMin: { type: Type.NUMBER },
                      detourVerdict: { type: Type.STRING },
                      summary: { type: Type.STRING },
                      whyThisRoute: { type: Type.STRING },
                      legs: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            mode: { type: Type.STRING },
                            instruction: { type: Type.STRING },
                            durationMin: { type: Type.NUMBER },
                            distanceMeters: { type: Type.NUMBER },
                            isCovered: { type: Type.BOOLEAN },
                            mrtLine: { type: Type.STRING },
                            busNumber: { type: Type.STRING },
                            startName: { type: Type.STRING },
                            endName: { type: Type.STRING },
                            coordinates: {
                              type: Type.ARRAY,
                              items: {
                                type: Type.ARRAY,
                                items: { type: Type.NUMBER },
                              },
                            },
                          },
                          required: ['mode', 'instruction', 'durationMin', 'distanceMeters', 'isCovered', 'startName', 'endName', 'coordinates'],
                        },
                      },
                    },
                    required: ['id', 'title', 'type', 'totalDurationMin', 'walkDurationMin', 'shelteredPercentage', 'rainExposureRisk', 'estimatedCostSGD', 'detourPenaltyMin', 'detourVerdict', 'summary', 'whyThisRoute', 'legs'],
                  },
                },
                recommendedRouteId: { type: Type.STRING },
                itinerary: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      time: { type: Type.STRING },
                      title: { type: Type.STRING },
                      locationName: { type: Type.STRING },
                      category: { type: Type.STRING },
                      description: { type: Type.STRING },
                      estimatedDurationMin: { type: Type.NUMBER },
                      estimatedCostSGD: { type: Type.NUMBER },
                      isIndoor: { type: Type.BOOLEAN },
                      coordinates: {
                        type: Type.ARRAY,
                        items: { type: Type.NUMBER },
                      },
                      lifestyleTips: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                    },
                    required: ['time', 'title', 'locationName', 'category', 'description', 'estimatedDurationMin', 'estimatedCostSGD', 'isIndoor', 'coordinates', 'lifestyleTips'],
                  },
                },
                singaporeInsiderTips: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['planTitle', 'summary', 'lifestyleConsultantNote', 'weatherSummary', 'budgetSummary', 'routes', 'recommendedRouteId', 'itinerary', 'singaporeInsiderTips'],
            },
          },
        });

        if (response.text) {
          const parsed = JSON.parse(response.text) as DayPlanResponse;
          return parsed;
        }
      } catch (err: any) {
        console.warn(`[GeminiService] SDK model ${modelName} encountered: ${err?.message || err}. Attempting next active model...`);
      }
    }

    // Direct REST fallback with active models
    for (const fallbackModel of ['gemini-3.1-flash-lite', 'gemini-flash-latest']) {
      try {
        const rawJson = await this.generateContentRest(prompt, apiKey, fallbackModel);
        if (rawJson) {
          const parsed = JSON.parse(rawJson) as DayPlanResponse;
          return parsed;
        }
      } catch (restErr: any) {
        console.warn(`[GeminiService] REST fallback ${fallbackModel} failed:`, restErr?.message || restErr);
      }
    }

    return null;
  },
};
