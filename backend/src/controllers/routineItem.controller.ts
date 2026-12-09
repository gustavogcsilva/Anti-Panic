import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { RoutineItemService } from '../services/routineItem.service';
import { AppError } from '../utils/appError';

const routineItemService = new RoutineItemService(prisma);

const createRoutineSchema = z.object({
  titulo: z.string().trim().min(2, 'Informe um título para a rotina.').max(120),
  categoria: z
    .enum([
      'matinal',
      'trabalho',
      'pausa',
      'exercicio',
      'estudo',
      'leitura',
      'retorno',
      'outro',
    ])
    .optional()
    .default('outro'),
  horario: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use o formato HH:mm (ex.: 08:30).'),
  janelaMinutos: z.number().int().min(5).max(180).optional().default(30),
  diasSemana: z
    .array(z.number().int().min(0).max(6))
    .min(1)
    .max(7)
    .optional()
    .default([0, 1, 2, 3, 4, 5, 6]),
});

const toggleRoutineSchema = z.object({
  ativa: z.boolean(),
});

const confirmRoutineSchema = z.object({
  status: z.enum(['CONFIRMED', 'SNOOZED', 'SKIPPED']),
  snoozeMinutes: z.number().int().min(5).max(120).optional().default(15),
  nota: z.string().trim().max(240).nullable().optional(),
});

export class RoutineItemController {
  public async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new AppError('Usuário não autenticado.', 401);

      const dateKey =
        typeof req.query.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.dateKey)
          ? req.query.dateKey
          : undefined;
      const dayOfWeekRaw =
        typeof req.query.dayOfWeek === 'string' ? Number(req.query.dayOfWeek) : undefined;
      const minutesRaw =
        typeof req.query.minutesOfDay === 'string' ? Number(req.query.minutesOfDay) : undefined;

      const result = await routineItemService.listRoutines(req.user.id, {
        dateKey,
        dayOfWeek:
          dayOfWeekRaw !== undefined &&
          Number.isInteger(dayOfWeekRaw) &&
          dayOfWeekRaw >= 0 &&
          dayOfWeekRaw <= 6
            ? dayOfWeekRaw
            : undefined,
        minutesOfDay:
          minutesRaw !== undefined &&
          Number.isFinite(minutesRaw) &&
          minutesRaw >= 0 &&
          minutesRaw < 1440
            ? Math.floor(minutesRaw)
            : undefined,
      });

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  public async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new AppError('Usuário não autenticado.', 401);

      const parsed = createRoutineSchema.parse(req.body);
      const routine = await routineItemService.createRoutine(req.user.id, parsed);
      res.status(201).json({ routine });
    } catch (error) {
      next(error);
    }
  }

  public async toggle(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new AppError('Usuário não autenticado.', 401);

      const routineId = String(req.params.id || '');
      const { ativa } = toggleRoutineSchema.parse(req.body);
      const routine = await routineItemService.toggleRoutine(req.user.id, routineId, ativa);
      res.status(200).json({ routine });
    } catch (error) {
      next(error);
    }
  }

  public async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new AppError('Usuário não autenticado.', 401);

      const routineId = String(req.params.id || '');
      const result = await routineItemService.deleteRoutine(req.user.id, routineId);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  public async confirm(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new AppError('Usuário não autenticado.', 401);

      const routineId = String(req.params.id || '');
      const parsed = confirmRoutineSchema.parse(req.body);
      const result = await routineItemService.confirmRoutine(req.user.id, routineId, parsed);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  }
}
