import {
  AlertTriangle,
  BellRing,
  Briefcase,
  CheckCircle2,
  Dumbbell,
  ExternalLink,
  GraduationCap,
  Home,
  Info,
  Loader2,
  MapPin,
  Send,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLocationCheckin } from '../../contexts/LocationCheckinContext';
import { api } from '../../services/api';
import type { CriticalRiskAlert } from '../../types';
import {
  buildNativeMapUrl,
  NATIVE_MAPS_LIMITATION_NOTICE,
} from '../../utils/nativeMaps';
import { toSafeDisplayText } from '../neural/neuralGraphUtils';

function getCategoryIcon(category: string) {
  const cat = category.toUpperCase();
  if (cat === 'RESIDENCIA') return Home;
  if (cat === 'TRABALHO') return Briefcase;
  if (cat === 'FACULDADE' || cat === 'ESTUDO') return GraduationCap;
  if (cat === 'ACADEMIA') return Dumbbell;
  if (cat === 'RESTAURANTE' || cat === 'CAFE' || cat === 'LAZER') return Utensils;
  return MapPin;
}

export function LocationCheckinOverlay() {
  const navigate = useNavigate();
  const {
    bannerPrompt,
    modalPrompt,
    retroactiveVisits,
    openModalForPrompt,
    dismissBanner,
    closeModal,
    clearPromptAfterSubmit,
    confirmRetroactiveVisit,
    dismissRetroactiveVisit,
  } = useLocationCheckin();

  const [isConfirmingRetro, setIsConfirmingRetro] = useState(false);
  const firstRetroVisit = retroactiveVisits[0] ?? null;

  const [text, setText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [criticalAlert, setCriticalAlert] = useState<CriticalRiskAlert | null>(null);
  const [successNote, setSuccessNote] = useState<string | null>(null);

  useEffect(() => {
    if (modalPrompt) {
      setText('');
      setErrorMessage(null);
      setCriticalAlert(null);
      setSuccessNote(null);
    }
  }, [modalPrompt?.id]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!modalPrompt || !text.trim() || isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    setCriticalAlert(null);

    try {
      const response = await api.submitLocationCheckin({
        locationName: modalPrompt.locationName,
        locationCategory: modalPrompt.locationCategory,
        triggerType: modalPrompt.triggerType,
        text: text.trim(),
        timestamp: new Date().toISOString(),
        latitude: modalPrompt.latitude,
        longitude: modalPrompt.longitude,
        ...(modalPrompt.addressLabel ? { addressLabel: modalPrompt.addressLabel } : {}),
      });

      window.dispatchEvent(
        new CustomEvent('respira:neural-updated', {
          detail: { focusNodeId: response.focusedNodeId },
        })
      );

      if (response.criticalRisk && response.criticalAlert) {
        setCriticalAlert(response.criticalAlert);
        setSuccessNote(
          'Seu relato foi salvo na Rede Neural. Por favor, considere acionar apoio agora.'
        );
        return;
      }

      clearPromptAfterSubmit();
      navigate(`/rede-neural?focusNodeId=${encodeURIComponent(response.focusedNodeId)}`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Não foi possível registrar seu relato agora. Tente novamente.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const ModalIcon = modalPrompt ? getCategoryIcon(modalPrompt.locationCategory) : MapPin;
  const RetroIcon = firstRetroVisit ? getCategoryIcon(firstRetroVisit.category) : MapPin;

  return (
    <>
      {/* 0. Localizador Retroativo ao abrir o app (ex: passagem pela Academia na hospedagem gratuita) */}
      {firstRetroVisit && !bannerPrompt && !modalPrompt && (
        <div
          role="status"
          aria-live="polite"
          data-testid="retroactive-visit-banner"
          className="fixed bottom-4 left-3 right-3 z-50 mx-auto max-w-md rounded-2xl border border-emerald-400/45 bg-gradient-to-r from-[#07182B] via-[#0A223A] to-[#081A33] p-3.5 text-left shadow-2xl backdrop-blur-md sm:left-auto sm:right-5 sm:top-20 sm:bottom-auto"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
              <RetroIcon className="h-5 w-5" />
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                Passagem detectada pelo localizador
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-100">
                Identificamos sua passagem recente em{' '}
                <strong>{toSafeDisplayText(firstRetroVisit.locationName)}</strong> (
                {firstRetroVisit.distanceMeters}m do raio cadastrado). Essa atividade já foi feita?
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isConfirmingRetro}
                  onClick={async () => {
                    setIsConfirmingRetro(true);
                    await confirmRetroactiveVisit(firstRetroVisit);
                    setIsConfirmingRetro(false);
                  }}
                  className="inline-flex min-h-[44px] touch-manipulation items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
                >
                  {isConfirmingRetro ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  Já foi feito — Confirmar
                </button>
                <button
                  type="button"
                  disabled={isConfirmingRetro}
                  onClick={() => dismissRetroactiveVisit(firstRetroVisit)}
                  className="inline-flex min-h-[44px] touch-manipulation items-center rounded-xl border border-[#1E3A6E] bg-[#0B1936] px-3 py-2 text-xs font-semibold text-slate-300 transition hover:text-white"
                >
                  Ainda não feito
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => dismissRetroactiveVisit(firstRetroVisit)}
              aria-label="Dispensar aviso de passagem recente"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-[#132952] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* 1. Notificação In-App (Banner / Toast interativo quando o modal não está aberto) */}
      {bannerPrompt && !modalPrompt && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-3 right-3 z-50 mx-auto max-w-md rounded-2xl border border-cyan-400/45 bg-gradient-to-r from-[#07152E] via-[#0B1E40] to-[#091A36] p-3.5 text-left shadow-2xl shadow-cyan-950/70 backdrop-blur-md sm:left-auto sm:right-5 sm:top-20 sm:bottom-auto"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/40 bg-cyan-500/15 text-cyan-300">
              <BellRing className="h-5 w-5" />
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                {toSafeDisplayText(bannerPrompt.title)}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-100">
                {toSafeDisplayText(bannerPrompt.question)}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openModalForPrompt(bannerPrompt)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-cyan-400"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Responder agora
                </button>
                <button
                  type="button"
                  onClick={dismissBanner}
                  className="inline-flex min-h-[40px] items-center rounded-xl border border-[#1E3A6E] bg-[#0B1936] px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:text-white"
                >
                  Agora não
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={dismissBanner}
              aria-label="Fechar notificação de local"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-[#132952] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* 2. Popup / Modal Contextual com Caixinha de Texto */}
      {modalPrompt && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#030712]/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="location-checkin-modal-title"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-t-3xl border border-[#1B3564] bg-gradient-to-b from-[#07132A] via-[#091833] to-[#0B1D3D] text-left shadow-2xl sm:rounded-3xl">
            {/* Cabeçalho */}
            <div className="flex items-start justify-between gap-3 border-b border-[#162C52] px-5 pb-4 pt-5">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-bold text-cyan-200">
                  <ModalIcon className="h-3.5 w-3.5" />
                  {toSafeDisplayText(modalPrompt.locationName)}
                </span>
                <h2
                  id="location-checkin-modal-title"
                  className="mt-2.5 text-base font-extrabold leading-snug text-white sm:text-lg"
                >
                  {toSafeDisplayText(modalPrompt.question)}
                </h2>
                {modalPrompt.addressLabel && (
                  <p className="mt-1 truncate text-[11px] text-slate-400">
                    {toSafeDisplayText(modalPrompt.addressLabel)}
                  </p>
                )}
                {(() => {
                  const mapLink = buildNativeMapUrl({
                    latitude: modalPrompt.latitude,
                    longitude: modalPrompt.longitude,
                    query: modalPrompt.addressLabel || modalPrompt.locationName,
                  });
                  return mapLink.url ? (
                    <div className="mt-2 space-y-1">
                      <a
                        href={mapLink.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600/25 px-2.5 py-1 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-600/40"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Abrir no mapa do celular ({mapLink.appLabel})
                      </a>
                      <p className="flex items-start gap-1 text-[10px] leading-snug text-slate-400">
                        <Info className="mt-0.5 h-3 w-3 shrink-0 text-sky-400" />
                        <span>{NATIVE_MAPS_LIMITATION_NOTICE}</span>
                      </p>
                    </div>
                  ) : null;
                })()}
              </div>

              <button
                type="button"
                onClick={closeModal}
                aria-label="Fechar popup de check-in"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-[#132952] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Corpo do formulário */}
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 px-5 py-5">
              <div>
                <label
                  htmlFor="location-checkin-textarea"
                  className="mb-1.5 block text-xs font-semibold text-slate-300"
                >
                  Como foi esse momento ou como você está se sentindo?
                </label>
                <textarea
                  id="location-checkin-textarea"
                  rows={4}
                  maxLength={2500}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Escreva livremente, sem pressão... Ex: Foi um dia puxado no trabalho, mas consegui respirar fundo e desacelerar ao chegar em casa."
                  className="w-full resize-none rounded-2xl border border-[#1E3A6E] bg-[#061022] px-3.5 py-3 text-sm leading-relaxed text-slate-100 placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                  autoFocus
                />
                <p className="mt-1.5 text-[11px] text-slate-400">
                  Seu relato alimenta sua <strong>Rede Neural 3D</strong> com resumo, emoção
                  predominante e conexões automáticas.
                </p>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-200"
                >
                  {toSafeDisplayText(errorMessage)}
                </div>
              )}

              {successNote && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-200">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{toSafeDisplayText(successNote)}</span>
                </div>
              )}

              {criticalAlert && (
                <div
                  role="alert"
                  className="rounded-2xl border border-rose-500/60 bg-rose-950/70 p-3.5 text-xs text-rose-100"
                >
                  <p className="flex items-center gap-1.5 font-bold text-rose-300">
                    <AlertTriangle className="h-4 w-4" />
                    Apoio Imediato Recomendado
                  </p>
                  <p className="mt-1 leading-relaxed">
                    {toSafeDisplayText(criticalAlert.recommendedAction)}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {criticalAlert.emergencyNumbers.map((em) => (
                      <a
                        key={em.number}
                        href={`tel:${em.number}`}
                        className="inline-flex items-center rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500"
                      >
                        Ligar {em.number} ({em.label.split('-')[0].trim()})
                      </a>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => {
                    closeModal();
                    dismissBanner();
                  }}
                  disabled={isSubmitting}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#1E3A6E] bg-[#0B1936] px-4 py-2.5 text-xs font-semibold text-slate-300 transition hover:bg-[#132952] hover:text-white disabled:opacity-50"
                >
                  Pular / Agora não
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting || !text.trim()}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:from-emerald-400 hover:to-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Atualizando Rede Neural...
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      Registrar e Atualizar Rede Neural
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
