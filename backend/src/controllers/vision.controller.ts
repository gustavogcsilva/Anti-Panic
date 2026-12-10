import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { VisionService } from '../services/vision.service';
import { AppError } from '../utils/appError';

const MAX_BASE64_LENGTH = 2_400_000; // ~1.8 MB imagem comprimida

const analyzeVisionSchema = z
  .object({
    mode: z.enum(['workout', 'book']),
    imageBase64: z
      .string()
      .trim()
      .min(32, 'Envie uma foto válida para análise.')
      .max(MAX_BASE64_LENGTH, 'A imagem excede o limite permitido. Tente novamente com uma foto menor.'),
    mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
    userNote: z.string().trim().max(200).optional(),
    nodeId: z.string().uuid().optional(),
    locationName: z.string().trim().max(120).optional(),
    routineId: z.string().uuid().optional(),
    recordedAt: z.string().datetime().optional(),
  })
  .strict();

export class VisionController {
  constructor(private readonly visionService = new VisionService(prisma)) {}

  public async analyze(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const parsed = analyzeVisionSchema.parse(req.body ?? {});
      const result = await this.visionService.analyzeAndPersist(req.user.id, parsed);

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }
}
