import {
  AlertTriangle,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Clock,
  Dumbbell,
  ExternalLink,
  Home,
  Info,
  Loader2,
  MapPin,
  MessageCircle,
  RefreshCw,
  Send,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import type { CriticalRiskAlert, RoutineSummaryResponse } from '../../types';
import {
  buildNativeMapUrl,
  NATIVE_MAPS_LIMITATION_NOTICE,
} from '../../utils/nativeMaps';
import { formatNodeDateTime, toSafeDisplayText } from '../neural/neuralGraphUtils';
import { RoutineSchedulerCard } from './RoutineSchedulerCard';

interface RoutineSummaryPanelProps {
  initialSummary?: RoutineSummaryResponse | null;
  onGraphUpdated?: () => void;
}

const ZONE_LABELS: Record<string, string> = {
  RESIDENCIA: 'Na Residência',
  TRABALHO: 'No Trabalho',
  FACULDADE: 'Na Faculdade / Curso',
  ACADEMIA: 'Na Academia',
  EXTERNAL: 'Fora de Casa (Local Externo)',
  UNKNOWN: 'Aguardando primeiro check-in GPS',
};

export function RoutineSummaryPanel({
  initialSummary = null,
  onGraphUpdated,
}: RoutineSummaryPanelProps) {
  const [summary, setSummary] = useState<RoutineSummaryResponse | null>(initialSummary);
  const [days, setDays] = useState<number>(7);
  const [isLoading, setIsLoading] = useState<boolean>(!initialSummary);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [replyText, setReplyText] = useState('');
  const [externalContext, setExternalContext] = useState('');
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [replyFeedback, setReplyFeedback] = useState<string | null>(null);
  const [criticalAlert, setCriticalAlert] = useState<CriticalRiskAlert | null>(null);
  const [togglingHabitId, setTogglingHabitId] = useState<string | null>(null);
  const [habitToggleNotice, setHabitToggleNotice] = useState<string | null>(null);

  const loadSummary = useCallback(async (selectedDays: number) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await api.getRoutineSummary(selectedDays);
      setSummary(data);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Não foi possível carregar o resumo da rotina.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!initialSummary) {
      void loadSummary(days);
    }
  }, [initialSummary, days, loadSummary]);

  const handleToggleHabitStatus = async (
    habitId: string,
    currentStatus: 'confirmed' | 'pending'
  ) => {
    const nextStatus: 'confirmed' | 'pending' =
      currentStatus === 'confirmed' ? 'pending' : 'confirmed';
    setTogglingHabitId(habitId);
    setHabitToggleNotice(null);

    try {
      await api.updateNodeStatus(habitId, {
        status: nextStatus,
        confirmedBy: 'manual',
      });

      setSummary((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          highlights: {
            ...prev.highlights,
            habits: prev.highlights.habits.map((h) =>
              h.id === habitId ? { ...h, status: nextStatus } : h
            ),
          },
        };
      });

      setHabitToggleNotice(
        nextStatus === 'confirmed'
          ? 'Atividade confirmada e salva na Rede Neural!'
          : 'Atividade marcada como pendente (ainda não feita).'
      );

      window.dispatchEvent(
        new CustomEvent('respira:neural-updated', { detail: { focusNodeId: habitId } })
      );
      onGraphUpdated?.();
    } catch {
      setHabitToggleNotice('Não foi possível atualizar o status agora. Tente novamente.');
    } finally {
      setTogglingHabitId(null);
    }
  };

  const handleSendCheckinReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    setIsSendingReply(true);
    setReplyFeedback(null);
    setCriticalAlert(null);

    try {
      const result = await api.submitLocationCheckin({
        locationName: externalContext.trim() || 'Check-in da Rotina',
        locationCategory: 'OUTRO',
        triggerType: 'MANUAL',
        text: replyText.trim(),
        timestamp: new Date().toISOString(),
      });
      setReplyText('');
      setReplyFeedback(
        result.sessionSummary ||
          'Relato processado e registrado na sua Rede Neural 3D.'
      );
      if (result.criticalRisk && result.criticalAlert) {
        setCriticalAlert(result.criticalAlert);
      }
      window.dispatchEvent(
        new CustomEvent('respira:neural-updated', {
          detail: { focusNodeId: result.focusedNodeId },
        })
      );
      await loadSummary(days);
      onGraphUpdated?.();
    } catch {
      setReplyFeedback('Não foi possível processar sua resposta agora. Tente novamente.');
    } finally {
      setIsSendingReply(false);
    }
  };

  if (isLoading) {
    return (
      <section className="flex min-h-[320px] flex-col items-center justify-center rounded-3xl border border-[#172C52] bg-[#081327] p-6 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-cyan-400" />
        <p className="mt-3 text-sm font-semibold text-slate-200">
          Consolidando o Resumo Total da Rotina...
        </p>
      </section>
    );
  }

  if (errorMessage || !summary) {
    return (
      <section
        role="alert"
        className="flex min-h-[260px] flex-col items-center justify-center rounded-3xl border border-rose-500/40 bg-[#081327] p-6 text-center"
      >
        <p className="text-sm font-semibold text-rose-200">
          {toSafeDisplayText(errorMessage, 'Erro ao carregar resumo da rotina.')}
        </p>
        <button
          type="button"
          onClick={() => void loadSummary(days)}
          className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
        >
          <RefreshCw className="h-4 w-4" />
          Tentar novamente
        </button>
      </section>
    );
  }

  return (
    <section
      aria-label="Resumo Total da Rotina"
      className="flex w-full max-w-full flex-col gap-4 overflow-x-hidden rounded-3xl border border-[#172C52] bg-gradient-to-b from-[#060F22] to-[#0B1832] p-4 text-left shadow-xl sm:p-6"
    >
      {/* Cabeçalho + filtro de período */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#162C52] pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" />
            Resumo Total da Rotina
          </span>
          <h2 className="mt-1 text-lg font-extrabold text-white sm:text-xl">
            Locais Base, Saídas e Check-ins Pós-Chegada
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[1, 7, 30].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => {
                setDays(d);
                if (!initialSummary) void loadSummary(d);
              }}
              aria-pressed={days === d}
              className={`min-h-[44px] min-w-[44px] rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                days === d
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                  : 'border-[#1C355E] bg-[#0B1730] text-slate-300 hover:text-white'
              }`}
            >
              {d === 1 ? 'Hoje' : `${d} dias`}
            </button>
          ))}
        </div>
      </div>

      {/* Cards de Locais Base (Residência e Trabalho) + Presença Atual */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-[#1A3360] bg-[#09162E] p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
              <Home className="h-4 w-4" />
              Residência
            </span>
            <Link
              to="/preferences"
              className="text-[11px] font-semibold text-cyan-300 hover:underline"
            >
              Editar
            </Link>
          </div>
          {summary.baseLocations.residencia ? (
            <>
              <p className="mt-2 truncate text-sm font-bold text-white">
                {toSafeDisplayText(summary.baseLocations.residencia.name)}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Raio {summary.baseLocations.residencia.radiusMeters}m •{' '}
                {summary.baseLocations.residencia.latitude.toFixed(2)}°,{' '}
                {summary.baseLocations.residencia.longitude.toFixed(2)}°
              </p>
              {(() => {
                const mapLink = buildNativeMapUrl({
                  latitude: summary.baseLocations.residencia.latitude,
                  longitude: summary.baseLocations.residencia.longitude,
                  query:
                    summary.baseLocations.residencia.addressLabel ||
                    summary.baseLocations.residencia.name,
                });
                return mapLink.url ? (
                  <a
                    href={mapLink.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 rounded-lg bg-sky-600/25 px-2.5 py-1 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-600/40"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Abrir no mapa do celular
                  </a>
                ) : null;
              })()}
            </>
          ) : (
            <p className="mt-2 text-xs text-slate-400">
              Ainda não cadastrada. Configure em Preferências para ativar o check-in pós-chegada.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-[#1A3360] bg-[#09162E] p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-300">
              <Briefcase className="h-4 w-4" />
              Trabalho
            </span>
            <Link
              to="/preferences"
              className="text-[11px] font-semibold text-cyan-300 hover:underline"
            >
              Editar
            </Link>
          </div>
          {summary.baseLocations.trabalho ? (
            <>
              <p className="mt-2 truncate text-sm font-bold text-white">
                {toSafeDisplayText(summary.baseLocations.trabalho.name)}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Raio {summary.baseLocations.trabalho.radiusMeters}m •{' '}
                {summary.baseLocations.trabalho.latitude.toFixed(2)}°,{' '}
                {summary.baseLocations.trabalho.longitude.toFixed(2)}°
              </p>
              {(() => {
                const mapLink = buildNativeMapUrl({
                  latitude: summary.baseLocations.trabalho.latitude,
                  longitude: summary.baseLocations.trabalho.longitude,
                  query:
                    summary.baseLocations.trabalho.addressLabel ||
                    summary.baseLocations.trabalho.name,
                });
                return mapLink.url ? (
                  <a
                    href={mapLink.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 rounded-lg bg-sky-600/25 px-2.5 py-1 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-600/40"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Abrir no mapa do celular
                  </a>
                ) : null;
              })()}
            </>
          ) : (
            <p className="mt-2 text-xs text-slate-400">
              Ainda não cadastrado. Configure para monitorar a rotina de trabalho.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-[#1A3360] bg-[#09162E] p-4">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-300">
            <MapPin className="h-4 w-4" />
            Presença &amp; Check-in no App
          </span>
          <p className="mt-2 text-sm font-bold text-white">
            {ZONE_LABELS[summary.presenceState.lastZone] ?? 'Indefinido'}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            {summary.presenceState.lastArrivalHomeAt
              ? `Última chegada em casa: ${formatNodeDateTime(
                  summary.presenceState.lastArrivalHomeAt
                )}`
              : 'Ao mudar de local ou voltar para casa, o Respira exibe uma notificação acolhedora no app.'}
          </p>
        </div>
      </div>

      {/* Aviso breve sobre abertura no mapa nativo do celular */}
      {(summary.baseLocations.residencia || summary.baseLocations.trabalho) && (
        <p className="flex items-start gap-1.5 rounded-xl border border-sky-500/25 bg-sky-950/30 px-3 py-2 text-[11px] leading-snug text-slate-300">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
          <span>{NATIVE_MAPS_LIMITATION_NOTICE}</span>
        </p>
      )}

      {/* Rotinas Programadas: Criação Livre + Confirmação na Hora */}
      <RoutineSchedulerCard onRoutineConfirmed={onGraphUpdated} />

      {/* Contadores Consolidados */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/25 p-3">
          <p className="text-[11px] font-semibold text-emerald-300">Hábitos</p>
          <p className="mt-1 text-xl font-extrabold text-white">{summary.counts.habits}</p>
        </div>
        <div className="rounded-2xl border border-amber-500/30 bg-amber-950/25 p-3">
          <p className="text-[11px] font-semibold text-amber-300">Gatilhos</p>
          <p className="mt-1 text-xl font-extrabold text-white">{summary.counts.triggers}</p>
        </div>
        <div className="rounded-2xl border border-cyan-500/30 bg-cyan-950/25 p-3">
          <p className="text-[11px] font-semibold text-cyan-300">Soluções</p>
          <p className="mt-1 text-xl font-extrabold text-white">{summary.counts.solutions}</p>
        </div>
        <div className="rounded-2xl border border-violet-500/30 bg-violet-950/25 p-3">
          <p className="text-[11px] font-semibold text-violet-300">Check-ins Pós-Chegada</p>
          <p className="mt-1 text-xl font-extrabold text-white">
            {summary.counts.whatsappCheckins}
          </p>
        </div>
      </div>

      {/* Minhas Atividades & Confirmação Direta (Já foi feito / Pendente) */}
      <div className="rounded-2xl border border-[#1A3360] bg-[#09162E] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              Confirmação de Atividades da Rotina
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Toque no botão de cada atividade para marcar se <strong>já foi feito</strong> ou{' '}
              <strong>ainda não feito</strong>. O estado fica salvo no banco de dados.
            </p>
          </div>
          {habitToggleNotice && (
            <span className="inline-flex items-center gap-1 rounded-full border border-cyan-500/35 bg-cyan-950/50 px-3 py-1 text-[11px] font-medium text-cyan-200">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              {toSafeDisplayText(habitToggleNotice)}
            </span>
          )}
        </div>

        {summary.highlights.habits.length === 0 ? (
          <p className="mt-3 text-xs text-slate-400">
            Nenhum hábito registrado neste período ainda. Cadastre atividades ou faça um check-in
            abaixo.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {summary.highlights.habits.map((habit) => {
              const status: 'confirmed' | 'pending' =
                habit.status === 'pending' ? 'pending' : 'confirmed';
              const isConfirmed = status === 'confirmed';
              const isBusy = togglingHabitId === habit.id;

              return (
                <li
                  key={habit.id}
                  className="flex flex-col gap-2.5 rounded-xl border border-[#172C52] bg-[#0C1D3A] px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-bold text-slate-100">
                        {toSafeDisplayText(habit.label)}
                      </p>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          isConfirmed
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-amber-500/20 text-amber-200'
                        }`}
                      >
                        {isConfirmed ? (
                          <>
                            <CheckCircle2 className="h-3 w-3" />
                            Confirmado
                          </>
                        ) : (
                          <>
                            <Clock className="h-3 w-3" />
                            Ainda não feito
                          </>
                        )}
                      </span>
                    </div>
                    {habit.locationName && (
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Local vinculado: {toSafeDisplayText(habit.locationName)}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleToggleHabitStatus(habit.id, status)}
                    aria-pressed={isConfirmed}
                    className={`inline-flex min-h-[44px] shrink-0 touch-manipulation items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition disabled:opacity-60 ${
                      isConfirmed
                        ? 'border border-amber-400/40 bg-amber-950/40 text-amber-200 hover:bg-amber-900/50'
                        : 'bg-emerald-500 text-slate-950 shadow-sm shadow-emerald-500/25 hover:bg-emerald-400'
                    }`}
                  >
                    {isBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : isConfirmed ? (
                      <Clock className="h-4 w-4" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    {isBusy
                      ? 'Salvando...'
                      : isConfirmed
                        ? 'Marcar como não feito'
                        : 'Marcar como feito'}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Formulário rápido para responder o check-in pós-chegada (alimenta Rede Neural + Gemini) */}
      <form
        onSubmit={(e) => void handleSendCheckinReply(e)}
        className="space-y-3 rounded-2xl border border-emerald-500/30 bg-[#081A2C] p-4"
      >
        <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
          <MessageCircle className="h-4 w-4" />
          Registrar Check-in de Local ou Momento (In-App)
        </div>
        <p className="text-xs text-slate-300">
          Quer contar como foi seu dia no trabalho, na academia ou em um restaurante? O Respira
          processa seu relato e atualiza sua Rede Neural 3D automaticamente.
        </p>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <input
            type="text"
            value={externalContext}
            onChange={(e) => setExternalContext(e.target.value)}
            placeholder="Onde você estava? (ex: Restaurante com amigos)"
            maxLength={120}
            className="rounded-xl border border-[#1C355E] bg-[#0B1730] px-3 py-2.5 text-xs text-slate-100 placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none"
          />
          <input
            type="text"
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Como você chegou e como foi esse momento?"
            maxLength={2500}
            className="rounded-xl border border-[#1C355E] bg-[#0B1730] px-3 py-2.5 text-xs text-slate-100 placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none sm:col-span-2"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {replyFeedback ? (
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-200">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              {toSafeDisplayText(replyFeedback)}
            </p>
          ) : (
            <span />
          )}

          <button
            type="submit"
            disabled={isSendingReply || !replyText.trim()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-500 disabled:opacity-50"
          >
            {isSendingReply ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Registrar e Atualizar Rede Neural
          </button>
        </div>

        {criticalAlert && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/60 bg-rose-950/60 p-3 text-xs text-rose-100"
          >
            <p className="flex items-center gap-1.5 font-bold text-rose-300">
              <AlertTriangle className="h-4 w-4" />
              Apoio Imediato Recomendado
            </p>
            <p className="mt-1">{toSafeDisplayText(criticalAlert.recommendedAction)}</p>
          </div>
        )}
      </form>

      {/* Saídas Externas + Recomendações */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#1A3360] bg-[#09162E] p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Saídas Externas e Retornos ({summary.externalOutings.length})
          </h3>
          {summary.externalOutings.length === 0 ? (
            <p className="mt-2 text-xs text-slate-400">
              Nenhuma saída externa com retorno à residência registrada neste período.
            </p>
          ) : (
            <ul className="mt-2.5 space-y-2">
              {summary.externalOutings.map((out) => (
                <li
                  key={out.id}
                  className="rounded-xl border border-[#172C52] bg-[#0C1D3A] px-3 py-2"
                >
                  <p className="break-words text-xs font-bold text-slate-100">
                    {toSafeDisplayText(out.label)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {out.originLabel ? `Origem: ${toSafeDisplayText(out.originLabel)} • ` : ''}
                    {formatNodeDateTime(out.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-[#1A3360] bg-[#09162E] p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
            Insights e Recomendações da Rotina
          </h3>
          <ul className="mt-2.5 space-y-2">
            {summary.recommendations.map((rec, idx) => (
              <li
                key={idx}
                className="rounded-xl border border-cyan-500/25 bg-cyan-950/25 px-3 py-2 text-xs leading-relaxed text-slate-200"
              >
                {toSafeDisplayText(rec)}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Guia Prático: Benefícios do Hábito da Leitura e Academia Periódica */}
      <div
        aria-label="Benefícios e dicas práticas de leitura e academia periódica"
        className="grid grid-cols-1 gap-3 lg:grid-cols-2"
      >
        <article className="rounded-2xl border border-cyan-500/30 bg-gradient-to-br from-[#081730] to-[#0C2042] p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-300">
            <BookOpen className="h-4 w-4 shrink-0" />
            Em que o hábito da leitura ajuda
          </div>
          <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-slate-200">
            <li>
              • <strong>Redução do estresse e da ruminação mental:</strong> ler direciona a atenção
              para uma narrativa clara e interrompe ciclos repetitivos de preocupação.
            </li>
            <li>
              • <strong>Desaceleração antes de dormir ou após momentos tensos:</strong> substitui o
              excesso de telas por um ritmo calmo que sinaliza segurança ao cérebro.
            </li>
            <li>
              • <strong>Foco e regulação emocional:</strong> treina a concentração sustentada e
              ajuda a nomear sentimentos com mais clareza.
            </li>
          </ul>
          <p className="mt-3 rounded-xl border border-cyan-400/20 bg-[#061124] px-3 py-2 text-[11px] text-cyan-100">
            <strong>Dica prática:</strong> comece com 10 a 15 minutos por dia, de preferência em um
            livro leve longe de notificações antes de dormir.
          </p>
        </article>

        <article className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-[#081A2E] to-[#0A253A] p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
            <Dumbbell className="h-4 w-4 shrink-0" />
            Em que a academia periódica ajuda
          </div>
          <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-slate-200">
            <li>
              • <strong>Liberação de endorfinas e bem-estar:</strong> estimula neurotransmissores
              ligados ao equilíbrio do humor e à sensação de alívio.
            </li>
            <li>
              • <strong>Alívio gradual da tensão física:</strong> descarrega a adrenalina acumulada
              em ombros, peito e respiração curta.
            </li>
            <li>
              • <strong>Sono mais profundo e resiliência:</strong> melhora a recuperação noturna e
              diminui a probabilidade de picos de ansiedade ao longo da semana.
            </li>
          </ul>
          <p className="mt-3 rounded-xl border border-emerald-400/20 bg-[#061422] px-3 py-2 text-[11px] text-emerald-100">
            <strong>Dicas práticas:</strong> busque regularidade realista sem culpa (2 a 4x/semana
            já faz diferença), faça aquecimento leve, mantenha boa hidratação e observe como corpo e
            mente ficam logo após o treino.
          </p>
        </article>
      </div>
    </section>
  );
}
