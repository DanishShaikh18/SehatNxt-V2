import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Navigation, Loader2 } from 'lucide-react';
import ClinicFlowTopBar from '@/components/clinic/ClinicFlowTopBar';
import { ClinicMapPicker } from '@/components/maps/ClinicMap';
import { toast } from 'sonner';
import { createClinicRequest } from '@/services/clinicApi';
import { fetchUserProfile } from '@/services/userProfile';
import { getApiErrorDetail } from '@/lib/apiError';
import { LS, readUserData, applyProfileToSession } from '@/lib/approvalPipeline';

export default function CreateClinic() {
  const navigate = useNavigate();
  const autocompleteRef = useRef(null);
  const inputRef = useRef(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: '',
    contact: '',
    clinicEmail: '',
    building: '',
    street: '',
    area: '',
    city: '',
    state: 'Rajasthan',
    pincode: '',
    landmark: '',
    fee: '500',
    open: '09:00',
    close: '18:00',
    addressQuery: '',
    lat: '',
    lng: '',
  });

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const applyAddressFromComponents = (components = []) => {
    const find = (...types) =>
      components.find((c) => types.every((t) => c.types?.includes(t)))?.long_name || '';

    const building =
      find('premise') ||
      find('subpremise') ||
      find('point_of_interest') ||
      find('establishment') ||
      '';
    const street =
      [find('street_number'), find('route')].filter(Boolean).join(' ').trim() ||
      find('route') ||
      '';
    const area =
      find('sublocality_level_1') ||
      find('sublocality') ||
      find('neighborhood') ||
      find('locality') ||
      '';
    const city =
      find('locality') ||
      find('administrative_area_level_2') ||
      find('administrative_area_level_1') ||
      '';
    const state = find('administrative_area_level_1') || '';
    const pincode = find('postal_code') || '';

    setForm((f) => ({
      ...f,
      building: building || f.building,
      street: street || f.street,
      area: area || f.area,
      city: city || f.city,
      state: state || f.state,
      pincode: pincode || f.pincode,
    }));
  };

  const reverseGeocodeFromLatLng = (lat, lng) => {
    if (!window.google?.maps?.Geocoder) return;
    const geocoder = new window.google.maps.Geocoder();
    geocoder.geocode({ location: { lat: Number(lat), lng: Number(lng) } }, (results, status) => {
      if (status === 'OK' && results?.[0]) {
        const addr = results[0];
        setForm((f) => ({ ...f, addressQuery: addr.formatted_address || f.addressQuery }));
        applyAddressFromComponents(addr.address_components || []);
      }
    });
  };

  const onMapPosition = ({ lat, lng }) => {
    setForm((f) => ({ ...f, lat, lng }));
    reverseGeocodeFromLatLng(lat, lng);
  };

  useEffect(() => {
    if (!inputRef.current) return;
    if (autocompleteRef.current) return;

    const timer = setInterval(() => {
      if (!window.google?.maps?.places) return;
      if (!inputRef.current || autocompleteRef.current) return;
      const ac = new window.google.maps.places.Autocomplete(inputRef.current, {
        fields: ['geometry', 'formatted_address', 'address_components'],
        componentRestrictions: { country: ['in'] },
      });
      ac.addListener('place_changed', () => {
        const place = ac.getPlace();
        const loc = place?.geometry?.location;
        if (!loc) return;
        const lat = loc.lat().toFixed(6);
        const lng = loc.lng().toFixed(6);
        setForm((f) => ({
          ...f,
          addressQuery: place.formatted_address || f.addressQuery,
          lat,
          lng,
        }));
        applyAddressFromComponents(place.address_components || []);
      });
      autocompleteRef.current = ac;
      clearInterval(timer);
    }, 250);

    return () => clearInterval(timer);
  }, []);

  const buildAddressBlock = () => {
    const lines = [
      form.building && `Building / floor: ${form.building}`,
      form.street && `Street / road: ${form.street}`,
      form.area && `Area / locality: ${form.area}`,
      form.landmark && `Landmark: ${form.landmark}`,
      form.clinicEmail && `Clinic email: ${form.clinicEmail}`,
      form.fee && `Consultation fee (₹): ${form.fee}`,
      form.open && form.close && `Hours: ${form.open} – ${form.close}`,
      (form.lat && form.lng) && `Coordinates: ${form.lat}, ${form.lng}`,
      form.addressQuery && `Search: ${form.addressQuery}`,
    ].filter(Boolean);
    return lines.join('\n');
  };

  const submit = async (e) => {
    e.preventDefault();
    const address = buildAddressBlock();
    if (address.length < 5) {
      toast.error('Please fill address details (at least 5 characters total).');
      return;
    }
    setSubmitting(true);
    try {
      const la = form.lat !== '' && form.lat != null ? Number(form.lat) : NaN;
      const ln = form.lng !== '' && form.lng != null ? Number(form.lng) : NaN;
      const created = await createClinicRequest({
        name: form.name.trim(),
        address,
        phone: form.contact.trim(),
        city: form.city.trim(),
        state: (form.state || 'India').trim(),
        pincode: form.pincode.trim(),
        ...(Number.isFinite(la) && Number.isFinite(ln) ? { latitude: la, longitude: ln } : {}),
      });
      let profile = await fetchUserProfile({ force: true });
      const clinicId = profile.clinic_id ?? created?.id;
      if (clinicId != null) {
        profile = {
          ...profile,
          clinic_id: clinicId,
          is_clinic_approved: true,
          is_clinic_owner: true,
          role: profile.role || 'doctor',
        };
      }
      applyProfileToSession(profile);
      const prev = readUserData();
      localStorage.setItem(
        LS.user_data,
        JSON.stringify({
          ...prev,
          clinicName: form.name.trim(),
          isMainDoctor: true,
        })
      );
      localStorage.setItem(LS.user_role, 'owner');
      const { invalidateAllPageNavCaches } = await import('@/lib/pageNavCache');
      invalidateAllPageNavCaches();
      window.dispatchEvent(new Event('sehatnxt-session'));
      toast.success('Clinic created. Welcome, Main Doctor.');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      toast.error(getApiErrorDetail(err, 'Could not create clinic. Is the API running?'));
    } finally {
      setSubmitting(false);
    }
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Location not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({
          ...f,
          lat: String(pos.coords.latitude.toFixed(6)),
          lng: String(pos.coords.longitude.toFixed(6)),
        }));
        toast.success('Location captured. Pin updated on map.');
      },
      () => toast.error('Unable to read location.')
    );
  };

  return (
    <div className="min-h-screen bg-[#F9FAFB] px-4 py-10 font-jakarta md:px-8">
      <div className="mx-auto max-w-3xl">
        <ClinicFlowTopBar>
          <Link
            to="/onboarding"
            className="text-sm font-semibold text-[#2563eb] hover:underline"
          >
            ← Clinic path
          </Link>
        </ClinicFlowTopBar>

        <div className="overflow-hidden rounded-[48px] border border-slate-100 bg-white shadow-[0_40px_100px_-20px_rgba(0,0,0,0.06)]">
          <div className="border-b border-slate-100 px-8 py-8 md:px-10">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-md shadow-blue-600/20">
              <Building2 className="h-6 w-6" strokeWidth={2} />
            </div>
            <p className="mt-6 text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Onboarding</p>
            <h1 className="mt-2 text-5xl font-black italic tracking-tighter text-slate-950">Create your clinic</h1>
            <p className="mt-3 text-sm font-medium text-slate-500">
              Register your clinic to start managing appointments. Data is sent to your API (no local mock registry).
            </p>
          </div>

          <form onSubmit={submit} className="space-y-10 px-8 py-10 md:px-10">
            <section>
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Section A · General</p>
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="md:col-span-1">
                  <label className="text-xs font-semibold text-slate-600">Clinic name *</label>
                  <input
                    required
                    className="mt-1.5 w-full rounded-2xl border border-slate-100 bg-white px-4 py-3 text-sm font-medium text-slate-900 shadow-sm outline-none ring-0 focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
                    placeholder="City Medical Clinic"
                    value={form.name}
                    onChange={set('name')}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Contact number *</label>
                  <input
                    required
                    className="mt-1.5 w-full rounded-2xl border border-slate-100 bg-white px-4 py-3 text-sm font-medium text-slate-900 shadow-sm outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
                    placeholder="+91 9876543210"
                    value={form.contact}
                    onChange={set('contact')}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Clinic email *</label>
                  <input
                    required
                    type="email"
                    className="mt-1.5 w-full rounded-2xl border border-slate-100 bg-white px-4 py-3 text-sm font-medium text-slate-900 shadow-sm outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
                    placeholder="clinic@example.com"
                    value={form.clinicEmail}
                    onChange={set('clinicEmail')}
                  />
                </div>
              </div>
            </section>

            <section>
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Section B · Location</p>
              <input
                ref={inputRef}
                className="mt-4 w-full rounded-2xl border border-slate-100 bg-white px-4 py-3 text-sm font-medium text-slate-900 shadow-sm outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
                placeholder="Search clinic location…"
                value={form.addressQuery}
                onChange={set('addressQuery')}
              />
              <ClinicMapPicker
                className="mt-4"
                height={280}
                lat={form.lat}
                lng={form.lng}
                onPositionChange={onMapPosition}
              />
              {(form.lat && form.lng) && (
                <p className="mt-2 text-[11px] font-mono text-slate-600">
                  {form.lat}, {form.lng}
                </p>
              )}
              <button
                type="button"
                onClick={useCurrentLocation}
                className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#2563eb] hover:underline"
              >
                <Navigation className="h-4 w-4" />
                Use current location
              </button>
            </section>

            <section>
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Address details</p>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Building / clinic floor *</label>
                  <input
                    required
                    className="mt-1.5 w-full rounded-2xl border border-slate-100 bg-white px-4 py-3 text-sm shadow-sm"
                    value={form.building}
                    onChange={set('building')}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Street / road *</label>
                  <input
                    required
                    className="mt-1.5 w-full rounded-2xl border border-slate-100 bg-white px-4 py-3 text-sm shadow-sm"
                    value={form.street}
                    onChange={set('street')}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Area / locality</label>
                  <input
                    className="mt-1.5 w-full rounded-2xl border border-slate-100 bg-white px-4 py-3 text-sm shadow-sm"
                    value={form.area}
                    onChange={set('area')}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">City *</label>
                  <input
                    required
                    className="mt-1.5 w-full rounded-2xl border border-slate-100 bg-white px-4 py-3 text-sm shadow-sm"
                    value={form.city}
                    onChange={set('city')}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">State *</label>
                  <input
                    required
                    className="mt-1.5 w-full rounded-2xl border border-slate-100 bg-white px-4 py-3 text-sm shadow-sm"
                    value={form.state}
                    onChange={set('state')}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Pincode *</label>
                  <input
                    required
                    className="mt-1.5 w-full rounded-2xl border border-slate-100 bg-white px-4 py-3 text-sm shadow-sm"
                    value={form.pincode}
                    onChange={set('pincode')}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-600">Nearby landmark</label>
                  <input
                    className="mt-1.5 w-full rounded-2xl border border-slate-100 bg-white px-4 py-3 text-sm shadow-sm"
                    value={form.landmark}
                    onChange={set('landmark')}
                  />
                </div>
              </div>
            </section>

            <section>
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Section C · Operations</p>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Consultation fee (₹) *</label>
                  <input
                    required
                    type="number"
                    min={0}
                    className="mt-1.5 w-full rounded-2xl border border-slate-100 bg-white px-4 py-3 text-sm shadow-sm"
                    value={form.fee}
                    onChange={set('fee')}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Opening time *</label>
                  <input
                    required
                    type="time"
                    className="mt-1.5 w-full rounded-2xl border border-slate-100 bg-white px-4 py-3 text-sm shadow-sm"
                    value={form.open}
                    onChange={set('open')}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Closing time *</label>
                  <input
                    required
                    type="time"
                    className="mt-1.5 w-full rounded-2xl border border-slate-100 bg-white px-4 py-3 text-sm shadow-sm"
                    value={form.close}
                    onChange={set('close')}
                  />
                </div>
              </div>
            </section>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2563eb] py-4 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition-all hover:bg-blue-700 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Creating…
                </>
              ) : (
                'Submit clinic'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
