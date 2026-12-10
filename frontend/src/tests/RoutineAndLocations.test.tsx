import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocationCheckinOverlay } from '../components/location/LocationCheckinOverlay';
import { SavedLocationsEditor } from '../components/location/SavedLocationsEditor';
import { RoutineSummaryPanel } from '../components/routine/RoutineSummaryPanel';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { LocationCheckinProvider } from '../contexts/LocationCheckinContext';
import { AUTH_TOKEN_STORAGE_KEY, api } from '../services/api';
import {
  evaluateRetroactiveVisits,
  saveGpsCheckpoint,
} from '../services/locationCheckpoints';
import type { RoutineSummaryResponse, SavedLocation } from '../types';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function buildSampleSummary(): RoutineSummaryResponse {
  return {
    periodDays: 7,
    generatedAt: new Date().toISOString(),
    baseLocations: {
      residencia: {
        id: 'loc-residencia',
        category: 'RESIDENCIA',
        name: 'Minha Residência',
        latitude: -23.541,
        longitude: -46.642,
        radiusMeters: 150,
      },
      trabalho: {
        id: 'loc-trabalho',
        category: 'TRABALHO',
        name: 'Escritório Central',
        latitude: -23.562,
        longitude: -46.655,
        radiusMeters: 150,
      },
      outros: [],
    },
    presenceState: {
      lastZone: 'RESIDENCIA',
      leftHomeAt: null,
      lastExternalLabel: 'Restaurante com amigos',
      lastExternalCoords: '-23.59°, -46.68°',
      lastArrivalHomeAt: new Date().toISOString(),
      lastProactiveWhatsappAt: new Date().toISOString(),
      pendingCheckinScheduledFor: new Date().toISOString(),
      lastProactiveMessagePreview: 'Chegou bem?',
    },
    externalOutings: [
      {
        id: 'out-1',
        label: 'Retorno à Residência após Restaurante com amigos',
        originLabel: 'Restaurante com amigos',
        locationName: 'Minha Residência',
        approxCoords: '-23.54°, -46.64°',
        createdAt: new Date().toISOString(),
      },
    ],
    whatsappCheckins: [
      {
        id: 'wa-1',
        label: 'Retorno à Residência após Restaurante com amigos',
        description: 'Check-in proativo no WhatsApp agendado.',
        createdAt: new Date().toISOString(),
        source: 'whatsapp_post_arrival',
      },
    ],
    counts: {
      habits: 3,
      triggers: 1,
      crises: 0,
      solutions: 2,
      moodChecks: 2,
      externalOutings: 1,
      whatsappCheckins: 1,
    },
    highlights: {
      habits: [{ id: 'h1', label: 'Caminhada Matinal', intensity: 8, locationName: 'Academia' }],
      triggers: [{ id: 't1', label: 'Estresse no Trabalho', intensity: 6 }],
      solutions: [{ id: 's1', label: 'Respiração 4-7-8', intensity: 9 }],
    },
    recommendations: [
      'Nos dias em que você realiza Caminhada Matinal, a probabilidade de picos de ansiedade à noite cai em 67%.',
    ],
    predictiveMetrics: {
      aiPredictiveStatus: 'ACTIVE',
      whatsappProactiveStatus: 'CONNECTED',
      topHabitLabel: 'Caminhada Matinal',
      crisisReductionPercent: 67,
      headlineInsight:
        'Nos dias em que você realiza Caminhada Matinal, a probabilidade de picos de ansiedade à noite cai em 67%.',
      confirmedCount: 5,
      pendingCount: 1,
      byNodeId: {},
    },
  };
}

describe('SavedLocationsEditor & RoutineSummaryPanel', () => {
  it('permite cadastrar e editar Residência e Trabalho com validação de coordenadas', async () => {
    const user = userEvent.setup();
    let locations: SavedLocation[] = [];
    const onChangeLocations = vi.fn((next: SavedLocation[]) => {
      locations = next;
    });

    const { rerender } = render(
      <SavedLocationsEditor
        locationPermissionEnabled={true}
        onTogglePermission={vi.fn()}
        savedLocations={locations}
        onChangeLocations={onChangeLocations}
      />
    );

    // Salva Residência
    await user.type(screen.getByLabelText('Latitude'), '-23.541');
    await user.type(screen.getByLabelText('Longitude'), '-46.642');
    await user.click(screen.getByRole('button', { name: /Salvar Residência/i }));

    expect(onChangeLocations).toHaveBeenCalledTimes(1);
    expect(locations[0].category).toBe('RESIDENCIA');

    // Rerender com Residência salva e cadastra Trabalho
    rerender(
      <SavedLocationsEditor
        locationPermissionEnabled={true}
        onTogglePermission={vi.fn()}
        savedLocations={locations}
        onChangeLocations={onChangeLocations}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Trabalho' }));
    await user.clear(screen.getByLabelText('Latitude'));
    await user.clear(screen.getByLabelText('Longitude'));
    await user.type(screen.getByLabelText('Latitude'), '-23.562');
    await user.type(screen.getByLabelText('Longitude'), '-46.655');
    await user.click(screen.getByRole('button', { name: /Salvar Trabalho/i }));

    expect(onChangeLocations).toHaveBeenCalledTimes(2);
    expect(locations.some((l) => l.category === 'RESIDENCIA')).toBe(true);
    expect(locations.some((l) => l.category === 'TRABALHO')).toBe(true);
  });

  it('exibe Resumo Total da Rotina com Residência, Trabalho, saídas externas e envia resposta pós-chegada (protegido contra XSS)', async () => {
    const user = userEvent.setup();
    const summary = buildSampleSummary();
    summary.externalOutings[0].originLabel = '<script>alert(1)</script>Restaurante Seguro';

    const checkinSpy = vi.spyOn(api, 'submitLocationCheckin').mockResolvedValue({
      analyzedMessagesCount: 2,
      usedFallback: false,
      promptInjectionDetected: false,
      sessionSummary: 'Chegou bem e registrou a saída na Rede Neural.',
      criticalRisk: false,
      criticalAlert: null,
      createdNodes: [],
      upsertedEdges: [],
      focusedNodeId: 'node-checkin-1',
      locationName: 'Restaurante Seguro',
      locationCategory: 'OUTRO',
      predominantEmotion: 'alívio',
      tags: ['outro', 'restaurante seguro'],
      attentionLevel: 'LOW',
    });
    vi.spyOn(api, 'getRoutineSummary').mockResolvedValue(summary);

    const { container } = render(
      <MemoryRouter>
        <RoutineSummaryPanel initialSummary={summary} />
      </MemoryRouter>
    );

    expect(screen.getByText('Minha Residência')).toBeInTheDocument();
    expect(screen.getByText('Escritório Central')).toBeInTheDocument();
    expect(screen.getByText('Na Residência')).toBeInTheDocument();
    expect(container.querySelectorAll('script').length).toBe(0);

    await user.type(
      screen.getByPlaceholderText(/Como você chegou e como foi esse momento/i),
      'Cheguei bem em casa depois do jantar!'
    );
    await user.click(
      screen.getByRole('button', { name: /Registrar e Atualizar Rede Neural/i })
    );

    await waitFor(() => {
      expect(checkinSpy).toHaveBeenCalledTimes(1);
    });
    expect(
      screen.getByText(/Chegou bem e registrou a saída na Rede Neural/i)
    ).toBeInTheDocument();
  });

  it('abre o Popup Contextual In-App ao detectar local e registra relato na Rede Neural 3D', async () => {
    const user = userEvent.setup();
    localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'fake-jwt-token');
    vi.spyOn(api, 'me').mockResolvedValue({
      user: {
        id: 'u-1',
        nome: 'Mariana',
        email: 'mariana@test.com',
        dataNascimento: '1998-05-10',
        hasPreferences: true,
        onboardingCompleted: true,
        preferences: null,
        profile: {
          id: 'p-1',
          userId: 'u-1',
          hobbiesAndInterests: [],
          currentMoment: [],
          currentMomentNote: null,
          scheduledActivities: [],
          locationPermissionEnabled: true,
          savedLocations: [
            {
              id: 'loc-home',
              category: 'RESIDENCIA',
              name: 'Minha Residência',
              latitude: -23.541,
              longitude: -46.642,
              radiusMeters: 150,
            },
          ],
          onboardingCompleted: true,
          criadoEm: new Date().toISOString(),
          atualizadoEm: new Date().toISOString(),
        },
      },
    });
    vi.spyOn(api, 'syncNeuralProgress').mockResolvedValue({
      dateKey: '2026-12-08',
      activatedNodes: [],
      createdAlertNodes: [],
      upsertedEdges: [],
      predictiveMetrics: buildSampleSummary().predictiveMetrics,
    });
    vi.spyOn(api, 'sendLocationPing').mockResolvedValue({
      matchedLocations: [],
      homeTransition: null,
      inAppPrompt: {
        id: 'prompt-1',
        locationKey: 'poi_visit:restaurante_bela_vista',
        triggerType: 'POI_VISIT',
        locationName: 'Restaurante Bela Vista',
        locationCategory: 'RESTAURANTE',
        addressLabel: 'Rua Augusta, São Paulo',
        title: 'Passagem por Restaurante Bela Vista',
        question: 'Vi que você estava em Restaurante Bela Vista. Quer me contar como foi?',
        latitude: -23.555,
        longitude: -46.662,
        detectedAt: new Date().toISOString(),
      },
      createdNodes: [],
      upsertedEdges: [],
    });
    const submitSpy = vi.spyOn(api, 'submitLocationCheckin').mockResolvedValue({
      analyzedMessagesCount: 2,
      usedFallback: false,
      promptInjectionDetected: false,
      sessionSummary: 'Almoço agradável no Restaurante Bela Vista.',
      criticalRisk: false,
      criticalAlert: null,
      createdNodes: [],
      upsertedEdges: [],
      focusedNodeId: 'node-poi-123',
      locationName: 'Restaurante Bela Vista',
      locationCategory: 'RESTAURANTE',
      predominantEmotion: 'alegria',
      tags: ['restaurante', 'restaurante bela vista'],
      attentionLevel: 'LOW',
    });

    function AuthReadyProbe() {
      const { isAuthenticated, user } = useAuth();
      return isAuthenticated && user?.profile?.locationPermissionEnabled ? (
        <span data-testid="auth-ready">ready</span>
      ) : null;
    }

    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider>
          <LocationCheckinProvider>
            <AuthReadyProbe />
            <LocationCheckinOverlay />
          </LocationCheckinProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    // Aguarda AuthProvider carregar o perfil autenticado com permissão de GPS ativa
    await screen.findByTestId('auth-ready');

    window.dispatchEvent(
      new CustomEvent('respira:simulate-location', {
        detail: {
          latitude: -23.555,
          longitude: -46.662,
          placeHint: 'Restaurante Bela Vista',
          placeCategory: 'RESTAURANTE',
        },
      })
    );

    // Verifica popup contextual aberto com a pergunta personalizada
    expect(
      await screen.findByText(/Vi que você estava em Restaurante Bela Vista/i)
    ).toBeInTheDocument();

    const textarea = screen.getByLabelText(/Como foi esse momento/i);
    await user.type(textarea, 'O almoço foi super tranquilo e me fez bem!');
    await user.click(
      screen.getByRole('button', { name: /Registrar e Atualizar Rede Neural/i })
    );

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledTimes(1);
    });
    expect(submitSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        locationName: 'Restaurante Bela Vista',
        locationCategory: 'RESTAURANTE',
        text: 'O almoço foi super tranquilo e me fez bem!',
      })
    );

    localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  });

  it('exibe dicas práticas de leitura e academia periódica, alterna status de hábito e detecta passagem retroativa pela Academia ao abrir o app', async () => {
    const user = userEvent.setup();
    localStorage.clear();

    const summary = buildSampleSummary();
    summary.highlights.habits = [
      {
        id: 'habit-gym-1',
        label: 'Academia',
        intensity: 6,
        locationName: 'Smart Fit Centro',
        status: 'pending',
      },
    ];

    const statusSpy = vi.spyOn(api, 'updateNodeStatus').mockResolvedValue({
      node: {
        id: 'habit-gym-1',
        userId: 'u-1',
        type: 'HABIT',
        label: 'Academia',
        description: null,
        intensity: 8,
        metadata: { status: 'confirmed' },
        createdAt: new Date().toISOString(),
      },
      predictiveMetrics: summary.predictiveMetrics,
    });

    render(
      <MemoryRouter>
        <RoutineSummaryPanel initialSummary={summary} />
      </MemoryRouter>
    );

    // Dicas práticas de Leitura e Academia Periódica visíveis
    expect(screen.getByText(/Em que o hábito da leitura ajuda/i)).toBeInTheDocument();
    expect(screen.getByText(/Em que a academia periódica ajuda/i)).toBeInTheDocument();
    expect(screen.getByText(/Liberação de endorfinas/i)).toBeInTheDocument();
    expect(screen.getByText(/ruminação mental/i)).toBeInTheDocument();

    // Botão claro "Marcar como feito" -> alterna para "Marcar como não feito"
    const toggleBtn = screen.getByRole('button', { name: /Marcar como feito/i });
    await user.click(toggleBtn);
    await waitFor(() => {
      expect(statusSpy).toHaveBeenCalledWith('habit-gym-1', {
        status: 'confirmed',
        confirmedBy: 'manual',
      });
    });
    expect(
      await screen.findByRole('button', { name: /Marcar como não feito/i })
    ).toBeInTheDocument();

    // Detecção retroativa ao abrir o app (checkpoint salvo na Academia)
    const gymLocation: SavedLocation = {
      id: 'loc-gym',
      category: 'ACADEMIA',
      name: 'Academia Smart',
      activity: 'Treino na Academia',
      latitude: -23.5505,
      longitude: -46.6333,
      radiusMeters: 200,
    };
    saveGpsCheckpoint({
      latitude: -23.5506,
      longitude: -46.6334,
      accuracy: 20,
      timestamp: new Date(Date.now() - 40 * 60 * 1000).toISOString(),
    });
    const detected = evaluateRetroactiveVisits([gymLocation]);
    expect(detected.length).toBe(1);
    expect(detected[0].locationName).toBe('Academia Smart');
    expect(detected[0].distanceMeters).toBeLessThanOrEqual(200);
  });
});
