import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { OnboardingService } from '../services/onboarding.service';
import { AppError } from '../utils/appError';

const scheduledActivitySchema = z
  .object({
    activity: z.string().trim().min(1, 'Informe o nome da atividade.').max(120),
    period: z.enum(['MANHA', 'TARDE', 'NOITE']),
    time: z
      .string()
      .trim()
      .regex(/^\d{2}:\d{2}$/, 'Informe o horário no formato HH:mm.')
      .optional()
      .or(z.literal('').transform(() => undefined)),
  })
  .strict();

const saveOnboardingSchema = z
  .object({
    hobbiesAndInterests: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
    currentMoment: z.array(z.string().trim().min(1).max(100)).max(15).default([]),
    currentMomentNote: z.string().trim().max(500).nullable().optional(),
    scheduledActivities: z.array(scheduledActivitySchema).max(20).default([]),
  })
  .strict();

export class OnboardingController {
  constructor(private readonly onboardingService = new OnboardingService(prisma)) {}

  public async get(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const profile = await this.onboardingService.getProfile(req.user.id);
      res.status(200).json({
        profile,
        onboardingCompleted: Boolean(profile?.onboardingCompleted),
      });
    } catch (error) {
      next(error);
    }
  }

  public async save(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const parsed = saveOnboardingSchema.parse(req.body);
      const result = await this.onboardingService.saveOnboarding(req.user.id, parsed);

      res.status(200).json({
        profile: result.profile,
        onboardingCompleted: result.profile.onboardingCompleted,
        createdHabitNodes: result.createdHabitNodes,
      });
    } catch (error) {
      next(error);
    }
  }
}
