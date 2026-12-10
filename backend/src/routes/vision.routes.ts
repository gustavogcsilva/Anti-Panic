import { Router } from 'express';
import { VisionController } from '../controllers/vision.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { createRateLimiter } from '../middlewares/rateLimit.middleware';

export function createVisionRouter(controller = new VisionController()): Router {
  const visionRouter = Router();

  const visionLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 12,
    message: 'Muitas análises de imagem em pouco tempo. Aguarde alguns segundos.',
  });

  visionRouter.use(authMiddleware);

  visionRouter.post('/analyze', visionLimiter, (req, res, next) =>
    controller.analyze(req, res, next)
  );

  return visionRouter;
}

const visionRouter = createVisionRouter();

export { visionRouter };
