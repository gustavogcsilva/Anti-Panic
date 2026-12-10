import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from './AuthContext';
import { api } from '../services/api';
import {
  isGeolocationSupported,
  requestCurrentPosition,
  reverseGeocodeNearbyPlace,
  showBrowserNotification,
  watchDevicePosition,
  type DeviceCoordinates,
} from '../services/geolocation';
import {
  evaluateRetroactiveVisits,
  markRetroactiveVisitHandled,
  saveGpsCheckpoint,
  type RetroactiveLocationVisit,
} from '../services/locationCheckpoints';
import type { InAppLocationPrompt, SavedLocation } from '../types';
import type { RouteWaypoint } from '../utils/nativeMaps';

interface LocationSyncResult {
  ok: boolean;
  message: string;
  prompt: InAppLocationPrompt | null;
}

interface LocationCheckinContextValue {
  bannerPrompt: InAppLocationPrompt | null;
  modalPrompt: InAppLocationPrompt | null;
  isSyncingLocation: boolean;
  trailPoints: RouteWaypoint[];
  retroactiveVisits: RetroactiveLocationVisit[];
  openModalForPrompt: (prompt?: InAppLocationPrompt | null) => void;
  dismissBanner: () => void;
  closeModal: () => void;
  clearPromptAfterSubmit: () => void;
  syncNow: () => Promise<LocationSyncResult>;
  confirmRetroactiveVisit: (visit: RetroactiveLocationVisit) => Promise<void>;
  dismissRetroactiveVisit: (visit: RetroactiveLocationVisit) => void;
  processCoordinates: (
    coords: DeviceCoordinates,
    options?: {
      force?: boolean;
      placeHint?: string;
      placeCategory?: string;
      addressLabel?: string;
      cooldownMinutes?: number;
    }
  ) => Promise<InAppLocationPrompt | null>;
}

const LocationCheckinContext = createContext<LocationCheckinContextValue | null>(null);

const EARTH_RADIUS_M = 6_371_000;
const MIN_MOVEMENT_METERS = 20;
const MIN_TRAIL_STEP_METERS = 35;
const MAX_TRAIL_POINTS = 60;
const PING_THROTTLE_MS = 10_000;
const ROUTINE_SYNC_THROTTLE_MS = 5 * 60 * 1000;

function getTrailStorageKey(userId: string): string {
  const now = new Date();
  const dateKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  return `respira_route_trail_${userId}_${dateKey}`;
}

function loadTrailFromStorage(userId: string): RouteWaypoint[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getTrailStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-MAX_TRAIL_POINTS) : [];
  } catch {
    return [];
  }
}

function saveTrailToStorage(userId: string, points: RouteWaypoint[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      getTrailStorageKey(userId),
      JSON.stringify(points.slice(-MAX_TRAIL_POINTS))
    );
  } catch {
    // Ignora cota de localStorage
  }
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function isInsideAnySavedLocation(
  lat: number,
  lng: number,
  locations: SavedLocation[]
): boolean {
  return locations.some(
    (loc) => haversineMeters(lat, lng, loc.latitude, loc.longitude) <= loc.radiusMeters
  );
}

declare global {
  interface Window {
    __respiraSimulateLocation?: (
      latitude: number,
      longitude: number,
      placeHint?: string,
      placeCategory?: string
    ) => Promise<InAppLocationPrompt | null>;
  }
}

export function LocationCheckinProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, user } = useAuth();
  const [bannerPrompt, setBannerPrompt] = useState<InAppLocationPrompt | null>(null);
  const [modalPrompt, setModalPrompt] = useState<InAppLocationPrompt | null>(null);
  const [isSyncingLocation, setIsSyncingLocation] = useState(false);
  const [trailPoints, setTrailPoints] = useState<RouteWaypoint[]>([]);
  const [retroactiveVisits, setRetroactiveVisits] = useState<RetroactiveLocationVisit[]>([]);

  const lastPingCoordsRef = useRef<DeviceCoordinates | null>(null);
  const lastPingAtRef = useRef<number>(0);
  const lastRoutineSyncAtRef = useRef<number>(0);
  const isProcessingRef = useRef<boolean>(false);

  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      setTrailPoints([]);
      return;
    }
    setTrailPoints(loadTrailFromStorage(user.id));
  }, [isAuthenticated, user?.id]);

  const appendTrailPoint = useCallback(
    (point: RouteWaypoint) => {
      if (!user?.id) return;
      setTrailPoints((prev) => {
        const last = prev[prev.length - 1];
        if (
          last &&
          haversineMeters(last.latitude, last.longitude, point.latitude, point.longitude) <
            MIN_TRAIL_STEP_METERS
        ) {
          return prev;
        }
        const next = [...prev, point].slice(-MAX_TRAIL_POINTS);
        saveTrailToStorage(user.id, next);
        return next;
      });
    },
    [user?.id]
  );

  const confirmRetroactiveVisit = useCallback(async (visit: RetroactiveLocationVisit) => {
    try {
      const result = await api.syncNeuralProgress({
        referenceTime: visit.detectedAt,
        completedActivity: {
          activity: visit.activityName,
          locationId: visit.locationId,
          confirmedBy: 'geofence',
        },
      });
      markRetroactiveVisitHandled(visit.locationId, 'confirmed');
      setRetroactiveVisits((prev) => prev.filter((item) => item.id !== visit.id));
      const focusNodeId = result.activatedNodes[0]?.id;
      window.dispatchEvent(
        new CustomEvent('respira:neural-updated', {
          detail: focusNodeId ? { focusNodeId } : {},
        })
      );
    } catch {
      // Mantém disponível para tentar novamente
    }
  }, []);

  const dismissRetroactiveVisit = useCallback((visit: RetroactiveLocationVisit) => {
    markRetroactiveVisitHandled(visit.locationId, 'dismissed');
    setRetroactiveVisits((prev) => prev.filter((item) => item.id !== visit.id));
  }, []);

  const openModalForPrompt = useCallback(
    (prompt?: InAppLocationPrompt | null) => {
      const target = prompt ?? bannerPrompt;
      if (target) {
        setModalPrompt(target);
      }
    },
    [bannerPrompt]
  );

  const dismissBanner = useCallback(() => {
    setBannerPrompt(null);
  }, []);

  const closeModal = useCallback(() => {
    setModalPrompt(null);
  }, []);

  const clearPromptAfterSubmit = useCallback(() => {
    setModalPrompt(null);
    setBannerPrompt(null);
  }, []);

  const processCoordinates = useCallback(
    async (
      coords: DeviceCoordinates,
      options: {
        force?: boolean;
        placeHint?: string;
        placeCategory?: string;
        addressLabel?: string;
        cooldownMinutes?: number;
      } = {}
    ): Promise<InAppLocationPrompt | null> => {
      if (!isAuthenticated || !user?.profile?.locationPermissionEnabled) {
        return null;
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return null;
      }
      if (isProcessingRef.current && !options.force) {
        return null;
      }

      const now = Date.now();
      const prev = lastPingCoordsRef.current;
      if (!options.force && prev) {
        const movedMeters = haversineMeters(
          prev.latitude,
          prev.longitude,
          coords.latitude,
          coords.longitude
        );
        if (movedMeters < MIN_MOVEMENT_METERS && now - lastPingAtRef.current < PING_THROTTLE_MS) {
          return null;
        }
      }

      isProcessingRef.current = true;
      lastPingCoordsRef.current = coords;
      lastPingAtRef.current = now;

      // Salva checkpoint local de GPS para detecção retroativa ao reabrir o app na hospedagem gratuita
      const checkpointTs = new Date(now).toISOString();
      saveGpsCheckpoint({
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy: coords.accuracy,
        timestamp: checkpointTs,
      });

      const savedLocationsForCheck = user.profile.savedLocations ?? [];
      if (savedLocationsForCheck.length > 0) {
        setRetroactiveVisits(evaluateRetroactiveVisits(savedLocationsForCheck));
      }

      try {
        const savedLocations = user.profile.savedLocations ?? [];
        const insideSaved = isInsideAnySavedLocation(
          coords.latitude,
          coords.longitude,
          savedLocations
        );

        let detectedPlaceName = options.placeHint?.trim() || undefined;
        let detectedPlaceCategory = options.placeCategory?.trim() || undefined;
        let detectedAddressLabel = options.addressLabel?.trim() || undefined;

        // Se está fora dos locais cadastrados e não houve hint manual, tenta reverse geocoding (Nominatim)
        if (!insideSaved && !detectedPlaceName) {
          const nearby = await reverseGeocodeNearbyPlace(coords.latitude, coords.longitude);
          if (nearby) {
            detectedPlaceName = nearby.placeName;
            detectedPlaceCategory = nearby.placeCategory;
            detectedAddressLabel = nearby.addressLabel || undefined;
          }
        }

        // Registra ponto sequencial da trilha ativa no PWA
        appendTrailPoint({
          latitude: coords.latitude,
          longitude: coords.longitude,
          label: detectedPlaceName ?? detectedAddressLabel ?? null,
          timestamp: new Date().toISOString(),
        });

        const result = await api.sendLocationPing({
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy: coords.accuracy,
          timestamp: new Date().toISOString(),
          ...(detectedPlaceName ? { detectedPlaceName } : {}),
          ...(detectedPlaceCategory ? { detectedPlaceCategory } : {}),
          ...(detectedAddressLabel ? { detectedAddressLabel } : {}),
          ...(options.cooldownMinutes ? { cooldownMinutes: options.cooldownMinutes } : {}),
        });

        if (result.inAppPrompt) {
          const prompt = result.inAppPrompt;
          setBannerPrompt(prompt);

          showBrowserNotification(prompt.title, prompt.question, () => {
            setModalPrompt(prompt);
          });

          if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
            setModalPrompt(prompt);
          }

          window.dispatchEvent(new Event('respira:neural-updated'));
          return prompt;
        }

        if (result.createdNodes && result.createdNodes.length > 0) {
          window.dispatchEvent(new Event('respira:neural-updated'));
        }

        return null;
      } catch {
        return null;
      } finally {
        isProcessingRef.current = false;
      }
    },
    [isAuthenticated, user?.profile, appendTrailPoint]
  );

  const syncNow = useCallback(async (): Promise<LocationSyncResult> => {
    if (!isAuthenticated) {
      return { ok: false, message: 'Faça login para sincronizar.', prompt: null };
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return {
        ok: false,
        message: 'Sem internet no momento. A sincronização ocorrerá ao reconectar.',
        prompt: null,
      };
    }

    setIsSyncingLocation(true);
    try {
      let prompt: InAppLocationPrompt | null = null;
      let locationNote = '';

      if (isGeolocationSupported()) {
        const pos = await requestCurrentPosition(8000);
        if (pos.ok) {
          prompt = await processCoordinates(pos.coords, {
            force: true,
            cooldownMinutes: 1,
          });
          locationNote = prompt
            ? `Local detectado (${prompt.locationName})!`
            : 'Localização atual verificada.';
        } else {
          locationNote = pos.message;
        }
      }

      await api.syncNeuralProgress({
        referenceTime: new Date().toISOString(),
        checkMissed: true,
      });

      window.dispatchEvent(new Event('respira:neural-updated'));
      window.dispatchEvent(new Event('respira:routines-updated'));

      return {
        ok: true,
        message: locationNote
          ? `Sincronização concluída! ${locationNote}`
          : 'Rede Neural 3D e linha do tempo sincronizadas com sucesso!',
        prompt,
      };
    } catch {
      return {
        ok: false,
        message: 'Não foi possível sincronizar agora. Tente novamente em instantes.',
        prompt: null,
      };
    } finally {
      setIsSyncingLocation(false);
    }
  }, [isAuthenticated, processCoordinates]);

  // Expõe helper limpo para simulação em testes ou DevTools console
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.__respiraSimulateLocation = (
      latitude: number,
      longitude: number,
      placeHint?: string,
      placeCategory?: string
    ) =>
      processCoordinates(
        { latitude, longitude, accuracy: 15 },
        { force: true, placeHint, placeCategory }
      );

    const handleCustomEvent = (event: Event) => {
      const custom = event as CustomEvent<{
        latitude: number;
        longitude: number;
        placeHint?: string;
        placeCategory?: string;
      }>;
      if (
        custom.detail &&
        typeof custom.detail.latitude === 'number' &&
        typeof custom.detail.longitude === 'number'
      ) {
        void processCoordinates(
          { latitude: custom.detail.latitude, longitude: custom.detail.longitude, accuracy: 15 },
          {
            force: true,
            placeHint: custom.detail.placeHint,
            placeCategory: custom.detail.placeCategory,
          }
        );
      }
    };

    window.addEventListener('respira:simulate-location', handleCustomEvent);
    return () => {
      delete window.__respiraSimulateLocation;
      window.removeEventListener('respira:simulate-location', handleCustomEvent);
    };
  }, [processCoordinates]);

  // Monitoramento contínuo (watchPosition + sync de rotina + visibilitychange)
  useEffect(() => {
    if (!isAuthenticated || !user?.profile?.onboardingCompleted) {
      setBannerPrompt(null);
      setModalPrompt(null);
      return;
    }

    const syncRoutineProgress = async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      const now = Date.now();
      if (now - lastRoutineSyncAtRef.current < ROUTINE_SYNC_THROTTLE_MS) return;
      lastRoutineSyncAtRef.current = now;
      try {
        await api.syncNeuralProgress({
          referenceTime: new Date().toISOString(),
          checkMissed: false,
        });
      } catch {
        // Silencioso
      }
    };

    void syncRoutineProgress();

    const locationEnabled = Boolean(user.profile.locationPermissionEnabled);
    const savedLocations = user.profile.savedLocations ?? [];

    // Ao abrir o app, avalia imediatamente checkpoints de GPS salvos contra locais cadastrados (ex: Academia)
    if (savedLocations.length > 0) {
      setRetroactiveVisits(evaluateRetroactiveVisits(savedLocations));
    }

    if (!locationEnabled || !isGeolocationSupported()) {
      return;
    }

    // Ping inicial imediato
    void requestCurrentPosition(8000).then((res) => {
      if (res.ok) {
        void processCoordinates(res.coords);
      }
    });

    // Watch contínuo de mudança de coordenadas (compatível com GPS real e Chrome DevTools Sensors)
    const stopWatch = watchDevicePosition((coords) => {
      void processCoordinates(coords);
    });

    // Polling periódico de segurança (2 minutos) caso o navegador pause o watch
    const pollInterval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      void requestCurrentPosition(8000).then((res) => {
        if (res.ok) {
          void processCoordinates(res.coords);
        }
      });
    }, 120_000);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void syncRoutineProgress();
        void requestCurrentPosition(8000).then((res) => {
          if (res.ok) {
            void processCoordinates(res.coords);
          }
        });
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      stopWatch?.();
      window.clearInterval(pollInterval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [isAuthenticated, user?.profile, processCoordinates]);

  return (
    <LocationCheckinContext.Provider
      value={{
        bannerPrompt,
        modalPrompt,
        isSyncingLocation,
        trailPoints,
        retroactiveVisits,
        openModalForPrompt,
        dismissBanner,
        closeModal,
        clearPromptAfterSubmit,
        syncNow,
        confirmRetroactiveVisit,
        dismissRetroactiveVisit,
        processCoordinates,
      }}
    >
      {children}
    </LocationCheckinContext.Provider>
  );
}

export function useOptionalLocationCheckin(): LocationCheckinContextValue | null {
  return useContext(LocationCheckinContext);
}

export function useLocationCheckin(): LocationCheckinContextValue {
  const ctx = useContext(LocationCheckinContext);
  if (!ctx) {
    throw new Error('useLocationCheckin deve ser usado dentro de LocationCheckinProvider.');
  }
  return ctx;
}
