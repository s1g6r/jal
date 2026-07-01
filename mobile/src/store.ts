/**
 * Global app state (Zustand). Holds device config + derived counts and drives
 * sync. UI screens read from here and call these actions.
 */

import { create } from 'zustand';
import { initDb } from './db';
import { pendingCount, alertRepo } from './repo';
import { runSync } from './sync';
import {
  loadConfig,
  setBackendUrl as persistBackendUrl,
  setLanguagePref,
  setDistrict as persistDistrict,
  setLastSyncAt,
} from './config';
import i18n from './i18n';

interface AppState {
  ready: boolean;
  backendUrl: string;
  reporterId: string;
  district: string;
  language: string;
  lastSyncAt?: string;

  pending: number;
  unreadAlerts: number;
  syncing: boolean;
  lastMessage?: string;

  init: () => Promise<void>;
  refreshCounts: () => void;
  sync: () => Promise<void>;
  setLanguage: (lang: string) => Promise<void>;
  setBackendUrl: (url: string) => Promise<void>;
  setDistrict: (d: string) => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  ready: false,
  backendUrl: '',
  reporterId: '',
  district: '',
  language: 'en',
  pending: 0,
  unreadAlerts: 0,
  syncing: false,

  init: async () => {
    initDb();
    const cfg = await loadConfig();
    await i18n.changeLanguage(cfg.language);
    set({
      ready: true,
      backendUrl: cfg.backendUrl,
      reporterId: cfg.reporterId,
      district: cfg.district,
      language: cfg.language,
      lastSyncAt: cfg.lastSyncAt,
      pending: pendingCount(),
      unreadAlerts: alertRepo.unreadCount(),
    });
  },

  refreshCounts: () => {
    set({ pending: pendingCount(), unreadAlerts: alertRepo.unreadCount() });
  },

  sync: async () => {
    const { backendUrl, reporterId, lastSyncAt, syncing } = get();
    if (syncing) return;
    set({ syncing: true, lastMessage: undefined });
    try {
      const r = await runSync(backendUrl, reporterId, lastSyncAt);
      const when = new Date().toISOString();
      await setLastSyncAt(when);
      set({
        syncing: false,
        lastSyncAt: when,
        pending: pendingCount(),
        unreadAlerts: alertRepo.unreadCount(),
        lastMessage: `Synced ${r.pushedCases + r.pushedWater} report(s); ${r.alerts} alert(s).`,
      });
    } catch (err) {
      set({ syncing: false, lastMessage: `Offline / sync failed: ${(err as Error).message}` });
    }
  },

  setLanguage: async (lang) => {
    await setLanguagePref(lang);
    await i18n.changeLanguage(lang);
    set({ language: lang });
  },
  setBackendUrl: async (url) => {
    await persistBackendUrl(url);
    set({ backendUrl: url });
  },
  setDistrict: async (d) => {
    await persistDistrict(d);
    set({ district: d });
  },
}));
