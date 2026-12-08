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
