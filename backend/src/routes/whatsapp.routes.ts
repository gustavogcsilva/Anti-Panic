import { Router } from 'express';
import { WhatsAppWebhookController } from '../controllers/whatsappWebhook.controller';
import { createRateLimiter } from '../middlewares/rateLimit.middleware';

export function createWhatsAppRouter(
  controller = new WhatsAppWebhookController()
): Router {
  const whatsappRouter = Router();

  const webhookRateLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 120,
    message: 'Limite de eventos do webhook atingido temporariamente.',
  });

  // Rota pública de verificação da Meta (GET /api/whatsapp/webhook)
  whatsappRouter.get('/webhook', (req, res) => controller.verify(req, res));

  // Rota pública de recebimento de mensagens da Meta (POST /api/whatsapp/webhook)
  whatsappRouter.post('/webhook', webhookRateLimiter, (req, res) =>
    controller.receive(req, res)
  );

  return whatsappRouter;
}

const whatsappRouter = createWhatsAppRouter();

export { whatsappRouter };
