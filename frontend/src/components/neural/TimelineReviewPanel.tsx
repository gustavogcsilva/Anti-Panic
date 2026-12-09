import {
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  MapPin,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { memo, useMemo, useState } from 'react';
import { api } from '../../services/api';
import type { NeuralNode } from '../../types';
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

export const TimelineReviewPanel = memo(function TimelineReviewPanel({
  nodes,
  selectedNodeId,
  onSelectNode,
  onTimelineMutated,
  defaultExpanded = false,
}: TimelineReviewPanelProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftLabel, setDraftLabel] = useState('');
  const [draftLocation, setDraftLocation] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isConfirmingAll, setIsConfirmingAll] = useState(false);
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
    () => chronologicalNodes.filter((n) => isNodePending(n)).length,
    [chronologicalNodes]
  );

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
    } catch {
      setError('Não foi possível salvar a edição agora.');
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
    } catch {
      setError('Não foi possível remover este ponto agora.');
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
      const res = await api.confirmTimeline({
        nodeIds: chronologicalNodes.map((n) => n.id),
      });
      setFeedback(
        `Linha do tempo confirmada (${res.confirmedCount} evento(s) validado(s) no Neon).`
      );
      await onTimelineMutated();
    } catch {
      setError('Não foi possível confirmar a linha do tempo agora.');
    } finally {
      setIsConfirmingAll(false);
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
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
            <Clock className="h-3.5 w-3.5" />
            Linha do Tempo Cronológica ({chronologicalNodes.length} eventos)
          </span>
          <p className="mt-0.5 text-xs text-slate-400">
            Revise a sequência dos pontos, corrija ou remova itens incorretos e confirme sua linha
            do tempo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            data-testid="toggle-timeline-review-button"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#1E3A6E] bg-[#0B1730] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-cyan-400/60 hover:text-white"
          >
            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            <span>{isExpanded ? 'Ocultar pontos' : `Revisar / editar (${chronologicalNodes.length})`}</span>
          </button>

          <button
            type="button"
            disabled={isConfirmingAll}
            onClick={() => void handleConfirmTimeline()}
            data-testid="confirm-timeline-button"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-sm transition hover:bg-emerald-400 disabled:opacity-50"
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
                  : 'Confirmar linha do tempo'}
            </span>
          </button>
        </div>
      </div>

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
          const pending = isNodePending(node);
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
