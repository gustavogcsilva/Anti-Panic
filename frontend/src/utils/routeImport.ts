export interface ImportedRoutePoint {
  latitude: number;
  longitude: number;
  label?: string;
  addressLabel?: string;
  timestamp?: string;
}

export interface RouteImportParseResult {
  format: 'json' | 'kml';
  points: ImportedRoutePoint[];
}

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function parseGeoString(raw: unknown): { lat: number; lng: number } | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/^geo:/i, '').replace(/°/g, '').trim();
  const match = cleaned.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  return isValidLatLng(lat, lng) ? { lat, lng } : null;
}

function toIsoIfValid(raw: unknown): string | undefined {
  if (typeof raw !== 'string' && typeof raw !== 'number') return undefined;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function deduplicateAndCap(points: ImportedRoutePoint[], maxPoints = 40): ImportedRoutePoint[] {
  const filtered: ImportedRoutePoint[] = [];
  for (const pt of points) {
    if (!isValidLatLng(pt.latitude, pt.longitude)) continue;
    const prev = filtered[filtered.length - 1];
    if (
      !prev ||
      haversineMeters(prev.latitude, prev.longitude, pt.latitude, pt.longitude) >= 40
    ) {
      filtered.push(pt);
    }
  }
  if (filtered.length <= maxPoints) return filtered;
  const step = (filtered.length - 1) / (maxPoints - 1);
  const sampled: ImportedRoutePoint[] = [];
  for (let i = 0; i < maxPoints; i += 1) {
    const pt = filtered[Math.round(i * step)];
    if (pt) sampled.push(pt);
  }
  return sampled;
}

function parseJsonRoute(text: string): ImportedRoutePoint[] {
  const parsed: unknown = JSON.parse(text);
  const points: ImportedRoutePoint[] = [];

  const pushIfValid = (
    lat: number,
    lng: number,
    label?: string,
    addressLabel?: string,
    timestamp?: string
  ) => {
    if (!isValidLatLng(lat, lng)) return;
    points.push({
      latitude: lat,
      longitude: lng,
      ...(label?.trim() ? { label: label.trim().slice(0, 120) } : {}),
      ...(addressLabel?.trim() ? { addressLabel: addressLabel.trim().slice(0, 160) } : {}),
      ...(timestamp ? { timestamp } : {}),
    });
  };

  const extractGenericPoint = (item: Record<string, unknown>) => {
    const lat =
      typeof item.latitude === 'number'
        ? item.latitude
        : typeof item.lat === 'number'
          ? item.lat
          : typeof item.latitudeE7 === 'number'
            ? item.latitudeE7 / 1e7
            : NaN;
    const lng =
      typeof item.longitude === 'number'
        ? item.longitude
        : typeof item.lng === 'number'
          ? item.lng
          : typeof item.longitudeE7 === 'number'
            ? item.longitudeE7 / 1e7
            : NaN;

    const label =
      typeof item.label === 'string'
        ? item.label
        : typeof item.name === 'string'
          ? item.name
          : undefined;
    const address =
      typeof item.addressLabel === 'string'
        ? item.addressLabel
        : typeof item.address === 'string'
          ? item.address
          : undefined;
    const ts = toIsoIfValid(item.timestamp ?? item.time ?? item.startTime);

    if (isValidLatLng(lat, lng)) {
      pushIfValid(lat, lng, label, address, ts);
      return;
    }

    const geo = parseGeoString(item.latLng ?? item.point);
    if (geo) {
      pushIfValid(geo.lat, geo.lng, label, address, ts);
    }
  };

  if (Array.isArray(parsed)) {
    for (const item of parsed) {
      if (item && typeof item === 'object') {
        extractGenericPoint(item as Record<string, unknown>);
      }
    }
    return deduplicateAndCap(points);
  }

  if (parsed && typeof parsed === 'object') {
    const root = parsed as Record<string, unknown>;

    // Formato Google Timeline moderno (semanticSegments)
    if (Array.isArray(root.semanticSegments)) {
      for (const seg of root.semanticSegments) {
        if (!seg || typeof seg !== 'object') continue;
        const s = seg as Record<string, unknown>;
        const segTime = toIsoIfValid(s.startTime ?? s.endTime);

        const visit = s.visit as Record<string, unknown> | undefined;
        const topCandidate = visit?.topCandidate as Record<string, unknown> | undefined;
        const placeLoc = topCandidate?.placeLocation as Record<string, unknown> | undefined;
        const visitCoords = parseGeoString(placeLoc?.latLng);
        if (visitCoords) {
          pushIfValid(
            visitCoords.lat,
            visitCoords.lng,
            typeof topCandidate?.semanticType === 'string'
              ? topCandidate.semanticType
              : 'Local visitado',
            undefined,
            segTime
          );
        }

        if (Array.isArray(s.timelinePath)) {
          for (const pathItem of s.timelinePath) {
            if (!pathItem || typeof pathItem !== 'object') continue;
            const p = pathItem as Record<string, unknown>;
            const coords = parseGeoString(p.point);
            if (coords) {
              pushIfValid(
                coords.lat,
                coords.lng,
                'Ponto do percurso',
                undefined,
                toIsoIfValid(p.time) ?? segTime
              );
            }
          }
        }
      }
    }

    // Formato Google Takeout (timelineObjects)
    if (Array.isArray(root.timelineObjects)) {
      for (const obj of root.timelineObjects) {
        if (!obj || typeof obj !== 'object') continue;
        const o = obj as Record<string, unknown>;
        const placeVisit = o.placeVisit as Record<string, unknown> | undefined;
        if (placeVisit?.location && typeof placeVisit.location === 'object') {
          const loc = placeVisit.location as Record<string, unknown>;
          const dur = placeVisit.duration as Record<string, unknown> | undefined;
          extractGenericPoint({
            ...loc,
            timestamp: dur?.startTimestamp ?? dur?.startTimestampMs,
          });
        }
        const activity = o.activitySegment as Record<string, unknown> | undefined;
        if (activity?.startLocation && typeof activity.startLocation === 'object') {
          const dur = activity.duration as Record<string, unknown> | undefined;
          extractGenericPoint({
            ...(activity.startLocation as Record<string, unknown>),
            label: 'Início de deslocamento',
            timestamp: dur?.startTimestamp,
          });
        }
        if (activity?.endLocation && typeof activity.endLocation === 'object') {
          const dur = activity.duration as Record<string, unknown> | undefined;
          extractGenericPoint({
            ...(activity.endLocation as Record<string, unknown>),
            label: 'Destino de deslocamento',
            timestamp: dur?.endTimestamp,
          });
        }
      }
    }

    // Formato locations / points genérico
    const listCandidate = Array.isArray(root.locations)
      ? root.locations
      : Array.isArray(root.points)
        ? root.points
        : [];
    for (const item of listCandidate) {
      if (item && typeof item === 'object') {
        extractGenericPoint(item as Record<string, unknown>);
      }
    }
  }

  return deduplicateAndCap(points);
}

function parseKmlRoute(text: string): ImportedRoutePoint[] {
  const points: ImportedRoutePoint[] = [];

  // Extrai blocos <Placemark> com <name>, <when> e <coordinates>
  const placemarkRegex = /<Placemark\b[^>]*>([\s\S]*?)<\/Placemark>/gi;
  let match: RegExpExecArray | null;
  while ((match = placemarkRegex.exec(text)) !== null) {
    const block = match[1];
    const nameMatch = block.match(/<name>([\s\S]*?)<\/name>/i);
    const whenMatch = block.match(/<when>([\s\S]*?)<\/when>/i);
    const coordsRegex = /<coordinates>([\s\S]*?)<\/coordinates>/gi;
    const label = nameMatch?.[1]?.replace(/<!\[CDATA\[|\]\]>/g, '').trim();
    const timestamp = toIsoIfValid(whenMatch?.[1]?.trim());

    let cMatch: RegExpExecArray | null;
    while ((cMatch = coordsRegex.exec(block)) !== null) {
      const tokens = cMatch[1].trim().split(/\s+/);
      for (const token of tokens) {
        const parts = token.split(',');
        if (parts.length < 2) continue;
        // KML usa ordem longitude,latitude[,altitude]
        const lng = Number(parts[0]);
        const lat = Number(parts[1]);
        if (isValidLatLng(lat, lng)) {
          points.push({
            latitude: lat,
            longitude: lng,
            ...(label ? { label: label.slice(0, 120) } : {}),
            ...(timestamp ? { timestamp } : {}),
          });
        }
      }
    }
  }

  // Fallback para KML com <coordinates> fora de Placemark
  if (points.length === 0) {
    const coordsRegex = /<coordinates>([\s\S]*?)<\/coordinates>/gi;
    let cMatch: RegExpExecArray | null;
    while ((cMatch = coordsRegex.exec(text)) !== null) {
      const tokens = cMatch[1].trim().split(/\s+/);
      for (const token of tokens) {
        const parts = token.split(',');
        if (parts.length < 2) continue;
        const lng = Number(parts[0]);
        const lat = Number(parts[1]);
        if (isValidLatLng(lat, lng)) {
          points.push({ latitude: lat, longitude: lng });
        }
      }
    }
  }

  return deduplicateAndCap(points);
}

/**
 * Faz parsing seguro de histórico de rota exportado em JSON (Google Timeline/Takeout/genérico) ou KML.
 */
export function parseRouteExportFile(
  content: string,
  fileName = ''
): RouteImportParseResult {
  const trimmed = content.trim();
  if (!trimmed) {
    throw new Error('O arquivo selecionado está vazio.');
  }

  const lowerName = fileName.toLowerCase();
  const isKml = lowerName.endsWith('.kml') || trimmed.startsWith('<');

  if (isKml) {
    const points = parseKmlRoute(trimmed);
    if (points.length === 0) {
      throw new Error('Nenhuma coordenada válida encontrada no arquivo KML.');
    }
    return { format: 'kml', points };
  }

  const points = parseJsonRoute(trimmed);
  if (points.length === 0) {
    throw new Error('Nenhuma coordenada válida encontrada no arquivo JSON.');
  }
  return { format: 'json', points };
}
