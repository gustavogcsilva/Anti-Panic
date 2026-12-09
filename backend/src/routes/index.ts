import { Router } from 'express';
import { authRouter } from './auth.routes';
import { botRouter } from './bot.routes';
import { chatRouter } from './chat.routes';
import { musicRouter } from './music.routes';
import { neuralRouter } from './neural.routes';
import { onboardingRouter } from './onboarding.routes';
import { panicLogRouter } from './panicLog.routes';
import { preferencesRouter } from './preferences.routes';
import { routineRouter } from './routine.routes';
import { whatsappRouter } from './whatsapp.routes';

const router = Router();

router.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

router.get('/api/health', (_req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

router.use('/auth', authRouter);
router.use('/preferences', preferencesRouter);
router.use('/bot', botRouter);
router.use('/api/music', musicRouter);
router.use('/logs', panicLogRouter);
router.use('/chat', chatRouter);
router.use('/api/chat', chatRouter);
router.use('/api/onboarding', onboardingRouter);
router.use('/api/users/onboarding', onboardingRouter);
router.use('/api/neural', neuralRouter);
router.use('/api/routine', routineRouter);
router.use('/api/whatsapp', whatsappRouter);

export { router };
