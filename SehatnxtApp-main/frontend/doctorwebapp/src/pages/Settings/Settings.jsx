import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Bell, Lock, Palette, Globe, Shield, HelpCircle, Building2, GitBranch } from 'lucide-react';
import { useUserRole } from '@/context/UserRoleContext';
import { fetchUserProfile } from '@/services/userProfile';
import { fetchClinicById, patchClinic, leaveClinic } from '@/services/clinicApi';
import { getApiErrorDetail } from '@/lib/apiError';
import { applyProfileToSession } from '@/lib/approvalPipeline';
import { mergePageNavCache, readPageNavCache, pageNavKeys } from '@/lib/pageNavCache';
import { cn } from '@/lib/utils';
import { getCache, setCache } from '@/utils/cache';

const SETTINGS_KEY = 'sehatnxt_ui_settings_v1';
const SETTINGS_DATA_TTL_MS = 600_000;
const profileSettingsKey = () => 'settings:doctor_profile';
const clinicSettingsKey = (id) => `settings:clinic:${id}`;

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const TABS = [
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'security', label: 'Security', icon: Lock },
  { id: 'hospital', label: 'Hospital', icon: Building2 },
  { id: 'path', label: 'Clinic path', icon: GitBranch },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'language', label: 'Language', icon: Globe },
  { id: 'privacy', label: 'Privacy', icon: Shield },
  { id: 'help', label: 'Help & Support', icon: HelpCircle },
];

export default function Settings() {
  const navigate = useNavigate();
  const { isOwner, isDoctor } = useUserRole();
  const saved = loadSettings();
  const boot = useMemo(() => readPageNavCache(pageNavKeys.settings()), []);

  const [activeTab, setActiveTab] = useState('notifications');
  const [profile, setProfile] = useState(() => boot?.profile ?? null);
  const [clinicLoading, setClinicLoading] = useState(false);
  const [clinicDetail, setClinicDetail] = useState(() => boot?.clinicDetail ?? null);
  const [hospital, setHospital] = useState(
    () =>
      boot?.hospital ?? {
        name: '',
        address: '',
        phone: '',
        city: '',
        state: '',
        pincode: '',
      },
  );
  const [savingClinic, setSavingClinic] = useState(false);

  const [notifications, setNotifications] = useState({
    emailNotifications: saved?.emailNotifications ?? true,
    pushNotifications: saved?.pushNotifications ?? true,
    appointmentReminders: saved?.appointmentReminders ?? true,
    patientUpdates: saved?.patientUpdates ?? false,
  });

  const [security, setSecurity] = useState({
    twoFactorAuth: saved?.twoFactorAuth ?? false,
    sessionTimeout: saved?.sessionTimeout ?? true,
  });

  const loadProfile = useCallback(async (mode = 'foreground') => {
    const background = mode === 'background';
    if (!background) {
      const mem = getCache(profileSettingsKey());
      if (mem) {
        setProfile(mem);
        applyProfileToSession(mem);
        void loadProfile('background');
        return;
      }
      const snap = readPageNavCache(pageNavKeys.settings());
      if (snap?.profile) {
        setProfile(snap.profile);
        if (snap.clinicDetail != null) setClinicDetail(snap.clinicDetail);
        if (snap.hospital) setHospital(snap.hospital);
        setCache(profileSettingsKey(), snap.profile, SETTINGS_DATA_TTL_MS);
        void loadProfile('background');
        return;
      }
    }
    try {
      const p = await fetchUserProfile();
      setProfile(p);
      applyProfileToSession(p);
      setCache(profileSettingsKey(), p, SETTINGS_DATA_TTL_MS);
      mergePageNavCache(pageNavKeys.settings(), { profile: p });
    } catch {
      /* session */
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const clinicId = profile?.clinic_id ?? profile?.raw?.doctor_profile?.clinic_id ?? null;

  const isClinicOwner = !!(profile?.is_owner ?? profile?.raw?.is_clinic_owner ?? isOwner);
  const visibleTabs = useMemo(() => {
    if (!isClinicOwner) {
      return TABS.filter((t) => ['notifications', 'security', 'appearance'].includes(t.id));
    }
    return TABS.filter((t) => {
      if (t.id === 'hospital') return true;
      if (t.id === 'path') return isDoctor;
      return true;
    });
  }, [isClinicOwner, isDoctor]);

  useEffect(() => {
    if (!visibleTabs.some((t) => t.id === activeTab)) {
      setActiveTab('notifications');
    }
  }, [visibleTabs, activeTab]);

  useEffect(() => {
    if (!clinicId || !isClinicOwner) {
      setClinicDetail(null);
      return;
    }
    let cancelled = false;
    const snap = readPageNavCache(pageNavKeys.settings());
    const ck = clinicSettingsKey(clinicId);
    const memClinic = getCache(ck);
    const warm =
      (memClinic != null && String(memClinic.id) === String(clinicId)) ||
      (snap?.clinicDetail != null && String(snap.clinicDetail.id) === String(clinicId));
    if (memClinic && String(memClinic.id) === String(clinicId)) {
      setClinicDetail(memClinic);
      setHospital({
        name: memClinic.name || '',
        address: memClinic.address || '',
        phone: memClinic.phone || '',
        city: memClinic.city || '',
        state: memClinic.state || '',
        pincode: memClinic.pincode || '',
      });
    } else if (snap?.clinicDetail != null && String(snap.clinicDetail.id) === String(clinicId)) {
      setClinicDetail(snap.clinicDetail);
      if (snap.hospital) setHospital(snap.hospital);
    }
    (async () => {
      if (!warm) setClinicLoading(true);
      try {
        const c = await fetchClinicById(clinicId);
        if (cancelled) return;
        setClinicDetail(c);
        setCache(ck, c, SETTINGS_DATA_TTL_MS);
        const hosp = {
          name: c.name || '',
          address: c.address || '',
          phone: c.phone || '',
          city: c.city || '',
          state: c.state || '',
          pincode: c.pincode || '',
        };
        setHospital(hosp);
        mergePageNavCache(pageNavKeys.settings(), { clinicDetail: c, hospital: hosp });
      } catch (err) {
        if (!cancelled) toast.error(getApiErrorDetail(err, 'Could not load clinic'));
      } finally {
        if (!cancelled) setClinicLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clinicId, isClinicOwner]);

  useEffect(() => {
    if (!clinicId || !isDoctor || isClinicOwner) return;
    let cancelled = false;
    (async () => {
      try {
        const c = await fetchClinicById(clinicId);
        if (!cancelled) {
          setClinicDetail(c);
          setCache(clinicSettingsKey(clinicId), c, SETTINGS_DATA_TTL_MS);
          mergePageNavCache(pageNavKeys.settings(), { clinicDetail: c });
        }
      } catch {
        /* path tab still works with ids */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clinicId, isDoctor, isClinicOwner]);

  const persistUi = (nextNotifications, nextSecurity) => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        ...nextNotifications,
        ...nextSecurity,
      })
    );
  };

  const handleNotificationChange = (key) => {
    setNotifications((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      persistUi(next, security);
      return next;
    });
  };

  const handleSecurityChange = (key) => {
    setSecurity((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      persistUi(notifications, next);
      return next;
    });
  };

  const saveHospital = async () => {
    if (!clinicId || !isClinicOwner) return;
    const prevHospital = structuredClone(hospital);
    const prevDetail = clinicDetail ? structuredClone(clinicDetail) : null;
    toast.success('Saved!');
    setSavingClinic(true);
    try {
      await patchClinic(clinicId, {
        name: hospital.name,
        address: hospital.address,
        phone: hospital.phone,
        city: hospital.city,
        state: hospital.state,
        pincode: hospital.pincode,
      });
      const c = await fetchClinicById(clinicId);
      setClinicDetail(c);
      setCache(clinicSettingsKey(clinicId), c, SETTINGS_DATA_TTL_MS);
      const hosp = {
        name: c.name || '',
        address: c.address || '',
        phone: c.phone || '',
        city: c.city || '',
        state: c.state || '',
        pincode: c.pincode || '',
      };
      setHospital(hosp);
      mergePageNavCache(pageNavKeys.settings(), { clinicDetail: c, hospital: hosp });
    } catch (err) {
      setHospital(prevHospital);
      setClinicDetail(prevDetail);
      toast.error(getApiErrorDetail(err, 'Could not save hospital'));
    } finally {
      setSavingClinic(false);
    }
  };

  const onLeaveClinic = async () => {
    if (!window.confirm('Leave this clinic? You will need to join again to work here.')) return;
    try {
      await leaveClinic();
      toast.success('Left clinic');
      await loadProfile();
      navigate('/onboarding', { replace: true });
    } catch (err) {
      toast.error(getApiErrorDetail(err, 'Could not leave clinic'));
    }
  };

  return (
    <div className="space-y-8 font-jakarta">
      <div className="space-y-2">
        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-400">Control center</p>
        <h1 className="text-4xl font-[900] italic tracking-tighter text-slate-950 md:text-6xl">Settings</h1>
        <p className="max-w-xl text-slate-500">Notifications and security stay on this device; clinic and profile sync to the server.</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <Card>
            <CardContent className="pt-6">
              <nav className="space-y-2">
                {visibleTabs.map((t) => {
                  const Icon = t.icon;
                  const active = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium',
                        active ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'
                      )}
                    >
                      <Icon size={18} />
                      {t.label}
                    </button>
                  );
                })}
              </nav>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-2">
          {activeTab === 'hospital' && isClinicOwner && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 size={20} className="text-blue-500" />
                  Hospital profile (Main Doctor)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {clinicLoading ? (
                  <div className="h-40 animate-pulse rounded-xl bg-slate-100" />
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    <label className="space-y-1 text-sm md:col-span-2">
                      <span className="font-medium text-slate-700">Hospital name</span>
                      <input
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                        value={hospital.name}
                        onChange={(e) => setHospital((h) => ({ ...h, name: e.target.value }))}
                      />
                    </label>
                    <label className="space-y-1 text-sm">
                      <span className="font-medium text-slate-700">Contact phone</span>
                      <input
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                        value={hospital.phone}
                        onChange={(e) => setHospital((h) => ({ ...h, phone: e.target.value }))}
                      />
                    </label>
                    <label className="space-y-1 text-sm md:col-span-2">
                      <span className="font-medium text-slate-700">Address</span>
                      <input
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                        value={hospital.address}
                        onChange={(e) => setHospital((h) => ({ ...h, address: e.target.value }))}
                      />
                    </label>
                    <label className="space-y-1 text-sm">
                      <span className="font-medium text-slate-700">City</span>
                      <input
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                        value={hospital.city}
                        onChange={(e) => setHospital((h) => ({ ...h, city: e.target.value }))}
                      />
                    </label>
                    <label className="space-y-1 text-sm">
                      <span className="font-medium text-slate-700">State</span>
                      <input
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                        value={hospital.state}
                        onChange={(e) => setHospital((h) => ({ ...h, state: e.target.value }))}
                      />
                    </label>
                    <label className="space-y-1 text-sm md:col-span-2">
                      <span className="font-medium text-slate-700">Pincode</span>
                      <input
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                        value={hospital.pincode}
                        onChange={(e) => setHospital((h) => ({ ...h, pincode: e.target.value }))}
                      />
                    </label>
                    <div className="space-y-1 text-sm md:col-span-2">
                      <span className="font-medium text-slate-700">Clinic code (share with receptionists)</span>
                      <input
                        readOnly
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-800"
                        value={clinicDetail?.clinic_code || '—'}
                      />
                      <p className="text-xs text-slate-500">
                        Receptionists register, then enter this code to request access to your hospital.
                      </p>
                    </div>
                  </div>
                )}
                <Button type="button" onClick={saveHospital} disabled={savingClinic || clinicLoading} className="w-full sm:w-auto">
                  Save hospital details
                </Button>
              </CardContent>
            </Card>
          )}

          {activeTab === 'path' && isDoctor && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <GitBranch size={20} className="text-blue-500" />
                  Hospital path
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {!clinicId && (
                  <p className="text-sm text-slate-600">
                    You are not linked to a clinic. Choose create or join to bind your account.
                  </p>
                )}
                {clinicId && (
                  <div className="space-y-2 text-sm text-slate-700">
                    <p>
                      <span className="font-semibold">Current clinic:</span>{' '}
                      {clinicDetail?.name || `Clinic #${clinicId}`}
                    </p>
                  </div>
                )}
                <div className="flex flex-wrap gap-3">
                  <Button type="button" variant="outline" onClick={() => navigate('/onboarding')}>
                    Open clinic path
                  </Button>
                  {isDoctor && !isClinicOwner && clinicId && (
                    <Button type="button" variant="destructive" onClick={onLeaveClinic}>
                      Leave clinic
                    </Button>
                  )}
                </div>
                {isClinicOwner && (
                  <p className="text-xs text-slate-500">Clinic owners cannot leave from here; transfer ownership in admin workflows.</p>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === 'notifications' && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bell size={20} className="text-blue-500" />
                  Notification Preferences
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-slate-900">Email Notifications</p>
                    <p className="text-sm text-slate-500">Receive email updates about your appointments</p>
                  </div>
                  <Switch
                    checked={notifications.emailNotifications}
                    onCheckedChange={() => handleNotificationChange('emailNotifications')}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-slate-900">Push Notifications</p>
                    <p className="text-sm text-slate-500">Get push notifications on your device</p>
                  </div>
                  <Switch
                    checked={notifications.pushNotifications}
                    onCheckedChange={() => handleNotificationChange('pushNotifications')}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-slate-900">Appointment Reminders</p>
                    <p className="text-sm text-slate-500">Remind me before scheduled appointments</p>
                  </div>
                  <Switch
                    checked={notifications.appointmentReminders}
                    onCheckedChange={() => handleNotificationChange('appointmentReminders')}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-slate-900">Patient Updates</p>
                    <p className="text-sm text-slate-500">Updates when patients book or cancel</p>
                  </div>
                  <Switch
                    checked={notifications.patientUpdates}
                    onCheckedChange={() => handleNotificationChange('patientUpdates')}
                  />
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === 'security' && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Lock size={20} className="text-blue-500" />
                  Security Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-slate-900">Two-Factor Authentication</p>
                    <p className="text-sm text-slate-500">Add an extra layer of security to your account</p>
                  </div>
                  <Switch
                    checked={security.twoFactorAuth}
                    onCheckedChange={() => handleSecurityChange('twoFactorAuth')}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-slate-900">Session Timeout</p>
                    <p className="text-sm text-slate-500">Automatically log out after inactivity</p>
                  </div>
                  <Switch
                    checked={security.sessionTimeout}
                    onCheckedChange={() => handleSecurityChange('sessionTimeout')}
                  />
                </div>
                <div className="border-t border-slate-100 pt-4">
                  <Button variant="outline" className="w-full">
                    Change Password
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {['appearance', 'language', 'privacy', 'help'].includes(activeTab) && (
            <Card>
              <CardHeader>
                <CardTitle>{visibleTabs.find((t) => t.id === activeTab)?.label}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-slate-600">Coming soon.</p>
              </CardContent>
            </Card>
          )}

          {activeTab === 'notifications' && !isClinicOwner && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 size={20} className="text-slate-400" />
                  Hospital profile
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-slate-600">
                  Hospital-wide settings are managed by the Main Doctor. Contact your clinic owner for branding and contact
                  details.
                </p>
              </CardContent>
            </Card>
          )}

          {activeTab === 'notifications' && (
            <Card>
              <CardHeader>
                <CardTitle>Account Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-4">
                  <Button variant="outline" className="flex-1">
                    Export Data
                  </Button>
                  <Button variant="outline" className="flex-1">
                    Download Reports
                  </Button>
                </div>
                <div className="border-t border-slate-100 pt-4">
                  <Button variant="destructive" className="w-full">
                    Delete Account
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
