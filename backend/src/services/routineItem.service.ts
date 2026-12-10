import { Prisma, PrismaClient } from '@prisma/client';
import { AppError } from '../utils/appError';
import { sanitizePlainText } from '../utils/sanitize';
import { toMinimalNodeDescription } from './agentNeuralNode.service';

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

export interface CreateRoutineInput {
  titulo: string;
  categoria?: RoutineCategory;
  frequencia?: RoutineFrequency;
  horario: string; // "HH:mm"
  janelaMinutos?: number;
  diasSemana?: number[]; // 0..6
  diasMes?: number[]; // 1..31
  ativa?: boolean;
}

export interface UpdateRoutineInput {
  titulo?: string;
  categoria?: RoutineCategory;
  frequencia?: RoutineFrequency;
  horario?: string;
  janelaMinutos?: number;
  diasSemana?: number[];
  diasMes?: number[];
  ativa?: boolean;
}

export interface ConfirmRoutineInput {
  status: RoutineConfirmationStatus;
  snoozeMinutes?: number;
  nota?: string | null;
}

function getLocalDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseMinutesOfDay(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  return Number(hStr) * 60 + Number(mStr);
}

export class RoutineItemService {
  constructor(private readonly prisma: PrismaClient) {}

  public async listRoutines(
    userId: string,
    clientNow?: {
      dateKey?: string;
      dayOfWeek?: number;
      dayOfMonth?: number;
      minutesOfDay?: number;
    }
  ) {
    const now = new Date();
    const todayKey = clientNow?.dateKey || getLocalDateKey(now);
    const todayWeekday =
      typeof clientNow?.dayOfWeek === 'number' ? clientNow.dayOfWeek : now.getDay();
    const todayDayOfMonth =
      typeof clientNow?.dayOfMonth === 'number' ? clientNow.dayOfMonth : now.getDate();
    const currentMinutes =
      typeof clientNow?.minutesOfDay === 'number'
        ? clientNow.minutesOfDay
        : now.getHours() * 60 + now.getMinutes();

    const routines = await this.prisma.routine.findMany({
      where: { userId },
      orderBy: [{ horario: 'asc' }, { criadoEm: 'asc' }],
      include: {
        confirmations: {
          where: { dataReferencia: todayKey },
          orderBy: { confirmadoEm: 'desc' },
          take: 1,
        },
      },
    });

    const serialized = routines.map((routine) => {
      const todayConfirmation = routine.confirmations[0] ?? null;
      const frequencia: RoutineFrequency =
        routine.frequencia === 'weekly' || routine.frequencia === 'monthly'
          ? routine.frequencia
          : 'daily';
      const diasMes = Array.isArray(routine.diasMes) ? routine.diasMes : [];

      const isScheduledToday =
        frequencia === 'daily'
          ? true
          : frequencia === 'monthly'
            ? diasMes.length === 0 || diasMes.includes(todayDayOfMonth)
            : routine.diasSemana.length === 0 || routine.diasSemana.includes(todayWeekday);
      const scheduledMinutes = parseMinutesOfDay(routine.horario);
      const diffMinutes = currentMinutes - scheduledMinutes;
      const windowMins = Math.max(5, Math.min(routine.janelaMinutos || 30, 180));

      const isSnoozedIntoFuture =
        Boolean(routine.lembrarAte) && routine.lembrarAte!.getTime() > now.getTime();

      const alreadyResolvedToday =
        todayConfirmation?.status === 'CONFIRMED' ||
        todayConfirmation?.status === 'SKIPPED';

      const isSnoozeExpired =
        todayConfirmation?.status === 'SNOOZED' &&
        Boolean(routine.lembrarAte) &&
        routine.lembrarAte!.getTime() <= now.getTime();

      const isDueNow =
        routine.ativa &&
        isScheduledToday &&
        !alreadyResolvedToday &&
        !isSnoozedIntoFuture &&
        ((diffMinutes >= 0 && diffMinutes <= windowMins) || isSnoozeExpired);

      return {
        id: routine.id,
        titulo: routine.titulo,
        categoria: routine.categoria,
        frequencia,
        horario: routine.horario,
        janelaMinutos: routine.janelaMinutos,
        diasSemana: routine.diasSemana,
        diasMes,
        ativa: routine.ativa,
        lembrarAte: routine.lembrarAte ? routine.lembrarAte.toISOString() : null,
        criadoEm: routine.criadoEm.toISOString(),
        todayConfirmation: todayConfirmation
          ? {
              id: todayConfirmation.id,
              status: todayConfirmation.status as RoutineConfirmationStatus,
              dataReferencia: todayConfirmation.dataReferencia,
              confirmadoEm: todayConfirmation.confirmadoEm.toISOString(),
              nota: todayConfirmation.nota,
            }
          : null,
        isDueNow,
      };
    });

    return {
      routines: serialized,
      dueRoutines: serialized.filter((r) => r.isDueNow),
    };
  }

  public async createRoutine(userId: string, input: CreateRoutineInput) {
    const titulo = sanitizePlainText(input.titulo, 120);
    if (titulo.length < 2) {
      throw new AppError('Informe um título com pelo menos 2 caracteres para a rotina.', 400);
    }

    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.horario)) {
      throw new AppError('Horário inválido. Use o formato HH:mm (ex.: 08:30).', 400);
    }

    const frequencia: RoutineFrequency =
      input.frequencia === 'weekly' || input.frequencia === 'monthly'
        ? input.frequencia
        : 'daily';

    const diasSemana =
      frequencia === 'daily'
        ? [0, 1, 2, 3, 4, 5, 6]
        : input.diasSemana && input.diasSemana.length > 0
          ? Array.from(new Set(input.diasSemana.filter((d) => d >= 0 && d <= 6))).sort((a, b) => a - b)
          : [1, 3, 5];

    const diasMes =
      frequencia === 'monthly'
        ? input.diasMes && input.diasMes.length > 0
          ? Array.from(new Set(input.diasMes.filter((d) => d >= 1 && d <= 31))).sort((a, b) => a - b)
          : [1]
        : [];

    const janelaMinutos = Math.max(5, Math.min(input.janelaMinutos ?? 30, 180));

    return this.prisma.routine.create({
      data: {
        userId,
        titulo,
        categoria: input.categoria || 'outro',
        frequencia,
        horario: input.horario,
        janelaMinutos,
        diasSemana,
        diasMes,
        ativa: input.ativa ?? true,
      },
    });
  }

  public async updateRoutine(userId: string, routineId: string, input: UpdateRoutineInput) {
    const existing = await this.prisma.routine.findFirst({
      where: { id: routineId, userId },
    });

    if (!existing) {
      throw new AppError('Rotina não encontrada.', 404);
    }

    const nextTitulo =
      input.titulo !== undefined ? sanitizePlainText(input.titulo, 120) : existing.titulo;
    if (nextTitulo.length < 2) {
      throw new AppError('Informe um título com pelo menos 2 caracteres para a rotina.', 400);
    }

    const nextHorario = input.horario ?? existing.horario;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(nextHorario)) {
      throw new AppError('Horário inválido. Use o formato HH:mm (ex.: 08:30).', 400);
    }

    const nextFrequencia: RoutineFrequency =
      input.frequencia === 'daily' ||
      input.frequencia === 'weekly' ||
      input.frequencia === 'monthly'
        ? input.frequencia
        : existing.frequencia === 'weekly' || existing.frequencia === 'monthly'
          ? existing.frequencia
          : 'daily';

    const nextDiasSemana =
      nextFrequencia === 'daily'
        ? [0, 1, 2, 3, 4, 5, 6]
        : input.diasSemana !== undefined
          ? Array.from(new Set(input.diasSemana.filter((d) => d >= 0 && d <= 6))).sort((a, b) => a - b)
          : existing.diasSemana.length > 0
            ? existing.diasSemana
            : [1, 3, 5];

    const nextDiasMes =
      nextFrequencia === 'monthly'
        ? input.diasMes !== undefined
          ? Array.from(new Set(input.diasMes.filter((d) => d >= 1 && d <= 31))).sort((a, b) => a - b)
          : existing.diasMes.length > 0
            ? existing.diasMes
            : [1]
        : [];

    const nextJanela =
      input.janelaMinutos !== undefined
        ? Math.max(5, Math.min(input.janelaMinutos, 180))
        : existing.janelaMinutos;

    return this.prisma.routine.update({
      where: { id: existing.id },
      data: {
        titulo: nextTitulo,
        categoria: input.categoria ?? existing.categoria,
        frequencia: nextFrequencia,
        horario: nextHorario,
        janelaMinutos: nextJanela,
        diasSemana: nextDiasSemana,
        diasMes: nextDiasMes,
        ativa: input.ativa ?? existing.ativa,
      },
    });
  }

  public async toggleRoutine(userId: string, routineId: string, ativa: boolean) {
    const existing = await this.prisma.routine.findFirst({
      where: { id: routineId, userId },
    });

    if (!existing) {
      throw new AppError('Rotina não encontrada.', 404);
    }

    return this.prisma.routine.update({
      where: { id: existing.id },
      data: { ativa },
    });
  }

  public async deleteRoutine(userId: string, routineId: string) {
    const existing = await this.prisma.routine.findFirst({
      where: { id: routineId, userId },
    });

    if (!existing) {
      throw new AppError('Rotina não encontrada.', 404);
    }

    await this.prisma.routine.delete({
      where: { id: existing.id },
    });

    return { deleted: true, id: routineId };
  }

  public async confirmRoutine(
    userId: string,
    routineId: string,
    input: ConfirmRoutineInput
  ) {
    const routine = await this.prisma.routine.findFirst({
      where: { id: routineId, userId },
    });

    if (!routine) {
      throw new AppError('Rotina não encontrada.', 404);
    }

    const now = new Date();
    const todayKey = getLocalDateKey(now);
    const snoozeMinutes = Math.max(5, Math.min(input.snoozeMinutes ?? 15, 120));
    const nextLembrarAte =
      input.status === 'SNOOZED'
        ? new Date(now.getTime() + snoozeMinutes * 60 * 1000)
        : null;

    const cleanNota = input.nota ? sanitizePlainText(input.nota, 240) : null;

    const [confirmation] = await this.prisma.$transaction([
      this.prisma.routineConfirmation.create({
        data: {
          routineId: routine.id,
          userId,
          status: input.status,
          dataReferencia: todayKey,
          confirmadoEm: now,
          nota: cleanNota,
        },
      }),
      this.prisma.routine.update({
        where: { id: routine.id },
        data: { lembrarAte: nextLembrarAte },
      }),
    ]);

    // Cria nó minimalista na Rede Neural 3D quando a rotina é confirmada
    let neuralNode = null;
    if (input.status === 'CONFIRMED') {
      const minimalDescription = toMinimalNodeDescription(
        `Rotina "${routine.titulo}" confirmada às ${routine.horario}.`,
        12
      );
      const practicalInsight =
        'Manter rotinas previsíveis fortalece a regulação emocional e reduz picos de ansiedade.';
      const fullDetails = [
        `Rotina: ${routine.titulo}`,
        `Categoria: ${routine.categoria}`,
        `Horário previsto: ${routine.horario}`,
        `Confirmada em: ${now.toLocaleString('pt-BR')}`,
        ...(cleanNota ? [`Nota: ${cleanNota}`] : []),
      ].join('\n');

      neuralNode = await this.prisma.neuralNode.create({
        data: {
          userId,
          type: 'HABIT',
          label: routine.titulo.slice(0, 160),
          description: minimalDescription,
          intensity: 8,
          metadata: {
            status: 'confirmed',
            source: 'routine_confirmation',
            routineId: routine.id,
            categoria: routine.categoria,
            horario: routine.horario,
            minimalDescription,
            theme: `Rotina (${routine.categoria})`,
            dominantEmotion: 'consistência',
            practicalInsight,
            fullDetails,
            confirmedAt: now.toISOString(),
          } as unknown as Prisma.InputJsonValue,
        },
      });
    }

    return {
      confirmation: {
        id: confirmation.id,
        routineId: confirmation.routineId,
        status: confirmation.status as RoutineConfirmationStatus,
        dataReferencia: confirmation.dataReferencia,
        confirmadoEm: confirmation.confirmadoEm.toISOString(),
        nota: confirmation.nota,
      },
      lembrarAte: nextLembrarAte ? nextLembrarAte.toISOString() : null,
      neuralNode,
    };
  }
}
