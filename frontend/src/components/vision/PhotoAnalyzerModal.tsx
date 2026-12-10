import {
  BookOpen,
  Camera,
  CheckCircle2,
  Dumbbell,
  Flame,
  HeartPulse,
  ImagePlus,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { api } from '../../services/api';
import { compressImageFile, type CompressedImageResult } from '../../services/imageCompression';
import type { VisionAnalyzeResponse, VisionMode } from '../../types';
import { toSafeDisplayText } from '../neural/neuralGraphUtils';
import {
  formatLocalDateIso,
  resolveWorkoutReferenceIso,
  WorkoutDateSelector,
  type WorkoutDatePreset,
} from '../workout/WorkoutDateSelector';
import { MuscleBodyMap } from './MuscleBodyMap';

interface PhotoAnalyzerModalProps {
  isOpen: boolean;
  initialMode?: VisionMode;
  targetNodeId?: string;
  targetLocationName?: string;
  targetRoutineId?: string;
  onClose: () => void;
  onAnalyzed?: (result: VisionAnalyzeResponse) => void;
}

export function PhotoAnalyzerModal({
  isOpen,
  initialMode = 'workout',
  targetNodeId,
  targetLocationName,
  targetRoutineId,
  onClose,
  onAnalyzed,
}: PhotoAnalyzerModalProps) {
  const [mode, setMode] = useState<VisionMode>(initialMode);
  const [datePreset, setDatePreset] = useState<WorkoutDatePreset>('today');
  const [customDate, setCustomDate] = useState<string>(() => formatLocalDateIso(new Date()));
  const [compressed, setCompressed] = useState<CompressedImageResult | null>(null);
  const [userNote, setUserNote] = useState('');
  const [isCompressing, setIsCompressing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<VisionAnalyzeResponse | null>(null);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setDatePreset('today');
      setCustomDate(formatLocalDateIso(new Date()));
      setCompressed(null);
      setUserNote('');
      setErrorMessage(null);
      setResult(null);
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMessage('Selecione um arquivo de imagem válido (JPG, PNG ou WebP).');
      return;
    }

    setErrorMessage(null);
    setResult(null);
    setIsCompressing(true);
    try {
      const next = await compressImageFile(file);
      setCompressed(next);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Não foi possível preparar a foto.'
      );
    } finally {
      setIsCompressing(false);
    }
  };

  const handleAnalyze = async () => {
    if (!compressed || isAnalyzing) return;
    setIsAnalyzing(true);
    setErrorMessage(null);

    try {
      const recordedAt = resolveWorkoutReferenceIso(datePreset, customDate);
      const response = await api.analyzeVisionPhoto({
        mode,
        imageBase64: compressed.base64,
        mimeType: compressed.mimeType,
        ...(userNote.trim() ? { userNote: userNote.trim() } : {}),
        ...(targetNodeId ? { nodeId: targetNodeId } : {}),
        ...(targetLocationName ? { locationName: targetLocationName } : {}),
        ...(targetRoutineId ? { routineId: targetRoutineId } : {}),
        recordedAt,
      });

      setResult(response);
      window.dispatchEvent(
        new CustomEvent('respira:neural-updated', {
          detail: { focusNodeId: response.neuralNode.id },
        })
      );
      window.dispatchEvent(new Event('respira:routines-updated'));
      onAnalyzed?.(response);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Não foi possível analisar a foto agora. Tente tirar uma foto mais nítida ou tente novamente.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="photo-analyzer-title"
      data-testid="photo-analyzer-modal"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#030712]/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-[#1B3564] bg-gradient-to-b from-[#07132A] via-[#091833] to-[#0B1D3D] text-left shadow-2xl sm:rounded-3xl">
        {/* Cabeçalho */}
        <div className="flex items-start justify-between gap-3 border-b border-[#162C52] px-5 pb-4 pt-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-bold text-cyan-200">
              <Sparkles className="h-3.5 w-3.5" />
              Análise Inteligente por Foto
            </span>
            <h2
              id="photo-analyzer-title"
              className="mt-1.5 text-base font-extrabold text-white sm:text-lg"
            >
              {mode === 'workout'
                ? 'Anexar Foto do Treino / Exercícios'
                : 'Anexar Foto do Livro / Leitura'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar análise por foto"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-[#132952] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Corpo rolável */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Seletor de Modo: Treino vs Leitura */}
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Modo de análise por foto">
            <button
              type="button"
              onClick={() => {
                setMode('workout');
                setResult(null);
              }}
              aria-pressed={mode === 'workout'}
              className={`inline-flex min-h-[44px] touch-manipulation items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                mode === 'workout'
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                  : 'border-[#1C355E] bg-[#0B1730] text-slate-300 hover:text-white'
              }`}
            >
              <Dumbbell className="h-4 w-4" />
              Treino (Academia)
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('book');
                setResult(null);
              }}
              aria-pressed={mode === 'book'}
              className={`inline-flex min-h-[44px] touch-manipulation items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                mode === 'book'
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                  : 'border-[#1C355E] bg-[#0B1730] text-slate-300 hover:text-white'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              Leitura (Livro)
            </button>
          </div>

          {/* Pergunta explícita de data de referência ao anexar foto do treino */}
          {mode === 'workout' && (
            <WorkoutDateSelector
              preset={datePreset}
              customDate={customDate}
              onChangePreset={setDatePreset}
              onChangeCustomDate={setCustomDate}
            />
          )}

          {/* Inputs ocultos de câmera nativa e galeria */}
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            aria-label="Tirar foto com câmera"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            aria-label="Escolher foto da galeria"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />

          {/* Botões de Captura / Galeria */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              disabled={isCompressing || isAnalyzing}
              className="inline-flex min-h-[44px] touch-manipulation items-center justify-center gap-2 rounded-xl border border-cyan-500/45 bg-cyan-500/15 px-4 py-2.5 text-xs font-bold text-cyan-100 transition hover:bg-cyan-500/25 disabled:opacity-50"
            >
              <Camera className="h-4 w-4" />
              Usar câmera do celular
            </button>
            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              disabled={isCompressing || isAnalyzing}
              className="inline-flex min-h-[44px] touch-manipulation items-center justify-center gap-2 rounded-xl border border-[#1E3A6E] bg-[#0B1936] px-4 py-2.5 text-xs font-bold text-slate-200 transition hover:bg-[#132952] disabled:opacity-50"
            >
              <ImagePlus className="h-4 w-4" />
              Escolher da galeria
            </button>
          </div>

          {/* Preview da foto comprimida */}
          {isCompressing && (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#1A3360] bg-[#061022] p-4 text-xs text-cyan-200">
              <Loader2 className="h-4 w-4 animate-spin" />
              Otimizando imagem para envio rápido...
            </div>
          )}

          {compressed && (
            <div className="space-y-3 rounded-2xl border border-[#1A3360] bg-[#061022] p-3">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Pré-visualização pronta ({compressed.sizeKb} KB)</span>
                <button
                  type="button"
                  onClick={() => {
                    setCompressed(null);
                    setResult(null);
                  }}
                  className="text-rose-300 hover:underline"
                >
                  Trocar foto
                </button>
              </div>
              <img
                src={compressed.previewUrl}
                alt="Pré-visualização da foto anexada"
                className="max-h-52 w-full rounded-xl object-contain bg-[#040A16]"
              />

              <input
                type="text"
                value={userNote}
                onChange={(e) => setUserNote(e.target.value)}
                maxLength={200}
                placeholder={
                  mode === 'workout'
                    ? 'Observação opcional (ex.: Treino A peito e tríceps, 50 min)...'
                    : 'Observação opcional (ex.: Capítulo 3 antes de dormir)...'
                }
                className="w-full rounded-xl border border-[#1E3A6E] bg-[#0B1730] px-3 py-2.5 text-xs text-slate-100 placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none"
              />

              {!result && (
                <button
                  type="button"
                  onClick={() => void handleAnalyze()}
                  disabled={isAnalyzing}
                  className="inline-flex min-h-[44px] w-full touch-manipulation items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg transition hover:from-emerald-400 hover:to-cyan-400 disabled:opacity-60"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {mode === 'workout'
                        ? 'Analisando seu treino...'
                        : 'Identificando seu livro...'}
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      {mode === 'workout'
                        ? 'Analisar Treino e Pintar Mapa Muscular'
                        : 'Analisar Livro e Salvar na Rede Neural'}
                    </>
                  )}
                </button>
              )}
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-200"
            >
              {toSafeDisplayText(errorMessage)}
            </div>
          )}

          {/* Resultado Rico da Análise */}
          {result && (
            <div
              data-testid="vision-analysis-result"
              className="space-y-3 rounded-2xl border border-emerald-500/40 bg-[#07182B] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  Salvo na Rede Neural 2D e 3D
                </span>
                {result.confirmedRoutine && (
                  <span className="rounded-full border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-200">
                    Rotina confirmada: {toSafeDisplayText(result.confirmedRoutine.titulo)}
                  </span>
                )}
              </div>

              <h3 className="text-sm font-extrabold text-white">
                {toSafeDisplayText(result.analysis.title)}
              </h3>
              <p className="text-xs italic text-cyan-200">
                “{toSafeDisplayText(result.analysis.minimalistInsight)}”
              </p>

              {result.analysis.mode === 'workout' ? (
                <>
                  {/* Mapa Visual do Corpo Humano Pintado */}
                  <MuscleBodyMap
                    primaryMuscles={result.analysis.primaryMuscles}
                    secondaryMuscles={result.analysis.secondaryMuscles}
                  />

                  {result.analysis.exercises.length > 0 && (
                    <div className="rounded-xl border border-[#172C52] bg-[#0A1830] p-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                        Exercícios Identificados
                      </p>
                      <ul className="mt-1.5 flex flex-wrap gap-1.5">
                        {result.analysis.exercises.map((ex, i) => (
                          <li
                            key={i}
                            className="rounded-lg bg-[#11264A] px-2.5 py-1 text-[11px] font-medium text-slate-100"
                          >
                            {toSafeDisplayText(ex)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="space-y-2 text-xs leading-relaxed text-slate-200">
                    <p>
                      <strong className="text-cyan-300">Para que serve:</strong>{' '}
                      {toSafeDisplayText(result.analysis.purpose)}
                    </p>
                    <p className="flex items-start gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-950/25 p-2.5">
                      <HeartPulse className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>
                        <strong className="text-emerald-300">Benefício na ansiedade:</strong>{' '}
                        {toSafeDisplayText(result.analysis.anxietyBenefit)}
                      </span>
                    </p>
                    <p className="flex items-start gap-1.5 text-[11px] text-amber-200">
                      <Flame className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <span>
                        <strong>Calorias estimadas:</strong>{' '}
                        {toSafeDisplayText(result.analysis.estimatedCaloriesRange)}
                      </span>
                    </p>
                  </div>
                </>
              ) : (
                <div className="space-y-2.5 text-xs leading-relaxed text-slate-200">
                  <div className="rounded-xl border border-[#172C52] bg-[#0A1830] p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                      Resumo Básico
                    </p>
                    <p className="mt-1">{toSafeDisplayText(result.analysis.basicSummary)}</p>
                  </div>
                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/25 p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                      Reflexões &amp; Bem-Estar Emocional
                    </p>
                    <p className="mt-1">
                      {toSafeDisplayText(result.analysis.opinionsAndReflections)}
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-cyan-500 px-4 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-cyan-400"
              >
                Concluir e ver na Rede Neural
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
