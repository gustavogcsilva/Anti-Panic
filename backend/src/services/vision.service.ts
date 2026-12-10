import { NeuralNode, Prisma, PrismaClient } from '@prisma/client';
import { env } from '../config/env';
import { AppError } from '../utils/appError';
import { sanitizePlainText } from '../utils/sanitize';
import { toMinimalNodeDescription } from './agentNeuralNode.service';

export type VisionMode = 'workout' | 'book';

export type MuscleGroupKey =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'core'
  | 'quadriceps'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'cardio';

export const VALID_MUSCLE_KEYS: ReadonlySet<MuscleGroupKey> = new Set([
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
  'core',
  'quadriceps',
  'hamstrings',
  'glutes',
  'calves',
  'cardio',
]);

export const MUSCLE_PT_LABELS: Record<MuscleGroupKey, string> = {
  chest: 'Peitoral',
  back: 'Costas',
  shoulders: 'Ombros',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  core: 'Abdômen / Core',
  quadriceps: 'Quadríceps',
  hamstrings: 'Posteriores',
  glutes: 'Glúteos',
  calves: 'Panturrilhas',
  cardio: 'Cardio / Resistência',
};

export interface WorkoutVisionAnalysis {
  mode: 'workout';
  title: string;
  exercises: string[];
  targetMuscles: MuscleGroupKey[];
  primaryMuscles: MuscleGroupKey[];
  secondaryMuscles: MuscleGroupKey[];
  purpose: string;
  anxietyBenefit: string;
  estimatedCaloriesRange: string;
  minimalistInsight: string;
}

export interface BookVisionAnalysis {
  mode: 'book';
  title: string;
  basicSummary: string;
  opinionsAndReflections: string;
  minimalistInsight: string;
}

export type VisionAnalysisPayload = WorkoutVisionAnalysis | BookVisionAnalysis;

export interface AnalyzeVisionInput {
  mode: VisionMode;
  imageBase64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  userNote?: string;
  nodeId?: string;
  locationName?: string;
  routineId?: string;
  recordedAt?: string;
}

export interface AnalyzeVisionResult {
  analysis: VisionAnalysisPayload;
  usedFallback: boolean;
  neuralNode: NeuralNode;
  confirmedRoutine: { id: string; titulo: string } | null;
}

function getLocalDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeMuscleList(raw: unknown): MuscleGroupKey[] {
  if (!Array.isArray(raw)) return [];
  const aliases: Record<string, MuscleGroupKey> = {
    chest: 'chest',
    peito: 'chest',
    peitoral: 'chest',
    back: 'back',
    costas: 'back',
    dorsal: 'back',
    shoulders: 'shoulders',
    ombro: 'shoulders',
    ombros: 'shoulders',
    deltoide: 'shoulders',
    biceps: 'biceps',
    bíceps: 'biceps',
    triceps: 'triceps',
    tríceps: 'triceps',
    core: 'core',
    abdomen: 'core',
    abdômen: 'core',
    abs: 'core',
    quadriceps: 'quadriceps',
    quadríceps: 'quadriceps',
    pernas: 'quadriceps',
    hamstrings: 'hamstrings',
    posteriores: 'hamstrings',
    posterior: 'hamstrings',
    glutes: 'glutes',
    gluteos: 'glutes',
    glúteos: 'glutes',
    calves: 'calves',
    panturrilha: 'calves',
    panturrilhas: 'calves',
    cardio: 'cardio',
    aerobico: 'cardio',
    aeróbico: 'cardio',
  };

  const out: MuscleGroupKey[] = [];
  const seen = new Set<MuscleGroupKey>();

  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const key = aliases[item.trim().toLowerCase()];
    if (key && VALID_MUSCLE_KEYS.has(key) && !seen.has(key)) {
      seen.add(key);
      out.push(key);
    }
  }
  return out;
}

function inferFallbackMusclesFromText(text: string): {
  primary: MuscleGroupKey[];
  secondary: MuscleGroupKey[];
} {
  const lower = text.toLowerCase();
  const primary: MuscleGroupKey[] = [];
  const secondary: MuscleGroupKey[] = [];

  if (/supino|peito|peitoral|crucifixo|flex[aã]o/.test(lower)) {
    primary.push('chest');
    secondary.push('triceps', 'shoulders');
  }
  if (/puxada|remada|barra|costas|dorsal/.test(lower)) {
    primary.push('back');
    secondary.push('biceps', 'core');
  }
  if (/agachamento|leg|extensora|quadr[ií]ceps|perna/.test(lower)) {
    primary.push('quadriceps', 'glutes');
    secondary.push('hamstrings', 'calves', 'core');
  }
  if (/ombro|desenvolvimento|eleva[çc][aã]o/.test(lower)) {
    primary.push('shoulders');
    secondary.push('triceps', 'core');
  }
  if (/rosca|b[ií]ceps/.test(lower)) {
    primary.push('biceps');
  }
  if (/tr[ií]ceps|corda|franc[eê]s/.test(lower)) {
    primary.push('triceps');
  }
  if (/esteira|corrida|bicicleta|bike|cardio|el[ií]ptico/.test(lower)) {
    primary.push('cardio', 'quadriceps');
    secondary.push('calves', 'core');
  }

  if (primary.length === 0) {
    primary.push('chest', 'back', 'core');
    secondary.push('shoulders', 'quadriceps');
  }

  const dedupPrimary = Array.from(new Set(primary));
  const dedupSecondary = Array.from(new Set(secondary)).filter((m) => !dedupPrimary.includes(m));
  return { primary: dedupPrimary, secondary: dedupSecondary };
}

function buildFallbackWorkout(userNote?: string): WorkoutVisionAnalysis {
  const inferred = inferFallbackMusclesFromText(userNote ?? '');
  const targetMuscles = Array.from(new Set([...inferred.primary, ...inferred.secondary]));
  return {
    mode: 'workout',
    title: userNote ? sanitizePlainText(`Treino: ${userNote}`, 90) : 'Treino de Força e Condicionamento',
    exercises: userNote
      ? [sanitizePlainText(userNote, 90)]
      : ['Exercícios de resistência e mobilidade identificados na foto'],
    targetMuscles,
    primaryMuscles: inferred.primary,
    secondaryMuscles: inferred.secondary,
    purpose:
      'Fortalecimento muscular progressivo, melhora da postura, estabilidade articular e aumento de disposição física.',
    anxietyBenefit:
      'O treino estruturado libera endorfinas e serotonina, descarrega a tensão física acumulada e reduz a reatividade a picos de ansiedade.',
    estimatedCaloriesRange:
      '240 a 380 kcal (estimativa média para 45–60 min; varia conforme intensidade e perfil individual)',
    minimalistInsight: toMinimalNodeDescription(
      'Treino registrado fortalecendo corpo, foco e proteção contra ansiedade.',
      14
    ),
  };
}

function buildFallbackBook(userNote?: string): BookVisionAnalysis {
  return {
    mode: 'book',
    title: userNote ? sanitizePlainText(userNote, 110) : 'Registro de Leitura',
    basicSummary:
      'Leitura registrada a partir da foto enviada. O hábito de ler organiza a atenção em uma linha contínua e favorece a clareza mental.',
    opinionsAndReflections:
      'Reservar alguns minutos para leitura desacelera o ritmo acelerado dos pensamentos, diminui a ruminação noturna e fortalece o autoconhecimento.',
    minimalistInsight: toMinimalNodeDescription(
      'Leitura registrada desacelerando a mente e reduzindo a ruminação.',
      14
    ),
  };
}

function extractJsonBlock(rawText: string): Record<string, unknown> | null {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export class VisionService {
  constructor(private readonly prisma: PrismaClient) {}

  private async callGeminiVision(
    mode: VisionMode,
    cleanBase64: string,
    mimeType: string,
    userNote?: string
  ): Promise<Record<string, unknown> | null> {
    if (!env.GEMINI_API_KEY) {
      return null;
    }

    const prompt =
      mode === 'workout'
        ? [
            'Você é um especialista em educação física, biomecânica e saúde mental do aplicativo Respira.',
            'Analise a imagem enviada (ficha de treino, aparelho de academia ou lista de exercícios).',
            userNote ? `Observação opcional do usuário: "${sanitizePlainText(userNote, 180)}".` : '',
            'Responda APENAS com um JSON válido no formato exato:',
            '{',
            '  "title": "nome curto do treino identificado",',
            '  "exercises": ["exercício 1", "exercício 2"],',
            '  "primaryMuscles": ["chaves entre: chest, back, shoulders, biceps, triceps, core, quadriceps, hamstrings, glutes, calves, cardio"],',
            '  "secondaryMuscles": ["chaves auxiliares da mesma lista acima"],',
            '  "purpose": "para que serve esse treino na prática (benefícios físicos e funcionais)",',
            '  "anxietyBenefit": "como esse treino específico ajuda a reduzir ansiedade, tensão muscular e sobrecarga mental",',
            '  "estimatedCaloriesRange": "faixa realista ex: 250 a 380 kcal (estimativa média para 45–60 min; varia conforme intensidade e perfil individual)",',
            '  "minimalistInsight": "resumo curto de no máximo 14 palavras em português"',
            '}',
          ]
            .filter(Boolean)
            .join('\n')
        : [
            'Você é um especialista literário e de bem-estar emocional do aplicativo Respira.',
            'Analise a foto do livro enviada (capa, contracapa ou trecho de página).',
            userNote ? `Observação opcional do usuário: "${sanitizePlainText(userNote, 180)}".` : '',
            'Responda APENAS com um JSON válido no formato exato:',
            '{',
            '  "title": "título e autor do livro identificados (ou tema principal da página)",',
            '  "basicSummary": "resumo básico e claro do livro ou da ideia principal do trecho em português",',
            '  "opinionsAndReflections": "reflexões e opiniões equilibradas sobre os pontos fortes da leitura e como ela ajuda a acalmar a mente e reduzir ruminação",',
            '  "minimalistInsight": "resumo curto de no máximo 14 palavras em português"',
            '}',
          ]
            .filter(Boolean)
            .join('\n');

    const model = env.GEMINI_MODEL || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 18_000);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                { text: prompt },
                {
                  inline_data: {
                    mime_type: mimeType,
                    data: cleanBase64,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.25,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (!response.ok) {
        return null;
      }

      const json = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      if (!rawText) return null;
      return extractJsonBlock(rawText);
    } catch {
      return null;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  private normalizeWorkoutPayload(
    raw: Record<string, unknown>,
    userNote?: string
  ): WorkoutVisionAnalysis {
    const fallback = buildFallbackWorkout(userNote);
    const title =
      typeof raw.title === 'string' && raw.title.trim()
        ? sanitizePlainText(raw.title, 120)
        : fallback.title;

    const exercises = Array.isArray(raw.exercises)
      ? raw.exercises
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .map((item) => sanitizePlainText(item, 100))
          .slice(0, 12)
      : fallback.exercises;

    let primaryMuscles = normalizeMuscleList(raw.primaryMuscles);
    let secondaryMuscles = normalizeMuscleList(raw.secondaryMuscles);
    const rawTarget = normalizeMuscleList(raw.targetMuscles);

    if (primaryMuscles.length === 0 && rawTarget.length > 0) {
      primaryMuscles = rawTarget.slice(0, 3);
      secondaryMuscles = rawTarget.slice(3);
    }
    if (primaryMuscles.length === 0) {
      primaryMuscles = fallback.primaryMuscles;
      secondaryMuscles = fallback.secondaryMuscles;
    }

    secondaryMuscles = secondaryMuscles.filter((m) => !primaryMuscles.includes(m));
    const targetMuscles = Array.from(new Set([...primaryMuscles, ...secondaryMuscles]));

    const purpose =
      typeof raw.purpose === 'string' && raw.purpose.trim()
        ? sanitizePlainText(raw.purpose, 420)
        : fallback.purpose;
    const anxietyBenefit =
      typeof raw.anxietyBenefit === 'string' && raw.anxietyBenefit.trim()
        ? sanitizePlainText(raw.anxietyBenefit, 420)
        : fallback.anxietyBenefit;
    const estimatedCaloriesRange =
      typeof raw.estimatedCaloriesRange === 'string' && raw.estimatedCaloriesRange.trim()
        ? sanitizePlainText(raw.estimatedCaloriesRange, 220)
        : fallback.estimatedCaloriesRange;
    const minimalistInsight = toMinimalNodeDescription(
      typeof raw.minimalistInsight === 'string' && raw.minimalistInsight.trim()
        ? sanitizePlainText(raw.minimalistInsight, 160)
        : fallback.minimalistInsight,
      14
    );

    return {
      mode: 'workout',
      title,
      exercises: exercises.length > 0 ? exercises : fallback.exercises,
      targetMuscles,
      primaryMuscles,
      secondaryMuscles,
      purpose,
      anxietyBenefit,
      estimatedCaloriesRange,
      minimalistInsight,
    };
  }

  private normalizeBookPayload(
    raw: Record<string, unknown>,
    userNote?: string
  ): BookVisionAnalysis {
    const fallback = buildFallbackBook(userNote);
    const title =
      typeof raw.title === 'string' && raw.title.trim()
        ? sanitizePlainText(raw.title, 140)
        : fallback.title;
    const basicSummary =
      typeof raw.basicSummary === 'string' && raw.basicSummary.trim()
        ? sanitizePlainText(raw.basicSummary, 600)
        : fallback.basicSummary;
    const opinionsAndReflections =
      typeof raw.opinionsAndReflections === 'string' && raw.opinionsAndReflections.trim()
        ? sanitizePlainText(raw.opinionsAndReflections, 600)
        : fallback.opinionsAndReflections;
    const minimalistInsight = toMinimalNodeDescription(
      typeof raw.minimalistInsight === 'string' && raw.minimalistInsight.trim()
        ? sanitizePlainText(raw.minimalistInsight, 160)
        : fallback.minimalistInsight,
      14
    );

    return {
      mode: 'book',
      title,
      basicSummary,
      opinionsAndReflections,
      minimalistInsight,
    };
  }

  public async analyzeAndPersist(
    userId: string,
    input: AnalyzeVisionInput
  ): Promise<AnalyzeVisionResult> {
    const strippedBase64 = input.imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '').trim();
    if (strippedBase64.length < 32) {
      throw new AppError('Imagem inválida ou vazia. Tire ou selecione outra foto.', 400);
    }

    const cleanNote = input.userNote ? sanitizePlainText(input.userNote, 200) : undefined;
    const cleanLocation = input.locationName ? sanitizePlainText(input.locationName, 120) : undefined;

    const rawAi = await this.callGeminiVision(
      input.mode,
      strippedBase64,
      input.mimeType,
      cleanNote
    );
    const usedFallback = !rawAi;

    const analysis: VisionAnalysisPayload =
      input.mode === 'workout'
        ? rawAi
          ? this.normalizeWorkoutPayload(rawAi, cleanNote)
          : buildFallbackWorkout(cleanNote)
        : rawAi
          ? this.normalizeBookPayload(rawAi, cleanNote)
          : buildFallbackBook(cleanNote);

    const now =
      input.recordedAt && !Number.isNaN(new Date(input.recordedAt).getTime())
        ? new Date(input.recordedAt)
        : new Date();
    const todayKey = getLocalDateKey(now);

    const fullDetails =
      analysis.mode === 'workout'
        ? [
            `Treino: ${analysis.title}`,
            `Exercícios: ${analysis.exercises.join(', ')}`,
            `Músculos principais: ${analysis.primaryMuscles
              .map((m) => MUSCLE_PT_LABELS[m])
              .join(', ')}`,
            ...(analysis.secondaryMuscles.length > 0
              ? [
                  `Músculos auxiliares: ${analysis.secondaryMuscles
                    .map((m) => MUSCLE_PT_LABELS[m])
                    .join(', ')}`,
                ]
              : []),
            `Para que serve: ${analysis.purpose}`,
            `Benefício na ansiedade: ${analysis.anxietyBenefit}`,
            `Calorias estimadas: ${analysis.estimatedCaloriesRange}`,
          ].join('\n')
        : [
            `Livro: ${analysis.title}`,
            `Resumo básico: ${analysis.basicSummary}`,
            `Reflexões e bem-estar: ${analysis.opinionsAndReflections}`,
          ].join('\n');

    const nodeMetadata: Record<string, unknown> = {
      status: 'confirmed',
      source: analysis.mode === 'workout' ? 'vision_workout' : 'vision_book',
      confirmedAt: now.toISOString(),
      confirmedBy: 'photo_vision',
      dateKey: todayKey,
      minimalDescription: analysis.minimalistInsight,
      practicalInsight:
        analysis.mode === 'workout' ? analysis.anxietyBenefit : analysis.opinionsAndReflections,
      fullDetails,
      dominantEmotion: analysis.mode === 'workout' ? 'disposição' : 'serenidade',
      visionAnalysis: analysis,
      ...(cleanLocation
        ? {
            location: {
              name: cleanLocation,
              confirmedBy: 'manual',
            },
          }
        : {}),
    };

    const previousLatest = await this.prisma.neuralNode.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    let neuralNode: NeuralNode;

    if (input.nodeId) {
      const existing = await this.prisma.neuralNode.findFirst({
        where: { id: input.nodeId, userId },
      });
      if (!existing) {
        throw new AppError('Atividade selecionada não encontrada para este usuário.', 404);
      }
      const prevMeta =
        existing.metadata && typeof existing.metadata === 'object'
          ? (existing.metadata as Record<string, unknown>)
          : {};
      neuralNode = await this.prisma.neuralNode.update({
        where: { id: existing.id },
        data: {
          label: analysis.title.slice(0, 160),
          description: analysis.minimalistInsight.slice(0, 500),
          intensity: 9,
          metadata: {
            ...prevMeta,
            ...nodeMetadata,
          } as Prisma.InputJsonValue,
        },
      });
    } else {
      neuralNode = await this.prisma.neuralNode.create({
        data: {
          userId,
          type: 'HABIT',
          label: analysis.title.slice(0, 160),
          description: analysis.minimalistInsight.slice(0, 500),
          intensity: 9,
          createdAt: now,
          metadata: nodeMetadata as Prisma.InputJsonValue,
        },
      });

      if (previousLatest && previousLatest.id !== neuralNode.id) {
        await this.prisma.neuralEdge.upsert({
          where: {
            userId_sourceNodeId_targetNodeId_relationType: {
              userId,
              sourceNodeId: previousLatest.id,
              targetNodeId: neuralNode.id,
              relationType: 'CORRELATED_WITH',
            },
          },
          create: {
            userId,
            sourceNodeId: previousLatest.id,
            targetNodeId: neuralNode.id,
            relationType: 'CORRELATED_WITH',
            weight: 1.3,
          },
          update: {
            weight: { increment: 0.4 },
          },
        });
      }
    }

    // Confirma automaticamente rotina vinculada (Academia/Exercício ou Leitura) se pendente hoje
    let confirmedRoutine: { id: string; titulo: string } | null = null;
    try {
      const targetCategory = analysis.mode === 'workout' ? 'exercicio' : 'leitura';
      const candidateRoutine = input.routineId
        ? await this.prisma.routine.findFirst({
            where: { id: input.routineId, userId },
            include: {
              confirmations: {
                where: { dataReferencia: todayKey, status: 'CONFIRMED' },
                take: 1,
              },
            },
          })
        : await this.prisma.routine.findFirst({
            where: {
              userId,
              ativa: true,
              OR: [
                { categoria: targetCategory },
                ...(analysis.mode === 'workout'
                  ? [{ titulo: { contains: 'academia', mode: 'insensitive' as const } }]
                  : [{ titulo: { contains: 'leitura', mode: 'insensitive' as const } }]),
              ],
            },
            include: {
              confirmations: {
                where: { dataReferencia: todayKey, status: 'CONFIRMED' },
                take: 1,
              },
            },
          });

      if (candidateRoutine && candidateRoutine.confirmations.length === 0) {
        await this.prisma.routineConfirmation.create({
          data: {
            routineId: candidateRoutine.id,
            userId,
            status: 'CONFIRMED',
            dataReferencia: todayKey,
            confirmadoEm: now,
            nota: sanitizePlainText(
              `Confirmada automaticamente via foto: ${analysis.title}`,
              240
            ),
          },
        });
        confirmedRoutine = {
          id: candidateRoutine.id,
          titulo: candidateRoutine.titulo,
        };
      }
    } catch {
      // Não bloqueia o retorno se não houver rotina pendente
    }

    return {
      analysis,
      usedFallback,
      neuralNode,
      confirmedRoutine,
    };
  }
}
