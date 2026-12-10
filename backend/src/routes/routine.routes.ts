import { Router } from 'express';
import { NeuralController } from '../controllers/neural.controller';
import { RoutineItemController } from '../controllers/routineItem.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { createRateLimiter } from '../middlewares/rateLimit.middleware';

export function createRoutineRouter(
  controller = new NeuralController(),
  routineItemController = new RoutineItemController()
): Router {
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

  // Rotinas programadas e confirmações na hora (Neon PostgreSQL)
  routineRouter.get('/items', summaryLimiter, (req, res, next) =>
    routineItemController.list(req, res, next)
  );
  routineRouter.post('/items', replyLimiter, (req, res, next) =>
    routineItemController.create(req, res, next)
  );
  routineRouter.patch('/items/:id', replyLimiter, (req, res, next) =>
    routineItemController.update(req, res, next)
  );
  routineRouter.patch('/items/:id/toggle', replyLimiter, (req, res, next) =>
    routineItemController.toggle(req, res, next)
  );
  routineRouter.delete('/items/:id', replyLimiter, (req, res, next) =>
    routineItemController.remove(req, res, next)
  );
  routineRouter.post('/items/:id/confirm', replyLimiter, (req, res, next) =>
    routineItemController.confirm(req, res, next)
  );

  return routineRouter;
}

const routineRouter = createRoutineRouter();

export { routineRouter };
