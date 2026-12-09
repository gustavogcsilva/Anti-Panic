import {
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  FileDown,
  Loader2,
  MapPin,
  Navigation,
  Pencil,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { memo, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useOptionalLocationCheckin } from '../../contexts/LocationCheckinContext';
import { api } from '../../services/api';
import { generateAndDownloadChatReportPdf } from '../../services/pdfReportGenerator';
import type { NeuralNode } from '../../types';
import { computeAnxietyIndex } from '../../utils/anxietyIndex';
import {
  buildNativeRouteMapUrl,
  ROUTE_IMPORT_BROWSER_NOTICE,
  type RouteWaypoint,
} from '../../utils/nativeMaps';
import { parseRouteExportFile } from '../../utils/routeImport';
import {
  extractNodeLocation,
  formatNodeDateTime,
  isNodePending,
  NODE_CATEGORY_THEMES,
  toMinimalDisplayDescription,
  toSafeDisplayText,
} from './neuralGraphUtils';

interface TimelineReviewPanelProps {
  nodes: NeuralNode[];
  selectedNodeId: string | null;
  onSelectNode: (node: NeuralNode) => void;
  onTimelineMutated: () => Promise<void> | void;
  defaultExpanded?: boolean;
}

function extractNodeConfirmedAt(node: NeuralNode): string | null {
  const meta = node.metadata;
  if (!meta || typeof meta !== 'object') return null;
  const record = meta as Record<string, unknown>;
  const raw =
    typeof record.timelineConfirmedAt === 'string'
      ? record.timelineConfirmedAt
      : typeof record.confirmedAt === 'string'
        ? record.confirmedAt
        : null;
  if (!raw || Number.isNaN(new Date(raw).getTime())) return null;
  return raw;
}

export const TimelineReviewPanel = memo(function TimelineReviewPanel({
  nodes,
  selectedNodeId,
  onSelectNode,
  onTimelineMutated,
  defaultExpanded = false,
}: TimelineReviewPanelProps) {
  const locationCheckin = useOptionalLocationCheckin();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftLabel, setDraftLabel] = useState('');
  const [draftLocation, setDraftLocation] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isConfirmingAll, setIsConfirmingAll] = useState(false);
  const [isImportingRoute, setIsImportingRoute] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [localConfirmedAt, setLocalConfirmedAt] = useState<string | null>(null);
  const [localConfirmedIds, setLocalConfirmedIds] = useState<Set<string>>(new Set());
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Ordenação estritamente cronológica (mais antigo -> mais recente)
  const chronologicalNodes = useMemo(
    () =>
      [...nodes].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      ),
    [nodes]
  );

  const pendingCount = useMemo(
    () =>
      chronologicalNodes.filter((n) => isNodePending(n) && !localConfirmedIds.has(n.id))
        .length,
    [chronologicalNodes, localConfirmedIds]
  );

  // Lê o carimbo persistido no Neon para manter "Linha do tempo confirmada" mesmo após F5
  const persistedConfirmedAt = useMemo(() => {
    let latestMs = 0;
    let latestIso: string | null = null;
    for (const node of chronologicalNodes) {
      const iso = extractNodeConfirmedAt(node);
      if (!iso) continue;
      const ms = new Date(iso).getTime();
      if (ms > latestMs) {
        latestMs = ms;
        latestIso = iso;
      }
    }
    return latestIso;
  }, [chronologicalNodes]);

  const effectiveConfirmedAt = localConfirmedAt ?? persistedConfirmedAt;
  const isTimelineFullyConfirmed =
    chronologicalNodes.length > 0 && pendingCount === 0 && Boolean(effectiveConfirmedAt);

  // Combina pontos geolocalizados da linha do tempo + trilha ativa do PWA em ordem cronológica
  const routeMapLink = useMemo(() => {
    const waypoints: RouteWaypoint[] = [];

    for (const node of chronologicalNodes) {
      const loc = extractNodeLocation(node);
      if (
        loc &&
        typeof loc.latitude === 'number' &&
        typeof loc.longitude === 'number'
      ) {
        waypoints.push({
          latitude: loc.latitude,
          longitude: loc.longitude,
          label: loc.name,
          timestamp: node.createdAt,
        });
      }
    }

    if (locationCheckin?.trailPoints && locationCheckin.trailPoints.length > 0) {
      for (const pt of locationCheckin.trailPoints) {
        waypoints.push(pt);
      }
    }

    waypoints.sort((a, b) => {
      const ta = a.timestamp ? new Date(a.timestamp).getTime() : 0;
      const tb = b.timestamp ? new Date(b.timestamp).getTime() : 0;
      return ta - tb;
    });

    return buildNativeRouteMapUrl(waypoints);
  }, [chronologicalNodes, locationCheckin?.trailPoints]);

  const startEdit = (node: NeuralNode) => {
    const loc = extractNodeLocation(node);
    setEditingId(node.id);
    setDraftLabel(toSafeDisplayText(node.label));
    setDraftLocation(loc?.name ?? '');
    setError(null);
    setFeedback(null);
  };

  const handleSaveEdit = async (nodeId: string) => {
    if (draftLabel.trim().length < 2) {
      setError('O título deve ter pelo menos 2 caracteres.');
      return;
    }
    setBusyId(nodeId);
    setError(null);
    try {
      await api.updateTimelineNode(nodeId, {
        label: draftLabel.trim(),
        ...(draftLocation.trim() ? { locationName: draftLocation.trim() } : {}),
      });
      setEditingId(null);
      setFeedback('Ponto da linha do tempo atualizado!');
      await onTimelineMutated();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível salvar a edição agora.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (nodeId: string) => {
    setBusyId(nodeId);
    setError(null);
    try {
      await api.deleteTimelineNode(nodeId);
      setFeedback('Ponto removido da linha do tempo.');
      await onTimelineMutated();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível remover este ponto agora.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmTimeline = async () => {
    if (chronologicalNodes.length === 0 || isConfirmingAll) return;
    setIsConfirmingAll(true);
    setError(null);
    setFeedback(null);
    try {
      const targetIds = chronologicalNodes.map((n) => n.id).slice(0, 200);
      const res = await api.confirmTimeline({
        nodeIds: targetIds,
      });
      const confirmedAtIso = res.confirmedAt || new Date().toISOString();
      setLocalConfirmedAt(confirmedAtIso);
      setLocalConfirmedIds(
        new Set(res.confirmedNodeIds.length > 0 ? res.confirmedNodeIds : targetIds)
      );
      setFeedback(
        `Linha do tempo confirmada em ${formatNodeDateTime(confirmedAtIso)} (${res.confirmedCount} evento(s) salvo(s) no Neon).`
      );
      await onTimelineMutated();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível confirmar a linha do tempo agora.'
      );
    } finally {
      setIsConfirmingAll(false);
    }
  };

  const handleRouteFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setIsImportingRoute(true);
    setError(null);
    setFeedback(null);

    try {
      const content = await file.text();
      const parsed = parseRouteExportFile(content, file.name);
      const res = await api.importRouteTimeline({
        sourceFormat: parsed.format,
        points: parsed.points,
      });
      setFeedback(
        `Histórico de rota importado (${res.importedCount} ponto(s) sincronizado(s) com a Rede Neural 3D)!`
      );
      await onTimelineMutated();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível importar o arquivo de rota (use JSON ou KML válido).'
      );
    } finally {
      setIsImportingRoute(false);
    }
  };

  const handleDownloadFullPdf = async () => {
    if (isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    setError(null);
    try {
      const anxiety = computeAnxietyIndex({ nodes: chronologicalNodes });
      const topLocations = Array.from(
        new Set(
          chronologicalNodes
            .map((n) => extractNodeLocation(n)?.name)
            .filter((name): name is string => Boolean(name))
        )
      );
      const biaCrossHighlights = chronologicalNodes
        .filter((n) => {
          const meta = (n.metadata ?? {}) as Record<string, unknown>;
          return meta.source === 'agent_conversation' || meta.source === 'chat_session';
        })
        .slice(-3)
        .map((n) => n.label);

      const { report } = await api.getChatReportData();
      generateAndDownloadChatReportPdf(report, {
        totalNodes: chronologicalNodes.length,
        totalEdges: Math.max(0, chronologicalNodes.length - 1),
        confirmedRoutinesCount: chronologicalNodes.filter((n) => n.type === 'HABIT').length,
        topLocations,
        biaCrossHighlights,
        anxietyScore: anxiety.score,
        anxietyLevel: anxiety.level,
        preventiveInsight: anxiety.preventiveInsight,
      });
      setFeedback('Relatório completo em PDF baixado com sucesso!');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível gerar o PDF agora. Tente novamente.'
      );
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  if (chronologicalNodes.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Revisão e Confirmação da Linha do Tempo"
      data-testid="timeline-review-panel"
      className="rounded-3xl border border-[#172C52] bg-gradient-to-b from-[#060F22] to-[#0A162E] p-4 text-left shadow-xl sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#14274A] pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              <Clock className="h-3.5 w-3.5" />
              Linha do Tempo Cronológica ({chronologicalNodes.length} eventos)
            </span>

            {isTimelineFullyConfirmed && effectiveConfirmedAt && (
              <span
                data-testid="timeline-confirmed-badge"
                className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-950/70 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300"
              >
                <CheckCheck className="h-3 w-3" />
                Linha do tempo confirmada • {formatNodeDateTime(effectiveConfirmedAt)}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            Revise a sequência dos pontos, veja o percurso no mapa nativo e confirme sua linha do
            tempo no banco.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {routeMapLink.url && (
            <a
              href={routeMapLink.url}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="open-full-route-map-button"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-950/60 px-3 py-2 text-xs font-bold text-sky-200 transition hover:bg-sky-900/70 hover:text-white"
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>Ver percurso no mapa ({routeMapLink.appLabel})</span>
              <ExternalLink className="h-3 w-3 opacity-75" />
            </a>
          )}

          <button
            type="button"
            disabled={isDownloadingPdf}
            onClick={() => void handleDownloadFullPdf()}
            data-testid="timeline-download-pdf-button"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-indigo-400/40 bg-indigo-950/60 px-3 py-2 text-xs font-bold text-indigo-200 transition hover:bg-indigo-900/70 hover:text-white disabled:opacity-50"
          >
            {isDownloadingPdf ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileDown className="h-3.5 w-3.5" />
            )}
            <span>Baixar PDF</span>
          </button>

          <button
            type="button"
            disabled={isImportingRoute}
            onClick={() => fileInputRef.current?.click()}
            data-testid="import-route-button"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#1E3A6E] bg-[#0B1730] px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-sky-400/60 hover:text-white disabled:opacity-50"
          >
            {isImportingRoute ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            <span>Importar rota (JSON/KML)</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.kml,application/json,application/vnd.google-earth.kml+xml"
            onChange={(e) => void handleRouteFileChange(e)}
            className="hidden"
            aria-label="Selecionar arquivo JSON ou KML de histórico de rota"
          />

          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            data-testid="toggle-timeline-review-button"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#1E3A6E] bg-[#0B1730] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-cyan-400/60 hover:text-white"
          >
            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            <span>
              {isExpanded ? 'Ocultar pontos' : `Revisar / editar (${chronologicalNodes.length})`}
            </span>
          </button>

          <button
            type="button"
            disabled={isConfirmingAll}
            onClick={() => void handleConfirmTimeline()}
            data-testid="confirm-timeline-button"
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold shadow-sm transition disabled:opacity-50 ${
              isTimelineFullyConfirmed
                ? 'border border-emerald-400/50 bg-emerald-900/50 text-emerald-200 hover:bg-emerald-800/60'
                : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
            }`}
          >
            {isConfirmingAll ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCheck className="h-4 w-4" />
            )}
            <span>
              {isConfirmingAll
                ? 'Confirmando...'
                : pendingCount > 0
                  ? `Confirmar linha do tempo (${pendingCount} pendente(s))`
                  : isTimelineFullyConfirmed
                    ? 'Linha do tempo confirmada'
                    : 'Confirmar linha do tempo'}
            </span>
          </button>
        </div>
      </div>

      <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
        {ROUTE_IMPORT_BROWSER_NOTICE}
      </p>

      {feedback && (
        <p
          role="status"
          className="mt-3 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-3 py-2 text-xs font-semibold text-emerald-200"
        >
          {feedback}
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs font-medium text-rose-200"
        >
          {error}
        </p>
      )}

      {isExpanded && (
        <ol className="mt-3 flex gap-2.5 overflow-x-auto pb-2">
          {chronologicalNodes.map((node, idx) => {
            const theme = NODE_CATEGORY_THEMES[node.type] ?? NODE_CATEGORY_THEMES.MOOD_CHECK;
            const loc = extractNodeLocation(node);
            const pending = isNodePending(node) && !localConfirmedIds.has(node.id);
            const isSelected = selectedNodeId === node.id;
            const isEditing = editingId === node.id;
            const isBusy = busyId === node.id;

            return (
              <li
                key={node.id}
                className={`min-w-[235px] max-w-[270px] shrink-0 rounded-2xl border p-3 transition ${
                  isSelected
                    ? 'border-cyan-400 bg-[#0D2142]'
                    : 'border-[#1A3360] bg-[#09162E] hover:border-cyan-500/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-cyan-300">
                    #{idx + 1} • {formatNodeDateTime(node.createdAt)}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                      pending
                        ? 'bg-amber-950/70 text-amber-200'
                        : 'bg-emerald-950/70 text-emerald-300'
                    }`}
                  >
                    {pending ? 'Pendente' : 'Confirmado'}
                  </span>
                </div>

                {isEditing ? (
                  <div className="mt-2 space-y-2">
                    <input
                      type="text"
                      maxLength={160}
                      value={draftLabel}
                      onChange={(e) => setDraftLabel(e.target.value)}
                      placeholder="Título do ponto"
                      className="w-full rounded-lg border border-[#1E3A6E] bg-[#061022] px-2.5 py-1.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
                    />
                    <input
                      type="text"
                      maxLength={120}
                      value={draftLocation}
                      onChange={(e) => setDraftLocation(e.target.value)}
                      placeholder="Local (opcional)"
                      className="w-full rounded-lg border border-[#1E3A6E] bg-[#061022] px-2.5 py-1.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#1E3A6E] px-2 py-1 text-[10px] font-semibold text-slate-300"
                      >
                        <X className="h-3 w-3" /> Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleSaveEdit(node.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-2.5 py-1 text-[10px] font-bold text-slate-950"
                      >
                        <Check className="h-3 w-3" /> Salvar
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onSelectNode(node)}
                      className="mt-1.5 block w-full text-left"
                    >
                      <p className="truncate text-xs font-bold text-white">
                        {toSafeDisplayText(node.label)}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-300">
                        {toMinimalDisplayDescription(node.description, 11) || theme.label}
                      </p>
                      {loc && (
                        <p className="mt-1 inline-flex items-center gap-1 truncate text-[10px] font-semibold text-emerald-300">
                          <MapPin className="h-3 w-3 shrink-0" />
                          {loc.name}
                        </p>
                      )}
                    </button>

                    <div className="mt-2.5 flex items-center justify-end gap-1 border-t border-[#14274A] pt-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => startEdit(node)}
                        aria-label={`Editar ponto ${node.label}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#1E3A6E] bg-[#0B1730] px-2 py-1 text-[10px] font-semibold text-slate-300 hover:text-white"
                      >
                        <Pencil className="h-3 w-3" /> Editar
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDelete(node.id)}
                        aria-label={`Remover ponto ${node.label}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-950/30 px-2 py-1 text-[10px] font-semibold text-rose-300 hover:bg-rose-950/60"
                      >
                        <Trash2 className="h-3 w-3" /> Remover
                      </button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
});
