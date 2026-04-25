import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  AppState,
  AppStateStatus,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRoute } from '@react-navigation/native';
import { getQueueWebSocketUrl } from '../services/api';
import type { QueueTokenRow } from '../services/booking';
import { getMyQueueTokens, getQueue } from '../services/booking';
import { loadQueueTrackingSession } from '../services/queueTrackingStorage';

type LiveParams = {
  doctorId?: string;
  queueDate?: string;
  doctorName?: string;
  clinicName?: string;
  myTokenNumber?: number;
};

function formatQueueDayDate(queueDate: string): string {
  if (!queueDate) return '';
  try {
    const d = new Date(`${queueDate}T00:00:00`);
    return d.toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
    });
  } catch {
    return queueDate;
  }
}

function statusLabel(status: string): string {
  switch (status) {
    case 'waiting':
      return 'Upcoming';
    case 'arrived':
      return 'Arrived';
    case 'in_consultation':
      return 'In Consultation';
    case 'completed':
      return 'Completed';
    case 'no_show':
      return 'No show';
    case 'cancelled':
      return 'Cancelled';
    default:
      return status;
  }
}

function statusColor(status: string): string {
  switch (status) {
    case 'waiting':
      return '#6B7280'; // grey
    case 'arrived':
      return '#EA580C'; // orange
    case 'in_consultation':
      return '#16A34A'; // green
    case 'completed':
      return '#111827'; // black-ish
    default:
      return '#6B7280';
  }
}

function deriveCurrentServing(tokens: QueueTokenRow[]): number | null {
  const inC = tokens.find((t) => t.status === 'in_consultation');
  if (inC) return inC.token_number;
  const arrived = tokens
    .filter((t) => t.status === 'arrived')
    .sort((a, b) => a.token_number - b.token_number);
  if (arrived.length) return arrived[0].token_number;
  return null;
}

function applyWsEvent(prev: QueueTokenRow[], event: string, data: unknown): QueueTokenRow[] {
  if (event === 'snapshot') {
    return Array.isArray(data) ? (data as QueueTokenRow[]) : [];
  }
  if (event === 'token_booked' || event === 'walkin_added') {
    const row = data as QueueTokenRow;
    if (!row?.id) return prev;
    const rid = String(row.id);
    if (prev.some((t) => String(t.id) === rid)) return prev;
    return [...prev, row].sort((a, b) => a.token_number - b.token_number);
  }
  if (event === 'status_changed') {
    const row = data as QueueTokenRow;
    if (!row?.id) return prev;
    const rid = String(row.id);
    return prev.map((t) => (String(t.id) === rid ? { ...t, ...row } : t));
  }
  if (event === 'token_cancelled') {
    const row = data as QueueTokenRow;
    if (!row?.id) return prev;
    const rid = String(row.id);
    return prev.filter((t) => String(t.id) !== rid);
  }
  return prev;
}

type TrackingCtx = {
  doctorId: string;
  queueDate: string;
  doctorName: string;
  clinicName: string;
  myTokenNumber: number;
};

type RecentAction = {
  id: string;
  tokenNumber: number;
  status: string;
  atMs: number;
};

const TRACKED_RECENT_STATUSES = new Set(['arrived', 'in_consultation', 'completed']);

function mergeRecentActions(prev: RecentAction[], nextAction: RecentAction): RecentAction[] {
  // Avoid duplicate inserts for the same token+status when multiple payloads land quickly.
  const dup = prev.find((a) => a.tokenNumber === nextAction.tokenNumber && a.status === nextAction.status);
  if (dup && Math.abs(dup.atMs - nextAction.atMs) < 1500) return prev;
  return [nextAction, ...prev].slice(0, 5);
}

function buildRecentSeed(tokens: QueueTokenRow[]): RecentAction[] {
  return tokens
    .filter((t) => TRACKED_RECENT_STATUSES.has(t.status))
    .sort((a, b) => b.token_number - a.token_number)
    .slice(0, 5)
    .map((t, idx) => ({
      id: `${t.id}-${t.status}-${idx}`,
      tokenNumber: t.token_number,
      status: t.status,
      // Keep order stable for initial seed.
      atMs: Date.now() - idx * 50,
    }));
}

const LiveTrackingScreen = ({ navigation }: { navigation: { goBack: () => void } }) => {
  const insets = useSafeAreaInsets();
  const route = useRoute();
  /** Primitives only — avoid `(route.params ?? {})` (new object each render → infinite effects). */
  const rp = route.params as LiveParams | undefined;
  const paramDoctorId = rp?.doctorId;
  const paramQueueDate = rp?.queueDate;
  const paramMyToken = rp?.myTokenNumber;
  const paramDoctorName = rp?.doctorName;
  const paramClinicName = rp?.clinicName;

  const [ctx, setCtx] = useState<TrackingCtx | null>(null);
  const [loadingCtx, setLoadingCtx] = useState(true);
  const [tokens, setTokens] = useState<QueueTokenRow[]>([]);
  const [recentActions, setRecentActions] = useState<RecentAction[]>([]);
  const [loadingQueue, setLoadingQueue] = useState(true);
  const [wsConnected, setWsConnected] = useState(false);
  const [fetchErr, setFetchErr] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const appState = useRef(AppState.currentState);

  const resolveContext = useCallback(async () => {
    if (paramDoctorId && paramQueueDate && paramMyToken != null) {
      setCtx({
        doctorId: paramDoctorId,
        queueDate: paramQueueDate,
        doctorName: paramDoctorName || 'Doctor',
        clinicName: paramClinicName || '',
        myTokenNumber: paramMyToken,
      });
      return;
    }
    const stored = await loadQueueTrackingSession();
    if (stored) {
      setCtx({
        doctorId: stored.doctorId,
        queueDate: stored.queueDate,
        doctorName: stored.doctorName,
        clinicName: stored.clinicName || '',
        myTokenNumber: stored.myTokenNumber,
      });
      return;
    }
    const today = new Date().toISOString().split('T')[0];
    try {
      const mine = await getMyQueueTokens({ token_date: today });
      const active = mine.find((x) =>
        ['waiting', 'arrived', 'in_consultation'].includes(x.status)
      );
      if (active) {
        const d = active.date.includes('T') ? active.date.split('T')[0] : active.date;
        setCtx({
          doctorId: active.doctor_id,
          queueDate: d,
          doctorName: 'Your visit',
          clinicName: '',
          myTokenNumber: active.token_number,
        });
        return;
      }
    } catch {
      /* no session */
    }
    setCtx(null);
  }, [paramDoctorId, paramQueueDate, paramMyToken, paramDoctorName, paramClinicName]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingCtx(true);
      await resolveContext();
      if (!cancelled) setLoadingCtx(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [resolveContext]);

  const fetchQueueStatus = useCallback(async (opts?: { silent?: boolean }) => {
    if (!ctx) return;
    if (!opts?.silent) {
      setLoadingQueue(true);
    }
    setFetchErr(null);
    try {
      const list = await getQueue(ctx.doctorId, ctx.queueDate);
      setTokens(list);
      setRecentActions(buildRecentSeed(list));
    } catch {
      setFetchErr('Could not load queue. Pull to refresh from appointments later.');
      setTokens([]);
      setRecentActions([]);
    } finally {
      setLoadingQueue(false);
    }
  }, [ctx]);

  useEffect(() => {
    if (!ctx) return;
    fetchQueueStatus();
  }, [ctx, fetchQueueStatus]);

  useEffect(() => {
    if (!ctx) return;

    const connect = async () => {
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          /* ignore */
        }
      }
      const url = await getQueueWebSocketUrl(ctx.doctorId, ctx.queueDate);
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        try {
          ws.send('ping');
        } catch {
          /* ignore */
        }
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data as string) as { event?: string; data?: unknown };
          if (msg.event) {
            setTokens((prev) => {
              const next = applyWsEvent(prev, msg.event!, msg.data);
              if (msg.event === 'status_changed') {
                const row = msg.data as QueueTokenRow;
                if (row?.token_number != null && TRACKED_RECENT_STATUSES.has(row.status)) {
                  const prevRow = prev.find((t) => String(t.id) === String(row.id));
                  if (!prevRow || prevRow.status !== row.status) {
                    setRecentActions((p) =>
                      mergeRecentActions(p, {
                        id: `${row.id}-${row.status}-${Date.now()}`,
                        tokenNumber: row.token_number,
                        status: row.status,
                        atMs: Date.now(),
                      })
                    );
                  }
                }
              } else if (msg.event === 'snapshot') {
                const prevMap = new Map(prev.map((t) => [String(t.id), t.status]));
                const now = Date.now();
                for (const row of next) {
                  if (!TRACKED_RECENT_STATUSES.has(row.status)) continue;
                  const oldStatus = prevMap.get(String(row.id));
                  if (oldStatus !== row.status) {
                    setRecentActions((p) =>
                      mergeRecentActions(p, {
                        id: `${row.id}-${row.status}-${now}`,
                        tokenNumber: row.token_number,
                        status: row.status,
                        atMs: now,
                      })
                    );
                  }
                }
              }
              return next;
            });
          }
        } catch {
          /* ignore malformed */
        }
      };

      ws.onerror = () => setWsConnected(false);
      ws.onclose = () => setWsConnected(false);
    };

    void connect();

    const sub = AppState.addEventListener('change', (next: AppStateStatus) => {
      if (appState.current.match(/inactive|background/) && next === 'active') {
        void fetchQueueStatus({ silent: true });
        void connect();
      }
      appState.current = next;
    });

    return () => {
      sub.remove();
      try {
        wsRef.current?.close();
      } catch {
        /* ignore */
      }
      wsRef.current = null;
    };
  }, [ctx, fetchQueueStatus]);

  const currentServing = useMemo(() => deriveCurrentServing(tokens), [tokens]);
  const sorted = useMemo(
    () => [...tokens].sort((a, b) => a.token_number - b.token_number),
    [tokens]
  );

  const myTokenNumber = ctx?.myTokenNumber ?? 0;
  /** My row from live queue payload (doctor_name, clinic_name, appointment_time, delay — from API/DB). */
  const myTokenRow = useMemo(
    () => tokens.find((t) => t.token_number === myTokenNumber),
    [tokens, myTokenNumber]
  );
  const patientsAhead =
    currentServing != null && myTokenNumber > currentServing
      ? myTokenNumber - currentServing
      : 0;

  const displayDoctorName = myTokenRow?.doctor_name?.trim() || ctx?.doctorName || 'Doctor';
  const displayClinicName = myTokenRow?.clinic_name?.trim() || ctx?.clinicName || '';
  const appointmentTimeLabel = myTokenRow?.appointment_time?.trim() || null;
  const appointmentDayDate = formatQueueDayDate(ctx?.queueDate ?? '');
  const opdDelayed = myTokenRow?.is_delayed === true;
  const delayMinutes = typeof myTokenRow?.delay_minutes === 'number' ? myTokenRow.delay_minutes : 0;

  if (loadingCtx) {
    return (
      <View style={[styles.container, styles.centered, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color="#3B82F6" />
      </View>
    );
  }

  if (!ctx) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 16, paddingHorizontal: 20 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginBottom: 16 }}>
          <Ionicons name="arrow-back" size={24} color="#1E293B" />
        </TouchableOpacity>
        <Text style={styles.fallbackTitle}>No active visit</Text>
        <Text style={styles.fallbackSub}>
          Book an appointment and complete checkout, then open Track Your Turn from the confirmation
          screen.
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#1E293B" />
        </TouchableOpacity>
        <View style={styles.drInfo}>
          <Text style={styles.drName} numberOfLines={1}>
            {displayDoctorName}
          </Text>
          <Text style={styles.clinicName} numberOfLines={1}>
            {displayClinicName || 'Live OPD queue'}
          </Text>
        </View>
        <View style={styles.liveBadge}>
          <View style={[styles.liveDot, !wsConnected && { backgroundColor: '#94A3B8' }]} />
          <Text style={styles.liveText}>{wsConnected ? 'LIVE' : '…'}</Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <TouchableOpacity style={styles.refreshRow} onPress={() => void fetchQueueStatus()} disabled={loadingQueue}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {loadingQueue ? (
              <ActivityIndicator size="small" color="#3B82F6" />
            ) : (
              <Ionicons name="refresh" size={18} color="#3B82F6" />
            )}
            <Text style={[styles.refreshText, { marginLeft: 8 }]}>Refresh queue</Text>
          </View>
        </TouchableOpacity>
        {fetchErr ? <Text style={styles.warnText}>{fetchErr}</Text> : null}

        <View style={styles.tokenDashboard}>
          <View style={styles.mainTokenBox}>
            <View style={styles.tokenCardTopRow}>
              <View style={styles.tokenMetaCol}>
                <Text style={styles.metaClinic} numberOfLines={2}>
                  {displayClinicName || 'Clinic'}
                </Text>
                <Text style={styles.metaDoctor} numberOfLines={2}>
                  {displayDoctorName}
                </Text>
              </View>
              <Text style={styles.tokenNumber}>#{myTokenNumber}</Text>
            </View>
            <View style={styles.apptRow}>
              <Ionicons name="time-outline" size={17} color="rgba(255,255,255,0.95)" />
              <View style={styles.apptMetaCol}>
                <Text style={styles.apptTimeText}>{appointmentTimeLabel ?? '—'}</Text>
                <Text style={styles.apptDateText}>{appointmentDayDate}</Text>
              </View>
            </View>
            <View style={styles.aheadBadge}>
              <Text style={styles.aheadText}>
                {currentServing != null
                  ? `${patientsAhead} ahead (serving #${currentServing})`
                  : 'Waiting for queue to start'}
              </Text>
            </View>
          </View>

          <View style={styles.servingBar}>
            <Text style={styles.servingText}>
              Currently serving:{' '}
              <Text style={styles.bold}>
                {currentServing != null ? `Token #${currentServing}` : '—'}
              </Text>
            </Text>
            <Ionicons name="pulse" size={18} color="white" />
          </View>

          <View style={styles.opdStatusSection}>
            {opdDelayed ? (
              <View style={styles.opdStatusInner}>
                <View style={styles.badgeDelayed}>
                  <Text style={styles.badgeDelayedText}>OPD Delayed</Text>
                </View>
                <Text style={styles.opdDelayDetail}>
                  Running late by {delayMinutes} mins
                </Text>
              </View>
            ) : (
              <View style={styles.opdStatusInner}>
                <View style={styles.badgeOnTime}>
                  <Ionicons name="checkmark-circle" size={16} color="#15803D" />
                  <Text style={styles.badgeOnTimeText}>On Time</Text>
                </View>
                <Text style={styles.opdOnTimeSub}>Your visit is within the expected window</Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.mainLayout}>
          <View style={styles.trainQueueContainer}>
            <Text style={styles.sectionTitle}>Queue</Text>
            {sorted.length === 0 && !loadingQueue ? (
              <Text style={styles.emptyQueue}>No tokens in queue for this date.</Text>
            ) : (
              sorted.map((item, index) => {
                const isUser = item.token_number === myTokenNumber;
                const st = item.status;
                const isCompleted = st === 'completed';
                const isConsulting = st === 'in_consultation';
                const label = statusLabel(st);

                return (
                  <View key={item.id} style={styles.stationRow}>
                    <View style={styles.trackContainer}>
                      <View
                        style={[
                          styles.trackLine,
                          index === 0 && { top: '50%' },
                          index === sorted.length - 1 && { height: '50%' },
                        ]}
                      />
                      <View
                        style={[
                          styles.stationDot,
                          isCompleted && styles.dotCompleted,
                          isConsulting && styles.dotConsulting,
                          isUser && styles.dotUser,
                        ]}
                      >
                        {isCompleted ? (
                          <Ionicons name="checkmark" size={12} color="white" />
                        ) : (
                          <Text
                            style={[
                              styles.dotText,
                              (isConsulting || isUser) && { color: 'white' },
                            ]}
                          >
                            {item.token_number}
                          </Text>
                        )}
                      </View>
                    </View>

                    <View
                      style={[
                        styles.stationCard,
                        isConsulting && styles.cardConsulting,
                        isUser && styles.cardUser,
                      ]}
                    >
                      <Text
                        style={[
                          styles.stationToken,
                          (isConsulting || isUser) && styles.whiteText,
                        ]}
                      >
                        Token #{item.token_number}
                        {isUser ? ' · You' : ''}
                      </Text>
                      <Text
                        style={[
                          styles.stationStatus,
                          (isConsulting || isUser) && styles.whiteTextSecondary,
                        ]}
                      >
                        {label}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </View>

          <View style={styles.quickUpdateBox}>
            <View style={styles.updateHeader}>
              <Text style={styles.updateHeaderTitle}>RECENT</Text>
            </View>
            <View style={styles.updateContent}>
              {recentActions.map((u) => (
                <View key={u.id} style={styles.updateRow}>
                  <Text style={styles.updateToken}>#{u.tokenNumber}</Text>
                  <Text style={[styles.updateStatus, { color: statusColor(u.status) }]} numberOfLines={1}>
                    {statusLabel(u.status)}
                  </Text>
                </View>
              ))}
              {recentActions.length === 0 ? (
                <Text style={styles.universalNote}>Updates appear as the queue moves.</Text>
              ) : null}
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  centered: { justifyContent: 'center', alignItems: 'center' },
  fallbackTitle: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
  fallbackSub: { marginTop: 10, color: '#64748B', fontSize: 15, lineHeight: 22 },
  warnText: { color: '#B45309', marginHorizontal: 16, marginBottom: 8, fontSize: 13 },
  refreshRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 8,
  },
  refreshText: { color: '#2563EB', fontWeight: '700', fontSize: 14 },
  emptyQueue: { color: '#94A3B8', paddingHorizontal: 16, marginBottom: 12 },
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: 'white' },
  drInfo: { flex: 1, marginLeft: 16 },
  drName: { fontSize: 18, fontWeight: '800', color: '#1E293B' },
  clinicName: { fontSize: 12, color: '#64748B', fontWeight: '600' },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#EF4444', marginRight: 4 },
  liveText: { fontSize: 10, fontWeight: '800', color: '#EF4444' },

  scrollContent: { paddingBottom: 50 },

  tokenDashboard: {
    margin: 16,
    borderRadius: 24,
    overflow: 'hidden',
    elevation: 5,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  mainTokenBox: { backgroundColor: '#3B82F6', padding: 20, alignItems: 'stretch' },
  tokenCardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  tokenMetaCol: { flex: 1, minWidth: 0, paddingRight: 4 },
  metaClinic: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  metaDoctor: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
    lineHeight: 16,
  },
  tokenNumber: {
    color: 'white',
    fontSize: 52,
    fontWeight: '900',
    lineHeight: 56,
    flexShrink: 0,
    marginTop: -4,
  },
  apptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.22)',
  },
  apptTimeText: { color: 'rgba(255,255,255,0.95)', fontSize: 13, fontWeight: '700', flex: 1 },
  apptMetaCol: { flex: 1 },
  apptDateText: {
    marginTop: 3,
    color: 'rgba(255,255,255,0.85)',
    fontSize: 11,
    fontWeight: '600',
  },
  aheadBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    marginTop: 14,
    alignSelf: 'stretch',
  },
  aheadText: { color: 'white', fontSize: 13, fontWeight: '700' },
  servingBar: {
    backgroundColor: '#22C55E',
    paddingVertical: 12,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  servingText: { color: 'white', fontSize: 14, fontWeight: '600', flex: 1 },
  bold: { fontWeight: '900' },
  opdStatusSection: {
    backgroundColor: '#F8FAFC',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  opdStatusInner: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  badgeDelayed: {
    backgroundColor: '#FFEDD5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#FDBA74',
  },
  badgeDelayedText: { color: '#9A3412', fontSize: 12, fontWeight: '800' },
  opdDelayDetail: { color: '#9A3412', fontSize: 13, fontWeight: '700', flex: 1 },
  badgeOnTime: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  badgeOnTimeText: { color: '#15803D', fontSize: 12, fontWeight: '800' },
  opdOnTimeSub: { color: '#64748B', fontSize: 12, fontWeight: '600', flex: 1 },

  mainLayout: { flexDirection: 'row', paddingHorizontal: 16, gap: 12 },

  trainQueueContainer: { flex: 1.6 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#1E293B', marginBottom: 16 },
  stationRow: { flexDirection: 'row', minHeight: 70 },
  trackContainer: { width: 30, alignItems: 'center' },
  trackLine: { position: 'absolute', width: 2, height: '100%', backgroundColor: '#E2E8F0' },
  stationDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'white',
    borderWidth: 2,
    borderColor: '#CBD5E1',
    zIndex: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dotCompleted: { backgroundColor: '#94A3B8', borderColor: '#94A3B8' },
  dotConsulting: { backgroundColor: '#22C55E', borderColor: '#22C55E' },
  dotUser: { backgroundColor: '#3B82F6', borderColor: '#3B82F6' },
  dotText: { fontSize: 10, fontWeight: '800', color: '#64748B' },

  stationCard: {
    flex: 1,
    backgroundColor: 'white',
    marginLeft: 12,
    marginBottom: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  cardConsulting: { backgroundColor: '#F0FDF4', borderColor: '#22C55E' },
  cardUser: { backgroundColor: '#EFF6FF', borderColor: '#3B82F6', borderWidth: 2 },
  stationToken: { fontSize: 14, fontWeight: '800', color: '#1E293B' },
  stationStatus: { fontSize: 11, color: '#64748B', fontWeight: '600', marginTop: 2 },
  whiteText: { color: '#1E293B' },
  whiteTextSecondary: { color: '#64748B' },

  quickUpdateBox: {
    flex: 1,
    backgroundColor: 'white',
    borderRadius: 20,
    minHeight: 220,
    elevation: 3,
    shadowOpacity: 0.05,
    overflow: 'hidden',
  },
  updateHeader: { backgroundColor: '#0F172A', padding: 10, alignItems: 'center' },
  updateHeaderTitle: { color: 'white', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  updateContent: { padding: 12 },
  updateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  updateToken: { fontSize: 12, fontWeight: '800', color: '#1E293B' },
  updateStatus: { fontSize: 11, color: '#22C55E', fontWeight: '700', flex: 1, marginLeft: 8 },
  universalNote: { fontSize: 8, color: '#94A3B8', textAlign: 'center', marginTop: 10, fontStyle: 'italic' },
});

export default LiveTrackingScreen;
