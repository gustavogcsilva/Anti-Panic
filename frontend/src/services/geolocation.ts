export interface DeviceCoordinates {
  latitude: number;
  longitude: number;
  accuracy?: number;
}

export type GeolocationResult =
  | { ok: true; coords: DeviceCoordinates }
  | { ok: false; reason: 'unsupported' | 'denied' | 'timeout' | 'unavailable'; message: string };

export interface AddressSearchCandidate {
  displayName: string;
  latitude: number;
  longitude: number;
}

export function isGeolocationSupported(): boolean {
  return typeof navigator !== 'undefined' && 'geolocation' in navigator;
}

export function requestCurrentPosition(timeoutMs = 10000): Promise<GeolocationResult> {
  if (!isGeolocationSupported()) {
    return Promise.resolve({
      ok: false,
      reason: 'unsupported',
      message: 'Geolocalização não está disponível neste navegador. Você pode informar o local manualmente.',
    });
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          ok: true,
          coords: {
            latitude: Number(position.coords.latitude.toFixed(6)),
            longitude: Number(position.coords.longitude.toFixed(6)),
            accuracy: Number.isFinite(position.coords.accuracy)
              ? Math.round(position.coords.accuracy)
              : undefined,
          },
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          resolve({
            ok: false,
            reason: 'denied',
            message:
              'Permissão de localização recusada. Sem problemas — você pode confirmar suas atividades manualmente.',
          });
          return;
        }
        if (err.code === err.TIMEOUT) {
          resolve({
            ok: false,
            reason: 'timeout',
            message: 'Tempo esgotado ao obter o GPS. Tente novamente ou informe o endereço.',
          });
          return;
        }
        resolve({
          ok: false,
          reason: 'unavailable',
          message: 'Localização temporariamente indisponível no dispositivo.',
        });
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 60_000,
      }
    );
  });
}

export interface ReverseGeocodedPlace {
  placeName: string;
  placeCategory: string;
  addressLabel: string;
  isPoi: boolean;
}

const reverseGeocodeCache = new Map<string, ReverseGeocodedPlace | null>();

const POI_CATEGORY_MAP: Record<string, string> = {
  restaurant: 'RESTAURANTE',
  fast_food: 'RESTAURANTE',
  food_court: 'RESTAURANTE',
  cafe: 'CAFE',
  bakery: 'CAFE',
  bar: 'LAZER',
  pub: 'LAZER',
  park: 'PARQUE',
  garden: 'PARQUE',
  mall: 'SHOPPING',
  department_store: 'SHOPPING',
  supermarket: 'COMERCIO',
  clinic: 'CLINICA',
  hospital: 'CLINICA',
  doctors: 'CLINICA',
  pharmacy: 'CLINICA',
  fitness_centre: 'ACADEMIA',
  sports_centre: 'ACADEMIA',
  university: 'FACULDADE',
  college: 'FACULDADE',
  school: 'FACULDADE',
  cinema: 'LAZER',
  theatre: 'LAZER',
  library: 'ESTUDO',
};

/**
 * Reverse geocoding via Nominatim (OpenStreetMap) com cache local por ~100m
 * para identificar estabelecimentos próximos (restaurante, café, parque, shopping, clínica)
 * com fallback gracioso para o bairro ou rua.
 */
export async function reverseGeocodeNearbyPlace(
  latitude: number,
  longitude: number
): Promise<ReverseGeocodedPlace | null> {
  const cacheKey = `${latitude.toFixed(3)},${longitude.toFixed(3)}`;
  if (reverseGeocodeCache.has(cacheKey)) {
    return reverseGeocodeCache.get(cacheKey) ?? null;
  }

  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 5000);
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        String(latitude)
      )}&lon=${encodeURIComponent(String(longitude))}&zoom=18&addressdetails=1`,
      {
        headers: {
          Accept: 'application/json',
          'Accept-Language': 'pt-BR,pt;q=0.9',
        },
        signal: controller.signal,
      }
    );
    window.clearTimeout(timeoutId);

    if (!response.ok) {
      reverseGeocodeCache.set(cacheKey, null);
      return null;
    }

    const data = (await response.json()) as {
      name?: string;
      type?: string;
      category?: string;
      display_name?: string;
      address?: Record<string, string | undefined>;
    };

    const addr = data.address ?? {};
    const rawType = (data.type ?? '').toLowerCase();
    const mappedCategory = POI_CATEGORY_MAP[rawType];

    const poiName =
      data.name?.trim() ||
      addr.restaurant ||
      addr.cafe ||
      addr.bar ||
      addr.mall ||
      addr.clinic ||
      addr.hospital ||
      addr.park ||
      addr.amenity ||
      addr.shop ||
      addr.leisure ||
      '';

    const neighborhood =
      addr.suburb || addr.neighbourhood || addr.city_district || addr.quarter || '';
    const street = addr.road || addr.pedestrian || '';
    const city = addr.city || addr.town || addr.municipality || '';

    const addressParts = [street, neighborhood, city].filter(Boolean);
    const addressLabel = (
      addressParts.join(', ') ||
      data.display_name ||
      ''
    ).slice(0, 140);

    if (poiName) {
      const result: ReverseGeocodedPlace = {
        placeName: poiName.slice(0, 100),
        placeCategory: mappedCategory || (data.category === 'amenity' ? 'ESTABELECIMENTO' : 'OUTRO'),
        addressLabel,
        isPoi: true,
      };
      reverseGeocodeCache.set(cacheKey, result);
      return result;
    }

    const fallbackName = neighborhood
      ? `região de ${neighborhood}`
      : street || city || '';
    if (fallbackName) {
      const result: ReverseGeocodedPlace = {
        placeName: fallbackName.slice(0, 100),
        placeCategory: 'BAIRRO',
        addressLabel,
        isPoi: false,
      };
      reverseGeocodeCache.set(cacheKey, result);
      return result;
    }

    reverseGeocodeCache.set(cacheKey, null);
    return null;
  } catch {
    return null;
  }
}

export function watchDevicePosition(
  onCoords: (coords: DeviceCoordinates) => void,
  onError?: (reason: 'unsupported' | 'denied' | 'timeout' | 'unavailable') => void
): (() => void) | null {
  if (!isGeolocationSupported()) {
    onError?.('unsupported');
    return null;
  }

  const watchId = navigator.geolocation.watchPosition(
    (position) => {
      onCoords({
        latitude: Number(position.coords.latitude.toFixed(6)),
        longitude: Number(position.coords.longitude.toFixed(6)),
        accuracy: Number.isFinite(position.coords.accuracy)
          ? Math.round(position.coords.accuracy)
          : undefined,
      });
    },
    (err) => {
      if (err.code === err.PERMISSION_DENIED) onError?.('denied');
      else if (err.code === err.TIMEOUT) onError?.('timeout');
      else onError?.('unavailable');
    },
    {
      enableHighAccuracy: true,
      timeout: 12_000,
      maximumAge: 30_000,
    }
  );

  return () => {
    navigator.geolocation.clearWatch(watchId);
  };
}

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export async function requestBrowserNotificationPermission(): Promise<
  'granted' | 'denied' | 'default' | 'unsupported'
> {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export function showBrowserNotification(
  title: string,
  body: string,
  onClick?: () => void
): void {
  if (!isBrowserNotificationSupported()) return;
  if (Notification.permission !== 'granted') return;
  try {
    const notification = new Notification(title, {
      body,
      tag: 'respira-location-checkin',
    });
    notification.onclick = () => {
      window.focus();
      onClick?.();
      notification.close();
    };
  } catch {
    // Alguns navegadores móveis exigem ServiceWorkerRegistration.showNotification
  }
}

/**
 * Busca opcional de endereço via Nominatim (OpenStreetMap) para facilitar seleção de locais
 * como academia ou parque sem precisar digitar coordenadas manualmente.
 */
export async function searchAddressCoordinates(
  query: string
): Promise<AddressSearchCandidate[]> {
  const cleaned = query.trim();
  if (cleaned.length < 3) return [];

  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=4&q=${encodeURIComponent(
        cleaned
      )}`,
      {
        headers: {
          Accept: 'application/json',
        },
      }
    );
    if (!response.ok) return [];
    const data = (await response.json()) as Array<{
      display_name?: string;
      lat?: string;
      lon?: string;
    }>;

    return data
      .map((item) => ({
        displayName: (item.display_name ?? '').slice(0, 140),
        latitude: Number(item.lat),
        longitude: Number(item.lon),
      }))
      .filter(
        (item) =>
          Boolean(item.displayName) &&
          Number.isFinite(item.latitude) &&
          Number.isFinite(item.longitude)
      );
  } catch {
    return [];
  }
}
