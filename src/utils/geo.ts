import type { Jointbox, LatLng, NearestJbInfo, SlackIntervalMeters } from '../types/field';
import { jbHasChangeCore, POLE_SPACING_METERS } from '../types/field';

const EARTH_RADIUS_M = 6371008.8;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Great-circle distance between two coordinates in meters (Haversine).
 */
export function haversineDistance(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);

  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Total polyline length in meters.
 */
export function computePathDistance(path: LatLng[]): number {
  if (path.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    total += haversineDistance(path[i - 1], path[i]);
  }
  return total;
}

export interface OtdrSlackCalculation {
  roadMeters: number;
  slackCoilCount: number;
  totalSlackMeters: number;
  poleCount: number;
}

/**
 * Menghitung posisi titik putus pada jalan raya berdasarkan aturan slack lapangan:
 * setiap `slackIntervalMeters` (250m atau 300m) terdapat 1 gulungan slack sepanjang `slackPerCoilMeters` (default 25m).
 * Estimasi jumlah tiang menggunakan standar 1 tiang = 50 meter.
 */
export function calculateOtdrRoadDistance(
  otdrMeters: number,
  slackIntervalMeters: SlackIntervalMeters,
  slackPerCoilMeters: number
): OtdrSlackCalculation {
  const cleanOtdr = Math.max(0, Number.isFinite(otdrMeters) ? otdrMeters : 0);
  const cleanSlack = Math.max(0, Number.isFinite(slackPerCoilMeters) ? slackPerCoilMeters : 0);

  if (cleanOtdr === 0) {
    return {
      roadMeters: 0,
      slackCoilCount: 0,
      totalSlackMeters: 0,
      poleCount: 0,
    };
  }

  if (slackIntervalMeters <= 0 || cleanSlack <= 0) {
    return {
      roadMeters: cleanOtdr,
      slackCoilCount: 0,
      totalSlackMeters: 0,
      poleCount: Math.round(cleanOtdr / POLE_SPACING_METERS),
    };
  }

  // Setiap siklus = bentang jalan (250m / 300m) + panjang kabel slack (25m)
  const cycleCableMeters = slackIntervalMeters + cleanSlack;
  const fullCycles = Math.floor(cleanOtdr / cycleCableMeters);
  const remainder = cleanOtdr - fullCycles * cycleCableMeters;

  // Jika sisa melebihi interval jalan, berarti titik jatuh di dalam gulungan slack berikutnya
  const extraRoad = Math.min(remainder, slackIntervalMeters);
  const inCoilExtra = Math.max(0, remainder - slackIntervalMeters);

  const roadMeters = fullCycles * slackIntervalMeters + extraRoad;
  const totalSlackMeters = fullCycles * cleanSlack + inCoilExtra;
  const slackCoilCount = fullCycles + (inCoilExtra > 0 ? 1 : 0);
  const poleCount = Math.round(roadMeters / POLE_SPACING_METERS);

  return {
    roadMeters,
    slackCoilCount,
    totalSlackMeters,
    poleCount,
  };
}

export interface PathInterpolationResult {
  point: LatLng;
  greenPath: LatLng[];
  redPath: LatLng[];
  totalMeters: number;
  remainingMeters: number;
  clamped: 'within' | 'before' | 'after';
}

/**
 * Interpolates a target distance (meters) along an ordered polyline path
 * and splits the path cleanly into [greenPath (origin -> fault)] and [redPath (fault -> destination)].
 */
export function interpolateAlongPath(
  path: LatLng[],
  targetMeters: number
): PathInterpolationResult {
  if (path.length === 0) {
    throw new Error('Jalur jalan raya kosong.');
  }
  if (path.length === 1) {
    return {
      point: path[0],
      greenPath: [path[0]],
      redPath: [path[0]],
      totalMeters: 0,
      remainingMeters: 0,
      clamped: 'within',
    };
  }

  const totalMeters = computePathDistance(path);

  if (targetMeters <= 0) {
    return {
      point: path[0],
      greenPath: [path[0]],
      redPath: [...path],
      totalMeters,
      remainingMeters: totalMeters,
      clamped: targetMeters < 0 ? 'before' : 'within',
    };
  }

  if (targetMeters >= totalMeters) {
    const last = path[path.length - 1];
    return {
      point: last,
      greenPath: [...path],
      redPath: [last],
      totalMeters,
      remainingMeters: 0,
      clamped: targetMeters > totalMeters ? 'after' : 'within',
    };
  }

  let accumulated = 0;
  const greenPath: LatLng[] = [path[0]];

  for (let i = 1; i < path.length; i++) {
    const p1 = path[i - 1];
    const p2 = path[i];
    const segLen = haversineDistance(p1, p2);

    if (accumulated + segLen >= targetMeters && segLen > 0) {
      const ratio = (targetMeters - accumulated) / segLen;
      const faultPoint: LatLng = {
        lat: p1.lat + (p2.lat - p1.lat) * ratio,
        lng: p1.lng + (p2.lng - p1.lng) * ratio,
      };
      greenPath.push(faultPoint);
      const redPath: LatLng[] = [faultPoint, ...path.slice(i)];
      return {
        point: faultPoint,
        greenPath,
        redPath,
        totalMeters,
        remainingMeters: Math.max(0, totalMeters - targetMeters),
        clamped: 'within',
      };
    }

    accumulated += segLen;
    greenPath.push(p2);
  }

  const last = path[path.length - 1];
  return {
    point: last,
    greenPath: [...path],
    redPath: [last],
    totalMeters,
    remainingMeters: 0,
    clamped: 'after',
  };
}

/**
 * Find nearest Jointboxes sorted by distance from a given point.
 */
export function findNearestJointboxes(
  point: LatLng,
  jointboxes: Jointbox[],
  limit = 5
): NearestJbInfo[] {
  return jointboxes
    .map((jb) => ({
      jbId: jb.id,
      code: jb.code,
      locationName: jb.locationName,
      distanceMeters: haversineDistance(point, { lat: jb.lat, lng: jb.lng }),
      hasChangeCore: jbHasChangeCore(jb),
      lat: jb.lat,
      lng: jb.lng,
    }))
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, limit);
}

/**
 * Parses coordinate text like "0.0154, 110.8962", "-0.098 111.252", or Google Maps URLs.
 */
export function parseLatLngInput(input: string): LatLng | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/(?:@|q=|destination=|ll=)(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
  if (urlMatch) {
    const lat = Number(urlMatch[1]);
    const lng = Number(urlMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  const parts = trimmed.split(/[\s,;]+/).filter(Boolean);
  if (parts.length >= 2) {
    const lat = Number(parts[0]);
    const lng = Number(parts[1]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  return null;
}

export function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function formatCoords(lat: number, lng: number): string {
  return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '0 m';
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  const km = meters / 1000;
  return `${km.toFixed(km >= 100 ? 1 : 2)} km`;
}

export function googleMapsNavUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}
