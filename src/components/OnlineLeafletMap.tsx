import React, { useEffect, useRef, useState } from 'react';
import { DestinationLocation } from '../types/quest';
import { calculateDistanceMeters, formatDistance } from '../utils/questLogic';

export type OnlineMapLayerOption = 'roadmap' | 'terrain' | 'hybrid';
export type OnlineTravelModeOption = 'WALKING' | 'DRIVING' | 'TWO_WHEELER';
export type OnlineNearbyCategory = 'cafe' | 'transit' | null;

export interface OnlineLatLngPoint {
  lat: number;
  lng: number;
}

export interface OnlineRouteStepSummary {
  instructions: string;
  distanceText: string;
  durationText: string;
}

export interface OnlineRouteSummary {
  distanceMeters: number;
  durationMinutes: number;
  travelMode: OnlineTravelModeOption;
  steps: OnlineRouteStepSummary[];
  fallbackDirect?: boolean;
}

export interface OnlineNearbyPin {
  id: string;
  displayName: string;
  formattedAddress: string;
  position: OnlineLatLngPoint;
  category: 'cafe' | 'transit' | 'search';
}

export interface OnlineCameraCommand {
  type: 'target' | 'explorer' | 'fit-all' | 'point';
  point?: OnlineLatLngPoint;
  nonce: number;
}

interface LeafletLatLng {
  lat: number;
  lng: number;
}

interface LeafletLayer {
  addTo: <T extends LeafletLayer>(this: T, map: LeafletMapInstance) => T;
  remove: () => void;
}

interface LeafletMarker extends LeafletLayer {
  bindPopup: (html: string) => LeafletMarker;
  openPopup: () => LeafletMarker;
  on: (event: string, fn: () => void) => LeafletMarker;
}

interface LeafletCircle extends LeafletLayer {}

interface LeafletPolyline extends LeafletLayer {
  getBounds: () => unknown;
}

interface LeafletLayerGroup extends LeafletLayer {
  clearLayers: () => void;
  addLayer: (layer: LeafletLayer) => void;
}

interface LeafletMapInstance {
  setView: (center: [number, number], zoom: number) => LeafletMapInstance;
  panTo: (center: [number, number]) => LeafletMapInstance;
  getZoom: () => number;
  setZoom: (zoom: number) => LeafletMapInstance;
  fitBounds: (bounds: unknown, opts?: { padding?: [number, number] }) => LeafletMapInstance;
  remove: () => void;
}

interface LeafletNamespace {
  map: (el: HTMLElement, opts?: Record<string, unknown>) => LeafletMapInstance;
  tileLayer: (url: string, opts?: Record<string, unknown>) => LeafletLayer;
  divIcon: (opts: Record<string, unknown>) => unknown;
  marker: (coords: [number, number], opts?: Record<string, unknown>) => LeafletMarker;
  circle: (coords: [number, number], opts?: Record<string, unknown>) => LeafletCircle;
  polyline: (coords: Array<[number, number]>, opts?: Record<string, unknown>) => LeafletPolyline;
  layerGroup: () => LeafletLayerGroup;
  latLngBounds: (coords: Array<[number, number]>) => {
    extend: (pt: [number, number]) => void;
  };
}

let leafletLoadPromise: Promise<LeafletNamespace> | null = null;

function ensureLeafletCss(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById('leaflet-cdn-css')) return;
  const link = document.createElement('link');
  link.id = 'leaflet-cdn-css';
  link.rel = 'stylesheet';
  link.href = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css';
  link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error(`Failed to load ${src}`));
    };
    document.head.appendChild(script);
  });
}

async function loadLeaflet(): Promise<LeafletNamespace> {
  if (typeof window === 'undefined') {
    throw new Error('Leaflet requires a browser environment.');
  }
  const win = window as unknown as { L?: LeafletNamespace };
  if (win.L && typeof win.L.map === 'function') {
    return win.L;
  }
  if (!leafletLoadPromise) {
    ensureLeafletCss();
    leafletLoadPromise = (async () => {
      try {
        await loadScript('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js');
      } catch {
        await loadScript('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js');
      }
      if (!win.L || typeof win.L.map !== 'function') {
        throw new Error('Leaflet failed to initialize.');
      }
      return win.L;
    })().catch((err) => {
      leafletLoadPromise = null;
      throw err;
    });
  }
  return leafletLoadPromise;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface OnlineLeafletMapProps {
  locations: DestinationLocation[];
  selectedLocation: DestinationLocation;
  unlockedIds: Set<string>;
  revealedIds: Set<string>;
  playerCoords: OnlineLatLngPoint | null;
  showRoute: boolean;
  travelMode: OnlineTravelModeOption;
  mapType: OnlineMapLayerOption;
  cameraCommand: OnlineCameraCommand | null;
  nearbyCategory: OnlineNearbyCategory;
  searchQuery: string;
  nearbyPins: OnlineNearbyPin[];
  searchedPin: OnlineNearbyPin | null;
  onSelectLocation: (id: string) => void;
  onRouteState: (state: { loading: boolean; error: string | null }) => void;
  onRouteComputed: (summary: OnlineRouteSummary | null) => void;
  onSuggestionsChanged: (
    items: Array<{ id: string; text: string; select: () => Promise<void> }>
  ) => void;
  onNearbyPinsLoaded: (pins: OnlineNearbyPin[], statusMsg: string | null) => void;
  onSearchPinSelected: (pin: OnlineNearbyPin) => void;
  onLoadFailed: () => void;
}

export const OnlineLeafletMap: React.FC<OnlineLeafletMapProps> = ({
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
  onSelectLocation,
  onRouteState,
  onRouteComputed,
  onSuggestionsChanged,
  onNearbyPinsLoaded,
  onSearchPinSelected,
  onLoadFailed,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMapInstance | null>(null);
  const leafletRef = useRef<LeafletNamespace | null>(null);
  const tileLayersRef = useRef<LeafletLayer[]>([]);
  const markersGroupRef = useRef<LeafletLayerGroup | null>(null);
  const nearbyGroupRef = useRef<LeafletLayerGroup | null>(null);
  const routeGroupRef = useRef<LeafletLayerGroup | null>(null);
  const prevLocIdRef = useRef<string | null>(null);
  const [mapReady, setMapReady] = useState(false);

  // Initialize Leaflet map instance once
  useEffect(() => {
    let cancelled = false;
    loadLeaflet()
      .then((L) => {
        if (cancelled || !containerRef.current) return;
        leafletRef.current = L;
        const map = L.map(containerRef.current, {
          zoomControl: true,
          attributionControl: true,
        }).setView([selectedLocation.coords.lat, selectedLocation.coords.lng], 13);

        markersGroupRef.current = L.layerGroup().addTo(map);
        nearbyGroupRef.current = L.layerGroup().addTo(map);
        routeGroupRef.current = L.layerGroup().addTo(map);
        mapRef.current = map;
        prevLocIdRef.current = selectedLocation.id;
        setMapReady(true);
      })
      .catch(() => {
        if (!cancelled) onLoadFailed();
      });

    return () => {
      cancelled = true;
      setMapReady(false);
      tileLayersRef.current.forEach((l) => l.remove());
      tileLayersRef.current = [];
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      markersGroupRef.current = null;
      nearbyGroupRef.current = null;
      routeGroupRef.current = null;
    };
    // Only initialize once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch tile layer when mapType changes
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!mapReady || !map || !L) return;

    tileLayersRef.current.forEach((l) => l.remove());
    tileLayersRef.current = [];

    if (mapType === 'terrain') {
      const topo = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Tiles © Esri, OpenStreetMap contributors',
          maxZoom: 18,
        }
      ).addTo(map);
      tileLayersRef.current = [topo];
    } else if (mapType === 'hybrid') {
      const sat = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Imagery © Esri',
          maxZoom: 18,
        }
      ).addTo(map);
      const labels = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 18,
        }
      ).addTo(map);
      tileLayersRef.current = [sat, labels];
    } else {
      const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);
      tileLayersRef.current = [osm];
    }
  }, [mapReady, mapType]);

  // Pan to newly selected location
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    if (prevLocIdRef.current !== selectedLocation.id) {
      prevLocIdRef.current = selectedLocation.id;
      map.panTo([selectedLocation.coords.lat, selectedLocation.coords.lng]);
      if (map.getZoom() < 13) {
        map.setZoom(14);
      }
    }
  }, [mapReady, selectedLocation.id, selectedLocation.coords.lat, selectedLocation.coords.lng]);

  // Handle camera commands (target, explorer, fit-all, point)
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!mapReady || !map || !L || !cameraCommand) return;
    if (cameraCommand.type === 'target') {
      map.setView([selectedLocation.coords.lat, selectedLocation.coords.lng], 15);
    } else if (cameraCommand.type === 'explorer') {
      if (playerCoords) {
        map.setView([playerCoords.lat, playerCoords.lng], 15);
      }
    } else if (cameraCommand.type === 'point' && cameraCommand.point) {
      map.setView([cameraCommand.point.lat, cameraCommand.point.lng], 16);
    } else if (cameraCommand.type === 'fit-all') {
      const pts: Array<[number, number]> = locations.map((l) => [l.coords.lat, l.coords.lng]);
      if (playerCoords) {
        pts.push([playerCoords.lat, playerCoords.lng]);
      }
      if (pts.length > 0) {
        const bounds = L.latLngBounds(pts);
        map.fitBounds(bounds, { padding: [48, 48] });
      }
    }
  }, [mapReady, cameraCommand, locations, selectedLocation.coords.lat, selectedLocation.coords.lng, playerCoords?.lat, playerCoords?.lng]);

  // Render checkpoint markers, geofence circle, and live explorer marker
  useEffect(() => {
    const L = leafletRef.current;
    const group = markersGroupRef.current;
    if (!mapReady || !L || !group) return;

    group.clearLayers();

    const isSelectedUnlocked = unlockedIds.has(selectedLocation.id);
    const circleRadius = Math.min(100, selectedLocation.checkpointRadiusMeters || 100);
    const circle = L.circle([selectedLocation.coords.lat, selectedLocation.coords.lng], {
      radius: circleRadius,
      color: isSelectedUnlocked ? '#10B981' : '#FFB800',
      weight: 2,
      opacity: 0.8,
      fillColor: isSelectedUnlocked ? '#10B981' : '#FFB800',
      fillOpacity: 0.14,
    });
    group.addLayer(circle);

    locations
      .filter((loc) => revealedIds.has(loc.id) || unlockedIds.has(loc.id) || loc.id === selectedLocation.id)
      .forEach((loc) => {
        const unlocked = unlockedIds.has(loc.id);
        const revealed = revealedIds.has(loc.id) || unlocked;
        const selected = loc.id === selectedLocation.id;
        const bg = selected ? '#FFB800' : unlocked ? '#10B981' : '#102E2A';
        const fg = selected || unlocked ? '#030712' : '#F5F1E8';
        const border = selected ? '#F5F1E8' : unlocked ? 'rgba(245,241,232,0.7)' : 'rgba(255,184,0,0.65)';
        const label = selected
          ? `<span>#${loc.order}</span><span style="max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(
              revealed ? loc.name : 'Mystery Site'
            )}</span>`
          : `<span>#${loc.order}</span>`;

        const icon = L.divIcon({
          className: 'darj-leaflet-pin',
          html: `<div style="display:inline-flex;align-items:center;gap:5px;padding:4px 8px;border-radius:8px;background:${bg};color:${fg};border:1.5px solid ${border};font-size:12px;font-weight:700;box-shadow:0 3px 10px rgba(0,0,0,0.35);white-space:nowrap;transform:translate(-50%,-50%);cursor:pointer;">${label}</div>`,
          iconSize: [0, 0],
        });

        const marker = L.marker([loc.coords.lat, loc.coords.lng], {
          icon,
          zIndexOffset: selected ? 1000 : unlocked ? 500 : 100 + loc.order,
        });

        const title = revealed ? loc.name : `Mystery #${loc.order}`;
        const sub = unlocked
          ? loc.subtitle
          : 'Arrive within 100m & verify a photo to complete';
        marker.bindPopup(
          `<div style="min-width:170px;color:#030712;font-family:sans-serif;">
            <div style="font-weight:700;font-size:13px;">${escapeHtml(title)}</div>
            <div style="font-size:11px;color:#475569;margin-top:2px;">${escapeHtml(sub)}</div>
            <div style="font-size:11px;font-weight:600;color:#047857;margin-top:4px;">${loc.elevationMeters} m · +${loc.baseXp} Credits · 100m zone</div>
          </div>`
        );
        marker.on('click', () => {
          onSelectLocation(loc.id);
        });
        group.addLayer(marker);
      });

    if (playerCoords) {
      const explorerIcon = L.divIcon({
        className: 'darj-explorer-pin',
        html: `<div style="width:28px;height:28px;border-radius:9999px;background:#8B5CF6;border:2px solid #F5F1E8;color:#F5F1E8;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;box-shadow:0 3px 12px rgba(0,0,0,0.45);transform:translate(-50%,-50%);cursor:pointer;">You</div>`,
        iconSize: [0, 0],
      });
      const dist = formatDistance(calculateDistanceMeters(playerCoords, selectedLocation.coords));
      const explorerMarker = L.marker([playerCoords.lat, playerCoords.lng], {
        icon: explorerIcon,
        zIndexOffset: 1200,
      }).bindPopup(
        `<div style="color:#030712;font-family:sans-serif;">
          <div style="font-weight:700;font-size:13px;">Your Live GPS Position</div>
          <div style="font-size:11px;color:#475569;margin-top:2px;">${playerCoords.lat.toFixed(4)}° N, ${playerCoords.lng.toFixed(4)}° E</div>
          <div style="font-size:11px;color:#6D28D9;font-weight:600;margin-top:4px;">${escapeHtml(dist)} from selected target</div>
        </div>`
      );
      group.addLayer(explorerMarker);
    }
  }, [mapReady, locations, selectedLocation, unlockedIds, revealedIds, playerCoords, onSelectLocation]);

  // Render nearby/searched pins
  useEffect(() => {
    const L = leafletRef.current;
    const group = nearbyGroupRef.current;
    if (!mapReady || !L || !group) return;

    group.clearLayers();
    const allPins = searchedPin ? [...nearbyPins, searchedPin] : nearbyPins;
    allPins.forEach((pin) => {
      const badgeColor =
        pin.category === 'cafe' ? '#d97706' : pin.category === 'transit' ? '#0284c7' : '#059669';
      const icon = L.divIcon({
        className: 'darj-nearby-pin',
        html: `<div style="display:inline-flex;align-items:center;gap:4px;padding:3px 7px;border-radius:6px;background:#ffffff;color:#030712;border:1.5px solid ${badgeColor};font-size:11px;font-weight:600;box-shadow:0 2px 8px rgba(0,0,0,0.28);white-space:nowrap;transform:translate(-50%,-50%);cursor:pointer;"><span style="width:7px;height:7px;border-radius:9999px;background:${badgeColor};display:inline-block;"></span><span style="max-width:110px;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(pin.displayName)}</span></div>`,
        iconSize: [0, 0],
      });
      const marker = L.marker([pin.position.lat, pin.position.lng], {
        icon,
        zIndexOffset: 420,
      }).bindPopup(
        `<div style="min-width:160px;color:#030712;font-family:sans-serif;">
          <div style="font-weight:700;font-size:12px;">${escapeHtml(pin.displayName)}</div>
          <div style="font-size:11px;color:#475569;margin-top:2px;">${escapeHtml(pin.formattedAddress)}</div>
        </div>`
      );
      group.addLayer(marker);
    });
  }, [mapReady, nearbyPins, searchedPin]);

  // Compute and render live route via OSRM with straight-line fallback
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    const group = routeGroupRef.current;
    if (!mapReady || !map || !L || !group) return;

    group.clearLayers();
    if (!showRoute || !playerCoords) {
      onRouteState({ loading: false, error: null });
      onRouteComputed(null);
      return;
    }

    let cancelled = false;
    onRouteState({ loading: true, error: null });

    const profile = travelMode === 'WALKING' ? 'foot' : 'driving';
    const strokeColor =
      travelMode === 'WALKING' ? '#FFB800' : travelMode === 'TWO_WHEELER' ? '#8B5CF6' : '#10B981';
    const url = `https://router.project-osrm.org/route/v1/${profile}/${playerCoords.lng},${playerCoords.lat};${selectedLocation.coords.lng},${selectedLocation.coords.lat}?overview=full&geometries=geojson&steps=true`;

    fetch(url, { signal: AbortSignal.timeout(7000) })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then(
        (json: {
          routes?: Array<{
            distance?: number;
            duration?: number;
            geometry?: { coordinates?: Array<[number, number]> };
            legs?: Array<{
              steps?: Array<{
                name?: string;
                distance?: number;
                duration?: number;
                maneuver?: { type?: string; modifier?: string };
              }>;
            }>;
          }>;
        }) => {
          if (cancelled) return;
          const primary = json.routes?.[0];
          const coords = primary?.geometry?.coordinates;
          if (!primary || !coords || coords.length < 2) {
            throw new Error('No road/path route found');
          }

          const latLngs: Array<[number, number]> = coords.map(([lng, lat]) => [lat, lng]);
          const line = L.polyline(latLngs, {
            color: strokeColor,
            weight: 5,
            opacity: 0.92,
          });
          group.addLayer(line);
          map.fitBounds(line.getBounds(), { padding: [56, 56] });

          const rawSteps = primary.legs?.[0]?.steps || [];
          const steps: OnlineRouteStepSummary[] = rawSteps.slice(0, 12).map((s) => {
            const action = s.maneuver?.type ? s.maneuver.type.replace(/_/g, ' ') : 'Continue';
            const mod = s.maneuver?.modifier ? ` ${s.maneuver.modifier}` : '';
            const road = s.name ? ` onto ${s.name}` : '';
            return {
              instructions: `${action.charAt(0).toUpperCase() + action.slice(1)}${mod}${road}`,
              distanceText: formatDistance(Math.round(s.distance || 0)),
              durationText: s.duration ? `${Math.max(1, Math.round(s.duration / 60))} min` : '',
            };
          });

          const distMeters = Math.round(
            primary.distance ?? calculateDistanceMeters(playerCoords, selectedLocation.coords)
          );
          const durMins = Math.max(
            1,
            Math.round(
              travelMode === 'WALKING'
                ? distMeters / 75
                : (primary.duration ?? 600) / 60
            )
          );

          onRouteState({ loading: false, error: null });
          onRouteComputed({
            distanceMeters: distMeters,
            durationMinutes: durMins,
            travelMode,
            steps,
            fallbackDirect: false,
          });
        }
      )
      .catch(() => {
        if (cancelled) return;
        const directDist = calculateDistanceMeters(playerCoords, selectedLocation.coords);
        const directLine = L.polyline(
          [
            [playerCoords.lat, playerCoords.lng],
            [selectedLocation.coords.lat, selectedLocation.coords.lng],
          ],
          {
            color: strokeColor,
            weight: 4,
            opacity: 0.85,
            dashArray: '8 6',
          }
        );
        group.addLayer(directLine);
        onRouteState({
          loading: false,
          error: 'Live street route unavailable here; showing direct mountain distance.',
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
      });

    return () => {
      cancelled = true;
      group.clearLayers();
    };
  }, [
    mapReady,
    showRoute,
    travelMode,
    playerCoords?.lat,
    playerCoords?.lng,
    selectedLocation.coords.lat,
    selectedLocation.coords.lng,
    onRouteComputed,
    onRouteState,
  ]);

  // Nearby stops lookup via OpenStreetMap Nominatim
  useEffect(() => {
    if (!nearbyCategory) {
      onNearbyPinsLoaded([], null);
      return;
    }

    let cancelled = false;
    const queryTerm = nearbyCategory === 'cafe' ? 'cafe tea darjeeling' : 'train station bus darjeeling';
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
      queryTerm
    )}&limit=6&bounded=1&viewbox=88.20,27.07,88.31,26.97`;

    fetch(url, { signal: AbortSignal.timeout(6000) })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(
        (
          rows: Array<{
            place_id?: number;
            display_name?: string;
            lat?: string;
            lon?: string;
          }>
        ) => {
          if (cancelled) return;
          const pins: OnlineNearbyPin[] = (rows || [])
            .filter((row) => row.lat && row.lon)
            .map((row, idx) => {
              const parts = (row.display_name || 'Darjeeling Stop').split(',');
              return {
                id: String(row.place_id || `osm-${idx}`),
                displayName: parts[0]?.trim() || 'Darjeeling Stop',
                formattedAddress: parts.slice(1, 4).join(', ').trim() || 'Darjeeling, West Bengal',
                position: { lat: Number(row.lat), lng: Number(row.lon) },
                category: nearbyCategory,
              };
            });
          onNearbyPinsLoaded(
            pins,
            pins.length === 0 ? 'No matching nearby stops found in Darjeeling.' : null
          );
        }
      )
      .catch(() => {
        if (!cancelled) {
          onNearbyPinsLoaded([], 'Nearby stops search is currently unavailable.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [nearbyCategory, onNearbyPinsLoaded]);

  // Place search autocomplete via OpenStreetMap Nominatim
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      onSuggestionsChanged([]);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
        `${trimmed} Darjeeling`
      )}&limit=5`;
      fetch(url, { signal: AbortSignal.timeout(5000) })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
        .then(
          (
            rows: Array<{
              place_id?: number;
              display_name?: string;
              lat?: string;
              lon?: string;
            }>
          ) => {
            if (cancelled) return;
            const items = (rows || [])
              .filter((r) => r.lat && r.lon)
              .map((r, idx) => {
                const full = r.display_name || trimmed;
                const shortName = full.split(',')[0]?.trim() || trimmed;
                return {
                  id: String(r.place_id || `nom-${idx}`),
                  text: full,
                  select: async () => {
                    onSuggestionsChanged([]);
                    onSearchPinSelected({
                      id: String(r.place_id || `nom-${idx}`),
                      displayName: shortName,
                      formattedAddress: full,
                      position: { lat: Number(r.lat), lng: Number(r.lon) },
                      category: 'search',
                    });
                  },
                };
              });
            onSuggestionsChanged(items);
          }
        )
        .catch(() => {
          if (!cancelled) onSuggestionsChanged([]);
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, onSuggestionsChanged, onSearchPinSelected]);

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="w-full h-full z-0" />
      {!mapReady && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0B1416] text-xs text-[#F5F1E8]/80">
          Loading interactive Darjeeling map tiles...
        </div>
      )}
    </div>
  );
};
