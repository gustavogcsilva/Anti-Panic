import type { ChatMessage, NeuralNode } from '../types';

export type AnxietyIndexLevel = 'baixo' | 'moderado' | 'alto';

export interface AnxietyIndexAssessment {
  score: number; // 0 - 100
  level: AnxietyIndexLevel;
  signals: string[];
  preventiveInsight: string;
  shouldTriggerPopup: boolean;
}

const HIGH_ANXIETY_KEYWORDS = [
  'pânico',
  'panico',
  'crise',
  'falta de ar',
  'coração acelerado',
  'coracao acelerado',
  'taquicardia',
  'sufocado',
  'sufocada',
  'não aguento',
  'nao aguento',
  'desespero',
  'tremendo',
  'sobrecarregado',
  'sobrecarregada',
  'ansiedade forte',
  'muita ansiedade',
  'muito ansioso',
  'muito ansiosa',
  'mente acelerada',
  'peito apertado',
];

const MODERATE_ANXIETY_KEYWORDS = [
  'ansiedade',
  'ansioso',
  'ansiosa',
  'tenso',
  'tensa',
  'estresse',
  'estressado',
  'sobrecarga',
  'exausto',
  'exausta',
  'cansado',
  'cansada',
  'preocupado',
  'preocupada',
  'insônia',
  'insonia',
];

/**
 * Calcula um índice transparente de ansiedade/sobrecarga (0–100)
 * com base nos nós recentes da Rede Neural e mensagens recentes com a Bia.
 */
export function computeAnxietyIndex(params: {
  nodes?: NeuralNode[];
  messages?: ChatMessage[];
  nowMs?: number;
}): AnxietyIndexAssessment {
  const nowMs = params.nowMs ?? Date.now();
  const cutoff24h = nowMs - 24 * 60 * 60 * 1000;

  let score = 15;
  const signals: string[] = [];

  const recentNodes = (params.nodes ?? []).filter((n) => {
    const ts = new Date(n.createdAt).getTime();
    return Number.isNaN(ts) || ts >= cutoff24h;
  });

  const crisisNodes = recentNodes.filter((n) => n.type === 'CRISIS');
  const highTriggers = recentNodes.filter(
    (n) => n.type === 'TRIGGER' && Number(n.intensity) >= 7
  );
  const highTensionMoods = recentNodes.filter(
    (n) => n.type === 'MOOD_CHECK' && Number(n.intensity) >= 8
  );
  const protectiveSolutions = recentNodes.filter(
    (n) => n.type === 'SOLUTION' || n.type === 'HABIT'
  );

  if (crisisNodes.length > 0) {
    score += Math.min(45, crisisNodes.length * 28);
    signals.push(
      `${crisisNodes.length} registro(s) recente(s) de pico ou crise emocional`
    );
  }
  if (highTriggers.length > 0) {
    score += Math.min(28, highTriggers.length * 14);
    signals.push(
      `${highTriggers.length} gatilho(s) de intensidade elevada nas últimas 24h`
    );
  }
  if (highTensionMoods.length > 0) {
    score += Math.min(20, highTensionMoods.length * 12);
    signals.push('Check-in recente com nível alto de tensão emocional');
  }

  // Analisa as últimas 6 mensagens do usuário com a Bia
  const recentUserMessages = (params.messages ?? [])
    .filter((m) => m.remetente === 'USER')
    .slice(-6);

  let highKeywordHits = 0;
  let moderateKeywordHits = 0;
  let crisisFlagHits = 0;

  for (const msg of recentUserMessages) {
    if (msg.criseRelacionada) {
      crisisFlagHits += 1;
    }
    const lower = (msg.conteudoTexto || '').toLowerCase();
    if (HIGH_ANXIETY_KEYWORDS.some((kw) => lower.includes(kw))) {
      highKeywordHits += 1;
    } else if (MODERATE_ANXIETY_KEYWORDS.some((kw) => lower.includes(kw))) {
      moderateKeywordHits += 1;
    }
  }

  if (crisisFlagHits > 0) {
    score += Math.min(35, crisisFlagHits * 25);
    signals.push('Conversa recente sinalizada em momento de crise');
  }
  if (highKeywordHits > 0) {
    score += Math.min(45, highKeywordHits * 30);
    signals.push('Sinais fortes de sobrecarga ou sintomas agudos no relato recente');
  } else if (moderateKeywordHits >= 2) {
    score += 20;
    signals.push('Tensão recorrente percebida nas últimas mensagens');
  }

  // Hábitos e soluções recentes suavizam levemente o risco
  if (protectiveSolutions.length >= 2) {
    score -= 8;
  }

  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));
  const level: AnxietyIndexLevel =
    clampedScore >= 70 ? 'alto' : clampedScore >= 42 ? 'moderado' : 'baixo';

  const preventiveInsight =
    level === 'alto'
      ? 'Pausar 2 minutos agora para respirar 4-7-8 e reduzir estímulos diminui rapidamente o risco de evolução para crise.'
      : level === 'moderado'
        ? 'Seu nível de tensão subiu um pouco. Uma micro-pausa com água ou alongamento ajuda a manter o equilíbrio.'
        : 'Seus indicadores recentes estão estáveis. Continue confirmando suas rotinas protetoras.';

  return {
    score: clampedScore,
    level,
    signals: signals.slice(0, 3),
    preventiveInsight,
    shouldTriggerPopup: level === 'alto',
  };
}
