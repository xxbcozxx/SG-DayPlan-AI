import React from 'react';
import { CloudRain, Globe, Sparkles, MapPin, MessageSquare, X } from 'lucide-react';
import { CurrencyRate } from '../types';

export type NavTab = 'overview' | 'plan-output' | 'comments';

interface HeaderNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  selectedCurrency: string;
  onChangeCurrency: (currency: string) => void;
  currencies: CurrencyRate[];
  weatherBrief?: { temp: number; text: string };
  hasGeneratedPlan?: boolean;
  onClosePlan?: () => void;
}

export const HeaderNav: React.FC<HeaderNavProps> = ({
  activeTab,
  onSelectTab,
  selectedCurrency,
  onChangeCurrency,
  currencies,
  weatherBrief = { temp: 28.5, text: 'Passing Showers' },
  hasGeneratedPlan = false,
  onClosePlan,
}) => {
  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
      {/* Top minimal bar */}
      <div className="bg-black text-gray-300 text-xs px-4 sm:px-8 py-2 flex items-center justify-between border-b border-gray-800">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-2 text-white font-medium tracking-wider text-[11px] uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
            Orbit Singapore
          </span>
          <span className="text-gray-600 hidden sm:inline">/</span>
          <span className="text-gray-400 hidden sm:inline text-[11px] font-light italic">
            Lifestyle AI Consultant & Smart Transit Router
          </span>
        </div>

        <div className="flex items-center gap-4">
          <span className="text-gray-400 hidden md:inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wider">
            <CloudRain className="w-3 h-3 text-sky-400" />
            Central SG: {weatherBrief.temp}°C ({weatherBrief.text})
          </span>

          {/* Currency Switcher */}
          <div className="flex items-center gap-1.5 border border-gray-700 px-2 py-0.5 rounded-sm">
            <Globe className="w-3 h-3 text-gray-400" />
            <span className="text-gray-400 text-[10px] uppercase tracking-wider">Currency:</span>
            <select
              value={selectedCurrency}
              onChange={(e) => onChangeCurrency(e.target.value)}
              className="bg-transparent text-white font-medium text-xs focus:outline-none cursor-pointer"
              title="Change budget display currency (via MAS Daily Exchange Rates API)"
            >
              {currencies.map((curr) => (
                <option key={curr.code} value={curr.code} className="bg-black text-white">
                  {curr.code} ({curr.symbol})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Primary Clean Navigation */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="flex items-center justify-between py-2.5">
          <div className="flex items-center gap-2">
            <button
              onClick={() => onSelectTab('overview')}
              id="nav-tab-overview"
              className={`py-1.5 px-3 text-xs uppercase tracking-wider font-semibold transition-all flex items-center gap-1.5 border ${
                activeTab === 'overview'
                  ? 'bg-black text-white border-black'
                  : 'bg-white text-gray-700 border-gray-200 hover:border-gray-400'
              }`}
            >
              <MapPin className="w-3 h-3" />
              <span>Trip Planner & Map</span>
            </button>

            {hasGeneratedPlan && (
              <div className="inline-flex items-center">
                <button
                  onClick={() => onSelectTab('plan-output')}
                  id="nav-tab-plan-output"
                  className={`py-1.5 px-3 text-xs uppercase tracking-wider font-semibold transition-all flex items-center gap-1.5 border ${
                    activeTab === 'plan-output'
                      ? 'bg-black text-white border-black'
                      : 'bg-white text-gray-700 border-gray-200 hover:border-gray-400'
                  }`}
                >
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  <span>Generated Itinerary</span>
                </button>
                {onClosePlan && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onClosePlan();
                    }}
                    id="btn-close-itinerary-nav"
                    title="Close and Clear Itinerary"
                    aria-label="Close and Clear Itinerary"
                    className="py-1.5 px-2 text-xs border border-l-0 border-gray-200 bg-white hover:bg-gray-100 text-gray-400 hover:text-red-600 transition-colors flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}

            <button
              onClick={() => onSelectTab('comments')}
              id="nav-tab-comments"
              className={`py-1.5 px-3 text-xs uppercase tracking-wider font-semibold transition-all flex items-center gap-1.5 border ${
                activeTab === 'comments'
                  ? 'bg-black text-white border-black'
                  : 'bg-white text-gray-700 border-gray-200 hover:border-gray-400'
              }`}
            >
              <MessageSquare className="w-3 h-3" />
              <span>Discussion & Feedback</span>
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-[10px] uppercase tracking-widest text-gray-400 font-mono">
            <span>Powered by Gemini 3.7 Flash & SG Open Data</span>
          </div>
        </div>
      </div>
    </header>
  );
};

