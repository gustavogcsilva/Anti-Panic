import { Router } from 'express';
import { NeuralController } from '../controllers/neural.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { createRateLimiter } from '../middlewares/rateLimit.middleware';

export function createRoutineRouter(controller = new NeuralController()): Router {
  const routineRouter = Router();

  const summaryLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 60,
    message: 'Muitas consultas ao resumo da rotina. Aguarde alguns segundos.',
  });

  const replyLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 20,
    message: 'Muitas mensagens enviadas em pouco tempo. Aguarde alguns segundos.',
  });

  routineRouter.use(authMiddleware);

  routineRouter.get('/summary', summaryLimiter, (req, res, next) =>
    controller.getRoutineSummary(req, res, next)
  );
  routineRouter.post('/checkin', replyLimiter, (req, res, next) =>
    controller.locationCheckin(req, res, next)
  );
  routineRouter.get('/scheduled-checkins', summaryLimiter, (req, res, next) =>
    controller.getScheduledCheckins(req, res, next)
  );

  return routineRouter;
}

const routineRouter = createRoutineRouter();

export { routineRouter };
