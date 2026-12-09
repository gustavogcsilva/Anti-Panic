import { NeuralNode, NeuralNodeType, Prisma, PrismaClient } from '@prisma/client';
import { env } from '../config/env';
import { sanitizePlainText } from '../utils/sanitize';

/**
 * Gera descrição minimalista, curta e escaneável (1 frase curta de até ~12-14 palavras).
 */
export function toMinimalNodeDescription(raw: string, maxWords = 13): string {
  const cleaned = sanitizePlainText(raw, 400)
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return 'Registro emocional salvo na sua Rede Neural 3D.';
  }

  const firstSentence = cleaned.split(/(?<=[.!?])\s+/)[0] || cleaned;
  const words = firstSentence.split(' ').filter(Boolean);
  if (words.length <= maxWords) {
    return firstSentence.slice(0, 150);
  }
  return `${words.slice(0, maxWords).join(' ').replace(/[,;:-]+$/, '')}...`.slice(0, 150);
}

function normalizeForMatch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function extractLocalAgentInsight(text: string, isCrisis: boolean): {
  minimalDescription: string;
  theme: string;
  dominantEmotion: string;
  practicalInsight: string;
  intensity: number;
} {
  const norm = normalizeForMatch(text);

  let theme = 'Acolhimento e conversa';
  let dominantEmotion = 'em busca de equilíbrio';
  let practicalInsight =
    'Colocar o que você sente em palavras curtas ajuda a aliviar a carga mental.';
  let intensity = isCrisis ? 8 : 5;

  if (isCrisis || /panico|taquicardia|falta de ar|crise|tremendo|sufoc/.test(norm)) {
    theme = 'Crise de ansiedade ou pânico';
    dominantEmotion = 'alerta elevado';
    practicalInsight =
      'Faça 4 ciclos de respiração 4-2-6 e apoie bem os pés no chão para ancorar o corpo.';
    intensity = 9;
  } else if (/ansiedad|ansios|medo|coracao|preocup|mente acelerada/.test(norm)) {
    theme = 'Ansiedade e mente acelerada';
    dominantEmotion = 'ansioso(a)';
    practicalInsight =
      'Escolha uma única ação pequena agora e reduza estímulos por 5 minutos.';
    intensity = 7;
  } else if (/trabalho|chefe|prazo|estudo|faculdade|cobranca|pressao|sobrecarreg/.test(norm)) {
    theme = 'Sobrecarga no trabalho/estudos';
    dominantEmotion = 'pressionado(a)';
    practicalInsight =
      'Faça uma pausa curta longe da tela e divida a próxima tarefa em passos simples.';
    intensity = 7;
  } else if (/sono|dormir|insonia|cansad|exaust|esgotad|madrugada/.test(norm)) {
    theme = 'Sono e cansaço acumulado';
    dominantEmotion = 'exausto(a)';
    practicalInsight =
      'Diminua luzes fortes hoje à noite e reserve 10 minutos sem celular antes de dormir.';
    intensity = 6;
  } else if (/triste|chorar|sozinh|solidao|vazio|desanimo/.test(norm)) {
    theme = 'Tristeza e busca de apoio';
    dominantEmotion = 'sensível / triste';
    practicalInsight =
      'Aproxime-se de alguém de confiança ou escolha uma atividade leve sem cobranças.';
    intensity = 6;
  } else if (/raiva|gritar|extravasar|frustrad|explodir/.test(norm)) {
    theme = 'Tensão acumulada e frustração';
    dominantEmotion = 'tenso(a)';
    practicalInsight =
      'Solte os ombros, alongue o pescoço ou faça uma caminhada curta para descarregar a tensão.';
    intensity = 7;
  } else if (/melhor|alivi|calmo|calma|obrigad|bem/.test(norm)) {
    theme = 'Regulação e alívio emocional';
    dominantEmotion = 'mais calmo(a)';
    practicalInsight =
      'Anote o que funcionou hoje para repetir facilmente quando a tensão voltar.';
    intensity = 4;
  }

  return {
    minimalDescription: toMinimalNodeDescription(`${theme}: ${text}`, 12),
    theme,
    dominantEmotion,
    practicalInsight,
    intensity,
  };
}

export class AgentNeuralNodeService {
  constructor(private readonly prisma: PrismaClient) {}

  private hasValidGeminiKey(): boolean {
    const key = env.GEMINI_API_KEY?.trim() ?? '';
    return key.length >= 20 && !key.includes('sua-chave');
  }

  private async extractInsight(
    text: string,
    isCrisis: boolean
  ): Promise<{
    minimalDescription: string;
    theme: string;
    dominantEmotion: string;
    practicalInsight: string;
    intensity: number;
  }> {
    const local = extractLocalAgentInsight(text, isCrisis);

    if (!this.hasValidGeminiKey() || text.trim().length < 8) {
      return local;
    }

    try {
      const modelName = env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        modelName
      )}:generateContent`;

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5_000);

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': env.GEMINI_API_KEY.trim(),
        },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: [
                    'Resuma a mensagem emocional abaixo EXCLUSIVAMENTE em JSON válido (sem markdown):',
                    '{"minimalDescription":"1 frase curta de 6 a 12 palavras","theme":"tema curto (até 5 palavras)","dominantEmotion":"estado emocional (1 a 3 palavras)","practicalInsight":"1 insight prático curto (até 18 palavras)"}',
                    `Mensagem: "${sanitizePlainText(text, 400)}"`,
                  ].join('\n'),
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.25,
            maxOutputTokens: 160,
          },
        }),
        signal: controller.signal,
      });

      clearTimeout(timeout);
      if (!response.ok) return local;

      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const rawJson = data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? '')
        .join('')
        .replace(/```json|```/gi, '')
        .trim();

      if (!rawJson) return local;

      const parsed = JSON.parse(rawJson) as Partial<{
        minimalDescription: string;
        theme: string;
        dominantEmotion: string;
        practicalInsight: string;
      }>;

      return {
        minimalDescription: toMinimalNodeDescription(
          parsed.minimalDescription || local.minimalDescription,
          14
        ),
        theme: sanitizePlainText(parsed.theme || local.theme, 80) || local.theme,
        dominantEmotion:
          sanitizePlainText(parsed.dominantEmotion || local.dominantEmotion, 60) ||
          local.dominantEmotion,
        practicalInsight:
          sanitizePlainText(parsed.practicalInsight || local.practicalInsight, 260) ||
          local.practicalInsight,
        intensity: local.intensity,
      };
    } catch {
      return local;
    }
  }

  /**
   * Cria ou atualiza automaticamente um nó na Rede Neural 3D sempre que o usuário
   * chama/interage com o agente virtual, persistindo descrição minimalista e insights.
   */
  public async upsertAgentConversationNode(
    userId: string,
    params: {
      friendName: string;
      userMessageText: string;
      isCrisis?: boolean;
    }
  ): Promise<NeuralNode> {
    const isCrisis = Boolean(params.isCrisis);
    const nodeType: NeuralNodeType = isCrisis ? 'CRISIS' : 'MOOD_CHECK';
    const insight = await this.extractInsight(params.userMessageText, isCrisis);

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    // Procura se já existe um nó do agente hoje do mesmo tipo para atualizar em vez de poluir o grafo
    const recentToday = await this.prisma.neuralNode.findMany({
      where: {
        userId,
        type: nodeType,
        createdAt: { gte: todayStart },
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    const existingAgentNode = recentToday.find((n) => {
      const meta = n.metadata as Record<string, unknown> | null;
      return meta?.source === 'agent_chat';
    });

    const label = isCrisis
      ? `Acolhimento em crise (${params.friendName})`
      : `Conversa com ${params.friendName}: ${insight.theme}`;

    const fullDetails = [
      `Tema: ${insight.theme}`,
      `Estado identificado: ${insight.dominantEmotion}`,
      `Insight prático: ${insight.practicalInsight}`,
      `Último relato: "${sanitizePlainText(params.userMessageText, 240)}"`,
    ].join('\n');

    const metadataPayload = {
      source: 'agent_chat',
      friendName: params.friendName,
      minimalDescription: insight.minimalDescription,
      theme: insight.theme,
      dominantEmotion: insight.dominantEmotion,
      practicalInsight: insight.practicalInsight,
      fullDetails,
      updatedAt: new Date().toISOString(),
    } as unknown as Prisma.InputJsonValue;

    if (existingAgentNode) {
      return this.prisma.neuralNode.update({
        where: { id: existingAgentNode.id },
        data: {
          label: label.slice(0, 160),
          description: insight.minimalDescription,
          intensity: Math.max(existingAgentNode.intensity, insight.intensity),
          metadata: metadataPayload,
        },
      });
    }

    return this.prisma.neuralNode.create({
      data: {
        userId,
        type: nodeType,
        label: label.slice(0, 160),
        description: insight.minimalDescription,
        intensity: insight.intensity,
        metadata: metadataPayload,
      },
    });
  }
}
