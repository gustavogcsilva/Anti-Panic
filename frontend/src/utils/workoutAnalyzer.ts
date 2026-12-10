import type { MuscleGroupId } from '../components/workout/MuscleBodyMap';
import type { NeuralNode } from '../types';

export interface AnalyzedWorkoutSummary {
  title: string;
  exercises: string[];
  muscles: MuscleGroupId[];
  calorieRange: string;
  anxietyBenefit: string;
  photoName?: string;
}

const EXERCISE_RULES: Array<{
  pattern: RegExp;
  label: string;
  muscles: MuscleGroupId[];
}> = [
  { pattern: /supino|crucifixo|peito|peitoral|flex[ãa]o/i, label: 'Supino / Peitoral', muscles: ['peito', 'ombros', 'bracos'] },
  { pattern: /remada|puxada|pulley|costas|barra fixa/i, label: 'Remada / Puxada', muscles: ['costas', 'bracos'] },
  { pattern: /agachamento|leg\s*press|extensora|flexora|perna|gl[úu]teo|stiff/i, label: 'Agachamento / Pernas', muscles: ['pernas', 'abdomen'] },
  { pattern: /ombro|desenvolvimento|eleva[çc][ãa]o lateral/i, label: 'Desenvolvimento / Ombros', muscles: ['ombros', 'bracos'] },
  { pattern: /rosca|b[íi]ceps|tr[íi]ceps|bra[çc]o/i, label: 'Braços (Bíceps/Tríceps)', muscles: ['bracos'] },
  { pattern: /abdom|prancha|core/i, label: 'Core / Prancha', muscles: ['abdomen'] },
  { pattern: /esteira|corrida|bike|bicicleta|caminhada|cardio/i, label: 'Cardio / Caminhada', muscles: ['pernas', 'abdomen'] },
];

export function analyzeWorkoutInput(params: {
  text?: string;
  fileName?: string;
}): AnalyzedWorkoutSummary {
  const combined = `${params.text ?? ''} ${params.fileName ?? ''}`.trim();
  const matchedExercises: string[] = [];
  const muscleSet = new Set<MuscleGroupId>();

  for (const rule of EXERCISE_RULES) {
    if (rule.pattern.test(combined)) {
      matchedExercises.push(rule.label);
      for (const m of rule.muscles) {
        muscleSet.add(m);
      }
    }
  }

  // Fallback equilibrado para fotos de ficha sem descrição textual detalhada
  if (matchedExercises.length === 0) {
    matchedExercises.push('Supino Reto', 'Remada Curvada', 'Agachamento Livre');
    muscleSet.add('peito');
    muscleSet.add('costas');
    muscleSet.add('pernas');
    muscleSet.add('abdomen');
  }

  const count = matchedExercises.length;
  const minKcal = 180 + count * 45;
  const maxKcal = minKcal + 110;

  return {
    title: params.text?.trim()
      ? `Treino: ${params.text.trim().slice(0, 80)}`
      : params.fileName
        ? `Treino anexado (${params.fileName.replace(/\.[^.]+$/, '').slice(0, 40)})`
        : 'Treino da Academia',
    exercises: matchedExercises,
    muscles: Array.from(muscleSet),
    calorieRange: `${minKcal} – ${maxKcal} kcal`,
    anxietyBenefit:
      'Libera endorfina e serotonina, reduz cortisol acumulado e ajuda a estabilizar a respiração e o sono.',
    ...(params.fileName ? { photoName: params.fileName } : {}),
  };
}

/**
 * Identifica se um nó da Rede Neural pertence à categoria de Treinos da Academia.
 */
export function isGymWorkoutNode(node: NeuralNode): boolean {
  const meta = (node.metadata ?? {}) as Record<string, unknown>;
  if (meta.category === 'gym_workout' || Boolean(meta.workout)) {
    return true;
  }
  const loc = meta.location as Record<string, unknown> | undefined;
  const locName = typeof loc?.name === 'string' ? loc.name : '';
  const text = `${node.label} ${node.description ?? ''} ${locName}`;
  return /academia|treino|muscula[çc][ãa]o|supino|remada|agachamento|leg\s*press|esteira|funcional|pilates|crossfit/i.test(
    text
  );
}
