import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NeuralNetwork3D } from '../components/neural/NeuralNetwork3D';
import { RoutineSchedulerCard } from '../components/routine/RoutineSchedulerCard';
import { MuscleBodyMap } from '../components/vision/MuscleBodyMap';
import { PhotoAnalyzerModal } from '../components/vision/PhotoAnalyzerModal';
import { api } from '../services/api';
import {
  extractVisionPdfRecords,
  generateAndDownloadChatReportPdf,
} from '../services/pdfReportGenerator';
import type { NeuralGraphResponse, RoutineItem } from '../types';

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function buildWorkoutGraph(): NeuralGraphResponse {
  const now = new Date().toISOString();
  return {
    nodes: [
      {
        id: 'node-workout-1',
        userId: 'u-1',
        type: 'HABIT',
        label: 'Treino A — Peito e Tríceps',
        description: 'Treino de força fortalecendo corpo e reduzindo ansiedade.',
        intensity: 9,
        metadata: {
          status: 'confirmed',
          source: 'vision_workout',
          visionAnalysis: {
            mode: 'workout',
            title: 'Treino A — Peito e Tríceps',
            exercises: ['Supino reto', 'Tríceps corda'],
            targetMuscles: ['chest', 'triceps', 'shoulders'],
            primaryMuscles: ['chest', 'triceps'],
            secondaryMuscles: ['shoulders'],
            purpose: 'Fortalecimento de empurrar e estabilidade dos ombros.',
            anxietyBenefit: 'Libera endorfinas e descarrega tensão acumulada no peito.',
            estimatedCaloriesRange: '280 a 390 kcal (estimativa média para 50 min)',
            minimalistInsight: 'Treino concluído liberando tensão e fortalecendo foco.',
          },
        },
        createdAt: now,
      },
    ],
    edges: [],
    links: [],
    meta: {
      totalNodes: 1,
      totalEdges: 0,
      countsByType: { HABIT: 1, TRIGGER: 0, CRISIS: 0, SOLUTION: 0, MOOD_CHECK: 0 },
      firstNodeAt: now,
      lastNodeAt: now,
    },
  };
}

describe('Rotinas (Diária/Semanal/Mensal + Edição), Visão Multimodal (Treino/Livro), Mapa Muscular e PDF', () => {
  it('permite criar e alterar rotinas diárias, semanais e mensais', async () => {
    const user = userEvent.setup();
    const existingRoutine: RoutineItem = {
      id: 'rot-1',
      titulo: 'Academia matinal',
      categoria: 'exercicio',
      frequencia: 'weekly',
      horario: '07:30',
      janelaMinutos: 30,
      diasSemana: [1, 3, 5],
      diasMes: [],
      ativa: true,
      lembrarAte: null,
      criadoEm: new Date().toISOString(),
      todayConfirmation: null,
      isDueNow: false,
    };

    vi.spyOn(api, 'getRoutineItems').mockResolvedValue({
      routines: [existingRoutine],
      dueRoutines: [],
    });
    const createSpy = vi.spyOn(api, 'createRoutineItem').mockResolvedValue({
      routine: {
        ...existingRoutine,
        id: 'rot-2',
        titulo: 'Revisão mensal de metas',
        frequencia: 'monthly',
        diasMes: [1, 15],
      },
    });
    const updateSpy = vi.spyOn(api, 'updateRoutineItem').mockResolvedValue({
      routine: {
        ...existingRoutine,
        titulo: 'Academia diária leve',
        frequencia: 'daily',
      },
    });

    render(<RoutineSchedulerCard />);
    expect(await screen.findByText('Academia matinal')).toBeInTheDocument();
    expect(screen.getByText(/Semanal \(Seg, Qua, Sex\)/i)).toBeInTheDocument();

    // Criar rotina mensal
    await user.click(screen.getByRole('button', { name: /Nova rotina/i }));
    await user.type(screen.getByLabelText('Título da rotina'), 'Revisão mensal de metas');
    await user.click(screen.getByRole('button', { name: 'Mensal' }));
    await user.click(screen.getByRole('button', { name: 'Dia 15' }));
    await user.click(screen.getByRole('button', { name: /Salvar rotina/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          titulo: 'Revisão mensal de metas',
          frequencia: 'monthly',
          diasMes: [1, 15],
        })
      );
    });

    // Editar rotina existente para diária
    await user.click(screen.getByRole('button', { name: /Editar rotina Academia matinal/i }));
    const titleInput = screen.getByLabelText('Título da rotina');
    await user.clear(titleInput);
    await user.type(titleInput, 'Academia diária leve');
    await user.click(screen.getByRole('button', { name: 'Diária' }));
    await user.click(screen.getByRole('button', { name: /Salvar alterações/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        'rot-1',
        expect.objectContaining({
          titulo: 'Academia diária leve',
          frequencia: 'daily',
        })
      );
    });
  });

  it('pinta corretamente músculos principais e auxiliares no <MuscleBodyMap />', () => {
    const { container } = render(
      <MuscleBodyMap
        primaryMuscles={['chest', 'triceps']}
        secondaryMuscles={['shoulders', 'core']}
      />
    );

    const chestGroup = container.querySelector('[data-muscle="chest"]');
    const shouldersGroup = container.querySelector('[data-muscle="shoulders"]');
    const calvesGroup = container.querySelector('[data-muscle="calves"]');

    expect(chestGroup).toHaveAttribute('data-intensity', 'primary');
    expect(shouldersGroup).toHaveAttribute('data-intensity', 'secondary');
    expect(calvesGroup).toHaveAttribute('data-intensity', 'inactive');
    expect(screen.getByText('Peitoral')).toBeInTheDocument();
    expect(screen.getByText('Tríceps')).toBeInTheDocument();
    expect(screen.getByText('Ombros')).toBeInTheDocument();
  });

  it('analisa foto de treino e foto de livro no PhotoAnalyzerModal exibindo mapa muscular e resumo', async () => {
    const user = userEvent.setup();
    const analyzeSpy = vi
      .spyOn(api, 'analyzeVisionPhoto')
      .mockResolvedValueOnce({
        analysis: {
          mode: 'workout',
          title: 'Treino de Pernas e Glúteos',
          exercises: ['Agachamento livre', 'Leg press'],
          targetMuscles: ['quadriceps', 'glutes', 'hamstrings'],
          primaryMuscles: ['quadriceps', 'glutes'],
          secondaryMuscles: ['hamstrings'],
          purpose: 'Força de membros inferiores e estabilidade postural.',
          anxietyBenefit: 'Reduz cortisol e promove sensação de aterramento físico.',
          estimatedCaloriesRange: '300 a 420 kcal (estimativa média para 50 min)',
          minimalistInsight: 'Treino de pernas concluído fortalecendo equilíbrio emocional.',
        },
        usedFallback: false,
        neuralNode: buildWorkoutGraph().nodes[0],
        confirmedRoutine: { id: 'rot-1', titulo: 'Academia matinal' },
      })
      .mockResolvedValueOnce({
        analysis: {
          mode: 'book',
          title: 'Hábitos Atômicos — James Clear',
          basicSummary: 'Explica como pequenas mudanças diárias constroem grandes resultados.',
          opinionsAndReflections:
            'Leitura leve e prática que reduz a autocobrança e acalma a ruminação.',
          minimalistInsight: 'Leitura prática fortalecendo consistência sem sobrecarga.',
        },
        usedFallback: false,
        neuralNode: buildWorkoutGraph().nodes[0],
        confirmedRoutine: null,
      });

    const { rerender } = render(
      <PhotoAnalyzerModal isOpen={true} initialMode="workout" onClose={vi.fn()} />
    );

    const file = new File(['fake-image-content-123456789012345678901234567890'], 'treino.jpg', {
      type: 'image/jpeg',
    });
    const galleryInput = screen.getByLabelText('Escolher foto da galeria');
    await user.upload(galleryInput, file);

    await user.click(
      await screen.findByRole('button', { name: /Analisar Treino e Pintar Mapa Muscular/i })
    );

    expect(await screen.findByTestId('muscle-body-map')).toBeInTheDocument();
    expect(screen.getByText(/Treino de Pernas e Glúteos/i)).toBeInTheDocument();
    expect(screen.getByText(/Rotina confirmada: Academia matinal/i)).toBeInTheDocument();

    // Testa modo Livro
    rerender(<PhotoAnalyzerModal isOpen={true} initialMode="book" onClose={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: /Leitura \(Livro\)/i }));
    await user.upload(screen.getByLabelText('Escolher foto da galeria'), file);
    await user.click(
      await screen.findByRole('button', { name: /Analisar Livro e Salvar na Rede Neural/i })
    );

    expect(await screen.findByText(/Hábitos Atômicos — James Clear/i)).toBeInTheDocument();
    expect(screen.getByText(/pequenas mudanças diárias/i)).toBeInTheDocument();
    expect(analyzeSpy).toHaveBeenCalledTimes(2);
  });

  it('oferece anexar foto de treino/exercícios tanto na Rede Neural 2D quanto na 3D e inclui registros no PDF', async () => {
    const user = userEvent.setup();
    const graph = buildWorkoutGraph();

    // 1. Visualização 2D (list)
    const { unmount } = render(
      <MemoryRouter>
        <NeuralNetwork3D initialData={graph} initialViewMode="list" />
      </MemoryRouter>
    );
    expect(screen.getByTestId('neural-attach-photo-btn')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Treino A — Peito e Tríceps/i }));
    expect(screen.getAllByTestId('muscle-body-map').length).toBeGreaterThan(0);
    expect(
      screen.getAllByRole('button', { name: /Anexar Foto do Treino \/ Leitura/i }).length
    ).toBeGreaterThan(0);
    unmount();

    // 2. Visualização 3D
    render(
      <MemoryRouter>
        <NeuralNetwork3D initialData={graph} initialViewMode="3d" />
      </MemoryRouter>
    );
    expect(screen.getByTestId('neural-attach-photo-btn')).toBeInTheDocument();
    await user.click(screen.getByTestId('neural-attach-photo-btn'));
    expect(screen.getByTestId('photo-analyzer-modal')).toBeInTheDocument();

    // 3. Inclusão no Relatório PDF
    const visionRecords = extractVisionPdfRecords(graph.nodes);
    expect(visionRecords.workoutPhotoRecords.length).toBe(1);
    expect(visionRecords.workoutPhotoRecords[0].muscles).toContain('Peitoral');

    const fileName = generateAndDownloadChatReportPdf(
      {
        generatedAt: new Date().toISOString(),
        userName: 'Mariana',
        friendName: 'Bia',
        totalMessages: 4,
        totalAudioMessages: 0,
        totalCrisisMessages: 0,
        totalPanicActivations: 0,
        topTriggers: [],
        overallConclusion: 'Semana estável com treinos e leituras.',
        disclaimer: 'Apoio emocional complementar.',
        days: [],
      },
      {
        totalNodes: 1,
        totalEdges: 0,
        workoutPhotoRecords: visionRecords.workoutPhotoRecords,
        scheduledRoutines: [
          {
            titulo: 'Academia matinal',
            frequencia: 'weekly',
            horario: '07:30',
            categoria: 'exercicio',
            ativa: true,
          },
        ],
      }
    );
    expect(fileName).toMatch(/\.pdf$/);
  });
});
