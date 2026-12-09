import crypto from 'crypto';
import { PrismaClient } from '@prisma/client';
import { Request, Response } from 'express';
import { env } from '../config/env';
import { prisma as defaultPrisma } from '../config/prisma';
import { NeuralService } from '../services/neural.service';
import { WhatsAppProactiveService } from '../services/whatsappProactive.service';
import { sanitizePlainText } from '../utils/sanitize';

interface MetaWebhookTextMessage {
  id?: string;
  from?: string;
  type?: string;
  timestamp?: string;
  text?: { body?: string };
}

interface MetaWebhookPayload {
  object?: string;
  entry?: Array<{
    id?: string;
    changes?: Array<{
      field?: string;
      value?: {
        messaging_product?: string;
        statuses?: unknown[];
        messages?: MetaWebhookTextMessage[];
      };
    }>;
  }>;
}

function safeTokenCompare(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function normalizePhoneTail(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 8 ? digits.slice(-8) : digits;
}

export class WhatsAppWebhookController {
  private readonly neuralService: NeuralService;
  private readonly whatsappService: WhatsAppProactiveService;

  constructor(
    private readonly prisma: PrismaClient = defaultPrisma,
    neuralService?: NeuralService,
    whatsappService?: WhatsAppProactiveService
  ) {
    this.neuralService = neuralService ?? new NeuralService(this.prisma);
    this.whatsappService = whatsappService ?? new WhatsAppProactiveService();
  }

  /**
   * GET /api/whatsapp/webhook — Validação oficial da Meta WhatsApp Cloud API.
   * Retorna exatamente hub.challenge como text/plain com HTTP 200 quando hub.mode === 'subscribe'
   * e hub.verify_token confere com process.env.WHATSAPP_VERIFY_TOKEN.
   */
  public verify(req: Request, res: Response): void {
    const mode = String(req.query['hub.mode'] ?? '').trim();
    const verifyToken = String(req.query['hub.verify_token'] ?? '').trim();
    const challenge = String(req.query['hub.challenge'] ?? '');

    const expectedToken = (
      process.env.WHATSAPP_VERIFY_TOKEN ||
      env.WHATSAPP_VERIFY_TOKEN ||
      ''
    ).trim();

    if (
      mode === 'subscribe' &&
      expectedToken.length > 0 &&
      challenge.length > 0 &&
      safeTokenCompare(verifyToken, expectedToken)
    ) {
      res.status(200).type('text/plain').send(challenge);
      return;
    }

    res.status(403).type('text/plain').send('Forbidden');
  }

  /**
   * POST /api/whatsapp/webhook — Recebimento de eventos da Meta WhatsApp Cloud API.
   * Responde 200 OK imediatamente para evitar retentativas da Meta e processa mensagens de texto
   * de forma assíncrona, ignorando eventos de status (statuses) para evitar loops.
   */
  public receive(req: Request, res: Response): void {
    // Resposta imediata 200 OK exigida pela Meta
    res.status(200).json({ received: true });

    const payload = (req.body ?? {}) as MetaWebhookPayload;
    void this.processIncomingPayload(payload).catch((err) => {
      console.error(
        '[WhatsAppWebhook] Erro ao processar payload assíncrono:',
        err instanceof Error ? err.message : err
      );
    });
  }

  public async processIncomingPayload(payload: MetaWebhookPayload): Promise<{
    processedMessages: number;
    ignoredStatusEvents: number;
  }> {
    let processedMessages = 0;
    let ignoredStatusEvents = 0;

    const entries = Array.isArray(payload.entry) ? payload.entry : [];
    for (const entry of entries) {
      const changes = Array.isArray(entry.changes) ? entry.changes : [];
      for (const change of changes) {
        const value = change.value;
        if (!value) continue;

        // Ignora eventos de status (sent/delivered/read) para evitar loops infinitos
        if (Array.isArray(value.statuses) && value.statuses.length > 0 && !value.messages?.length) {
          ignoredStatusEvents += value.statuses.length;
          continue;
        }

        const messages = Array.isArray(value.messages) ? value.messages : [];
        for (const msg of messages) {
          if (msg.type !== 'text' || !msg.from || !msg.text?.body) {
            continue;
          }

          const cleanFrom = msg.from.replace(/\D/g, '');
          const cleanBody = sanitizePlainText(msg.text.body, 2500);
          if (!cleanFrom || !cleanBody) continue;

          const matchedUserId = await this.findUserIdByWhatsappPhone(cleanFrom);
          if (!matchedUserId) {
            continue;
          }

          const replyResult = await this.neuralService.processWhatsappReply(matchedUserId, {
            messageText: cleanBody,
            sourceChannel: 'WHATSAPP',
          });

          if (replyResult.whatsappFinalReply) {
            await this.whatsappService.sendTextMessage(
              cleanFrom,
              replyResult.whatsappFinalReply
            );
          }

          processedMessages += 1;
        }
      }
    }

    return { processedMessages, ignoredStatusEvents };
  }

  private async findUserIdByWhatsappPhone(incomingDigits: string): Promise<string | null> {
    const tail = normalizePhoneTail(incomingDigits);
    if (!tail) return null;

    const profiles = await this.prisma.userProfile.findMany({
      where: {
        whatsappPhone: { not: null },
      },
      select: {
        userId: true,
        whatsappPhone: true,
      },
      take: 200,
    });

    for (const profile of profiles) {
      if (!profile.whatsappPhone) continue;
      if (normalizePhoneTail(profile.whatsappPhone) === tail) {
        return profile.userId;
      }
    }

    return null;
  }
}
