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
      });

      res.status(200).json(graph);
    } catch (error) {
      next(error);
    }
  }
}
