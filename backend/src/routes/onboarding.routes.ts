import { Router } from 'express';
import { OnboardingController } from '../controllers/onboarding.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { createRateLimiter } from '../middlewares/rateLimit.middleware';

export function createOnboardingRouter(controller = new OnboardingController()): Router {
  const onboardingRouter = Router();

  const onboardingRateLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 30,
    message: 'Muitas alterações no perfil em pouco tempo. Aguarde alguns segundos.',
  });

  onboardingRouter.use(authMiddleware);
  onboardingRouter.use(onboardingRateLimiter);

  onboardingRouter.get('/', (req, res, next) => controller.get(req, res, next));
  onboardingRouter.post('/', (req, res, next) => controller.save(req, res, next));
  onboardingRouter.patch('/', (req, res, next) => controller.save(req, res, next));
  onboardingRouter.patch('/locations', (req, res, next) =>
    controller.updateLocations(req, res, next)
  );

  return onboardingRouter;
}

const onboardingRouter = createOnboardingRouter();

export { onboardingRouter };
