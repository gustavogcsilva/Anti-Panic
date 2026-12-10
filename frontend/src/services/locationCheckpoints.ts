import type { LocationCategory, SavedLocation } from '../types';

export interface GpsCheckpoint {
  latitude: number;
  longitude: number;
  accuracy?: number;
  timestamp: string;
}

export interface RetroactiveLocationVisit {
  id: string;
  locationId: string;
  locationName: string;
  category: LocationCategory;
  activityName: string;
  latitude: number;
  longitude: number;
  distanceMeters: number;
  detectedAt: string;
  addressLabel?: string;
}

const CHECKPOINTS_STORAGE_KEY = 'respira_gps_checkpoints_v1';
const HANDLED_VISITS_STORAGE_KEY = 'respira_retro_visits_handled_v1';
const MAX_CHECKPOINTS = 30;
const MAX_AGE_MS = 18 * 60 * 60 * 1000; // 18 horas
const EARTH_RADIUS_METERS = 6_371_000;

export function calculateHaversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * EARTH_RADIUS_METERS * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function getLocalTodayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function readGpsCheckpoints(referenceDate: Date = new Date()): GpsCheckpoint[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(CHECKPOINTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cutoff = referenceDate.getTime() - MAX_AGE_MS;
    return parsed.filter((item): item is GpsCheckpoint => {
      if (!item || typeof item !== 'object') return false;
      const ts = new Date(item.timestamp).getTime();
      return (
        Number.isFinite(item.latitude) &&
        Number.isFinite(item.longitude) &&
        !Number.isNaN(ts) &&
        ts >= cutoff
      );
    });
  } catch {
    return [];
  }
}

export function saveGpsCheckpoint(checkpoint: GpsCheckpoint): GpsCheckpoint[] {
  if (typeof window === 'undefined' || !window.localStorage) return [checkpoint];
  const current = readGpsCheckpoints(new Date(checkpoint.timestamp));
  const last = current[current.length - 1];

  // Evita gravar pontos idênticos com menos de 2 minutos de intervalo
  if (last) {
    const dist = calculateHaversineMeters(
      last.latitude,
      last.longitude,
      checkpoint.latitude,
      checkpoint.longitude
    );
    const elapsedMs =
      new Date(checkpoint.timestamp).getTime() - new Date(last.timestamp).getTime();
    if (dist < 20 && Math.abs(elapsedMs) < 120_000) {
      return current;
    }
  }

  const next = [...current, checkpoint].slice(-MAX_CHECKPOINTS);
  try {
    window.localStorage.setItem(CHECKPOINTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage cheio ou indisponível
  }
  return next;
}

function readHandledVisitsMap(): Record<string, string> {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(HANDLED_VISITS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function markRetroactiveVisitHandled(
  locationId: string,
  status: 'confirmed' | 'dismissed',
  referenceDate: Date = new Date()
): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const dateKey = getLocalTodayKey(referenceDate);
  const current = readHandledVisitsMap();
  current[`${dateKey}:${locationId}`] = status;
  try {
    window.localStorage.setItem(HANDLED_VISITS_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignora
  }
}

/**
 * Avalia checkpoints recentes salvos localmente (+ leitura atual opcional) contra
 * os locais cadastrados do usuário (como Academia, Faculdade, Trabalho, Outro)
 * para detectar passagens/visitas mesmo após o app ter ficado fechado na hospedagem gratuita.
 */
export function evaluateRetroactiveVisits(
  savedLocations: SavedLocation[],
  extraCheckpoints: GpsCheckpoint[] = [],
  referenceDate: Date = new Date()
): RetroactiveLocationVisit[] {
  if (!savedLocations.length) return [];

  const dateKey = getLocalTodayKey(referenceDate);
  const handledMap = readHandledVisitsMap();
  const checkpoints = [...readGpsCheckpoints(referenceDate), ...extraCheckpoints].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  if (checkpoints.length === 0) return [];

  const visits: RetroactiveLocationVisit[] = [];
  const seenLocationIds = new Set<string>();

  for (const loc of savedLocations) {
    const category: LocationCategory = loc.category ?? 'OUTRO';
    // Foca em locais de rotina/atividade (Academia, Faculdade, Outro, Trabalho)
    if (category === 'RESIDENCIA') continue;
    if (seenLocationIds.has(loc.id)) continue;
    if (handledMap[`${dateKey}:${loc.id}`]) continue;

    for (const cp of checkpoints) {
      const distanceMeters = calculateHaversineMeters(
        cp.latitude,
        cp.longitude,
        loc.latitude,
        loc.longitude
      );
      if (distanceMeters <= loc.radiusMeters) {
        seenLocationIds.add(loc.id);
        visits.push({
          id: `retro-${dateKey}-${loc.id}`,
          locationId: loc.id,
          locationName: loc.name,
          category,
          activityName: loc.activity?.trim() || loc.name,
          latitude: cp.latitude,
          longitude: cp.longitude,
          distanceMeters,
          detectedAt: cp.timestamp,
          addressLabel: loc.addressLabel,
        });
        break;
      }
    }
  }

  return visits;
}
