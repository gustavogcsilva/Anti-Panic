import { NeuralNode, Prisma, PrismaClient, UserProfile } from '@prisma/client';
import { AppError } from '../utils/appError';
import {
  normalizePresenceState,
  normalizeSavedLocations,
  SavedLocation,
  UserPresenceState,
} from '../utils/geofence';
import { sanitizePlainText, sanitizeStringArray } from '../utils/sanitize';
import { NeuralService } from './neural.service';

export type ScheduledActivityPeriod = 'MANHA' | 'TARDE' | 'NOITE';

export interface ScheduledActivity {
  activity: string;
  period: ScheduledActivityPeriod;
  time?: string;
}

export interface SaveOnboardingInput {
  hobbiesAndInterests: string[];
  currentMoment: string[];
  currentMomentNote?: string | null;
  scheduledActivities: ScheduledActivity[];
  locationPermissionEnabled?: boolean;
  savedLocations?: SavedLocation[];
  whatsappPhone?: string | null;
}

export interface UpdateLocationsInput {
  locationPermissionEnabled: boolean;
  savedLocations: SavedLocation[];
  whatsappPhone?: string | null;
}

export interface SerializedUserProfile {
  id: string;
  userId: string;
  hobbiesAndInterests: string[];
  currentMoment: string[];
  currentMomentNote: string | null;
  scheduledActivities: ScheduledActivity[];
  locationPermissionEnabled: boolean;
  savedLocations: SavedLocation[];
  whatsappPhone: string | null;
  presenceState: UserPresenceState;
  onboardingCompleted: boolean;
  criadoEm: string;
  atualizadoEm: string;
}

const VALID_PERIODS: ReadonlySet<ScheduledActivityPeriod> = new Set(['MANHA', 'TARDE', 'NOITE']);

export function normalizeScheduledActivities(raw: unknown): ScheduledActivity[] {
  if (!Array.isArray(raw)) return [];

  const seen = new Set<string>();
  const normalized: ScheduledActivity[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const activity =
      typeof record.activity === 'string'
        ? sanitizePlainText(record.activity, 120)
        : '';
    const periodRaw =
      typeof record.period === 'string' ? record.period.trim().toUpperCase() : '';
    const period: ScheduledActivityPeriod = VALID_PERIODS.has(
      periodRaw as ScheduledActivityPeriod
    )
      ? (periodRaw as ScheduledActivityPeriod)
      : 'MANHA';
    const timeRaw = typeof record.time === 'string' ? record.time.trim() : '';
    const time = /^\d{2}:\d{2}$/.test(timeRaw) ? timeRaw : undefined;

    if (!activity) continue;

    const dedupKey = `${activity.toLowerCase()}|${period}|${time ?? ''}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    normalized.push(time ? { activity, period, time } : { activity, period });
    if (normalized.length >= 20) break;
  }

  return normalized;
}

export function serializeUserProfile(profile: UserProfile | null): SerializedUserProfile | null {
  if (!profile) return null;

  return {
    id: profile.id,
    userId: profile.userId,
    hobbiesAndInterests: profile.hobbiesAndInterests,
    currentMoment: profile.currentMoment,
    currentMomentNote: profile.currentMomentNote,
    scheduledActivities: normalizeScheduledActivities(profile.scheduledActivities),
    locationPermissionEnabled: Boolean(profile.locationPermissionEnabled),
    savedLocations: normalizeSavedLocations(profile.savedLocations),
    whatsappPhone: profile.whatsappPhone ?? null,
    presenceState: normalizePresenceState(profile.presenceState),
    onboardingCompleted: profile.onboardingCompleted,
    criadoEm: profile.criadoEm.toISOString(),
    atualizadoEm: profile.atualizadoEm.toISOString(),
  };
}

export class OnboardingService {
  constructor(private readonly prisma: PrismaClient) {}

  public async getProfile(userId: string): Promise<SerializedUserProfile | null> {
    const profile = await this.prisma.userProfile.findUnique({
      where: { userId },
    });

    return serializeUserProfile(profile);
  }

  /**
   * Salva o perfil inicial e a rotina do usuário.
   * Por design, a rede neural inicia EM BRANCO (não pré-popula nós no onboarding);
   * os nós são preenchidos progressivamente conforme as atividades ocorrem ou são confirmadas.
   */
  public async saveOnboarding(
    userId: string,
    input: SaveOnboardingInput
  ): Promise<{
    profile: SerializedUserProfile;
    createdHabitNodes: NeuralNode[];
  }> {
    const userExists = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!userExists) {
      throw new AppError('Usuário não encontrado.', 404);
    }

    const hobbiesAndInterests = sanitizeStringArray(input.hobbiesAndInterests ?? [], 20, 80);
    const currentMoment = sanitizeStringArray(input.currentMoment ?? [], 15, 100);
    const sanitizedNote = sanitizePlainText(input.currentMomentNote, 500);
    const currentMomentNote = sanitizedNote || null;
    const scheduledActivities = normalizeScheduledActivities(input.scheduledActivities ?? []);
    const locationPermissionEnabled = Boolean(input.locationPermissionEnabled);
    const savedLocations = normalizeSavedLocations(input.savedLocations ?? []);
    const whatsappPhone = input.whatsappPhone
      ? sanitizePlainText(input.whatsappPhone, 32) || null
      : null;

    const savedProfile = await this.prisma.userProfile.upsert({
      where: { userId },
      create: {
        userId,
        hobbiesAndInterests,
        currentMoment,
        currentMomentNote,
        scheduledActivities: scheduledActivities as unknown as Prisma.InputJsonValue,
        locationPermissionEnabled,
        savedLocations: savedLocations as unknown as Prisma.InputJsonValue,
        whatsappPhone,
        onboardingCompleted: true,
      },
      update: {
        hobbiesAndInterests,
        currentMoment,
        currentMomentNote,
        scheduledActivities: scheduledActivities as unknown as Prisma.InputJsonValue,
        ...(input.locationPermissionEnabled !== undefined
          ? { locationPermissionEnabled }
          : {}),
        ...(input.savedLocations !== undefined
          ? { savedLocations: savedLocations as unknown as Prisma.InputJsonValue }
          : {}),
        ...(input.whatsappPhone !== undefined ? { whatsappPhone } : {}),
        onboardingCompleted: true,
      },
    });

    const serialized = serializeUserProfile(savedProfile);
    if (!serialized) {
      throw new AppError('Não foi possível salvar o perfil inicial.', 500);
    }

    // Gera automaticamente a topologia inicial da rede neural (Skeleton Neural Graph) caso ainda não exista
    const neuralService = new NeuralService(this.prisma);
    const { createdNodes } = await neuralService.ensureInitialNeuralTopology(userId);

    return {
      profile: serialized,
      createdHabitNodes: createdNodes.filter((n) => n.type === 'HABIT'),
    };
  }

  public async updateLocations(
    userId: string,
    input: UpdateLocationsInput
  ): Promise<SerializedUserProfile> {
    const userExists = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!userExists) {
      throw new AppError('Usuário não encontrado.', 404);
    }

    const savedLocations = normalizeSavedLocations(input.savedLocations ?? []);
    const whatsappPhone =
      input.whatsappPhone !== undefined
        ? sanitizePlainText(input.whatsappPhone, 32) || null
        : undefined;

    const savedProfile = await this.prisma.userProfile.upsert({
      where: { userId },
      create: {
        userId,
        hobbiesAndInterests: [],
        currentMoment: [],
        scheduledActivities: [] as unknown as Prisma.InputJsonValue,
        locationPermissionEnabled: Boolean(input.locationPermissionEnabled),
        savedLocations: savedLocations as unknown as Prisma.InputJsonValue,
        whatsappPhone: whatsappPhone ?? null,
        onboardingCompleted: false,
      },
      update: {
        locationPermissionEnabled: Boolean(input.locationPermissionEnabled),
        savedLocations: savedLocations as unknown as Prisma.InputJsonValue,
        ...(whatsappPhone !== undefined ? { whatsappPhone } : {}),
      },
    });

    const serialized = serializeUserProfile(savedProfile);
    if (!serialized) {
      throw new AppError('Não foi possível atualizar locais de referência.', 500);
    }

    return serialized;
  }
}
