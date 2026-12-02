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
import { Compass, LocateFixed, MapPin, Navigation, Route as RouteIcon, Satellite, Layers } from 'lucide-react';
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

interface RouteOverlayProps {
  origin: Coordinates;
  destination: Coordinates;
  onRouteComputed: (summary: { distanceMeters: number; durationMinutes: number } | null) => void;
}

const RouteOverlay: React.FC<RouteOverlayProps> = ({ origin, destination, onRouteComputed }) => {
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
      travelMode: 'WALKING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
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
            strokeColor: '#FFB800',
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
  }, [map, routesLib, origin.lat, origin.lng, destination.lat, destination.lng, onRouteComputed]);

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
  mapType: 'roadmap' | 'hybrid';
  onSelectLocation: (id: string) => void;
  onRouteComputed: (summary: { distanceMeters: number; durationMinutes: number } | null) => void;
  onFallbackRequested: () => void;
}

const MapsInner: React.FC<MapsInnerProps> = ({
  locations,
  selectedLocation,
  unlockedIds,
  effectiveCoords,
  showRoute,
  mapType,
  onSelectLocation,
  onRouteComputed,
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

      {/* Live / Simulated Player Position Marker */}
      <AdvancedMarker position={effectiveCoords} zIndex={1200} title="Your Explorer Position">
        <div className="flex items-center justify-center w-8 h-8 rounded-full bg-[#8B5CF6] border-2 border-[#F5F1E8] shadow-lg text-[#F5F1E8]">
          <Navigation className="w-4 h-4" />
        </div>
      </AdvancedMarker>

      {showRoute && (
        <RouteOverlay
          origin={effectiveCoords}
          destination={selectedLocation.coords}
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
    setPlayerCoords,
    setDemoGpsOverride,
  } = useQuestStore();

  const [mapType, setMapType] = useState<'roadmap' | 'hybrid'>('roadmap');
  const [showRoute, setShowRoute] = useState(false);
  const [routeSummary, setRouteSummary] = useState<{
    distanceMeters: number;
    durationMinutes: number;
  } | null>(null);
  const [useFallbackMap, setUseFallbackMap] = useState(!MAPS_API_KEY || quotaExceeded);
  const [locationConsentGiven, setLocationConsentGiven] = useState(false);

  const selectedLocation = useMemo(
    () => locations.find((l) => l.id === selectedLocationId) || locations[0],
    [locations, selectedLocationId]
  );
  const unlockedIds = useMemo(() => new Set(stamps.map((s) => s.locationId)), [stamps]);

  // Effective explorer coordinates: Demo GPS Override -> Live GPS -> Ghum Station hub
  const effectiveCoords: Coordinates = demoGpsOverride || playerCoords || DARJEELING_CENTER;
  const directDistance = calculateDistanceMeters(effectiveCoords, selectedLocation.coords);

  useEffect(() => {
    if (quotaExceeded) setUseFallbackMap(true);
  }, [quotaExceeded]);

  useEffect(() => {
    if (!locationConsentGiven || typeof navigator === 'undefined' || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setPlayerCoords(
          { lat: pos.coords.latitude, lng: pos.coords.longitude },
          null
        );
      },
      (err) => {
        setPlayerCoords(
          null,
          err.code === err.PERMISSION_DENIED
            ? 'Location permission declined. Use Demo GPS Teleport below to test checkpoints.'
            : 'GPS signal unavailable indoors. Demo GPS Teleport is ready.'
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

  const handleDemoTeleport = () => {
    setDemoGpsOverride({
      lat: selectedLocation.coords.lat + 0.00015,
      lng: selectedLocation.coords.lng - 0.00012,
    });
  };

  const googleMapsDirectionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${selectedLocation.coords.lat},${selectedLocation.coords.lng}`;

  return (
    <div className="rounded-xl border border-[#102E2A]/20 dark:border-white/10 bg-white dark:bg-[#0B1416] overflow-hidden">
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
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleEnableGps}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#102E2A]/20 dark:border-white/15 hover:bg-[#102E2A]/5 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
          >
            <LocateFixed className="w-3.5 h-3.5 text-[#10B981]" />
            {locationConsentGiven ? 'Live GPS Active' : 'Enable Live GPS'}
          </button>

          <button
            type="button"
            onClick={handleDemoTeleport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#8B5CF6]/15 text-[#8B5CF6] border border-[#8B5CF6]/30 hover:bg-[#8B5CF6]/25 transition-colors whitespace-nowrap shrink-0"
          >
            <MapPin className="w-3.5 h-3.5" />
            Demo GPS: Arrive Here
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
                  Terrain Map
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Consent / GPS Status Notice */}
      {(gpsError || demoGpsOverride) && (
        <div className="px-4 py-2 text-xs bg-[#102E2A]/10 dark:bg-[#102E2A]/60 text-[#030712] dark:text-[#F5F1E8]/85 flex items-center justify-between gap-3 border-b border-white/10">
          <span>
            {demoGpsOverride
              ? `Demo GPS positioned within ${directDistance}m of ${selectedLocation.name} for hackathon verification.`
              : gpsError}
          </span>
          {demoGpsOverride && (
            <button
              type="button"
              onClick={() => setDemoGpsOverride(null)}
              className="underline text-[#FFB800] whitespace-nowrap shrink-0"
            >
              Clear Demo GPS
            </button>
          )}
        </div>
      )}

      {/* Explicit sized Map Viewport (CF2 compliance) */}
      <div className="relative w-full h-[420px] lg:h-[490px] bg-[#0B1416]">
        {!useFallbackMap && MAPS_API_KEY ? (
          <APIProvider
            apiKey={MAPS_API_KEY}
            libraries={['marker', 'routes']}
            language="en"
            region="IN"
          >
            <MapsInner
              locations={locations}
              selectedLocation={selectedLocation}
              unlockedIds={unlockedIds}
              effectiveCoords={effectiveCoords}
              showRoute={showRoute}
              mapType={mapType}
              onSelectLocation={selectLocation}
              onRouteComputed={setRouteSummary}
              onFallbackRequested={() => setUseFallbackMap(true)}
            />
          </APIProvider>
        ) : (
          /* Interactive Topographic SVG Map Fallback when offline or quota-capped */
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
                // Project lat/lng cleanly onto SVG viewport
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

      {/* Bottom Route Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-[#F5F1E8]/60 dark:bg-[#081012] border-t border-[#102E2A]/15 dark:border-white/10 text-xs">
        <div className="flex flex-wrap items-center gap-4 text-[#030712]/80 dark:text-[#F5F1E8]/80 font-mono-tabular">
          <span>
            Coords: {selectedLocation.coords.lat.toFixed(4)}° N, {selectedLocation.coords.lng.toFixed(4)}° E
          </span>
          <span>Radius: {selectedLocation.checkpointRadiusMeters} m</span>
          {routeSummary && (
            <span className="text-[#10B981] font-semibold">
              Walking Route: {formatDistance(routeSummary.distanceMeters)} · ~{routeSummary.durationMinutes} min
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
