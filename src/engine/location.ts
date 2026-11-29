// ============================================================
// VoiceHire — Geolocation & Approximate Distance Engine
// Uses real coordinates for Chittoor District localities.
// Never pretends to know GPS coordinates when permission is denied.
// ============================================================

import type { Job } from '../types/index.ts';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface UserLocationState {
  status: 'unknown' | 'requesting' | 'granted' | 'denied' | 'unavailable' | 'manual';
  coords?: Coordinates;
  locality?: string;
  source: 'gps' | 'manual' | 'none';
  error?: string;
}

export const LOCALITY_COORDS: Record<string, Coordinates> = {
  'chittoor town': { lat: 13.2172, lng: 79.1003 },
  'tirupati road, chittoor': { lat: 13.235, lng: 79.118 },
  kuppam: { lat: 12.7495, lng: 78.3418 },
  palamaner: { lat: 13.2, lng: 78.75 },
  puttur: { lat: 13.4419, lng: 79.5531 },
  madanapalle: { lat: 13.5503, lng: 78.5029 },
  tirupati: { lat: 13.6288, lng: 79.4192 },
  renigunta: { lat: 13.6355, lng: 79.506 },
};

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
  if (lower.includes('chittoor')) return LOCALITY_COORDS['chittoor town'];
  return null;
}

export function computeJobDistanceKm(userLoc: UserLocationState, job: Job): number | null {
  if (userLoc.status !== 'granted' && userLoc.status !== 'manual') {
    return null;
  }
  const userCoords =
    userLoc.coords ?? (userLoc.locality ? getCoordinatesForLocality(userLoc.locality) : null);
  const jobCoords = getCoordinatesForLocality(job.location);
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
        resolve({
          status: 'granted',
          source: 'gps',
          coords,
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          resolve({
            status: 'denied',
            source: 'none',
            error: 'Location permission was denied. Tell me your town or area instead.',
          });
        } else {
          resolve({
            status: 'unavailable',
            source: 'none',
            error: 'Could not read GPS location. Tell me your town or area instead.',
          });
        }
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 }
    );
  });
}
