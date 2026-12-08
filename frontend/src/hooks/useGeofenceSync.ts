import { useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import { isGeolocationSupported, requestCurrentPosition } from '../services/geolocation';

const SYNC_THROTTLE_MS = 5 * 60 * 1000; // 5 minutos

/**
 * Executa de forma silenciosa e controlada:
 * 1. Ping de geofence (quando o usuário habilitou localização e possui locais salvos);
 * 2. Autocompletar progressivo das atividades agendadas do dia conforme o horário avança.
 */
export function useGeofenceSync(): void {
  const { isAuthenticated, user } = useAuth();
  const lastSyncRef = useRef<number>(0);

  useEffect(() => {
    if (!isAuthenticated || !user?.profile?.onboardingCompleted) {
      return;
    }

    const runSync = async () => {
      if (!navigator.onLine) return;
      const now = Date.now();
      if (now - lastSyncRef.current < SYNC_THROTTLE_MS) return;
      lastSyncRef.current = now;

      const profile = user.profile;
      const hasLocations = Boolean(
        profile?.locationPermissionEnabled &&
          profile.savedLocations &&
          profile.savedLocations.length > 0
      );

      // 1. Verificação de proximidade (Geofence) quando permitido
      if (hasLocations && isGeolocationSupported()) {
        const pos = await requestCurrentPosition(8000);
        if (pos.ok) {
          try {
            await api.sendLocationPing({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracy: pos.coords.accuracy,
              timestamp: new Date().toISOString(),
            });
          } catch {
            // Falha silenciosa para nunca atrapalhar a UX do app
          }
        }
      }

      // 2. Autocompletar progressivo de atividades cujo horário/turno já passou hoje
      if (profile?.scheduledActivities && profile.scheduledActivities.length > 0) {
        try {
          await api.autocompleteRoutine({
            referenceTime: new Date().toISOString(),
          });
        } catch {
          // Falha silenciosa
        }
      }
    };

    void runSync();

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void runSync();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [isAuthenticated, user?.profile]);
}
