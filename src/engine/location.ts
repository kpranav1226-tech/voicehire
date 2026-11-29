// ============================================================
// VoiceHire — Pan-India Geolocation & Approximate Distance Engine
// Uses real coordinates for Indian cities & localities.
// Never pretends to know GPS coordinates when permission is denied.
// ============================================================

import type { Job } from '../types/index.ts';
import { CITY_COORDS, findStateForCity } from '../data/indiaLocations.ts';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface UserLocationState {
  status: 'unknown' | 'requesting' | 'granted' | 'denied' | 'unavailable' | 'manual';
  coords?: Coordinates;
  locality?: string;
  city?: string;
  state?: string;
  source: 'gps' | 'manual' | 'none';
  error?: string;
}

export interface SavedUserLocation {
  state?: string;
  city?: string;
  locality?: string;
  coords?: Coordinates;
  source: 'gps' | 'manual' | 'voice' | 'skipped' | 'none';
  scope: 'local' | 'state' | 'india';
}

export const LOCALITY_COORDS: Record<string, Coordinates> = Object.fromEntries(
  Object.entries(CITY_COORDS).map(([k, v]) => [k, { lat: v.lat, lng: v.lng }])
);

export function haversineKm(a: Coordinates, b: Coordinates): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      sinLng *
      sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function getCoordinatesForLocality(locationText: string): Coordinates | null {
  const lower = locationText.toLowerCase().trim();
  if (!lower) return null;

  for (const [key, coords] of Object.entries(LOCALITY_COORDS)) {
    if (lower === key || lower.includes(key)) {
      return coords;
    }
  }
  return null;
}

export function findNearestIndianCity(coords: Coordinates, maxKm = 80): { city: string; state: string; distanceKm: number } | null {
  let best: { city: string; state: string; distanceKm: number } | null = null;
  for (const [key, entry] of Object.entries(CITY_COORDS)) {
    if (key.includes(',')) continue;
    const dist = haversineKm(coords, { lat: entry.lat, lng: entry.lng });
    if (dist <= maxKm && (!best || dist < best.distanceKm)) {
      const displayCity = key.replace(/\b\w/g, (c) => c.toUpperCase());
      best = { city: displayCity, state: entry.state, distanceKm: Math.round(dist * 10) / 10 };
    }
  }
  return best;
}

export function formatSavedLocationLabel(loc: SavedUserLocation): string {
  if (loc.scope === 'india' && !loc.city && !loc.state) return 'All India';
  if (loc.city && loc.state) return `${loc.city}, ${loc.state}`;
  if (loc.city) {
    const st = findStateForCity(loc.city);
    return st ? `${loc.city}, ${st}` : loc.city;
  }
  if (loc.state) return loc.state;
  return 'Select Location';
}

export function computeJobDistanceKm(userLoc: UserLocationState, job: Job): number | null {
  if (userLoc.status !== 'granted' && userLoc.status !== 'manual') {
    return null;
  }
  const userCoords =
    userLoc.coords ??
    (userLoc.city ? getCoordinatesForLocality(userLoc.city) : null) ??
    (userLoc.locality ? getCoordinatesForLocality(userLoc.locality) : null);
  const jobCoords =
    (job.city ? getCoordinatesForLocality(job.city) : null) ??
    getCoordinatesForLocality(job.location);
  if (!userCoords || !jobCoords) return null;
  return Math.round(haversineKm(userCoords, jobCoords) * 10) / 10;
}

export function requestBrowserGeolocation(): Promise<UserLocationState> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve({
      status: 'unavailable',
      source: 'none',
      error: 'Geolocation is not supported in this browser.',
    });
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const nearest = findNearestIndianCity(coords);
        resolve({
          status: 'granted',
          source: 'gps',
          coords,
          ...(nearest ? { city: nearest.city, state: nearest.state, locality: nearest.city } : {}),
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          resolve({
            status: 'denied',
            source: 'none',
            error: 'Location permission was denied. Please select your state and city instead.',
          });
        } else {
          resolve({
            status: 'unavailable',
            source: 'none',
            error: 'Could not read GPS location. Please select your state and city instead.',
          });
        }
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 }
    );
  });
}
