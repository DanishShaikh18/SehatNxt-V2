import { useMemo } from 'react';
import { GoogleMap, Marker, useJsApiLoader } from '@react-google-maps/api';
import { DEFAULT_CENTER, INDIA_OVERVIEW } from '@/components/maps/mapDefaults';
import { getGoogleMapsApiKey } from '@/lib/mapsEnv';

const GOOGLE_LIBRARIES = ['places'];

const mapOptionsBase = {
  streetViewControl: false,
  mapTypeControl: false,
  fullscreenControl: false,
};

function normalizeCenter(c) {
  if (!c) return DEFAULT_CENTER;
  if (Array.isArray(c)) return { lat: c[0], lng: c[1] };
  return { lat: Number(c.lat), lng: Number(c.lng) };
}

function parseLL(lat, lng) {
  const la = lat === '' || lat == null ? NaN : Number(lat);
  const ln = lng === '' || lng == null ? NaN : Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln)) return null;
  return { lat: la, lng: ln };
}

function MissingKey({ height, className }) {
  return (
    <div
      className={`flex min-h-[200px] flex-col items-center justify-center rounded-3xl border border-amber-200 bg-amber-50 px-4 text-center text-sm text-amber-950 ${className || ''}`}
      style={{ height }}
    >
      <p className="font-semibold">Google Maps API key missing</p>
      <p className="mt-2 text-xs text-amber-900/90">
        Add <code className="rounded bg-white/80 px-1 font-mono">VITE_GOOGLE_MAPS_API_KEY</code> to{' '}
        <code className="font-mono">frontend/doctorwebapp/.env</code> and restart Vite.
      </p>
    </div>
  );
}

function LoadError({ height, className, loadError }) {
  const isReferrerError = String(loadError?.message || '').includes('RefererNotAllowedMapError');
  return (
    <div
      className={`flex flex-col items-center justify-center gap-2 rounded-3xl border border-red-200 bg-red-50 px-4 py-6 text-center text-sm text-red-900 ${className || ''}`}
      style={{ height }}
    >
      <p className="font-semibold">Map could not load</p>
      {isReferrerError ? (
        <p className="max-w-md text-xs leading-relaxed text-red-800/90">
          This API key is blocked for the current site origin. Add the exact referrer (for example{' '}
          <code className="rounded bg-white/80 px-1">http://localhost:5173/*</code>) in Google Cloud Console and reload.
        </p>
      ) : (
        <p className="max-w-md text-xs leading-relaxed text-red-800/90">
          In Google Cloud: enable <strong>Maps JavaScript API</strong>, enable <strong>billing</strong>, and under API key
          restrictions add this site&apos;s referrer (e.g. <code className="rounded bg-white/80 px-1">http://localhost:5173/*</code>
          ). Then restart Vite.
        </p>
      )}
    </div>
  );
}

function ClinicMapPickerLoaded({ lat, lng, onPositionChange, height, className, scrollWheelZoom, apiKey }) {
  const { isLoaded, loadError } = useJsApiLoader({
    id: 'sehat-clinic-google-maps',
    googleMapsApiKey: apiKey,
    libraries: GOOGLE_LIBRARIES,
    version: 'weekly',
    language: 'en',
    region: 'IN',
  });

  const position = useMemo(() => parseLL(lat, lng), [lat, lng]);
  const center = position || DEFAULT_CENTER;
  const zoom = position ? 15 : 12;

  if (loadError) return <LoadError height={height} className={className} loadError={loadError} />;
  if (!isLoaded) {
    return (
      <div
        className={`animate-pulse rounded-3xl bg-slate-100 ${className || ''}`}
        style={{ height }}
      />
    );
  }

  const onMapClick = (e) => {
    if (!e.latLng) return;
    onPositionChange?.({
      lat: e.latLng.lat().toFixed(6),
      lng: e.latLng.lng().toFixed(6),
    });
  };

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border border-slate-100 shadow-inner ${className}`}
      style={{ height }}
    >
      <GoogleMap
        mapContainerStyle={{ width: '100%', height: '100%' }}
        center={center}
        zoom={zoom}
        options={{ ...mapOptionsBase, scrollwheel: scrollWheelZoom }}
        onClick={onMapClick}
      >
        {position && (
          <Marker
            position={position}
            draggable
            onDragEnd={(e) => {
              const p = e.latLng;
              if (!p) return;
              onPositionChange?.({
                lat: p.lat().toFixed(6),
                lng: p.lng().toFixed(6),
              });
            }}
          />
        )}
      </GoogleMap>
      {!position && (
        <p className="pointer-events-none absolute bottom-3 left-3 right-3 rounded-xl bg-white/95 px-3 py-2 text-center text-[11px] font-semibold text-slate-600 shadow-sm">
          Tap the map or use &quot;Use current location&quot; to drop a pin
        </p>
      )}
    </div>
  );
}

/**
 * Interactive map: click or drag marker to set coordinates.
 */
export function ClinicMapPicker(props) {
  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    return <MissingKey height={props.height} className={props.className} />;
  }
  return <ClinicMapPickerLoaded {...props} apiKey={apiKey} />;
}

function ClinicMapPreviewLoaded({ center, zoom, marker, height, className, children, apiKey }) {
  const { isLoaded, loadError } = useJsApiLoader({
    id: 'sehat-clinic-google-maps',
    googleMapsApiKey: apiKey,
    libraries: GOOGLE_LIBRARIES,
    version: 'weekly',
    language: 'en',
    region: 'IN',
  });

  const c = normalizeCenter(center);
  const pos = marker ? parseLL(marker.lat, marker.lng) : null;

  if (loadError) return <LoadError height={height} className={className} loadError={loadError} />;
  if (!isLoaded) {
    return (
      <div
        className={`animate-pulse rounded-[32px] bg-slate-100 ${className || ''}`}
        style={{ height }}
      />
    );
  }

  return (
    <div
      className={`relative overflow-hidden rounded-[32px] border border-slate-100 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.12)] ${className || ''}`}
      style={{ height }}
    >
      <GoogleMap
        mapContainerStyle={{ width: '100%', height: '100%' }}
        center={c}
        zoom={zoom}
        options={{ ...mapOptionsBase, scrollwheel: true }}
      >
        {pos && <Marker position={pos} />}
      </GoogleMap>
      {children != null && (
        <div className="pointer-events-none absolute inset-0 z-[1000]">{children}</div>
      )}
    </div>
  );
}

/**
 * Read-only map with optional marker.
 */
export function ClinicMapPreview({ center = INDIA_OVERVIEW.center, zoom = INDIA_OVERVIEW.zoom, ...rest }) {
  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    return <MissingKey height={rest.height} className={rest.className} />;
  }
  return <ClinicMapPreviewLoaded {...rest} center={center} zoom={zoom} apiKey={apiKey} />;
}
