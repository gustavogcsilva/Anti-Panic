import {
  Activity,
  AlertCircle,
  Brain,
  Calendar,
  Camera,
  CheckCircle2,
  Compass,
  Dumbbell,
  ExternalLink,
  Focus,
  Info,
  Layers,
  List,
  MapPin,
  MessageCircleHeart,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link } from 'react-router-dom';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { useOptionalLocationCheckin } from '../../contexts/LocationCheckinContext';
import { api } from '../../services/api';
import {
  AMBIENT_SOUND_PRESETS,
  getSavedAmbientPreset,
  NeuralAmbientAudioEngine,
  saveAmbientPreset,
  type AmbientSoundPreset,
} from '../../services/neuralAmbientAudio';
import type { VisionAnalysisPayload, VisionMode } from '../../types';
import { MuscleBodyMap } from '../vision/MuscleBodyMap';
import { PhotoAnalyzerModal } from '../vision/PhotoAnalyzerModal';
import type {
  NeuralEdge,
  NeuralGraphResponse,
  NeuralNode,
  PredictiveMetricsSummary,
} from '../../types';
import {
  NODE_CATEGORY_THEMES,
  NODE_PILL_STYLES,
  RELATION_COLORS,
  RELATION_LABELS,
  buildPredictiveInsight,
  computeNeural3DLayout,
  detectWebGLSupport,
  extractNodeLocation,
  filterNodesByPeriod,
  formatNodeDateTime,
  getConnectedNodes,
  getEdgeRelationBadge,
  getLastSevenDayLabels,
  getNodeConfirmedAt,
  isNodeConfirmed,
  isNodePending,
  toMinimalDisplayDescription,
  toSafeDisplayText,
  type FilterNodeType,
  type PositionedNeuralNode,
  type TimelinePeriod,
} from './neuralGraphUtils';
import {
  buildNativeMapUrl,
  NATIVE_MAPS_LIMITATION_NOTICE,
} from '../../utils/nativeMaps';
import { computeAnxietyIndex } from '../../utils/anxietyIndex';
import { VerifiedBadge } from '../common/VerifiedBadge';
import { GymWorkoutsPanel } from '../workout/GymWorkoutsPanel';
import { TimelineReviewPanel } from './TimelineReviewPanel';

export interface NeuralNetwork3DProps {
  /** Dados opcionais pré-carregados (útil para previews ou testes) */
  initialData?: NeuralGraphResponse | null;
  /** Permite forçar o modo 2D/3D inicial (ex: testes ou aba Linha do Tempo) */
  initialViewMode?: '3d' | 'list';
  /** Filtro de tipo inicial opcional (ex: aba Hábitos & Rotina) */
  initialFilterType?: FilterNodeType;
  /** Deep link (?focusNodeId=<id>) para focar automaticamente um nó do usuário autenticado */
  focusNodeId?: string;
  /** Limite máximo de nós requisitados (máx. 200) */
  limit?: number;
  /** Aba de domínio inicial: todos os nós ou Treinos da Academia */
  initialDomainTab?: 'all' | 'workouts';
}

const FILTER_OPTIONS: Array<{ value: FilterNodeType; label: string; dotClass?: string }> = [
  { value: 'ALL', label: 'Ver Tudo' },
  { value: 'HABIT', label: 'Hábitos', dotClass: NODE_CATEGORY_THEMES.HABIT.dotClass },
  { value: 'TRIGGER', label: 'Gatilhos', dotClass: NODE_CATEGORY_THEMES.TRIGGER.dotClass },
  { value: 'SOLUTION', label: 'Soluções', dotClass: NODE_CATEGORY_THEMES.SOLUTION.dotClass },
  { value: 'CRISIS', label: 'Crises', dotClass: NODE_CATEGORY_THEMES.CRISIS.dotClass },
  { value: 'MOOD_CHECK', label: 'Check-ins', dotClass: NODE_CATEGORY_THEMES.MOOD_CHECK.dotClass },
];

const PERIOD_OPTIONS: Array<{ value: TimelinePeriod; label: string }> = [
  { value: 'today', label: 'Hoje' },
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
  { value: 'all', label: 'Tudo' },
];

interface HoverTooltipState {
  node: NeuralNode;
  x: number;
  y: number;
}

interface NodeDetailsContentProps {
  node: NeuralNode;
  allNodes: NeuralNode[];
  allEdges: NeuralEdge[];
  predictiveMetrics?: PredictiveMetricsSummary;
  onSelectRelated: (related: NeuralNode) => void;
  onToggleNodeStatus?: (node: NeuralNode, nextStatus: 'confirmed' | 'pending') => void;
  onAttachPhoto?: (node: NeuralNode, mode?: VisionMode) => void;
  isConfirmingNode?: boolean;
  statusFeedback?: string | null;
  onClose: () => void;
}

const NodeDetailsContent = memo(function NodeDetailsContent({
  node,
  allNodes,
  allEdges,
  predictiveMetrics,
  onSelectRelated,
  onToggleNodeStatus,
  onAttachPhoto,
  isConfirmingNode = false,
  statusFeedback = null,
  onClose,
}: NodeDetailsContentProps) {
  const theme = NODE_CATEGORY_THEMES[node.type] ?? NODE_CATEGORY_THEMES.MOOD_CHECK;
  const connections = useMemo(
    () => getConnectedNodes(node, allNodes, allEdges),
    [node, allNodes, allEdges]
  );
  const nodeMetric = predictiveMetrics?.byNodeId?.[node.id];
  const efficacyPercent =
    nodeMetric?.efficacyPercent ?? Math.max(30, Math.min(96, node.intensity * 10));
  const strongestConnection =
    nodeMetric?.strongestConnectionLabel ??
    (connections[0]
      ? `${RELATION_LABELS[connections[0].edge.relationType]} "${toSafeDisplayText(
          connections[0].relatedNode.label
        )}"`
      : null);
  const insight = useMemo(
    () =>
      nodeMetric?.predictiveInsight ??
      buildPredictiveInsight(node, connections),
    [nodeMetric?.predictiveInsight, node, connections]
  );

  const safeLabel = toSafeDisplayText(node.label, 'Registro emocional');
  const nodeMeta = (node.metadata ?? {}) as Record<string, unknown>;
  const minimalDescription =
    toMinimalDisplayDescription(nodeMeta.minimalDescription) ||
    toMinimalDisplayDescription(node.description) ||
    'Registro salvo na sua rede emocional.';
  const fullDetails = toSafeDisplayText(nodeMeta.fullDetails || node.description);
  const practicalInsight = toSafeDisplayText(nodeMeta.practicalInsight);
  const nodeThemeLabel = toSafeDisplayText(nodeMeta.theme);
  const dominantEmotion = toSafeDisplayText(nodeMeta.dominantEmotion);
  const nodeLocation = useMemo(() => extractNodeLocation(node), [node]);
  const nativeMapLink = useMemo(() => {
    if (!nodeLocation) return null;
    return buildNativeMapUrl({
      latitude: nodeLocation.latitude,
      longitude: nodeLocation.longitude,
      query: nodeLocation.addressLabel || nodeLocation.name,
    });
  }, [nodeLocation]);
  const pending = isNodePending(node);
  const confirmed = isNodeConfirmed(node);
  const confirmedAt = getNodeConfirmedAt(node);
  const headerAccentColor = theme.color;

  return (
    <div className="flex h-full flex-col gap-3.5 text-left">
      <div className="flex items-center justify-between gap-2 border-b border-navy-600/80 pb-2.5">
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
          NÓ SELECIONADO
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar detalhes do nó"
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-navy-600 bg-navy-900/90 text-slate-300 transition hover:bg-navy-700 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Cabeçalho com ícone colorido (verde-esmeralda quando confirmado) */}
      <div className="flex items-start gap-3">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
          style={{
            borderColor: `${headerAccentColor}80`,
            backgroundColor: `${headerAccentColor}24`,
            color: headerAccentColor,
          }}
        >
          {confirmed ? (
            <CheckCircle2 className="h-5 w-5" />
          ) : node.type === 'SOLUTION' ? (
            <Wind className="h-5 w-5" />
          ) : (
            <Sparkles className="h-5 w-5" />
          )}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h3 className="break-words text-base font-bold text-white">{safeLabel}</h3>
            {!pending && <VerifiedBadge size={18} title="Atividade confirmada" />}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${theme.badgeClass}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${theme.dotClass}`} />
              {theme.label}
            </span>
            {confirmed ? (
              <span
                data-testid="node-confirmed-badge"
                className="inline-flex items-center gap-1 rounded-full border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200"
              >
                <CheckCircle2 className="h-3 w-3 text-emerald-300" />
                Confirmado{confirmedAt ? ` • ${formatNodeDateTime(confirmedAt)}` : ''}
              </span>
            ) : (
              pending && (
                <span className="rounded-full border border-amber-400/50 bg-amber-950/60 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                  Previsto / Aguardando
                </span>
              )
            )}
          </div>
          <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
            <Calendar className="h-3 w-3 shrink-0" />
            {formatNodeDateTime(node.createdAt)}
          </p>
        </div>
      </div>

      {/* Botão simples e direto em 1 toque/clique para confirmar atividade */}
      {onToggleNodeStatus && (
        <div className="space-y-2">
          {pending || !confirmed ? (
            <button
              type="button"
              data-testid="node-confirm-button"
              onClick={() => onToggleNodeStatus(node, 'confirmed')}
              disabled={isConfirmingNode}
              className="inline-flex min-h-[48px] w-full touch-manipulation items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400 disabled:opacity-60"
            >
              <CheckCircle2 className="h-5 w-5" />
              {isConfirmingNode ? 'Confirmando...' : 'Confirmar atividade'}
            </button>
          ) : (
            <div className="space-y-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  Confirmado
                </span>
                {confirmedAt && (
                  <span className="text-[11px] font-medium text-emerald-200/90">
                    {formatNodeDateTime(confirmedAt)}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => onToggleNodeStatus(node, 'pending')}
                disabled={isConfirmingNode}
                aria-pressed={true}
                className="inline-flex min-h-[40px] w-full touch-manipulation items-center justify-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-950/30 px-3 py-1.5 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-900/45 disabled:opacity-60"
              >
                {isConfirmingNode ? 'Salvando...' : 'Marcar como não feito (Pendente)'}
              </button>
            </div>
          )}

          {statusFeedback && (
            <p role="status" className="text-[11px] font-medium text-emerald-300">
              {statusFeedback}
            </p>
          )}
        </div>
      )}

      {/* Ação direta para anexar foto do treino/exercícios ou livro neste nó (2D e 3D) */}
      {onAttachPhoto && (
        <button
          type="button"
          onClick={() =>
            onAttachPhoto(
              node,
              /livr|leitur/i.test(node.label) ? 'book' : 'workout'
            )
          }
          className="inline-flex min-h-[44px] w-full touch-manipulation items-center justify-center gap-2 rounded-xl border border-cyan-400/45 bg-cyan-500/15 px-3.5 py-2 text-xs font-bold text-cyan-100 transition hover:bg-cyan-500/25"
        >
          <Camera className="h-4 w-4" />
          Anexar Foto do Treino / Leitura
        </button>
      )}

      {/* Análise Visual por Foto: Mapa Muscular Pintado (Treino) ou Resumo (Livro) */}
      {(() => {
        const meta = (node.metadata ?? {}) as Record<string, unknown>;
        const vision = meta.visionAnalysis as VisionAnalysisPayload | undefined;
        if (!vision || typeof vision !== 'object') return null;
        if (vision.mode === 'workout') {
          return (
            <div className="space-y-2.5">
              <MuscleBodyMap
                primaryMuscles={vision.primaryMuscles ?? vision.targetMuscles ?? []}
                secondaryMuscles={vision.secondaryMuscles ?? []}
                compact
              />
              {vision.purpose && (
                <p className="rounded-xl border border-[#172C52] bg-[#071226] p-2.5 text-[11px] leading-relaxed text-slate-200">
                  <strong className="text-cyan-300">Para que serve:</strong>{' '}
                  {toSafeDisplayText(vision.purpose)}
                </p>
              )}
              {vision.estimatedCaloriesRange && (
                <p className="text-[11px] text-amber-200">
                  <strong>Calorias estimadas:</strong>{' '}
                  {toSafeDisplayText(vision.estimatedCaloriesRange)}
                </p>
              )}
            </div>
          );
        }
        if (vision.mode === 'book') {
          return (
            <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-950/25 p-3 text-[11px] leading-relaxed text-slate-200">
              <p>
                <strong className="text-cyan-300">Resumo do livro:</strong>{' '}
                {toSafeDisplayText(vision.basicSummary)}
              </p>
              <p>
                <strong className="text-emerald-300">Reflexões &amp; bem-estar:</strong>{' '}
                {toSafeDisplayText(vision.opinionsAndReflections)}
              </p>
            </div>
          );
        }
        return null;
      })()}

      {/* Métricas estruturadas no padrão do card de referência */}
      <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-navy-600/80 bg-navy-950/70 p-3">
        <div>
          <p className="text-[11px] text-slate-400">Tipo</p>
          <p className="mt-0.5 text-xs font-semibold text-slate-100">{theme.label}</p>
        </div>
        <div>
          <p className="text-[11px] text-slate-400">
            {node.type === 'SOLUTION' || node.type === 'HABIT' ? 'Eficácia' : 'Intensidade'}
          </p>
          <p className="mt-0.5 text-sm font-extrabold" style={{ color: theme.color }}>
            {efficacyPercent}%{' '}
            <span className="text-[11px] font-medium text-slate-400">
              ({node.intensity}/10)
            </span>
          </p>
        </div>
        <div className="col-span-2">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-navy-700">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.max(12, Math.min(100, efficacyPercent))}%`,
                backgroundColor: theme.color,
              }}
            />
          </div>
          {dominantEmotion && (
            <p className="mt-1.5 text-[11px] text-slate-300">
              Estado: <strong className="font-semibold text-white">{dominantEmotion}</strong>
            </p>
          )}
        </div>
      </div>

      {/* Conexão Forte */}
      {strongestConnection && (
        <div>
          <p className="text-[11px] text-slate-400">Conexão Forte</p>
          <p className="mt-0.5 break-words text-xs font-semibold text-cyan-200">
            {strongestConnection}
          </p>
        </div>
      )}

      {/* Localização exata associada ao nó (quando presente) */}
      {nodeLocation && (
        <div
          data-testid="neural-node-location"
          className="rounded-xl border border-emerald-500/40 bg-navy-950/80 p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              Local Exato do Check-in
            </span>
            {nodeLocation.confirmedBy && (
              <span className="rounded-full bg-emerald-950/80 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                {nodeLocation.confirmedBy === 'geofence'
                  ? 'Confirmado via GPS'
                  : 'Confirmado manualmente'}
              </span>
            )}
          </div>
          <p className="mt-1 break-words text-xs font-semibold text-slate-100">
            {nodeLocation.name}
          </p>
          {nodeLocation.addressLabel && (
            <p className="mt-0.5 break-words text-[11px] text-slate-300">
              Endereço / Bairro: {nodeLocation.addressLabel}
            </p>
          )}
          <p className="mt-0.5 text-[11px] text-cyan-200/90">
            Horário do check-in: {formatNodeDateTime(node.createdAt)}
          </p>
          {(nodeLocation.approxCoords ||
            (typeof nodeLocation.latitude === 'number' &&
              typeof nodeLocation.longitude === 'number')) && (
            <p className="mt-0.5 text-[11px] text-slate-400">
              Coordenadas:{' '}
              {nodeLocation.approxCoords
                ? nodeLocation.approxCoords
                : `${(nodeLocation.latitude ?? 0).toFixed(5)}, ${(nodeLocation.longitude ?? 0).toFixed(5)}`}
              {typeof nodeLocation.distanceMeters === 'number'
                ? ` • ${nodeLocation.distanceMeters}m do ponto`
                : ''}
            </p>
          )}
          {nativeMapLink?.url && (
            <div className="mt-2.5 space-y-1.5 border-t border-emerald-500/20 pt-2">
              <a
                href={nativeMapLink.url}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="open-native-map-button"
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-sky-500"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                <span>Abrir no mapa do celular ({nativeMapLink.appLabel})</span>
              </a>
              <p className="flex items-start gap-1 text-[10px] leading-snug text-slate-400">
                <Info className="mt-0.5 h-3 w-3 shrink-0 text-sky-400" />
                <span>{NATIVE_MAPS_LIMITATION_NOTICE}</span>
              </p>
            </div>
          )}
        </div>
      )}

      {/* Cruzamento com Conversas da Bia */}
      {(() => {
        const nodeTs = new Date(node.createdAt).getTime();
        const locKeyword = nodeLocation?.name?.toLowerCase() ?? '';
        const relatedBiaNodes = allNodes
          .filter((other) => {
            if (other.id === node.id) return false;
            const otherMeta = (other.metadata ?? {}) as Record<string, unknown>;
            const isBiaConversation =
              otherMeta.source === 'agent_conversation' ||
              otherMeta.source === 'chat_session' ||
              otherMeta.source === 'whatsapp_reply';
            const otherTs = new Date(other.createdAt).getTime();
            const within24h =
              !Number.isNaN(nodeTs) &&
              !Number.isNaN(otherTs) &&
              Math.abs(otherTs - nodeTs) <= 24 * 60 * 60 * 1000;
            const mentionsLocation =
              Boolean(locKeyword) &&
              (other.label.toLowerCase().includes(locKeyword) ||
                (other.description ?? '').toLowerCase().includes(locKeyword));

            return (isBiaConversation && (within24h || mentionsLocation)) || mentionsLocation;
          })
          .slice(0, 3);

        return (
          <div
            data-testid="bia-cross-reference-box"
            className="rounded-xl border border-indigo-400/35 bg-indigo-950/35 p-3"
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-200">
              <MessageCircleHeart className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
              Cruzamento com Conversas da Bia
            </div>
            {relatedBiaNodes.length > 0 ? (
              <ul className="mt-2 space-y-1.5">
                {relatedBiaNodes.map((biaNode) => (
                  <li key={biaNode.id}>
                    <button
                      type="button"
                      onClick={() => onSelectRelated(biaNode)}
                      className="block w-full rounded-lg border border-indigo-400/25 bg-[#091730]/85 px-2.5 py-2 text-left transition hover:border-cyan-400/60"
                    >
                      <p className="truncate text-[11px] font-bold text-white">
                        {toSafeDisplayText(biaNode.label)}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[10px] text-slate-300">
                        {toMinimalDisplayDescription(biaNode.description, 12)}
                      </p>
                      <p className="mt-0.5 text-[10px] font-semibold text-cyan-300">
                        {formatNodeDateTime(biaNode.createdAt)}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                {nodeLocation
                  ? `Ainda sem conversa direta com a Bia ligada a "${nodeLocation.name}". Ao conversar com a Bia sobre este local ou sentimento, o cruzamento aparecerá aqui automaticamente.`
                  : 'Converse com a Bia sobre este momento para cruzar padrões emocionais com seus locais e rotinas.'}
              </p>
            )}
          </div>
        );
      })()}

      {/* Insight Preditivo / Prático */}
      <div className="rounded-xl border border-cyan-500/35 bg-cyan-950/35 p-3">
        <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-300">
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          Insight Prático &amp; Preditivo
        </div>
        {nodeThemeLabel && (
          <p className="mt-1 text-[11px] font-semibold text-cyan-200">
            Tema: {nodeThemeLabel}
          </p>
        )}
        <p className="mt-1 break-words text-xs leading-relaxed text-slate-200">
          {practicalInsight || insight}
        </p>
      </div>

      {/* Descrição Minimalista + Detalhes Completos */}
      <div>
        <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Resumo Minimalista
        </h4>
        <p className="mt-1 break-words text-xs font-medium leading-relaxed text-slate-100">
          {minimalDescription}
        </p>
        {fullDetails && fullDetails !== minimalDescription && (
          <details className="mt-1.5">
            <summary className="cursor-pointer text-[11px] font-semibold text-cyan-300 hover:underline">
              Ver detalhes completos
            </summary>
            <p className="mt-1 whitespace-pre-wrap break-words rounded-lg border border-navy-600/80 bg-navy-950/60 p-2 text-[11px] leading-relaxed text-slate-300">
              {fullDetails}
            </p>
          </details>
        )}
      </div>

      {/* Conexões navegáveis */}
      <div className="space-y-1.5">
        <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Sinapses Conectadas ({connections.length})
        </h4>
        {connections.length === 0 ? (
          <p className="text-xs text-slate-400">
            Sem conexões diretas registradas ainda.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {connections.map(({ edge, relatedNode }) => {
              const relatedTheme =
                NODE_CATEGORY_THEMES[relatedNode.type] ?? NODE_CATEGORY_THEMES.MOOD_CHECK;
              return (
                <li key={edge.id}>
                  <button
                    type="button"
                    onClick={() => onSelectRelated(relatedNode)}
                    className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-navy-600 bg-navy-900/90 px-3 py-2 text-left transition hover:border-cyan-400/70 hover:bg-navy-800"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-100">
                        {toSafeDisplayText(relatedNode.label)}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {getEdgeRelationBadge(edge)} • força {edge.weight.toFixed(1)}
                      </p>
                    </div>
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${relatedTheme.dotClass}`}
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
});

/**
 * Gizmo vetorial 3D (X, Y, Z) no canto superior esquerdo, fiel ao layout de referência.
 */
const AxisGizmoXYZ = memo(function AxisGizmoXYZ() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none rounded-xl bg-[#050B18]/50 p-1.5 backdrop-blur-sm"
    >
      <svg width="56" height="56" viewBox="0 0 64 64" fill="none">
        {/* Eixo Y (Verde) */}
        <line x1="32" y1="36" x2="32" y2="10" stroke="#10B981" strokeWidth="2" />
        <polygon points="32,6 28,13 36,13" fill="#10B981" />
        <text x="36" y="13" fill="#10B981" fontSize="10" fontWeight="700">
          Y
        </text>
        {/* Eixo X (Coral) */}
        <line x1="32" y1="36" x2="54" y2="48" stroke="#EF4444" strokeWidth="2" />
        <polygon points="58,50 50,49 54,43" fill="#EF4444" />
        <text x="53" y="42" fill="#EF4444" fontSize="10" fontWeight="700">
          X
        </text>
        {/* Eixo Z (Ciano) */}
        <line x1="32" y1="36" x2="10" y2="48" stroke="#38BDF8" strokeWidth="2" />
        <polygon points="6,50 10,43 14,49" fill="#38BDF8" />
        <text x="5" y="42" fill="#38BDF8" fontSize="10" fontWeight="700">
          Z
        </text>
        <circle cx="32" cy="36" r="2.5" fill="#E2E8F0" />
      </svg>
    </div>
  );
});

export function NeuralNetwork3D({
  initialData = null,
  initialViewMode,
  initialFilterType = 'ALL',
  focusNodeId,
  limit = 200,
  initialDomainTab = 'all',
}: NeuralNetwork3DProps) {
  const [graphData, setGraphData] = useState<NeuralGraphResponse | null>(initialData);
  const [isLoading, setIsLoading] = useState<boolean>(!initialData);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [webglSupported, setWebglSupported] = useState<boolean>(() => detectWebGLSupport());
  const [viewMode, setViewMode] = useState<'3d' | 'list'>(() => {
    if (initialViewMode) return initialViewMode;
    return detectWebGLSupport() ? '3d' : 'list';
  });

  const [selectedType, setSelectedType] = useState<FilterNodeType>(initialFilterType);
  const [domainTab, setDomainTab] = useState<'all' | 'workouts'>(initialDomainTab);
  const [timelinePeriod, setTimelinePeriod] = useState<TimelinePeriod>('all');
  const [timelineScrubIndex, setTimelineScrubIndex] = useState<number | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [hoverTooltip, setHoverTooltip] = useState<HoverTooltipState | null>(null);
  const locationCheckin = useOptionalLocationCheckin();
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [isSyncingRoutine, setIsSyncingRoutine] = useState<boolean>(false);
  const [isSyncingNow, setIsSyncingNow] = useState<boolean>(false);
  const [syncNowFeedback, setSyncNowFeedback] = useState<string | null>(null);
  const [isConfirmingNode, setIsConfirmingNode] = useState<boolean>(false);
  const [nodeStatusFeedback, setNodeStatusFeedback] = useState<string | null>(null);
  const [liveFocusNodeId, setLiveFocusNodeId] = useState<string | undefined>(focusNodeId);
  const [photoModal, setPhotoModal] = useState<{
    open: boolean;
    mode: VisionMode;
    nodeId?: string;
    locationName?: string;
  }>({ open: false, mode: 'workout' });

  // Áudio ambiente suave pré-definido ou Mudo (Web Audio API) salvo em localStorage
  const ambientAudioRef = useRef<NeuralAmbientAudioEngine | null>(null);
  const [ambientPreset, setAmbientPreset] = useState<AmbientSoundPreset>(() =>
    getSavedAmbientPreset()
  );
  const [isAmbientMuted, setIsAmbientMuted] = useState<boolean>(
    () => getSavedAmbientPreset() === 'mute'
  );
  const [isAmbientActive, setIsAmbientActive] = useState<boolean>(false);
  const [ambientVolume, setAmbientVolume] = useState<number>(35);

  useEffect(() => {
    setLiveFocusNodeId(focusNodeId);
  }, [focusNodeId]);

  useEffect(() => {
    setNodeStatusFeedback(null);
  }, [selectedNodeId]);

  useEffect(() => {
    if (!NeuralAmbientAudioEngine.isSupported()) return;
    const engine = new NeuralAmbientAudioEngine();
    ambientAudioRef.current = engine;
    engine.setVolume(ambientVolume / 100);

    let unlocked = false;
    const initialPreset = getSavedAmbientPreset();
    const tryStartAmbient = async () => {
      if (unlocked || initialPreset === 'mute') return;
      const started = await engine.setPreset(initialPreset);
      if (started) {
        unlocked = true;
        setIsAmbientActive(true);
        setIsAmbientMuted(false);
      }
    };

    void tryStartAmbient();

    const onFirstInteraction = () => {
      if (!unlocked) {
        void tryStartAmbient();
      }
    };
    window.addEventListener('pointerdown', onFirstInteraction, { once: true });

    return () => {
      window.removeEventListener('pointerdown', onFirstInteraction);
      engine.pause();
      engine.dispose();
      ambientAudioRef.current = null;
      setIsAmbientActive(false);
    };
    // Inicializa apenas ao entrar na tela da Rede Neural 3D e encerra ao sair
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectAmbientPreset = useCallback(
    async (nextPreset: AmbientSoundPreset) => {
      setAmbientPreset(nextPreset);
      saveAmbientPreset(nextPreset);
      const engine = ambientAudioRef.current;

      if (nextPreset === 'mute') {
        engine?.setMuted(true);
        engine?.pause();
        setIsAmbientMuted(true);
        setIsAmbientActive(false);
        return;
      }

      setIsAmbientMuted(false);
      if (!engine) {
        setIsAmbientActive(true);
        return;
      }
      engine.setVolume(Math.max(0.15, ambientVolume / 100));
      const started = await engine.setPreset(nextPreset);
      setIsAmbientActive(started || true);
    },
    [ambientVolume]
  );

  const handleToggleAmbientAudio = useCallback(async () => {
    if (ambientPreset !== 'mute' && !isAmbientMuted) {
      await handleSelectAmbientPreset('mute');
    } else {
      await handleSelectAmbientPreset('soft_pad');
    }
  }, [ambientPreset, isAmbientMuted, handleSelectAmbientPreset]);

  const handleAmbientVolumeChange = useCallback((nextPercent: number) => {
    const clamped = Math.max(0, Math.min(100, nextPercent));
    setAmbientVolume(clamped);
    const engine = ambientAudioRef.current;
    if (!engine) return;
    if (clamped === 0) {
      engine.setMuted(true);
      setIsAmbientMuted(true);
    } else {
      engine.setMuted(false);
      engine.setVolume(clamped / 100);
      setIsAmbientMuted(false);
    }
  }, []);

  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const nodeLabelElsRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const edgeLabelElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const cameraFocusTargetRef = useRef<{
    cameraPos: THREE.Vector3;
    lookAt: THREE.Vector3;
  } | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const positionedNodesRef = useRef<PositionedNeuralNode[]>([]);
  const autoRotateRef = useRef<boolean>(autoRotate);
  const graphMutationVersionRef = useRef<number>(0);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  useEffect(() => {
    if (initialViewMode) {
      setViewMode(initialViewMode === '3d' && !webglSupported ? 'list' : initialViewMode);
    }
  }, [initialViewMode, webglSupported]);

  useEffect(() => {
    setSelectedType(initialFilterType);
  }, [initialFilterType]);

  useEffect(() => {
    setDomainTab(initialDomainTab);
  }, [initialDomainTab]);

  const loadGraph = useCallback(
    async (options?: { silent?: boolean }) => {
      const requestVersion = graphMutationVersionRef.current;
      if (!options?.silent) {
        setIsLoading(true);
      }
      setErrorMessage(null);
      try {
        const data = await api.getNeuralGraph({ limit });
        // Evita que um refetch antigo sobrescreva confirmações mais recentes feitas pelo usuário
        if (graphMutationVersionRef.current === requestVersion) {
          setGraphData(data);
        }
      } catch (err) {
        if (!options?.silent) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar sua rede neural agora.';
          setErrorMessage(msg);
        }
      } finally {
        if (!options?.silent) {
          setIsLoading(false);
        }
      }
    },
    [limit]
  );

  useEffect(() => {
    if (!initialData) {
      void loadGraph();
    }
  }, [initialData, loadGraph]);

  // Atualiza automaticamente a Rede Neural 3D quando o popup In-App registra um novo relato
  useEffect(() => {
    if (initialData) return;
    const handleNeuralUpdated = (event: Event) => {
      const custom = event as CustomEvent<{ focusNodeId?: string }>;
      if (custom.detail?.focusNodeId) {
        setLiveFocusNodeId(custom.detail.focusNodeId);
      }
      void loadGraph({ silent: true });
    };
    window.addEventListener('respira:neural-updated', handleNeuralUpdated);
    return () => window.removeEventListener('respira:neural-updated', handleNeuralUpdated);
  }, [initialData, loadGraph]);

  const handleSyncRoutineNow = useCallback(async () => {
    setIsSyncingRoutine(true);
    try {
      await api.syncNeuralProgress({
        referenceTime: new Date().toISOString(),
        checkMissed: true,
      });
      await loadGraph({ silent: true });
    } catch {
      // Mantém estado atual se offline
    } finally {
      setIsSyncingRoutine(false);
    }
  }, [loadGraph]);

  const handleManualSyncNow = useCallback(async () => {
    if (isSyncingNow) return;
    setIsSyncingNow(true);
    setSyncNowFeedback(null);
    try {
      if (locationCheckin) {
        const res = await locationCheckin.syncNow();
        setSyncNowFeedback(res.message);
      } else {
        await api.syncNeuralProgress({
          referenceTime: new Date().toISOString(),
          checkMissed: true,
        });
        setSyncNowFeedback('Rede Neural 3D e linha do tempo sincronizadas!');
      }
      await loadGraph({ silent: true });
      window.setTimeout(() => setSyncNowFeedback(null), 4500);
    } catch {
      setSyncNowFeedback('Não foi possível sincronizar agora. Tente novamente.');
    } finally {
      setIsSyncingNow(false);
    }
  }, [isSyncingNow, locationCheckin, loadGraph]);

  const handleToggleNodeStatus = useCallback(
    async (node: NeuralNode, nextStatus: 'confirmed' | 'pending') => {
      setIsConfirmingNode(true);
      setNodeStatusFeedback(null);
      graphMutationVersionRef.current += 1;
      const nowIso = new Date().toISOString();

      try {
        const res = await api.updateNodeStatus(node.id, {
          status: nextStatus,
          confirmedAt: nextStatus === 'confirmed' ? nowIso : undefined,
          confirmedBy: 'manual',
        });

        const updatedNode: NeuralNode = res?.node ?? {
          ...node,
          intensity: nextStatus === 'confirmed' ? Math.max(node.intensity, 8) : Math.min(node.intensity, 6),
          metadata: {
            ...((node.metadata ?? {}) as Record<string, unknown>),
            status: nextStatus,
            ...(nextStatus === 'confirmed'
              ? { confirmedAt: nowIso, confirmedBy: 'manual' }
              : { confirmedAt: undefined }),
          },
        };

        // Atualização imediata no estado local sem desmontar o canvas 3D ou o drawer
        setGraphData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            nodes: prev.nodes.map((item) => (item.id === node.id ? updatedNode : item)),
            meta: {
              ...prev.meta,
              predictiveMetrics: res?.predictiveMetrics ?? prev.meta.predictiveMetrics,
            },
          };
        });

        setNodeStatusFeedback(
          nextStatus === 'confirmed'
            ? 'Atividade confirmada e salva no banco!'
            : 'Atividade marcada como pendente.'
        );

        window.dispatchEvent(new Event('respira:routines-updated'));

        if (!initialData) {
          void loadGraph({ silent: true });
        }
      } catch {
        setNodeStatusFeedback('Não foi possível salvar agora. Verifique sua conexão e tente novamente.');
      } finally {
        setIsConfirmingNode(false);
      }
    },
    [initialData, loadGraph]
  );

  const allNodes = graphData?.nodes ?? [];
  const allEdges = graphData?.edges ?? [];
  const predictiveMetrics = graphData?.meta?.predictiveMetrics;

  // Avalia índice de ansiedade recente nos nós da Rede Neural e aciona popup preventivo em índice alto
  const anxietyAssessment = useMemo(
    () => computeAnxietyIndex({ nodes: allNodes }),
    [allNodes]
  );

  useEffect(() => {
    if (anxietyAssessment.shouldTriggerPopup && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('respira:anxiety-alert', { detail: anxietyAssessment })
      );
    }
  }, [anxietyAssessment]);

  const periodFilteredNodes = useMemo(
    () => filterNodesByPeriod(allNodes, timelinePeriod),
    [allNodes, timelinePeriod]
  );

  const visibleNodes = useMemo(() => {
    if (selectedType === 'ALL') return periodFilteredNodes;
    return periodFilteredNodes.filter((n) => n.type === selectedType);
  }, [periodFilteredNodes, selectedType]);

  const visibleNodeIdSet = useMemo(
    () => new Set(visibleNodes.map((n) => n.id)),
    [visibleNodes]
  );

  const visibleEdges = useMemo(
    () =>
      allEdges.filter(
        (e) => visibleNodeIdSet.has(e.sourceNodeId) && visibleNodeIdSet.has(e.targetNodeId)
      ),
    [allEdges, visibleNodeIdSet]
  );

  const positionedNodes = useMemo(
    () => computeNeural3DLayout(visibleNodes),
    [visibleNodes]
  );

  const dayLabels = useMemo(() => getLastSevenDayLabels(), []);

  useEffect(() => {
    positionedNodesRef.current = positionedNodes;
  }, [positionedNodes]);

  // Foco automático seguro via deep link (?focusNodeId=<id>) ou evento em tempo real — apenas se o nó pertencer ao usuário autenticado
  const activeFocusNodeId = liveFocusNodeId ?? focusNodeId;
  useEffect(() => {
    if (!activeFocusNodeId || allNodes.length === 0) return;
    const match = allNodes.find((n) => n.id === activeFocusNodeId);
    if (!match) return;
    setSelectedNodeId(match.id);
    const idx = visibleNodes.findIndex((n) => n.id === match.id);
    if (idx >= 0) {
      setTimelineScrubIndex(idx);
    }
    const target = positionedNodesRef.current.find((p) => p.node.id === match.id);
    if (target) {
      setAutoRotate(false);
      cameraFocusTargetRef.current = {
        cameraPos: new THREE.Vector3(target.x + 9, target.y + 7, target.z + 28),
        lookAt: new THREE.Vector3(target.x, target.y, target.z),
      };
    }
  }, [activeFocusNodeId, allNodes, visibleNodes]);

  // Em telas desktop, pré-seleciona o nó principal de solução/hábito se nenhum estiver selecionado ainda
  useEffect(() => {
    if (
      !selectedNodeId &&
      !focusNodeId &&
      visibleNodes.length > 0 &&
      typeof window !== 'undefined' &&
      window.innerWidth >= 1024
    ) {
      const preferred =
        visibleNodes.find((n) => n.type === 'SOLUTION') ??
        visibleNodes[visibleNodes.length - 1];
      if (preferred) {
        setSelectedNodeId(preferred.id);
      }
    }
  }, [visibleNodes, selectedNodeId, focusNodeId]);

  useEffect(() => {
    if (
      timelineScrubIndex !== null &&
      (visibleNodes.length === 0 || timelineScrubIndex >= visibleNodes.length)
    ) {
      setTimelineScrubIndex(null);
    }
  }, [visibleNodes.length, timelineScrubIndex]);

  const activeScrubNode =
    timelineScrubIndex !== null && visibleNodes[timelineScrubIndex]
      ? visibleNodes[timelineScrubIndex]
      : null;

  const selectedNode = useMemo(
    () => allNodes.find((n) => n.id === selectedNodeId) ?? null,
    [allNodes, selectedNodeId]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedNodeId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const focusCameraOnNode = useCallback((nodeId: string) => {
    const target = positionedNodesRef.current.find((p) => p.node.id === nodeId);
    if (!target) return;
    setAutoRotate(false);
    cameraFocusTargetRef.current = {
      cameraPos: new THREE.Vector3(target.x + 9, target.y + 7, target.z + 28),
      lookAt: new THREE.Vector3(target.x, target.y, target.z),
    };
  }, []);

  const handleSelectNode = useCallback(
    (node: NeuralNode) => {
      setSelectedNodeId(node.id);
      const idx = visibleNodes.findIndex((n) => n.id === node.id);
      if (idx >= 0) {
        setTimelineScrubIndex(idx);
      }
      focusCameraOnNode(node.id);
    },
    [visibleNodes, focusCameraOnNode]
  );

  const handleZoomByFactor = useCallback((factor: number) => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    const dir = camera.position.clone().sub(controls.target);
    const nextDist = Math.max(16, Math.min(165, dir.length() * factor));
    dir.setLength(nextDist);
    cameraFocusTargetRef.current = {
      cameraPos: controls.target.clone().add(dir),
      lookAt: controls.target.clone(),
    };
  }, []);

  const handleResetCameraOrFocusToday = useCallback(() => {
    const latest = positionedNodesRef.current[positionedNodesRef.current.length - 1];
    if (latest) {
      cameraFocusTargetRef.current = {
        cameraPos: new THREE.Vector3(latest.x * 0.35 + 6, 12, 62),
        lookAt: new THREE.Vector3(latest.x * 0.25, 2, 0),
      };
    } else {
      cameraFocusTargetRef.current = {
        cameraPos: new THREE.Vector3(0, 12, 66),
        lookAt: new THREE.Vector3(0, 2, 0),
      };
    }
  }, []);

  // =========================================================================
  // Motor Three.js / WebGL — Malha Sináptica Densa + Polígonos Translúcidos + Projeção 2D
  // =========================================================================
  useEffect(() => {
    if (viewMode !== '3d' || !webglSupported || visibleNodes.length === 0) {
      return;
    }

    const container = canvasContainerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglSupported(false);
      setViewMode('list');
      return;
    }

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 380);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 600);
    camera.position.set(0, 12, 68);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 16;
    controls.maxDistance = 165;
    controls.rotateSpeed = 0.65;
    controls.zoomSpeed = 0.9;
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 0.45;
    controlsRef.current = controls;

    // Iluminação espacial azul-marinho
    const ambientLight = new THREE.AmbientLight(0xdbeafe, 0.9);
    scene.add(ambientLight);

    const keyLight = new THREE.PointLight(0x38bdf8, 1.8, 280);
    keyLight.position.set(35, 45, 55);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x10b981, 1.1, 240);
    rimLight.position.set(-45, -18, -35);
    scene.add(rimLight);

    const disposables: Array<{ dispose: () => void }> = [];

    // Grade de perspectiva sutil na base
    const grid = new THREE.GridHelper(130, 26, 0x163864, 0x0d2140);
    grid.position.set(0, -24, 0);
    if (Array.isArray(grid.material)) {
      grid.material.forEach((m) => {
        m.transparent = true;
        m.opacity = 0.28;
      });
    } else {
      grid.material.transparent = true;
      grid.material.opacity = 0.28;
    }
    scene.add(grid);
    disposables.push(grid.geometry);

    // -----------------------------------------------------------------------
    // 1. MALHA SINÁPTICA DENSA DE FUNDO (44 sub-nós + linhas + triângulos translúcidos)
    // -----------------------------------------------------------------------
    const subNodeCount = 44;
    const subNodeVectors: THREE.Vector3[] = [];
    for (let i = 0; i < subNodeCount; i += 1) {
      // Distribuição determinística em formato de cérebro/constelação neural
      const t = i / subNodeCount;
      const phi = Math.acos(1 - 2 * ((i + 0.5) / subNodeCount));
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const rx = 44 * (0.65 + (i % 5) * 0.11);
      const ry = 22 * (0.7 + ((i * 3) % 4) * 0.12);
      const rz = 24 * (0.65 + ((i * 7) % 5) * 0.1);
      subNodeVectors.push(
        new THREE.Vector3(
          rx * Math.sin(phi) * Math.cos(theta) * (0.85 + Math.sin(t * 6) * 0.15),
          ry * Math.cos(phi) + 2,
          rz * Math.sin(phi) * Math.sin(theta)
        )
      );
    }

    const subSphereGeo = new THREE.SphereGeometry(0.45, 10, 10);
    const subSphereMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.78,
    });
    disposables.push(subSphereGeo, subSphereMat);

    for (const vec of subNodeVectors) {
      const dot = new THREE.Mesh(subSphereGeo, subSphereMat);
      dot.position.copy(vec);
      scene.add(dot);
    }

    // Conecta sub-nós próximos formando linhas sinápticas e triângulos translúcidos
    const allAnchorVectors = [
      ...subNodeVectors,
      ...positionedNodes.map((p) => new THREE.Vector3(p.x, p.y, p.z)),
    ];

    const meshLinePositions: number[] = [];
    const trianglePositions: number[] = [];
    const maxConnectDist = 23;

    for (let i = 0; i < allAnchorVectors.length; i += 1) {
      const a = allAnchorVectors[i];
      const neighbors: THREE.Vector3[] = [];
      for (let j = i + 1; j < allAnchorVectors.length; j += 1) {
        const b = allAnchorVectors[j];
        const dist = a.distanceTo(b);
        if (dist < maxConnectDist && neighbors.length < 4) {
          meshLinePositions.push(a.x, a.y, a.z, b.x, b.y, b.z);
          neighbors.push(b);
        }
      }
      // Forma polígonos/triângulos translúcidos entre pares de vizinhos próximos
      if (neighbors.length >= 2 && trianglePositions.length < 180 * 9) {
        for (let k = 0; k < neighbors.length - 1; k += 1) {
          const n1 = neighbors[k];
          const n2 = neighbors[k + 1];
          if (n1.distanceTo(n2) < maxConnectDist * 1.15) {
            trianglePositions.push(a.x, a.y, a.z, n1.x, n1.y, n1.z, n2.x, n2.y, n2.z);
          }
        }
      }
    }

    const synapticLinesGeo = new THREE.BufferGeometry();
    synapticLinesGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(meshLinePositions, 3)
    );
    const synapticLinesMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
    });
    scene.add(new THREE.LineSegments(synapticLinesGeo, synapticLinesMat));
    disposables.push(synapticLinesGeo, synapticLinesMat);

    if (trianglePositions.length > 0) {
      const polyGeo = new THREE.BufferGeometry();
      polyGeo.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(trianglePositions, 3)
      );
      const polyMat = new THREE.MeshBasicMaterial({
        color: 0x0ea5e9,
        transparent: true,
        opacity: 0.045,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      scene.add(new THREE.Mesh(polyGeo, polyMat));
      disposables.push(polyGeo, polyMat);
    }

    // -----------------------------------------------------------------------
    // 2. NÓS ATIVOS COLORIDOS COM GLOW DUPLO (Confirmados vs Previstos/Pendentes)
    // -----------------------------------------------------------------------
    const posById = new Map<string, PositionedNeuralNode>();
    const interactiveMeshes: THREE.Mesh[] = [];
    const haloMeshes: THREE.Mesh[] = [];

    for (const item of positionedNodes) {
      posById.set(item.node.id, item);

      const pending = isNodePending(item.node);
      const isSelected = item.node.id === selectedNodeId;
      const isScrubHighlighted =
        activeScrubNode !== null && item.node.id === activeScrubNode.id;
      const dimOthers =
        activeScrubNode !== null && !isScrubHighlighted && !isSelected;

      const sphereGeo = new THREE.SphereGeometry(item.radius, 28, 28);
      const sphereMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(item.color),
        emissive: new THREE.Color(item.color),
        emissiveIntensity: isSelected
          ? 1.15
          : pending
            ? 0.35
            : isScrubHighlighted
              ? 0.95
              : 0.75,
        roughness: 0.2,
        metalness: 0.1,
        transparent: true,
        opacity: dimOthers ? 0.32 : pending ? 0.55 : 0.98,
      });

      const mesh = new THREE.Mesh(sphereGeo, sphereMat);
      mesh.position.set(item.x, item.y, item.z);
      mesh.userData = { node: item.node };
      scene.add(mesh);
      interactiveMeshes.push(mesh);
      disposables.push(sphereGeo, sphereMat);

      // Halo interno brilhante
      const haloGeo = new THREE.SphereGeometry(
        item.radius * (isSelected ? 1.95 : pending ? 1.35 : 1.58),
        18,
        18
      );
      const haloMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(item.color),
        transparent: true,
        opacity: isSelected ? 0.34 : dimOthers ? 0.04 : pending ? 0.09 : 0.18,
        depthWrite: false,
      });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.copy(mesh.position);
      scene.add(halo);
      haloMeshes.push(halo);
      disposables.push(haloGeo, haloMat);

      // Anel extra de foco para o nó selecionado (idêntico ao nó central da referência)
      if (isSelected) {
        const ringGeo = new THREE.RingGeometry(item.radius * 2.1, item.radius * 2.35, 32);
        const ringMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(item.color),
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.copy(mesh.position);
        scene.add(ring);
        haloMeshes.push(ring);
        disposables.push(ringGeo, ringMat);
      }
    }

    // -----------------------------------------------------------------------
    // 2.5 CONEXÕES CRONOLÓGICAS SEQUENCIAIS (Espinha dorsal da Linha do Tempo 3D)
    // -----------------------------------------------------------------------
    if (positionedNodes.length >= 2) {
      const chronoVectors = positionedNodes.map(
        (p) => new THREE.Vector3(p.x, p.y, p.z)
      );
      const chronoCurve = new THREE.CatmullRomCurve3(chronoVectors);
      const chronoPoints = chronoCurve.getPoints(Math.min(180, positionedNodes.length * 16));
      const chronoGeo = new THREE.BufferGeometry().setFromPoints(chronoPoints);
      const chronoMat = new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.48,
      });
      const chronoLine = new THREE.Line(chronoGeo, chronoMat);
      scene.add(chronoLine);
      disposables.push(chronoGeo, chronoMat);
    }

    // -----------------------------------------------------------------------
    // 3. SINAPSES PRINCIPAIS ROTULADAS (Tubos luminosos proporcionais ao weight)
    // -----------------------------------------------------------------------
    const edgeMidpoints: Array<{ edgeId: string; position: THREE.Vector3 }> = [];

    for (const edge of visibleEdges) {
      const source = posById.get(edge.sourceNodeId);
      const target = posById.get(edge.targetNodeId);
      if (!source || !target) continue;

      const start = new THREE.Vector3(source.x, source.y, source.z);
      const end = new THREE.Vector3(target.x, target.y, target.z);
      const mid = start
        .clone()
        .add(end)
        .multiplyScalar(0.5)
        .add(new THREE.Vector3(0, 1.8, 1.2));

      edgeMidpoints.push({ edgeId: edge.id, position: mid });

      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const tubeRadius = Math.min(0.42, 0.12 + Math.max(0.5, edge.weight) * 0.075);
      const tubeGeo = new THREE.TubeGeometry(curve, 20, tubeRadius, 8, false);
      const edgeColor = RELATION_COLORS[edge.relationType] ?? '#38BDF8';
      const touchesSelected =
        selectedNodeId !== null &&
        (edge.sourceNodeId === selectedNodeId || edge.targetNodeId === selectedNodeId);

      const tubeMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(edgeColor),
        transparent: true,
        opacity: touchesSelected ? 0.95 : 0.62,
      });

      scene.add(new THREE.Mesh(tubeGeo, tubeMat));
      disposables.push(tubeGeo, tubeMat);
    }

    // Raycaster para hover (desktop) e clique/toque (desktop + mobile)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos: { x: number; y: number } | null = null;

    const getHitNode = (clientX: number, clientY: number): NeuralNode | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length > 0 && hits[0].object.userData?.node) {
        return hits[0].object.userData.node as NeuralNode;
      }
      return null;
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const hit = getHitNode(event.clientX, event.clientY);
      if (hit) {
        const rect = container.getBoundingClientRect();
        renderer.domElement.style.cursor = 'pointer';
        setHoverTooltip({
          node: hit,
          x: Math.max(12, Math.min(rect.width - 230, event.clientX - rect.left + 14)),
          y: Math.max(12, Math.min(rect.height - 96, event.clientY - rect.top - 12)),
        });
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoverTooltip(null);
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      pointerDownPos = { x: event.clientX, y: event.clientY };
      cameraFocusTargetRef.current = null;
    };

    const onPointerUp = (event: PointerEvent) => {
      if (!pointerDownPos) return;
      const dx = event.clientX - pointerDownPos.x;
      const dy = event.clientY - pointerDownPos.y;
      pointerDownPos = null;
      if (Math.hypot(dx, dy) < 9) {
        const hit = getHitNode(event.clientX, event.clientY);
        if (hit) {
          handleSelectNode(hit);
        }
      }
    };

    const onPointerLeave = () => {
      setHoverTooltip(null);
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    const handleResize = () => {
      const nextW = Math.max(container.clientWidth, 280);
      const nextH = Math.max(container.clientHeight, 360);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);

    let animFrameId = 0;
    const clock = new THREE.Clock();
    const projVec = new THREE.Vector3();

    const animate = () => {
      animFrameId = window.requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      haloMeshes.forEach((halo, idx) => {
        const scale = 1 + Math.sin(elapsed * 2.2 + idx) * 0.06;
        halo.scale.setScalar(scale);
        if (halo.geometry.type === 'RingGeometry') {
          halo.lookAt(camera.position);
        }
      });

      if (cameraFocusTargetRef.current) {
        camera.position.lerp(cameraFocusTargetRef.current.cameraPos, 0.08);
        controls.target.lerp(cameraFocusTargetRef.current.lookAt, 0.08);
        if (
          camera.position.distanceTo(cameraFocusTargetRef.current.cameraPos) < 0.45
        ) {
          cameraFocusTargetRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      // Projeta nós e etiquetas de sinapses para o overlay 2D em React (texto puro, 60fps sem re-render)
      const cW = container.clientWidth || width;
      const cH = container.clientHeight || height;

      for (const item of positionedNodes) {
        const el = nodeLabelElsRef.current.get(item.node.id);
        if (!el) continue;
        projVec.set(item.x, item.y + item.radius + 1.2, item.z).project(camera);
        if (projVec.z > 1) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        const sx = (projVec.x * 0.5 + 0.5) * cW;
        const sy = (-projVec.y * 0.5 + 0.5) * cH;
        const inBounds = sx > 18 && sx < cW - 18 && sy > 18 && sy < cH - 18;
        el.style.opacity = inBounds ? (isNodePending(item.node) ? '0.72' : '1') : '0';
        el.style.pointerEvents = inBounds ? 'auto' : 'none';
        el.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0) translate(-50%, -100%)`;
      }

      for (const ep of edgeMidpoints) {
        const el = edgeLabelElsRef.current.get(ep.edgeId);
        if (!el) continue;
        projVec.copy(ep.position).project(camera);
        if (projVec.z > 1) {
          el.style.opacity = '0';
          continue;
        }
        const sx = (projVec.x * 0.5 + 0.5) * cW;
        const sy = (-projVec.y * 0.5 + 0.5) * cH;
        const inBounds = sx > 36 && sx < cW - 36 && sy > 36 && sy < cH - 36;
        el.style.opacity = inBounds ? '0.92' : '0';
        el.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0) translate(-50%, -50%)`;
      }
    };

    animate();

    return () => {
      window.cancelAnimationFrame(animFrameId);
      resizeObserver?.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [
    viewMode,
    webglSupported,
    positionedNodes,
    visibleEdges,
    visibleNodes.length,
    selectedNodeId,
    activeScrubNode,
    handleSelectNode,
  ]);

  // =========================================================================
  // Estados de Loading, Erro e Empty State
  // =========================================================================
  if (isLoading) {
    return (
      <section
        aria-label="Carregando rede neural"
        className="flex min-h-[520px] w-full flex-col items-center justify-center rounded-3xl border border-navy-600/80 bg-gradient-to-b from-[#050B18] to-[#0A162E] p-6 text-center shadow-xl"
      >
        <div className="h-14 w-14 animate-pulse rounded-full bg-cyan-500/20 p-3">
          <Brain className="h-full w-full text-cyan-300" />
        </div>
        <p className="mt-4 text-sm font-semibold text-slate-100">
          Montando sua Rede Neural de Bem-Estar...
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Construindo malha sináptica 3D, hábitos e insights preditivos.
        </p>
      </section>
    );
  }

  if (errorMessage) {
    return (
      <section
        role="alert"
        className="flex min-h-[440px] w-full flex-col items-center justify-center rounded-3xl border border-rose-500/40 bg-[#081226] p-6 text-center shadow-xl"
      >
        <AlertCircle className="h-10 w-10 text-rose-400" />
        <h2 className="mt-3 text-base font-bold text-slate-100">
          Não foi possível carregar sua rede neural
        </h2>
        <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-300">
          {toSafeDisplayText(errorMessage)}
        </p>
        <button
          type="button"
          onClick={() => void loadGraph()}
          className="mt-5 inline-flex min-h-[44px] min-w-[44px] items-center gap-2 rounded-xl bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-500"
        >
          <RefreshCw className="h-4 w-4" />
          Tentar novamente
        </button>
      </section>
    );
  }

  if (allNodes.length === 0) {
    return (
      <section
        aria-label="Rede neural vazia"
        className="flex min-h-[460px] w-full flex-col items-center justify-center rounded-3xl border border-navy-600/80 bg-gradient-to-b from-[#050B18] to-[#0A162E] p-6 text-center shadow-xl"
      >
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-500/15 text-cyan-300">
          <Sparkles className="h-8 w-8" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-slate-100">
          Sua Rede Neural está pronta para nascer
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-300">
          Ainda não há hábitos, gatilhos ou check-ins registrados. Faça sua primeira conversa
          acolhedora ou cadastre uma atividade da rotina para ver suas conexões ganharem vida.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/chat"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-cyan-500"
          >
            <MessageCircleHeart className="h-4 w-4" />
            Fazer primeiro check-in
          </Link>
          <Link
            to="/preferences"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-navy-500 bg-navy-800 px-5 py-2.5 text-sm font-semibold text-slate-100 transition hover:bg-navy-700"
          >
            Configurar rotina
          </Link>
        </div>
      </section>
    );
  }

  const featuredEdges = visibleEdges.slice(0, 6);

  return (
    <section
      aria-label="Rede Neural 3D e Linha do Tempo"
      className="flex w-full max-w-full flex-col gap-3 overflow-x-hidden"
    >
      {/* Navegação por abas internas: Visão Geral (Todos os Nós) vs Treinos da Academia */}
      <div
        role="tablist"
        aria-label="Abas da Rede Neural"
        className="flex flex-wrap items-center gap-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={domainTab === 'all'}
          data-testid="neural-domain-tab-all"
          onClick={() => setDomainTab('all')}
          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
            domainTab === 'all'
              ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-100 shadow-sm'
              : 'border-[#1C355E] bg-[#081327] text-slate-300 hover:border-cyan-400/40 hover:text-white'
          }`}
        >
          <Brain className="h-3.5 w-3.5" />
          <span>Visão Geral (Todos os Nós)</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={domainTab === 'workouts'}
          data-testid="neural-domain-tab-workouts"
          onClick={() => setDomainTab('workouts')}
          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
            domainTab === 'workouts'
              ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100 shadow-sm'
              : 'border-[#1C355E] bg-[#081327] text-slate-300 hover:border-emerald-400/40 hover:text-white'
          }`}
        >
          <Dumbbell className="h-3.5 w-3.5" />
          <span>Treinos da Academia</span>
        </button>
      </div>

      {domainTab === 'workouts' ? (
        <GymWorkoutsPanel nodes={allNodes} onWorkoutMutated={loadGraph} />
      ) : (
        <>
      {/* Palco Principal Azul-Marinho Profundo (#050B18 -> #0A162E) */}
      <div className="relative overflow-hidden rounded-3xl border border-[#172C52] bg-gradient-to-b from-[#050B18] via-[#071124] to-[#0A162E] shadow-2xl">
        {/* Status em tempo real no topo esquerdo */}
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[#122444]/80 bg-[#050B18]/75 px-3.5 py-2.5 backdrop-blur-md sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/35 bg-[#0A1833]/90 px-3 py-1 text-[11px] font-medium text-slate-200">
              <Activity className="h-3.5 w-3.5 text-cyan-400" />
              <span>Análise Preditiva IA:</span>
              <strong className="font-bold text-emerald-400">Ativa</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-[#0A1F2A]/90 px-3 py-1 text-[11px] font-medium text-slate-200">
              <MapPin className="h-3.5 w-3.5 text-emerald-400" />
              <span>Check-in por Localização:</span>
              <strong className="font-bold text-emerald-400">Ativo</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Seletor de Ambiente Sonoro Pré-Definido ou Mudo (Web Audio API, sem som de pássaros) */}
            <div
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#1E3A6E] bg-[#0B1936] px-2.5 py-1.5"
              data-testid="neural-ambient-audio-control"
            >
              <button
                type="button"
                onClick={() => void handleToggleAmbientAudio()}
                data-testid="ambient-mute-button"
                aria-pressed={ambientPreset !== 'mute' && !isAmbientMuted}
                aria-label={
                  ambientPreset !== 'mute' && !isAmbientMuted
                    ? 'Silenciar som ambiente da Rede Neural'
                    : 'Ativar som ambiente da Rede Neural'
                }
                className="inline-flex min-h-[34px] touch-manipulation items-center justify-center rounded-lg p-1.5 text-cyan-200 transition hover:bg-[#132952]"
              >
                {ambientPreset !== 'mute' && !isAmbientMuted && isAmbientActive ? (
                  <Volume2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <VolumeX className="h-4 w-4 text-slate-400" />
                )}
              </button>
              <select
                aria-label="Ambiente sonoro da Rede Neural"
                data-testid="ambient-sound-selector"
                value={ambientPreset}
                onChange={(e) =>
                  void handleSelectAmbientPreset(e.target.value as AmbientSoundPreset)
                }
                className="rounded-lg border border-[#1E3A6E] bg-[#071226] px-2 py-1 text-xs font-semibold text-cyan-100 focus:border-cyan-400 focus:outline-none"
              >
                {AMBIENT_SOUND_PRESETS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.shortLabel}
                  </option>
                ))}
              </select>
              {ambientPreset !== 'mute' && (
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={isAmbientMuted ? 0 : ambientVolume}
                  onChange={(e) => handleAmbientVolumeChange(Number(e.target.value))}
                  aria-label="Volume do som ambiente"
                  className="h-1.5 w-14 cursor-pointer accent-cyan-400"
                />
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleManualSyncNow()}
              disabled={isSyncingNow || Boolean(locationCheckin?.isSyncingLocation)}
              data-testid="sync-now-button"
              className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-sm shadow-cyan-500/20 transition hover:from-cyan-400 hover:to-emerald-400 disabled:opacity-60"
              title="Ler localização atual, sincronizar eventos pendentes com o Neon e atualizar a Rede Neural 3D"
            >
              <RefreshCw
                className={`h-4 w-4 ${
                  isSyncingNow || locationCheckin?.isSyncingLocation ? 'animate-spin' : ''
                }`}
              />
              <span>
                {isSyncingNow || locationCheckin?.isSyncingLocation
                  ? 'Sincronizando...'
                  : 'Sincronizar agora'}
              </span>
            </button>

            {/* Botão direto para Anexar Foto de Treino/Exercícios ou Livro (disponível em 2D e 3D) */}
            <button
              type="button"
              onClick={() => setPhotoModal({ open: true, mode: 'workout' })}
              data-testid="neural-attach-photo-btn"
              className="inline-flex min-h-[44px] min-w-[44px] touch-manipulation items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25"
              title="Anexar foto do treino/exercícios ou livro para analisar e salvar na Rede Neural"
            >
              <Camera className="h-4 w-4" />
              <span>Anexar Foto</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSyncRoutineNow()}
              disabled={isSyncingRoutine}
              className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-xl border border-[#1E3A6E] bg-[#0B1936] px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-[#132952] disabled:opacity-60"
              title="Sincronizar progresso e autocompletar atividades de hoje"
            >
              <CheckCircle2 className={`h-4 w-4 ${isSyncingRoutine ? 'animate-spin' : ''}`} />
              <span>Sincronizar Rotina</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!webglSupported) return;
                setViewMode((prev) => (prev === '3d' ? 'list' : '3d'));
              }}
              disabled={!webglSupported}
              aria-label={
                viewMode === '3d'
                  ? 'Alternar para Modo Lista Acessível 2D'
                  : 'Alternar para Modo 3D Interativo'
              }
              className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-xl border border-[#1E3A6E] bg-[#0B1936] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-[#132952] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {viewMode === '3d' ? (
                <>
                  <List className="h-4 w-4" />
                  <span>Lista 2D</span>
                </>
              ) : (
                <>
                  <Layers className="h-4 w-4" />
                  <span>Modo 3D</span>
                </>
              )}
            </button>
          </div>
        </div>

        {syncNowFeedback && (
          <div
            role="status"
            data-testid="sync-now-feedback"
            className="mx-3 mt-2.5 flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-950/50 px-3 py-2 text-xs font-semibold text-cyan-100 sm:mx-5"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{toSafeDisplayText(syncNowFeedback)}</span>
          </div>
        )}

        {!webglSupported && (
          <div
            role="status"
            className="mx-3 mt-3 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-xs text-amber-200 sm:mx-5"
          >
            <Compass className="h-4 w-4 shrink-0" />
            <span>
              WebGL indisponível neste dispositivo. Exibindo a Linha do Tempo Acessível 2D.
            </span>
          </div>
        )}

        {/* Área do Grafo 3D / Lista 2D + Card Flutuante NÓ SELECIONADO */}
        <div className="relative grid w-full grid-cols-1 lg:grid-cols-12">
          <div className={`relative ${selectedNode ? 'lg:col-span-8 xl:col-span-9' : 'lg:col-span-12'}`}>
            {visibleNodes.length === 0 ? (
              <div className="flex min-h-[420px] flex-col items-center justify-center p-6 text-center">
                <p className="text-sm font-semibold text-slate-200">
                  Nenhum registro encontrado para este filtro ou período.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedType('ALL');
                    setTimelinePeriod('all');
                  }}
                  className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Limpar filtros
                </button>
              </div>
            ) : viewMode === '3d' && webglSupported ? (
              <div className="relative h-[58vh] min-h-[420px] w-full overflow-hidden sm:h-[64vh]">
                {/* Canvas WebGL */}
                <div
                  ref={canvasContainerRef}
                  data-testid="neural-3d-canvas"
                  className="h-full w-full"
                />

                {/* Overlay de Rótulos Flutuantes 2D projetados do 3D (React JSX puro -> 0 XSS) */}
                <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
                  {positionedNodes.slice(0, 18).map(({ node }) => {
                    const pill = NODE_PILL_STYLES[node.type] ?? NODE_PILL_STYLES.MOOD_CHECK;
                    const pending = isNodePending(node);
                    const confirmed = isNodeConfirmed(node);
                    const isSelected = node.id === selectedNodeId;
                    const loc = extractNodeLocation(node);
                    return (
                      <button
                        key={node.id}
                        type="button"
                        data-node-status={confirmed ? 'confirmed' : pending ? 'pending' : 'default'}
                        ref={(el) => {
                          if (el) nodeLabelElsRef.current.set(node.id, el);
                          else nodeLabelElsRef.current.delete(node.id);
                        }}
                        onClick={() => handleSelectNode(node)}
                        style={{ opacity: 0, position: 'absolute', left: 0, top: 0 }}
                        className={`rounded-lg border px-2.5 py-1 text-left shadow-lg backdrop-blur-md transition-shadow ${
                          confirmed
                            ? 'border-emerald-400/85 bg-[#062820]/95'
                            : `${pill.border} ${pill.bg}`
                        } ${
                          isSelected ? 'ring-2 ring-cyan-300/80' : 'hover:ring-1 hover:ring-white/40'
                        }`}
                      >
                        <div
                          className={`flex max-w-[165px] items-center gap-1 truncate text-[11px] font-bold leading-tight ${pill.title}`}
                        >
                          <span className="truncate">{toSafeDisplayText(node.label)}</span>
                          {confirmed && <VerifiedBadge size={13} className="shrink-0" />}
                        </div>
                        <div className={`flex items-center gap-1 text-[9px] font-medium ${pill.subtitle}`}>
                          <span>({pending ? `${pill.subLabel} • Previsto` : pill.subLabel})</span>
                          {loc && <MapPin className="h-2.5 w-2.5 text-emerald-300" />}
                        </div>
                        <div className="mt-0.5 text-[9px] font-semibold text-slate-300/90">
                          {formatNodeDateTime(node.createdAt)}
                        </div>
                      </button>
                    );
                  })}

                  {/* Etiquetas flutuantes das sinapses ("Preveniu", "Desencadeou", "Eficaz -85%", "Fator de Risco") */}
                  {featuredEdges.map((edge) => (
                    <div
                      key={edge.id}
                      ref={(el) => {
                        if (el) edgeLabelElsRef.current.set(edge.id, el);
                        else edgeLabelElsRef.current.delete(edge.id);
                      }}
                      style={{ opacity: 0, position: 'absolute', left: 0, top: 0 }}
                      className="pointer-events-none rounded-md border border-cyan-500/35 bg-[#07162E]/90 px-2 py-0.5 text-[10px] font-semibold text-cyan-200 shadow-md backdrop-blur-sm"
                    >
                      {getEdgeRelationBadge(edge)}
                    </div>
                  ))}
                </div>

                {/* Canto superior esquerdo: Gizmo XYZ */}
                <div className="absolute left-3 top-3 z-20">
                  <AxisGizmoXYZ />
                </div>

                {/* Controles laterais de Zoom (+, -, Resetar Rotação) */}
                <div
                  role="group"
                  aria-label="Controles de zoom e rotação 3D"
                  className="absolute left-3 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-1 rounded-2xl border border-[#1C355E] bg-[#08152D]/85 p-1 backdrop-blur-md"
                >
                  <button
                    type="button"
                    onClick={() => handleZoomByFactor(0.82)}
                    aria-label="Aumentar zoom"
                    title="Zoom +"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-200 transition hover:bg-[#132952] hover:text-cyan-300"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleZoomByFactor(1.22)}
                    aria-label="Diminuir zoom"
                    title="Zoom -"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-200 transition hover:bg-[#132952] hover:text-cyan-300"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAutoRotate((prev) => !prev);
                      handleResetCameraOrFocusToday();
                    }}
                    aria-label="Resetar rotação da câmera 3D"
                    title="Resetar Rotação"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-200 transition hover:bg-[#132952] hover:text-cyan-300"
                  >
                    <RotateCw className={`h-4 w-4 ${autoRotate ? 'text-cyan-300' : ''}`} />
                  </button>
                </div>

                {/* Tooltip de hover em React JSX puro (100% imune a XSS) com data, hora e descrição minimalista */}
                {hoverTooltip && (
                  <div
                    role="tooltip"
                    data-testid="neural-3d-tooltip"
                    className="pointer-events-none absolute z-30 max-w-[250px] rounded-xl border border-cyan-500/40 bg-[#050D1E]/95 px-3 py-2.5 text-left text-white shadow-2xl backdrop-blur-md"
                    style={{ left: hoverTooltip.x, top: hoverTooltip.y }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                        {NODE_CATEGORY_THEMES[hoverTooltip.node.type].label}
                      </p>
                    </div>
                    <p className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-slate-200">
                      <Calendar className="h-3 w-3 shrink-0 text-cyan-300" />
                      {formatNodeDateTime(hoverTooltip.node.createdAt)}
                    </p>
                    <p className="mt-1 truncate text-xs font-bold text-white">
                      {toSafeDisplayText(hoverTooltip.node.label)}
                    </p>
                    {Boolean(
                      hoverTooltip.node.description ||
                        (hoverTooltip.node.metadata as Record<string, unknown> | undefined)
                          ?.minimalDescription
                    ) && (
                      <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-slate-300">
                        {toMinimalDisplayDescription(
                          (hoverTooltip.node.metadata as Record<string, unknown> | undefined)
                            ?.minimalDescription || hoverTooltip.node.description,
                          13
                        )}
                      </p>
                    )}
                    {extractNodeLocation(hoverTooltip.node) && (
                      <p className="mt-0.5 flex items-center gap-1 truncate text-[10px] text-emerald-300">
                        <MapPin className="h-3 w-3 shrink-0" />
                        {extractNodeLocation(hoverTooltip.node)?.name}
                      </p>
                    )}
                    <p className="mt-1 text-[10px] text-slate-400">
                      Intensidade {hoverTooltip.node.intensity}/10
                    </p>
                  </div>
                )}
              </div>
            ) : (
              /* Modo Lista Acessível / Fallback 2D */
              <div
                data-testid="neural-2d-timeline"
                className="max-h-[62vh] min-h-[380px] overflow-y-auto p-4 sm:p-5"
              >
                <ol className="relative space-y-3 border-l-2 border-[#1E3A6E] pl-5">
                  {visibleNodes.map((node) => {
                    const theme =
                      NODE_CATEGORY_THEMES[node.type] ?? NODE_CATEGORY_THEMES.MOOD_CHECK;
                    const isSelected = node.id === selectedNodeId;
                    const isScrubActive = activeScrubNode?.id === node.id;
                    const pending = isNodePending(node);
                    const confirmed = isNodeConfirmed(node);
                    const confirmedAt = getNodeConfirmedAt(node);

                    return (
                      <li key={node.id} className="relative">
                        <span
                          data-testid={`timeline-dot-${node.id}`}
                          className={`absolute -left-[27px] top-4 h-3.5 w-3.5 rounded-full border-2 border-[#071124] ${
                            confirmed
                              ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                              : `${theme.dotClass} ${pending ? 'opacity-50' : ''}`
                          }`}
                        />
                        <div
                          data-node-status={confirmed ? 'confirmed' : pending ? 'pending' : 'default'}
                          className={`flex w-full flex-col gap-2 rounded-2xl border p-3.5 text-left transition ${
                            confirmed
                              ? 'border-emerald-500/60 bg-emerald-950/20'
                              : isSelected || isScrubActive
                                ? 'border-cyan-400/80 bg-[#0D2142] shadow-md'
                                : 'border-[#1A315A] bg-[#09162E]/85 hover:border-cyan-500/50 hover:bg-[#0D1E3D]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectNode(node)}
                            className="flex min-h-[44px] w-full flex-col gap-1 text-left"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${theme.badgeClass}`}
                                >
                                  {theme.label}
                                </span>
                                {confirmed ? (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/60 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                                    <VerifiedBadge size={13} />
                                    Confirmado{confirmedAt ? ` • ${formatNodeDateTime(confirmedAt)}` : ''}
                                  </span>
                                ) : (
                                  pending && (
                                    <span className="rounded-full bg-amber-950/70 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                                      Previsto
                                    </span>
                                  )
                                )}
                              </div>
                              <span className="text-[11px] font-medium text-slate-400">
                                {formatNodeDateTime(node.createdAt)}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <p className="break-words text-sm font-bold text-slate-100">
                                {toSafeDisplayText(node.label)}
                              </p>
                              {confirmed && <VerifiedBadge size={16} />}
                            </div>
                            {extractNodeLocation(node) && (
                              <p className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300">
                                <MapPin className="h-3 w-3 shrink-0" />
                                <span>
                                  {extractNodeLocation(node)?.name}
                                  {extractNodeLocation(node)?.approxCoords
                                    ? ` (${extractNodeLocation(node)?.approxCoords})`
                                    : ''}
                                </span>
                              </p>
                            )}
                            {node.description && (
                              <p className="line-clamp-2 break-words text-xs text-slate-300">
                                {toSafeDisplayText(node.description)}
                              </p>
                            )}
                          </button>

                          {pending && (
                            <button
                              type="button"
                              onClick={() => void handleToggleNodeStatus(node, 'confirmed')}
                              disabled={isConfirmingNode}
                              className="inline-flex min-h-[40px] w-fit touch-manipulation items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Confirmar atividade
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}
          </div>

          {/* Card Lateral "NÓ SELECIONADO" (Desktop >= lg) */}
          {selectedNode && (
            <aside
              aria-label="Detalhes do nó selecionado"
              data-testid="neural-desktop-panel"
              className="hidden max-h-[64vh] overflow-y-auto border-l border-[#172C52] bg-[#081327]/95 p-5 backdrop-blur-md lg:col-span-4 lg:block xl:col-span-3"
            >
              <NodeDetailsContent
                node={selectedNode}
                allNodes={allNodes}
                allEdges={allEdges}
                predictiveMetrics={predictiveMetrics}
                onSelectRelated={handleSelectNode}
                onToggleNodeStatus={(n, next) => void handleToggleNodeStatus(n, next)}
                onAttachPhoto={(n, mode) =>
                  setPhotoModal({
                    open: true,
                    mode: mode ?? 'workout',
                    nodeId: n.id,
                    locationName: extractNodeLocation(n)?.name,
                  })
                }
                isConfirmingNode={isConfirmingNode}
                statusFeedback={nodeStatusFeedback}
                onClose={() => setSelectedNodeId(null)}
              />
            </aside>
          )}
        </div>

        {/* Rodapé Integrado: Linha do Tempo Semanal (Segunda -> Hoje) + Dock de Filtros Rápidos */}
        <div className="border-t border-[#14274A] bg-[#060E20]/95 px-3.5 pb-4 pt-3 backdrop-blur-md sm:px-5">
          {/* Trilha cronológica Segunda -> Hoje */}
          <div className="relative mb-3">
            <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-slate-400">
              {dayLabels.map((day, index) => {
                const isToday = index === dayLabels.length - 1;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => {
                      setTimelinePeriod(isToday ? 'today' : '7d');
                      if (isToday) handleResetCameraOrFocusToday();
                    }}
                    className={`flex flex-col items-center gap-1.5 rounded-lg px-1 py-0.5 transition ${
                      isToday
                        ? 'font-bold text-cyan-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span
                      className={`h-2.5 w-2.5 rounded-full transition ${
                        isToday
                          ? 'bg-cyan-400 shadow-[0_0_12px_#22d3ee] ring-4 ring-cyan-400/25'
                          : 'bg-slate-500/70'
                      }`}
                    />
                    <span className="truncate">{day}</span>
                  </button>
                );
              })}
            </div>

            {visibleNodes.length > 1 && (
              <input
                type="range"
                aria-label="Percorrer linha do tempo"
                min={0}
                max={visibleNodes.length - 1}
                value={timelineScrubIndex ?? visibleNodes.length - 1}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  setTimelineScrubIndex(idx);
                  const node = visibleNodes[idx];
                  if (node) {
                    focusCameraOnNode(node.id);
                  }
                }}
                className="mt-1 h-2 w-full cursor-pointer accent-cyan-400"
              />
            )}
          </div>

          {/* Dock Central de Filtros e Controles 3D (área mínima >= 44x44px) */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Filtrar nós por tipo"
            >
              {FILTER_OPTIONS.map((opt) => {
                const active = selectedType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSelectedType(opt.value)}
                    aria-pressed={active}
                    className={`inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      active
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100 shadow-sm shadow-cyan-500/20'
                        : 'border-[#1C355E] bg-[#0B1730] text-slate-300 hover:border-cyan-500/50 hover:text-white'
                    }`}
                  >
                    {opt.dotClass && (
                      <span className={`h-2.5 w-2.5 rounded-full ${opt.dotClass}`} />
                    )}
                    {opt.label}
                  </button>
                );
              })}

              {/* Legenda discreta para nós confirmados */}
              <span
                data-testid="neural-confirmed-legend"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-2.5 py-1 text-[11px] font-semibold text-emerald-200"
              >
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                Confirmado
              </span>
            </div>

            {/* Ações rápidas 3D + Período */}
            <div className="flex flex-wrap items-center gap-1.5">
              {viewMode === '3d' && webglSupported && (
                <>
                  <button
                    type="button"
                    onClick={() => setAutoRotate((prev) => !prev)}
                    aria-pressed={autoRotate}
                    className={`inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      autoRotate
                        ? 'border-cyan-400/70 bg-cyan-500/15 text-cyan-200'
                        : 'border-[#1C355E] bg-[#0B1730] text-slate-300 hover:text-white'
                    }`}
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>Girar 3D</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleZoomByFactor(0.85)}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-xl border border-[#1C355E] bg-[#0B1730] px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-cyan-500/50 hover:text-white"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                    <span>Zoom</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleResetCameraOrFocusToday}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-xl border border-[#1C355E] bg-[#0B1730] px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:border-cyan-400 hover:bg-[#132952]"
                  >
                    <Focus className="h-3.5 w-3.5" />
                    <span>Foco no Hoje</span>
                  </button>
                </>
              )}

              <div
                className="flex flex-wrap gap-1"
                role="group"
                aria-label="Filtrar período da linha do tempo"
              >
                {PERIOD_OPTIONS.map((period) => {
                  const active = timelinePeriod === period.value;
                  return (
                    <button
                      key={period.value}
                      type="button"
                      onClick={() => {
                        setTimelinePeriod(period.value);
                        setTimelineScrubIndex(null);
                      }}
                      aria-pressed={active}
                      className={`min-h-[44px] min-w-[44px] rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                        active
                          ? 'border-cyan-400 bg-cyan-600/25 text-cyan-100'
                          : 'border-[#1C355E] bg-[#0B1730] text-slate-300 hover:text-white'
                      }`}
                    >
                      {period.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Painel de Revisão, Edição, Remoção e Confirmação da Linha do Tempo */}
      <TimelineReviewPanel
        nodes={visibleNodes}
        selectedNodeId={selectedNodeId}
        onSelectNode={handleSelectNode}
        onTimelineMutated={loadGraph}
      />
        </>
      )}

      {/* Bottom Sheet / Drawer Responsivo (Mobile / Tablet < lg) */}
      {selectedNode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Detalhes do nó selecionado"
          data-testid="neural-mobile-drawer"
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[76vh] flex-col rounded-t-3xl border-t border-cyan-500/35 bg-[#081327] p-5 shadow-2xl lg:hidden"
        >
          <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-600" />
          <div className="overflow-y-auto">
            <NodeDetailsContent
              node={selectedNode}
              allNodes={allNodes}
              allEdges={allEdges}
              predictiveMetrics={predictiveMetrics}
              onSelectRelated={handleSelectNode}
              onToggleNodeStatus={(n, next) => void handleToggleNodeStatus(n, next)}
              onAttachPhoto={(n, mode) =>
                setPhotoModal({
                  open: true,
                  mode: mode ?? 'workout',
                  nodeId: n.id,
                  locationName: extractNodeLocation(n)?.name,
                })
              }
              isConfirmingNode={isConfirmingNode}
              statusFeedback={nodeStatusFeedback}
              onClose={() => setSelectedNodeId(null)}
            />
          </div>
        </div>
      )}

      <PhotoAnalyzerModal
        isOpen={photoModal.open}
        initialMode={photoModal.mode}
        targetNodeId={photoModal.nodeId}
        targetLocationName={photoModal.locationName}
        onClose={() => setPhotoModal((prev) => ({ ...prev, open: false }))}
        onAnalyzed={(res) => {
          setLiveFocusNodeId(res.neuralNode.id);
          setSelectedNodeId(res.neuralNode.id);
          if (!initialData) {
            void loadGraph();
          } else {
            setGraphData((prev) => {
              if (!prev) return prev;
              const exists = prev.nodes.some((n) => n.id === res.neuralNode.id);
              const nextNodes = exists
                ? prev.nodes.map((n) => (n.id === res.neuralNode.id ? res.neuralNode : n))
                : [...prev.nodes, res.neuralNode];
              return { ...prev, nodes: nextNodes };
            });
          }
        }}
      />
    </section>
  );
}
