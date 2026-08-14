import { useState, useEffect } from 'react';
import { HeaderNav, NavTab } from './components/HeaderNav';
import { PlanForm } from './components/PlanForm';
import { InteractiveMap } from './components/InteractiveMap';
import { PlanOutputTab } from './components/PlanOutputTab';
import { DisqusComments } from './components/DisqusComments';
import { apiClient } from './services/apiClient';
import { DayPlanRequest, DayPlanResponse, WeatherCondition, CurrencyRate } from './types';
import { CURRENCY_RATES, SG_WEATHER_STATIONS } from './data/singaporeData';
import { CloudRain, Sparkles, Footprints, ShieldCheck, ArrowRight, X } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [selectedCurrency, setSelectedCurrency] = useState<string>('SGD');
  const [currencies] = useState<CurrencyRate[]>(CURRENCY_RATES);
  const [weatherStations, setWeatherStations] = useState<WeatherCondition[]>(SG_WEATHER_STATIONS);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [currentRequest, setCurrentRequest] = useState<DayPlanRequest>({
    origin: 'Marina Bay Sands (Bayfront MRT)',
    destination: 'Lau Pa Sat & Telok Ayer',
    budgetAmount: 35,
    currency: 'SGD',
    timeOfDay: '14:00',
    vibe: 'sheltered_rain_safe',
  });

  const [generatedPlan, setGeneratedPlan] = useState<DayPlanResponse | null>(null);
  const [activeRouteId, setActiveRouteId] = useState<string>('sheltered_weather_opt');

  const handleClosePlan = () => {
    setGeneratedPlan(null);
    setActiveRouteId('');
    if (activeTab === 'plan-output') {
      setActiveTab('overview');
    }
  };

  // Load live weather from backend on mount
  useEffect(() => {
    async function initData() {
      try {
        const weatherData = await apiClient.getWeather();
        if (weatherData && weatherData.stations) {
          setWeatherStations(weatherData.stations);
        }
      } catch (e) {
        console.warn('Using local weather fallback:', e);
      }
    }
    initData();
  }, []);

  // Handle plan generation
  const handleGeneratePlan = async (req: DayPlanRequest) => {
    setIsLoading(true);
    setError(null);
    setCurrentRequest(req);

    try {
      const plan = await apiClient.planDay(req);
      setGeneratedPlan(plan);
      setActiveRouteId(plan.recommendedRouteId || plan.routes[0]?.id || 'sheltered_weather_opt');
      // Transition to dedicated output tab so navigation and details are separated cleanly
      setActiveTab('plan-output');
    } catch (err: any) {
      console.error('Plan generation error:', err);
      setError('Could not generate day plan. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectRoute = (routeId: string) => {
    setActiveRouteId(routeId);
  };

  const handlePlanFromPlace = (placeName: string) => {
    setCurrentRequest(prev => ({
      ...prev,
      destination: placeName,
    }));
    setActiveTab('overview');
  };

  const activeRoute = generatedPlan?.routes.find(r => r.id === activeRouteId) || generatedPlan?.routes[0];

  return (
    <div className="min-h-screen bg-[#FDFDFD] bg-minimal-dots flex flex-col text-gray-900 font-sans selection:bg-black selection:text-white">
      {/* Top Header with API tab bar */}
      <HeaderNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        selectedCurrency={selectedCurrency}
        onChangeCurrency={setSelectedCurrency}
        currencies={currencies}
        weatherBrief={{ temp: 28.5, text: 'Passing Showers' }}
        hasGeneratedPlan={!!generatedPlan}
        onClosePlan={handleClosePlan}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 flex flex-col gap-6">
        {/* Error notification banner if any */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-xs flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="text-red-900 font-bold ml-2 cursor-pointer">✕</button>
          </div>
        )}

        {/* 1. OVERVIEW TAB: Interactive Planner + Live Map Side-by-Side */}
        {activeTab === 'overview' && (
          <div className="flex flex-col gap-6">
            {/* Top Quick Status Pill */}
            <div className="bg-white border border-gray-200 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-black text-white flex items-center justify-center font-bold text-xs shrink-0 uppercase tracking-widest">
                  SG
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400 block">
                    Urban Navigation Engine
                  </span>
                  <h1 className="text-base sm:text-lg font-light text-gray-900">
                    Singapore AI Day Planner & Smart Transit Router
                  </h1>
                  <p className="text-xs text-gray-500 italic mt-0.5">
                    Calculates public transport, covered linkways, real-time rain avoidance, and local budget estimation.
                  </p>
                </div>
              </div>

              {generatedPlan && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => setActiveTab('plan-output')}
                    id="btn-view-active-plan"
                    className="bg-black hover:bg-gray-800 text-white text-xs font-semibold px-4 py-2.5 transition-colors flex items-center gap-2 cursor-pointer uppercase tracking-wider"
                  >
                    <span>View Generated Plan</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={handleClosePlan}
                    id="btn-close-plan-overview"
                    className="bg-white border border-gray-300 text-gray-700 hover:text-red-600 hover:border-red-300 text-xs font-semibold px-3 py-2.5 transition-colors flex items-center gap-1 cursor-pointer uppercase tracking-wider"
                    title="Close and Clear Current Plan"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Close</span>
                  </button>
                </div>
              )}
            </div>

            {/* Two-Column Workspace: Form & Map */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Input Form (5 cols on large screens) */}
              <div className="lg:col-span-5 flex flex-col gap-4">
                <PlanForm
                  onSubmit={handleGeneratePlan}
                  isLoading={isLoading}
                  selectedCurrency={selectedCurrency}
                  currencies={currencies}
                  onChangeCurrency={setSelectedCurrency}
                />

                {/* Rain Advisory Card */}
                <div className="bg-white border border-gray-200 p-4 sm:p-5 flex items-start gap-3 shadow-xs">
                  <div className="p-2 bg-blue-50 border border-blue-100 text-blue-600 shrink-0">
                    <CloudRain className="w-4 h-4" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="text-xs font-semibold text-gray-900">
                      Tropical Monsoon Routing Intelligence
                    </div>
                    <p className="text-[11px] text-gray-500 leading-relaxed italic">
                      Showers detected over Central/Downtown. The AI router prioritizes covered linkways (OneMap), subterranean MRT concourses (CityLink/Raffles), and sheltered food markets.
                    </p>
                  </div>
                </div>
              </div>

              {/* Right Column: Interactive Map (7 cols on large screens) */}
              <div className="lg:col-span-7 flex flex-col gap-3">
                <div className="bg-white border border-gray-200 p-3.5 shadow-xs flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <Footprints className="w-3.5 h-3.5 text-gray-400" />
                    <span className="text-xs font-medium text-gray-900">Interactive Cartographic View</span>
                  </div>
                  <span className="text-[10px] text-gray-400 uppercase tracking-widest font-mono">
                    1.2903° N, 103.8520° E
                  </span>
                </div>

                <div className="h-[480px] sm:h-[540px] w-full">
                  <InteractiveMap
                    activeRoute={activeRoute}
                    routes={generatedPlan?.routes}
                    onSelectRoute={handleSelectRoute}
                    weatherStations={weatherStations}
                    originText={currentRequest.origin}
                    destinationText={currentRequest.destination}
                  />
                </div>

                {/* Quick route summary under map if a plan is loaded */}
                {generatedPlan && activeRoute && (
                  <div className="bg-white border border-gray-200 p-4 shadow-xs flex items-center justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-3">
                      <ShieldCheck className="w-4 h-4 text-black shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-gray-900">
                          Active Route: {activeRoute.title}
                        </div>
                        <div className="text-[11px] text-gray-500">
                          {activeRoute.totalDurationMin} mins • {activeRoute.shelteredPercentage}% Sheltered • Est. Cost S${activeRoute.estimatedCostSGD.toFixed(2)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => setActiveTab('plan-output')}
                        className="text-xs text-black font-semibold hover:underline flex items-center gap-1 cursor-pointer uppercase tracking-wider text-[10px]"
                      >
                        <span>Open Full Itinerary Tab</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                      <button
                        onClick={handleClosePlan}
                        className="text-xs text-gray-500 hover:text-red-600 flex items-center gap-1 cursor-pointer uppercase tracking-wider text-[10px]"
                        title="Close Itinerary"
                      >
                        <X className="w-3 h-3" />
                        <span>Close</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 2. DEDICATED PLAN OUTPUT TAB: Detailed Itinerary, Route Trade-offs & Budget breakdown */}
        {activeTab === 'plan-output' && generatedPlan && (
          <PlanOutputTab
            plan={generatedPlan}
            activeRouteId={activeRouteId}
            onSelectRoute={handleSelectRoute}
            selectedCurrency={selectedCurrency}
            currencies={currencies}
            onBackToPlanner={() => setActiveTab('overview')}
            onClosePlan={handleClosePlan}
          />
        )}

        {/* 3. COMMUNITY DISCUSSION & COMMENTS TAB (DISQUS) */}
        {activeTab === 'comments' && (
          <DisqusComments />
        )}
      </main>

      {/* Minimalist Footer */}
      <footer className="bg-white border-t border-gray-200 py-5 px-6 text-center text-xs text-gray-400">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="font-light tracking-wide">Singapore AI Lifestyle Planner & Cartographic Engine</span>
          <span className="text-[10px] uppercase tracking-widest text-gray-400 font-mono">
            OneMap • LTA DataMall • SingStat • MAS • data.gov.sg • URA Space
          </span>
        </div>
      </footer>
    </div>
  );
}
