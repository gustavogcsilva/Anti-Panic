import { NeuralNodeType } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { NeuralService } from '../services/neural.service';
import { AppError } from '../utils/appError';

const transcriptMessageSchema = z
  .object({
    remetente: z.enum(['USER', 'FRIEND']),
    conteudoTexto: z.string().trim().min(1).max(3000),
    criadoEm: z.string().optional(),
  })
  .strict();

const analyzeSessionSchema = z
  .object({
    sessionId: z.string().uuid().optional(),
    messages: z.array(transcriptMessageSchema).max(60).optional(),
  })
  .strict();

const getGraphQuerySchema = z
  .object({
    days: z.coerce.number().int().min(1).max(365).optional(),
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
    type: z.enum(['HABIT', 'TRIGGER', 'CRISIS', 'SOLUTION', 'MOOD_CHECK']).optional(),
    limit: z.coerce.number().int().min(1).max(200).optional(),
    offset: z.coerce.number().int().min(0).max(10000).optional(),
    skipSeed: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
  })
  .strict();

const syncProgressSchema = z
  .object({
    referenceTime: z.string().datetime().optional(),
    checkMissed: z.boolean().optional(),
    completedActivity: z
      .object({
        nodeId: z.string().trim().min(1).max(128).optional(),
        activity: z.string().trim().min(1).max(160),
        locationId: z.string().trim().min(1).max(64).optional(),
        confirmedBy: z.enum(['geofence', 'manual', 'conversation']).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const locationPingSchema = z
  .object({
    latitude: z
      .number()
      .finite()
      .min(-90, 'Latitude deve estar entre -90 e 90.')
      .max(90, 'Latitude deve estar entre -90 e 90.'),
    longitude: z
      .number()
      .finite()
      .min(-180, 'Longitude deve estar entre -180 e 180.')
      .max(180, 'Longitude deve estar entre -180 e 180.'),
    accuracy: z.number().finite().min(0).max(10000).optional(),
    timestamp: z.string().datetime().optional(),
    externalPlaceHint: z.string().trim().max(120).optional(),
    detectedPlaceName: z.string().trim().max(120).optional(),
    detectedPlaceCategory: z.string().trim().max(60).optional(),
    detectedAddressLabel: z.string().trim().max(160).optional(),
    accommodationDelayMinutes: z.number().int().min(5).max(15).optional(),
    cooldownMinutes: z.number().int().min(1).max(720).optional(),
  })
  .strict();

const locationCheckinSchema = z
  .object({
    locationName: z.string().trim().min(1, 'Informe o local do check-in.').max(120),
    locationCategory: z.string().trim().max(60).optional(),
    triggerType: z
      .enum([
        'RETURN_HOME_FROM_WORK',
        'RETURN_HOME_FROM_OUTING',
        'LEFT_SAVED_LOCATION',
        'POI_VISIT',
        'SAVED_LOCATION',
        'MANUAL',
      ])
      .optional(),
    text: z.string().trim().min(1, 'Conte um pouco como foi esse momento.').max(2500),
    timestamp: z.string().datetime().optional(),
    latitude: z.number().finite().min(-90).max(90).optional(),
    longitude: z.number().finite().min(-180).max(180).optional(),
    addressLabel: z.string().trim().max(160).optional(),
  })
  .strict();

const updateTimelineNodeSchema = z
  .object({
    label: z.string().trim().min(2).max(160).optional(),
    description: z.string().trim().max(500).optional(),
    locationName: z.string().trim().max(120).optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.label !== undefined ||
      data.description !== undefined ||
      data.locationName !== undefined,
    { message: 'Informe ao menos um campo para atualizar.' }
  );

const updateNodeStatusSchema = z
  .object({
    status: z.enum(['confirmed', 'pending']),
    note: z.string().trim().max(500).optional(),
    confirmedAt: z.string().datetime().optional(),
    confirmedBy: z.enum(['manual', 'geofence', 'retroactive_geofence']).optional(),
  })
  .strict();

const confirmTimelineSchema = z
  .object({
    nodeIds: z.array(z.string().trim().min(1).max(128)).max(200).optional(),
    dateKey: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
  })
  .strict();

const importRoutePointSchema = z
  .object({
    latitude: z.number().finite().min(-90).max(90),
    longitude: z.number().finite().min(-180).max(180),
    label: z.string().trim().max(120).optional(),
    addressLabel: z.string().trim().max(160).optional(),
    timestamp: z.string().datetime().optional(),
  })
  .strict();

const importRouteSchema = z
  .object({
    sourceFormat: z.enum(['json', 'kml']).optional(),
    points: z.array(importRoutePointSchema).min(1, 'Envie ao menos 1 ponto de rota.').max(40),
  })
  .strict();

const routineSummaryQuerySchema = z
  .object({
    days: z.coerce.number().int().min(1).max(90).optional(),
  })
  .strict();

const whatsappReplySchema = z
  .object({
    messageText: z.string().trim().min(1, 'Informe a mensagem de resposta.').max(2500),
    externalContextLabel: z.string().trim().max(120).optional(),
    sourceChannel: z.enum(['WHATSAPP', 'APP']).optional(),
    exchangeCount: z.number().int().min(1).max(10).optional(),
  })
  .strict();

const scheduleFollowUpSchema = z
  .object({
    intensity: z.number().int().min(1).max(10),
    contextLabel: z.string().trim().max(120).optional(),
    referenceTime: z.string().datetime().optional(),
  })
  .strict();

const autocompleteRoutineSchema = z
  .object({
    referenceTime: z.string().datetime().optional(),
    confirmedActivities: z
      .array(
        z
          .object({
            activity: z.string().trim().min(1).max(120),
            period: z.enum(['MANHA', 'TARDE', 'NOITE']).optional(),
            locationId: z.string().trim().min(1).max(64).optional(),
          })
          .strict()
      )
      .max(20)
      .optional(),
  })
  .strict();

export class NeuralController {
  constructor(private readonly neuralService = new NeuralService(prisma)) {}

  public async analyzeSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const parsed = analyzeSessionSchema.parse(req.body ?? {});
      const result = await this.neuralService.analyzeSession(req.user.id, parsed);

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  public async getGraph(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const parsed = getGraphQuerySchema.parse(req.query);
      const graph = await this.neuralService.getGraph(req.user.id, {
        days: parsed.days,
        from: parsed.from ? new Date(parsed.from) : undefined,
        to: parsed.to ? new Date(parsed.to) : undefined,
        type: parsed.type as NeuralNodeType | undefined,
        limit: parsed.limit,
        offset: parsed.offset,
        skipSeed: parsed.skipSeed,
      });

      res.status(200).json(graph);
    } catch (error) {
      next(error);
    }
  }

  public async syncProgress(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const parsed = syncProgressSchema.parse(req.body ?? {});
      const result = await this.neuralService.syncProgress(req.user.id, parsed);

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  public async locationPing(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const parsed = locationPingSchema.parse(req.body ?? {});
      const result = await this.neuralService.recordLocationPing(req.user.id, parsed);

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  public async locationCheckin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const parsed = locationCheckinSchema.parse(req.body ?? {});
      const result = await this.neuralService.recordLocationCheckin(req.user.id, parsed);

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  public async updateTimelineNode(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const nodeId = z.string().uuid('ID de nó inválido.').parse(req.params.id);
      const parsed = updateTimelineNodeSchema.parse(req.body ?? {});
      const node = await this.neuralService.updateTimelineNode(req.user.id, nodeId, parsed);
      res.status(200).json({ node });
    } catch (error) {
      next(error);
    }
  }

  public async updateTimelineNodeStatus(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const nodeId = z.string().trim().min(1).max(128).parse(req.params.id);
      const parsed = updateNodeStatusSchema.parse(req.body ?? {});
      const node = await this.neuralService.updateNodeStatus(req.user.id, nodeId, parsed);
      res.status(200).json({ node });
    } catch (error) {
      next(error);
    }
  }

  public async deleteTimelineNode(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const nodeId = z.string().uuid('ID de nó inválido.').parse(req.params.id);
      const result = await this.neuralService.deleteTimelineNode(req.user.id, nodeId);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  public async confirmTimeline(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const parsed = confirmTimelineSchema.parse(req.body ?? {});
      const result = await this.neuralService.confirmTimeline(req.user.id, parsed);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  public async importRouteTimeline(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const parsed = importRouteSchema.parse(req.body ?? {});
      const result = await this.neuralService.importRoutePoints(req.user.id, parsed);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  }

  public async autocompleteRoutine(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const parsed = autocompleteRoutineSchema.parse(req.body ?? {});
      const result = await this.neuralService.autocompleteRoutine(req.user.id, parsed);

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  public async getRoutineSummary(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const parsed = routineSummaryQuerySchema.parse(req.query);
      const summary = await this.neuralService.getRoutineSummary(req.user.id, parsed.days);

      res.status(200).json(summary);
    } catch (error) {
      next(error);
    }
  }

  public async processWhatsappReply(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const parsed = whatsappReplySchema.parse(req.body ?? {});
      const result = await this.neuralService.processWhatsappReply(req.user.id, parsed);

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  public async scheduleFollowUp(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const parsed = scheduleFollowUpSchema.parse(req.body ?? {});
      const result = await this.neuralService.scheduleFollowUpAfterEvent(req.user.id, parsed);

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  public async getScheduledCheckins(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const checkins = await this.neuralService.getScheduledCheckins(req.user.id);
      res.status(200).json({ checkins });
    } catch (error) {
      next(error);
    }
  }
}
