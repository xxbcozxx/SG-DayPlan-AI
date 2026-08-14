import React, { useState } from 'react';
import { MapPin, Navigation, DollarSign, Clock, Sparkles, Umbrella, Compass, Flame, Leaf, Coffee } from 'lucide-react';
import { CurrencyRate, DayPlanRequest } from '../types';
import { POPULAR_SG_PRESETS } from '../data/singaporeData';

interface PlanFormProps {
  onSubmit: (request: DayPlanRequest) => void;
  isLoading: boolean;
  selectedCurrency: string;
  currencies: CurrencyRate[];
  onChangeCurrency: (curr: string) => void;
  onPresetSelect?: (preset: typeof POPULAR_SG_PRESETS[0]) => void;
}

export const PlanForm: React.FC<PlanFormProps> = ({
  onSubmit,
  isLoading,
  selectedCurrency,
  currencies,
  onChangeCurrency,
}) => {
  const [origin, setOrigin] = useState('2 Orchard Turn, Singapore (ION Orchard)');
  const [destination, setDestination] = useState('Marina Bay Sands & Lau Pa Sat');
  const [budgetAmount, setBudgetAmount] = useState<number | undefined>(45);
  const [timeOfDay, setTimeOfDay] = useState('14:30');
  const [vibe, setVibe] = useState<DayPlanRequest['vibe']>('sheltered_rain_safe');

  const currentCurrency = currencies.find(c => c.code === selectedCurrency) || currencies[0];

  const handleApplyPreset = (preset: typeof POPULAR_SG_PRESETS[0]) => {
    setOrigin(preset.origin);
    setDestination(preset.destination);
    setBudgetAmount(preset.budget);
    setVibe(preset.vibe);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!origin.trim() || !destination.trim()) return;

    onSubmit({
      origin: origin.trim(),
      destination: destination.trim(),
      budgetAmount: budgetAmount || 50,
      currency: selectedCurrency,
      timeOfDay,
      vibe,
    });
  };

  const vibes = [
    { id: 'sheltered_rain_safe', label: 'Rain-Safe & Sheltered', icon: Umbrella, desc: 'Underground MRT linkways & covered canopy concourse' },
    { id: 'foodie', label: 'Hawker & Culinary', icon: Flame, desc: 'Michelin hawkers & historic food streets' },
    { id: 'heritage_culture', label: 'Heritage & Arts', icon: Compass, desc: 'Civic District, shophouses & galleries' },
    { id: 'nature_scenic', label: 'Green & Coastal', icon: Leaf, desc: 'Gardens by the Bay & breezy park connectors' },
    { id: 'balanced', label: 'Transit Efficiency', icon: Coffee, desc: 'Fastest commute with comfort optimization' },
  ];

  return (
    <div className="bg-white border border-gray-200 p-6 sm:p-7 shadow-sm flex flex-col gap-6">
      {/* Title block */}
      <div>
        <h1 className="text-xs font-bold tracking-widest uppercase text-gray-400 mb-1">
          Orbit Singapore
        </h1>
        <p className="text-xl font-light italic text-gray-900">
          Lifestyle AI Consultant & Transit Router
        </p>
        <p className="text-xs text-gray-500 mt-1">
          Precision routing utilizing SLA OneMap sheltered walkways, LTA transit telemetry, and 2-hour rain nowcasts.
        </p>
      </div>

      {/* Quick Singapore Presets */}
      <div className="flex flex-col gap-2">
        <label className="block text-[10px] uppercase tracking-wider text-gray-400 font-semibold">
          Curated Singapore Routes
        </label>
        <div className="flex flex-wrap gap-1.5">
          {POPULAR_SG_PRESETS.map((preset, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleApplyPreset(preset)}
              className="text-[11px] bg-gray-50 hover:bg-gray-100 text-gray-700 hover:text-black px-2.5 py-1 border border-gray-200 transition-colors text-left font-medium cursor-pointer"
              id={`preset-btn-${idx}`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        {/* Origin and Destination with clean border-b design */}
        <div className="space-y-4">
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-gray-500 mb-1 flex items-center gap-1.5 font-semibold">
              <MapPin className="w-3 h-3 text-gray-400" />
              Starting Location / MRT
            </label>
            <input
              type="text"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              placeholder="e.g. 2 Orchard Turn, Orchard MRT, Bugis"
              required
              id="input-origin"
              className="w-full border-b border-gray-200 py-2 text-sm text-gray-900 focus:outline-none focus:border-black transition-colors bg-transparent"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase tracking-wider text-gray-500 mb-1 flex items-center gap-1.5 font-semibold">
              <Navigation className="w-3 h-3 text-gray-400" />
              Destination / Venue
            </label>
            <input
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="e.g. Marina Bay Sands, Lau Pa Sat, Katong"
              required
              id="input-destination"
              className="w-full border-b border-gray-200 py-2 text-sm text-gray-900 focus:outline-none focus:border-black transition-colors bg-transparent"
            />
          </div>
        </div>

        {/* Budget & Currency & Time in grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Budget Input */}
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-gray-500 mb-1 font-semibold">
              Target Budget ({currentCurrency.code})
            </label>
            <div className="flex items-center gap-1 border-b border-gray-200 py-2">
              <span className="text-sm font-medium text-gray-400">{currentCurrency.symbol}</span>
              <input
                type="number"
                min="0"
                step="1"
                value={budgetAmount ?? ''}
                onChange={(e) => setBudgetAmount(e.target.value ? Number(e.target.value) : undefined)}
                placeholder="45"
                id="input-budget"
                className="w-full text-sm text-gray-900 focus:outline-none bg-transparent"
              />
            </div>
          </div>

          {/* Currency Selector */}
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-gray-500 mb-1 font-semibold">
              Currency
            </label>
            <select
              value={selectedCurrency}
              onChange={(e) => onChangeCurrency(e.target.value)}
              id="select-currency"
              className="w-full border-b border-gray-200 py-2 text-sm appearance-none bg-transparent focus:outline-none cursor-pointer text-gray-900"
            >
              {currencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol})
                </option>
              ))}
            </select>
          </div>

          {/* Departure Time */}
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-gray-500 mb-1 font-semibold flex items-center gap-1">
              <Clock className="w-3 h-3 text-gray-400" />
              Departure Time
            </label>
            <input
              type="time"
              value={timeOfDay}
              onChange={(e) => setTimeOfDay(e.target.value)}
              id="input-time"
              className="w-full border-b border-gray-200 py-2 text-sm text-gray-900 focus:outline-none focus:border-black transition-colors bg-transparent"
            />
          </div>
        </div>

        {/* Strategy / Vibe Selectors */}
        <div className="flex flex-col gap-2">
          <label className="block text-[10px] uppercase tracking-wider text-gray-500 font-semibold">
            Routing Priority
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {vibes.map((v) => {
              const isSelected = vibe === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setVibe(v.id as DayPlanRequest['vibe'])}
                  className={`p-3 border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                    isSelected
                      ? 'border-black bg-gray-50 text-black font-semibold'
                      : 'border-gray-200 bg-white hover:border-gray-300 text-gray-600'
                  }`}
                  id={`vibe-btn-${v.id}`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span>{v.label}</span>
                    {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-black"></span>}
                  </div>
                  <span className="text-[10px] text-gray-400 leading-tight font-normal">
                    {v.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* AI Weather Strategy Card from design */}
        <div className="bg-gray-50 p-4 border border-gray-100">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-2 h-2 rounded-full bg-blue-500"></div>
            <span className="text-[10px] font-bold uppercase tracking-tight text-gray-800">
              AI Weather Strategy Guardrail
            </span>
          </div>
          <p className="text-xs leading-relaxed text-gray-600 italic">
            Showers predicted. Automatically prioritizes <strong>CityLink Mall</strong> & <strong>Orchard Underpasses</strong>. Maximum detour penalty strictly capped at &lt;5 mins.
          </p>
        </div>

        {/* Optimize Path Action Button */}
        <button
          type="submit"
          disabled={isLoading}
          id="btn-generate-plan"
          className="w-full bg-black text-white text-xs font-bold py-4 uppercase tracking-widest hover:bg-gray-800 transition-colors flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
        >
          {isLoading ? (
            <>
              <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              <span>Optimizing Path & Querying Gemini...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Optimize Path & Generate Itinerary</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
};
