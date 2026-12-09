import { PrismaClient } from '@prisma/client';
import { env } from '../config/env';
import { AppError } from '../utils/appError';
import { AgentNeuralNodeService } from './agentNeuralNode.service';

export type ChatSender = 'USER' | 'FRIEND';
export type ChatMessageType = 'TEXT' | 'AUDIO';

export interface SendChatMessageInput {
  tipo: ChatMessageType;
  conteudoTexto?: string;
  audioUrl?: string | null;
  audioDuration?: number | null;
  criseRelacionada?: boolean;
}

export interface SyncOfflineMessageInput extends SendChatMessageInput {
  clientTimestamp?: string;
}

export interface TriggerPatternCategory {
  id: string;
  label: string;
  keywords: string[];
  recommendation: string;
}

export interface DailyConversationReport {
  date: string; // DD/MM/AAAA
  isoDate: string; // YYYY-MM-DD
  crisisCount: number;
  detectedTriggers: string[];
  dailySynthesis: string;
  messages: Array<{
    id: string;
    remetente: ChatSender;
    tipo: ChatMessageType;
    conteudoTexto: string;
    audioDuration: number | null;
    criseRelacionada: boolean;
    criadoEm: string;
    horario: string;
  }>;
}

export interface PracticalCareSuggestions {
  filmes: string[];
  livros: string[];
  musicas: string[];
  exercicios: string[];
  caminhadas: string[];
}

export interface ChatTokenUsage {
  usedToday: number;
  dailyLimit: number;
  percentUsed: number;
  isNearLimit: boolean;
  isExhausted: boolean;
}

export interface ChatReportData {
  generatedAt: string;
  periodLabel: string;
  userName: string;
  friendName: string;
  totalMessages: number;
  totalAudioMessages: number;
  totalCrisisMessages: number;
  totalPanicActivations: number;
  topTriggers: Array<{ label: string; occurrences: number; recommendation: string }>;
  practicalSuggestions: PracticalCareSuggestions;
  overallConclusion: string;
  disclaimer: string;
  days: DailyConversationReport[];
}

const MAX_AUDIO_DATA_URI_LENGTH = 2_200_000; // ~1.6MB binário em base64
const ALLOWED_AUDIO_PREFIXES = [
  'data:audio/webm',
  'data:audio/ogg',
  'data:audio/mp4',
  'data:audio/mpeg',
  'data:audio/mp3',
  'data:audio/wav',
  'data:audio/aac',
  'data:audio/x-m4a',
];

const TRIGGER_CATEGORIES: TriggerPatternCategory[] = [
  {
    id: 'work_overload',
    label: 'Sobrecarga no trabalho/estudos e cobrança excessiva',
    keywords: [
      'trabalho',
      'chefe',
      'emprego',
      'faculdade',
      'estudo',
      'prova',
      'prazo',
      'cobrança',
      'cobranca',
      'pressão',
      'pressao',
      'meta',
      'produtividade',
      'sobrecarga',
      'sobrecarregado',
      'sobrecarregada',
      'reunião',
      'obrigações',
    ],
    recommendation:
      'Estabelecer pausas curtas de descompressão durante o dia, dividir demandas em passos menores e intercalar com caminhadas breves ou músicas leves.',
  },
  {
    id: 'sleep_exhaustion',
    label: 'Noites mal dormidas, insônia e exaustão física/mental',
    keywords: [
      'sono',
      'dormir',
      'insônia',
      'insonia',
      'madrugada',
      'acordado',
      'acordada',
      'cansado',
      'cansada',
      'cansaço',
      'exausto',
      'exausta',
      'esgotado',
      'esgotada',
      'noite mal dormida',
      'sem energia',
    ],
    recommendation:
      'Reduzir estímulos luminosos antes de deitar, optar por uma leitura leve (livro acolhedor) e utilizar o exercício de respiração 4-2-6 com música calma.',
  },
  {
    id: 'venting_tension',
    label: 'Tensão acumulada, frustração intensa e vontade de gritar/extravasar',
    keywords: [
      'gritar',
      'grito',
      'extravasar',
      'raiva',
      'explodir',
      'sufocado',
      'sufocada',
      'preso',
      'presa',
      'frustrado',
      'frustrada',
      'frustração',
      'ódio',
      'odio',
      'saco cheio',
      'não aguento',
      'nao aguento',
    ],
    recommendation:
      'Praticar formas seguras de descarga física e vocal (desabafar por áudio, expirar com força, alongar ombros/pescoço ou fazer uma caminhada ao ar livre).',
  },
  {
    id: 'interpersonal_conflict',
    label: 'Conflitos familiares, relacionamentos ou sensação de incompreensão',
    keywords: [
      'família',
      'familia',
      'mãe',
      'mae',
      'pai',
      'namorado',
      'namorada',
      'casamento',
      'relacionamento',
      'briga',
      'discussão',
      'discussao',
      'julgamento',
      'incompreendido',
      'ninguém entende',
    ],
    recommendation:
      'Validar os próprios limites emocionais, afastar-se um pouco do ambiente tenso (caminhar ou ouvir música) e expressar necessidades após o pico de tensão baixar.',
  },
  {
    id: 'loneliness_sadness',
    label: 'Sentimento de solidão, tristeza profunda ou desânimo',
    keywords: [
      'sozinho',
      'sozinha',
      'solidão',
      'solidao',
      'triste',
      'tristeza',
      'chorar',
      'chorando',
      'choro',
      'vazio',
      'desânimo',
      'desanimo',
      'angústia',
      'angustia',
      'abandono',
    ],
    recommendation:
      'Manter canais de apoio próximos (pessoa de confiança cadastrada, conversa no app ou CVV 188) e buscar conforto em filmes leves ou leituras acolhedoras.',
  },
  {
    id: 'acute_panic_symptoms',
    label: 'Sintomas físicos e cognitivos agudos de ansiedade/pânico',
    keywords: [
      'ansiedade',
      'ansioso',
      'ansiosa',
      'pânico',
      'panico',
      'crise',
      'coração',
      'coracao',
      'taquicardia',
      'falta de ar',
      'peito',
      'tremendo',
      'tremor',
      'tontura',
      'medo',
      'pensamento acelerado',
      'mente acelerada',
    ],
    recommendation:
      'Acionar imediatamente o Botão de Pânico para ancoragem sensorial (exercício de respiração guiada + música offline + conversa acolhedora).',
  },
];

function sanitizeText(raw?: string | null): string {
  if (!raw) return '';
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, 4000);
}

/**
 * Remove perguntas mecânicas/repetitivas de encerramento por tempo
 * (ex.: "Quer continuar ou dar tchau pelo tempo?"), mantendo a conversa fluida e natural.
 */
export function stripRepetitiveClosingQuestion(text: string): string {
  const cleaned = text.trim();
  if (!cleaned) return cleaned;

  const repetitivePatterns = [
    /\s*(?:você\s+)?(?:quer|gostaria\s+de|prefere)\s+(?:continuar(?:\s+a\s+conversa|\s+conversando)?|seguir)\s+ou\s+(?:prefere\s+)?(?:parar|encerrar|dar\s+tchau|nos\s+despedir)[^.?!]*\??\s*$/i,
    /\s*(?:pelo\s+tempo|por\s+causa\s+do\s+tempo|pelo\s+hor[áa]rio)[^.?!]*(?:continuar|encerrar|dar\s+tchau|parar)[^.?!]*\??\s*$/i,
    /\s*(?:quer\s+dar\s+tchau|vamos\s+encerrar\s+por\s+aqui\s+por\s+causa\s+do\s+tempo)[^.?!]*\??\s*$/i,
  ];

  let result = cleaned;
  for (const pattern of repetitivePatterns) {
    result = result.replace(pattern, '').trim();
  }

  return result || cleaned;
}

function validateAudioUrl(audioUrl?: string | null): string | null {
  if (!audioUrl) return null;
  const trimmed = audioUrl.trim();
  if (trimmed.length > MAX_AUDIO_DATA_URI_LENGTH) {
    throw new AppError(
      'O áudio gravado excede o tamanho máximo permitido (aprox. 1,5 MB). Grave um áudio um pouco mais curto.',
      413
    );
  }

  const isAllowedDataUri = ALLOWED_AUDIO_PREFIXES.some((prefix) =>
    trimmed.toLowerCase().startsWith(prefix)
  );

  if (!isAllowedDataUri) {
    throw new AppError('Formato de áudio inválido ou não suportado.', 400);
  }

  return trimmed;
}

export class ChatService {
  private readonly agentNeuralNodeService: AgentNeuralNodeService;

  constructor(private readonly prisma: PrismaClient) {
    this.agentNeuralNodeService = new AgentNeuralNodeService(prisma);
  }

  private async getUserAndFriendContext(userId: string): Promise<{
    firstName: string;
    fullName: string;
    friendName: string;
    emergencyContactName: string | null;
    generosMusicais: string[];
    artistasPreferidos: string[];
  }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { preferences: true },
    });

    if (!user) {
      throw new AppError('Usuário não encontrado.', 404);
    }

    const firstName = user.nome.trim().split(/\s+/)[0] || 'você';
    const friendName = user.preferences?.nomeAmigo?.trim() || 'Amigo';

    return {
      firstName,
      fullName: user.nome,
      friendName,
      emergencyContactName: user.preferences?.contatoEmergenciaNome ?? null,
      generosMusicais: user.preferences?.generosMusicais ?? [],
      artistasPreferidos: user.preferences?.artistasPreferidos ?? [],
    };
  }

  public async calculateDailyTokenUsage(userId: string): Promise<{
    tokenUsage: ChatTokenUsage;
    tokenWarning: string | null;
  }> {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const todaysMessages = await this.prisma.chatMessage.findMany({
      where: {
        userId,
        criadoEm: { gte: startOfDay },
      },
      select: { conteudoTexto: true },
    });

    const usedToday = todaysMessages.reduce(
      (sum, msg) => sum + Math.max(1, Math.ceil((msg.conteudoTexto?.length ?? 0) / 4)),
      0
    );

    const dailyLimit = env.DAILY_CHAT_TOKEN_LIMIT;
    const percentUsed = Math.min(100, Math.round((usedToday / dailyLimit) * 100));
    const isNearLimit = percentUsed >= 80 && percentUsed < 100;

    // Aviso de "tokens expirados/esgotados" só é exibido quando a API do Gemini
    // realmente retornar erro de cota (429 / RESOURCE_EXHAUSTED), nunca por estimativa local.
    const tokenWarning = isNearLimit
      ? `Aviso: você já utilizou cerca de ${percentUsed}% do volume diário estimado de conversa.`
      : null;

    return {
      tokenUsage: {
        usedToday,
        dailyLimit,
        percentUsed,
        isNearLimit,
        isExhausted: false,
      },
      tokenWarning,
    };
  }

  private buildUnavailableConciseFallback(params: {
    firstName: string;
    emergencyContactName: string | null;
    reason: 'quota' | 'unavailable';
  }): string {
    const { firstName, emergencyContactName, reason } = params;
    const intro =
      reason === 'quota'
        ? `${firstName}, o limite diário de tokens do assistente de IA foi atingido no momento.`
        : `${firstName}, o serviço de IA está temporariamente indisponível no momento.`;

    const trustedHint = emergencyContactName
      ? `fale com ${emergencyContactName} ou alguém de confiança`
      : 'fale com alguém de confiança (família ou amigo)';

    return [
      `${intro} Você não está sozinho(a) — tente agora estas 3 ações práticas:`,
      `• Respiração: inspire por 4s, segure por 4s e expire devagar por 6s por alguns ciclos.`,
      `• Aterramento rápido: observe 3 coisas que você vê ao redor e perceba 2 sons próximos.`,
      `• Apoio humano: ${trustedHint}, ou ligue gratuitamente para o CVV (188) ou 192/190 em emergência.`,
    ].join('\n');
  }

  public async getHistory(userId: string, options?: { isCrisisPopup?: boolean }) {
    const context = await this.getUserAndFriendContext(userId);

    let messages = await this.prisma.chatMessage.findMany({
      where: { userId },
      orderBy: { criadoEm: 'asc' },
      take: 150,
    });

    // Se o usuário ainda não tem nenhuma mensagem no histórico, o amigo já inicia acolhendo
    if (messages.length === 0) {
      const openingText = options?.isCrisisPopup
        ? `Oi, ${context.firstName}! Que bom que você me chamou, estou aqui com você agora. O que você está sentindo nesse momento? Vamos conversar. Me conta o que está mais afligindo você ou o que você gosta de fazer quando precisa dar uma respirada.`
        : `Oi, ${context.firstName}! Eu sou ${context.friendName}, seu amigo(a) de conversa aqui no Respira. Sempre que quiser desabafar, colocar pra fora o que está pesando ou pedir sugestões de filmes, livros, músicas, exercícios e caminhadas para aliviar a mente, estou por aqui. O que você está sentindo agora?`;

      const created = await this.prisma.chatMessage.create({
        data: {
          userId,
          remetente: 'FRIEND',
          tipo: 'TEXT',
          conteudoTexto: openingText,
          criseRelacionada: Boolean(options?.isCrisisPopup),
        },
      });

      messages = [created];
    }

    const { tokenUsage, tokenWarning } = await this.calculateDailyTokenUsage(userId);

    return {
      friendName: context.friendName,
      messages,
      tokenUsage,
      tokenWarning,
    };
  }

  /**
   * Garante uma mensagem imediata de acolhimento quando o usuário abre o Pop-up de Conversa
   * logo após apertar o Botão de Pânico.
   */
  public async createCrisisWelcomeMessage(userId: string) {
    const context = await this.getUserAndFriendContext(userId);

    const recentMessages = await this.prisma.chatMessage.findMany({
      where: { userId },
      orderBy: { criadoEm: 'desc' },
      take: 1,
    });

    const lastMsg = recentMessages[0];
    const twoMinutesAgo = Date.now() - 2 * 60 * 1000;

    if (
      lastMsg &&
      lastMsg.remetente === 'FRIEND' &&
      lastMsg.criseRelacionada &&
      lastMsg.criadoEm.getTime() >= twoMinutesAgo
    ) {
      return {
        friendName: context.friendName,
        message: lastMsg,
      };
    }

    const prompts = [
      `Oi, ${context.firstName}, estou aqui do seu lado. Respira comigo devagar... O que você está sentindo agora? Vamos conversar. O que está mais afligindo você nesse momento?`,
      `${context.firstName}, você não está sozinho(a) agora. O que você está sentindo? Me conta o que está mais te afligindo ou o que você gosta de fazer para a gente pensar juntos em algo leve (uma música, caminhada, filme, livro ou exercício de respiração).`,
      `Estou aqui com você, ${context.firstName}. O que você está sentindo agora? Vamos conversar! Pode escrever ou gravar um áudio do jeito que vier — até se quiser só extravasar. O que você gosta de fazer quando precisa desacelerar um pouco?`,
    ];

    const chosenPrompt = prompts[Math.floor(Math.random() * prompts.length)];

    const created = await this.prisma.chatMessage.create({
      data: {
        userId,
        remetente: 'FRIEND',
        tipo: 'TEXT',
        conteudoTexto: chosenPrompt,
        criseRelacionada: true,
      },
    });

    // Cria/atualiza nó automático na Rede Neural 3D ao acionar o agente em crise
    try {
      await this.agentNeuralNodeService.upsertAgentConversationNode(userId, {
        friendName: context.friendName,
        userMessageText: 'Acionamento de acolhimento imediato com o agente em crise.',
        isCrisis: true,
      });
    } catch {
      // Não interrompe o fluxo de crise
    }

    return {
      friendName: context.friendName,
      message: created,
    };
  }

  public async sendMessage(userId: string, input: SendChatMessageInput) {
    const context = await this.getUserAndFriendContext(userId);
    const validatedAudioUrl = validateAudioUrl(input.audioUrl);
    const rawText = sanitizeText(input.conteudoTexto);

    if (input.tipo === 'TEXT' && !rawText) {
      throw new AppError('Digite uma mensagem antes de enviar.', 400);
    }

    if (input.tipo === 'AUDIO' && !validatedAudioUrl && !rawText) {
      throw new AppError('Áudio vazio ou inválido.', 400);
    }

    const effectiveUserText =
      rawText ||
      (input.tipo === 'AUDIO'
        ? '[Mensagem de voz enviada — desabafo em áudio]'
        : '');

    const audioDuration =
      typeof input.audioDuration === 'number' &&
      Number.isFinite(input.audioDuration) &&
      input.audioDuration >= 0
        ? Math.min(Math.round(input.audioDuration), 600)
        : null;

    // 1. Antes de salvar a nova mensagem, recupera as últimas 20 mensagens anteriores (memória contínua)
    const previousHistoryDesc = await this.prisma.chatMessage.findMany({
      where: { userId },
      orderBy: { criadoEm: 'desc' },
      take: 20,
    });
    const previousHistoryAsc = previousHistoryDesc.reverse();

    // 2. Salva a nova mensagem do usuário no PostgreSQL
    const userMessage = await this.prisma.chatMessage.create({
      data: {
        userId,
        remetente: 'USER',
        tipo: input.tipo,
        conteudoTexto: effectiveUserText,
        audioUrl: validatedAudioUrl,
        audioDuration,
        criseRelacionada: Boolean(input.criseRelacionada),
      },
    });

    const fullChronologicalHistory = [
      ...previousHistoryAsc.map((m) => ({
        remetente: m.remetente as ChatSender,
        conteudoTexto: m.conteudoTexto,
      })),
      {
        remetente: 'USER' as ChatSender,
        conteudoTexto: effectiveUserText,
      },
    ];

    // 3. Chama o Gemini diretamente (sem bloqueio artificial); o aviso de tokens expirados
    // só aparece se a API do Gemini realmente retornar erro de cota (429 / RESOURCE_EXHAUSTED).
    const replyResult = await this.generateFriendReply({
      firstName: context.firstName,
      friendName: context.friendName,
      emergencyContactName: context.emergencyContactName,
      generosMusicais: context.generosMusicais,
      artistasPreferidos: context.artistasPreferidos,
      userMessageText: effectiveUserText,
      isAudio: input.tipo === 'AUDIO',
      hasTranscription: Boolean(
        rawText && rawText !== '[Mensagem de voz enviada — desabafo em áudio]'
      ),
      isCrisis: Boolean(input.criseRelacionada),
      history: fullChronologicalHistory,
    });

    const replyText = replyResult.text;
    const aiUnavailable = replyResult.aiUnavailable;

    // 4. Salva a resposta do assistente ('FRIEND' / model) no PostgreSQL antes de devolver ao front-end
    const friendMessage = await this.prisma.chatMessage.create({
      data: {
        userId,
        remetente: 'FRIEND',
        tipo: 'TEXT',
        conteudoTexto: replyText,
        criseRelacionada: Boolean(input.criseRelacionada),
      },
    });

    // 5. Cria/atualiza nó automático com descrição minimalista e insights na Rede Neural 3D
    let neuralNode = null;
    try {
      neuralNode = await this.agentNeuralNodeService.upsertAgentConversationNode(userId, {
        friendName: context.friendName,
        userMessageText: effectiveUserText,
        isCrisis: Boolean(input.criseRelacionada),
      });
    } catch {
      // Falha secundária não bloqueia a conversa
    }

    const postUsage = await this.calculateDailyTokenUsage(userId);
    const effectiveTokenWarning = replyResult.quotaExceeded
      ? 'Os tokens da IA foram esgotados no momento (limite real da API atingido). Seguimos com orientações práticas de apoio imediato.'
      : postUsage.tokenWarning;

    return {
      friendName: context.friendName,
      userMessage,
      friendMessage,
      neuralNode,
      tokenUsage: {
        ...postUsage.tokenUsage,
        isExhausted: replyResult.quotaExceeded,
      },
      tokenWarning: effectiveTokenWarning,
      aiUnavailable,
    };
  }

  public async syncOfflineMessages(userId: string, messages: SyncOfflineMessageInput[]) {
    const syncedResults: Array<{
      userMessage: unknown;
      friendMessage: unknown;
    }> = [];

    for (const msg of messages.slice(0, 25)) {
      const result = await this.sendMessage(userId, msg);
      syncedResults.push({
        userMessage: result.userMessage,
        friendMessage: result.friendMessage,
      });
    }

    return { synced: syncedResults };
  }

  /**
   * Limpa todas as mensagens do usuário autenticado (deleteMany({ where: { userId } }))
   * para começar uma conversa completamente do zero, sem resquícios do assunto anterior.
   */
  public async clearHistory(userId: string) {
    const context = await this.getUserAndFriendContext(userId);

    await this.prisma.$transaction([
      this.prisma.chatMessage.deleteMany({ where: { userId } }),
      this.prisma.chatSession.deleteMany({ where: { userId } }),
    ]);

    return {
      friendName: context.friendName,
      cleared: true,
    };
  }

  /**
   * Formata o histórico de mensagens do PostgreSQL no padrão estrito do Google Gemini
   * ([{ role: 'user' | 'model', parts: [{ text }] }]), garantindo que:
   * 1. O histórico sempre comece com role 'user' (remove boas-vindas iniciais 'model');
   * 2. Turnos consecutivos do mesmo papel sejam mesclados para alternância estrita user <-> model.
   */
  private buildNormalizedGeminiHistory(
    history: Array<{ remetente: ChatSender; conteudoTexto: string }>
  ): Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> {
    const normalized: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

    for (const item of history.slice(-20)) {
      const text = item.conteudoTexto?.trim();
      if (!text) continue;

      const role: 'user' | 'model' = item.remetente === 'USER' ? 'user' : 'model';

      // A API do Gemini exige que o primeiro turno do histórico seja 'user'
      if (normalized.length === 0 && role === 'model') {
        continue;
      }

      const last = normalized[normalized.length - 1];
      if (last && last.role === role) {
        last.parts[0].text = `${last.parts[0].text}\n${text}`;
      } else {
        normalized.push({ role, parts: [{ text }] });
      }
    }

    return normalized;
  }

  private hasValidGeminiKey(): boolean {
    const key = env.GEMINI_API_KEY?.trim() ?? '';
    return key.length >= 20 && !key.includes('sua-chave');
  }

  /**
   * Chama a API oficial do Google Gemini (no backend, mantendo GEMINI_API_KEY protegida)
   * e utiliza o motor empático local como fallback caso a chave não esteja configurada.
   */
  private async generateFriendReply(params: {
    firstName: string;
    friendName: string;
    emergencyContactName: string | null;
    generosMusicais: string[];
    artistasPreferidos: string[];
    userMessageText: string;
    isAudio: boolean;
    hasTranscription: boolean;
    isCrisis: boolean;
    history: Array<{ remetente: ChatSender; conteudoTexto: string }>;
  }): Promise<{ text: string; aiUnavailable: boolean; quotaExceeded: boolean }> {
    const {
      firstName,
      friendName,
      emergencyContactName,
      generosMusicais,
      artistasPreferidos,
      userMessageText,
      isAudio,
      hasTranscription,
      isCrisis,
      history,
    } = params;

    let geminiFailedWithQuotaOrOutage = false;
    let failureReason: 'quota' | 'unavailable' = 'unavailable';

    if (this.hasValidGeminiKey()) {
      try {
        const systemInstructionText = [
          `Você é ${friendName}, um amigo próximo, caloroso, humano e profundamente empático conversando com ${firstName} no app Respira Emocional (um refúgio de apoio emocional para momentos de ansiedade, pânico e tristeza).`,
          `MEMÓRIA CONTÍNUA DA CONVERSA: Use SEMPRE o histórico recuperado acima como memória contínua. Lembre-se do que ${firstName} já relatou anteriormente e dê continuidade natural ao assunto sem repetir perguntas.`,
          `REGRAS ESSENCIAIS DE TOM, ACOLHIMENTO E ECONOMIA DE TOKENS:`,
          `1. Fale de amigo para amigo, em português brasileiro natural, acolhedor e verdadeiro, priorizando o alívio da ansiedade e a prevenção de crises sem julgamentos ou linguagem robótica.`,
          `2. Seja direto, acolhedor e conciso: responda em 2 a 4 frases curtas, fáceis de ler durante um momento de ansiedade.`,
          `3. ECONOMIA DE TOKENS (OBRIGATÓRIO): NÃO inclua automaticamente exercícios de respiração/grounding, recomendações de livros ou recomendações de músicas na sua resposta principal, a menos que ${firstName} tenha pedido explicitamente na mensagem. O aplicativo já exibe botões sob demanda logo abaixo da sua mensagem para o usuário escolher se quiser Exercício, Livro ou Música.`,
          `4. CONVERSA FLUIDA SEM COBRANÇA DE TEMPO (OBRIGATÓRIO): NUNCA termine suas mensagens perguntando se ${firstName} quer continuar ou encerrar/dar tchau por causa do tempo ou duração da conversa. O usuário encerra quando desejar. Se fizer uma pergunta, faça no máximo 1 pergunta leve e acolhedora ligada ao que foi sentido (ou apenas acolha sem pergunta mecânica).`,
          `5. Se detectar qualquer risco à própria vida ou automutilação, acolha com extremo carinho e lembre gentilmente que o CVV (188) funciona 24h gratuitamente${emergencyContactName ? ` e que ${emergencyContactName} também está nos contatos de confiança` : ''}.`,
        ].join('\n');

        const geminiContents = this.buildNormalizedGeminiHistory(history);
        if (geminiContents.length === 0) {
          geminiContents.push({ role: 'user', parts: [{ text: userMessageText }] });
        }

        const modelName = env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          modelName
        )}:generateContent`;

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 12_000);

        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': env.GEMINI_API_KEY.trim(),
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: systemInstructionText }],
            },
            contents: geminiContents,
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 380,
            },
          }),
          signal: controller.signal,
        });

        clearTimeout(timeout);

        if (response.ok) {
          const data = (await response.json()) as {
            candidates?: Array<{
              content?: { parts?: Array<{ text?: string }> };
            }>;
          };
          const geminiReply = data.candidates?.[0]?.content?.parts
            ?.map((p) => p.text ?? '')
            .join('')
            .trim();
          if (geminiReply) {
            return {
              text: stripRepetitiveClosingQuestion(geminiReply),
              aiUnavailable: false,
              quotaExceeded: false,
            };
          }
        } else {
          const errorBody = await response.text().catch(() => '');
          const isRealQuotaError =
            response.status === 429 ||
            /RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(errorBody);

          geminiFailedWithQuotaOrOutage = true;
          failureReason = isRealQuotaError ? 'quota' : 'unavailable';
          console.warn(
            `[ChatService] Gemini API respondeu status ${response.status}${
              isRealQuotaError ? ' (Cota/tokens realmente esgotados)' : ''
            }. Ativando fallback acolhedor local.`
          );
        }
      } catch (err) {
        geminiFailedWithQuotaOrOutage = true;
        failureReason = 'unavailable';
        console.warn(
          '[ChatService] Falha ou timeout na Gemini API. Ativando fallback acolhedor:',
          err instanceof Error ? err.message : err
        );
      }
    }

    // Se a API do Gemini falhou de fato por cota (429 / RESOURCE_EXHAUSTED) ou indisponibilidade,
    // entrega orientações concisas e práticas (respiração 4-4-6, aterramento 3-2 e CVV 188)
    if (geminiFailedWithQuotaOrOutage) {
      const conciseCrisisFallback = this.buildUnavailableConciseFallback({
        firstName,
        emergencyContactName,
        reason: failureReason,
      });
      return {
        text: conciseCrisisFallback,
        aiUnavailable: true,
        quotaExceeded: failureReason === 'quota',
      };
    }

    const fallbackReply = this.generateEmpatheticFallbackReply({
      firstName,
      friendName,
      emergencyContactName,
      generosMusicais,
      artistasPreferidos,
      userMessageText,
      isAudio,
      hasTranscription,
      isCrisis,
    });

    return {
      text: fallbackReply,
      aiUnavailable: false,
      quotaExceeded: false,
    };
  }

  /**
   * Gera sob demanda APENAS o recurso escolhido pelo usuário (Exercício, Livro ou Música)
   * após uma resposta do bot, evitando gastar tokens extras na resposta principal.
   */
  public async generateOnDemandSuggestion(
    userId: string,
    type: 'exercise' | 'book' | 'music'
  ) {
    const context = await this.getUserAndFriendContext(userId);

    const recentMessages = await this.prisma.chatMessage.findMany({
      where: { userId },
      orderBy: { criadoEm: 'desc' },
      take: 4,
      select: { remetente: true, conteudoTexto: true },
    });

    const recentSnippet = recentMessages
      .reverse()
      .map((m) => `${m.remetente === 'USER' ? context.firstName : context.friendName}: ${m.conteudoTexto.slice(0, 180)}`)
      .join('\n');

    const musicPrefHint =
      context.artistasPreferidos.length > 0
        ? `Artistas preferidos: ${context.artistasPreferidos.join(', ')}.`
        : context.generosMusicais.length > 0
          ? `Gêneros preferidos: ${context.generosMusicais.join(', ')}.`
          : 'Preferência por músicas calmas, acústicas, piano suave ou lo-fi.';

    const taskPrompts: Record<'exercise' | 'book' | 'music', string> = {
      exercise: `Sugira APENAS 1 exercício prático e curto (respiração guiada, grounding 5-4-3-2-1 ou relaxamento muscular) adaptado ao que ${context.firstName} está sentindo agora. Dê passo a passo simples em no máximo 4 tópicos curtos. Não recomende livros nem músicas.`,
      book: `Sugira APENAS 1 livro acolhedor e leve que combine com o momento emocional de ${context.firstName}, explicando em 2 frases por que essa leitura pode trazer conforto. Não sugira exercícios nem músicas.`,
      music: `Sugira APENAS 1 recomendação de música ou estilo sonoro relaxante para o momento de ${context.firstName} (${musicPrefHint}), explicando em 2 frases como essa música ajuda a desacelerar. Não sugira exercícios nem livros.`,
    };

    let suggestionText = '';
    let aiUnavailable = false;
    let quotaExceeded = false;

    if (this.hasValidGeminiKey()) {
      try {
        const modelName = env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          modelName
        )}:generateContent`;

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10_000);

        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': env.GEMINI_API_KEY.trim(),
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [
                {
                  text: `Você é ${context.friendName}, amigo acolhedor de ${context.firstName} no Respira Emocional. Responda em português brasileiro, com carinho e concisão.`,
                },
              ],
            },
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `Contexto breve recente:\n${recentSnippet || 'Sem histórico recente.'}\n\nPedido sob demanda: ${taskPrompts[type]}`,
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 240,
            },
          }),
          signal: controller.signal,
        });

        clearTimeout(timeout);

        if (response.ok) {
          const data = (await response.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          suggestionText =
            data.candidates?.[0]?.content?.parts
              ?.map((p) => p.text ?? '')
              .join('')
              .trim() ?? '';
        } else {
          const errBody = await response.text().catch(() => '');
          quotaExceeded =
            response.status === 429 ||
            /RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(errBody);
          aiUnavailable = true;
        }
      } catch {
        aiUnavailable = true;
      }
    }

    if (!suggestionText) {
      suggestionText = this.buildLocalOnDemandSuggestion(type, context);
    }

    const friendMessage = await this.prisma.chatMessage.create({
      data: {
        userId,
        remetente: 'FRIEND',
        tipo: 'TEXT',
        conteudoTexto: suggestionText,
        criseRelacionada: false,
      },
    });

    const postUsage = await this.calculateDailyTokenUsage(userId);
    const effectiveTokenWarning = quotaExceeded
      ? 'Os tokens da IA foram esgotados no momento. Trouxe uma sugestão acolhedora selecionada localmente para você.'
      : postUsage.tokenWarning;

    return {
      friendName: context.friendName,
      friendMessage,
      suggestionType: type,
      tokenUsage: {
        ...postUsage.tokenUsage,
        isExhausted: quotaExceeded,
      },
      tokenWarning: effectiveTokenWarning,
      aiUnavailable,
    };
  }

  private buildLocalOnDemandSuggestion(
    type: 'exercise' | 'book' | 'music',
    context: {
      firstName: string;
      generosMusicais: string[];
      artistasPreferidos: string[];
    }
  ): string {
    if (type === 'exercise') {
      const exercises = [
        `🧘 Exercício de Respiração 4-2-6 para você, ${context.firstName}:\n• Apoie os dois pés no chão e solte os ombros.\n• Inspire devagar pelo nariz contando até 4.\n• Segure o ar suavemente por 2 segundos.\n• Solte pela boca bem devagar contando até 6. Repita por 4 ciclos.`,
        `🌿 Exercício de Aterramento 5-4-3-2-1:\n• Observe 5 coisas que você consegue ver agora ao seu redor.\n• Toque em 4 texturas diferentes (roupa, cadeira, pele).\n• Preste atenção em 3 sons próximos ou distantes.\n• Respire fundo e sinta seus pés firmes no chão — você está seguro(a) aqui.`,
      ];
      return exercises[Math.floor(Math.random() * exercises.length)];
    }

    if (type === 'book') {
      const books = [
        `📖 Recomendação de livro para ${context.firstName}:\n"O Menino, a Toupeira, a Raposa e o Cavalo" — Charlie Mackesy.\nÉ uma leitura curtinha, ilustrada e muito gentil, perfeita para abrir em qualquer página quando a mente precisa de acolhimento sem peso.`,
        `📖 Recomendação de livro para ${context.firstName}:\n"As Coisas que Você Só Vê Quando Desacelera" — Haemin Sunim.\nTraz capítulos breves e serenos sobre pausas, ansiedade e autocompaixão, ideais para ler aos poucos e acalmar o ritmo dos pensamentos.`,
      ];
      return books[Math.floor(Math.random() * books.length)];
    }

    const pref =
      context.artistasPreferidos.length > 0
        ? `uma faixa suave de ${context.artistasPreferidos[0]}`
        : context.generosMusicais.length > 0
          ? `uma seleção calma de ${context.generosMusicais[0]}`
          : 'piano suave (ex: Ludovico Einaudi — "Nuvole Bianche") ou som de chuva leve';

    return `🎵 Recomendação de música para ${context.firstName}:\nExperimente colocar ${pref} em volume confortável agora. Ritmos constantes e suaves ajudam o corpo a diminuir a frequência cardíaca e desacelerar a respiração — você também pode dar play direto no player do Respira Emocional.`;
  }

  private generateEmpatheticFallbackReply(params: {
    firstName: string;
    friendName: string;
    emergencyContactName: string | null;
    generosMusicais: string[];
    artistasPreferidos: string[];
    userMessageText: string;
    isAudio: boolean;
    hasTranscription: boolean;
    isCrisis: boolean;
  }): string {
    const {
      firstName,
      friendName,
      emergencyContactName,
      userMessageText,
      isAudio,
      hasTranscription,
    } = params;

    const lower = userMessageText.toLowerCase();

    // 1. Salvaguarda prioritária de segurança à vida
    if (
      lower.includes('suicid') ||
      lower.includes('me matar') ||
      lower.includes('acabar com tudo') ||
      lower.includes('não quero mais viver') ||
      lower.includes('nao quero mais viver') ||
      lower.includes('me machucar')
    ) {
      const contactHint = emergencyContactName
        ? ` ou falar com ${emergencyContactName} nos seus contatos de confiança`
        : '';
      return `${firstName}, sua vida importa muito e você não precisa carregar essa dor sozinho(a) agora. Por favor, fica aqui comigo e, se puder, ligue gratuitamente para o CVV no 188${contactHint}. Estou aqui com você — o que posso fazer para te ajudar a atravessar esse minuto em segurança?`;
    }

    // 2. Vontade de gritar, extravasar, raiva ou frustração intensa
    if (
      lower.includes('gritar') ||
      lower.includes('grito') ||
      lower.includes('extravasar') ||
      lower.includes('raiva') ||
      lower.includes('explodir') ||
      lower.includes('saco cheio') ||
      lower.includes('sufocado') ||
      lower.includes('sufocada') ||
      lower.includes('frustrad')
    ) {
      return `${firstName}, pode colocar tudo isso pra fora, sem filtro e sem culpa. Guardar essa pressão no peito machuca demais, e faz todo sentido você sentir essa tensão acumulada. O que aconteceu hoje que fez isso pesar tanto?`;
    }

    // 3. Áudio sem transcrição textual
    if (isAudio && !hasTranscription) {
      return `Ouvi seu áudio com toda atenção, ${firstName}. Falar em voz alta já tira um peso enorme do peito, e você pode mandar quantos áudios precisar. Como seu corpo está se sentindo agora?`;
    }

    // 4. Sobrecarga de trabalho / estudos / cobrança
    if (
      lower.includes('trabalho') ||
      lower.includes('chefe') ||
      lower.includes('faculdade') ||
      lower.includes('estudo') ||
      lower.includes('cobrança') ||
      lower.includes('cobranca') ||
      lower.includes('pressão') ||
      lower.includes('pressao') ||
      lower.includes('sobrecarregad') ||
      lower.includes('prazo')
    ) {
      return `Puxa, ${firstName}, carregar tanta cobrança e pressão assim drena qualquer um. Você tem tentado dar conta de muita coisa ao mesmo tempo e merece uma pausa real. Qual parte disso está pesando mais na sua cabeça agora?`;
    }

    // 5. Sono / insônia / cansaço extremo
    if (
      lower.includes('sono') ||
      lower.includes('dormir') ||
      lower.includes('insônia') ||
      lower.includes('insonia') ||
      lower.includes('cansad') ||
      lower.includes('exaust') ||
      lower.includes('esgotad')
    ) {
      return `Quando a gente não dorme bem ou fica exausto(a), até as menores coisas parecem gigantescas, ${firstName}. Seu corpo está pedindo gentileza hoje. O que tem deixado sua mente mais agitada na hora de descansar?`;
    }

    // 6. Sintomas físicos de crise de ansiedade / pânico
    if (
      lower.includes('ansiedade') ||
      lower.includes('ansios') ||
      lower.includes('pânico') ||
      lower.includes('panico') ||
      lower.includes('coração') ||
      lower.includes('coracao') ||
      lower.includes('falta de ar') ||
      lower.includes('peito') ||
      lower.includes('medo') ||
      lower.includes('tremendo')
    ) {
      return `${firstName}, eu sei que a sensação física da ansiedade assusta muito, mas isso é uma onda e ela vai passar. Estou aqui do seu lado agora, sem pressa. O que estava passando pela sua cabeça antes disso começar?`;
    }

    // 7. Solidão / tristeza / choro
    if (
      lower.includes('sozinh') ||
      lower.includes('solidão') ||
      lower.includes('solidao') ||
      lower.includes('triste') ||
      lower.includes('chorar') ||
      lower.includes('chorando') ||
      lower.includes('vazio')
    ) {
      return `Sinto muito que esteja pesando assim, ${firstName}. Se der vontade de chorar, pode deixar sair — eu sou ${friendName} e estou bem aqui com você. Quer me contar o que está mais afligindo você hoje?`;
    }

    // 8. Família / relacionamentos
    if (
      lower.includes('família') ||
      lower.includes('familia') ||
      lower.includes('mãe') ||
      lower.includes('mae') ||
      lower.includes('pai') ||
      lower.includes('namorad') ||
      lower.includes('briga') ||
      lower.includes('discussão')
    ) {
      return `Desentendimentos com pessoas próximas mexem muito com o nosso emocional, ${firstName}. É totalmente compreensível você ter ficado abalado(a). O que você gostaria que tivessem entendido sobre o que você sente?`;
    }

    // 9. Resposta padrão calorosa e enxuta (opções de exercício/livro/música ficam nos botões sob demanda)
    return `Tô te ouvindo com toda atenção, ${firstName}. É muito bom você estar colocando isso pra fora comigo em vez de guardar tudo sozinho(a). O que está pesando mais para você nesse momento?`;
  }

  /**
   * Gera os dados estruturados do Relatório de Conversas para exportação em PDF,
   * com suporte a filtro opcional por período (startDate / endDate) ou todos os dias.
   */
  public async getReportData(
    userId: string,
    dateFilter?: { startDate?: string; endDate?: string }
  ): Promise<ChatReportData> {
    const context = await this.getUserAndFriendContext(userId);

    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    const validStart =
      dateFilter?.startDate && datePattern.test(dateFilter.startDate)
        ? dateFilter.startDate
        : undefined;
    const validEnd =
      dateFilter?.endDate && datePattern.test(dateFilter.endDate)
        ? dateFilter.endDate
        : undefined;

    const gteDate = validStart ? new Date(`${validStart}T00:00:00.000Z`) : undefined;
    const lteDate = validEnd ? new Date(`${validEnd}T23:59:59.999Z`) : undefined;

    const formatIsoBr = (iso: string) => {
      const [y, m, d] = iso.split('-');
      return `${d}/${m}/${y}`;
    };

    let periodLabel = 'Todos os dias registrados';
    if (validStart && validEnd) {
      periodLabel =
        validStart === validEnd
          ? `Dia ${formatIsoBr(validStart)}`
          : `De ${formatIsoBr(validStart)} até ${formatIsoBr(validEnd)}`;
    } else if (validStart) {
      periodLabel = `A partir de ${formatIsoBr(validStart)}`;
    } else if (validEnd) {
      periodLabel = `Até ${formatIsoBr(validEnd)}`;
    }

    const [messages, panicCount] = await Promise.all([
      this.prisma.chatMessage.findMany({
        where: {
          userId,
          ...(gteDate || lteDate
            ? {
                criadoEm: {
                  ...(gteDate ? { gte: gteDate } : {}),
                  ...(lteDate ? { lte: lteDate } : {}),
                },
              }
            : {}),
        },
        orderBy: { criadoEm: 'asc' },
      }),
      this.prisma.panicLog.count({
        where: {
          userId,
          ...(gteDate || lteDate
            ? {
                triggeredAt: {
                  ...(gteDate ? { gte: gteDate } : {}),
                  ...(lteDate ? { lte: lteDate } : {}),
                },
              }
            : {}),
        },
      }),
    ]);

    const groupedByDate = new Map<string, Array<(typeof messages)[number]>>();

    for (const msg of messages) {
      const isoDate = msg.criadoEm.toISOString().slice(0, 10);
      const list = groupedByDate.get(isoDate) ?? [];
      list.push(msg);
      groupedByDate.set(isoDate, list);
    }

    const globalTriggerCounts = new Map<
      string,
      { label: string; occurrences: number; recommendation: string }
    >();

    const days: DailyConversationReport[] = [];

    for (const [isoDate, dayMessages] of groupedByDate.entries()) {
      const [year, month, day] = isoDate.split('-');
      const formattedDate = `${day}/${month}/${year}`;

      const userMessagesOnly = dayMessages.filter((m) => m.remetente === 'USER');
      const combinedUserText = userMessagesOnly
        .map((m) => m.conteudoTexto.toLowerCase())
        .join(' ');

      const detectedCategories: TriggerPatternCategory[] = [];

      for (const category of TRIGGER_CATEGORIES) {
        const matched = category.keywords.some((kw) =>
          combinedUserText.includes(kw.toLowerCase())
        );
        if (matched) {
          detectedCategories.push(category);
          const prev = globalTriggerCounts.get(category.id);
          globalTriggerCounts.set(category.id, {
            label: category.label,
            occurrences: (prev?.occurrences ?? 0) + 1,
            recommendation: category.recommendation,
          });
        }
      }

      const crisisCount = dayMessages.filter(
        (m) => m.remetente === 'USER' && m.criseRelacionada
      ).length;

      const detectedLabels = detectedCategories.map((c) => c.label);

      let dailySynthesis: string;
      if (userMessagesOnly.length === 0) {
        dailySynthesis = `Em ${formattedDate}, o canal de conversa com ${context.friendName} foi aberto para acolhimento inicial, sem relatos detalhados enviados pelo usuário.`;
      } else if (detectedLabels.length > 0) {
        const themesList = detectedLabels.join('; ').toLowerCase();
        dailySynthesis = `No dia ${formattedDate}, houve conversa sobre: ${themesList}. Ao final do relato${crisisCount > 0 ? ' (incluindo acionamento em momento de crise)' : ''}, o padrão aponta que a crise/ansiedade desse dia esteve diretamente associada a esses pontos levantados na conversa.`;
      } else {
        dailySynthesis = `No dia ${formattedDate}, você realizou ${userMessagesOnly.length} interação(ões) de desabafo e busca de equilíbrio emocional com ${context.friendName}, utilizando a conversa como espaço seguro de regulação e escuta.`;
      }

      days.push({
        date: formattedDate,
        isoDate,
        crisisCount,
        detectedTriggers: detectedLabels,
        dailySynthesis,
        messages: dayMessages.map((m) => ({
          id: m.id,
          remetente: m.remetente as ChatSender,
          tipo: m.tipo as ChatMessageType,
          conteudoTexto: m.conteudoTexto,
          audioDuration: m.audioDuration,
          criseRelacionada: m.criseRelacionada,
          criadoEm: m.criadoEm.toISOString(),
          horario: m.criadoEm.toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        })),
      });
    }

    const topTriggers = Array.from(globalTriggerCounts.values()).sort(
      (a, b) => b.occurrences - a.occurrences
    );

    const totalAudioMessages = messages.filter((m) => m.tipo === 'AUDIO').length;
    const totalCrisisMessages = messages.filter(
      (m) => m.remetente === 'USER' && m.criseRelacionada
    ).length;

    let overallConclusion: string;
    if (topTriggers.length > 0) {
      const mainLabels = topTriggers
        .slice(0, 3)
        .map((t) => t.label.toLowerCase())
        .join(', ');
      overallConclusion = `A síntese longitudinal das conversas com ${context.friendName} indica que os principais fatores e gatilhos associados aos momentos de crise/ansiedade foram: ${mainLabels}. Recomenda-se observar a recorrência desses fatores na rotina, aplicar as atividades práticas de regulação (respiração, caminhadas, músicas, leituras e filmes leves) e compartilhar este relatório em acompanhamento psicológico ou médico.`;
    } else if (messages.some((m) => m.remetente === 'USER')) {
      overallConclusion = `As conversas registradas demonstram o uso ativo do espaço de escuta com ${context.friendName} para descompressão emocional e autorregulação. Continue registrando seus sentimentos por texto ou áudio para identificar padrões ao longo das semanas.`;
    } else {
      overallConclusion = `Ainda há poucas mensagens do usuário registradas para traçar um padrão recorrente de gatilhos. Utilize o chat sempre que sentir ansiedade ou vontade de desabafar.`;
    }

    const userGenres =
      context.generosMusicais.length > 0
        ? context.generosMusicais.join(', ')
        : 'Acústico, Lo-Fi, Piano Suave e Sons da Natureza';

    const practicalSuggestions: PracticalCareSuggestions = {
      filmes: [
        'Soul (animação reflexiva e acolhedora sobre apreciar as pequenas coisas da vida)',
        'Divertida Mente (compreensão gentil das próprias emoções sem julgamento)',
        'Meu Amigo Totoro / O Serviço de Entregas da Kiki (ritmo calmo, natureza e conforto visual)',
      ],
      livros: [
        'O Menino, a Toupeira, a Raposa e o Cavalo — Charlie Mackesy (leitura curta e reconfortante)',
        'As Coisas que Você Só Vê Quando Desacelera — Haemin Sunim (pausas e serenidade para mentes ansiosas)',
        'O Pequeno Príncipe — Antoine de Saint-Exupéry (leveza e afeto)',
      ],
      musicas: [
        `Playlist personalizada no Respira com seus estilos favoritos (${userGenres})`,
        'Faixas instrumentais de baixa frequência (60 a 80 BPM) salvas no cache offline do Botão de Pânico',
      ],
      exercicios: [
        'Respiração Guiada 4-2-6 (inspirar pelo nariz em 4s, segurar 2s, soltar lentamente pela boca em 6s)',
        'Aterramento Sensorial 5-4-3-2-1 (observar 5 cores ao redor, tocar 4 texturas, ouvir 3 sons)',
        'Descarga física segura: soltar e girar os ombros, sacudir as mãos ou desabafar em voz alta pelo gravador de áudio',
      ],
      caminhadas: [
        'Caminhada de descompressão de 10 a 15 minutos ao ar livre, sem pressa e sem olhar notificações no celular',
        'Caminhada consciente observando a respiração, o vento no rosto e as árvores ou detalhes do caminho',
      ],
    };

    return {
      generatedAt: new Date().toISOString(),
      periodLabel,
      userName: context.fullName,
      friendName: context.friendName,
      totalMessages: messages.length,
      totalAudioMessages,
      totalCrisisMessages,
      totalPanicActivations: panicCount,
      topTriggers,
      practicalSuggestions,
      overallConclusion,
      disclaimer:
        'Nota Importante: Esta síntese de gatilhos e padrões é gerada automaticamente a partir dos temas mencionados nas suas conversas para fins de autoconhecimento, registro emocional e apoio terapêutico. Ela não substitui avaliação ou diagnóstico clínico de um psicólogo ou médico psiquiatra.',
      days,
    };
  }
}
