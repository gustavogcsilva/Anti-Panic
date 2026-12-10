import type {
  NeuralEdge,
  NeuralNode,
  NeuralNodeType,
  NeuralRelationType,
  NodeLocationMetadata,
} from '../../types';

export type TimelinePeriod = 'today' | '7d' | '30d' | 'all';
export type FilterNodeType = 'ALL' | NeuralNodeType;

export interface NodeCategoryTheme {
  type: NeuralNodeType;
  label: string;
  shortLabel: string;
  color: string;
  emissive: string;
  badgeClass: string;
  dotClass: string;
  laneY: number;
}

export const NODE_CATEGORY_THEMES: Record<NeuralNodeType, NodeCategoryTheme> = {
  HABIT: {
    type: 'HABIT',
    label: 'Hábito / Rotina',
    shortLabel: 'Hábitos',
    color: '#10B981',
    emissive: '#059669',
    badgeClass:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    dotClass: 'bg-emerald-500',
    laneY: 16,
  },
  TRIGGER: {
    type: 'TRIGGER',
    label: 'Gatilho / Alerta',
    shortLabel: 'Gatilhos',
    color: '#F59E0B',
    emissive: '#D97706',
    badgeClass:
      'bg-amber-100 text-amber-900 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    dotClass: 'bg-amber-500',
    laneY: 6,
  },
  CRISIS: {
    type: 'CRISIS',
    label: 'Crise / Pico',
    shortLabel: 'Crises',
    color: '#EF4444',
    emissive: '#DC2626',
    badgeClass:
      'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
    dotClass: 'bg-rose-500',
    laneY: -12,
  },
  SOLUTION: {
    type: 'SOLUTION',
    label: 'Solução Eficaz',
    shortLabel: 'Soluções',
    color: '#06B6D4',
    emissive: '#0891B2',
    badgeClass:
      'bg-cyan-100 text-cyan-800 border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800',
    dotClass: 'bg-cyan-500',
    laneY: 10,
  },
  MOOD_CHECK: {
    type: 'MOOD_CHECK',
    label: 'Check-in Emocional',
    shortLabel: 'Check-ins',
    color: '#8B5CF6',
    emissive: '#7C3AED',
    badgeClass:
      'bg-violet-100 text-violet-800 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800',
    dotClass: 'bg-violet-500',
    laneY: -2,
  },
};

export const RELATION_LABELS: Record<NeuralRelationType, string> = {
  CAUSED_BY: 'Desencadeou',
  PREVENTED_BY: 'Preveniu',
  RESOLVED_WITH: 'Eficaz -85%',
  CORRELATED_WITH: 'Fator de Risco',
};

export const RELATION_COLORS: Record<NeuralRelationType, string> = {
  CAUSED_BY: '#F59E0B',
  PREVENTED_BY: '#10B981',
  RESOLVED_WITH: '#06B6D4',
  CORRELATED_WITH: '#38BDF8',
};

export const NODE_PILL_STYLES: Record<
  NeuralNodeType,
  { border: string; bg: string; title: string; subtitle: string; subLabel: string }
> = {
  HABIT: {
    border: 'border-emerald-400/60',
    bg: 'bg-[#072624]/90',
    title: 'text-emerald-100',
    subtitle: 'text-emerald-300/85',
    subLabel: 'Hábito',
  },
  TRIGGER: {
    border: 'border-amber-400/60',
    bg: 'bg-[#291E0B]/90',
    title: 'text-amber-100',
    subtitle: 'text-amber-300/85',
    subLabel: 'Gatilho',
  },
  CRISIS: {
    border: 'border-rose-400/65',
    bg: 'bg-[#2B1018]/90',
    title: 'text-rose-100',
    subtitle: 'text-rose-300/85',
    subLabel: 'Crise',
  },
  SOLUTION: {
    border: 'border-cyan-400/70',
    bg: 'bg-[#082436]/92',
    title: 'text-cyan-100',
    subtitle: 'text-cyan-300/90',
    subLabel: 'Solução Eficaz',
  },
  MOOD_CHECK: {
    border: 'border-violet-400/65',
    bg: 'bg-[#1D1338]/90',
    title: 'text-violet-100',
    subtitle: 'text-violet-300/85',
    subLabel: 'Check-in',
  },
};

export const CONFIRMED_NODE_COLOR = '#34D399'; // Verde-esmeralda / turquesa luminoso

export function isNodePending(node: NeuralNode): boolean {
  const meta = node.metadata;
  if (!meta || typeof meta !== 'object') return false;
  return (meta as Record<string, unknown>).status === 'pending';
}

export function isNodeConfirmed(node: NeuralNode): boolean {
  const meta = node.metadata;
  if (!meta || typeof meta !== 'object') return false;
  const record = meta as Record<string, unknown>;
  if (record.status === 'pending') return false;
  return (
    record.status === 'confirmed' ||
    Boolean(record.confirmedAt) ||
    Boolean(record.timelineConfirmedAt)
  );
}

export function getNodeConfirmedAt(node: NeuralNode): string | null {
  const meta = node.metadata;
  if (!meta || typeof meta !== 'object') return null;
  const record = meta as Record<string, unknown>;
  const raw =
    typeof record.confirmedAt === 'string'
      ? record.confirmedAt
      : typeof record.timelineConfirmedAt === 'string'
        ? record.timelineConfirmedAt
        : null;
  if (!raw || Number.isNaN(new Date(raw).getTime())) return null;
  return raw;
}

export function getEdgeRelationBadge(edge: NeuralEdge): string {
  if (edge.relationType === 'RESOLVED_WITH') {
    const pct = Math.min(94, Math.max(70, Math.round(72 + edge.weight * 6)));
    return `Eficaz -${pct}%`;
  }
  return RELATION_LABELS[edge.relationType] ?? 'Conexão';
}

export function getLastSevenDayLabels(referenceDate = new Date()): string[] {
  const dayNames = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const labels: string[] = [];
  for (let offset = 6; offset >= 1; offset -= 1) {
    const d = new Date(referenceDate);
    d.setDate(d.getDate() - offset);
    labels.push(dayNames[d.getDay()]);
  }
  labels.push('Hoje');
  return labels;
}

export interface PositionedNeuralNode {
  node: NeuralNode;
  x: number;
  y: number;
  z: number;
  radius: number;
  color: string;
}

/**
 * Converte qualquer dado potencialmente inseguro vindo do banco em string pura para exibição segura.
 * O React já escapa texto em JSX, mas garantimos ausência de bytes de controle.
 */
export function toSafeDisplayText(value: unknown, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim() || fallback;
}

export function toMinimalDisplayDescription(raw: unknown, maxWords = 13): string {
  const cleaned = toSafeDisplayText(raw, '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const firstSentence = cleaned.split(/(?<=[.!?])\s+/)[0] || cleaned;
  const words = firstSentence.split(' ').filter(Boolean);
  if (words.length <= maxWords) return firstSentence;
  return `${words.slice(0, maxWords).join(' ').replace(/[,;:-]+$/, '')}...`;
}

export function extractNodeLocation(node: NeuralNode): (NodeLocationMetadata & {
  latitude?: number;
  longitude?: number;
}) | null {
  const meta = node.metadata;
  if (!meta || typeof meta !== 'object') return null;
  const rawLoc = (meta as Record<string, unknown>).location;
  if (!rawLoc || typeof rawLoc !== 'object') return null;

  const loc = rawLoc as Record<string, unknown>;
  const name = toSafeDisplayText(loc.name);
  if (!name) return null;

  const approxCoords = toSafeDisplayText(loc.approxCoords) || undefined;
  const addressLabel = toSafeDisplayText(loc.addressLabel) || undefined;
  const confirmedBy =
    loc.confirmedBy === 'geofence' || loc.confirmedBy === 'manual'
      ? loc.confirmedBy
      : undefined;
  const distanceMeters =
    typeof loc.distanceMeters === 'number' && Number.isFinite(loc.distanceMeters)
      ? Math.round(loc.distanceMeters)
      : undefined;

  let latitude =
    typeof loc.latitude === 'number' && Number.isFinite(loc.latitude) ? loc.latitude : undefined;
  let longitude =
    typeof loc.longitude === 'number' && Number.isFinite(loc.longitude) ? loc.longitude : undefined;

  if ((latitude === undefined || longitude === undefined) && approxCoords) {
    const match = approxCoords.match(/(-?\d+(?:\.\d+)?)\s*°?\s*,\s*(-?\d+(?:\.\d+)?)/);
    if (match) {
      const parsedLat = Number(match[1]);
      const parsedLng = Number(match[2]);
      if (Number.isFinite(parsedLat) && Number.isFinite(parsedLng)) {
        latitude = parsedLat;
        longitude = parsedLng;
      }
    }
  }

  return {
    locationId: toSafeDisplayText(loc.locationId) || undefined,
    name,
    addressLabel,
    approxCoords,
    confirmedBy,
    distanceMeters,
    latitude,
    longitude,
  };
}

export function formatNodeDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Data indisponível';
  const datePart = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
  const timePart = new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
  return `${datePart} • ${timePart}`;
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
  }).format(date);
}

export function filterNodesByPeriod(
  nodes: NeuralNode[],
  period: TimelinePeriod,
  referenceNow = Date.now()
): NeuralNode[] {
  if (period === 'all') return nodes;

  const cutoffMs =
    period === 'today'
      ? referenceNow - 24 * 60 * 60 * 1000
      : period === '7d'
        ? referenceNow - 7 * 24 * 60 * 60 * 1000
        : referenceNow - 30 * 24 * 60 * 60 * 1000;

  return nodes.filter((node) => {
    const ts = new Date(node.createdAt).getTime();
    return Number.isNaN(ts) || ts >= cutoffMs;
  });
}

/**
 * Calcula posições 3D determinísticas onde:
 * - Eixo X representa a linha do tempo cronológica (da esquerda = passado para a direita = hoje);
 * - Eixo Y agrupa suavemente por categoria semântica;
 * - Eixo Z distribui nós próximos em profundidade espiral para evitar sobreposição.
 */
export function computeNeural3DLayout(nodes: NeuralNode[]): PositionedNeuralNode[] {
  if (nodes.length === 0) return [];

  const sorted = [...nodes].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  const firstTs = new Date(sorted[0].createdAt).getTime();
  const lastTs = new Date(sorted[sorted.length - 1].createdAt).getTime();
  const spanTs = Math.max(1, lastTs - firstTs);
  const useIndexSpread = spanTs < 60 * 60 * 1000; // Se todos criados na mesma janela (<1h), distribui uniformemente
  const timelineSpanX = Math.min(96, Math.max(54, sorted.length * 8.5));

  return sorted.map((node, index) => {
    const theme = NODE_CATEGORY_THEMES[node.type] ?? NODE_CATEGORY_THEMES.MOOD_CHECK;
    const ts = new Date(node.createdAt).getTime();
    const tProgress =
      sorted.length === 1
        ? 0.5
        : useIndexSpread
          ? index / (sorted.length - 1)
          : (ts - firstTs) / spanTs;

    const x = (tProgress - 0.5) * timelineSpanX;
    const goldenAngle = index * 2.39996;
    const jitterY = Math.sin(goldenAngle) * 7.5;
    const z = Math.cos(goldenAngle) * 19 + ((index % 3) - 1) * 4;
    const clampedIntensity = Math.max(1, Math.min(10, Number(node.intensity) || 5));
    const pending = isNodePending(node);
    const radius = (pending ? 1.25 : 1.55) + (clampedIntensity / 10) * 1.45;

    return {
      node,
      x,
      y: theme.laneY + jitterY,
      z,
      radius,
      // Mantém sempre a cor original da categoria (selo verde de verificado indica confirmação)
      color: theme.color,
    };
  });
}

export interface ConnectedNodeSummary {
  edge: NeuralEdge;
  relatedNode: NeuralNode;
  direction: 'outgoing' | 'incoming';
}

export function getConnectedNodes(
  selectedNode: NeuralNode,
  allNodes: NeuralNode[],
  allEdges: NeuralEdge[]
): ConnectedNodeSummary[] {
  const nodeMap = new Map(allNodes.map((n) => [n.id, n]));
  const connected: ConnectedNodeSummary[] = [];

  for (const edge of allEdges) {
    if (edge.sourceNodeId === selectedNode.id) {
      const target = nodeMap.get(edge.targetNodeId);
      if (target) {
        connected.push({ edge, relatedNode: target, direction: 'outgoing' });
      }
    } else if (edge.targetNodeId === selectedNode.id) {
      const source = nodeMap.get(edge.sourceNodeId);
      if (source) {
        connected.push({ edge, relatedNode: source, direction: 'incoming' });
      }
    }
  }

  return connected.sort((a, b) => b.edge.weight - a.edge.weight);
}

export function buildPredictiveInsight(
  selectedNode: NeuralNode,
  connections: ConnectedNodeSummary[]
): string {
  const solutions = connections.filter((c) => c.relatedNode.type === 'SOLUTION');
  const triggers = connections.filter((c) => c.relatedNode.type === 'TRIGGER');
  const habits = connections.filter((c) => c.relatedNode.type === 'HABIT');

  if (selectedNode.type === 'CRISIS') {
    if (solutions.length > 0 && triggers.length > 0) {
      return `Padrão identificado: crises semelhantes costumam se conectar a "${toSafeDisplayText(
        triggers[0].relatedNode.label
      )}" e respondem bem a "${toSafeDisplayText(solutions[0].relatedNode.label)}".`;
    }
    if (solutions.length > 0) {
      return `Recurso eficaz: "${toSafeDisplayText(
        solutions[0].relatedNode.label
      )}" já ajudou a aliviar episódios conectados a este momento.`;
    }
    return 'Continue registrando o que aconteceu antes e depois de momentos de pico para fortalecer a previsão de gatilhos.';
  }

  if (selectedNode.type === 'HABIT') {
    if (triggers.length > 0) {
      return `Atenção preventiva: quando este hábito é pulado, ele se conecta a "${toSafeDisplayText(
        triggers[0].relatedNode.label
      )}". Manter a regularidade ajuda a proteger seu equilíbrio.`;
    }
    return 'Hábitos consistentes atuam como âncoras protetoras na sua linha do tempo emocional.';
  }

  if (selectedNode.type === 'TRIGGER') {
    if (habits.length > 0) {
      return `Este gatilho aparece associado ao hábito "${toSafeDisplayText(
        habits[0].relatedNode.label
      )}". Pequenos ajustes na rotina podem reduzir sua intensidade.`;
    }
    return 'Observar o horário e contexto deste gatilho ajuda o Respira a antecipar sugestões acolhedoras.';
  }

  if (selectedNode.type === 'SOLUTION') {
    return 'Esta estratégia demonstrou potencial positivo na sua rede. Deixe-a fácil de acessar em momentos de tensão.';
  }

  return 'Cada check-in fortalece o mapa da sua jornada emocional e ajuda a reconhecer tendências com clareza.';
}

export function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}
