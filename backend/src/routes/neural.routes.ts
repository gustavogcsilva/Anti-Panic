import { Router } from 'express';
import { NeuralController } from '../controllers/neural.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { createRateLimiter } from '../middlewares/rateLimit.middleware';

export function createNeuralRouter(controller = new NeuralController()): Router {
  const neuralRouter = Router();

  const analyzeRateLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 20,
    message: 'Limite de análises de sessão atingido no momento. Aguarde alguns segundos.',
  });

  const graphRateLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 60,
    message: 'Muitas consultas ao grafo em pouco tempo. Aguarde alguns segundos.',
  });

  const pingRateLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 30,
    message: 'Muitos pings de localização/rotina em pouco tempo. Aguarde alguns segundos.',
  });

  neuralRouter.use(authMiddleware);

  neuralRouter.post('/analyze-session', analyzeRateLimiter, (req, res, next) =>
    controller.analyzeSession(req, res, next)
  );
  neuralRouter.get('/graph', graphRateLimiter, (req, res, next) =>
    controller.getGraph(req, res, next)
  );
  neuralRouter.post('/location-ping', pingRateLimiter, (req, res, next) =>
    controller.locationPing(req, res, next)
  );
  neuralRouter.post('/location-checkin', analyzeRateLimiter, (req, res, next) =>
    controller.locationCheckin(req, res, next)
  );
  neuralRouter.post('/autocomplete-routine', pingRateLimiter, (req, res, next) =>
    controller.autocompleteRoutine(req, res, next)
  );
  neuralRouter.post('/sync-progress', pingRateLimiter, (req, res, next) =>
    controller.syncProgress(req, res, next)
  );
  neuralRouter.patch('/nodes/:id', pingRateLimiter, (req, res, next) =>
    controller.updateTimelineNode(req, res, next)
  );
  neuralRouter.patch('/nodes/:id/status', pingRateLimiter, (req, res, next) =>
    controller.updateTimelineNodeStatus(req, res, next)
  );
  neuralRouter.delete('/nodes/:id', pingRateLimiter, (req, res, next) =>
    controller.deleteTimelineNode(req, res, next)
  );
  neuralRouter.post('/timeline/confirm', pingRateLimiter, (req, res, next) =>
    controller.confirmTimeline(req, res, next)
  );
  neuralRouter.post('/timeline/import-route', pingRateLimiter, (req, res, next) =>
    controller.importRouteTimeline(req, res, next)
  );

  return neuralRouter;
}

const neuralRouter = createNeuralRouter();

export { neuralRouter };
