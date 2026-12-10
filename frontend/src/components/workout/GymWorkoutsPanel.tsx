import {
  Camera,
  CheckCircle2,
  Dumbbell,
  Flame,
  HeartPulse,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { api } from '../../services/api';
import type { NeuralNode } from '../../types';
import {
  analyzeWorkoutInput,
  isGymWorkoutNode,
  type AnalyzedWorkoutSummary,
} from '../../utils/workoutAnalyzer';
import { VerifiedBadge } from '../common/VerifiedBadge';
import {
  formatNodeDateTime,
  isNodePending,
  NODE_CATEGORY_THEMES,
  toSafeDisplayText,
} from '../neural/neuralGraphUtils';
import { MuscleBodyMap, type MuscleGroupId } from './MuscleBodyMap';
import {
  formatLocalDateIso,
  resolveWorkoutReferenceIso,
  WorkoutDateSelector,
  type WorkoutDatePreset,
} from './WorkoutDateSelector';

interface GymWorkoutsPanelProps {
  nodes: NeuralNode[];
  onWorkoutMutated: () => Promise<void> | void;
}

export function GymWorkoutsPanel({
  nodes,
  onWorkoutMutated,
}: GymWorkoutsPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [workoutNote, setWorkoutNote] = useState('');
  const [datePreset, setDatePreset] = useState<WorkoutDatePreset>('today');
  const [customDate, setCustomDate] = useState<string>(() => formatLocalDateIso(new Date()));
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [busyNodeId, setBusyNodeId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [localConfirmedIds, setLocalConfirmedIds] = useState<Set<string>>(new Set());

  const workoutNodes = useMemo(
    () =>
      nodes
        .filter((n) => isGymWorkoutNode(n))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [nodes]
  );

  const [selectedWorkoutId, setSelectedWorkoutId] = useState<string | null>(null);

  const activeWorkoutNode = useMemo(() => {
    if (selectedWorkoutId) {
      const found = workoutNodes.find((n) => n.id === selectedWorkoutId);
      if (found) return found;
    }
    return workoutNodes[0] ?? null;
  }, [workoutNodes, selectedWorkoutId]);

  const activeAnalysis: AnalyzedWorkoutSummary = useMemo(() => {
    if (!activeWorkoutNode) {
      return analyzeWorkoutInput({ text: workoutNote, fileName: selectedFileName ?? undefined });
    }
    const meta = (activeWorkoutNode.metadata ?? {}) as Record<string, unknown>;
    const savedWorkout = meta.workout as Partial<AnalyzedWorkoutSummary> | undefined;
    if (savedWorkout && Array.isArray(savedWorkout.muscles)) {
      return {
        title: toSafeDisplayText(activeWorkoutNode.label),
        exercises: Array.isArray(savedWorkout.exercises)
          ? savedWorkout.exercises.map(String)
          : [],
        muscles: savedWorkout.muscles as MuscleGroupId[],
        calorieRange: savedWorkout.calorieRange ?? '260 – 370 kcal',
        anxietyBenefit:
          savedWorkout.anxietyBenefit ??
          'Ajuda a reduzir tensão acumulada e melhorar o equilíbrio emocional.',
      };
    }
    return analyzeWorkoutInput({
      text: `${activeWorkoutNode.label} ${activeWorkoutNode.description ?? ''}`,
    });
  }, [activeWorkoutNode, workoutNote, selectedFileName]);

  const handlePhotoSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setSelectedFileName(file.name);
    await handleSaveWorkout(file.name);
  };

  const handleSaveWorkout = async (attachedFileName?: string) => {
    const fileName = attachedFileName ?? selectedFileName ?? undefined;
    if (!workoutNote.trim() && !fileName) {
      setError('Anexe uma foto de treino ou descreva os exercícios realizados.');
      return;
    }
    setIsSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const summary = analyzeWorkoutInput({ text: workoutNote, fileName });
      const recordedIso = resolveWorkoutReferenceIso(datePreset, customDate);
      const textPayload = `Treino na Academia (${summary.exercises.join(', ')}). Estimativa: ${summary.calorieRange}. ${summary.anxietyBenefit}`;
      await api.submitLocationCheckin({
        locationName: 'Academia',
        locationCategory: 'academia',
        triggerType: 'MANUAL',
        text: textPayload,
        timestamp: recordedIso,
      });
      setWorkoutNote('');
      setSelectedFileName(null);
      setFeedback(
        `Treino registrado na Rede Neural (${summary.exercises.join(', ')} • ${summary.calorieRange})!`
      );
      await onWorkoutMutated();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível registrar o treino agora.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmWorkout = async (node: NeuralNode) => {
    setBusyNodeId(node.id);
    setError(null);
    try {
      await api.updateNeuralNodeStatus(node.id, {
        status: 'confirmed',
        confirmedAt: new Date().toISOString(),
      });
      setLocalConfirmedIds((prev) => new Set(prev).add(node.id));
      setFeedback(`Treino "${toSafeDisplayText(node.label)}" confirmado!`);
      await onWorkoutMutated();
    } catch {
      setError('Não foi possível confirmar o treino agora.');
    } finally {
      setBusyNodeId(null);
    }
  };

  return (
    <section
      data-testid="gym-workouts-panel"
      aria-label="Treinos da Academia na Rede Neural"
      className="space-y-4 rounded-3xl border border-[#172C52] bg-gradient-to-b from-[#060F22] to-[#0A162E] p-4 text-left shadow-xl sm:p-6"
    >
      {/* Cabeçalho + Atalho direto para anexar foto de treino */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#14274A] pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
            <Dumbbell className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-white sm:text-lg">
              Treinos da Academia
            </h2>
            <p className="text-xs text-slate-400">
              Acompanhe seus treinos, músculos ativados, gasto calórico estimado e impacto na
              redução da ansiedade.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => fileInputRef.current?.click()}
            data-testid="attach-workout-photo-button"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-md transition hover:brightness-105 disabled:opacity-50"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Camera className="h-4 w-4" />
            )}
            <span>Anexar foto de treino</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => void handlePhotoSelected(e)}
            className="hidden"
            aria-label="Anexar foto de treino ou ficha de exercícios"
          />
        </div>
      </div>

      {/* Seletor de Data de Referência (Hoje vs. Ontem / 1 dia antes vs. Outra data) */}
      <WorkoutDateSelector
        preset={datePreset}
        customDate={customDate}
        onChangePreset={setDatePreset}
        onChangeCustomDate={setCustomDate}
      />

      {/* Registro rápido por texto + foto opcional */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={workoutNote}
          onChange={(e) => setWorkoutNote(e.target.value)}
          placeholder="Ex.: Supino reto, remada curvada e agachamento livre (opcional)"
          maxLength={240}
          className="flex-1 rounded-xl border border-[#1E3A6E] bg-[#071226] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none"
        />
        <button
          type="button"
          disabled={isSaving}
          onClick={() => void handleSaveWorkout()}
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-950/60 px-4 py-2 text-xs font-bold text-cyan-200 transition hover:bg-cyan-900/70 disabled:opacity-50"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Registrar treino</span>
        </button>
      </div>

      {feedback && (
        <p
          role="status"
          className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-3 py-2 text-xs font-semibold text-emerald-200"
        >
          {feedback}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs font-medium text-rose-200"
        >
          {error}
        </p>
      )}

      {/* Grid: Mapa Muscular + Histórico de Treinos */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Card do Mapa Muscular + Estimativas */}
        <div className="rounded-2xl border border-[#1A3360] bg-[#08152D] p-4 lg:col-span-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
            Músculos Trabalhados &amp; Benefício
          </p>
          <p className="mt-0.5 text-sm font-bold text-white">{activeAnalysis.title}</p>

          <div className="my-3">
            <MuscleBodyMap activeMuscles={activeAnalysis.muscles} />
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="rounded-xl border border-amber-400/30 bg-amber-950/25 p-2.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-amber-200">
                <Flame className="h-3.5 w-3.5 text-amber-400" />
                Gasto calórico estimado
              </span>
              <p className="mt-1 text-xs font-extrabold text-white">
                {activeAnalysis.calorieRange}
              </p>
            </div>
            <div className="rounded-xl border border-teal-400/30 bg-teal-950/25 p-2.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-teal-200">
                <HeartPulse className="h-3.5 w-3.5 text-teal-300" />
                Alívio na ansiedade
              </span>
              <p className="mt-1 text-[11px] leading-snug text-teal-100">
                {activeAnalysis.anxietyBenefit}
              </p>
            </div>
          </div>
        </div>

        {/* Lista / Histórico de Treinos Filtrados */}
        <div className="space-y-2.5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Histórico de Treinos na Rede Neural ({workoutNodes.length})
            </h3>
          </div>

          {workoutNodes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#1E3A6E] bg-[#08152D]/60 p-6 text-center">
              <Dumbbell className="mx-auto h-7 w-7 text-cyan-400/70" />
              <p className="mt-2 text-sm font-bold text-white">
                Nenhum treino da academia registrado ainda
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Clique em <strong>Anexar foto de treino</strong> ou registre seus exercícios acima
                para ver os músculos ativados e o impacto positivo na sua ansiedade.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {workoutNodes.map((node) => {
                const theme = NODE_CATEGORY_THEMES[node.type] ?? NODE_CATEGORY_THEMES.HABIT;
                const pending = isNodePending(node) && !localConfirmedIds.has(node.id);
                const isSelected = activeWorkoutNode?.id === node.id;
                const analysis = analyzeWorkoutInput({
                  text: `${node.label} ${node.description ?? ''}`,
                });

                return (
                  <li
                    key={node.id}
                    data-testid={`gym-workout-item-${node.id}`}
                    className={`rounded-2xl border p-3.5 transition ${
                      isSelected
                        ? 'border-cyan-400 bg-[#0D2142]'
                        : 'border-[#1A3360] bg-[#09162E] hover:border-cyan-500/50'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedWorkoutId(node.id)}
                        className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                      >
                        {/* Bolinha com a cor ORIGINAL da categoria + selo verde de verificado no canto */}
                        <span
                          className="relative mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border"
                          style={{
                            backgroundColor: `${theme.color}25`,
                            borderColor: theme.color,
                            color: theme.color,
                          }}
                        >
                          <Dumbbell className="h-4 w-4" />
                          {!pending && (
                            <VerifiedBadge
                              size={15}
                              className="absolute -bottom-1 -right-1"
                            />
                          )}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-sm font-bold text-white">
                              {toSafeDisplayText(node.label)}
                            </p>
                            {!pending && <VerifiedBadge size={16} />}
                          </div>
                          <p className="mt-0.5 text-[11px] text-cyan-300">
                            {formatNodeDateTime(node.createdAt)} • {analysis.calorieRange}
                          </p>
                          <p className="mt-1 text-xs text-slate-300">
                            Exercícios: {analysis.exercises.join(', ')}
                          </p>
                        </div>
                      </button>

                      {pending && (
                        <button
                          type="button"
                          disabled={busyNodeId === node.id}
                          onClick={() => void handleConfirmWorkout(node)}
                          className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Confirmar atividade</span>
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
