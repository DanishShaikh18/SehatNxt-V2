import React, { useCallback, useEffect, useState } from 'react';
import { useLoadScript } from '@react-google-maps/api';
import { Loader2, MapPin, X, Navigation } from 'lucide-react';

/**
 * Maps JS: `places` + `marker`. Key must be from VITE_GOOGLE_MAPS_API_KEY.
 * 403 on AutocompletePlaces: enable Maps JavaScript API + Places API (New), billing,
 * and HTTP referrer `http://localhost:3000/*` (or use unrestricted key only for dev).
 */
const libraries = ['places', 'marker'];

function resolveMapsKey() {
  const a = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  if (a) return a;
  return (import.meta.env.VITE_GOOGLE_MAPS_KEY || '').trim();
}

function headerLabelFromDescription(description) {
  const parts = String(description)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length <= 2) return String(description).trim();
  return `${parts[0]}, ${parts[1]}`;
}

function localityFromGeocoderResult(result) {
  if (!result?.address_components) return '';
  const comps = result.address_components;
  const locality = comps.find((c) => c.types.includes('locality'))?.long_name;
  const sub = comps.find((c) => c.types.includes('sublocality_level_1'))?.long_name;
  const admin = comps.find((c) => c.types.includes('administrative_area_level_1'))?.long_name;
  return [sub || locality, admin].filter(Boolean).join(', ') || result.formatted_address || '';
}

/** Hidden div for PlacesService (legacy) — Blinkit-style flow uses getDetails(placeId). */
function getPlacesServiceDiv() {
  let el = document.getElementById('snxt-places-service-anchor');
  if (!el) {
    el = document.createElement('div');
    el.id = 'snxt-places-service-anchor';
    el.style.display = 'none';
    document.body.appendChild(el);
  }
  return el;
}

async function fetchSuggestionsNew(input) {
  const { AutocompleteSuggestion } = await window.google.maps.importLibrary('places');
  const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
    input: input.trim(),
    includedRegionCodes: ['IN'],
  });
  return Array.isArray(suggestions) ? suggestions : [];
}

function fetchSuggestionsLegacy(input) {
  return new Promise((resolve) => {
    if (!window.google?.maps?.places?.AutocompleteService) {
      resolve([]);
      return;
    }
    const svc = new window.google.maps.places.AutocompleteService();
    svc.getPlacePredictions(
      { input: input.trim(), componentRestrictions: { country: 'in' } },
      (predictions, status) => {
        const OK = window.google.maps.places.PlacesServiceStatus.OK;
        if (status !== OK || !predictions?.length) {
          resolve([]);
          return;
        }
        resolve(predictions);
      }
    );
  });
}

/**
 * Blinkit-style: try Places API (New), then legacy AutocompleteService (same API key / referrer rules apply).
 */
function BlinkitLocationSearch({ onPick, isLoaded }) {
  const [value, setValue] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [placesReady, setPlacesReady] = useState(false);
  const [hint, setHint] = useState('');

  useEffect(() => {
    if (!isLoaded || !window.google?.maps?.importLibrary) return;
    let cancelled = false;
    (async () => {
      try {
        await window.google.maps.importLibrary('places');
        if (!cancelled) setPlacesReady(true);
      } catch (e) {
        console.warn('[LocationPicker] importLibrary(places)', e);
        if (!cancelled) {
          setPlacesReady(false);
          setHint('Could not load Places library. Check API key and Google Cloud console.');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoaded]);

  useEffect(() => {
    if (!placesReady || !value.trim()) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    setHint('');
    const t = window.setTimeout(async () => {
      try {
        let suggestions = [];
        try {
          suggestions = await fetchSuggestionsNew(value);
        } catch (e) {
          console.warn(
            '[LocationPicker] Places (New) autocomplete failed — enable Places API (New), billing, referrer localhost:3000/*',
            e
          );
        }
        if (!cancelled && suggestions.length === 0) {
          const legacy = await fetchSuggestionsLegacy(value);
          if (!cancelled) {
            setRows(legacy.map((p) => ({ kind: 'legacy', prediction: p })));
            if (!legacy.length) {
              setHint(
                'No suggestions. If Network shows 403 on Places, fix API key restrictions and billing in Google Cloud.'
              );
            }
          }
        } else if (!cancelled) {
          setRows(suggestions.map((s) => ({ kind: 'new', suggestion: s })));
        }
      } catch (e) {
        console.warn('[LocationPicker] suggestions', e);
        if (!cancelled) {
          setRows([]);
          setHint('Suggestions failed. Check Maps JavaScript API + Places in Google Cloud.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [value, placesReady]);

  const pickLegacy = useCallback(
    (prediction) => {
      const svc = new window.google.maps.places.PlacesService(getPlacesServiceDiv());
      svc.getDetails(
        {
          placeId: prediction.place_id,
          fields: ['geometry', 'formatted_address', 'address_components', 'name'],
        },
        (place, status) => {
          const OK = window.google.maps.places.PlacesServiceStatus.OK;
          if (status !== OK || !place?.geometry?.location) {
            const desc = prediction.description || value;
            onPick({
              label: headerLabelFromDescription(desc),
              locationQuery: desc.trim(),
            });
            return;
          }
          const lat = place.geometry.location.lat();
          const lng = place.geometry.location.lng();
          const formatted = place.formatted_address || prediction.description || '';
          const label = headerLabelFromDescription(
            place.name && formatted && place.name !== formatted
              ? `${place.name}, ${formatted}`
              : formatted || prediction.description
          );
          const locationQuery = localityFromGeocoderResult(place) || formatted || label;
          onPick({ label, latitude: lat, longitude: lng, locationQuery });
        }
      );
    },
    [onPick, value]
  );

  const pickNew = useCallback(
    async (suggestion) => {
      try {
        const pred = suggestion.placePrediction;
        if (!pred || typeof pred.toPlace !== 'function') return;
        const place = pred.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location', 'addressComponents'],
        });
        const loc = place.location;
        const lat = typeof loc?.lat === 'function' ? loc.lat() : loc?.lat;
        const lng = typeof loc?.lng === 'function' ? loc.lng() : loc?.lng;
        const formatted = place.formattedAddress || '';
        const mainLine = place.displayName || pred.text?.text || formatted || value;
        const label = headerLabelFromDescription(
          formatted && mainLine !== formatted ? `${mainLine}, ${formatted}` : mainLine
        );
        const locationQuery = (formatted && formatted.trim()) || label;
        onPick({ label, latitude: lat, longitude: lng, locationQuery });
      } catch (e) {
        console.warn('[LocationPicker] new place details', e);
        const fallback = suggestion.placePrediction?.text?.text || value;
        onPick({
          label: headerLabelFromDescription(fallback),
          locationQuery: fallback.trim(),
        });
      }
    },
    [onPick, value]
  );

  const onSelectRow = async (row) => {
    if (row.kind === 'legacy') {
      pickLegacy(row.prediction);
    } else {
      await pickNew(row.suggestion);
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-[12px] font-bold text-slate-500 uppercase tracking-wide">
        Search area or city
      </label>
      <div className="relative">
        <MapPin className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-[#4F8CFF]" size={20} />
        <input
          value={value}
          onChange={(e) => {
            const v = e.target.value;
            setValue(v);
            if (!v.trim()) {
              setRows([]);
              setHint('');
            }
          }}
          disabled={!placesReady}
          placeholder="Search for area, street, city…"
          className="relative z-0 w-full h-12 pl-11 pr-3 rounded-xl border border-slate-200 text-[15px] text-slate-800 outline-none focus:border-[#4F8CFF] focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={rows.length > 0}
        />
        {loading && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            <Loader2 className="h-5 w-5 animate-spin text-[#4F8CFF]" />
          </div>
        )}

        {rows.length > 0 && (
          <ul
            className="absolute left-0 right-0 top-full z-[200] mt-1 max-h-[min(52vh,320px)] overflow-y-auto rounded-2xl border border-slate-100 bg-white py-1 shadow-[0_12px_40px_rgba(15,23,42,0.12)]"
            role="listbox"
          >
            {rows.map((row, idx) => {
              if (row.kind === 'legacy') {
                const p = row.prediction;
                const main = p.structured_formatting?.main_text || p.description;
                const sec = p.structured_formatting?.secondary_text || '';
                return (
                  <li key={p.place_id || idx} role="option">
                    <button
                      type="button"
                      className="flex w-full flex-col items-start px-4 py-3 text-left transition hover:bg-slate-50 active:bg-slate-100"
                      onClick={() => onSelectRow(row)}
                    >
                      <span className="text-[15px] font-semibold text-slate-900">{main}</span>
                      {sec ? (
                        <span className="mt-0.5 text-[13px] text-slate-500">{sec}</span>
                      ) : null}
                    </button>
                  </li>
                );
              }
              const text = row.suggestion.placePrediction?.text?.text || `Suggestion ${idx + 1}`;
              const sid = row.suggestion.placePrediction?.placeId || `n-${idx}`;
              return (
                <li key={sid} role="option">
                  <button
                    type="button"
                    className="flex w-full flex-col items-start px-4 py-3 text-left transition hover:bg-slate-50 active:bg-slate-100"
                    onClick={() => onSelectRow(row)}
                  >
                    <span className="text-[15px] font-semibold text-slate-900">{text}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {!placesReady && <p className="text-xs text-slate-500">Initializing maps…</p>}
      {hint && <p className="text-xs text-amber-800">{hint}</p>}
    </div>
  );
}

function ModalShell({ children, onClose }) {
  return (
    <div className="fixed inset-0 z-[120] flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        className="absolute inset-0 cursor-default border-none bg-slate-900/50"
        aria-label="Close"
        onClick={onClose}
      />
      <div className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
        {children}
      </div>
    </div>
  );
}

function ManualBlock({ manualText, setManualText, applyManual }) {
  return (
    <div className="space-y-3">
      <label className="block text-[12px] font-bold uppercase tracking-wide text-slate-500">
        Or type city / area
      </label>
      <div className="flex gap-2">
        <input
          value={manualText}
          onChange={(e) => setManualText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && applyManual()}
          placeholder="e.g. Delhi"
          className="h-12 flex-1 rounded-xl border border-slate-200 px-3 text-[15px] outline-none focus:border-[#4F8CFF] focus:ring-2 focus:ring-blue-100"
        />
        <button
          type="button"
          onClick={applyManual}
          className="h-12 shrink-0 rounded-xl bg-[#4F8CFF] px-4 text-sm font-bold text-white hover:opacity-95"
        >
          Apply
        </button>
      </div>
    </div>
  );
}

function FooterActions({ onUseDevice, onClear, onClose, deviceBusy }) {
  return (
    <div className="mt-5 flex flex-col gap-2">
      {onUseDevice && (
        <button
          type="button"
          disabled={deviceBusy}
          onClick={onUseDevice}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
        >
          {deviceBusy ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#4F8CFF]" />
          ) : (
            <Navigation size={18} className="text-[#4F8CFF]" />
          )}
          {deviceBusy ? 'Getting location…' : 'Use device location'}
        </button>
      )}
      {onClear && (
        <button
          type="button"
          onClick={() => {
            onClear();
            onClose();
          }}
          className="h-11 w-full rounded-xl text-sm font-bold text-slate-500 hover:text-slate-800"
        >
          Clear location filter
        </button>
      )}
    </div>
  );
}

function HeaderRow({ onClose }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h3 className="text-lg font-extrabold text-slate-900">Choose location</h3>
        <p className="text-sm text-slate-500 mt-1">
          Pick an area — we refresh nearby doctors using your pin on the map.
        </p>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 transition hover:bg-slate-200"
        aria-label="Close"
      >
        <X size={20} className="text-slate-600" />
      </button>
    </div>
  );
}

function LocationPickerWithMaps({ onClose, onSelect, onClear, mapsKey, fallbackDeviceSync }) {
  const [manualText, setManualText] = useState('');
  const [deviceBusy, setDeviceBusy] = useState(false);
  const [hintDevice, setHintDevice] = useState('');

  const { isLoaded, loadError } = useLoadScript({
    googleMapsApiKey: mapsKey,
    libraries,
    version: 'weekly',
    language: 'en',
    region: 'IN',
  });

  const applyManual = useCallback(() => {
    const t = manualText.trim();
    if (!t) return;
    onSelect({ label: t, locationQuery: t });
    setManualText('');
    onClose();
  }, [manualText, onSelect, onClose]);

  const handleDevice = useCallback(async () => {
    if (!navigator.geolocation) {
      setHintDevice('Geolocation not supported in this browser.');
      return;
    }
    setDeviceBusy(true);
    try {
      const pos = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        });
      });
      const latitude = pos.coords.latitude;
      const longitude = pos.coords.longitude;

      if (isLoaded && window.google?.maps?.Geocoder) {
        const geocoder = new window.google.maps.Geocoder();
        geocoder.geocode({ location: { lat: latitude, lng: longitude } }, (results, status) => {
          setDeviceBusy(false);
          if (status === 'OK' && results?.[0]) {
            const r = results[0];
            const label = headerLabelFromDescription(r.formatted_address || 'Current location');
            const locationQuery = localityFromGeocoderResult(r) || r.formatted_address || label;
            onSelect({ label, latitude, longitude, locationQuery });
          } else {
            onSelect({
              label: 'Current location',
              latitude,
              longitude,
              locationQuery: '',
            });
          }
          onClose();
        });
        return;
      }

      setDeviceBusy(false);
      if (fallbackDeviceSync) await fallbackDeviceSync();
      onClose();
    } catch (e) {
      setDeviceBusy(false);
      console.warn('[LocationPicker] geolocation', e);
      if (fallbackDeviceSync) await fallbackDeviceSync();
      onClose();
    }
  }, [isLoaded, onSelect, onClose, fallbackDeviceSync]);

  useEffect(() => {
    if (!hintDevice) return;
    const t = setTimeout(() => setHintDevice(''), 4000);
    return () => clearTimeout(t);
  }, [hintDevice]);

  return (
    <ModalShell onClose={onClose}>
      <HeaderRow onClose={onClose} />
      {loadError && (
        <p className="mb-4 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">
          Maps script failed to load. Confirm <span className="font-mono">VITE_GOOGLE_MAPS_API_KEY</span>, billing,
          and referrer <span className="font-mono">http://localhost:3000/*</span>.
        </p>
      )}
      {!isLoaded && !loadError && (
        <div className="flex flex-col items-center gap-2 py-10 text-slate-500">
          <Loader2 className="h-8 w-8 animate-spin text-[#4F8CFF]" />
          <span className="text-sm font-medium">Loading Google Maps…</span>
        </div>
      )}
      {isLoaded && !loadError && (
        <BlinkitLocationSearch
          isLoaded={isLoaded}
          onPick={(payload) => {
            onSelect(payload);
            onClose();
          }}
        />
      )}
      <div className={isLoaded && !loadError ? 'mt-6 border-t border-slate-100 pt-4' : 'mt-2'}>
        <ManualBlock
          manualText={manualText}
          setManualText={setManualText}
          applyManual={applyManual}
        />
      </div>
      {hintDevice && <p className="mt-2 text-center text-xs text-red-600">{hintDevice}</p>}
      <FooterActions
        deviceBusy={deviceBusy}
        onUseDevice={handleDevice}
        onClear={onClear}
        onClose={onClose}
      />
    </ModalShell>
  );
}

function LocationPickerManualOnly({ onClose, onSelect, onClear, onUseDevice }) {
  const [manualText, setManualText] = useState('');

  const applyManual = useCallback(() => {
    const t = manualText.trim();
    if (!t) return;
    onSelect({ label: t, locationQuery: t });
    setManualText('');
    onClose();
  }, [manualText, onSelect, onClose]);

  return (
    <ModalShell onClose={onClose}>
      <HeaderRow onClose={onClose} />
      <p className="mb-4 rounded-xl border border-amber-100 bg-amber-50 p-3 text-sm text-amber-900">
        Set <span className="font-mono">VITE_GOOGLE_MAPS_API_KEY</span> in <span className="font-mono">.env</span> for
        live suggestions. Manual city still works below.
      </p>
      <ManualBlock
        manualText={manualText}
        setManualText={setManualText}
        applyManual={applyManual}
      />
      <FooterActions
        deviceBusy={false}
        onUseDevice={
          onUseDevice
            ? () => {
                onUseDevice();
                onClose();
              }
            : null
        }
        onClear={onClear}
        onClose={onClose}
      />
    </ModalShell>
  );
}

export default function LocationPickerModal({ open, onClose, onSelect, onClear, onUseDevice }) {
  if (!open) return null;
  const mapsKey = resolveMapsKey();
  if (import.meta.env.DEV) {
    console.log(
      '[LocationPicker] VITE_GOOGLE_MAPS_API_KEY:',
      mapsKey ? `loaded (length ${mapsKey.length})` : 'MISSING'
    );
  }
  if (mapsKey) {
    return (
      <LocationPickerWithMaps
        mapsKey={mapsKey}
        onClose={onClose}
        onSelect={onSelect}
        onClear={onClear}
        fallbackDeviceSync={onUseDevice}
      />
    );
  }
  return (
    <LocationPickerManualOnly
      onClose={onClose}
      onSelect={onSelect}
      onClear={onClear}
      onUseDevice={onUseDevice}
    />
  );
}
