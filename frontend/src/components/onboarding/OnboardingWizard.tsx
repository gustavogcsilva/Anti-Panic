import {
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  HeartHandshake,
  Loader2,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Sunset,
  Trash2,
  X,
} from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { ApiError, api } from '../../services/api';
import type {
  SavedLocation,
  ScheduledActivity,
  ScheduledActivityPeriod,
} from '../../types';
import { SavedLocationsEditor } from '../location/SavedLocationsEditor';

interface OnboardingWizardProps {
  isOpen: boolean;
  onClose?: () => void;
  onCompleted?: () => void;
}

const HOBBY_CHIPS = [
  'Caminhar ao ar livre',
  'Ouvir música',
  'Ler livros',
  'Exercícios físicos',
  'Meditar ou respirar',
  'Assistir filmes/séries',
  'Cozinhar',
  'Conversar com amigos',
  'Escrever ou desenhar',
  'Passar tempo na natureza',
  'Cuidar de plantas/pets',
  'Jogos relaxantes',
];

const MOMENT_CHIPS = [
  'Ansiedade frequente',
  'Estresse no trabalho/estudos',
  'Insônia',
  'Buscando autoconhecimento',
  'Passando por luto/mudança',
  'Cansaço emocional',
  'Sensação de sobrecarga',
  'Querendo criar hábitos saudáveis',
];

const ROUTINE_SUGGESTIONS = [
  'Caminhada',
  'Academia',
  'Leitura',
  'Meditação',
  'Alongamento / Yoga',
  'Corrida',
  'Terapia',
  'Escrever no diário',
];

const PERIOD_OPTIONS: Array<{
  value: ScheduledActivityPeriod;
  label: string;
  defaultTime: string;
  icon: typeof Sun;
}> = [
  { value: 'MANHA', label: 'Manhã', defaultTime: '07:30', icon: Sun },
  { value: 'TARDE', label: 'Tarde', defaultTime: '15:00', icon: Sunset },
  { value: 'NOITE', label: 'Noite', defaultTime: '19:30', icon: Moon },
];

const PERIOD_BADGE_LABELS: Record<ScheduledActivityPeriod, string> = {
  MANHA: 'Manhã',
  TARDE: 'Tarde',
  NOITE: 'Noite',
};

export function OnboardingWizard({
  isOpen,
  onClose,
  onCompleted,
}: OnboardingWizardProps) {
  const { user, updateLocalProfile } = useAuth();
  const firstName = user?.nome?.trim().split(/\s+/)[0] || 'você';

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Passo 1: Interesses e hobbies
  const [selectedHobbies, setSelectedHobbies] = useState<string[]>(
    user?.profile?.hobbiesAndInterests ?? []
  );
  const [customHobby, setCustomHobby] = useState('');

  // Passo 2: Momento atual
  const [selectedMoments, setSelectedMoments] = useState<string[]>(
    user?.profile?.currentMoment ?? []
  );
  const [momentNote, setMomentNote] = useState(user?.profile?.currentMomentNote ?? '');

  // Passo 3: Atividades de rotina + locais de referência opcionais
  const [activities, setActivities] = useState<ScheduledActivity[]>(
    user?.profile?.scheduledActivities ?? []
  );
  const [activityName, setActivityName] = useState('');
  const [activityPeriod, setActivityPeriod] = useState<ScheduledActivityPeriod>('MANHA');
  const [activityTime, setActivityTime] = useState('07:30');
  const [locationPermissionEnabled, setLocationPermissionEnabled] = useState<boolean>(
    Boolean(user?.profile?.locationPermissionEnabled)
  );
  const [savedLocations, setSavedLocations] = useState<SavedLocation[]>(
    user?.profile?.savedLocations ?? []
  );
  const [whatsappPhone, setWhatsappPhone] = useState<string>(
    user?.profile?.whatsappPhone ?? ''
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) {
    return null;
  }

  const toggleItem = (
    item: string,
    list: string[],
    setter: (next: string[]) => void
  ) => {
    if (list.includes(item)) {
      setter(list.filter((i) => i !== item));
    } else {
      setter([...list, item]);
    }
  };

  const handleAddCustomHobby = () => {
    const cleaned = customHobby.trim().slice(0, 80);
    if (!cleaned) return;
    const alreadyExists = selectedHobbies.some(
      (h) => h.toLowerCase() === cleaned.toLowerCase()
    );
    if (!alreadyExists) {
      setSelectedHobbies((prev) => [...prev, cleaned]);
    }
    setCustomHobby('');
  };

  const handleHobbyKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddCustomHobby();
    }
  };

  const handlePeriodChange = (period: ScheduledActivityPeriod) => {
    setActivityPeriod(period);
    const preset = PERIOD_OPTIONS.find((p) => p.value === period);
    if (preset && !activityTime) {
      setActivityTime(preset.defaultTime);
    } else if (preset) {
      setActivityTime(preset.defaultTime);
    }
  };

  const handleAddActivity = (overrideName?: string) => {
    const name = (overrideName ?? activityName).trim().slice(0, 120);
    if (!name) return;

    const cleanTime = /^\d{2}:\d{2}$/.test(activityTime.trim())
      ? activityTime.trim()
      : undefined;

    const alreadyExists = activities.some(
      (a) =>
        a.activity.toLowerCase() === name.toLowerCase() &&
        a.period === activityPeriod
    );

    if (!alreadyExists) {
      setActivities((prev) => [
        ...prev,
        cleanTime
          ? { activity: name, period: activityPeriod, time: cleanTime }
          : { activity: name, period: activityPeriod },
      ]);
    }

    if (!overrideName) {
      setActivityName('');
    }
  };

  const handleActivityKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddActivity();
    }
  };

  const handleRemoveActivity = (index: number) => {
    setActivities((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleFinish = async () => {
    setErrorMessage(null);
    setIsSubmitting(true);

    // Se o usuário digitou uma atividade no input mas esqueceu de clicar em "+", incluímos automaticamente
    const finalActivities = [...activities];
    const pendingActivity = activityName.trim().slice(0, 120);
    if (pendingActivity) {
      const cleanTime = /^\d{2}:\d{2}$/.test(activityTime.trim())
        ? activityTime.trim()
        : undefined;
      const exists = finalActivities.some(
        (a) =>
          a.activity.toLowerCase() === pendingActivity.toLowerCase() &&
          a.period === activityPeriod
      );
      if (!exists) {
        finalActivities.push(
          cleanTime
            ? { activity: pendingActivity, period: activityPeriod, time: cleanTime }
            : { activity: pendingActivity, period: activityPeriod }
        );
      }
    }

    try {
      const response = await api.saveOnboarding({
        hobbiesAndInterests: selectedHobbies,
        currentMoment: selectedMoments,
        currentMomentNote: momentNote.trim() || null,
        scheduledActivities: finalActivities,
        locationPermissionEnabled,
        savedLocations,
        whatsappPhone: whatsappPhone.trim() || null,
      });

      updateLocalProfile(response.profile);
      onCompleted?.();
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage(
          'Não foi possível salvar seu perfil agora. Tente novamente em instantes.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const customAddedHobbies = selectedHobbies.filter((h) => !HOBBY_CHIPS.includes(h));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-wizard-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:border dark:border-slate-800 dark:bg-slate-900 sm:rounded-3xl">
        {/* Cabeçalho acolhedor + barra de progresso */}
        <div className="border-b border-calm-100 bg-gradient-to-r from-calm-50 via-white to-calm-50/70 px-5 pb-4 pt-5 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-calm-950/40">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-calm-100 px-2.5 py-0.5 text-xs font-semibold text-calm-800 dark:bg-calm-900/60 dark:text-calm-200">
                <Sparkles className="h-3.5 w-3.5" />
                Passo {step} de 3
              </span>
              <h2
                id="onboarding-wizard-title"
                className="mt-2 text-lg font-bold text-slate-900 dark:text-slate-100 sm:text-xl"
              >
                {step === 1 && `Bem-vindo(a), ${firstName}!`}
                {step === 2 && 'Como você tem se sentido?'}
                {step === 3 && 'Sua rotina de bem-estar'}
              </h2>
            </div>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                title="Responder depois"
              >
                <span className="hidden sm:inline">Depois</span>
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Barra de progresso */}
          <div className="mt-4 flex gap-2">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                  idx <= step
                    ? 'bg-calm-500 dark:bg-calm-400'
                    : 'bg-calm-100 dark:bg-slate-800'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Corpo rolável */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {step === 1 && (
            <div className="space-y-4">
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                <strong className="font-semibold text-slate-800 dark:text-slate-100">
                  O que você gosta de fazer quando precisa recarregar as energias?
                </strong>{' '}
                Isso nos ajuda a personalizar o apoio e reconhecer o que te faz bem.
              </p>

              <div className="flex flex-wrap gap-2">
                {[...HOBBY_CHIPS, ...customAddedHobbies].map((hobby) => {
                  const selected = selectedHobbies.includes(hobby);
                  return (
                    <button
                      key={hobby}
                      type="button"
                      onClick={() =>
                        toggleItem(hobby, selectedHobbies, setSelectedHobbies)
                      }
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition sm:text-sm ${
                        selected
                          ? 'border-calm-500 bg-calm-500 text-white shadow-sm shadow-calm-500/25 dark:border-calm-400 dark:bg-calm-600'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-calm-300 hover:bg-calm-50/70 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:border-calm-600'
                      }`}
                    >
                      {selected && <Check className="h-3.5 w-3.5" />}
                      {hobby}
                    </button>
                  );
                })}
              </div>

              <div className="pt-2">
                <label
                  htmlFor="custom-hobby-input"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
                >
                  Outro interesse (opcional)
                </label>
                <div className="flex gap-2">
                  <input
                    id="custom-hobby-input"
                    type="text"
                    value={customHobby}
                    onChange={(e) => setCustomHobby(e.target.value)}
                    onKeyDown={handleHobbyKeyDown}
                    placeholder="Ex: Tocar violão, nadar, fotografia..."
                    maxLength={80}
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-calm-500 focus:outline-none focus:ring-2 focus:ring-calm-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-calm-900"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomHobby}
                    disabled={!customHobby.trim()}
                    className="inline-flex items-center gap-1 rounded-xl bg-calm-600 px-3.5 py-2.5 text-sm font-semibold text-white transition hover:bg-calm-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                    <span className="hidden sm:inline">Adicionar</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 rounded-2xl bg-calm-50/80 p-3.5 dark:bg-slate-800/70">
                <HeartHandshake className="mt-0.5 h-5 w-5 shrink-0 text-calm-600 dark:text-calm-400" />
                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                  <strong>Como você descreveria o momento que está vivendo agora?</strong>{' '}
                  Você pode marcar quantas opções fizerem sentido.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {MOMENT_CHIPS.map((moment) => {
                  const selected = selectedMoments.includes(moment);
                  return (
                    <button
                      key={moment}
                      type="button"
                      onClick={() =>
                        toggleItem(moment, selectedMoments, setSelectedMoments)
                      }
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition sm:text-sm ${
                        selected
                          ? 'border-calm-500 bg-calm-500 text-white shadow-sm shadow-calm-500/25 dark:border-calm-400 dark:bg-calm-600'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-calm-300 hover:bg-calm-50/70 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:border-calm-600'
                      }`}
                    >
                      {selected && <Check className="h-3.5 w-3.5" />}
                      {moment}
                    </button>
                  );
                })}
              </div>

              <div className="pt-1">
                <label
                  htmlFor="moment-note-textarea"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
                >
                  Quer compartilhar um pouco mais? (opcional)
                </label>
                <textarea
                  id="moment-note-textarea"
                  rows={3}
                  maxLength={500}
                  value={momentNote}
                  onChange={(e) => setMomentNote(e.target.value)}
                  placeholder="Ex: Tenho sentido mais aperto no peito à noite depois de dias corridos..."
                  className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-calm-500 focus:outline-none focus:ring-2 focus:ring-calm-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-calm-900"
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 rounded-2xl bg-calm-50/80 p-3.5 dark:bg-slate-800/70">
                <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-calm-600 dark:text-calm-400" />
                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                  <strong>Você tem alguma atividade na rotina que te faz bem?</strong>{' '}
                  Elas vão formar os primeiros hábitos da sua rede de bem-estar.
                </p>
              </div>

              {/* Sugestões rápidas */}
              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Sugestões rápidas
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {ROUTINE_SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => setActivityName(suggestion)}
                      className="rounded-full border border-calm-200 bg-calm-50/60 px-3 py-1 text-xs font-medium text-calm-800 transition hover:bg-calm-100 dark:border-calm-800 dark:bg-calm-950/50 dark:text-calm-200 dark:hover:bg-calm-900/60"
                    >
                      + {suggestion}
                    </button>
                  ))}
                </div>
              </div>

              {/* Formulário de atividade + turno + horário */}
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
                <input
                  type="text"
                  value={activityName}
                  onChange={(e) => setActivityName(e.target.value)}
                  onKeyDown={handleActivityKeyDown}
                  placeholder="Ex: Caminhada na academia, Leitura antes de dormir..."
                  maxLength={120}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-calm-500 focus:outline-none focus:ring-2 focus:ring-calm-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex flex-1 gap-1.5">
                    {PERIOD_OPTIONS.map(({ value, label, icon: Icon }) => {
                      const active = activityPeriod === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          onClick={() => handlePeriodChange(value)}
                          className={`flex flex-1 items-center justify-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                            active
                              ? 'border-calm-500 bg-calm-500 text-white'
                              : 'border-slate-200 bg-white text-slate-600 hover:border-calm-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  <input
                    type="time"
                    value={activityTime}
                    onChange={(e) => setActivityTime(e.target.value)}
                    aria-label="Horário aproximado"
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 focus:border-calm-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleAddActivity()}
                  disabled={!activityName.trim()}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-calm-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-calm-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                  Adicionar à minha rotina
                </button>
              </div>

              {/* Lista de atividades adicionadas */}
              {activities.length > 0 ? (
                <ul className="space-y-2">
                  {activities.map((item, idx) => (
                    <li
                      key={`${item.activity}-${item.period}-${idx}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-calm-100 bg-white px-3.5 py-2.5 shadow-sm dark:border-slate-700 dark:bg-slate-800/80"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                          {item.activity}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {PERIOD_BADGE_LABELS[item.period]}
                          {item.time ? ` • ${item.time}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveActivity(idx)}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                        aria-label={`Remover ${item.activity}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-center text-xs text-slate-400">
                  Nenhuma atividade adicionada ainda — você também pode concluir sem adicionar e configurar depois.
                </p>
              )}

              <SavedLocationsEditor
                locationPermissionEnabled={locationPermissionEnabled}
                onTogglePermission={setLocationPermissionEnabled}
                savedLocations={savedLocations}
                onChangeLocations={setSavedLocations}
                whatsappPhone={whatsappPhone}
                onChangeWhatsappPhone={setWhatsappPhone}
                suggestedActivity={activities[0]?.activity}
              />
            </div>
          )}

          {errorMessage && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              {errorMessage}
            </div>
          )}
        </div>

        {/* Rodapé de navegação */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-4 dark:border-slate-800 dark:bg-slate-900/90">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((prev) => (prev === 3 ? 2 : 1))}
              disabled={isSubmitting}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ChevronLeft className="h-4 w-4" />
              Voltar
            </button>
          ) : (
            <div />
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((prev) => (prev === 1 ? 2 : 3))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-calm-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-calm-600/25 transition hover:bg-calm-700"
            >
              Continuar
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleFinish()}
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-calm-600 to-calm-700 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-calm-700/25 transition hover:from-calm-700 hover:to-calm-800 disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  Concluir
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
