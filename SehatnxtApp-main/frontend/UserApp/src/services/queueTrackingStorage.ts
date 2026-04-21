import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'queue_tracking_session';

export type QueueTrackingSession = {
  doctorId: string;
  queueDate: string;
  doctorName: string;
  clinicName?: string;
  myTokenNumber: number;
};

export async function saveQueueTrackingSession(s: QueueTrackingSession): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(s));
}

export async function loadQueueTrackingSession(): Promise<QueueTrackingSession | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as QueueTrackingSession;
    if (!parsed.doctorId || !parsed.queueDate || parsed.myTokenNumber == null) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function clearQueueTrackingSession(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}
