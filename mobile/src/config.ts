/**
 * Device configuration persisted in AsyncStorage (NOT the offline data — that
 * lives in SQLite). Holds the backend URL, the reporter identity, the last sync
 * time, and the chosen language.
 *
 * No secrets are stored here or shipped in the bundle. The backend URL is a
 * plain endpoint; any API keys live server-side (see backend / step 8).
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { uuid } from './util';

const KEYS = {
  backendUrl: 'jr.backendUrl',
  reporterId: 'jr.reporterId',
  lastSyncAt: 'jr.lastSyncAt',
  language: 'jr.language',
  district: 'jr.district',
} as const;

// Android emulator reaches the host machine at 10.0.2.2; change in Settings for
// a physical device (use the machine's LAN IP).
export const DEFAULT_BACKEND_URL = 'http://10.0.2.2:8080';

export interface DeviceConfig {
  backendUrl: string;
  reporterId: string;
  lastSyncAt?: string;
  language: string;
  district: string;
}

export async function loadConfig(): Promise<DeviceConfig> {
  const [backendUrl, reporterId, lastSyncAt, language, district] = await Promise.all([
    AsyncStorage.getItem(KEYS.backendUrl),
    AsyncStorage.getItem(KEYS.reporterId),
    AsyncStorage.getItem(KEYS.lastSyncAt),
    AsyncStorage.getItem(KEYS.language),
    AsyncStorage.getItem(KEYS.district),
  ]);

  // Generate a stable reporter id on first launch.
  let rid = reporterId;
  if (!rid) {
    rid = `asha-${uuid().slice(0, 8)}`;
    await AsyncStorage.setItem(KEYS.reporterId, rid);
  }

  return {
    backendUrl: backendUrl ?? DEFAULT_BACKEND_URL,
    reporterId: rid,
    lastSyncAt: lastSyncAt ?? undefined,
    language: language ?? 'en',
    district: district ?? '',
  };
}

export async function setBackendUrl(url: string): Promise<void> {
  await AsyncStorage.setItem(KEYS.backendUrl, url);
}
export async function setLanguagePref(lang: string): Promise<void> {
  await AsyncStorage.setItem(KEYS.language, lang);
}
export async function setDistrict(d: string): Promise<void> {
  await AsyncStorage.setItem(KEYS.district, d);
}
export async function setLastSyncAt(iso: string): Promise<void> {
  await AsyncStorage.setItem(KEYS.lastSyncAt, iso);
}
