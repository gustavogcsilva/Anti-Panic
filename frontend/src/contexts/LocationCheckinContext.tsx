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
import type { InAppLocationPrompt, SavedLocation } from '../types';

interface LocationCheckinContextValue {
  bannerPrompt: InAppLocationPrompt | null;
  modalPrompt: InAppLocationPrompt | null;
  openModalForPrompt: (prompt?: InAppLocationPrompt | null) => void;
  dismissBanner: () => void;
  closeModal: () => void;
  clearPromptAfterSubmit: () => void;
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
const MIN_MOVEMENT_METERS = 35;
const PING_THROTTLE_MS = 45_000;
const ROUTINE_SYNC_THROTTLE_MS = 5 * 60 * 1000;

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

  const lastPingCoordsRef = useRef<DeviceCoordinates | null>(null);
  const lastPingAtRef = useRef<number>(0);
  const lastRoutineSyncAtRef = useRef<number>(0);
  const isProcessingRef = useRef<boolean>(false);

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
            setModalPrompt((current) => current ?? prompt);
          }

          return prompt;
        }

        return null;
      } catch {
        return null;
      } finally {
        isProcessingRef.current = false;
      }
    },
    [isAuthenticated, user?.profile]
  );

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
        openModalForPrompt,
        dismissBanner,
        closeModal,
        clearPromptAfterSubmit,
        processCoordinates,
      }}
    >
      {children}
    </LocationCheckinContext.Provider>
  );
}

export function useLocationCheckin(): LocationCheckinContextValue {
  const ctx = useContext(LocationCheckinContext);
  if (!ctx) {
    throw new Error('useLocationCheckin deve ser usado dentro de LocationCheckinProvider.');
  }
  return ctx;
}
