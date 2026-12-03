import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import {
  DELIVERY_HOURS,
  getWibTime,
  monitoringService,
  shiftDate,
  toWibDate,
  type MonitoringNotification,
} from '../services/monitoring.service';

// ─── Tipe ──────────────────────────────────────────────────────────────────
interface MonitoringContextType {
  notifications: MonitoringNotification[];
  unreadCount: number;
  isRead: (id: string) => boolean;
  markAllRead: () => void;
  /** Notifikasi yang sedang tampil sebagai pop-up (in-app top bar) */
  activeToast: MonitoringNotification | null;
  dismissToast: () => void;
  refresh: () => Promise<void>;
}

const MonitoringContext = createContext<MonitoringContextType | null>(null);

// ─── localStorage helpers ───────────────────────────────────────────────────
const readJson = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const writeJson = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage penuh / diblokir — notifikasi tetap jalan tanpa status baca
  }
};

/**
 * Slot pengiriman terakhir yang sudah lewat (08.00 atau 19.00 WIB).
 * Pop-up hanya muncul sekali per slot, meniru jadwal kirim di dokumen.
 * Jam dihitung dalam WIB, bukan jam perangkat.
 */
const currentDeliverySlot = (now = new Date()): string => {
  const today = toWibDate(now);
  const { hour } = getWibTime(now);
  const passed = DELIVERY_HOURS.filter((h) => hour >= h);
  if (passed.length > 0) {
    return `${today}-${passed[passed.length - 1]}`;
  }
  // Sebelum 08.00 WIB → masih termasuk slot 19.00 kemarin
  return `${shiftDate(today, -1)}-${DELIVERY_HOURS[DELIVERY_HOURS.length - 1]}`;
};

// ─── Provider ───────────────────────────────────────────────────────────────
export function MonitoringProvider({ children }: { children: ReactNode }) {
  const { user, isLoggedIn } = useAuth();
  const location = useLocation();

  const isPatient = isLoggedIn && user?.role?.toUpperCase() === 'USER';
  const readKey  = `nutrigrow:notif-read:${user?.id}`;
  const toastKey = `nutrigrow:notif-toast-slot:${user?.id}`;

  const [fetched, setFetched] = useState<MonitoringNotification[]>([]);
  const [readState, setReadState] = useState<{ key: string; ids: string[] }>({ key: '', ids: [] });
  const [activeToast, setActiveToast] = useState<MonitoringNotification | null>(null);
  const requestSeqRef = useRef(0);
  const lastAutoRefreshRef = useRef(0);

  // Non-pasien (admin / ahli gizi / belum login) tidak mendapat notifikasi monitoring
  const notifications = useMemo(() => (isPatient ? fetched : []), [isPatient, fetched]);

  // Status "sudah dibaca" dibaca dari localStorage milik user yang sedang login
  const readIds = useMemo(
    () => (readState.key === readKey ? readState.ids : readJson<string[]>(readKey, [])),
    [readState, readKey],
  );

  const refresh = useCallback(async () => {
    if (!isPatient) return;
    const seq = ++requestSeqRef.current;
    let list: MonitoringNotification[];
    try {
      list = await monitoringService.getNotifications();
    } catch {
      return; // gagal memuat → biarkan daftar sebelumnya
    }
    if (seq !== requestSeqRef.current) return;

    lastAutoRefreshRef.current = Date.now();
    setFetched(list);

    // Pop-up: satu notifikasi prioritas tertinggi, sekali per slot pengiriman
    const slot = currentDeliverySlot();
    if (list.length > 0 && readJson<string | null>(toastKey, null) !== slot) {
      writeJson(toastKey, slot);
      setActiveToast(list[0]);
    }
  }, [isPatient, toastKey]);

  // Muat ulang saat pindah halaman (mis. setelah user mencatat data) dan saat tab kembali aktif
  useEffect(() => {
    void Promise.resolve().then(() => refresh());
  }, [refresh, location.pathname]);

  useEffect(() => {
    const onFocus = () => {
      if (Date.now() - lastAutoRefreshRef.current >= 15000) {
        void refresh();
      }
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh]);

  // Notifikasi yang sudah tidak berlaku (data sudah dicatat) ikut hilang dari pop-up
  const visibleToast = activeToast && notifications.some((n) => n.id === activeToast.id) ? activeToast : null;

  const isRead = useCallback((id: string) => readIds.includes(id), [readIds]);

  // Hanya id notifikasi yang masih aktif yang disimpan, supaya data di localStorage
  // tidak terus bertambah. Notifikasi yang sudah tidak aktif tidak perlu status baca lagi.
  const markAllRead = useCallback(() => {
    const ids = notifications.map((n) => n.id);
    setReadState({ key: readKey, ids });
    writeJson(readKey, ids);
  }, [notifications, readKey]);

  const value = useMemo<MonitoringContextType>(() => ({
    notifications,
    unreadCount: notifications.filter((n) => !readIds.includes(n.id)).length,
    isRead,
    markAllRead,
    activeToast: visibleToast,
    dismissToast: () => setActiveToast(null),
    refresh,
  }), [notifications, readIds, isRead, markAllRead, visibleToast, refresh]);

  return <MonitoringContext.Provider value={value}>{children}</MonitoringContext.Provider>;
}

export function useMonitoring() {
  const ctx = useContext(MonitoringContext);
  if (!ctx) throw new Error('useMonitoring harus dipakai di dalam MonitoringProvider');
  return ctx;
}
