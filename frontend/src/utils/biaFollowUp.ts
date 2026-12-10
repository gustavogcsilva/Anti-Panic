export type BiaFollowUpPreference = '2h' | '3h' | 'paused';

export interface BiaVentRecord {
  id: string;
  topicSummary: string;
  lastVentAt: string; // ISO
  handled: boolean;
}

export interface PendingBiaFollowUp {
  record: BiaVentRecord;
  intervalLabel: '2 horas' | '3 horas';
  message: string;
}

const PREF_KEY_PREFIX = 'respira_bia_followup_pref_';
const VENT_KEY_PREFIX = 'respira_bia_last_vent_';

const VENT_TRIGGER_PATTERN =
  /ansied|p[âa]nico|crise|sobrecarg|cansa|exausto|exausta|estress|triste|chorar|medo|press[ãa]o|trabalho|ins[ôo]nia|peito|falta de ar|desabaf|n[ãa]o aguento|sufocad/i;

export function getBiaFollowUpPreference(userId: string): BiaFollowUpPreference {
  if (typeof window === 'undefined') return '2h';
  try {
    const raw = window.localStorage.getItem(`${PREF_KEY_PREFIX}${userId}`);
    if (raw === '2h' || raw === '3h' || raw === 'paused') return raw;
    return '2h';
  } catch {
    return '2h';
  }
}

export function setBiaFollowUpPreference(
  userId: string,
  pref: BiaFollowUpPreference
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${PREF_KEY_PREFIX}${userId}`, pref);
  } catch {
    // Ignora cota de storage
  }
}

export function extractConciseVentTopic(rawText: string): string {
  const cleaned = rawText
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'o que você compartilhou';
  const words = cleaned.split(' ').filter(Boolean);
  if (words.length <= 9) return cleaned;
  return `${words.slice(0, 9).join(' ').replace(/[,;:.!?-]+$/, '')}...`;
}

export function shouldTrackAsVent(rawText: string, isCrisis = false): boolean {
  if (isCrisis) return true;
  return VENT_TRIGGER_PATTERN.test(rawText);
}

export function recordBiaVent(
  userId: string,
  rawText: string,
  ventAtIso = new Date().toISOString()
): BiaVentRecord {
  const record: BiaVentRecord = {
    id: `vent-${Date.now()}`,
    topicSummary: extractConciseVentTopic(rawText),
    lastVentAt: ventAtIso,
    handled: false,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(`${VENT_KEY_PREFIX}${userId}`, JSON.stringify(record));
    } catch {
      // Ignora storage indisponível
    }
  }
  return record;
}

export function getLastBiaVent(userId: string): BiaVentRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${VENT_KEY_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BiaVentRecord>;
    if (!parsed.topicSummary || !parsed.lastVentAt) return null;
    return {
      id: parsed.id ?? 'vent-stored',
      topicSummary: String(parsed.topicSummary),
      lastVentAt: String(parsed.lastVentAt),
      handled: Boolean(parsed.handled),
    };
  } catch {
    return null;
  }
}

export function markBiaFollowUpHandled(userId: string): void {
  const existing = getLastBiaVent(userId);
  if (!existing || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${VENT_KEY_PREFIX}${userId}`,
      JSON.stringify({ ...existing, handled: true })
    );
  } catch {
    // Ignora
  }
}

/**
 * Avalia se já passou o intervalo configurado (2h ou 3h) desde o último desabafo
 * não respondido. Retorna null imediatamente se os lembretes estiverem pausados.
 */
export function evaluatePendingBiaFollowUp(
  userId: string,
  nowMs = Date.now(),
  friendName = 'Bia'
): PendingBiaFollowUp | null {
  const pref = getBiaFollowUpPreference(userId);
  if (pref === 'paused') return null;

  const lastVent = getLastBiaVent(userId);
  if (!lastVent || lastVent.handled) return null;

  const ventMs = new Date(lastVent.lastVentAt).getTime();
  if (Number.isNaN(ventMs)) return null;

  const requiredHours = pref === '3h' ? 3 : 2;
  const elapsedMs = nowMs - ventMs;
  if (elapsedMs < requiredHours * 60 * 60 * 1000) {
    return null;
  }

  const intervalLabel = requiredHours === 3 ? '3 horas' : '2 horas';
  return {
    record: lastVent,
    intervalLabel,
    message: `Oi! Aqui é a ${friendName}. Faz umas ${intervalLabel} que você comentou sobre "${lastVent.topicSummary}". Como você está se sentindo agora em relação a isso?`,
  };
}
