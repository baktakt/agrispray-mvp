/**
 * Geo utilities for field proximity and buffer zone checks.
 */

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

/**
 * Haversine distance in meters between two points.
 */
export function distanceBetween(a: GeoPoint, b: GeoPoint): number {
  const R = 6371000; // Earth radius in meters
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const aCalc = sinLat * sinLat + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * sinLon * sinLon;
  const c = 2 * Math.atan2(Math.sqrt(aCalc), Math.sqrt(1 - aCalc));
  return R * c;
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Find the nearest field from a list given current GPS position.
 */
export function findNearestField<T extends { id: string; name: string; latitude: number; longitude: number }>(
  position: GeoPoint,
  fields: T[],
  maxDistanceM = 500
): { field: T; distanceM: number } | null {
  let nearest: { field: typeof fields[0]; distanceM: number } | null = null;

  for (const field of fields) {
    const dist = distanceBetween(position, { latitude: field.latitude, longitude: field.longitude });
    if (dist < (nearest?.distanceM ?? Infinity) && dist <= maxDistanceM) {
      nearest = { field, distanceM: dist };
    }
  }

  return nearest;
}

/**
 * Get current GPS position (promisified).
 */
export function getCurrentPosition(): Promise<GeoPoint> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation not supported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      (err) => reject(err),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });
}