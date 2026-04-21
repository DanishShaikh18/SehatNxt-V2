import { getGoogleMapsApiKey } from '@/lib/mapsEnv';

/**
 * Geocode clinic address. Prefers Google Geocoding when `VITE_GOOGLE_MAPS_API_KEY` is set,
 * otherwise OpenStreetMap Nominatim (respect usage policy in production).
 */
export async function geocodeClinicQuery(query) {
  const q = String(query || '').trim();
  if (!q) return null;

  const gKey = getGoogleMapsApiKey();
  if (gKey) {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(q)}&key=${encodeURIComponent(gKey)}`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.status === 'OK' && data.results?.[0]?.geometry?.location) {
        const loc = data.results[0].geometry.location;
        return { lat: loc.lat, lng: loc.lng };
      }
    } catch {
      /* fall through */
    }
  }

  const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=1`;
  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'Accept-Language': 'en',
    },
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (!Array.isArray(data) || !data[0]) return null;
  return {
    lat: parseFloat(data[0].lat),
    lng: parseFloat(data[0].lon),
  };
}

/** Fallback when geocoding is unavailable (offline, CORS, or empty result). */
export function approximateCoordsFromSeed(seed) {
  const s = String(seed || 'sehat');
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const lat = 8.0 + (Math.abs(h) % 1000) / 250;
  const lng = 68.0 + (Math.abs(h >> 8) % 1000) / 125;
  return { lat, lng };
}
