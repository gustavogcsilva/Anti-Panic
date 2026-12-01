import type { ChatMessage } from '../types';

export type EmotionalPrefix =
  | 'PANIC'
  | 'ANS'
  | 'TENSAO'
  | 'TRIST'
  | 'SONO'
  | 'CALMA';

export type IntensityLevel = 'baixa' | 'moderada' | 'alta' | 'critica';

export interface PrefixMeta {
  code: EmotionalPrefix;
  label: string;
  description: string;
  badgeClass: string;
  dotClass: string;
}

export const PREFIX_META: Record<EmotionalPrefix, PrefixMeta> = {
  PANIC: {
    code: 'PANIC',
    label: 'PANIC',
    description: 'Pânico / Crise aguda',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
    dotClass: 'bg-rose-500',
  },
  ANS: {
    code: 'ANS',
    label: 'ANS',
    description: 'Ansiedade',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  TENSAO: {
    code: 'TENSAO',
    label: 'TENSÃO',
    description: 'Sobrecarga / Estresse',
    badgeClass: 'bg-purple-100 text-purple-800 border-purple-200',
    dotClass: 'bg-purple-500',
  },
  TRIST: {
    code: 'TRIST',
    label: 'TRIST',
    description: 'Tristeza / Solidão',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    dotClass: 'bg-indigo-500',
  },
  SONO: {
    code: 'SONO',
    label: 'SONO',
    description: 'Insônia / Exaustão',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
    dotClass: 'bg-sky-500',
  },
  CALMA: {
    code: 'CALMA',
    label: 'CALMA',
    description: 'Registro / Acolhimento',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
};

export interface DayExcerpt {
  id: string;
  time: string;
  dateTime: string;
  text: string;
  isCrisis: boolean;
}

export interface DayEmotionalSummary {
  isoDate: string; // YYYY-MM-DD
  displayDate: string; // DD/MM/AAAA
  shortDate: string; // DD/MM
  prefixes: EmotionalPrefix[];
  primaryPrefix: EmotionalPrefix;
  intensityScore: number; // 0..100
  intensityLevel: IntensityLevel;
  intensityLabel: string;
  possibleCauses: string[];
  peakTime: string;
  totalMessages: number;
  userMessageCount: number;
  crisisCount: number;
  excerpts: DayExcerpt[];
}

export interface EmotionalInsightsResult {
  daysByIso: Record<string, DayEmotionalSummary>;
  orderedDays: DayEmotionalSummary[];
  peakDays: DayEmotionalSummary[];
}

const PANIC_KEYWORDS = [
  'panico',
  'taquicardia',
  'falta de ar',
  'sufocando',
  'desmaiar',
  'morrer',
  'crise',
  'tremendo',
  'tremor',
  'tontura',
  'peito apertado',
  'aperto no peito',
];

const ANXIETY_KEYWORDS = [
  'ansiedade',
  'ansioso',
  'ansiosa',
  'coracao',
  'medo',
  'mente acelerada',
  'pensamento acelerado',
  'preocupado',
  'preocupada',
  'nervoso',
  'nervosa',
  'angustia',
  'inquieto',
];

const TENSION_KEYWORDS = [
  'gritar',
  'grito',
  'extravasar',
  'raiva',
  'explodir',
  'frustrado',
  'frustrada',
  'sobrecarga',
  'sobrecarregado',
  'sobrecarregada',
  'pressao',
  'estresse',
  'estressado',
  'saco cheio',
  'nao aguento',
];

const SADNESS_KEYWORDS = [
  'triste',
  'tristeza',
  'chorar',
  'chorando',
  'choro',
  'sozinho',
  'sozinha',
  'solidao',
  'vazio',
  'desanimo',
  'abandono',
];

const SLEEP_KEYWORDS = [
  'sono',
  'dormir',
  'insonia',
  'madrugada',
  'cansado',
  'cansada',
  'cansaco',
  'exausto',
  'exausta',
  'esgotado',
  'esgotada',
];

const CAUSE_RULES: Array<{ label: string; keywords: string[] }> = [
  {
    label: 'Sobrecarga no trabalho, estudos ou prazos',
    keywords: [
      'trabalho',
      'chefe',
      'emprego',
      'faculdade',
      'estudo',
      'prova',
      'prazo',
      'cobranca',
      'pressao',
      'meta',
      'reuniao',
      'sobrecarregad',
    ],
  },
  {
    label: 'Noites mal dormidas, insônia ou exaustão física',
    keywords: [
      'sono',
      'dormir',
      'insonia',
      'madrugada',
      'cansad',
      'exaust',
      'esgotad',
      'sem energia',
    ],
  },
  {
    label: 'Conflitos familiares, relacionamentos ou incompreensão',
    keywords: [
      'familia',
      'mae',
      'pai',
      'namorad',
      'casamento',
      'relacionamento',
      'briga',
      'discussao',
      'julgamento',
      'incompreendid',
    ],
  },
  {
    label: 'Tensão acumulada e frustração emocional',
    keywords: [
      'gritar',
      'extravasar',
      'raiva',
      'explodir',
      'frustrad',
      'sufocad',
      'nao aguento',
    ],
  },
  {
    label: 'Sentimento de solidão, tristeza ou sobrecarga afetiva',
    keywords: [
      'sozinh',
      'solidao',
      'triste',
      'chorar',
      'chorando',
      'vazio',
      'desanimo',
      'abandono',
    ],
  },
  {
    label: 'Gatilhos físicos de ansiedade (coração acelerado, falta de ar)',
    keywords: [
      'taquicardia',
      'falta de ar',
      'coracao',
      'peito',
      'tremendo',
      'tontura',
      'panico',
    ],
  },
];

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function countKeywordMatches(normalizedText: string, keywords: string[]): number {
  let count = 0;
  for (const kw of keywords) {
    if (normalizedText.includes(kw)) count += 1;
  }
  return count;
}

function getLocalIsoDate(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return isoTimestamp.slice(0, 10);
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function analyzeEmotionalInsights(
  messages: ChatMessage[]
): EmotionalInsightsResult {
  const grouped = new Map<string, ChatMessage[]>();

  for (const msg of messages) {
    const isoDate = getLocalIsoDate(msg.criadoEm);
    const list = grouped.get(isoDate) ?? [];
    list.push(msg);
    grouped.set(isoDate, list);
  }

  const daysByIso: Record<string, DayEmotionalSummary> = {};

  for (const [isoDate, dayMessages] of grouped.entries()) {
    const [year, month, day] = isoDate.split('-');
    const displayDate = `${day}/${month}/${year}`;
    const shortDate = `${day}/${month}`;

    const userMessages = dayMessages.filter((m) => m.remetente === 'USER');
    const combinedNormalized = normalize(
      userMessages.map((m) => m.conteudoTexto).join(' ')
    );

    const crisisCount = userMessages.filter((m) => m.criseRelacionada).length;
    const panicHits = countKeywordMatches(combinedNormalized, PANIC_KEYWORDS);
    const anxietyHits = countKeywordMatches(combinedNormalized, ANXIETY_KEYWORDS);
    const tensionHits = countKeywordMatches(combinedNormalized, TENSION_KEYWORDS);
    const sadnessHits = countKeywordMatches(combinedNormalized, SADNESS_KEYWORDS);
    const sleepHits = countKeywordMatches(combinedNormalized, SLEEP_KEYWORDS);

    const prefixes: EmotionalPrefix[] = [];
    if (crisisCount > 0 || panicHits > 0) prefixes.push('PANIC');
    if (anxietyHits > 0) prefixes.push('ANS');
    if (tensionHits > 0) prefixes.push('TENSAO');
    if (sadnessHits > 0) prefixes.push('TRIST');
    if (sleepHits > 0) prefixes.push('SONO');
    if (prefixes.length === 0) prefixes.push('CALMA');

    // Calcula intensidade emocional de 0 a 100
    const rawScore =
      crisisCount * 35 +
      panicHits * 20 +
      anxietyHits * 14 +
      tensionHits * 10 +
      sadnessHits * 10 +
      sleepHits * 8 +
      Math.min(userMessages.length * 4, 20);

    const intensityScore =
      userMessages.length === 0 ? 10 : Math.min(100, Math.max(15, rawScore));

    let intensityLevel: IntensityLevel = 'baixa';
    let intensityLabel = 'Intensidade baixa';
    if (intensityScore >= 75 || (crisisCount > 0 && panicHits > 0)) {
      intensityLevel = 'critica';
      intensityLabel = 'Pico de intensidade crítica';
    } else if (intensityScore >= 50 || crisisCount > 0) {
      intensityLevel = 'alta';
      intensityLabel = 'Pico de intensidade alta';
    } else if (intensityScore >= 30) {
      intensityLevel = 'moderada';
      intensityLabel = 'Intensidade moderada';
    }

    const possibleCauses = CAUSE_RULES.filter((rule) =>
      rule.keywords.some((kw) => combinedNormalized.includes(kw))
    ).map((rule) => rule.label);

    if (possibleCauses.length === 0 && userMessages.length > 0) {
      possibleCauses.push(
        crisisCount > 0
          ? 'Acionamento do Modo Crise para estabilização imediata'
          : 'Desabafo geral e busca de acolhimento emocional'
      );
    }

    // Identifica horário de maior intensidade no dia
    let peakMsg = userMessages[userMessages.length - 1] ?? dayMessages[dayMessages.length - 1];
    let bestMsgScore = -1;
    for (const msg of userMessages) {
      const norm = normalize(msg.conteudoTexto);
      const score =
        (msg.criseRelacionada ? 50 : 0) +
        countKeywordMatches(norm, PANIC_KEYWORDS) * 20 +
        countKeywordMatches(norm, ANXIETY_KEYWORDS) * 12;
      if (score >= bestMsgScore) {
        bestMsgScore = score;
        peakMsg = msg;
      }
    }

    const peakTime = peakMsg
      ? new Date(peakMsg.criadoEm).toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '--:--';

    const excerpts: DayExcerpt[] = userMessages.slice(-6).map((m) => {
      const dt = new Date(m.criadoEm);
      const time = dt.toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      });
      return {
        id: m.id,
        time,
        dateTime: `${displayDate} às ${time}`,
        text: m.conteudoTexto,
        isCrisis: m.criseRelacionada,
      };
    });

    daysByIso[isoDate] = {
      isoDate,
      displayDate,
      shortDate,
      prefixes,
      primaryPrefix: prefixes[0],
      intensityScore,
      intensityLevel,
      intensityLabel,
      possibleCauses,
      peakTime,
      totalMessages: dayMessages.length,
      userMessageCount: userMessages.length,
      crisisCount,
      excerpts,
    };
  }

  const orderedDays = Object.values(daysByIso).sort((a, b) =>
    b.isoDate.localeCompare(a.isoDate)
  );

  // Picos de maior intensidade de ansiedade ou pânico
  const peakDays = orderedDays
    .filter(
      (day) =>
        day.userMessageCount > 0 &&
        (day.prefixes.includes('PANIC') ||
          day.prefixes.includes('ANS') ||
          day.intensityLevel === 'alta' ||
          day.intensityLevel === 'critica')
    )
    .sort((a, b) => {
      if (b.intensityScore !== a.intensityScore) {
        return b.intensityScore - a.intensityScore;
      }
      return b.isoDate.localeCompare(a.isoDate);
    })
    .slice(0, 5);

  return {
    daysByIso,
    orderedDays,
    peakDays,
  };
}
