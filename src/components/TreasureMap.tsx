import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useApiIsLoaded,
  useApiLoadingStatus,
  APILoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Car,
  CloudSun,
  Compass,
  Footprints,
  Layers,
  LocateFixed,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Satellite,
  Star,
  Sunrise,
} from 'lucide-react';
import { DARJEELING_CENTER } from '../data/darjeelingLocations';
import { useQuestStore } from '../store/questStore';
import { Coordinates, DestinationLocation } from '../types/quest';
import { calculateDistanceMeters, formatDistance } from '../utils/questLogic';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

interface MapsPolyline {
  setMap: (map: unknown) => void;
  setOptions: (opts: Record<string, unknown>) => void;
}

type MapsAdvancedMarkerElement = HTMLElement;

interface PlaceEnrichment {
  displayName: string;
  formattedAddress: string;
  rating?: number;
  userRatingCount?: number;
  businessStatus?: string;
  weekdayDescriptions?: string[];
  attributions?: Array<{ provider?: string; providerURI?: string }>;
}

interface RouteOverlayProps {
  origin: Coordinates;
  destination: Coordinates;
  travelMode: 'WALKING' | 'DRIVING';
  onRouteComputed: (summary: {
    distanceMeters: number;
    durationMinutes: number;
    travelMode: 'WALKING' | 'DRIVING';
  } | null) => void;
}

const RouteOverlay: React.FC<RouteOverlayProps> = ({
  origin,
  destination,
  travelMode,
  onRouteComputed,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<MapsPolyline[]>([]);

  useEffect(() => {
    if (!map || !routesLib) return;

    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    let cancelled = false;
    const request = {
      origin,
      destination,
      travelMode,
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
    };

    const RouteClass = (routesLib as unknown as {
      Route?: {
        computeRoutes: (req: unknown) => Promise<{
          routes?: Array<{
            createPolylines: () => MapsPolyline[];
            distanceMeters?: number;
            durationMillis?: number;
            viewport?: unknown;
          }>;
        }>;
      };
    }).Route;

    if (!RouteClass?.computeRoutes) return;

    RouteClass.computeRoutes(request)
      .then((res) => {
        if (cancelled) return;
        const primary = res.routes?.[0];
        if (!primary) {
          onRouteComputed(null);
          return;
        }
        const created = primary.createPolylines();
        created.forEach((line) => {
          line.setOptions({
            strokeColor: travelMode === 'WALKING' ? '#FFB800' : '#10B981',
            strokeOpacity: 0.92,
            strokeWeight: 5,
          });
          line.setMap(map);
        });
        polylinesRef.current = created;

        if (primary.viewport) {
          map.fitBounds(primary.viewport, 64);
        }
        onRouteComputed({
          distanceMeters: primary.distanceMeters ?? calculateDistanceMeters(origin, destination),
          durationMinutes: Math.max(1, Math.round((primary.durationMillis ?? 600_000) / 60_000)),
          travelMode,
        });
      })
      .catch(() => {
        if (!cancelled) {
          onRouteComputed(null);
        }
      });

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, routesLib, origin.lat, origin.lng, destination.lat, destination.lng, travelMode, onRouteComputed]);

  return null;
};

interface PlaceLookupHelperProps {
  selectedLocation: DestinationLocation;
  onPlaceLoaded: (locId: string, info: PlaceEnrichment | null) => void;
}

const PlaceLookupHelper: React.FC<PlaceLookupHelperProps> = ({ selectedLocation, onPlaceLoaded }) => {
  const placesLib = useMapsLibrary('places');
  const cacheRef = useRef<Record<string, PlaceEnrichment | null>>({});

  useEffect(() => {
    if (!placesLib) return;
    if (Object.prototype.hasOwnProperty.call(cacheRef.current, selectedLocation.id)) {
      onPlaceLoaded(selectedLocation.id, cacheRef.current[selectedLocation.id]);
      return;
    }

    const PlaceClass = (placesLib as unknown as {
      Place?: {
        searchByText: (req: Record<string, unknown>) => Promise<{
          places?: Array<{
            displayName?: string;
            formattedAddress?: string;
            rating?: number;
            userRatingCount?: number;
            businessStatus?: string;
            openingHours?: { weekdayDescriptions?: string[] };
            attributions?: Array<{ provider?: string; providerURI?: string }>;
          }>;
        }>;
      };
    }).Place;

    if (!PlaceClass?.searchByText) return;

    let cancelled = false;
    PlaceClass.searchByText({
      textQuery: `${selectedLocation.name} Darjeeling`,
      fields: [
        'displayName',
        'formattedAddress',
        'location',
        'rating',
        'userRatingCount',
        'openingHours',
        'businessStatus',
      ],
      locationBias: selectedLocation.coords,
      maxResultCount: 1,
      language: 'en',
      region: 'IN',
      internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
    })
      .then((res) => {
        if (cancelled) return;
        const p = res.places?.[0];
        if (!p) {
          cacheRef.current[selectedLocation.id] = null;
          onPlaceLoaded(selectedLocation.id, null);
          return;
        }
        const info: PlaceEnrichment = {
          displayName: p.displayName || selectedLocation.name,
          formattedAddress: p.formattedAddress || 'Darjeeling, West Bengal, India',
          rating: typeof p.rating === 'number' ? p.rating : undefined,
          userRatingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : undefined,
          businessStatus: p.businessStatus,
          weekdayDescriptions: p.openingHours?.weekdayDescriptions,
          attributions: p.attributions,
        };
        cacheRef.current[selectedLocation.id] = info;
        onPlaceLoaded(selectedLocation.id, info);
      })
      .catch(() => {
        if (!cancelled) {
          cacheRef.current[selectedLocation.id] = null;
          onPlaceLoaded(selectedLocation.id, null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, selectedLocation, onPlaceLoaded]);

  return null;
};

interface MarkerItemProps {
  location: DestinationLocation;
  unlocked: boolean;
  selected: boolean;
  onSelect: (loc: DestinationLocation, marker: MapsAdvancedMarkerElement) => void;
}

const CheckpointMarker: React.FC<MarkerItemProps> = ({
  location,
  unlocked,
  selected,
  onSelect,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <AdvancedMarker
      ref={markerRef}
      position={location.coords}
      zIndex={selected ? 1000 : unlocked ? 500 : 100 + location.order}
      title={location.name}
      onClick={() => {
        if (marker) {
          onSelect(location, marker);
        }
      }}
    >
      <div
        className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-semibold border shadow-md transition-transform cursor-pointer ${
          selected
            ? 'bg-[#FFB800] text-[#030712] border-[#F5F1E8] scale-105'
            : unlocked
              ? 'bg-[#10B981] text-[#030712] border-[#F5F1E8]/70'
              : 'bg-[#102E2A] text-[#F5F1E8] border-[#FFB800]/60'
        }`}
      >
        <span className="font-mono-tabular">#{location.order}</span>
        {selected && <span className="max-w-[130px] truncate">{location.name}</span>}
      </div>
    </AdvancedMarker>
  );
};

interface MapsInnerProps {
  locations: DestinationLocation[];
  selectedLocation: DestinationLocation;
  unlockedIds: Set<string>;
  effectiveCoords: Coordinates;
  showRoute: boolean;
  travelMode: 'WALKING' | 'DRIVING';
  mapType: 'roadmap' | 'hybrid';
  onSelectLocation: (id: string) => void;
  onRouteComputed: (summary: {
    distanceMeters: number;
    durationMinutes: number;
    travelMode: 'WALKING' | 'DRIVING';
  } | null) => void;
  onPlaceLoaded: (locId: string, info: PlaceEnrichment | null) => void;
  onFallbackRequested: () => void;
}

const MapsInner: React.FC<MapsInnerProps> = ({
  locations,
  selectedLocation,
  unlockedIds,
  effectiveCoords,
  showRoute,
  travelMode,
  mapType,
  onSelectLocation,
  onRouteComputed,
  onPlaceLoaded,
  onFallbackRequested,
}) => {
  const isLoaded = useApiIsLoaded();
  const status = useApiLoadingStatus();
  const [infoLoc, setInfoLoc] = useState<DestinationLocation | null>(null);
  const [infoMarker, setInfoMarker] = useState<MapsAdvancedMarkerElement | null>(null);

  useEffect(() => {
    if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
      onFallbackRequested();
    }
  }, [status, onFallbackRequested]);

  const handleMarkerClick = useCallback(
    (loc: DestinationLocation, marker: MapsAdvancedMarkerElement) => {
      onSelectLocation(loc.id);
      setInfoLoc(loc);
      setInfoMarker(marker);
    },
    [onSelectLocation]
  );

  if (!isLoaded && status !== APILoadingStatus.LOADING) {
    return null;
  }

  return (
    <GoogleMap
      defaultCenter={selectedLocation.coords}
      center={selectedLocation.coords}
      defaultZoom={13}
      mapId="DEMO_MAP_ID"
      mapTypeId={mapType}
      gestureHandling="greedy"
      disableDefaultUI={false}
      streetViewControl={false}
      fullscreenControl={false}
      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
      className="w-full h-full"
    >
      {locations.map((loc) => (
        <CheckpointMarker
          key={loc.id}
          location={loc}
          unlocked={unlockedIds.has(loc.id)}
          selected={loc.id === selectedLocation.id}
          onSelect={handleMarkerClick}
        />
      ))}

      {/* Live Explorer Position Marker */}
      <AdvancedMarker position={effectiveCoords} zIndex={1200} title="Your Explorer Position">
        <div className="flex items-center justify-center w-8 h-8 rounded-full bg-[#8B5CF6] border-2 border-[#F5F1E8] shadow-lg text-[#F5F1E8]">
          <Navigation className="w-4 h-4" />
        </div>
      </AdvancedMarker>

      <PlaceLookupHelper selectedLocation={selectedLocation} onPlaceLoaded={onPlaceLoaded} />

      {showRoute && (
        <RouteOverlay
          origin={effectiveCoords}
          destination={selectedLocation.coords}
          travelMode={travelMode}
          onRouteComputed={onRouteComputed}
        />
      )}

      {infoLoc && infoMarker && (
        <InfoWindow anchor={infoMarker} onCloseClick={() => setInfoLoc(null)}>
          <div className="p-1.5 text-[#030712] max-w-[220px]">
            <p className="font-bold text-sm">{infoLoc.name}</p>
            <p className="text-xs text-slate-600 mt-0.5">{infoLoc.subtitle}</p>
            <p className="text-xs font-medium text-emerald-700 mt-1">
              {infoLoc.elevationMeters} m · +{infoLoc.baseXp} XP
            </p>
          </div>
        </InfoWindow>
      )}
    </GoogleMap>
  );
};

interface TreasureMapProps {
  quotaExceeded?: boolean;
}

export const TreasureMap: React.FC<TreasureMapProps> = ({ quotaExceeded = false }) => {
  const {
    locations,
    selectedLocationId,
    selectLocation,
    stamps,
    playerCoords,
    demoGpsOverride,
    gpsError,
    liveConditions,
    setPlayerCoords,
    setDemoGpsOverride,
  } = useQuestStore();

  const [mapType, setMapType] = useState<'roadmap' | 'hybrid'>('roadmap');
  const [showRoute, setShowRoute] = useState(false);
  const [travelMode, setTravelMode] = useState<'WALKING' | 'DRIVING'>('WALKING');
  const [routeSummary, setRouteSummary] = useState<{
    distanceMeters: number;
    durationMinutes: number;
    travelMode: 'WALKING' | 'DRIVING';
  } | null>(null);
  const [placeDetailsById, setPlaceDetailsById] = useState<Record<string, PlaceEnrichment | null>>({});
  const [useFallbackMap, setUseFallbackMap] = useState(!MAPS_API_KEY || quotaExceeded);
  const [locationConsentGiven, setLocationConsentGiven] = useState(false);
  const [remoteToolsOpen, setRemoteToolsOpen] = useState(false);

  const selectedLocation = useMemo(
    () => locations.find((l) => l.id === selectedLocationId) || locations[0],
    [locations, selectedLocationId]
  );
  const unlockedIds = useMemo(() => new Set(stamps.map((s) => s.locationId)), [stamps]);

  // Effective explorer coordinates: Remote Preview Override -> Live GPS -> Darjeeling Center
  const effectiveCoords: Coordinates = demoGpsOverride || playerCoords || DARJEELING_CENTER;
  const directDistance = calculateDistanceMeters(effectiveCoords, selectedLocation.coords);
  const selectedPlaceInfo = placeDetailsById[selectedLocation.id] || null;

  useEffect(() => {
    if (quotaExceeded) setUseFallbackMap(true);
  }, [quotaExceeded]);

  useEffect(() => {
    if (!locationConsentGiven || typeof navigator === 'undefined' || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setPlayerCoords(
          {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracyMeters: Math.round(pos.coords.accuracy),
          },
          null
        );
      },
      (err) => {
        setPlayerCoords(
          null,
          err.code === err.PERMISSION_DENIED
            ? 'Location permission declined. Enable GPS in browser settings or use Remote Explorer Tools.'
            : 'GPS signal unavailable indoors. You can still preview checkpoints with Remote Explorer Tools.'
        );
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 10_000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [locationConsentGiven, setPlayerCoords]);

  const handleEnableGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setPlayerCoords(null, 'Geolocation is unsupported in this browser.');
      return;
    }
    setLocationConsentGiven(true);
  };

  const handleRemoteArrival = () => {
    setDemoGpsOverride({
      lat: selectedLocation.coords.lat + 0.00015,
      lng: selectedLocation.coords.lng - 0.00012,
    });
  };

  const handlePlaceLoaded = useCallback((locId: string, info: PlaceEnrichment | null) => {
    setPlaceDetailsById((prev) => ({ ...prev, [locId]: info }));
  }, []);

  const googleMapsDirectionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${selectedLocation.coords.lat},${selectedLocation.coords.lng}&travelmode=${travelMode.toLowerCase()}`;

  return (
    <div className="rounded-xl border border-[#102E2A]/20 dark:border-white/10 bg-white dark:bg-[#0B1416] overflow-hidden">
      {/* Live Meteorological Conditions Header Strip */}
      {liveConditions && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 bg-[#102E2A] text-[#F5F1E8] text-xs border-b border-white/10">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#FFB800]">
              <CloudSun className="w-3.5 h-3.5" />
              Darjeeling Live: {liveConditions.temperatureC}°C · {liveConditions.conditionLabel}
            </span>
            <span className="text-[#F5F1E8]/75 font-mono-tabular">
              Visibility {liveConditions.visibilityKm} km · Wind {liveConditions.windKmh} km/h
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-[#10B981] font-mono-tabular">
            <Sunrise className="w-3.5 h-3.5" />
            Sunrise {liveConditions.sunriseLocal} IST
          </span>
        </div>
      )}

      {/* Map Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#102E2A]/15 dark:border-white/10">
        <div className="flex items-center gap-3">
          <Compass className="w-5 h-5 text-[#FFB800]" />
          <div>
            <h3 className="text-sm font-semibold text-[#030712] dark:text-[#F5F1E8]">
              Darjeeling Expedition Map
            </h3>
            <p className="text-xs text-[#102E2A]/75 dark:text-[#F5F1E8]/65 font-mono-tabular">
              Target: {selectedLocation.name} · {formatDistance(directDistance)} away
              {playerCoords?.accuracyMeters ? ` · GPS ±${playerCoords.accuracyMeters}m` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleEnableGps}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              playerCoords
                ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/35'
                : 'border-[#102E2A]/20 dark:border-white/15 hover:bg-[#102E2A]/5 dark:hover:bg-white/10'
            }`}
          >
            <LocateFixed className="w-3.5 h-3.5 text-[#10B981]" />
            {playerCoords ? 'GPS Locked' : locationConsentGiven ? 'GPS Active' : 'Enable Live GPS'}
          </button>

          <button
            type="button"
            onClick={() => setShowRoute((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              showRoute
                ? 'bg-[#FFB800] text-[#030712] border-[#FFB800]'
                : 'border-[#102E2A]/20 dark:border-white/15 hover:bg-[#102E2A]/5 dark:hover:bg-white/10'
            }`}
          >
            <RouteIcon className="w-3.5 h-3.5" />
            {showRoute ? 'Hide Route' : 'Show Route'}
          </button>

          {showRoute && (
            <div className="inline-flex rounded-lg border border-[#102E2A]/20 dark:border-white/15 overflow-hidden text-xs">
              <button
                type="button"
                onClick={() => setTravelMode('WALKING')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 font-medium ${
                  travelMode === 'WALKING'
                    ? 'bg-[#102E2A] text-[#F5F1E8]'
                    : 'hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <Footprints className="w-3.5 h-3.5" />
                Walk
              </button>
              <button
                type="button"
                onClick={() => setTravelMode('DRIVING')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 font-medium ${
                  travelMode === 'DRIVING'
                    ? 'bg-[#102E2A] text-[#F5F1E8]'
                    : 'hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <Car className="w-3.5 h-3.5" />
                Drive
              </button>
            </div>
          )}

          {!useFallbackMap && (
            <button
              type="button"
              onClick={() => setMapType((m) => (m === 'roadmap' ? 'hybrid' : 'roadmap'))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#102E2A]/20 dark:border-white/15 hover:bg-[#102E2A]/5 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
            >
              {mapType === 'roadmap' ? (
                <>
                  <Satellite className="w-3.5 h-3.5" />
                  Satellite
                </>
              ) : (
                <>
                  <Layers className="w-3.5 h-3.5" />
                  Terrain
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setRemoteToolsOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#102E2A]/20 dark:border-white/15 hover:bg-[#102E2A]/5 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
          >
            <MapPin className="w-3.5 h-3.5 text-[#8B5CF6]" />
            Remote Preview
          </button>
        </div>
      </div>

      {/* Collapsible Remote Explorer GPS Preview Drawer */}
      {remoteToolsOpen && (
        <div className="px-4 py-2.5 text-xs bg-[#8B5CF6]/10 border-b border-[#8B5CF6]/25 flex flex-wrap items-center justify-between gap-3">
          <span className="text-[#030712]/80 dark:text-[#F5F1E8]/85">
            Exploring away from Darjeeling? Simulate standing at <strong>{selectedLocation.name}</strong> to preview geofenced check-ins.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRemoteArrival}
              className="px-3 py-1 rounded-md bg-[#8B5CF6] text-white font-semibold hover:opacity-90"
            >
              Check In Remotely Here
            </button>
            {demoGpsOverride && (
              <button
                type="button"
                onClick={() => setDemoGpsOverride(null)}
                className="underline text-[#FFB800] font-medium"
              >
                Clear Preview
              </button>
            )}
          </div>
        </div>
      )}

      {/* Active GPS / Remote Status Notice */}
      {(gpsError || demoGpsOverride) && (
        <div className="px-4 py-2 text-xs bg-[#102E2A]/10 dark:bg-[#102E2A]/60 text-[#030712] dark:text-[#F5F1E8]/85 flex items-center justify-between gap-3 border-b border-white/10">
          <span>
            {demoGpsOverride
              ? `Remote preview active · Positioned ${directDistance}m from ${selectedLocation.name}.`
              : gpsError}
          </span>
          {demoGpsOverride && (
            <button
              type="button"
              onClick={() => setDemoGpsOverride(null)}
              className="underline text-[#FFB800] whitespace-nowrap shrink-0"
            >
              Return to Real GPS
            </button>
          )}
        </div>
      )}

      {/* Explicit sized Map Viewport */}
      <div className="relative w-full h-[420px] lg:h-[490px] bg-[#0B1416]">
        {!useFallbackMap && MAPS_API_KEY ? (
          <APIProvider
            apiKey={MAPS_API_KEY}
            libraries={['marker', 'routes', 'places']}
            language="en"
            region="IN"
          >
            <MapsInner
              locations={locations}
              selectedLocation={selectedLocation}
              unlockedIds={unlockedIds}
              effectiveCoords={effectiveCoords}
              showRoute={showRoute}
              travelMode={travelMode}
              mapType={mapType}
              onSelectLocation={selectLocation}
              onRouteComputed={setRouteSummary}
              onPlaceLoaded={handlePlaceLoaded}
              onFallbackRequested={() => setUseFallbackMap(true)}
            />
          </APIProvider>
        ) : (
          /* Interactive Topographic Offline Ridge Map when offline or quota-capped */
          <div className="relative w-full h-full bg-gradient-to-br from-[#102E2A] via-[#0B1819] to-[#030712] p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs text-[#F5F1E8]/75">
              <span>Topographic Offline Ridge Map · Darjeeling (26.99°N – 27.05°N)</span>
              {MAPS_API_KEY && (
                <button
                  type="button"
                  onClick={() => setUseFallbackMap(false)}
                  className="underline text-[#FFB800]"
                >
                  Retry Google Maps
                </button>
              )}
            </div>

            <svg
              viewBox="0 0 800 420"
              className="w-full h-[310px]"
              role="img"
              aria-label="Interactive Darjeeling checkpoint map"
            >
              <path
                d="M40 340 Q220 270 380 230 T750 100"
                fill="none"
                stroke="#FFB800"
                strokeOpacity="0.3"
                strokeWidth="3"
                strokeDasharray="8 6"
              />
              {locations.map((loc) => {
                const x = ((loc.coords.lng - 88.228) / (88.29 - 88.228)) * 700 + 50;
                const y = (1 - (loc.coords.lat - 26.99) / (27.055 - 26.99)) * 340 + 35;
                const isSelected = loc.id === selectedLocation.id;
                const isUnlocked = unlockedIds.has(loc.id);
                return (
                  <g
                    key={loc.id}
                    transform={`translate(${x}, ${y})`}
                    onClick={() => selectLocation(loc.id)}
                    className="cursor-pointer"
                  >
                    <circle
                      r={isSelected ? 16 : 11}
                      fill={isSelected ? '#FFB800' : isUnlocked ? '#10B981' : '#102E2A'}
                      stroke="#F5F1E8"
                      strokeWidth="2"
                    />
                    <text
                      y="4"
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill={isSelected || isUnlocked ? '#030712' : '#F5F1E8'}
                    >
                      {loc.order}
                    </text>
                    <text
                      y="26"
                      textAnchor="middle"
                      fontSize="10"
                      fill="#F5F1E8"
                      opacity="0.9"
                    >
                      {loc.name.split(' ').slice(0, 2).join(' ')}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div className="flex items-center justify-between text-xs text-[#F5F1E8]/80">
              <span>Click any numbered checkpoint pin to focus its riddle and coordinates.</span>
              <a
                href={googleMapsDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#FFB800] underline font-medium"
              >
                Open Directions
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Live Google Places Enrichment Strip */}
      {selectedPlaceInfo && (
        <div className="px-4 py-2.5 bg-[#102E2A]/8 dark:bg-white/5 border-t border-[#102E2A]/15 dark:border-white/10 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            {selectedPlaceInfo.rating !== undefined && (
              <span className="inline-flex items-center gap-1 font-semibold text-[#FFB800]">
                <Star className="w-3.5 h-3.5 fill-[#FFB800]" />
                {selectedPlaceInfo.rating.toFixed(1)}
                {selectedPlaceInfo.userRatingCount ? ` (${selectedPlaceInfo.userRatingCount.toLocaleString()})` : ''}
              </span>
            )}
            <span className="truncate text-[#030712]/80 dark:text-[#F5F1E8]/80">
              {selectedPlaceInfo.formattedAddress}
            </span>
            {selectedPlaceInfo.businessStatus === 'OPERATIONAL' && (
              <span className="text-[#10B981] font-medium">Open / Operational</span>
            )}
          </div>
          {selectedPlaceInfo.attributions && selectedPlaceInfo.attributions.length > 0 && (
            <span className="text-[11px] text-[#030712]/55 dark:text-[#F5F1E8]/55">
              {selectedPlaceInfo.attributions.map((a) => a.provider).filter(Boolean).join(', ')}
            </span>
          )}
        </div>
      )}

      {/* Bottom Route Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-[#F5F1E8]/60 dark:bg-[#081012] border-t border-[#102E2A]/15 dark:border-white/10 text-xs">
        <div className="flex flex-wrap items-center gap-4 text-[#030712]/80 dark:text-[#F5F1E8]/80 font-mono-tabular">
          <span>
            Coords: {selectedLocation.coords.lat.toFixed(4)}° N, {selectedLocation.coords.lng.toFixed(4)}° E
          </span>
          <span>Radius: {selectedLocation.checkpointRadiusMeters} m</span>
          {routeSummary && (
            <span className="text-[#10B981] font-semibold">
              {routeSummary.travelMode === 'WALKING' ? 'Walking' : 'Driving'} Route:{' '}
              {formatDistance(routeSummary.distanceMeters)} · ~{routeSummary.durationMinutes} min
            </span>
          )}
        </div>
        <a
          href={googleMapsDirectionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 font-semibold text-[#102E2A] dark:text-[#FFB800] hover:underline"
        >
          <Navigation className="w-3.5 h-3.5" />
          Turn-by-Turn Directions
        </a>
      </div>
    </div>
  );
};
