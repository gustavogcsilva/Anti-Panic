import { NeuralNode, Prisma, PrismaClient, UserProfile } from '@prisma/client';
import { AppError } from '../utils/appError';
import { sanitizePlainText, sanitizeStringArray } from '../utils/sanitize';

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
}

export interface SerializedUserProfile {
  id: string;
  userId: string;
  hobbiesAndInterests: string[];
  currentMoment: string[];
  currentMomentNote: string | null;
  scheduledActivities: ScheduledActivity[];
  onboardingCompleted: boolean;
  criadoEm: string;
  atualizadoEm: string;
}

const VALID_PERIODS: ReadonlySet<ScheduledActivityPeriod> = new Set(['MANHA', 'TARDE', 'NOITE']);

const PERIOD_LABELS: Record<ScheduledActivityPeriod, string> = {
  MANHA: 'Manhã',
  TARDE: 'Tarde',
  NOITE: 'Noite',
};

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

    const { profile, createdHabitNodes } = await this.prisma.$transaction(async (tx) => {
      const savedProfile = await tx.userProfile.upsert({
        where: { userId },
        create: {
          userId,
          hobbiesAndInterests,
          currentMoment,
          currentMomentNote,
          scheduledActivities: scheduledActivities as unknown as Prisma.InputJsonValue,
          onboardingCompleted: true,
        },
        update: {
          hobbiesAndInterests,
          currentMoment,
          currentMomentNote,
          scheduledActivities: scheduledActivities as unknown as Prisma.InputJsonValue,
          onboardingCompleted: true,
        },
      });

      const existingHabits = await tx.neuralNode.findMany({
        where: {
          userId,
          type: 'HABIT',
        },
        select: {
          label: true,
          metadata: true,
        },
      });

      const existingKeys = new Set(
        existingHabits.map((node) => {
          const meta =
            node.metadata && typeof node.metadata === 'object'
              ? (node.metadata as Record<string, unknown>)
              : {};
          const period = typeof meta.period === 'string' ? meta.period.toUpperCase() : '';
          return `${node.label.trim().toLowerCase()}|${period}`;
        })
      );

      const newHabitNodes: NeuralNode[] = [];

      for (const item of scheduledActivities) {
        const key = `${item.activity.toLowerCase()}|${item.period}`;
        if (existingKeys.has(key)) continue;

        const periodLabel = PERIOD_LABELS[item.period];
        const scheduleText = item.time
          ? `${periodLabel} às ${item.time}`
          : `Período: ${periodLabel}`;

        const created = await tx.neuralNode.create({
          data: {
            userId,
            type: 'HABIT',
            label: item.activity.slice(0, 160),
            description: `Atividade de bem-estar cadastrada na rotina (${scheduleText}).`,
            intensity: 7,
            metadata: {
              source: 'onboarding',
              activity: item.activity,
              period: item.period,
              time: item.time ?? null,
            } as Prisma.InputJsonValue,
          },
        });

        existingKeys.add(key);
        newHabitNodes.push(created);
      }

      return { profile: savedProfile, createdHabitNodes: newHabitNodes };
    });

    const serialized = serializeUserProfile(profile);
    if (!serialized) {
      throw new AppError('Não foi possível salvar o perfil inicial.', 500);
    }

    return {
      profile: serialized,
      createdHabitNodes,
    };
  }
}
