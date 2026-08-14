import React from 'react';
import { 
  ShieldCheck, 
  Clock, 
  DollarSign, 
  MapPin, 
  Sparkles, 
  CheckCircle2, 
  AlertTriangle, 
  Coffee, 
  Info, 
  Footprints, 
  Umbrella, 
  CloudSun,
  ArrowLeft,
  X,
  RotateCcw
} from 'lucide-react';
import { DayPlanResponse, CurrencyRate } from '../types';

interface PlanOutputTabProps {
  plan: DayPlanResponse;
  activeRouteId: string;
  onSelectRoute: (id: string) => void;
  selectedCurrency: string;
  currencies: CurrencyRate[];
  onBackToPlanner: () => void;
  onClosePlan: () => void;
}

export const PlanOutputTab: React.FC<PlanOutputTabProps> = ({
  plan,
  activeRouteId,
  onSelectRoute,
  selectedCurrency,
  currencies,
  onBackToPlanner,
  onClosePlan,
}) => {
  const currentCurrency = currencies.find(c => c.code === selectedCurrency) || currencies[0];
  const activeRoute = plan.routes.find(r => r.id === activeRouteId) || plan.routes[0];

  const formatCurrency = (sgdAmount: number) => {
    if (selectedCurrency === 'SGD') {
      return `S$${sgdAmount.toFixed(2)}`;
    }
    const converted = sgdAmount * currentCurrency.rateToSGD;
    return `${currentCurrency.symbol}${converted.toFixed(2)} ${selectedCurrency} (S$${sgdAmount.toFixed(2)})`;
  };

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-12">
      {/* Top Banner & Lifestyle Note */}
      <div className="bg-white border border-gray-200 p-6 sm:p-8 shadow-sm flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold tracking-widest uppercase text-gray-400">
                Orbit Singapore • AI Itinerary Output
              </span>
              <span className="text-gray-300">/</span>
              <span className="text-[10px] text-gray-500 uppercase tracking-wider">
                SLA OneMap & LTA Grounded
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-light text-gray-900 tracking-tight">
              {plan.planTitle}
            </h1>
            <p className="text-xs text-gray-600 max-w-3xl leading-relaxed italic">
              {plan.summary}
            </p>
          </div>

          <div className="self-start shrink-0 flex items-center gap-2 flex-wrap">
            <button
              onClick={onBackToPlanner}
              id="btn-edit-planner"
              className="bg-black text-white text-xs font-bold py-2.5 px-4 uppercase tracking-widest hover:bg-gray-800 transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Map & Inputs View</span>
            </button>
            <button
              onClick={onClosePlan}
              id="btn-close-plan-top"
              className="bg-white border border-gray-300 text-gray-700 hover:text-red-600 hover:border-red-300 text-xs font-semibold py-2.5 px-3.5 uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
              title="Close and Clear Current Itinerary"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close Itinerary</span>
            </button>
          </div>
        </div>

        {/* Consultant's Note */}
        {plan.lifestyleConsultantNote && (
          <div className="mt-2 pt-4 border-t border-gray-100 flex items-start gap-2.5 text-xs text-gray-700 bg-gray-50 p-4 border border-gray-100">
            <Sparkles className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <strong className="text-black font-semibold uppercase text-[10px] tracking-wider block mb-0.5">
                AI Weather & Lifestyle Strategy:
              </strong>
              <span className="italic leading-relaxed">{plan.lifestyleConsultantNote}</span>
            </div>
          </div>
        )}
      </div>

      {/* Real-time Status Badges Grid in Clean Minimalism */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Weather Box */}
        <div className="bg-white border border-gray-200 p-5 shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400 flex items-center gap-1.5">
              <CloudSun className="w-3.5 h-3.5 text-blue-500" />
              Singapore Weather
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 bg-blue-50 text-blue-600 uppercase tracking-wider">
              {plan.weatherSummary.status}
            </span>
          </div>
          <p className="text-xs text-gray-800 leading-relaxed italic">
            {plan.weatherSummary.rainAdvisory}
          </p>
          <div className="text-[10px] text-gray-400 flex items-center justify-between pt-2 border-t border-gray-100 uppercase tracking-wider">
            <span>Temp: {plan.weatherSummary.temperatureRange}</span>
            <span>{plan.weatherSummary.uvOrPsi}</span>
          </div>
        </div>

        {/* Budget Breakdown Box */}
        <div className="bg-white border border-gray-200 p-5 shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400 flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5 text-gray-500" />
              Budget Breakdown ({selectedCurrency})
            </span>
            <span className="text-sm font-semibold text-gray-900">
              {formatCurrency(plan.budgetSummary.totalSpentSGD)}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="bg-gray-50 p-2 border border-gray-100">
              <div className="text-[9px] uppercase tracking-widest text-gray-400">Transit</div>
              <div className="font-semibold text-gray-900 mt-0.5">S${plan.budgetSummary.breakdown.transportSGD.toFixed(2)}</div>
            </div>
            <div className="bg-gray-50 p-2 border border-gray-100">
              <div className="text-[9px] uppercase tracking-widest text-gray-400">Hawker</div>
              <div className="font-semibold text-gray-900 mt-0.5">S${plan.budgetSummary.breakdown.foodSGD.toFixed(2)}</div>
            </div>
            <div className="bg-gray-50 p-2 border border-gray-100">
              <div className="text-[9px] uppercase tracking-widest text-gray-400">Activity</div>
              <div className="font-semibold text-gray-900 mt-0.5">S${plan.budgetSummary.breakdown.activitiesSGD.toFixed(2)}</div>
            </div>
          </div>
          <div className="text-[10px] text-gray-400 flex items-center justify-between pt-2 border-t border-gray-100 uppercase tracking-wider">
            <span>Budget: S${plan.budgetSummary.totalBudgetSGD.toFixed(2)}</span>
            <span className="text-black font-semibold">
              Remaining: S${(plan.budgetSummary.totalBudgetSGD - plan.budgetSummary.totalSpentSGD).toFixed(2)}
            </span>
          </div>
        </div>

        {/* Detour Sanity & Efficiency Check */}
        <div className="bg-white border border-gray-200 p-5 shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-gray-900" />
              Transit Guardrail
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 bg-gray-100 text-gray-800 uppercase tracking-wider flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              Verified &lt;5m
            </span>
          </div>
          <div className="text-xs text-gray-700">
            <span className="font-medium text-gray-900">Current Mode:</span> {activeRoute.title}
            <div className="mt-1.5 flex items-center gap-2">
              <span className="bg-gray-100 px-2 py-0.5 text-[10px] font-mono text-gray-800 font-semibold">
                ETA {activeRoute.totalDurationMin} MINS
              </span>
              <span className="bg-blue-50 text-blue-600 px-2 py-0.5 text-[10px] font-bold uppercase">
                {activeRoute.shelteredPercentage}% Sheltered
              </span>
            </div>
          </div>
          <div className="text-[10px] text-gray-400 pt-2 border-t border-gray-100 flex items-center gap-1 uppercase tracking-wider">
            <Info className="w-3 h-3 text-gray-400" />
            <span>Detour Delta: <strong>+{activeRoute.detourPenaltyMin} min</strong> (Zero excessive detour)</span>
          </div>
        </div>
      </div>

      {/* Route Options Comparison Section */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase tracking-widest text-gray-400 font-bold block mb-0.5">
              Transit Comparison
            </span>
            <h2 className="text-base font-light text-gray-900">
              Alternative Route Choices & Real-Time Trade-offs
            </h2>
          </div>
          <span className="text-[11px] text-gray-400 uppercase tracking-wider">
            Select a route card to view path
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {plan.routes.map((route) => {
            const isSelected = route.id === activeRoute.id;
            const isRainSafe = route.type === 'sheltered_weather';
            const isLifestyle = route.type === 'lifestyle_enrichment';

            return (
              <div
                key={route.id}
                onClick={() => onSelectRoute(route.id)}
                id={`route-card-${route.id}`}
                className={`relative border p-5 cursor-pointer transition-all flex flex-col justify-between gap-4 ${
                  isSelected
                    ? 'border-black bg-white shadow-md ring-1 ring-black'
                    : 'border-gray-200 bg-white hover:border-gray-300'
                }`}
              >
                {/* Header Tag */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className={`text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 ${
                      isRainSafe
                        ? 'bg-blue-50 text-blue-700'
                        : isLifestyle
                        ? 'bg-amber-50 text-amber-900'
                        : 'bg-gray-100 text-gray-800'
                    }`}>
                      {isRainSafe ? 'Rain-Safe Priority' : isLifestyle ? 'Lifestyle Enclave' : 'Direct Commute'}
                    </span>
                    <h3 className="text-sm font-semibold text-gray-900 mt-2">
                      {route.title}
                    </h3>
                  </div>

                  {isSelected && (
                    <div className="w-2 h-2 rounded-full bg-black shrink-0 mt-1" />
                  )}
                </div>

                <p className="text-xs text-gray-600 leading-relaxed italic">
                  {route.summary}
                </p>

                {/* Key Metrics */}
                <div className="grid grid-cols-3 gap-2 bg-gray-50 p-2.5 border border-gray-100 text-center text-xs">
                  <div>
                    <div className="text-[9px] uppercase tracking-widest text-gray-400">Duration</div>
                    <div className="font-semibold text-gray-900 mt-0.5">
                      {route.totalDurationMin}m
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] uppercase tracking-widest text-gray-400">Shelter</div>
                    <div className="font-semibold text-gray-900 mt-0.5">
                      {route.shelteredPercentage}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] uppercase tracking-widest text-gray-400">Penalty</div>
                    <div className="font-semibold text-gray-900 mt-0.5">
                      +{route.detourPenaltyMin}m
                    </div>
                  </div>
                </div>

                {/* Why this route explanation */}
                <div className="text-[11px] text-gray-500 leading-normal bg-gray-50 p-2.5 border border-gray-100">
                  <strong className="text-gray-800 uppercase text-[9px] tracking-wider block mb-0.5">Rationale:</strong>
                  {route.whyThisRoute}
                </div>

                {/* Cost & Action */}
                <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
                  <span className="text-gray-500 text-[11px]">
                    Est. Transit Fare: <strong className="text-black">S${route.estimatedCostSGD.toFixed(2)}</strong>
                  </span>
                  <span className={`text-[10px] uppercase font-bold tracking-wider ${isSelected ? 'text-black' : 'text-gray-400'}`}>
                    {isSelected ? 'Active Selection' : 'Select Path →'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Route Turn-by-Turn Guidance */}
      <div className="bg-white border border-gray-200 p-6 shadow-sm flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
          <div>
            <span className="text-[10px] uppercase tracking-widest text-gray-400 font-bold block mb-0.5">
              Turn-by-turn Navigation
            </span>
            <h3 className="text-base font-light text-gray-900">
              Directions: {activeRoute.title}
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              {activeRoute.legs.length} transit segments • {activeRoute.shelteredPercentage}% protected from tropical rain
            </p>
          </div>
          <span className="text-xs font-mono font-bold bg-black text-white px-3 py-1 uppercase tracking-wider">
            Total {activeRoute.totalDurationMin} MINS
          </span>
        </div>

        <div className="flex flex-col gap-3">
          {activeRoute.legs.map((leg, idx) => (
            <div
              key={idx}
              className="flex items-start gap-4 p-3.5 border border-gray-100 bg-gray-50 hover:bg-white transition-colors"
            >
              <div className="w-6 h-6 bg-black text-white font-bold text-xs flex items-center justify-center shrink-0">
                {idx + 1}
              </div>

              <div className="flex-1 flex flex-col gap-1">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-medium text-gray-900">
                    {leg.instruction}
                  </span>
                  <div className="flex items-center gap-2">
                    {leg.isCovered ? (
                      <span className="text-[9px] font-bold uppercase tracking-wider bg-blue-50 text-blue-600 px-2 py-0.5 flex items-center gap-1">
                        <Umbrella className="w-2.5 h-2.5" /> Sheltered Pass
                      </span>
                    ) : (
                      <span className="text-[9px] font-bold uppercase tracking-wider bg-amber-50 text-amber-800 px-2 py-0.5 flex items-center gap-1">
                        <AlertTriangle className="w-2.5 h-2.5" /> Outdoor Path
                      </span>
                    )}
                    <span className="text-xs font-mono text-gray-500 font-medium">
                      {leg.durationMin}m ({leg.distanceMeters}m)
                    </span>
                  </div>
                </div>

                <div className="text-[11px] text-gray-400 flex items-center gap-2 uppercase tracking-wider">
                  <span>From: <strong className="text-gray-700">{leg.startName}</strong></span>
                  <span>➔</span>
                  <span>To: <strong className="text-gray-700">{leg.endName}</strong></span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Suggested Itinerary Timeline */}
      <div className="bg-white border border-gray-200 p-6 sm:p-7 shadow-sm flex flex-col gap-5">
        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
          <div>
            <span className="text-[10px] uppercase tracking-widest text-gray-400 font-bold block mb-0.5">
              Curated Schedule
            </span>
            <h3 className="text-base font-light text-gray-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-gray-400" />
              Singapore Lifestyle Timeline
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Seamlessly scheduled culinary stops, cultural landmarks, and public transit connections
            </p>
          </div>
          <span className="text-xs bg-gray-100 text-gray-800 px-3 py-1 font-bold uppercase tracking-wider">
            {plan.itinerary.length} Steps
          </span>
        </div>

        <div className="relative border-l border-gray-200 ml-3 pl-6 flex flex-col gap-6 my-2">
          {plan.itinerary.map((item, idx) => (
            <div key={idx} className="relative group">
              {/* Timeline marker node */}
              <div className="absolute -left-[30px] top-2 w-3 h-3 bg-black border border-white"></div>

              <div className="bg-gray-50 border border-gray-200 p-4 sm:p-5 flex flex-col gap-2 hover:bg-white hover:border-black transition-all">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-black bg-white px-2 py-0.5 border border-gray-200">
                      {item.time}
                    </span>
                    <h4 className="text-sm font-semibold text-gray-900">
                      {item.title}
                    </h4>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    {item.isIndoor ? (
                      <span className="bg-white text-gray-700 border border-gray-200 text-[9px] uppercase tracking-wider px-2 py-0.5 font-bold">
                        Indoor / Air-Con
                      </span>
                    ) : (
                      <span className="bg-white text-gray-700 border border-gray-200 text-[9px] uppercase tracking-wider px-2 py-0.5 font-bold">
                        Outdoor Enclave
                      </span>
                    )}
                    <span className="font-semibold text-gray-900">
                      {formatCurrency(item.estimatedCostSGD)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs text-gray-500 uppercase tracking-wider text-[10px]">
                  <MapPin className="w-3 h-3 text-gray-400" />
                  <span>{item.locationName}</span>
                  <span>•</span>
                  <span>{item.category}</span>
                  <span>•</span>
                  <span>{item.estimatedDurationMin} mins</span>
                </div>

                <p className="text-xs text-gray-700 leading-relaxed italic mt-1">
                  {item.description}
                </p>

                {item.lifestyleTips && item.lifestyleTips.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-gray-200/60 flex flex-col gap-1">
                    {item.lifestyleTips.map((tip, tipIdx) => (
                      <div key={tipIdx} className="text-[11px] text-gray-600 flex items-start gap-1.5">
                        <span className="text-black font-bold">▪</span>
                        <span>{tip}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Singapore Customs Box */}
      <div className="bg-white border border-gray-200 p-6 shadow-sm flex flex-col gap-3">
        <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400 flex items-center gap-2">
          <Coffee className="w-3.5 h-3.5 text-gray-500" />
          Essential Singapore Lifestyle & Transit Customs
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-1">
          {plan.singaporeInsiderTips.map((tip, idx) => (
            <div key={idx} className="bg-gray-50 p-3.5 border border-gray-100 text-xs text-gray-700 flex items-start gap-2.5">
              <span className="text-gray-400 font-mono font-bold text-[10px] mt-0.5">0{idx + 1}</span>
              <span className="leading-relaxed">{tip}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Action Footer */}
      <div className="bg-white border border-gray-200 p-5 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="text-xs text-gray-500">
          Want to change locations, adjust your budget, or start fresh?
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={onBackToPlanner}
            id="btn-bottom-back-planner"
            className="bg-black text-white text-xs font-bold py-2.5 px-4 uppercase tracking-widest hover:bg-gray-800 transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Map & Inputs View</span>
          </button>
          <button
            onClick={onClosePlan}
            id="btn-bottom-close-plan"
            className="bg-white border border-gray-300 text-gray-700 hover:text-red-600 hover:border-red-300 text-xs font-semibold py-2.5 px-3.5 uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close & Reset Itinerary</span>
          </button>
        </div>
      </div>
    </div>
  );
};
