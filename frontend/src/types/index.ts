export interface TrustedContact {
  id: string;
  nome: string;
  telefone: string;
  parentesco?: string;
  mensagemWhatsapp?: string;
}

export type OnDemandSuggestionType = 'exercise' | 'book' | 'music';

export type AgentStyle = 'acolhedor' | 'pratico' | 'reflexivo';

export interface UserPreferences {
  id?: string;
  nomeAmigo?: string;
  estiloAgente?: AgentStyle;
  temaNoturno?: boolean;
  generosMusicais: string[];
  artistasPreferidos: string[];
  modoAleatorio: boolean;
  contatoEmergenciaNome: string | null;
  contatoEmergenciaTelefone: string | null;
  contatosConfianca?: TrustedContact[];
  hasPreferences?: boolean;
}

export type ScheduledActivityPeriod = 'MANHA' | 'TARDE' | 'NOITE';

export interface ScheduledActivity {
  activity: string;
  period: ScheduledActivityPeriod;
  time?: string;
}

export type LocationCategory = 'RESIDENCIA' | 'TRABALHO' | 'FACULDADE' | 'ACADEMIA' | 'OUTRO';
export type PresenceZone =
  | 'RESIDENCIA'
  | 'TRABALHO'
  | 'FACULDADE'
  | 'ACADEMIA'
  | 'EXTERNAL'
  | 'UNKNOWN';

export type InAppPromptTriggerType =
  | 'RETURN_HOME_FROM_WORK'
  | 'RETURN_HOME_FROM_OUTING'
  | 'LEFT_SAVED_LOCATION'
  | 'POI_VISIT'
  | 'SAVED_LOCATION';

export interface InAppLocationPrompt {
  id: string;
  locationKey: string;
  triggerType: InAppPromptTriggerType;
  locationName: string;
  locationCategory: string;
  addressLabel: string | null;
  title: string;
  question: string;
  latitude: number;
  longitude: number;
  detectedAt: string;
}

export interface LocationPingResponse {
  matchedLocations: Array<{
    locationId: string;
    category: LocationCategory;
    name: string;
    distanceMeters: number;
    alreadyConfirmedToday: boolean;
  }>;
  homeTransition: {
    previousZone: PresenceZone;
    currentZone: PresenceZone;
    returnedHomeAfterOuting: boolean;
    externalOriginLabel: string | null;
    cooldownActive: boolean;
    whatsappCheckin: null;
  } | null;
  inAppPrompt: InAppLocationPrompt | null;
  createdNodes: NeuralNode[];
  upsertedEdges: NeuralEdge[];
}

export interface LocationCheckinResponse extends AnalyzeSessionResponse {
  focusedNodeId: string;
  locationName: string;
  locationCategory: string;
  predominantEmotion: string;
  tags: string[];
  attentionLevel: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
}

export interface SavedLocation {
  id: string;
  category?: LocationCategory;
  name: string;
  activity?: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  addressLabel?: string;
}

export interface UserPresenceState {
  lastZone: PresenceZone;
  leftHomeAt: string | null;
  lastExternalLabel: string | null;
  lastExternalCoords: string | null;
  lastArrivalHomeAt: string | null;
  lastProactiveWhatsappAt: string | null;
  pendingCheckinScheduledFor: string | null;
  lastProactiveMessagePreview: string | null;
}

export interface NodeLocationMetadata {
  locationId?: string;
  category?: LocationCategory;
  name: string;
  addressLabel?: string | null;
  approxCoords?: string;
  confirmedBy?: 'geofence' | 'manual';
  distanceMeters?: number;
}

export interface UserProfile {
  id: string;
  userId: string;
  hobbiesAndInterests: string[];
  currentMoment: string[];
  currentMomentNote: string | null;
  scheduledActivities: ScheduledActivity[];
  locationPermissionEnabled?: boolean;
  savedLocations?: SavedLocation[];
  whatsappPhone?: string | null;
  presenceState?: UserPresenceState;
  onboardingCompleted: boolean;
  criadoEm: string;
  atualizadoEm: string;
}

export interface RoutineSummaryResponse {
  periodDays: number;
  generatedAt: string;
  baseLocations: {
    residencia: SavedLocation | null;
    trabalho: SavedLocation | null;
    outros: SavedLocation[];
  };
  presenceState: UserPresenceState;
  externalOutings: Array<{
    id: string;
    label: string;
    originLabel: string | null;
    locationName: string | null;
    approxCoords: string | null;
    createdAt: string;
  }>;
  whatsappCheckins: Array<{
    id: string;
    label: string;
    description: string | null;
    createdAt: string;
    source: string;
  }>;
  counts: {
    habits: number;
    triggers: number;
    crises: number;
    solutions: number;
    moodChecks: number;
    externalOutings: number;
    whatsappCheckins: number;
  };
  highlights: {
    habits: Array<{
      id: string;
      label: string;
      intensity: number;
      locationName: string | null;
      status?: 'confirmed' | 'pending';
    }>;
    triggers: Array<{ id: string; label: string; intensity: number }>;
    solutions: Array<{ id: string; label: string; intensity: number }>;
  };
  recommendations: string[];
  predictiveMetrics: PredictiveMetricsSummary;
}

export type NeuralNodeType = 'HABIT' | 'TRIGGER' | 'CRISIS' | 'SOLUTION' | 'MOOD_CHECK';
export type NeuralRelationType =
  | 'CAUSED_BY'
  | 'PREVENTED_BY'
  | 'RESOLVED_WITH'
  | 'CORRELATED_WITH';

export interface NeuralNode {
  id: string;
  userId: string;
  type: NeuralNodeType;
  label: string;
  description: string | null;
  intensity: number;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface NeuralEdge {
  id: string;
  userId: string;
  sourceNodeId: string;
  targetNodeId: string;
  relationType: NeuralRelationType;
  weight: number;
  createdAt: string;
  updatedAt: string;
}

export interface NeuralGraphLink {
  id: string;
  source: string;
  target: string;
  relationType: NeuralRelationType;
  weight: number;
  createdAt: string;
}

export interface NodePredictiveMetric {
  efficacyPercent: number;
  strongestConnectionLabel: string | null;
  strongestRelationTag: string | null;
  predictiveInsight: string;
}

export interface PredictiveMetricsSummary {
  aiPredictiveStatus: 'ACTIVE';
  whatsappProactiveStatus: 'CONNECTED' | 'STANDBY';
  topHabitLabel: string | null;
  crisisReductionPercent: number;
  headlineInsight: string;
  confirmedCount: number;
  pendingCount: number;
  byNodeId: Record<string, NodePredictiveMetric>;
}

export interface NeuralGraphResponse {
  nodes: NeuralNode[];
  edges: NeuralEdge[];
  links: NeuralGraphLink[];
  meta: {
    totalNodes: number;
    totalEdges: number;
    totalAvailable?: number;
    limit?: number;
    offset?: number;
    hasMore?: boolean;
    countsByType: Record<NeuralNodeType, number>;
    firstNodeAt: string | null;
    lastNodeAt: string | null;
    predictiveMetrics?: PredictiveMetricsSummary;
  };
}

export interface SyncProgressResponse {
  dateKey: string;
  activatedNodes: NeuralNode[];
  createdAlertNodes: NeuralNode[];
  upsertedEdges: NeuralEdge[];
  predictiveMetrics: PredictiveMetricsSummary;
}

export interface CriticalRiskAlert {
  criticalRisk: true;
  reason: string;
  recommendedAction: string;
  emergencyNumbers: Array<{ label: string; number: string }>;
  trustedContacts: TrustedContact[];
}

export interface AnalyzeSessionResponse {
  analyzedMessagesCount: number;
  usedFallback: boolean;
  promptInjectionDetected: boolean;
  sessionSummary: string;
  criticalRisk: boolean;
  criticalAlert: CriticalRiskAlert | null;
  createdNodes: NeuralNode[];
  upsertedEdges: NeuralEdge[];
}

export interface AuthUser {
  id: string;
  nome: string;
  email: string;
  dataNascimento: string;
  endereco?: string | null;
  fotoPerfil?: string | null;
  hasPreferences: boolean;
  onboardingCompleted?: boolean;
  profile?: UserProfile | null;
  preferences: UserPreferences | null;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export interface CaptchaChallenge {
  mode?: 'math' | 'checkbox';
  question: string;
  challengeToken: string;
  expiresAt: number;
}

export type SynthPreset =
  | 'rain'
  | 'brown-noise'
  | 'pink-noise'
  | 'white-noise'
  | 'ocean'
  | 'zen-pad';

export interface CuratedTrack {
  id: string;
  title: string;
  artist: string;
  album?: string | null;
  audioUrl: string;
  downloadUrl?: string;
  audioDownloadAllowed?: boolean;
  duration: number;
  coverUrl: string | null;
  genre: string;
  moodTag: 'happy' | 'uplifting' | 'calming' | 'relaxing';
  licenseUrl?: string | null;
  source?: 'deezer' | 'itunes' | 'synthesizer' | 'local';
  synthPreset?: SynthPreset;
  tags?: string[];
  isCached?: boolean;
  cachedAt?: string;
  sizeBytes?: number;
}

export interface RandomArtistTrackResponse {
  id: string;
  title: string;
  artist: string;
  album: string;
  cover: string | null;
  audioUrl: string;
  source: 'deezer' | 'itunes' | 'local';
  duration: number;
}

export interface ChatTokenUsage {
  usedToday: number;
  dailyLimit: number;
  percentUsed: number;
  isNearLimit: boolean;
  isExhausted: boolean;
}

export type ChatSender = 'USER' | 'FRIEND';
export type ChatMessageType = 'TEXT' | 'AUDIO';

export interface ChatMessage {
  id: string;
  sessionId?: string | null;
  userId?: string;
  remetente: ChatSender;
  tipo: ChatMessageType;
  conteudoTexto: string;
  audioUrl?: string | null;
  audioDuration?: number | null;
  criseRelacionada: boolean;
  criadoEm: string;
  pendingSync?: boolean;
}

export interface DailyConversationReport {
  date: string;
  isoDate: string;
  crisisCount: number;
  detectedTriggers: string[];
  dailySynthesis: string;
  messages: Array<{
    id: string;
    remetente: ChatSender;
    tipo: ChatMessageType;
    conteudoTexto: string;
    audioDuration: number | null;
    criseRelacionada: boolean;
    criadoEm: string;
    horario: string;
  }>;
}

export interface PracticalCareSuggestions {
  filmes: string[];
  livros: string[];
  musicas: string[];
  exercicios: string[];
  caminhadas: string[];
}

export interface ChatReportData {
  generatedAt: string;
  periodLabel?: string;
  userName: string;
  friendName: string;
  totalMessages: number;
  totalAudioMessages: number;
  totalCrisisMessages: number;
  totalPanicActivations: number;
  topTriggers: Array<{ label: string; occurrences: number; recommendation: string }>;
  practicalSuggestions?: PracticalCareSuggestions;
  overallConclusion: string;
  disclaimer: string;
  days: DailyConversationReport[];
}

export type RoutineCategory =
  | 'matinal'
  | 'trabalho'
  | 'pausa'
  | 'exercicio'
  | 'estudo'
  | 'leitura'
  | 'retorno'
  | 'outro';

export type RoutineFrequency = 'daily' | 'weekly' | 'monthly';

export type RoutineConfirmationStatus = 'CONFIRMED' | 'SNOOZED' | 'SKIPPED';

export interface RoutineConfirmationItem {
  id: string;
  status: RoutineConfirmationStatus;
  dataReferencia: string;
  confirmadoEm: string;
  nota?: string | null;
}

export interface RoutineItem {
  id: string;
  titulo: string;
  categoria: RoutineCategory | string;
  frequencia?: RoutineFrequency;
  horario: string; // "HH:mm"
  janelaMinutos: number;
  diasSemana: number[];
  diasMes?: number[];
  ativa: boolean;
  lembrarAte: string | null;
  criadoEm: string;
  todayConfirmation: RoutineConfirmationItem | null;
  isDueNow: boolean;
}

export type VisionMode = 'workout' | 'book';

export type MuscleGroupKey =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'core'
  | 'quadriceps'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'cardio';

export interface WorkoutVisionAnalysis {
  mode: 'workout';
  title: string;
  exercises: string[];
  targetMuscles: MuscleGroupKey[];
  primaryMuscles: MuscleGroupKey[];
  secondaryMuscles: MuscleGroupKey[];
  purpose: string;
  anxietyBenefit: string;
  estimatedCaloriesRange: string;
  minimalistInsight: string;
}

export interface BookVisionAnalysis {
  mode: 'book';
  title: string;
  basicSummary: string;
  opinionsAndReflections: string;
  minimalistInsight: string;
}

export type VisionAnalysisPayload = WorkoutVisionAnalysis | BookVisionAnalysis;

export interface VisionAnalyzeResponse {
  analysis: VisionAnalysisPayload;
  usedFallback: boolean;
  neuralNode: NeuralNode;
  confirmedRoutine: { id: string; titulo: string } | null;
}
