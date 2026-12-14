import { useMemo, useState } from 'react';
import {
  Crosshair,
  Heart,
  List,
  Map as MapIcon,
  Search,
  Shield,
  SlidersHorizontal,
  Star,
  Zap,
} from 'lucide-react';
import type { ParkingListing, SearchFilters } from '../types/parkly.ts';
import {
  CITY_COORDINATES,
  estimateDriveMinutes,
  formatInr,
  haversineKm,
} from '../utils/format.ts';
import { ParkingMap, usePlaceAutocompleteSuggestions, type PlaceSuggestionItem } from './ParkingMap.tsx';

interface FindParkingViewProps {
  listings: ParkingListing[];
  isLoading: boolean;
  filters: SearchFilters;
  onFiltersChange: (next: SearchFilters) => void;
  favoriteIds: number[];
  onToggleFavorite: (listingId: number) => void;
  onSelectSpot: (listing: ParkingListing) => void;
  quotaExceeded: boolean;
}

export function FindParkingView({
  listings,
  isLoading,
  filters,
  onFiltersChange,
  favoriteIds,
  onToggleFavorite,
  onSelectSpot,
  quotaExceeded,
}: FindParkingViewProps) {
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');
  const [showFilterDrawer, setShowFilterDrawer] = useState(false);
  const [highlightedId, setHighlightedId] = useState<number | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [customCenter, setCustomCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const hasMapsKey = Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY) && !quotaExceeded;
  const { suggestions, resetSession } = usePlaceAutocompleteSuggestions(
    hasMapsKey && showSuggestions ? filters.query : '',
  );

  const mapCenter = useMemo(() => {
    if (customCenter) return customCenter;
    if (userLocation) return userLocation;
    const cityEntry = CITY_COORDINATES[filters.city] ?? CITY_COORDINATES.All;
    return { lat: cityEntry.lat, lng: cityEntry.lng };
  }, [customCenter, userLocation, filters.city]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGeoMessage('Geolocation is not supported by your browser.');
      return;
    }
    setGeoMessage('Detecting approximate location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(coords);
        setCustomCenter(coords);
        onFiltersChange({ ...filters, city: 'All', query: '' });
        setGeoMessage('Centered on your current location.');
      },
      () => {
        setGeoMessage('Location permission denied. Showing city hubs instead.');
      },
      { timeout: 8000 },
    );
  };

  const handlePickPlaceSuggestion = async (suggestion: PlaceSuggestionItem) => {
    const pred = suggestion.placePrediction;
    if (!pred) return;
    try {
      const place = pred.toPlace();
      await place.fetchFields({ fields: ['location', 'formattedAddress', 'displayName'] });
      if (place.location) {
        const loc = { lat: place.location.lat(), lng: place.location.lng() };
        setCustomCenter(loc);
        onFiltersChange({
          ...filters,
          city: 'All',
          query: pred.text.text,
        });
      }
      setShowSuggestions(false);
      resetSession();
    } catch {
      onFiltersChange({ ...filters, query: pred.text.text });
      setShowSuggestions(false);
    }
  };

  const filteredListings = useMemo(() => {
    return listings
      .map((spot) => {
        const dist = haversineKm(mapCenter.lat, mapCenter.lng, spot.latitude, spot.longitude);
        return { ...spot, distanceKm: dist };
      })
      .filter((spot) => {
        if (filters.city !== 'All' && spot.city !== filters.city) return false;
        if (filters.query.trim()) {
          const term = filters.query.trim().toLowerCase();
          const matchText =
            spot.title.toLowerCase().includes(term) ||
            spot.neighborhood.toLowerCase().includes(term) ||
            spot.city.toLowerCase().includes(term) ||
            spot.address.toLowerCase().includes(term);
          if (!matchText && !customCenter) return false;
        }
        if (spot.hourlyPrice > filters.maxPrice) return false;
        if (filters.coveredOnly && !spot.isCovered) return false;
        if (filters.evOnly && !spot.hasEvCharging) return false;
        if (filters.securityOnly && !spot.hasCctv && !spot.hasSecurityGuard) return false;
        if (filters.is24x7Only && !spot.is24x7) return false;
        if (filters.instantBookOnly && !spot.instantBook) return false;
        if (filters.vehicleType !== 'all' && !spot.vehicleCompatibility.includes(filters.vehicleType)) {
          return false;
        }
        if (filters.maxDistanceKm < 50 && spot.distanceKm > filters.maxDistanceKm) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
  }, [listings, filters, mapCenter, customCenter]);

  const resetAllFilters = () => {
    setCustomCenter(null);
    onFiltersChange({
      ...filters,
      query: '',
      city: 'All',
      vehicleType: 'all',
      maxPrice: 250,
      maxDistanceKm: 50,
      coveredOnly: false,
      evOnly: false,
      securityOnly: false,
      is24x7Only: false,
      instantBookOnly: false,
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12">
      {/* Search & Timing Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* Destination Input + Autocomplete */}
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.query}
              onFocus={() => setShowSuggestions(true)}
              onChange={(e) => {
                setCustomCenter(null);
                setShowSuggestions(true);
                onFiltersChange({ ...filters, query: e.target.value });
              }}
              placeholder="Search Indiranagar, BKC, CyberHub..."
              className="w-full h-11 pl-10 pr-10 rounded-xl border border-slate-200 bg-slate-50/70 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#10B981]/30 focus:border-[#10B981]"
            />
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              title="Use current location"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg hover:bg-slate-200/70 flex items-center justify-center text-slate-600 cursor-pointer"
            >
              <Crosshair className="w-4 h-4" />
            </button>

            {showSuggestions && suggestions.length > 0 && (
              <ul className="absolute left-0 right-0 top-12 bg-white border border-slate-200 rounded-xl shadow-xl z-40 divide-y divide-slate-100 max-h-56 overflow-y-auto">
                {suggestions.map((s) => {
                  const pred = s.placePrediction;
                  if (!pred) return null;
                  return (
                    <li key={pred.placeId || pred.text.text}>
                      <button
                        type="button"
                        onClick={() => void handlePickPlaceSuggestion(s)}
                        className="w-full text-left px-3.5 py-2.5 text-xs text-[#0F172A] hover:bg-emerald-50 cursor-pointer"
                      >
                        {pred.text.text}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* City Selector */}
          <div className="md:col-span-2">
            <select
              aria-label="City"
              value={filters.city}
              onChange={(e) => {
                setCustomCenter(null);
                onFiltersChange({ ...filters, city: e.target.value });
              }}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#10B981]"
            >
              <option value="All">All Cities</option>
              <option value="Bengaluru">Bengaluru</option>
              <option value="Mumbai">Mumbai</option>
              <option value="Delhi NCR">Delhi NCR</option>
            </select>
          </div>

          {/* Date & Time */}
          <div className="md:col-span-2">
            <input
              type="date"
              aria-label="Parking Date"
              value={filters.date}
              onChange={(e) => onFiltersChange({ ...filters, date: e.target.value })}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm text-[#0F172A] tabular-nums"
            />
          </div>

          <div className="md:col-span-2 grid grid-cols-2 gap-2">
            <input
              type="time"
              aria-label="Arrival Time"
              value={filters.arrivalTime}
              onChange={(e) => onFiltersChange({ ...filters, arrivalTime: e.target.value })}
              className="w-full h-11 px-2.5 rounded-xl border border-slate-200 bg-white text-xs text-[#0F172A] tabular-nums"
            />
            <select
              aria-label="Duration"
              value={filters.durationHours}
              onChange={(e) => onFiltersChange({ ...filters, durationHours: Number(e.target.value) })}
              className="w-full h-11 px-2 rounded-xl border border-slate-200 bg-white text-xs text-[#0F172A] tabular-nums"
            >
              <option value={1}>1 hr</option>
              <option value={2}>2 hrs</option>
              <option value={3}>3 hrs</option>
              <option value={4}>4 hrs</option>
              <option value={8}>8 hrs</option>
              <option value={24}>1 day</option>
            </select>
          </div>

          {/* Vehicle Type & Filters Toggle */}
          <div className="md:col-span-2 flex items-center gap-2">
            <select
              aria-label="Vehicle Type"
              value={filters.vehicleType}
              onChange={(e) =>
                onFiltersChange({
                  ...filters,
                  vehicleType: e.target.value as SearchFilters['vehicleType'],
                })
              }
              className="flex-1 h-11 px-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#0F172A]"
            >
              <option value="all">All Vehicles</option>
              <option value="car">Car</option>
              <option value="suv">SUV</option>
              <option value="ev">EV</option>
              <option value="bike">Bike</option>
            </select>
            <button
              type="button"
              onClick={() => setShowFilterDrawer(!showFilterDrawer)}
              className={`h-11 px-3.5 rounded-xl border text-sm font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                showFilterDrawer
                  ? 'bg-[#0F172A] text-white border-[#0F172A]'
                  : 'bg-white text-[#0F172A] border-slate-200 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="hidden sm:inline">Filters</span>
            </button>
          </div>
        </div>

        {/* Quick Filter Bar & Mobile View Toggle */}
        <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { key: 'coveredOnly', label: 'Covered' },
              { key: 'evOnly', label: 'EV Charging' },
              { key: 'securityOnly', label: 'CCTV / Guard' },
              { key: 'is24x7Only', label: '24/7 Access' },
              { key: 'instantBookOnly', label: 'Instant Book' },
            ].map((item) => {
              const active = Boolean(filters[item.key as keyof SearchFilters]);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() =>
                    onFiltersChange({
                      ...filters,
                      [item.key]: !active,
                    })
                  }
                  className={`h-8 px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#10B981] text-white border-[#10B981]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Mobile Map / List Switcher */}
          <div className="lg:hidden flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setMobileView('list')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                mobileView === 'list' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-slate-600'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>List ({filteredListings.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileView('map')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                mobileView === 'map' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-slate-600'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>Map</span>
            </button>
          </div>
        </div>

        {/* Expanded Price & Distance Filter Controls */}
        {showFilterDrawer && (
          <div className="mt-4 pt-4 border-t border-slate-100 grid sm:grid-cols-3 gap-6 items-center">
            <div>
              <div className="flex justify-between text-xs font-medium text-slate-600 mb-1.5">
                <span>Max Hourly Price</span>
                <span className="font-bold text-[#0F172A] tabular-nums">
                  {formatInr(filters.maxPrice)}/hr
                </span>
              </div>
              <input
                type="range"
                min={40}
                max={250}
                step={10}
                value={filters.maxPrice}
                onChange={(e) => onFiltersChange({ ...filters, maxPrice: Number(e.target.value) })}
                className="w-full accent-[#10B981]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-slate-600 mb-1.5">
                <span>Max Distance Radius</span>
                <span className="font-bold text-[#0F172A] tabular-nums">
                  {filters.maxDistanceKm >= 50 ? 'Any distance' : `${filters.maxDistanceKm} km`}
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={50}
                step={2}
                value={filters.maxDistanceKm}
                onChange={(e) =>
                  onFiltersChange({ ...filters, maxDistanceKm: Number(e.target.value) })
                }
                className="w-full accent-[#10B981]"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={resetAllFilters}
                className="h-9 px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          </div>
        )}

        {geoMessage && <p className="mt-2 text-xs text-slate-500">{geoMessage}</p>}
      </div>

      {/* Main Split Map + List Results */}
      <div className="mt-6 grid lg:grid-cols-12 gap-6 items-start">
        {/* Listings Column */}
        <div
          className={`lg:col-span-6 space-y-4 ${
            mobileView === 'map' ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-medium text-[#0F172A] tabular-nums">
              {filteredListings.length} parking spaces available
            </span>
            <span>Sorted by proximity</span>
          </div>

          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-2xl border border-slate-200 p-4 flex gap-4 animate-pulse"
                >
                  <div className="w-28 h-24 rounded-xl bg-slate-200 shrink-0" />
                  <div className="flex-1 space-y-2.5 py-1">
                    <div className="h-4 bg-slate-200 rounded w-2/3" />
                    <div className="h-3 bg-slate-200 rounded w-1/2" />
                    <div className="h-3 bg-slate-200 rounded w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredListings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
              <p className="text-base font-bold text-[#0F172A]">No matching parking spaces</p>
              <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">
                Try increasing your distance radius, switching cities, or clearing active filters.
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-5 h-10 px-5 rounded-xl bg-[#0F172A] text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
              >
                Show All Parking Spots
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredListings.map((spot) => {
                const isFav = favoriteIds.includes(spot.id);
                const isHighlighted = highlightedId === spot.id;
                const dist = spot.distanceKm ?? 0;

                return (
                  <div
                    key={spot.id}
                    onMouseEnter={() => setHighlightedId(spot.id)}
                    onMouseLeave={() => setHighlightedId(null)}
                    className={`bg-white rounded-2xl border p-3.5 sm:p-4 transition-colors ${
                      isHighlighted ? 'border-[#10B981] shadow-sm' : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex gap-4">
                      <button
                        type="button"
                        onClick={() => onSelectSpot(spot)}
                        className="w-28 sm:w-36 aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 shrink-0 cursor-pointer"
                      >
                        <img
                          src={spot.photos[0] || '/src/assets/images/spot_driveway_villa_1796970808386.jpg'}
                          alt={spot.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>

                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => onSelectSpot(spot)}
                              className="text-left min-w-0 cursor-pointer"
                            >
                              <p className="text-xs text-slate-500">
                                {spot.neighborhood} · {spot.city} · {dist} km ({estimateDriveMinutes(dist)} min)
                              </p>
                              <h3 className="text-sm sm:text-base font-bold text-[#0F172A] mt-0.5 truncate">
                                {spot.title}
                              </h3>
                            </button>

                            <button
                              type="button"
                              onClick={() => onToggleFavorite(spot.id)}
                              aria-label={isFav ? 'Remove from saved' : 'Save spot'}
                              className="w-9 h-9 rounded-lg hover:bg-slate-100 flex items-center justify-center shrink-0 cursor-pointer"
                            >
                              <Heart
                                className={`w-4 h-4 ${
                                  isFav ? 'fill-rose-500 text-rose-500' : 'text-slate-400'
                                }`}
                              />
                            </button>
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600">
                            <span>{spot.isCovered ? 'Covered' : 'Uncovered'}</span>
                            <span aria-hidden="true">·</span>
                            <span>{spot.vehicleCompatibility.map((v) => v.toUpperCase()).join('/')}</span>
                            {spot.hasEvCharging && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#059669] font-medium inline-flex items-center gap-0.5">
                                  <Zap className="w-3 h-3" />
                                  EV Charger
                                </span>
                              </>
                            )}
                            {(spot.hasCctv || spot.hasSecurityGuard) && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-0.5">
                                  <Shield className="w-3 h-3 text-slate-500" />
                                  {spot.hasSecurityGuard ? 'Guard + CCTV' : 'CCTV'}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                          <div className="flex items-baseline gap-2.5">
                            <span className="text-base font-bold text-[#0F172A] tabular-nums">
                              {formatInr(spot.hourlyPrice)}
                              <span className="text-xs font-normal text-slate-500">/hr</span>
                            </span>
                            <span className="text-xs text-slate-500 tabular-nums">
                              {formatInr(spot.dailyPrice)}/day
                            </span>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1 tabular-nums">
                              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                              {spot.ratingAvg.toFixed(1)}
                            </span>
                            <button
                              type="button"
                              onClick={() => onSelectSpot(spot)}
                              className="h-9 px-3.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                            >
                              {spot.instantBook ? 'Instant Book' : 'View Spot'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Interactive Map Column */}
        <div
          className={`lg:col-span-6 lg:sticky lg:top-20 h-[480px] lg:h-[calc(100vh-120px)] ${
            mobileView === 'list' ? 'hidden lg:block' : 'block'
          }`}
        >
          <ParkingMap
            listings={filteredListings}
            center={mapCenter}
            userLocation={userLocation}
            selectedId={highlightedId}
            onSelectListing={onSelectSpot}
            onHighlightListing={setHighlightedId}
            quotaExceeded={quotaExceeded}
          />
        </div>
      </div>
    </div>
  );
}
