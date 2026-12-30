import type { LatLng } from '../types/field';
import { computePathDistance } from '../utils/geo';

export interface ComputedRoadRoute {
  path: LatLng[];
  distanceMeters: number;
  durationMillis?: number;
  fromCache: boolean;
  provider: 'google-routes' | 'osrm-free';
}

interface RoutesLibraryLike {
  Route: {
    computeRoutes: (request: Record<string, unknown>) => Promise<{
      routes?: Array<{
        path?: Array<google.maps.LatLng | LatLng>;
        distanceMeters?: number;
        durationMillis?: number;
        createPolylines?: () => google.maps.Polyline[];
      }>;
    }>;
  };
}

interface OsrmResponse {
  code: string;
  message?: string;
  routes?: Array<{
    distance: number;
    duration: number;
    geometry?: {
      type: 'LineString';
      coordinates: Array<[number, number]>; // [lng, lat]
    };
  }>;
}

const MAX_CACHE_ENTRIES = 150;
const routeCache = new Map<string, Omit<ComputedRoadRoute, 'fromCache'>>();

function coordKey(p: LatLng): string {
  return `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;
}

function buildCacheKey(origin: LatLng, destination: LatLng, intermediates: LatLng[] = []): string {
  const viaKey = intermediates.map(coordKey).join('|');
  return `${coordKey(origin)}->${coordKey(destination)}::${viaKey}`;
}

function setCache(key: string, value: Omit<ComputedRoadRoute, 'fromCache'>): void {
  if (routeCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = routeCache.keys().next().value;
    if (oldestKey) routeCache.delete(oldestKey);
  }
  routeCache.set(key, value);
}

function extractLatLng(pt: google.maps.LatLng | LatLng): LatLng {
  if (typeof (pt as google.maps.LatLng).lat === 'function') {
    const gPt = pt as google.maps.LatLng;
    return { lat: gPt.lat(), lng: gPt.lng() };
  }
  const plain = pt as LatLng;
  return { lat: plain.lat, lng: plain.lng };
}

async function computeSingleGoogleChunk(
  RouteClass: RoutesLibraryLike['Route'],
  origin: LatLng,
  destination: LatLng,
  intermediates: LatLng[]
): Promise<{ path: LatLng[]; distanceMeters: number; durationMillis?: number }> {
  const request: Record<string, unknown> = {
    origin: { lat: origin.lat, lng: origin.lng },
    destination: { lat: destination.lat, lng: destination.lng },
    travelMode: 'DRIVING',
    polylineQuality: 'HIGH_QUALITY',
    fields: ['path', 'distanceMeters', 'durationMillis'],
  };

  if (intermediates.length > 0) {
    request.intermediates = intermediates.map((pt) => ({
      location: { lat: pt.lat, lng: pt.lng },
      via: true,
    }));
  }

  const response = await RouteClass.computeRoutes(request);
  const route = response?.routes?.[0];
  if (!route) {
    throw new Error('Rute jalan raya tidak ditemukan untuk koordinat tersebut.');
  }

  let path: LatLng[] = [];

  if (Array.isArray(route.path) && route.path.length > 0) {
    path = route.path.map(extractLatLng);
  } else if (typeof route.createPolylines === 'function') {
    const polylines = route.createPolylines();
    for (const poly of polylines) {
      const mvcPath = poly.getPath();
      for (let i = 0; i < mvcPath.getLength(); i++) {
        const p = mvcPath.getAt(i);
        path.push({ lat: p.lat(), lng: p.lng() });
      }
      poly.setMap(null);
    }
  }

  if (path.length < 2) {
    throw new Error('Routes API tidak mengembalikan geometri jalur jalan raya.');
  }

  const distanceMeters =
    typeof route.distanceMeters === 'number' && route.distanceMeters > 0
      ? route.distanceMeters
      : computePathDistance(path);

  return {
    path,
    distanceMeters,
    durationMillis: route.durationMillis,
  };
}

/**
 * Free 100% no-API-key road routing using OSRM (OpenStreetMap road network).
 * Follows real driving roads with full geometry precision.
 */
async function computeOsrmRoute(
  origin: LatLng,
  destination: LatLng,
  intermediates: LatLng[] = []
): Promise<{ path: LatLng[]; distanceMeters: number; durationMillis?: number }> {
  const allPoints: LatLng[] = [origin, ...intermediates, destination];
  const coordStr = allPoints.map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(';');
  const url = `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson`;

  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`Layanan rute jalan raya OSRM gagal merespons (HTTP ${resp.status}).`);
  }
  const data = (await resp.json()) as OsrmResponse;
  if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
    throw new Error(
      data.message || 'Rute jalan raya tidak ditemukan antara titik tersebut. Pastikan titik berada dekat jalan.'
    );
  }

  const route = data.routes[0];
  const coords = route.geometry?.coordinates || [];
  const path: LatLng[] = coords.map(([lng, lat]) => ({ lat, lng }));

  if (path.length < 2) {
    throw new Error('Geometri jalan raya kosong dari OSRM.');
  }

  return {
    path,
    distanceMeters: route.distance > 0 ? route.distance : computePathDistance(path),
    durationMillis: route.duration ? Math.round(route.duration * 1000) : undefined,
  };
}

/**
 * Computes a high-quality driving road route:
 * - If Google Maps API is loaded (VITE_GOOGLE_MAPS_API_KEY set): uses modern Google Maps
 *   Routes API (`google.maps.importLibrary('routes')` -> `Route.computeRoutes()`).
 * - Otherwise (100% Free Mode without API key / credit card): uses OSRM public driving routing.
 * Both modes share the same in-memory LRU cache.
 */
export async function computeRoadRoute(
  origin: LatLng,
  destination: LatLng,
  intermediates: LatLng[] = [],
  forceRefresh = false
): Promise<ComputedRoadRoute> {
  const key = buildCacheKey(origin, destination, intermediates);
  if (!forceRefresh) {
    const cached = routeCache.get(key);
    if (cached) {
      return { ...cached, fromCache: true };
    }
  } else {
    routeCache.delete(key);
  }

  const hasGoogleMaps =
    typeof google !== 'undefined' && typeof google.maps?.importLibrary === 'function';

  if (hasGoogleMaps) {
    try {
      const routesLib = (await google.maps.importLibrary('routes')) as unknown as RoutesLibraryLike;
      if (typeof routesLib?.Route?.computeRoutes === 'function') {
        const allPoints: LatLng[] = [origin, ...intermediates, destination];
        const MAX_CHUNK_POINTS = 25;

        if (allPoints.length <= MAX_CHUNK_POINTS) {
          const res = await computeSingleGoogleChunk(
            routesLib.Route,
            origin,
            destination,
            intermediates
          );
          const entry = { ...res, provider: 'google-routes' as const };
          setCache(key, entry);
          return { ...entry, fromCache: false };
        }

        const combinedPath: LatLng[] = [];
        let totalDistance = 0;
        let totalDuration = 0;

        let startIdx = 0;
        while (startIdx < allPoints.length - 1) {
          const endIdx = Math.min(allPoints.length - 1, startIdx + MAX_CHUNK_POINTS - 1);
          const chunkOrigin = allPoints[startIdx];
          const chunkDest = allPoints[endIdx];
          const chunkVia = allPoints.slice(startIdx + 1, endIdx);

          const chunkRes = await computeSingleGoogleChunk(
            routesLib.Route,
            chunkOrigin,
            chunkDest,
            chunkVia
          );
          if (combinedPath.length === 0) {
            combinedPath.push(...chunkRes.path);
          } else {
            combinedPath.push(...chunkRes.path.slice(1));
          }
          totalDistance += chunkRes.distanceMeters;
          if (chunkRes.durationMillis) totalDuration += chunkRes.durationMillis;
          startIdx = endIdx;
        }

        const finalEntry = {
          path: combinedPath,
          distanceMeters: totalDistance,
          durationMillis: totalDuration || undefined,
          provider: 'google-routes' as const,
        };
        setCache(key, finalEntry);
        return { ...finalEntry, fromCache: false };
      }
    } catch {
      // Fall back to OSRM if Google Routes API is not enabled on the key
    }
  }

  // Free Mode: OSRM Driving Road Network (100% gratis, tanpa kartu kredit/API key)
  const osrmRes = await computeOsrmRoute(origin, destination, intermediates);
  const entry = { ...osrmRes, provider: 'osrm-free' as const };
  setCache(key, entry);
  return { ...entry, fromCache: false };
}

export function getRouteCacheSize(): number {
  return routeCache.size;
}

export function clearRouteCache(): void {
  routeCache.clear();
}
