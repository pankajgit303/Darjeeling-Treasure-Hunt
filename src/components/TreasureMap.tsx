import React, { Component, ErrorInfo, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useApiIsLoaded,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Bike,
  Car,
  ChevronDown,
  ChevronUp,
  CloudSun,
  Coffee,
  Compass,
  Crosshair,
  Footprints,
  Layers,
  LocateFixed,
  Lock,
  MapPin,
  Maximize2,
  Mountain,
  Navigation,
  RefreshCw,
  Route as RouteIcon,
  Satellite,
  Search,
  Star,
  Sunrise,
  TrainFront,
  X,
} from 'lucide-react';
import { DARJEELING_LOCATIONS } from '../data/darjeelingLocations';
import { useQuestStore } from '../store/questStore';
import { useTranslation } from '../i18n/useTranslation';
import { Coordinates, DestinationLocation, LanguageCode } from '../types/quest';
import { calculateDistanceMeters, formatDistance } from '../utils/questLogic';
import {
  GPS_BATTERY_SAVER_TOOLTIP,
  GPS_PRECISE_TOOLTIP,
  GpsTelemetryModal,
  VoiceGuideToggle,
  speakCue,
  stopSpeech,
} from './JudgeFeatureModals';
import { OnlineLeafletMap, OnlineNearbyPin } from './OnlineLeafletMap';

const RAW_MAPS_KEY = ((import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '').trim();
const MAPS_API_KEY =
  RAW_MAPS_KEY && RAW_MAPS_KEY !== 'undefined' && RAW_MAPS_KEY !== 'null' ? RAW_MAPS_KEY : '';
const INTERNAL_ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

type TravelModeOption = 'WALKING' | 'DRIVING' | 'TWO_WHEELER';
type MapLayerOption = 'roadmap' | 'terrain' | 'hybrid';
type NearbyCategory = 'cafe' | 'transit' | null;

interface LatLngPoint {
  lat: number;
  lng: number;
}

type MapsAdvancedMarkerElement = HTMLElement;

interface MapsPolyline {
  setMap: (map: unknown) => void;
  setOptions: (opts: Record<string, unknown>) => void;
}

interface MapsAttribution {
  provider?: string | null;
  providerURI?: string | null;
}

interface MapsLatLngResult {
  lat: () => number;
  lng: () => number;
}

interface MapsPlaceResult {
  id: string;
  displayName?: string | null;
  formattedAddress?: string | null;
  location?: MapsLatLngResult | null;
  rating?: number | null;
  userRatingCount?: number | null;
  businessStatus?: string | null;
  openingHours?: { weekdayDescriptions?: string[] } | null;
  attributions?: MapsAttribution[] | null;
  fetchFields?: (opts: { fields: string[] }) => Promise<void>;
}

interface MapsRouteStep {
  instructions?: string | null;
  distanceMeters?: number;
  localizedValues?: {
    distance?: string | null;
    staticDuration?: string | null;
  } | null;
}

interface MapsRouteResult {
  createPolylines: () => MapsPolyline[];
  distanceMeters?: number;
  durationMillis?: number;
  viewport?: unknown;
  legs?: Array<{ steps?: MapsRouteStep[] }>;
}

interface MapsRoutesLibrary {
  Route?: {
    computeRoutes: (req: Record<string, unknown>) => Promise<{
      routes?: MapsRouteResult[];
    }>;
  };
}

interface MapsAutocompleteSuggestion {
  placePrediction?: {
    placeId?: string;
    text: { text: string };
    toPlace: () => MapsPlaceResult;
  } | null;
}

interface MapsPlacesLibrary {
  Place?: {
    searchByText: (req: Record<string, unknown>) => Promise<{ places?: MapsPlaceResult[] }>;
    searchNearby: (req: Record<string, unknown>) => Promise<{ places?: MapsPlaceResult[] }>;
  };
  AutocompleteSessionToken?: new () => unknown;
  AutocompleteSuggestion?: {
    fetchAutocompleteSuggestions: (
      req: Record<string, unknown>
    ) => Promise<{ suggestions?: MapsAutocompleteSuggestion[] }>;
  };
}

interface MapsCoreLibrary {
  LatLngBounds?: new () => { extend: (pt: LatLngPoint) => void };
}

interface MapsLibraryWithCircle {
  Circle?: new (opts: Record<string, unknown>) => { setMap: (map: unknown) => void };
}

interface RouteStepSummary {
  instructions: string;
  distanceText: string;
  durationText: string;
}

interface RouteSummary {
  distanceMeters: number;
  durationMinutes: number;
  travelMode: TravelModeOption;
  steps: RouteStepSummary[];
  fallbackDirect?: boolean;
}

interface PlaceEnrichment {
  displayName: string;
  formattedAddress: string;
  rating?: number;
  userRatingCount?: number;
  businessStatus?: string;
  weekdayDescriptions?: string[];
  attributions?: Array<{ provider?: string; providerURI?: string }>;
}

interface NearbyPlacePin {
  id: string;
  displayName: string;
  formattedAddress: string;
  position: LatLngPoint;
  rating?: number;
  userRatingCount?: number;
  businessStatus?: string;
  category: 'cafe' | 'transit' | 'search';
  attributions?: Array<{ provider?: string; providerURI?: string }>;
}

interface CameraCommand {
  type: 'target' | 'explorer' | 'fit-all' | 'point';
  point?: LatLngPoint;
  nonce: number;
}

function toLatLng(coords: Coordinates | LatLngPoint): LatLngPoint {
  return { lat: Number(coords.lat), lng: Number(coords.lng) };
}

function formatGpsAccuracy(accuracyMeters?: number): string {
  if (typeof accuracyMeters !== 'number' || !Number.isFinite(accuracyMeters) || accuracyMeters <= 0) {
    return 'GPS';
  }
  if (accuracyMeters >= 1000) {
    return `±${(accuracyMeters / 1000).toFixed(1)} km (network)`;
  }
  return `±${Math.round(accuracyMeters)}m GPS`;
}

function isQuotaError(err: unknown): boolean {
  const raw =
    err instanceof Error
      ? `${err.name} ${err.message}`
      : typeof err === 'object' && err !== null
        ? JSON.stringify(err)
        : String(err);
  const upper = raw.toUpperCase();
  return (
    upper.includes('OVER_QUERY_LIMIT') ||
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('OVERQUOTAMAPERROR') ||
    upper.includes('QUOTAEXCEEDEDERROR') ||
    upper.includes('429')
  );
}

function triggerQuotaNoticeIfNeeded(err: unknown): void {
  if (isQuotaError(err) && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

interface MapViewportControllerProps {
  locations: DestinationLocation[];
  selectedLocation: DestinationLocation;
  playerCoords: LatLngPoint | null;
  cameraCommand: CameraCommand | null;
}

const MapViewportController: React.FC<MapViewportControllerProps> = ({
  locations,
  selectedLocation,
  playerCoords,
  cameraCommand,
}) => {
  const map = useMap();
  const coreLib = useMapsLibrary('core') as unknown as MapsCoreLibrary | null;
  const prevLocIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!map || typeof map.panTo !== 'function') return;
    if (prevLocIdRef.current !== selectedLocation.id) {
      prevLocIdRef.current = selectedLocation.id;
      try {
        map.panTo(toLatLng(selectedLocation.coords));
        const currentZoom = map.getZoom();
        if (typeof currentZoom === 'number' && currentZoom < 13) {
          map.setZoom(14);
        }
      } catch {
        // Ignore imperative map errors if Maps instance is tearing down
      }
    }
  }, [map, selectedLocation.id, selectedLocation.coords]);

  useEffect(() => {
    if (!map || !cameraCommand || typeof map.panTo !== 'function') return;
    try {
      if (cameraCommand.type === 'target') {
        map.panTo(toLatLng(selectedLocation.coords));
        map.setZoom(15);
      } else if (cameraCommand.type === 'explorer') {
        if (playerCoords) {
          map.panTo(playerCoords);
          map.setZoom(15);
        }
      } else if (cameraCommand.type === 'point' && cameraCommand.point) {
        map.panTo(cameraCommand.point);
        map.setZoom(16);
      } else if (cameraCommand.type === 'fit-all' && coreLib?.LatLngBounds) {
        const bounds = new coreLib.LatLngBounds();
        locations.forEach((loc) => bounds.extend(toLatLng(loc.coords)));
        if (playerCoords) {
          bounds.extend(playerCoords);
        }
        map.fitBounds(bounds as unknown as Parameters<typeof map.fitBounds>[0], 56);
      }
    } catch {
      // Ignore imperative map errors if Maps instance is tearing down
    }
  }, [map, coreLib, cameraCommand, locations, selectedLocation.coords, playerCoords]);

  return null;
};

interface CheckpointGeofenceCircleProps {
  center: LatLngPoint;
  radiusMeters: number;
  unlocked: boolean;
}

const CheckpointGeofenceCircle: React.FC<CheckpointGeofenceCircleProps> = ({
  center,
  radiusMeters,
  unlocked,
}) => {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps') as unknown as MapsLibraryWithCircle | null;

  useEffect(() => {
    if (!map || !mapsLib?.Circle) return;
    let circle: { setMap: (m: unknown) => void } | null = null;
    try {
      circle = new mapsLib.Circle({
        map,
        center,
        radius: radiusMeters,
        clickable: false,
        strokeColor: unlocked ? '#10B981' : '#FFB800',
        strokeOpacity: 0.75,
        strokeWeight: 2,
        fillColor: unlocked ? '#10B981' : '#FFB800',
        fillOpacity: 0.14,
      });
    } catch {
      return;
    }
    return () => {
      try {
        circle?.setMap(null);
      } catch {
        // Ignore cleanup errors if Google Maps unloaded
      }
    };
  }, [map, mapsLib, center.lat, center.lng, radiusMeters, unlocked]);

  return null;
};

interface RouteOverlayProps {
  origin: LatLngPoint;
  destination: LatLngPoint;
  travelMode: TravelModeOption;
  onRouteState: (state: { loading: boolean; error: string | null }) => void;
  onRouteComputed: (summary: RouteSummary | null) => void;
}

const RouteOverlay: React.FC<RouteOverlayProps> = ({
  origin,
  destination,
  travelMode,
  onRouteState,
  onRouteComputed,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes') as unknown as MapsRoutesLibrary | null;
  const polylinesRef = useRef<MapsPolyline[]>([]);

  useEffect(() => {
    if (!map || !routesLib) return;

    polylinesRef.current.forEach((p) => {
      try {
        p.setMap(null);
      } catch {
        // Ignore cleanup errors if Google Maps unloaded
      }
    });
    polylinesRef.current = [];

    let cancelled = false;
    onRouteState({ loading: true, error: null });

    const RouteClass = routesLib.Route;
    if (!RouteClass?.computeRoutes) {
      onRouteState({ loading: false, error: 'Routes SDK unavailable.' });
      return;
    }

    const request = {
      origin: toLatLng(origin),
      destination: toLatLng(destination),
      travelMode,
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
      internalUsageAttributionIds: INTERNAL_ATTRIBUTION_IDS,
    };

    RouteClass.computeRoutes(request)
      .then((res) => {
        if (cancelled) return;
        const primary = res.routes?.[0];
        if (!primary) {
          onRouteState({
            loading: false,
            error: 'No road/path route found; showing straight-line distance.',
          });
          const directDist = calculateDistanceMeters(origin, destination);
          onRouteComputed({
            distanceMeters: directDist,
            durationMinutes: Math.max(
              1,
              Math.round(directDist / (travelMode === 'WALKING' ? 75 : 350))
            ),
            travelMode,
            steps: [],
            fallbackDirect: true,
          });
          return;
        }

        const strokeColor =
          travelMode === 'WALKING' ? '#FFB800' : travelMode === 'TWO_WHEELER' ? '#8B5CF6' : '#10B981';

        const created = primary.createPolylines();
        created.forEach((line) => {
          line.setOptions({
            strokeColor,
            strokeOpacity: 0.92,
            strokeWeight: 5,
          });
          line.setMap(map);
        });
        polylinesRef.current = created;

        if (primary.viewport && typeof map.fitBounds === 'function') {
          try {
            map.fitBounds(primary.viewport as Parameters<typeof map.fitBounds>[0], 64);
          } catch {
            // Ignore viewport fit error if Maps instance is tearing down
          }
        }

        const rawSteps = primary.legs?.[0]?.steps || [];
        const steps: RouteStepSummary[] = rawSteps
          .filter((s) => Boolean(s.instructions))
          .slice(0, 12)
          .map((s) => ({
            instructions: s.instructions || '',
            distanceText: s.localizedValues?.distance || formatDistance(s.distanceMeters || 0),
            durationText: s.localizedValues?.staticDuration || '',
          }));

        onRouteState({ loading: false, error: null });
        onRouteComputed({
          distanceMeters: primary.distanceMeters ?? calculateDistanceMeters(origin, destination),
          durationMinutes: Math.max(1, Math.round((primary.durationMillis ?? 600_000) / 60_000)),
          travelMode,
          steps,
          fallbackDirect: false,
        });
      })
      .catch((err: unknown) => {
        triggerQuotaNoticeIfNeeded(err);
        if (!cancelled) {
          const directDist = calculateDistanceMeters(origin, destination);
          onRouteState({
            loading: false,
            error: 'Live route preview unavailable here; showing direct mountain distance.',
          });
          onRouteComputed({
            distanceMeters: directDist,
            durationMinutes: Math.max(
              1,
              Math.round(directDist / (travelMode === 'WALKING' ? 75 : 350))
            ),
            travelMode,
            steps: [],
            fallbackDirect: true,
          });
        }
      });

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => {
        try {
          p.setMap(null);
        } catch {
          // Ignore cleanup errors if Google Maps unloaded
        }
      });
      polylinesRef.current = [];
    };
  }, [map, routesLib, origin.lat, origin.lng, destination.lat, destination.lng, travelMode, onRouteComputed, onRouteState]);

  return null;
};

interface PlaceLookupHelperProps {
  selectedLocation: DestinationLocation;
  language: LanguageCode;
  onPlaceLoaded: (locId: string, info: PlaceEnrichment | null) => void;
}

const PlaceLookupHelper: React.FC<PlaceLookupHelperProps> = ({ selectedLocation, language, onPlaceLoaded }) => {
  const placesLib = useMapsLibrary('places') as unknown as MapsPlacesLibrary | null;
  const cacheRef = useRef<Record<string, PlaceEnrichment | null>>({});

  useEffect(() => {
    if (!placesLib?.Place?.searchByText) return;
    const cacheKey = `${selectedLocation.id}:${language}`;
    if (Object.prototype.hasOwnProperty.call(cacheRef.current, cacheKey)) {
      onPlaceLoaded(selectedLocation.id, cacheRef.current[cacheKey]);
      return;
    }

    let cancelled = false;
    placesLib.Place.searchByText({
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
      locationBias: toLatLng(selectedLocation.coords),
      maxResultCount: 1,
      language,
      region: 'IN',
      internalUsageAttributionIds: INTERNAL_ATTRIBUTION_IDS,
    })
      .then((res) => {
        if (cancelled) return;
        const p = res.places?.[0];
        if (!p) {
          cacheRef.current[cacheKey] = null;
          onPlaceLoaded(selectedLocation.id, null);
          return;
        }
        const info: PlaceEnrichment = {
          displayName: p.displayName || selectedLocation.name,
          formattedAddress: p.formattedAddress || 'Darjeeling, West Bengal, India',
          rating: typeof p.rating === 'number' ? p.rating : undefined,
          userRatingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : undefined,
          businessStatus: p.businessStatus ? String(p.businessStatus) : undefined,
          weekdayDescriptions: p.openingHours?.weekdayDescriptions,
          attributions: p.attributions?.map((a) => ({
            provider: a.provider ?? undefined,
            providerURI: a.providerURI ?? undefined,
          })),
        };
        cacheRef.current[cacheKey] = info;
        onPlaceLoaded(selectedLocation.id, info);
      })
      .catch((err: unknown) => {
        triggerQuotaNoticeIfNeeded(err);
        if (!cancelled) {
          cacheRef.current[cacheKey] = null;
          onPlaceLoaded(selectedLocation.id, null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, selectedLocation, language, onPlaceLoaded]);

  return null;
};

interface NearbyPlacesBridgeProps {
  center: LatLngPoint;
  category: NearbyCategory;
  searchQuery: string;
  language: LanguageCode;
  onSuggestionsChanged: (items: Array<{ id: string; text: string; select: () => Promise<void> }>) => void;
  onNearbyPinsLoaded: (pins: NearbyPlacePin[], statusMsg: string | null) => void;
  onSearchPinSelected: (pin: NearbyPlacePin) => void;
}

const NearbyPlacesBridge: React.FC<NearbyPlacesBridgeProps> = ({
  center,
  category,
  searchQuery,
  language,
  onSuggestionsChanged,
  onNearbyPinsLoaded,
  onSearchPinSelected,
}) => {
  const placesLib = useMapsLibrary('places') as unknown as MapsPlacesLibrary | null;
  const sessionTokenRef = useRef<unknown>(null);

  useEffect(() => {
    if (!placesLib?.Place?.searchNearby || !category) {
      if (!category) {
        onNearbyPinsLoaded([], null);
      }
      return;
    }

    let cancelled = false;
    const includedPrimaryTypes =
      category === 'cafe' ? ['cafe', 'tea_house', 'restaurant'] : ['train_station', 'bus_station', 'taxi_stand'];

    placesLib.Place.searchNearby({
      fields: ['id', 'displayName', 'formattedAddress', 'location', 'rating', 'userRatingCount', 'businessStatus'],
      locationRestriction: {
        center: toLatLng(center),
        radius: 1800,
      },
      includedPrimaryTypes,
      maxResultCount: 6,
      language,
      internalUsageAttributionIds: INTERNAL_ATTRIBUTION_IDS,
    })
      .then((res) => {
        if (cancelled) return;
        const pins: NearbyPlacePin[] = (res.places || [])
          .filter((p) => Boolean(p.location))
          .map((p) => ({
            id: p.id,
            displayName: p.displayName || 'Darjeeling Stop',
            formattedAddress: p.formattedAddress || 'Darjeeling, West Bengal',
            position: {
              lat: p.location!.lat(),
              lng: p.location!.lng(),
            },
            rating: typeof p.rating === 'number' ? p.rating : undefined,
            userRatingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : undefined,
            businessStatus: p.businessStatus ? String(p.businessStatus) : undefined,
            category,
            attributions: p.attributions?.map((a) => ({
              provider: a.provider ?? undefined,
              providerURI: a.providerURI ?? undefined,
            })),
          }));
        onNearbyPinsLoaded(
          pins,
          pins.length === 0 ? 'No matching nearby stops found within 1.8 km.' : null
        );
      })
      .catch((err: unknown) => {
        triggerQuotaNoticeIfNeeded(err);
        if (!cancelled) {
          onNearbyPinsLoaded([], 'Nearby search is currently unavailable.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, category, center.lat, center.lng, language, onNearbyPinsLoaded]);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!placesLib?.AutocompleteSuggestion || !placesLib?.AutocompleteSessionToken || trimmed.length < 2) {
      onSuggestionsChanged([]);
      return;
    }

    let cancelled = false;
    if (!sessionTokenRef.current) {
      sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
    }

    const timer = window.setTimeout(() => {
      placesLib.AutocompleteSuggestion!.fetchAutocompleteSuggestions({
        input: trimmed,
        sessionToken: sessionTokenRef.current,
        locationBias: toLatLng(center),
        includedRegionCodes: ['IN'],
        language,
        internalUsageAttributionIds: INTERNAL_ATTRIBUTION_IDS,
      })
        .then((res) => {
          if (cancelled) return;
          const items = (res.suggestions || [])
            .filter((s) => Boolean(s.placePrediction))
            .slice(0, 5)
            .map((s, idx) => ({
              id: s.placePrediction!.placeId || `sug-${idx}`,
              text: s.placePrediction!.text.text,
              select: async () => {
                try {
                  const place = s.placePrediction!.toPlace();
                  if (place.fetchFields) {
                    await place.fetchFields({
                      fields: ['id', 'displayName', 'formattedAddress', 'location', 'rating', 'userRatingCount'],
                    });
                  }
                  sessionTokenRef.current = null;
                  onSuggestionsChanged([]);
                  if (place.location) {
                    onSearchPinSelected({
                      id: place.id,
                      displayName: place.displayName || s.placePrediction!.text.text,
                      formattedAddress: place.formattedAddress || 'Darjeeling, India',
                      position: {
                        lat: place.location.lat(),
                        lng: place.location.lng(),
                      },
                      rating: typeof place.rating === 'number' ? place.rating : undefined,
                      userRatingCount: typeof place.userRatingCount === 'number' ? place.userRatingCount : undefined,
                      category: 'search',
                      attributions: place.attributions?.map((a) => ({
                        provider: a.provider ?? undefined,
                        providerURI: a.providerURI ?? undefined,
                      })),
                    });
                  }
                } catch (err: unknown) {
                  triggerQuotaNoticeIfNeeded(err);
                }
              },
            }));
          onSuggestionsChanged(items);
        })
        .catch((err: unknown) => {
          triggerQuotaNoticeIfNeeded(err);
          if (!cancelled) onSuggestionsChanged([]);
        });
    }, 240);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, searchQuery, center.lat, center.lng, language, onSuggestionsChanged, onSearchPinSelected]);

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
      position={toLatLng(location.coords)}
      zIndex={selected ? 1000 : unlocked ? 500 : 100 + location.order}
      title={unlocked ? location.name : `Mystery Checkpoint #${location.order}`}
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
        {selected && (
          <span className="max-w-[130px] truncate">
            {unlocked ? location.name : 'Mystery Site'}
          </span>
        )}
      </div>
    </AdvancedMarker>
  );
};

interface NearbyMarkerProps {
  pin: NearbyPlacePin;
  onSelect: (pin: NearbyPlacePin, marker: MapsAdvancedMarkerElement) => void;
}

const NearbyPlaceMarker: React.FC<NearbyMarkerProps> = ({ pin, onSelect }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <AdvancedMarker
      ref={markerRef}
      position={pin.position}
      zIndex={420}
      title={pin.displayName}
      onClick={() => {
        if (marker) onSelect(pin, marker);
      }}
    >
      <div className="flex items-center gap-1 px-2 py-1 rounded-md bg-white text-[#030712] border border-[#102E2A]/30 shadow-md text-[11px] font-semibold cursor-pointer">
        {pin.category === 'cafe' ? (
          <Coffee className="w-3 h-3 text-amber-600" />
        ) : pin.category === 'transit' ? (
          <TrainFront className="w-3 h-3 text-sky-600" />
        ) : (
          <Search className="w-3 h-3 text-emerald-600" />
        )}
        <span className="max-w-[110px] truncate">{pin.displayName}</span>
      </div>
    </AdvancedMarker>
  );
};

interface MapsInnerProps {
  locations: DestinationLocation[];
  selectedLocation: DestinationLocation;
  unlockedIds: Set<string>;
  revealedIds: Set<string>;
  playerCoords: LatLngPoint | null;
  showRoute: boolean;
  travelMode: TravelModeOption;
  mapType: MapLayerOption;
  cameraCommand: CameraCommand | null;
  nearbyCategory: NearbyCategory;
  searchQuery: string;
  nearbyPins: NearbyPlacePin[];
  searchedPin: NearbyPlacePin | null;
  language: LanguageCode;
  onSelectLocation: (id: string) => void;
  onRouteState: (state: { loading: boolean; error: string | null }) => void;
  onRouteComputed: (summary: RouteSummary | null) => void;
  onPlaceLoaded: (locId: string, info: PlaceEnrichment | null) => void;
  onSuggestionsChanged: (items: Array<{ id: string; text: string; select: () => Promise<void> }>) => void;
  onNearbyPinsLoaded: (pins: NearbyPlacePin[], statusMsg: string | null) => void;
  onSearchPinSelected: (pin: NearbyPlacePin) => void;
  onFallbackRequested: () => void;
}

const MapsInner: React.FC<MapsInnerProps> = ({
  locations,
  selectedLocation,
  unlockedIds,
  revealedIds,
  playerCoords,
  showRoute,
  travelMode,
  mapType,
  cameraCommand,
  nearbyCategory,
  searchQuery,
  nearbyPins,
  searchedPin,
  language,
  onSelectLocation,
  onRouteState,
  onRouteComputed,
  onPlaceLoaded,
  onSuggestionsChanged,
  onNearbyPinsLoaded,
  onSearchPinSelected,
  onFallbackRequested,
}) => {
  const isLoaded = useApiIsLoaded();
  const status = useApiLoadingStatus();
  const [infoLoc, setInfoLoc] = useState<DestinationLocation | null>(null);
  const [infoMarker, setInfoMarker] = useState<MapsAdvancedMarkerElement | null>(null);
  const [infoPin, setInfoPin] = useState<NearbyPlacePin | null>(null);
  const [infoPinMarker, setInfoPinMarker] = useState<MapsAdvancedMarkerElement | null>(null);
  const [explorerMarkerRef, explorerMarker] = useAdvancedMarkerRef();
  const [explorerInfoOpen, setExplorerInfoOpen] = useState(false);

  useEffect(() => {
    if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
      onFallbackRequested();
    }
  }, [status, onFallbackRequested]);

  const handleMarkerClick = useCallback(
    (loc: DestinationLocation, marker: MapsAdvancedMarkerElement) => {
      onSelectLocation(loc.id);
      setInfoPin(null);
      setExplorerInfoOpen(false);
      setInfoLoc(loc);
      setInfoMarker(marker);
    },
    [onSelectLocation]
  );

  const handleNearbyMarkerClick = useCallback(
    (pin: NearbyPlacePin, marker: MapsAdvancedMarkerElement) => {
      setInfoLoc(null);
      setExplorerInfoOpen(false);
      setInfoPin(pin);
      setInfoPinMarker(marker);
    },
    []
  );

  if (!isLoaded || status !== APILoadingStatus.LOADED) {
    return null;
  }

  return (
    <GoogleMap
      defaultCenter={toLatLng(selectedLocation.coords)}
      defaultZoom={13}
      mapId={(import.meta.env.VITE_GOOGLE_MAPS_MAP_ID as string | undefined) || 'DEMO_MAP_ID'}
      mapTypeId={mapType}
      gestureHandling="greedy"
      disableDefaultUI={false}
      streetViewControl={false}
      fullscreenControl={false}
      internalUsageAttributionIds={INTERNAL_ATTRIBUTION_IDS}
      className="w-full h-full"
    >
      <MapViewportController
        locations={locations}
        selectedLocation={selectedLocation}
        playerCoords={playerCoords}
        cameraCommand={cameraCommand}
      />

      <CheckpointGeofenceCircle
        center={toLatLng(selectedLocation.coords)}
        radiusMeters={Math.min(100, selectedLocation.checkpointRadiusMeters || 100)}
        unlocked={unlockedIds.has(selectedLocation.id)}
      />

      {locations.map((loc) => (
        <CheckpointMarker
          key={loc.id}
          location={loc}
          unlocked={revealedIds.has(loc.id) || unlockedIds.has(loc.id)}
          selected={loc.id === selectedLocation.id}
          onSelect={handleMarkerClick}
        />
      ))}

      {nearbyPins.map((pin) => (
        <NearbyPlaceMarker key={pin.id} pin={pin} onSelect={handleNearbyMarkerClick} />
      ))}

      {searchedPin && (
        <NearbyPlaceMarker
          key={`searched-${searchedPin.id}`}
          pin={searchedPin}
          onSelect={handleNearbyMarkerClick}
        />
      )}

      {/* Live Explorer Position Marker (only rendered with genuine live GPS coordinates) */}
      {playerCoords && (
        <AdvancedMarker
          ref={explorerMarkerRef}
          position={playerCoords}
          zIndex={1200}
          title="Your Live GPS Position"
          onClick={() => {
            setInfoLoc(null);
            setInfoPin(null);
            setExplorerInfoOpen(true);
          }}
        >
          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-[#8B5CF6] border-2 border-[#F5F1E8] shadow-lg text-[#F5F1E8] cursor-pointer">
            <Navigation className="w-4 h-4" />
          </div>
        </AdvancedMarker>
      )}

      {(unlockedIds.has(selectedLocation.id) || revealedIds.has(selectedLocation.id)) && (
        <PlaceLookupHelper selectedLocation={selectedLocation} language={language} onPlaceLoaded={onPlaceLoaded} />
      )}

      <NearbyPlacesBridge
        center={playerCoords || toLatLng(selectedLocation.coords)}
        category={nearbyCategory}
        searchQuery={searchQuery}
        language={language}
        onSuggestionsChanged={onSuggestionsChanged}
        onNearbyPinsLoaded={onNearbyPinsLoaded}
        onSearchPinSelected={onSearchPinSelected}
      />

      {showRoute && playerCoords && (
        <RouteOverlay
          origin={playerCoords}
          destination={toLatLng(selectedLocation.coords)}
          travelMode={travelMode}
          onRouteState={onRouteState}
          onRouteComputed={onRouteComputed}
        />
      )}

      {infoLoc && infoMarker && (
        <InfoWindow anchor={infoMarker} onCloseClick={() => setInfoLoc(null)}>
          <div className="p-1.5 text-[#030712] max-w-[230px]">
            <p className="font-bold text-sm">
              {revealedIds.has(infoLoc.id) || unlockedIds.has(infoLoc.id)
                ? infoLoc.name
                : `Mystery #${infoLoc.order}`}
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              {unlockedIds.has(infoLoc.id)
                ? infoLoc.subtitle
                : 'Reach within 100m & verify photo to complete'}
            </p>
            <p className="text-xs font-medium text-emerald-700 mt-1">
              {infoLoc.elevationMeters} m · +{infoLoc.baseXp} Credits · 100m zone
            </p>
          </div>
        </InfoWindow>
      )}

      {infoPin && infoPinMarker && (
        <InfoWindow anchor={infoPinMarker} onCloseClick={() => setInfoPin(null)}>
          <div className="p-1.5 text-[#030712] max-w-[230px] space-y-1">
            <p className="font-bold text-sm">{infoPin.displayName}</p>
            <p className="text-xs text-slate-600">{infoPin.formattedAddress}</p>
            {infoPin.rating !== undefined && (
              <p className="text-xs font-semibold text-amber-600">
                ★ {infoPin.rating.toFixed(1)}
                {infoPin.userRatingCount ? ` (${infoPin.userRatingCount.toLocaleString()})` : ''}
              </p>
            )}
            {infoPin.attributions && infoPin.attributions.length > 0 && (
              <p className="text-[10px] text-slate-500">
                Source: {infoPin.attributions.map((a) => a.provider).filter(Boolean).join(', ')}
              </p>
            )}
          </div>
        </InfoWindow>
      )}

      {explorerInfoOpen && explorerMarker && playerCoords && (
        <InfoWindow anchor={explorerMarker} onCloseClick={() => setExplorerInfoOpen(false)}>
          <div className="p-1.5 text-[#030712] max-w-[220px]">
            <p className="font-bold text-sm">Your Live GPS Position</p>
            <p className="text-xs text-slate-600 mt-0.5 font-mono">
              {playerCoords.lat.toFixed(4)}° N, {playerCoords.lng.toFixed(4)}° E
            </p>
            <p className="text-xs text-violet-700 font-medium mt-1">
              {formatDistance(calculateDistanceMeters(playerCoords, selectedLocation.coords))} from selected target
            </p>
          </div>
        </InfoWindow>
      )}
    </GoogleMap>
  );
};

interface MapsErrorBoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
  onError: () => void;
}

class MapsErrorBoundary extends Component<MapsErrorBoundaryProps, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn('Google Maps renderer fell back to offline ridge map:', error.message, info);
    this.props.onError();
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

interface TreasureMapProps {
  quotaExceeded?: boolean;
}

export const TreasureMap: React.FC<TreasureMapProps> = ({ quotaExceeded = false }) => {
  const { language, t } = useTranslation();
  const {
    locations,
    selectedLocationId,
    selectLocation,
    stamps,
    solvedRiddleIds,
    playerCoords,
    gpsError,
    liveConditions,
    setPlayerCoords,
    refreshLiveConditions,
  } = useQuestStore();

  const [mapType, setMapType] = useState<MapLayerOption>('terrain');
  const [showRoute, setShowRoute] = useState(false);
  const [travelMode, setTravelMode] = useState<TravelModeOption>('WALKING');
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [routeState, setRouteState] = useState<{ loading: boolean; error: string | null }>({
    loading: false,
    error: null,
  });
  const [stepsExpanded, setStepsExpanded] = useState(false);
  const [placeDetailsById, setPlaceDetailsById] = useState<Record<string, PlaceEnrichment | null>>({});
  const [useFallbackMap, setUseFallbackMap] = useState(
    () =>
      !MAPS_API_KEY ||
      quotaExceeded ||
      (typeof window !== 'undefined' && Boolean(window.__gmpFallbackReason))
  );
  const [fallbackErrorCode, setFallbackErrorCode] = useState<string | null>(() =>
    typeof window !== 'undefined' ? window.__gmpFallbackErrorCode || null : null
  );
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [leafletFailed, setLeafletFailed] = useState(false);
  const [mapRetryNonce, setMapRetryNonce] = useState(0);
  const mapViewportRef = useRef<HTMLDivElement | null>(null);
  const manualGpsStoppedRef = useRef(false);
  const [locationConsentGiven, setLocationConsentGiven] = useState(() => Boolean(playerCoords));
  const [gpsUpdatedAt, setGpsUpdatedAt] = useState<number | null>(null);
  const [gpsTelemetryOpen, setGpsTelemetryOpen] = useState(false);
  const [voiceGuideEnabled, setVoiceGuideEnabled] = useState(false);
  const [refreshingWeather, setRefreshingWeather] = useState(false);
  const [explorePanelOpen, setExplorePanelOpen] = useState(false);
  const [nearbyCategory, setNearbyCategory] = useState<NearbyCategory>(null);
  const [nearbyPins, setNearbyPins] = useState<NearbyPlacePin[]>([]);
  const [nearbyStatus, setNearbyStatus] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchSuggestions, setSearchSuggestions] = useState<
    Array<{ id: string; text: string; select: () => Promise<void> }>
  >([]);
  const [searchedPin, setSearchedPin] = useState<NearbyPlacePin | null>(null);
  const [cameraCommand, setCameraCommand] = useState<CameraCommand | null>(null);

  const safeLocations = useMemo(
    () => (locations.length > 0 ? locations : DARJEELING_LOCATIONS),
    [locations]
  );
  const selectedLocation = useMemo(
    () => safeLocations.find((l) => l.id === selectedLocationId) || safeLocations[0],
    [safeLocations, selectedLocationId]
  );
  const unlockedIds = useMemo(() => new Set(stamps.map((s) => s.locationId)), [stamps]);
  const revealedIds = useMemo(
    () => new Set([...stamps.map((s) => s.locationId), ...solvedRiddleIds]),
    [stamps, solvedRiddleIds]
  );
  const revealedLocations = useMemo(
    () => safeLocations.filter((l) => revealedIds.has(l.id)),
    [safeLocations, revealedIds]
  );
  const isSelectedUnlocked = unlockedIds.has(selectedLocation.id);
  const isSelectedRiddleSolved = solvedRiddleIds.includes(selectedLocation.id);
  const isSelectedRevealed = isSelectedUnlocked || isSelectedRiddleSolved;
  const effectiveRadiusMeters = Math.min(100, selectedLocation.checkpointRadiusMeters || 100);
  const displaySelectedName = isSelectedRevealed
    ? selectedLocation.name
    : `${t('common.mystery')} #${selectedLocation.order}`;

  useEffect(() => {
    if (isSelectedRevealed) {
      setShowRoute(true);
    } else {
      setShowRoute(false);
      setRouteSummary(null);
    }
  }, [selectedLocation.id, isSelectedRevealed]);

  const liveGpsCoords = useMemo<LatLngPoint | null>(
    () => (playerCoords ? toLatLng(playerCoords) : null),
    [playerCoords]
  );
  const directDistance = useMemo<number | null>(
    () => (liveGpsCoords ? calculateDistanceMeters(liveGpsCoords, selectedLocation.coords) : null),
    [liveGpsCoords, selectedLocation.coords]
  );
  const gpsPowerMode: 'coarse' | 'precise' =
    directDistance !== null && directDistance <= 500 ? 'precise' : 'coarse';
  const selectedPlaceInfo = isSelectedRevealed ? placeDetailsById[selectedLocation.id] || null : null;

  useEffect(() => {
    if (!liveGpsCoords) {
      setRouteSummary(null);
      setRouteState({ loading: false, error: null });
    }
  }, [liveGpsCoords]);

  useEffect(() => {
    if (quotaExceeded || (typeof window !== 'undefined' && window.__gmpFallbackReason)) {
      setUseFallbackMap(true);
      setFallbackErrorCode(window.__gmpFallbackErrorCode || (quotaExceeded ? 'OverQuotaMapError' : null));
    }
  }, [quotaExceeded]);

  useEffect(() => {
    const onMapFallback = (evt: Event) => {
      const detail = (evt as CustomEvent<{ reason?: string; errorCode?: string }>).detail;
      if (detail?.errorCode || window.__gmpFallbackErrorCode) {
        setFallbackErrorCode(detail?.errorCode || window.__gmpFallbackErrorCode || null);
      }
      setUseFallbackMap(true);
    };
    window.addEventListener('gmp-map-fallback', onMapFallback);
    window.addEventListener('gmp-quota-exceeded', onMapFallback);
    return () => {
      window.removeEventListener('gmp-map-fallback', onMapFallback);
      window.removeEventListener('gmp-quota-exceeded', onMapFallback);
    };
  }, []);

  useEffect(() => {
    if (useFallbackMap || !MAPS_API_KEY || !mapViewportRef.current) return;
    const container = mapViewportRef.current;
    const checkGoogleErrorWidget = () => {
      if (container.querySelector('.gm-err-container')) {
        if (typeof window !== 'undefined' && !window.__gmpFallbackReason) {
          window.__gmpFallbackReason = 'auth';
        }
        setFallbackErrorCode((prev) => prev || window.__gmpFallbackErrorCode || 'GoogleMapsLoadError');
        setUseFallbackMap(true);
      }
    };
    checkGoogleErrorWidget();
    const observer = new MutationObserver(checkGoogleErrorWidget);
    observer.observe(container, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [useFallbackMap, mapRetryNonce]);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      setLeafletFailed(false);
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Automatically enable real-time GPS stream when browser permission is already granted
  useEffect(() => {
    if (
      manualGpsStoppedRef.current ||
      locationConsentGiven ||
      typeof navigator === 'undefined' ||
      !navigator.geolocation ||
      !navigator.permissions?.query
    ) {
      return;
    }
    let active = true;
    void navigator.permissions
      .query({ name: 'geolocation' })
      .then((perm) => {
        if (active && perm.state === 'granted' && !manualGpsStoppedRef.current) {
          setLocationConsentGiven(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [locationConsentGiven]);

  useEffect(() => {
    if (!locationConsentGiven || typeof navigator === 'undefined' || !navigator.geolocation) return;
    const onFix = (pos: GeolocationPosition) => {
      setPlayerCoords(
        {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracyMeters: Math.round(pos.coords.accuracy),
        },
        null
      );
      setGpsUpdatedAt(Date.now());
    };
    const onErr = (err: GeolocationPositionError) => {
      setPlayerCoords(
        null,
        err.code === err.PERMISSION_DENIED
          ? 'Location permission declined. Allow GPS access in your browser site settings to verify checkpoints on-site.'
          : 'GPS signal weak or unavailable indoors. Move near an open sky view and retry Enable Live GPS.'
      );
    };
    const isPrecise = gpsPowerMode === 'precise';
    const opts: PositionOptions = isPrecise
      ? { enableHighAccuracy: true, maximumAge: 0, timeout: 10_000 }
      : { enableHighAccuracy: false, maximumAge: 25_000, timeout: 10_000 };
    navigator.geolocation.getCurrentPosition(onFix, onErr, opts);
    const watchId = navigator.geolocation.watchPosition(onFix, onErr, opts);
    const intervalId = isPrecise
      ? null
      : window.setInterval(() => {
          navigator.geolocation.getCurrentPosition(onFix, onErr, opts);
        }, 30_000);
    return () => {
      navigator.geolocation.clearWatch(watchId);
      if (intervalId !== null) window.clearInterval(intervalId);
    };
  }, [locationConsentGiven, gpsPowerMode, setPlayerCoords]);

  useEffect(() => {
    if (!voiceGuideEnabled) {
      stopSpeech();
      return;
    }
    if (!isSelectedRevealed) return;
    const stepText = routeSummary?.steps?.[0]?.instructions;
    const summaryText = routeSummary
      ? `Heading to ${selectedLocation.name}. ${formatDistance(routeSummary.distanceMeters)}, about ${routeSummary.durationMinutes} minutes.${stepText ? ` Next: ${stepText}` : ''}`
      : directDistance !== null
        ? `Heading to ${selectedLocation.name}, ${formatDistance(directDistance)} away.`
        : `Voice guide active for ${selectedLocation.name}.`;
    speakCue(summaryText, language, true);
    return () => stopSpeech();
  }, [voiceGuideEnabled, isSelectedRevealed, selectedLocation.name, routeSummary, directDistance, language]);

  // Keep live meteorological telemetry fresh using real player or original checkpoint coordinates
  const weatherTargetLat = Number((liveGpsCoords?.lat ?? selectedLocation.coords.lat).toFixed(2));
  const weatherTargetLng = Number((liveGpsCoords?.lng ?? selectedLocation.coords.lng).toFixed(2));
  useEffect(() => {
    void refreshLiveConditions({ lat: weatherTargetLat, lng: weatherTargetLng });
    const intervalId = window.setInterval(() => {
      void refreshLiveConditions({ lat: weatherTargetLat, lng: weatherTargetLng }, true);
    }, 60_000);
    return () => window.clearInterval(intervalId);
  }, [weatherTargetLat, weatherTargetLng, refreshLiveConditions]);

  const handleRefreshConditions = async () => {
    setRefreshingWeather(true);
    try {
      await refreshLiveConditions(liveGpsCoords || selectedLocation.coords, true);
    } finally {
      setRefreshingWeather(false);
    }
  };

  const handleToggleGps = () => {
    if (locationConsentGiven) {
      manualGpsStoppedRef.current = true;
      setLocationConsentGiven(false);
      setGpsUpdatedAt(null);
      setPlayerCoords(null, null);
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setPlayerCoords(null, 'Geolocation is unsupported in this browser.');
      return;
    }
    manualGpsStoppedRef.current = false;
    setLocationConsentGiven(true);
  };

  const handlePlaceLoaded = useCallback((locId: string, info: PlaceEnrichment | null) => {
    setPlaceDetailsById((prev) => ({ ...prev, [locId]: info }));
  }, []);

  const handleNearbyLoaded = useCallback((pins: OnlineNearbyPin[], statusMsg: string | null) => {
    setNearbyPins(pins);
    setNearbyStatus(statusMsg);
  }, []);

  const handleSearchPinSelected = useCallback((pin: OnlineNearbyPin) => {
    setSearchedPin(pin);
    setSearchQuery(pin.displayName);
    setCameraCommand({ type: 'point', point: pin.position, nonce: Date.now() });
  }, []);

  const handleFallbackRequested = useCallback(() => {
    if (typeof window !== 'undefined' && !window.__gmpFallbackReason) {
      window.__gmpFallbackReason = 'error';
    }
    if (typeof window !== 'undefined' && window.__gmpFallbackErrorCode) {
      setFallbackErrorCode(window.__gmpFallbackErrorCode);
    }
    setUseFallbackMap(true);
  }, []);

  const handleRetryGoogleMaps = useCallback(() => {
    if (typeof window === 'undefined') return;
    const mapsAlreadyLoaded = Boolean(
      (window as unknown as { google?: { maps?: unknown } }).google?.maps
    );
    const hadPersistentFailure = Boolean(window.__gmpFallbackReason);
    if (mapsAlreadyLoaded || hadPersistentFailure) {
      try {
        window.sessionStorage.setItem('dq_resume_quest_after_reload', '1');
      } catch {
        // Ignore storage restrictions
      }
      window.location.reload();
      return;
    }
    window.__gmpFallbackReason = undefined;
    window.__gmpFallbackErrorCode = undefined;
    setFallbackErrorCode(null);
    setMapRetryNonce((n) => n + 1);
    setUseFallbackMap(false);
  }, []);

  const issueCameraCommand = (type: CameraCommand['type']) => {
    setCameraCommand({ type, nonce: Date.now() });
  };

  const cycleMapType = () => {
    setMapType((prev) => (prev === 'terrain' ? 'hybrid' : prev === 'hybrid' ? 'roadmap' : 'terrain'));
  };

  const googleMapsDirectionsUrl = `https://www.google.com/maps/dir/?api=1${
    liveGpsCoords ? `&origin=${liveGpsCoords.lat},${liveGpsCoords.lng}` : ''
  }&destination=${selectedLocation.coords.lat},${selectedLocation.coords.lng}&travelmode=${travelMode === 'TWO_WHEELER' ? 'two-wheeler' : travelMode.toLowerCase()}&hl=${language}`;

  const svgExplorerPoint = liveGpsCoords || selectedLocation.coords;
  const explorerSvgX = Math.max(
    36,
    Math.min(764, ((svgExplorerPoint.lng - 88.228) / (88.29 - 88.228)) * 700 + 50)
  );
  const explorerSvgY = Math.max(
    28,
    Math.min(392, (1 - (svgExplorerPoint.lat - 26.99) / (27.055 - 26.99)) * 340 + 35)
  );
  const targetSvgX = ((selectedLocation.coords.lng - 88.228) / (88.29 - 88.228)) * 700 + 50;
  const targetSvgY = (1 - (selectedLocation.coords.lat - 26.99) / (27.055 - 26.99)) * 340 + 35;

  const showGoogleMap = !useFallbackMap && Boolean(MAPS_API_KEY) && isOnline;
  const showOnlineLeafletMap = !showGoogleMap && isOnline && !leafletFailed;
  const showOfflineSvgMap = !showGoogleMap && !showOnlineLeafletMap;

  const offlineRidgeMap = (
    /* Interactive Topographic Offline Ridge Map when genuinely offline or map tiles unavailable */
    <div className="relative w-full h-full bg-gradient-to-br from-[#102E2A] via-[#0B1819] to-[#030712] p-3.5 sm:p-5 flex flex-col justify-between gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#F5F1E8]/75">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span>Topographic Offline Ridge Map · Darjeeling (26.99°N – 27.05°N)</span>
          {fallbackErrorCode && (
            <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-[11px] text-amber-200">
              {fallbackErrorCode}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setLeafletFailed(false);
              setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
            }}
            className="underline text-[#10B981] whitespace-nowrap shrink-0"
          >
            Retry Online Map
          </button>
          {MAPS_API_KEY && (
            <button
              type="button"
              onClick={handleRetryGoogleMaps}
              className="underline text-[#FFB800] whitespace-nowrap shrink-0"
            >
              {t('map.retryGoogleMaps')}
            </button>
          )}
        </div>
      </div>

      <svg
        viewBox="0 0 800 420"
        className="w-full h-[220px] sm:h-[330px]"
        role="img"
        aria-label="Interactive Darjeeling checkpoint map"
      >
        <path
          d="M40 340 Q220 270 380 230 T750 100"
          fill="none"
          stroke="#FFB800"
          strokeOpacity="0.28"
          strokeWidth="3"
          strokeDasharray="8 6"
        />

        {showRoute && liveGpsCoords && (
          <line
            x1={explorerSvgX}
            y1={explorerSvgY}
            x2={targetSvgX}
            y2={targetSvgY}
            stroke="#FFB800"
            strokeWidth="2.5"
            strokeDasharray="6 4"
          />
        )}

        <circle
          cx={targetSvgX}
          cy={targetSvgY}
          r="26"
          fill={isSelectedUnlocked ? '#10B981' : '#FFB800'}
          fillOpacity="0.14"
          stroke={isSelectedUnlocked ? '#10B981' : '#FFB800'}
          strokeOpacity="0.55"
          strokeDasharray="4 3"
        />

        {revealedLocations.map((loc) => {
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

        {/* Explorer Position Indicator (only when genuine live GPS fix exists) */}
        {liveGpsCoords && (
          <g transform={`translate(${explorerSvgX}, ${explorerSvgY})`}>
            <circle r="10" fill="#8B5CF6" stroke="#F5F1E8" strokeWidth="2" />
            <text y="-14" textAnchor="middle" fontSize="9" fontWeight="700" fill="#C4B5FD">
              You
            </text>
          </g>
        )}
      </svg>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#F5F1E8]/80">
        <span>Click any unlocked destination pin to check its 100m geofence zone.</span>
        {isSelectedRevealed && (
          <a
            href={googleMapsDirectionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#FFB800] underline font-medium whitespace-nowrap shrink-0"
          >
            {t('map.directions')}
          </a>
        )}
      </div>
    </div>
  );

  const onlineLeafletMap = (
    <div className="relative w-full h-full">
      <OnlineLeafletMap
        locations={revealedLocations}
        selectedLocation={selectedLocation}
        unlockedIds={unlockedIds}
        revealedIds={revealedIds}
        playerCoords={liveGpsCoords}
        showRoute={showRoute}
        travelMode={travelMode}
        mapType={mapType}
        cameraCommand={cameraCommand}
        nearbyCategory={nearbyCategory}
        searchQuery={searchQuery}
        nearbyPins={nearbyPins}
        searchedPin={searchedPin}
        onSelectLocation={selectLocation}
        onRouteState={setRouteState}
        onRouteComputed={setRouteSummary}
        onSuggestionsChanged={setSearchSuggestions}
        onNearbyPinsLoaded={handleNearbyLoaded}
        onSearchPinSelected={handleSearchPinSelected}
        onLoadFailed={() => setLeafletFailed(true)}
      />
      {MAPS_API_KEY && (
        <div className="absolute top-2.5 right-2.5 z-[450] max-w-[calc(100%-3.5rem)] flex flex-wrap items-center justify-end gap-x-2 gap-y-0.5 px-2.5 py-1 rounded-lg bg-[#030712]/80 backdrop-blur border border-white/15 text-[11px] text-[#F5F1E8]/90 shadow-md text-right">
          <span>
            {fallbackErrorCode
              ? `Live Map (OSM) · Google Maps: ${fallbackErrorCode}`
              : 'Live Online Map · OpenStreetMap'}
          </span>
          <button
            type="button"
            onClick={handleRetryGoogleMaps}
            className="text-[#FFB800] underline font-semibold whitespace-nowrap shrink-0"
          >
            {t('map.retryGoogleMaps')}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="rounded-xl border border-[#102E2A]/20 dark:border-white/10 bg-white dark:bg-[#0B1416] overflow-hidden">
      {/* Live Meteorological Conditions Header Strip */}
      {liveConditions && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-3.5 sm:px-4 py-2 bg-[#102E2A] text-[#F5F1E8] text-xs border-b border-white/10">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#FFB800]">
              <CloudSun className="w-3.5 h-3.5 shrink-0" />
              {t('map.liveWeather', { temp: liveConditions.temperatureC, condition: liveConditions.conditionLabel })}
            </span>
            <span className="text-[#F5F1E8]/75 tabular-nums">
              {t('map.visibilityWind', { vis: liveConditions.visibilityKm, wind: liveConditions.windKmh })}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 text-[#10B981] tabular-nums">
              <Sunrise className="w-3.5 h-3.5" />
              {t('map.sunrise', { time: liveConditions.sunriseLocal })}
            </span>
            <button
              type="button"
              onClick={() => void handleRefreshConditions()}
              disabled={refreshingWeather}
              title={new Date(liveConditions.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              className="inline-flex items-center gap-1 text-[11px] text-[#F5F1E8]/80 hover:text-[#FFB800] tabular-nums disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${refreshingWeather ? 'animate-spin' : ''}`} />
              {new Date(liveConditions.fetchedAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </button>
          </div>
        </div>
      )}

      {/* Map Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 sm:px-4 py-3 border-b border-[#102E2A]/15 dark:border-white/10">
        <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
          <Compass className="w-5 h-5 text-[#FFB800] shrink-0 mt-0.5 sm:mt-0" />
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-[#030712] dark:text-[#F5F1E8]">
              {t('map.title')}
            </h3>
            <p className="text-xs text-[#102E2A]/75 dark:text-[#F5F1E8]/65 tabular-nums break-words">
              {isSelectedRevealed
                ? `${displaySelectedName} (${selectedLocation.coords.lat.toFixed(4)}°N, ${selectedLocation.coords.lng.toFixed(4)}°E) · ${
                    liveGpsCoords && directDistance !== null
                      ? `${
                          routeSummary && !routeSummary.fallbackDirect
                            ? `${formatDistance(routeSummary.distanceMeters)} (${formatDistance(directDistance)})`
                            : `${formatDistance(directDistance)}`
                        } · ${liveGpsCoords.lat.toFixed(4)}°N, ${liveGpsCoords.lng.toFixed(4)}°E (${formatGpsAccuracy(playerCoords?.accuracyMeters)})`
                      : t('map.liveGpsOffTarget')
                  }${
                    liveGpsCoords && gpsUpdatedAt
                      ? ` · ${new Date(gpsUpdatedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}`
                      : ''
                  }`
                : `${t('common.mystery')} #${selectedLocation.order} · ${
                    liveGpsCoords && directDistance !== null
                      ? `${formatDistance(directDistance)} · ${liveGpsCoords.lat.toFixed(4)}°N, ${liveGpsCoords.lng.toFixed(4)}°E (${formatGpsAccuracy(playerCoords?.accuracyMeters)})${
                          gpsUpdatedAt
                            ? ` · ${new Date(gpsUpdatedAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                                second: '2-digit',
                              })}`
                            : ''
                        }`
                      : t('map.liveGpsOffLocked')
                  }`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (playerCoords || locationConsentGiven) {
                setGpsTelemetryOpen(true);
              } else {
                handleToggleGps();
              }
            }}
            title={
              playerCoords || locationConsentGiven
                ? gpsPowerMode === 'coarse'
                  ? GPS_BATTERY_SAVER_TOOLTIP
                  : GPS_PRECISE_TOOLTIP
                : t('map.enableLiveGps')
            }
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              playerCoords || locationConsentGiven
                ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/35'
                : 'border-[#102E2A]/20 dark:border-white/15 hover:bg-[#102E2A]/5 dark:hover:bg-white/10'
            }`}
          >
            <LocateFixed className="w-3.5 h-3.5 text-[#10B981]" />
            {playerCoords ? t('map.gpsLockedStop') : locationConsentGiven ? t('map.gpsActiveStop') : t('map.enableLiveGps')}
          </button>

          {isSelectedRevealed && (
            <>
              <button
                type="button"
                onClick={() => {
                  setShowRoute((prev) => {
                    if (prev) {
                      setRouteSummary(null);
                      setRouteState({ loading: false, error: null });
                      setStepsExpanded(false);
                    }
                    return !prev;
                  });
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  showRoute
                    ? 'bg-[#FFB800] text-[#030712] border-[#FFB800]'
                    : 'border-[#102E2A]/20 dark:border-white/15 hover:bg-[#102E2A]/5 dark:hover:bg-white/10'
                }`}
              >
                <RouteIcon className="w-3.5 h-3.5" />
                {showRoute ? t('map.hideRoute') : t('map.showRoute')}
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
                    {t('map.walk')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTravelMode('TWO_WHEELER')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 font-medium ${
                      travelMode === 'TWO_WHEELER'
                        ? 'bg-[#102E2A] text-[#F5F1E8]'
                        : 'hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    <Bike className="w-3.5 h-3.5" />
                    {t('map.bike')}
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
                    {t('map.car')}
                  </button>
                </div>
              )}

              {!showOfflineSvgMap && (
                <>
                  <button
                    type="button"
                    onClick={cycleMapType}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#102E2A]/20 dark:border-white/15 hover:bg-[#102E2A]/5 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                  >
                    {mapType === 'terrain' ? (
                      <>
                        <Mountain className="w-3.5 h-3.5 text-[#10B981]" />
                        {t('map.terrain')}
                      </>
                    ) : mapType === 'hybrid' ? (
                      <>
                        <Satellite className="w-3.5 h-3.5 text-[#FFB800]" />
                        {t('map.satellite')}
                      </>
                    ) : (
                      <>
                        <Layers className="w-3.5 h-3.5" />
                        {t('map.roadmap')}
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setExplorePanelOpen((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      explorePanelOpen || nearbyCategory || searchedPin
                        ? 'bg-[#102E2A] text-[#F5F1E8] border-[#102E2A]'
                        : 'border-[#102E2A]/20 dark:border-white/15 hover:bg-[#102E2A]/5 dark:hover:bg-white/10'
                    }`}
                  >
                    <Search className="w-3.5 h-3.5 text-[#FFB800]" />
                    {t('map.exploreStops')}
                  </button>

                  <button
                    type="button"
                    onClick={() => issueCameraCommand('fit-all')}
                    title={t('map.fitAll')}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[#102E2A]/20 dark:border-white/15 hover:bg-[#102E2A]/5 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    {t('map.fitAll')}
                  </button>

                  <button
                    type="button"
                    onClick={() => issueCameraCommand('target')}
                    title="Center on unlocked destination"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[#102E2A]/20 dark:border-white/15 hover:bg-[#102E2A]/5 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Crosshair className="w-3.5 h-3.5 text-[#FFB800]" />
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* Collapsible Explore Stops & Place Search Drawer */}
      {isSelectedRevealed && !showOfflineSvgMap && explorePanelOpen && (
        <div className="px-3.5 sm:px-4 py-3 text-xs bg-[#F5F1E8]/70 dark:bg-[#081012] border-b border-[#102E2A]/15 dark:border-white/10 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative w-full sm:w-auto sm:flex-1 sm:min-w-[220px]">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#030712]/50 dark:text-[#F5F1E8]/50" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('map.searchPlaceholder')}
                className="w-full pl-8 pr-8 py-1.5 rounded-lg border border-[#102E2A]/20 dark:border-white/15 bg-white dark:bg-[#0B1416] text-xs outline-none focus:border-[#FFB800]"
              />
              {(searchQuery || searchedPin) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchSuggestions([]);
                    setSearchedPin(null);
                  }}
                  aria-label="Clear place search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#030712]/50 dark:text-[#F5F1E8]/50 hover:text-[#FFB800]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {searchSuggestions.length > 0 && (
                <ul className="absolute z-30 left-0 right-0 mt-1 rounded-lg border border-[#102E2A]/20 dark:border-white/15 bg-white dark:bg-[#0B1416] shadow-xl divide-y divide-[#102E2A]/10 dark:divide-white/10">
                  {searchSuggestions.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => void s.select()}
                        className="w-full text-left px-3 py-2 text-xs hover:bg-[#FFB800]/15 transition-colors"
                      >
                        {s.text}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setNearbyCategory((prev) => (prev === 'cafe' ? null : 'cafe'))}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium transition-colors ${
                  nearbyCategory === 'cafe'
                    ? 'bg-amber-500 text-[#030712] border-amber-500'
                    : 'border-[#102E2A]/20 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <Coffee className="w-3.5 h-3.5" />
                {t('map.nearbyCafes')}
              </button>
              <button
                type="button"
                onClick={() => setNearbyCategory((prev) => (prev === 'transit' ? null : 'transit'))}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium transition-colors ${
                  nearbyCategory === 'transit'
                    ? 'bg-sky-500 text-white border-sky-500'
                    : 'border-[#102E2A]/20 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <TrainFront className="w-3.5 h-3.5" />
                {t('map.nearbyTransit')}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!liveGpsCoords) {
                    handleToggleGps();
                  } else {
                    issueCameraCommand('explorer');
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#8B5CF6]/40 text-[#8B5CF6] font-medium hover:bg-[#8B5CF6]/10"
              >
                <Navigation className="w-3 h-3" />
                {liveGpsCoords ? t('map.myPosition') : t('map.locateMe')}
              </button>
            </div>
          </div>

          {nearbyStatus && (
            <p className="text-[11px] text-[#030712]/70 dark:text-[#F5F1E8]/70">{nearbyStatus}</p>
          )}
        </div>
      )}

      {/* Active GPS / Geofence Status Notice */}
      {(gpsError || playerCoords) && (
        <div className="px-4 py-2 text-xs bg-[#102E2A]/10 dark:bg-[#102E2A]/60 text-[#030712] dark:text-[#F5F1E8]/85 flex items-center justify-between gap-3 border-b border-white/10">
          <span>
            {gpsError
              ? gpsError
              : !isSelectedRevealed
                ? `Live GPS locked (${formatGpsAccuracy(playerCoords?.accuracyMeters)}) · ${
                    directDistance !== null ? `${formatDistance(directDistance)} direct to Mystery #${selectedLocation.order}` : `Mystery #${selectedLocation.order}`
                  } · Decode clue to reveal map.`
                : directDistance !== null && directDistance <= effectiveRadiusMeters
                  ? `Live GPS inside 100m geofence (${directDistance}m from ${displaySelectedName}). Photo attachment unlocked!`
                  : `Live GPS locked (${formatGpsAccuracy(playerCoords?.accuracyMeters)}) · ${
                      routeSummary && !routeSummary.fallbackDirect
                        ? `${formatDistance(routeSummary.distanceMeters)} road (${directDistance !== null ? formatDistance(directDistance) : '--'} direct)`
                        : directDistance !== null
                          ? `${formatDistance(directDistance)} direct`
                          : '--'
                    } from ${displaySelectedName} (within ${effectiveRadiusMeters}m unlocks photo verification).`}
          </span>
        </div>
      )}

      {/* Explicit sized Map Viewport (Locked until riddle solved) */}
      <div
        ref={mapViewportRef}
        className={`relative w-full bg-[#0B1416] ${
          isSelectedRevealed
            ? 'h-[320px] sm:h-[440px] lg:h-[520px]'
            : 'h-[240px] sm:h-[440px] lg:h-[520px]'
        }`}
      >
        {!isSelectedRevealed ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 sm:p-6 text-center bg-gradient-to-br from-[#102E2A] via-[#0B1819] to-[#030712] text-[#F5F1E8] space-y-3 sm:space-y-4">
            <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-[#FFB800]/15 border border-[#FFB800]/45 flex items-center justify-center shadow-lg">
              <Lock className="w-6 h-6 sm:w-8 sm:h-8 text-[#FFB800]" />
            </div>
            <div className="space-y-1.5 sm:space-y-2 max-w-md">
              <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-widest text-[#FFB800]">
                {t('map.lockedEyebrow', { order: selectedLocation.order })}
              </p>
              <h4 className="font-display text-lg sm:text-2xl font-bold">
                {t('map.lockedTitle')}
              </h4>
              <p className="text-xs sm:text-sm text-[#F5F1E8]/75 leading-relaxed">
                {t('map.lockedDesc')}
              </p>
            </div>
            <button
              type="button"
              onClick={handleToggleGps}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FFB800] text-[#030712] text-xs font-bold hover:bg-[#e5a600] transition-colors"
            >
              <LocateFixed className="w-4 h-4" />
              {playerCoords
                ? t('map.gpsReady', { acc: formatGpsAccuracy(playerCoords.accuracyMeters) })
                : t('map.enableGpsTracker')}
            </button>
          </div>
        ) : (
          <MapsErrorBoundary
            key={mapRetryNonce}
            fallback={showOnlineLeafletMap ? onlineLeafletMap : offlineRidgeMap}
            onError={handleFallbackRequested}
          >
            {showGoogleMap ? (
              <APIProvider
                apiKey={MAPS_API_KEY}
                libraries={['marker', 'routes', 'places']}
                language={language}
                region="IN"
                onError={handleFallbackRequested}
              >
                <MapsInner
                  locations={revealedLocations}
                  selectedLocation={selectedLocation}
                  unlockedIds={unlockedIds}
                  revealedIds={revealedIds}
                  playerCoords={liveGpsCoords}
                  showRoute={showRoute}
                  travelMode={travelMode}
                  mapType={mapType}
                  cameraCommand={cameraCommand}
                  nearbyCategory={nearbyCategory}
                  searchQuery={searchQuery}
                  nearbyPins={nearbyPins}
                  searchedPin={searchedPin}
                  language={language}
                  onSelectLocation={selectLocation}
                  onRouteState={setRouteState}
                  onRouteComputed={setRouteSummary}
                  onPlaceLoaded={handlePlaceLoaded}
                  onSuggestionsChanged={setSearchSuggestions}
                  onNearbyPinsLoaded={handleNearbyLoaded}
                  onSearchPinSelected={handleSearchPinSelected}
                  onFallbackRequested={handleFallbackRequested}
                />
              </APIProvider>
            ) : showOnlineLeafletMap ? (
              onlineLeafletMap
            ) : (
              offlineRidgeMap
            )}
          </MapsErrorBoundary>
        )}
      </div>

      {/* Route Status / Expandable Turn-by-Turn Steps */}
      {showRoute &&
        isSelectedRevealed &&
        (!liveGpsCoords ||
          routeState.loading ||
          routeState.error ||
          (routeSummary && routeSummary.steps.length > 0)) && (
        <div className="px-4 py-2.5 bg-[#102E2A]/6 dark:bg-white/[0.03] border-t border-[#102E2A]/15 dark:border-white/10 text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[#030712]/80 dark:text-[#F5F1E8]/80">
              {!liveGpsCoords
                ? t('map.enableGpsForRoute')
                : routeState.loading
                  ? t('map.calculatingRoute')
                  : routeState.error
                    ? routeState.error
                    : t('map.routeStepsComputed', { count: routeSummary?.steps.length ?? 0 })}
            </span>
            {!liveGpsCoords ? (
              <button
                type="button"
                onClick={handleToggleGps}
                className="inline-flex items-center gap-1 text-[#10B981] font-semibold hover:underline"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                {t('map.enableLiveGps')}
              </button>
            ) : (
              <div className="flex items-center gap-3">
                <VoiceGuideToggle enabled={voiceGuideEnabled} onToggle={setVoiceGuideEnabled} />
                {routeSummary && routeSummary.steps.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setStepsExpanded((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-[#FFB800] font-semibold hover:underline"
                  >
                    {stepsExpanded ? t('map.hideSteps') : t('map.viewSteps')}
                    {stepsExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>
            )}
          </div>
          {stepsExpanded && routeSummary && routeSummary.steps.length > 0 && (
            <ol className="max-h-40 overflow-y-auto space-y-1.5 pr-1 text-[11px] text-[#030712]/80 dark:text-[#F5F1E8]/80 list-decimal list-inside">
              {routeSummary.steps.map((step, idx) => (
                <li key={idx} className="leading-relaxed">
                  <span>{step.instructions}</span>
                  {(step.distanceText || step.durationText) && (
                    <span className="ml-1.5 font-mono-tabular text-[#10B981]">
                      ({[step.distanceText, step.durationText].filter(Boolean).join(' · ')})
                    </span>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      {/* Live Google Places Enrichment Strip (Unlocked Checkpoints Only) */}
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
              <span className="text-[#10B981] font-medium">{t('map.openOperational')}</span>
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
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 px-3.5 sm:px-4 py-2.5 sm:py-3 bg-[#F5F1E8]/60 dark:bg-[#081012] border-t border-[#102E2A]/15 dark:border-white/10 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#030712]/80 dark:text-[#F5F1E8]/80 tabular-nums">
          <span>
            {isSelectedRevealed
              ? `${selectedLocation.coords.lat.toFixed(4)}° N, ${selectedLocation.coords.lng.toFixed(4)}° E`
              : t('map.coordsHidden')}
          </span>
          <span>{t('map.radiusLabel', { radius: effectiveRadiusMeters })}</span>
          {isSelectedRevealed && routeSummary && (
            <span className="text-[#10B981] font-semibold">
              {routeSummary.travelMode === 'WALKING'
                ? t('map.walk')
                : routeSummary.travelMode === 'TWO_WHEELER'
                  ? t('map.bike')
                  : t('map.car')}
              : {formatDistance(routeSummary.distanceMeters)} · ~{routeSummary.durationMinutes} min
            </span>
          )}
        </div>
        {isSelectedRevealed ? (
          <a
            href={googleMapsDirectionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-semibold text-[#102E2A] dark:text-[#FFB800] hover:underline"
          >
            <Navigation className="w-3.5 h-3.5" />
            {t('map.directions')}
          </a>
        ) : (
          <span
            title="Safety Lock Active: Map & routes stay hidden while moving; all 100m zones are verified public pedestrian viewpoints away from cliffs and restricted areas."
            className="inline-flex items-center gap-1.5 font-semibold text-[#030712]/50 dark:text-[#F5F1E8]/50"
          >
            <Lock className="w-3.5 h-3.5" />
            {t('map.directionsLocked')}
          </span>
        )}
      </div>
      <GpsTelemetryModal
        open={gpsTelemetryOpen}
        onClose={() => setGpsTelemetryOpen(false)}
        onStopGps={handleToggleGps}
        powerMode={gpsPowerMode}
        distanceMeters={directDistance}
        accuracyMeters={playerCoords?.accuracyMeters}
        isOnline={isOnline}
        tempC={liveConditions?.temperatureC ?? null}
      />
    </div>
  );
};
