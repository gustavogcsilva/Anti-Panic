import crypto from 'crypto';
import { sanitizePlainText } from './sanitize';

export type LocationCategory = 'RESIDENCIA' | 'TRABALHO' | 'FACULDADE' | 'ACADEMIA' | 'OUTRO';

export interface SavedLocation {
  id: string;
  category: LocationCategory;
  name: string;
  activity?: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  addressLabel?: string;
}

export type PresenceZone =
  | 'RESIDENCIA'
  | 'TRABALHO'
  | 'FACULDADE'
  | 'ACADEMIA'
  | 'EXTERNAL'
  | 'UNKNOWN';

export interface UserPresenceState {
  lastZone: PresenceZone;
  leftHomeAt: string | null;
  lastExternalLabel: string | null;
  lastExternalCategory: string | null;
  lastExternalCoords: string | null;
  lastArrivalHomeAt: string | null;
  lastProactiveWhatsappAt: string | null;
  pendingCheckinScheduledFor: string | null;
  lastProactiveMessagePreview: string | null;
  lastInAppPromptAt: string | null;
  lastInAppPromptKey: string | null;
  promptCooldowns: Record<string, string>;
}

const VALID_CATEGORIES: ReadonlySet<LocationCategory> = new Set([
  'RESIDENCIA',
  'TRABALHO',
  'FACULDADE',
  'ACADEMIA',
  'OUTRO',
]);

const VALID_ZONES: ReadonlySet<PresenceZone> = new Set([
  'RESIDENCIA',
  'TRABALHO',
  'FACULDADE',
  'ACADEMIA',
  'EXTERNAL',
  'UNKNOWN',
]);

const EARTH_RADIUS_METERS = 6_371_000;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Calcula a distância geodésica entre duas coordenadas (em metros) usando a fórmula de Haversine.
 */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c);
}

export function isWithinGeofence(
  userLat: number,
  userLng: number,
  location: Pick<SavedLocation, 'latitude' | 'longitude' | 'radiusMeters'>
): { inside: boolean; distanceMeters: number } {
  const distanceMeters = calculateDistanceMeters(
    userLat,
    userLng,
    location.latitude,
    location.longitude
  );
  return {
    inside: distanceMeters <= location.radiusMeters,
    distanceMeters,
  };
}

/**
 * Arredonda coordenadas a 2 casas decimais (~1.1 km) para exibição segura e privada na rede neural,
 * sem expor coordenadas exatas desnecessariamente na interface.
 */
export function formatApproxCoords(latitude: number, longitude: number): string {
  return `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`;
}

export function normalizePresenceState(raw: unknown): UserPresenceState {
  if (!raw || typeof raw !== 'object') {
    return {
      lastZone: 'UNKNOWN',
      leftHomeAt: null,
      lastExternalLabel: null,
      lastExternalCategory: null,
      lastExternalCoords: null,
      lastArrivalHomeAt: null,
      lastProactiveWhatsappAt: null,
      pendingCheckinScheduledFor: null,
      lastProactiveMessagePreview: null,
      lastInAppPromptAt: null,
      lastInAppPromptKey: null,
      promptCooldowns: {},
    };
  }

  const record = raw as Record<string, unknown>;
  const zoneRaw =
    typeof record.lastZone === 'string' ? record.lastZone.trim().toUpperCase() : '';
  const lastZone: PresenceZone = VALID_ZONES.has(zoneRaw as PresenceZone)
    ? (zoneRaw as PresenceZone)
    : 'UNKNOWN';

  const asIsoOrNull = (val: unknown): string | null =>
    typeof val === 'string' && !Number.isNaN(new Date(val).getTime()) ? val : null;

  const promptCooldowns: Record<string, string> = {};
  if (record.promptCooldowns && typeof record.promptCooldowns === 'object') {
    const entries = Object.entries(record.promptCooldowns as Record<string, unknown>).slice(0, 40);
    for (const [k, v] of entries) {
      const cleanKey = sanitizePlainText(k, 80).toLowerCase();
      const iso = asIsoOrNull(v);
      if (cleanKey && iso) {
        promptCooldowns[cleanKey] = iso;
      }
    }
  }

  return {
    lastZone,
    leftHomeAt: asIsoOrNull(record.leftHomeAt),
    lastExternalLabel:
      typeof record.lastExternalLabel === 'string'
        ? sanitizePlainText(record.lastExternalLabel, 140) || null
        : null,
    lastExternalCategory:
      typeof record.lastExternalCategory === 'string'
        ? sanitizePlainText(record.lastExternalCategory, 60) || null
        : null,
    lastExternalCoords:
      typeof record.lastExternalCoords === 'string'
        ? sanitizePlainText(record.lastExternalCoords, 64) || null
        : null,
    lastArrivalHomeAt: asIsoOrNull(record.lastArrivalHomeAt),
    lastProactiveWhatsappAt: asIsoOrNull(record.lastProactiveWhatsappAt),
    pendingCheckinScheduledFor: asIsoOrNull(record.pendingCheckinScheduledFor),
    lastProactiveMessagePreview:
      typeof record.lastProactiveMessagePreview === 'string'
        ? sanitizePlainText(record.lastProactiveMessagePreview, 360) || null
        : null,
    lastInAppPromptAt: asIsoOrNull(record.lastInAppPromptAt),
    lastInAppPromptKey:
      typeof record.lastInAppPromptKey === 'string'
        ? sanitizePlainText(record.lastInAppPromptKey, 80) || null
        : null,
    promptCooldowns,
  };
}

export function buildPromptLocationKey(triggerType: string, locationName: string): string {
  const base = sanitizePlainText(`${triggerType}:${locationName}`, 80)
    .toLowerCase()
    .replace(/\s+/g, '_');
  return base || 'unknown_location';
}

export function isPromptInCooldown(
  cooldowns: Record<string, string> | undefined,
  locationKey: string,
  referenceDate: Date = new Date(),
  cooldownMinutes = 90
): boolean {
  if (!cooldowns) return false;
  const lastIso = cooldowns[locationKey.toLowerCase()];
  if (!lastIso) return false;
  const lastTime = new Date(lastIso).getTime();
  if (Number.isNaN(lastTime)) return false;
  return referenceDate.getTime() - lastTime < cooldownMinutes * 60 * 1000;
}

export function recordPromptCooldown(
  cooldowns: Record<string, string> | undefined,
  locationKey: string,
  referenceDate: Date = new Date()
): Record<string, string> {
  const next: Record<string, string> = {};
  const cutoffMs = referenceDate.getTime() - 24 * 60 * 60 * 1000;
  if (cooldowns) {
    for (const [k, v] of Object.entries(cooldowns)) {
      const ts = new Date(v).getTime();
      if (!Number.isNaN(ts) && ts >= cutoffMs) {
        next[k] = v;
      }
    }
  }
  next[locationKey.toLowerCase()] = referenceDate.toISOString();
  return next;
}

export type InAppPromptTriggerType =
  | 'RETURN_HOME_FROM_WORK'
  | 'RETURN_HOME_FROM_OUTING'
  | 'LEFT_SAVED_LOCATION'
  | 'POI_VISIT'
  | 'SAVED_LOCATION';

export function buildContextualLocationQuestion(params: {
  triggerType: InAppPromptTriggerType;
  locationName: string;
  locationCategory?: string | null;
}): { title: string; question: string } {
  const cleanName = sanitizePlainText(params.locationName, 100) || 'esse local';
  const cat = (params.locationCategory ?? '').toUpperCase();

  if (params.triggerType === 'LEFT_SAVED_LOCATION') {
    if (cat === 'RESIDENCIA') {
      return {
        title: `Saída de ${cleanName}`,
        question: `Vi que você saiu de ${cleanName}. Como você está se sentindo neste início de deslocamento?`,
      };
    }
    if (cat === 'TRABALHO') {
      return {
        title: `Saída de ${cleanName}`,
        question: `Vi que você saiu de ${cleanName}. Como foi o seu período lá e como está sua mente agora?`,
      };
    }
    return {
      title: `Saída de ${cleanName}`,
      question: `Vi que você saiu de ${cleanName}. Quer registrar como foi esse momento?`,
    };
  }

  if (params.triggerType === 'RETURN_HOME_FROM_WORK') {
    return {
      title: 'Chegada em casa após o trabalho',
      question: `Vi que você saiu de ${cleanName} e chegou em casa. Como foi o seu dia no trabalho?`,
    };
  }

  if (params.triggerType === 'RETURN_HOME_FROM_OUTING') {
    if (cat === 'FACULDADE') {
      return {
        title: 'Chegada em casa após os estudos',
        question: `Vi que você saiu de ${cleanName} e chegou em casa. Como foi na faculdade/curso hoje?`,
      };
    }
    if (cat === 'ACADEMIA') {
      return {
        title: 'Chegada em casa após o treino',
        question: `Vi que você voltou de ${cleanName} para casa. Como você se sentiu depois do treino?`,
      };
    }
    return {
      title: 'Chegada em casa',
      question: `Vi que você estava em ${cleanName} e chegou em casa. Quer me contar como foi?`,
    };
  }

  if (params.triggerType === 'SAVED_LOCATION') {
    if (cat === 'TRABALHO') {
      return {
        title: `Chegada em ${cleanName}`,
        question: `Vi que você chegou em ${cleanName}. Como você está se sentindo ao iniciar esse momento?`,
      };
    }
    if (cat === 'ACADEMIA') {
      return {
        title: `Check-in em ${cleanName}`,
        question: `Vi que você esteve em ${cleanName}. Como foi o treino e como você está se sentindo?`,
      };
    }
    if (cat === 'FACULDADE') {
      return {
        title: `Check-in em ${cleanName}`,
        question: `Vi que você esteve em ${cleanName}. Como estão sendo as aulas/estudos hoje?`,
      };
    }
    return {
      title: `Check-in em ${cleanName}`,
      question: `Vi que você esteve em ${cleanName}. Quer me contar como foi esse momento?`,
    };
  }

  // POI_VISIT (restaurante, café, parque, shopping, clínica, etc.)
  return {
    title: `Passagem por ${cleanName}`,
    question: `Vi que você estava em ${cleanName}. Quer me contar como foi?`,
  };
}

export function normalizeSavedLocations(raw: unknown): SavedLocation[] {
  if (!Array.isArray(raw)) return [];

  const seen = new Set<string>();
  const normalized: SavedLocation[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;

    const rawCat =
      typeof record.category === 'string' ? record.category.trim().toUpperCase() : 'OUTRO';
    const category: LocationCategory = VALID_CATEGORIES.has(rawCat as LocationCategory)
      ? (rawCat as LocationCategory)
      : 'OUTRO';

    const defaultName =
      category === 'RESIDENCIA'
        ? 'Residência'
        : category === 'TRABALHO'
          ? 'Trabalho'
          : category === 'FACULDADE'
            ? 'Faculdade / Curso'
            : category === 'ACADEMIA'
              ? 'Academia'
              : '';
    const name =
      typeof record.name === 'string' && record.name.trim().length > 0
        ? sanitizePlainText(record.name, 100)
        : defaultName;
    const activity =
      typeof record.activity === 'string' ? sanitizePlainText(record.activity, 120) : '';
    const addressLabel =
      typeof record.addressLabel === 'string'
        ? sanitizePlainText(record.addressLabel, 140)
        : '';

    const latitude = Number(record.latitude);
    const longitude = Number(record.longitude);
    const rawRadius = Number(record.radiusMeters ?? 150);

    if (
      !name ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      continue;
    }

    const radiusMeters = Number.isFinite(rawRadius)
      ? Math.max(50, Math.min(2000, Math.round(rawRadius)))
      : 150;

    const id =
      typeof record.id === 'string' && record.id.trim().length > 0
        ? sanitizePlainText(record.id, 64)
        : crypto.randomUUID();

    // Para RESIDENCIA e TRABALHO, mantemos apenas 1 local principal por categoria (último vence ou primeiro válido)
    const dedupKey =
      category === 'RESIDENCIA' || category === 'TRABALHO'
        ? `base:${category}`
        : `${name.toLowerCase()}|${latitude.toFixed(4)}|${longitude.toFixed(4)}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    normalized.push({
      id,
      category,
      name,
      ...(activity ? { activity } : {}),
      latitude: Number(latitude.toFixed(6)),
      longitude: Number(longitude.toFixed(6)),
      radiusMeters,
      ...(addressLabel ? { addressLabel } : {}),
    });

    if (normalized.length >= 15) break;
  }

  return normalized;
}
