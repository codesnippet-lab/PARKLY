import { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { MapPin, Navigation, Star, Zap } from 'lucide-react';
import type { ParkingListing } from '../types/parkly.ts';
import { estimateDriveMinutes, formatInr, haversineKm } from '../utils/format.ts';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

interface ParkingMapProps {
  listings: ParkingListing[];
  center: { lat: number; lng: number };
  userLocation: { lat: number; lng: number } | null;
  selectedId: number | null;
  onSelectListing: (listing: ParkingListing) => void;
  onHighlightListing: (id: number | null) => void;
  quotaExceeded: boolean;
}

export interface PlaceSuggestionItem {
  placePrediction?: {
    placeId?: string;
    text: { text: string };
    toPlace: () => {
      fetchFields: (opts: { fields: string[] }) => Promise<void>;
      location?: { lat: () => number; lng: () => number } | null;
      formattedAddress?: string;
      displayName?: string;
    };
  };
}

export function usePlaceAutocompleteSuggestions(inputString: string) {
  const placesLib = useMapsLibrary('places');
  const sessionTokenRef = useRef<unknown>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);

  const [suggestions, setSuggestions] = useState<PlaceSuggestionItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const trimmed = inputString.trim();

  useEffect(() => {
    if (!placesLib || !trimmed || trimmed.length < 2) {
      setSuggestions([]);
      setIsLoading(false);
      return;
    }

    const requestKey = trimmed;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;
      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib as unknown as {
        AutocompleteSessionToken: new () => unknown;
        AutocompleteSuggestion: {
          fetchAutocompleteSuggestions: (req: {
            input: string;
            includedRegionCodes?: string[];
            sessionToken?: unknown;
          }) => Promise<{ suggestions?: PlaceSuggestionItem[] }>;
        };
      };
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }
      setIsLoading(true);
      AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmed,
        includedRegionCodes: ['in'],
        sessionToken: sessionTokenRef.current,
      })
        .then((res) => {
          if (cancelled) return;
          setSuggestions(res.suggestions ?? []);
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setSuggestions([]);
          setIsLoading(false);
          const msg = String(err);
          if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, trimmed]);

  const resetSession = useCallback(() => {
    sessionTokenRef.current = null;
    lastFetchedKeyRef.current = null;
    setSuggestions([]);
  }, []);

  return { suggestions, isLoading, resetSession };
}

function MarkerPin({
  listing,
  selected,
  onClick,
  onHover,
}: {
  listing: ParkingListing;
  selected: boolean;
  onClick: (marker: any) => void;
  onHover: (id: number | null) => void;
}) {
  const [markerEl, setMarkerEl] = useState<any>(null);

  return (
    <AdvancedMarker
      ref={setMarkerEl}
      position={{ lat: listing.latitude, lng: listing.longitude }}
      zIndex={selected ? 1000 : 10}
      onClick={() => onClick(markerEl)}
      onMouseEnter={() => onHover(listing.id)}
      onMouseLeave={() => onHover(null)}
    >
      <div
        className={`px-2.5 py-1 rounded-full text-xs font-bold tabular-nums shadow-md border transition-transform cursor-pointer flex items-center gap-1 ${
          selected
            ? 'bg-[#0F172A] text-white border-[#10B981] scale-110'
            : 'bg-white text-[#0F172A] border-slate-200 hover:bg-[#10B981] hover:text-white hover:border-[#10B981]'
        }`}
      >
        {listing.hasEvCharging && <Zap className="w-3 h-3 text-emerald-500" />}
        <span>{formatInr(listing.hourlyPrice)}</span>
      </div>
    </AdvancedMarker>
  );
}

// Clean Interactive Demo Map Fallback when Google Maps API is unavailable or over quota
function DemoFallbackMap({
  listings,
  center,
  userLocation,
  selectedId,
  onSelectListing,
  onHighlightListing,
}: ParkingMapProps) {
  const activeSpot = listings.find((l) => l.id === selectedId) || listings[0] || null;

  // Project lat/lng into clean viewport percentages around center
  const projectPoint = (lat: number, lng: number) => {
    const dx = (lng - center.lng) * 280;
    const dy = (center.lat - lat) * 280;
    const left = Math.min(88, Math.max(12, 50 + dx));
    const top = Math.min(82, Math.max(18, 50 + dy));
    return { left: `${left}%`, top: `${top}%` };
  };

  return (
    <div className="relative w-full h-full min-h-[380px] rounded-2xl overflow-hidden border border-slate-200 bg-[#EEF2F6]">
      {/* Architectural Street Grid Vector Backdrop */}
      <svg
        className="absolute inset-0 w-full h-full opacity-75"
        viewBox="0 0 800 600"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <pattern id="parklyGrid" width="80" height="80" patternUnits="userSpaceOnUse">
            <path d="M 80 0 L 0 0 0 80" fill="none" stroke="#CBD5E1" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="800" height="600" fill="url(#parklyGrid)" />
        <path d="M 0 210 Q 320 250 800 180" fill="none" stroke="#FFFFFF" strokeWidth="16" />
        <path d="M 260 0 Q 290 300 240 600" fill="none" stroke="#FFFFFF" strokeWidth="14" />
        <path d="M 540 0 L 580 600" fill="none" stroke="#FFFFFF" strokeWidth="10" />
        <path d="M 0 430 L 800 410" fill="none" stroke="#FFFFFF" strokeWidth="12" />
        <circle cx="400" cy="300" r="145" fill="#10B981" fillOpacity="0.06" stroke="#10B981" strokeOpacity="0.22" strokeDasharray="6 6" />
      </svg>

      <div className="absolute top-3 left-3 z-10 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-600 flex items-center gap-1.5">
        <MapPin className="w-3.5 h-3.5 text-[#10B981]" />
        <span>Sample Interactive Map View</span>
      </div>

      {/* User / Destination Center Marker */}
      <div
        style={{ left: '50%', top: '50%' }}
        className="absolute -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none"
      >
        <div className="w-4 h-4 rounded-full bg-blue-600 border-2 border-white shadow-md" />
      </div>

      {/* Listing Price Pins */}
      {listings.map((spot) => {
        const pos = projectPoint(spot.latitude, spot.longitude);
        const isSelected = spot.id === selectedId;
        return (
          <button
            key={spot.id}
            type="button"
            style={pos}
            onClick={() => onHighlightListing(spot.id)}
            className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 px-2.5 py-1 rounded-full text-xs font-bold tabular-nums shadow-md border transition-transform cursor-pointer ${
              isSelected
                ? 'bg-[#0F172A] text-white border-[#10B981] scale-110 z-30'
                : 'bg-white text-[#0F172A] border-slate-200 hover:bg-[#10B981] hover:text-white'
            }`}
          >
            {formatInr(spot.hourlyPrice)}
          </button>
        );
      })}

      {/* Bottom Floating Spot Preview Card */}
      {activeSpot && (
        <div className="absolute bottom-3 left-3 right-3 z-30 bg-white rounded-2xl border border-slate-200 p-3.5 shadow-lg flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={activeSpot.photos[0] || '/src/assets/images/spot_driveway_villa_1796970808386.jpg'}
              alt={activeSpot.title}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-xl object-cover shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#0F172A] truncate">{activeSpot.title}</p>
              <p className="text-xs text-slate-500 truncate">
                {activeSpot.neighborhood} ·{' '}
                {haversineKm(
                  userLocation?.lat ?? center.lat,
                  userLocation?.lng ?? center.lng,
                  activeSpot.latitude,
                  activeSpot.longitude,
                )}{' '}
                km ({estimateDriveMinutes(
                  haversineKm(
                    userLocation?.lat ?? center.lat,
                    userLocation?.lng ?? center.lng,
                    activeSpot.latitude,
                    activeSpot.longitude,
                  ),
                )}{' '}
                min)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectListing(activeSpot)}
            className="h-10 px-4 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            View Spot
          </button>
        </div>
      )}
    </div>
  );
}

export function ParkingMap(props: ParkingMapProps) {
  const {
    listings,
    center,
    userLocation,
    selectedId,
    onSelectListing,
    onHighlightListing,
    quotaExceeded,
  } = props;

  const [anchorMarker, setAnchorMarker] = useState<any>(null);
  const [infoListing, setInfoListing] = useState<ParkingListing | null>(null);

  if (!MAPS_API_KEY || quotaExceeded) {
    return <DemoFallbackMap {...props} />;
  }

  return (
    <div className="w-full h-full min-h-[420px] rounded-2xl overflow-hidden border border-slate-200 relative">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={center}
        center={center}
        defaultZoom={12}
        gestureHandling="greedy"
        disableDefaultUI={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        {userLocation && (
          <AdvancedMarker position={userLocation} title="Your approximate location">
            <div className="w-4 h-4 rounded-full bg-blue-600 border-2 border-white shadow-md" />
          </AdvancedMarker>
        )}

        {listings.map((spot) => (
          <MarkerPin
            key={spot.id}
            listing={spot}
            selected={selectedId === spot.id}
            onHover={onHighlightListing}
            onClick={(marker) => {
              onHighlightListing(spot.id);
              setAnchorMarker(marker);
              setInfoListing(spot);
            }}
          />
        ))}

        {infoListing && anchorMarker && (
          <InfoWindow
            anchor={anchorMarker}
            onCloseClick={() => {
              setInfoListing(null);
              setAnchorMarker(null);
            }}
          >
            <div className="w-56 p-1">
              <p className="text-xs text-slate-500">
                {infoListing.neighborhood} · {infoListing.city}
              </p>
              <p className="text-sm font-bold text-[#0F172A] mt-0.5">{infoListing.title}</p>
              <div className="flex items-center justify-between mt-2 text-xs">
                <span className="font-bold text-[#059669] tabular-nums">
                  {formatInr(infoListing.hourlyPrice)}/hr
                </span>
                <span className="inline-flex items-center gap-1 text-slate-700 tabular-nums">
                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                  {infoListing.ratingAvg.toFixed(1)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSelectListing(infoListing)}
                className="mt-2.5 w-full py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer flex items-center justify-center gap-1"
              >
                <Navigation className="w-3 h-3" />
                <span>Reserve Spot</span>
              </button>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>
    </div>
  );
}

export function MapsProviderWrapper({ children }: { children: React.ReactNode }) {
  if (!MAPS_API_KEY) {
    return <>{children}</>;
  }
  return (
    <APIProvider apiKey={MAPS_API_KEY} libraries={['places', 'marker']} language="en" region="IN">
      {children}
    </APIProvider>
  );
}
