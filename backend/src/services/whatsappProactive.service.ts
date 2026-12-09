import { env } from '../config/env';
import { sanitizePlainText } from '../utils/sanitize';

export interface PostArrivalCheckinParams {
  userFirstName: string;
  friendName: string;
  whatsappPhone: string | null;
  externalLabel: string | null;
  arrivalTime: Date;
  delayMinutes?: number; // 5 a 15 minutos de acomodação ao chegar em casa
}

export interface PostArrivalDispatchResult {
  dispatched: boolean;
  mode: 'SCHEDULED_PROACTIVE' | 'SIMULATED_NO_PROVIDER';
  scheduledFor: string;
  delayMinutes: number;
  messageText: string;
  recipientMasked: string | null;
  maxExchangesPerEvent: number;
}

export interface AdaptiveFollowUpParams {
  userFirstName: string;
  friendName: string;
  whatsappPhone: string | null;
  intensity: number; // 1 a 10
  contextLabel?: string | null;
  referenceTime?: Date;
}

export interface AdaptiveFollowUpResult {
  dispatched: boolean;
  mode: 'SCHEDULED_PROACTIVE' | 'SIMULATED_NO_PROVIDER';
  delayHours: 2 | 3;
  intensityBucket: 'HIGH' | 'MODERATE_LOW';
  scheduledFor: string;
  messageText: string;
  recipientMasked: string | null;
  maxExchangesPerEvent: number;
}

export interface SendWhatsAppTextResult {
  delivered: boolean;
  provider: 'meta' | 'webhook' | 'simulator';
  statusCode?: number;
  externalMessageId?: string;
  error?: string;
}

export const POST_ARRIVAL_COOLDOWN_MS = 2 * 60 * 60 * 1000; // 2 horas entre disparos pós-chegada
export const DEFAULT_ACCOMMODATION_DELAY_MINUTES = 10; // entre 5 e 15 min
export const MAX_WHATSAPP_EXCHANGES_PER_EVENT = 2; // economia máxima de mensagens/tokens

function maskPhone(phone: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return null;
  return `***${digits.slice(-4)}`;
}

/**
 * Calcula o intervalo adaptativo de follow-up no WhatsApp:
 * - Intensidade alta (7 a 10): 2 horas
 * - Intensidade leve/moderada (1 a 6): 3 horas
 */
export function computeAdaptiveFollowUpHours(intensity: number): 2 | 3 {
  const clamped = Math.max(1, Math.min(10, Math.round(Number(intensity) || 5)));
  return clamped >= 7 ? 2 : 3;
}

export class WhatsAppProactiveService {
  /**
   * Envia mensagem de texto pelo provedor configurado:
   * - WHATSAPP_PROVIDER="meta": Meta WhatsApp Cloud API (https://graph.facebook.com/v21.0/{phoneNumberId}/messages)
   * - WHATSAPP_PROVIDER="webhook": Webhook genérico (Evolution API / gateway custom)
   * - fallback seguro: modo simulador local sem custos
   */
  public async sendTextMessage(
    toPhone: string,
    bodyText: string
  ): Promise<SendWhatsAppTextResult> {
    const cleanDigits = toPhone.replace(/\D/g, '');
    const cleanBody = sanitizePlainText(bodyText, 1000);
    if (!cleanDigits || !cleanBody) {
      return { delivered: false, provider: 'simulator', error: 'Destinatário ou texto vazio.' };
    }

    const provider = (process.env.WHATSAPP_PROVIDER || env.WHATSAPP_PROVIDER || 'simulator')
      .trim()
      .toLowerCase();
    const metaToken = (process.env.WHATSAPP_TOKEN || env.WHATSAPP_TOKEN || '').trim();
    const metaPhoneId = (
      process.env.WHATSAPP_PHONE_NUMBER_ID ||
      env.WHATSAPP_PHONE_NUMBER_ID ||
      ''
    ).trim();
    const graphVersion = (
      process.env.WHATSAPP_GRAPH_VERSION ||
      env.WHATSAPP_GRAPH_VERSION ||
      'v21.0'
    ).trim();

    if (provider === 'meta' && metaToken && metaPhoneId) {
      const endpoint = `https://graph.facebook.com/${encodeURIComponent(
        graphVersion
      )}/${encodeURIComponent(metaPhoneId)}/messages`;

      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${metaToken}`,
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: cleanDigits,
            type: 'text',
            text: {
              preview_url: true,
              body: cleanBody,
            },
          }),
        });

        const data = (await response.json().catch(() => ({}))) as {
          messages?: Array<{ id?: string }>;
          error?: { message?: string };
        };

        if (!response.ok) {
          return {
            delivered: false,
            provider: 'meta',
            statusCode: response.status,
            error: data.error?.message || `Meta Cloud API HTTP ${response.status}`,
          };
        }

        return {
          delivered: true,
          provider: 'meta',
          statusCode: response.status,
          externalMessageId: data.messages?.[0]?.id,
        };
      } catch (err) {
        return {
          delivered: false,
          provider: 'meta',
          error: err instanceof Error ? err.message : 'Erro de rede ao chamar Meta Cloud API',
        };
      }
    }

    const webhookUrl = (process.env.WHATSAPP_API_URL || env.WHATSAPP_API_URL || '').trim();
    const webhookToken = (process.env.WHATSAPP_API_TOKEN || env.WHATSAPP_API_TOKEN || '').trim();
    if (provider === 'webhook' && webhookUrl && webhookToken) {
      try {
        const response = await fetch(webhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${webhookToken}`,
          },
          body: JSON.stringify({
            to: cleanDigits,
            message: cleanBody,
          }),
        });
        return {
          delivered: response.ok,
          provider: 'webhook',
          statusCode: response.status,
        };
      } catch (err) {
        return {
          delivered: false,
          provider: 'webhook',
          error: err instanceof Error ? err.message : 'Erro de rede no webhook WhatsApp',
        };
      }
    }

    return {
      delivered: true,
      provider: 'simulator',
    };
  }

  /**
   * Monta uma mensagem simples, acolhedora e direta pós-chegada em casa (pós-saída social/local).
   */
  public buildPostArrivalMessage(params: {
    userFirstName: string;
    friendName: string;
    externalLabel: string | null;
  }): string {
    const firstName = sanitizePlainText(params.userFirstName, 40) || 'você';
    const place = params.externalLabel
      ? sanitizePlainText(params.externalLabel, 80)
      : 'saída com amigos';

    return `Oi, ${firstName}! Vi que você voltou pra casa! Como foi lá no ${place}? Deu tudo certo?`;
  }

  /**
   * Monta mensagem curta e objetiva de follow-up (2h para intensidade alta, 3h para leve/moderada).
   */
  public buildAdaptiveFollowUpMessage(params: {
    userFirstName: string;
    intensity: number;
    contextLabel?: string | null;
  }): string {
    const firstName = sanitizePlainText(params.userFirstName, 40) || 'você';
    const topic = params.contextLabel
      ? ` sobre "${sanitizePlainText(params.contextLabel, 60)}"`
      : '';
    return `Oi, ${firstName}! Passando para saber como você está agora depois daquela conversa mais cedo${topic}. Melhorou um pouco ou quer conversar?`;
  }

  /**
   * Gera deep link direto para a Rede Neural 3D focada no novo nó criado.
   */
  public buildNeuralFocusDeepLink(nodeId: string): string {
    const baseUrl = (env.FRONTEND_URL || 'http://localhost:5173')
      .split(',')[0]
      .trim()
      .replace(/\/$/, '');
    return `${baseUrl}/rede-neural?focusNodeId=${encodeURIComponent(nodeId)}`;
  }

  /**
   * Mensagem final enxuta de encerramento da troca no WhatsApp com deep link direto para a Rede Neural 3D.
   */
  public buildConciseFinalReply(params: {
    nodeId: string;
    summarySentence: string;
    criticalRisk: boolean;
  }): { text: string; deepLink: string } {
    const deepLink = this.buildNeuralFocusDeepLink(params.nodeId);
    const cleanSummary = sanitizePlainText(params.summarySentence, 140);

    if (params.criticalRisk) {
      return {
        deepLink,
        text: `Você não está sozinho(a). Acione alguém de confiança agora ou ligue grátis para o CVV (188) / SAMU (192). Seu registro foi salvo com segurança: ${deepLink}`,
      };
    }

    return {
      deepLink,
      text: `Obrigado por compartilhar! Registrei "${cleanSummary || 'esse momento'}" na sua Rede Neural 3D. Veja aqui: ${deepLink}`,
    };
  }

  public isWithinCooldown(
    lastProactiveWhatsappAt: string | null,
    referenceDate: Date
  ): boolean {
    if (!lastProactiveWhatsappAt) return false;
    const lastTs = new Date(lastProactiveWhatsappAt).getTime();
    if (Number.isNaN(lastTs)) return false;
    return referenceDate.getTime() - lastTs < POST_ARRIVAL_COOLDOWN_MS;
  }

  /**
   * Agenda/dispara o check-in proativo pós-chegada no WhatsApp com atraso de acomodação (5 a 15 min).
   */
  public async schedulePostArrivalCheckin(
    params: PostArrivalCheckinParams
  ): Promise<PostArrivalDispatchResult> {
    const clampedDelay = Math.max(
      5,
      Math.min(15, Math.round(params.delayMinutes ?? DEFAULT_ACCOMMODATION_DELAY_MINUTES))
    );
    const scheduledFor = new Date(
      params.arrivalTime.getTime() + clampedDelay * 60 * 1000
    ).toISOString();

    const messageText = this.buildPostArrivalMessage({
      userFirstName: params.userFirstName,
      friendName: params.friendName,
      externalLabel: params.externalLabel,
    });

    const hasExternalWebhook = Boolean(
      process.env.WHATSAPP_API_URL?.trim() &&
        process.env.WHATSAPP_API_TOKEN?.trim() &&
        params.whatsappPhone
    );

    return {
      dispatched: true,
      mode: hasExternalWebhook ? 'SCHEDULED_PROACTIVE' : 'SIMULATED_NO_PROVIDER',
      scheduledFor,
      delayMinutes: clampedDelay,
      messageText,
      recipientMasked: maskPhone(params.whatsappPhone),
      maxExchangesPerEvent: MAX_WHATSAPP_EXCHANGES_PER_EVENT,
    };
  }

  /**
   * Agenda follow-up dinâmico pós-desabafo/crise:
   * - Intensidade 7–10 => 2 horas
   * - Intensidade 1–6  => 3 horas
   */
  public async scheduleAdaptiveFollowUp(
    params: AdaptiveFollowUpParams
  ): Promise<AdaptiveFollowUpResult> {
    const delayHours = computeAdaptiveFollowUpHours(params.intensity);
    const referenceDate = params.referenceTime ?? new Date();
    const scheduledFor = new Date(
      referenceDate.getTime() + delayHours * 60 * 60 * 1000
    ).toISOString();

    const messageText = this.buildAdaptiveFollowUpMessage({
      userFirstName: params.userFirstName,
      intensity: params.intensity,
      contextLabel: params.contextLabel,
    });

    const hasExternalWebhook = Boolean(
      process.env.WHATSAPP_API_URL?.trim() &&
        process.env.WHATSAPP_API_TOKEN?.trim() &&
        params.whatsappPhone
    );

    return {
      dispatched: true,
      mode: hasExternalWebhook ? 'SCHEDULED_PROACTIVE' : 'SIMULATED_NO_PROVIDER',
      delayHours,
      intensityBucket: delayHours === 2 ? 'HIGH' : 'MODERATE_LOW',
      scheduledFor,
      messageText,
      recipientMasked: maskPhone(params.whatsappPhone),
      maxExchangesPerEvent: MAX_WHATSAPP_EXCHANGES_PER_EVENT,
    };
  }
}
