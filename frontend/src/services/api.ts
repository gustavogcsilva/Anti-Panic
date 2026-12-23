import type {
  AnalyzeSessionResponse,
  AuthResponse,
  AuthUser,
  CaptchaChallenge,
  ChatMessage,
  ChatMessageType,
  ChatReportData,
  ChatTokenUsage,
  CuratedTrack,
  InAppPromptTriggerType,
  LocationCheckinResponse,
  LocationPingResponse,
  NeuralGraphResponse,
  NeuralNode,
  NeuralNodeType,
  OnDemandSuggestionType,
  RandomArtistTrackResponse,
  RoutineCategory,
  RoutineConfirmationItem,
  RoutineConfirmationStatus,
  RoutineFrequency,
  RoutineItem,
  RoutineSummaryResponse,
  SavedLocation,
  ScheduledActivity,
  ScheduledActivityPeriod,
  SyncProgressResponse,
  TrustedContact,
  UserPreferences,
  UserProfile,
  VisionAnalyzeResponse,
  VisionMode,
} from '../types';

import { resolveApiBaseUrl } from './capacitorBridge';

export const API_BASE_URL = resolveApiBaseUrl(import.meta.env.VITE_API_URL);

export const AUTH_TOKEN_STORAGE_KEY = 'respira_auth_token';

type ColdStartListener = (isColdStarting: boolean) => void;
const coldStartListeners = new Set<ColdStartListener>();
let activeRequestsCount = 0;
let isCurrentlyColdStarting = false;

function setColdStartingState(active: boolean) {
  if (isCurrentlyColdStarting !== active) {
    isCurrentlyColdStarting = active;
    for (const listener of coldStartListeners) {
      try {
        listener(active);
      } catch {
        // Ignora
      }
    }
  }
}

/**
 * Permite que componentes assinem o estado de Cold Start do servidor (quando uma requisição leva > 2.5s)
 */
export function subscribeColdStart(listener: ColdStartListener): () => void {
  coldStartListeners.add(listener);
  listener(isCurrentlyColdStarting);
  return () => {
    coldStartListeners.delete(listener);
  };
}

export function isBackendColdStarting(): boolean {
  return isCurrentlyColdStarting;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly fieldErrors?: Record<string, string[] | undefined>;

  constructor(
    message: string,
    status: number,
    fieldErrors?: Record<string, string[] | undefined>
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

const REQUEST_TIMEOUT_MS = 55000;

async function request<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token, headers, signal: externalSignal, ...rest } = options;
  const authToken = token ?? window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);

  activeRequestsCount += 1;
  const coldStartTimer = window.setTimeout(() => {
    if (activeRequestsCount > 0) {
      setColdStartingState(true);
    }
  }, 2500);

  const timeoutController = new AbortController();
  let timedOut = false;
  const timeoutTimer = window.setTimeout(() => {
    timedOut = true;
    timeoutController.abort();
  }, REQUEST_TIMEOUT_MS);

  const onExternalAbort = () => timeoutController.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      timeoutController.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      signal: timeoutController.signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...headers,
      },
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      throw new ApiError(
        data?.message || `Erro HTTP ${response.status} ao comunicar com o servidor.`,
        response.status,
        data?.errors
      );
    }

    return data as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (timedOut) {
      throw new ApiError(
        'Tempo limite esgotado (55s) aguardando resposta do servidor. Toque em "Tentar novamente".',
        408
      );
    }
    // Tratamento de falha real de rede/CORS sem mascarar indefinidamente
    throw new ApiError(
      'Falha de rede ou CORS ao conectar com o servidor. Verifique sua conexão e tente novamente.',
      0
    );
  } finally {
    window.clearTimeout(coldStartTimer);
    window.clearTimeout(timeoutTimer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
    activeRequestsCount = Math.max(0, activeRequestsCount - 1);
    if (activeRequestsCount === 0) {
      setColdStartingState(false);
    }
  }
}

export const api = {
  getCaptcha: () => request<CaptchaChallenge>('/auth/captcha', { method: 'GET' }),

  register: (payload: {
    nome: string;
    email: string;
    senha: string;
    confirmarSenha: string;
    dataNascimento: string;
    captchaToken: string;
  }) =>
    request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; senha: string; captchaToken: string }) =>
    request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: (token?: string) =>
    request<{ user: AuthUser }>('/auth/me', {
      method: 'GET',
      token,
    }),

  forgotPassword: (email: string) =>
    request<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  resetPassword: (payload: { token: string; novaSenha: string }) =>
    request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getPreferences: () =>
    request<{ preferences: UserPreferences }>('/preferences', { method: 'GET' }),

  savePreferences: (payload: {
    nomeAmigo?: string;
    estiloAgente?: 'acolhedor' | 'pratico' | 'reflexivo';
    temaNoturno?: boolean;
    generosMusicais: string[];
    artistasPreferidos: string[];
    modoAleatorio: boolean;
    contatoEmergenciaNome?: string | null;
    contatoEmergenciaTelefone?: string | null;
    contatosConfianca?: TrustedContact[];
  }) =>
    request<{ preferences: UserPreferences }>('/preferences', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  updateFriendName: (nomeAmigo: string) =>
    request<{ preferences: UserPreferences }>('/preferences/friend-name', {
      method: 'PATCH',
      body: JSON.stringify({ nomeAmigo }),
    }),

  updateTheme: (temaNoturno: boolean) =>
    request<{ preferences: UserPreferences }>('/preferences/theme', {
      method: 'PATCH',
      body: JSON.stringify({ temaNoturno }),
    }),

  getBotTracks: () =>
    request<{ tracks: CuratedTrack[] }>('/bot/tracks', { method: 'GET' }),

  getRandomTrackByArtist: (artist?: string) => {
    const query = artist?.trim()
      ? `?artist=${encodeURIComponent(artist.trim())}`
      : '';
    return request<RandomArtistTrackResponse>(`/api/music/random${query}`, {
      method: 'GET',
    });
  },

  getChatHistory: (options?: { crisis?: boolean }) =>
    request<{
      friendName: string;
      messages: ChatMessage[];
      tokenUsage?: ChatTokenUsage;
      tokenWarning?: string | null;
    }>(`/api/chat/history${options?.crisis ? '?crisis=true' : ''}`, {
      method: 'GET',
    }),

  clearChatHistory: () =>
    request<{ friendName: string; message?: ChatMessage; cleared?: boolean }>(
      '/api/chat/history',
      {
        method: 'DELETE',
      }
    ),

  createCrisisWelcome: () =>
    request<{ friendName: string; message: ChatMessage }>('/api/chat/welcome', {
      method: 'POST',
    }),

  sendChatMessage: (payload: {
    tipo: ChatMessageType;
    conteudoTexto?: string;
    audioUrl?: string | null;
    audioDuration?: number | null;
    criseRelacionada?: boolean;
  }) =>
    request<{
      friendName: string;
      userMessage: ChatMessage;
      friendMessage: ChatMessage;
      tokenUsage?: ChatTokenUsage;
      tokenWarning?: string | null;
      aiUnavailable?: boolean;
    }>('/api/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  syncOfflineChat: (
    messages: Array<{
      tipo: ChatMessageType;
      conteudoTexto?: string;
      audioUrl?: string | null;
      audioDuration?: number | null;
      criseRelacionada?: boolean;
    }>
  ) =>
    request<{
      synced: Array<{ userMessage: ChatMessage; friendMessage: ChatMessage }>;
    }>('/api/chat/sync', {
      method: 'POST',
      body: JSON.stringify({ messages }),
    }),

  requestChatSuggestion: (type: OnDemandSuggestionType) =>
    request<{
      friendName: string;
      friendMessage: ChatMessage;
      suggestionType: OnDemandSuggestionType;
      tokenUsage?: ChatTokenUsage;
      tokenWarning?: string | null;
      aiUnavailable?: boolean;
    }>('/api/chat/suggestion', {
      method: 'POST',
      body: JSON.stringify({ type }),
    }),

  getChatReportData: (filter?: { startDate?: string; endDate?: string }) => {
    const params = new URLSearchParams();
    if (filter?.startDate) params.set('startDate', filter.startDate);
    if (filter?.endDate) params.set('endDate', filter.endDate);
    const qs = params.toString();
    return request<{ report: ChatReportData }>(
      `/api/chat/report-data${qs ? `?${qs}` : ''}`,
      { method: 'GET' }
    );
  },

  getOnboarding: () =>
    request<{ profile: UserProfile | null; onboardingCompleted: boolean }>('/api/onboarding', {
      method: 'GET',
    }),

  saveOnboarding: (payload: {
    hobbiesAndInterests: string[];
    currentMoment: string[];
    currentMomentNote?: string | null;
    scheduledActivities: ScheduledActivity[];
    locationPermissionEnabled?: boolean;
    savedLocations?: SavedLocation[];
  }) =>
    request<{
      profile: UserProfile;
      onboardingCompleted: boolean;
      createdHabitNodes: NeuralNode[];
    }>('/api/onboarding', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateOnboardingLocations: (payload: {
    locationPermissionEnabled: boolean;
    savedLocations: SavedLocation[];
  }) =>
    request<{ profile: UserProfile }>('/api/onboarding/locations', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getRoutineSummary: (days = 7) =>
    request<RoutineSummaryResponse>(`/api/routine/summary?days=${encodeURIComponent(String(days))}`, {
      method: 'GET',
    }),

  getRoutineItems: () => {
    const now = new Date();
    const dateKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const minutesOfDay = now.getHours() * 60 + now.getMinutes();
    const params = new URLSearchParams({
      dateKey,
      dayOfWeek: String(now.getDay()),
      dayOfMonth: String(now.getDate()),
      minutesOfDay: String(minutesOfDay),
    });
    return request<{ routines: RoutineItem[]; dueRoutines: RoutineItem[] }>(
      `/api/routine/items?${params.toString()}`,
      { method: 'GET' }
    );
  },

  createRoutineItem: (payload: {
    titulo: string;
    categoria: RoutineCategory;
    frequencia?: RoutineFrequency;
    horario: string;
    janelaMinutos?: number;
    diasSemana?: number[];
    diasMes?: number[];
    ativa?: boolean;
  }) =>
    request<{ routine: RoutineItem }>('/api/routine/items', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateRoutineItem: (
    id: string,
    payload: {
      titulo?: string;
      categoria?: RoutineCategory;
      frequencia?: RoutineFrequency;
      horario?: string;
      janelaMinutos?: number;
      diasSemana?: number[];
      diasMes?: number[];
      ativa?: boolean;
    }
  ) =>
    request<{ routine: RoutineItem }>(`/api/routine/items/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  toggleRoutineItem: (id: string, ativa: boolean) =>
    request<{ routine: RoutineItem }>(`/api/routine/items/${encodeURIComponent(id)}/toggle`, {
      method: 'PATCH',
      body: JSON.stringify({ ativa }),
    }),

  deleteRoutineItem: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/api/routine/items/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  confirmRoutineItem: (
    id: string,
    payload: {
      status: RoutineConfirmationStatus;
      snoozeMinutes?: number;
      nota?: string | null;
    }
  ) =>
    request<{
      confirmation: RoutineConfirmationItem;
      lembrarAte: string | null;
      neuralNode: NeuralNode | null;
    }>(`/api/routine/items/${encodeURIComponent(id)}/confirm`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitLocationCheckin: (payload: {
    locationName: string;
    locationCategory?: string;
    triggerType?: InAppPromptTriggerType | 'MANUAL';
    text: string;
    timestamp?: string;
    latitude?: number;
    longitude?: number;
    addressLabel?: string;
  }) =>
    request<LocationCheckinResponse>('/api/neural/location-checkin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  sendLocationPing: (payload: {
    latitude: number;
    longitude: number;
    accuracy?: number;
    timestamp?: string;
    externalPlaceHint?: string;
    detectedPlaceName?: string;
    detectedPlaceCategory?: string;
    detectedAddressLabel?: string;
    cooldownMinutes?: number;
  }) =>
    request<LocationPingResponse>('/api/neural/location-ping', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  autocompleteRoutine: (payload?: {
    referenceTime?: string;
    confirmedActivities?: Array<{
      activity: string;
      period?: ScheduledActivityPeriod;
      locationId?: string;
    }>;
  }) =>
    request<{
      dateKey: string;
      createdNodes: NeuralNode[];
      upsertedEdges: Array<{ id: string }>;
      skippedAlreadyRegisteredCount: number;
    }>('/api/neural/autocomplete-routine', {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    }),

  syncNeuralProgress: (payload?: {
    referenceTime?: string;
    checkMissed?: boolean;
    completedActivity?: {
      nodeId?: string;
      activity: string;
      locationId?: string;
      confirmedBy?: 'geofence' | 'manual' | 'conversation';
    };
  }) =>
    request<SyncProgressResponse>('/api/neural/sync-progress', {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    }),

  updateTimelineNode: (
    id: string,
    payload: { label?: string; description?: string; locationName?: string }
  ) =>
    request<{ node: NeuralNode }>(`/api/neural/nodes/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  updateNodeStatus: (
    nodeId: string,
    payload: {
      status: 'confirmed' | 'pending';
      note?: string;
      confirmedAt?: string;
      confirmedBy?: 'manual' | 'geofence' | 'retroactive_geofence';
    }
  ) =>
    request<{
      node: NeuralNode;
      predictiveMetrics?: SyncProgressResponse['predictiveMetrics'];
    }>(`/api/neural/nodes/${encodeURIComponent(nodeId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteTimelineNode: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/api/neural/nodes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  confirmTimeline: (payload?: { nodeIds?: string[]; dateKey?: string }) =>
    request<{
      confirmedCount: number;
      confirmedAt: string;
      confirmedNodeIds: string[];
    }>('/api/neural/timeline/confirm', {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    }),

  analyzeNeuralSession: (payload?: {
    sessionId?: string;
    messages?: Array<{
      remetente: 'USER' | 'FRIEND';
      conteudoTexto: string;
      criadoEm?: string;
    }>;
  }) =>
    request<AnalyzeSessionResponse>('/api/neural/analyze-session', {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    }),

  getNeuralGraph: (filter?: {
    days?: number;
    from?: string;
    to?: string;
    type?: NeuralNodeType;
    limit?: number;
    offset?: number;
  }) => {
    const params = new URLSearchParams();
    if (filter?.days) params.set('days', String(filter.days));
    if (filter?.from) params.set('from', filter.from);
    if (filter?.to) params.set('to', filter.to);
    if (filter?.type) params.set('type', filter.type);
    if (filter?.limit) params.set('limit', String(filter.limit));
    if (filter?.offset !== undefined) params.set('offset', String(filter.offset));
    const qs = params.toString();
    return request<NeuralGraphResponse>(`/api/neural/graph${qs ? `?${qs}` : ''}`, {
      method: 'GET',
    });
  },

  importRouteTimeline(payload: {
    sourceFormat?: 'json' | 'kml';
    points: Array<{
      latitude: number;
      longitude: number;
      label?: string;
      addressLabel?: string;
      timestamp?: string;
    }>;
  }): Promise<{
    importedCount: number;
    createdNodes: NeuralNode[];
  }> {
    return request('/api/neural/timeline/import-route', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateNeuralNodeStatus(
    nodeId: string,
    payload: {
      status: 'confirmed' | 'pending';
      note?: string;
      confirmedAt?: string;
    }
  ): Promise<{ node: NeuralNode }> {
    return request(`/api/neural/nodes/${encodeURIComponent(nodeId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  analyzeVisionPhoto(payload: {
    mode: VisionMode;
    imageBase64: string;
    mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
    userNote?: string;
    nodeId?: string;
    locationName?: string;
    routineId?: string;
    recordedAt?: string;
  }): Promise<VisionAnalyzeResponse> {
    return request<VisionAnalyzeResponse>('/api/vision/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateUserProfile(payload: {
    nome?: string;
    dataNascimento?: string;
    endereco?: string | null;
    fotoPerfil?: string | null;
  }): Promise<{ user: AuthUser }> {
    return request<{ user: AuthUser }>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  changeAccountEmail(payload: {
    senhaAtual: string;
    novoEmail: string;
    confirmarEmail: string;
  }): Promise<{ token: string; user: AuthUser; message: string }> {
    return request<{ token: string; user: AuthUser; message: string }>('/auth/account/email', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  changeAccountPassword(payload: {
    senhaAtual: string;
    novaSenha: string;
    confirmarNovaSenha: string;
  }): Promise<{ message: string }> {
    return request<{ message: string }>('/auth/account/password', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
};
