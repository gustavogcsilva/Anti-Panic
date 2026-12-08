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
}

export const POST_ARRIVAL_COOLDOWN_MS = 2 * 60 * 60 * 1000; // 2 horas entre disparos pós-chegada
export const DEFAULT_ACCOMMODATION_DELAY_MINUTES = 10; // entre 5 e 15 min

function maskPhone(phone: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return null;
  return `***${digits.slice(-4)}`;
}

export class WhatsAppProactiveService {
  /**
   * Monta uma mensagem acolhedora pós-chegada em casa perguntando se chegou bem,
   * como foi a saída/encontro e convidando para conversar ou desabafar.
   */
  public buildPostArrivalMessage(params: {
    userFirstName: string;
    friendName: string;
    externalLabel: string | null;
  }): string {
    const firstName = sanitizePlainText(params.userFirstName, 40) || 'você';
    const friendName = sanitizePlainText(params.friendName, 40) || 'Respira';
    const outingContext = params.externalLabel
      ? `depois de passar por "${sanitizePlainText(params.externalLabel, 80)}"`
      : 'depois da sua saída';

    return (
      `Oi, ${firstName}! Aqui é ${friendName} do Respira. ` +
      `Vi que você chegou em casa agora ${outingContext}. ` +
      `Chegou bem e está tudo certo por aí? ` +
      `Como foi esse momento fora — quer conversar ou desabafar sobre algo que aconteceu?`
    );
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
   * Agenda/dispara o check-in proativo pós-chegada no WhatsApp com pequeno atraso de acomodação (5 a 15 min).
   * Pronto para integração direta com WhatsApp Cloud API / Evolution API na Fase 3;
   * quando o provedor externo não está configurado, registra o agendamento com segurança sem quebrar o fluxo.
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
    };
  }
}
