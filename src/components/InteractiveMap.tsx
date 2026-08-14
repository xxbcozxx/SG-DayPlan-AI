import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { RouteOption, WeatherCondition } from '../types';
import { SG_KEY_LOCATIONS } from '../data/singaporeData';
import { Layers, ShieldCheck, CloudRain, Utensils, Train, Sparkles } from 'lucide-react';

interface InteractiveMapProps {
  activeRoute?: RouteOption;
  routes?: RouteOption[];
  onSelectRoute?: (routeId: string) => void;
  weatherStations?: WeatherCondition[];
  originText?: string;
  destinationText?: string;
}

export const InteractiveMap: React.FC<InteractiveMapProps> = ({
  activeRoute,
  routes = [],
  onSelectRoute,
  weatherStations = [],
  originText,
  destinationText,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [showWeatherRadar, setShowWeatherRadar] = useState(true);
  const [showShelteredWalkways, setShowShelteredWalkways] = useState(true);
  const [showHawkers, setShowHawkers] = useState(true);
  const [showMrtStations, setShowMrtStations] = useState(true);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    // Centered on Singapore Central Area
    const map = L.map(mapContainerRef.current, {
      center: [1.290270, 103.851959],
      zoom: 14,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    // CartoDB Positron clean minimalist base tiles
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>, &copy; <a href="https://carto.com/">CARTO</a>',
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    layerGroupRef.current = layerGroup;
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Update Layers & Overlays when state changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();
    const bounds = L.latLngBounds([]);

    // 1. Weather Storm Radar Circles
    if (showWeatherRadar && weatherStations.length > 0) {
      weatherStations.forEach(st => {
        if (st.rainChance >= 50) {
          const color = st.rainIntensity === 'heavy' ? '#3B82F6' : '#60A5FA';
          const radius = st.rainIntensity === 'heavy' ? 1200 : 800;

          const circle = L.circle([st.lat, st.lng], {
            color: color,
            fillColor: color,
            fillOpacity: 0.15,
            weight: 1.5,
            dashArray: '4, 4',
          });

          circle.bindPopup(`
            <div class="text-xs">
              <strong class="text-gray-900 flex items-center gap-1 font-semibold">
                🌧️ 2-Hr Nowcast: ${st.area}
              </strong>
              <div class="mt-1 text-gray-600">Condition: <strong>${st.forecast}</strong></div>
              <div>Rain probability: <span class="text-blue-600 font-bold">${st.rainChance}%</span> (${st.tempC}°C)</div>
              <div class="text-[10px] text-gray-400 mt-1 uppercase tracking-wider">Source: data.gov.sg</div>
            </div>
          `);
          layerGroup.addLayer(circle);
        }
      });
    }

    // 2. Underground & Sheltered Walkways (OneMap / SLA Data)
    if (showShelteredWalkways) {
      // Orchard Underpass Linkway
      const orchardUnderpass = L.polyline([
        [1.3040, 103.8318],
        [1.3025, 103.8345],
        [1.3010, 103.8375],
        [1.3003, 103.8390],
      ], {
        color: '#10B981',
        weight: 5,
        opacity: 0.8,
        dashArray: '3, 6',
      }).bindPopup(`<strong>OneMap Sheltered: Orchard Underpass Network</strong><br/>100% weather-proof climate-controlled linkway.`);
      layerGroup.addLayer(orchardUnderpass);

      // CityLink Mall Underpass Linkway
      const cityLinkUnderpass = L.polyline([
        [1.2931, 103.8522],
        [1.2925, 103.8550],
        [1.2933, 103.8604],
      ], {
        color: '#10B981',
        weight: 5,
        opacity: 0.8,
        dashArray: '3, 6',
      }).bindPopup(`<strong>OneMap Sheltered: CityLink Mall Underground Concourse</strong><br/>Connects City Hall MRT ➔ Esplanade & Suntec City.`);
      layerGroup.addLayer(cityLinkUnderpass);

      // Marina Bay Financial to Telok Ayer / Raffles Concourse
      const marinaUnderpass = L.polyline([
        [1.2818, 103.8591],
        [1.2822, 103.8486],
        [1.2806, 103.8504],
      ], {
        color: '#10B981',
        weight: 5,
        opacity: 0.8,
        dashArray: '3, 6',
      }).bindPopup(`<strong>Downtown Sheltered Canopy & Subterranean Concourse</strong><br/>Direct covered access to Lau Pa Sat & Telok Ayer.`);
      layerGroup.addLayer(marinaUnderpass);
    }

    // 3. MRT Stations
    if (showMrtStations) {
      SG_KEY_LOCATIONS.filter(l => l.category === 'mrt').forEach(mrt => {
        const mrtMarker = L.circleMarker([mrt.lat, mrt.lng], {
          radius: 4.5,
          color: '#111827',
          fillColor: '#FFFFFF',
          fillOpacity: 1,
          weight: 2,
        }).bindPopup(`
          <div class="text-xs">
            <span class="font-bold text-gray-900">🚇 ${mrt.name}</span>
            <div class="text-[10px] text-emerald-700 uppercase tracking-wider font-semibold mt-0.5">Covered Linkway Access</div>
          </div>
        `);
        layerGroup.addLayer(mrtMarker);
      });
    }

    // 4. Hawkers & Key Spots
    if (showHawkers) {
      SG_KEY_LOCATIONS.filter(l => l.category === 'hawker').forEach(hw => {
        const hwMarker = L.circleMarker([hw.lat, hw.lng], {
          radius: 5,
          color: '#000000',
          fillColor: '#F3F4F6',
          fillOpacity: 1,
          weight: 1.5,
        }).bindPopup(`
          <div class="text-xs">
            <span class="font-bold text-gray-900">🍲 ${hw.name}</span>
            <div class="text-[11px] text-gray-500">${hw.address || 'Singapore'}</div>
            <div class="text-[10px] text-emerald-600 font-semibold mt-0.5 uppercase tracking-wider">✓ Sheltered Seating</div>
          </div>
        `);
        layerGroup.addLayer(hwMarker);
      });
    }

    // 5. Active and Alternative Routes
    if (routes.length > 0) {
      routes.forEach(route => {
        const isCurrentActive = activeRoute?.id === route.id;
        const color = isCurrentActive ? '#000000' : '#9CA3AF';

        route.legs.forEach(leg => {
          if (leg.coordinates && leg.coordinates.length > 0) {
            const poly = L.polyline(leg.coordinates, {
              color: color,
              weight: isCurrentActive ? 4 : 2,
              opacity: isCurrentActive ? 1 : 0.4,
              dashArray: leg.mode === 'SHELTERED_WALK' || leg.mode === 'UNDERGROUND_LINK' ? '4, 6' : undefined,
            });

            poly.bindPopup(`
              <div class="text-xs">
                <div class="font-bold text-black uppercase tracking-wider text-[11px]">${route.title}</div>
                <div class="mt-1 text-gray-700">${leg.instruction}</div>
                <div class="text-gray-400 text-[10px] uppercase tracking-wider mt-0.5">${leg.durationMin} mins (${leg.distanceMeters}m) • ${leg.isCovered ? 'Sheltered Linkway' : 'Outdoor Path'}</div>
              </div>
            `);

            poly.on('click', () => {
              if (onSelectRoute) onSelectRoute(route.id);
            });

            layerGroup.addLayer(poly);

            leg.coordinates.forEach(coord => {
              bounds.extend(coord);
            });
          }
        });
      });
    }

    // 6. Highlight Origin & Destination Pins
    if (activeRoute && activeRoute.legs.length > 0) {
      const firstLeg = activeRoute.legs[0];
      const lastLeg = activeRoute.legs[activeRoute.legs.length - 1];

      const startCoord = firstLeg.coordinates[0];
      const endCoord = lastLeg.coordinates[lastLeg.coordinates.length - 1];

      if (startCoord) {
        const originPin = L.circleMarker(startCoord, {
          radius: 7,
          color: '#000000',
          fillColor: '#FFFFFF',
          fillOpacity: 1,
          weight: 3,
        }).bindPopup(`<strong>Origin:</strong> ${originText || firstLeg.startName}`);
        layerGroup.addLayer(originPin);
        bounds.extend(startCoord);
      }

      if (endCoord) {
        const destPin = L.circleMarker(endCoord, {
          radius: 7,
          color: '#000000',
          fillColor: '#000000',
          fillOpacity: 1,
          weight: 3,
        }).bindPopup(`<strong>Destination:</strong> ${destinationText || lastLeg.endName}`);
        layerGroup.addLayer(destPin);
        bounds.extend(endCoord);
      }
    }

    // Auto fit map view to route bounds
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
    }
  }, [activeRoute, routes, showWeatherRadar, showShelteredWalkways, showHawkers, showMrtStations, weatherStations, originText, destinationText, onSelectRoute]);

  return (
    <div className="relative w-full h-full min-h-[440px] overflow-hidden border border-gray-200 shadow-sm bg-white flex flex-col">
      {/* Top Floating ETA Card in Clean Minimalism style */}
      {activeRoute && (
        <div className="absolute top-4 right-4 z-[400] bg-white p-4 shadow-xl border border-gray-100 flex flex-col gap-1 rounded-sm min-w-[160px]">
          <span className="text-[9px] uppercase tracking-widest text-gray-400 font-semibold">Arrival ETA</span>
          <span className="text-2xl font-light text-gray-900">
            {activeRoute.totalDurationMin} <span className="text-sm text-gray-400">MIN</span>
          </span>
          <div className="flex items-center gap-1.5 mt-1">
            <span className="text-[10px] bg-gray-100 px-2 py-0.5 text-gray-600 font-medium">Public Transit</span>
            <span className="text-[10px] bg-blue-50 px-2 py-0.5 text-blue-600 font-bold">
              {activeRoute.shelteredPercentage}% Sheltered
            </span>
          </div>
        </div>
      )}

      {/* Map Control Bar Overlay (Left Top) */}
      <div className="absolute top-4 left-4 z-[400] bg-white/95 backdrop-blur-xs border border-gray-200 p-2.5 shadow-sm text-xs flex flex-col gap-2 max-w-[200px]">
        <div className="flex items-center gap-1 text-gray-900 font-bold uppercase tracking-wider text-[10px] pb-1.5 border-b border-gray-100">
          <Layers className="w-3 h-3 text-gray-400" />
          <span>Singapore Overlays</span>
        </div>

        <label className="flex items-center gap-2 text-gray-600 hover:text-black cursor-pointer text-[11px]">
          <input
            type="checkbox"
            checked={showWeatherRadar}
            onChange={(e) => setShowWeatherRadar(e.target.checked)}
            className="text-black focus:ring-0"
          />
          <span className="flex items-center gap-1">
            <CloudRain className="w-3 h-3 text-blue-500" />
            2-Hr Rain Radar
          </span>
        </label>

        <label className="flex items-center gap-2 text-gray-600 hover:text-black cursor-pointer text-[11px]">
          <input
            type="checkbox"
            checked={showShelteredWalkways}
            onChange={(e) => setShowShelteredWalkways(e.target.checked)}
            className="text-black focus:ring-0"
          />
          <span className="flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-emerald-600" />
            OneMap Sheltered
          </span>
        </label>

        <label className="flex items-center gap-2 text-gray-600 hover:text-black cursor-pointer text-[11px]">
          <input
            type="checkbox"
            checked={showHawkers}
            onChange={(e) => setShowHawkers(e.target.checked)}
            className="text-black focus:ring-0"
          />
          <span className="flex items-center gap-1">
            <Utensils className="w-3 h-3 text-amber-500" />
            Hawkers & Dining
          </span>
        </label>

        <label className="flex items-center gap-2 text-gray-600 hover:text-black cursor-pointer text-[11px]">
          <input
            type="checkbox"
            checked={showMrtStations}
            onChange={(e) => setShowMrtStations(e.target.checked)}
            className="text-black focus:ring-0"
          />
          <span className="flex items-center gap-1">
            <Train className="w-3 h-3 text-gray-700" />
            MRT Concourse
          </span>
        </label>
      </div>

      {/* Bottom Floating Stats Strip from Design Theme */}
      {activeRoute && (
        <div className="absolute bottom-4 left-4 z-[400] flex flex-wrap gap-2">
          <div className="bg-white px-3.5 py-2.5 border border-gray-100 shadow-sm">
            <p className="text-[9px] uppercase tracking-widest text-gray-400 mb-0.5 font-semibold">Sheltered Pass</p>
            <p className="text-xs font-semibold text-gray-900">{activeRoute.shelteredPercentage}% Covered</p>
          </div>
          <div className="bg-white px-3.5 py-2.5 border border-gray-100 shadow-sm">
            <p className="text-[9px] uppercase tracking-widest text-gray-400 mb-0.5 font-semibold">Detour Penalty</p>
            <p className="text-xs font-semibold text-gray-900">+{activeRoute.detourPenaltyMin} mins</p>
          </div>
          <div className="bg-white px-3.5 py-2.5 border border-gray-100 shadow-sm">
            <p className="text-[9px] uppercase tracking-widest text-gray-400 mb-0.5 font-semibold">Est. Transit Fare</p>
            <p className="text-xs font-semibold text-gray-900">${activeRoute.estimatedCostSGD.toFixed(2)} SGD</p>
          </div>
        </div>
      )}

      {/* Leaflet container */}
      <div ref={mapContainerRef} className="w-full h-full min-h-[440px]" />
    </div>
  );
};
