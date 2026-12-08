import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SavedLocationsEditor } from '../components/location/SavedLocationsEditor';
import { RoutineSummaryPanel } from '../components/routine/RoutineSummaryPanel';
import { api } from '../services/api';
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

    const replySpy = vi.spyOn(api, 'sendWhatsappReply').mockResolvedValue({
      analyzedMessagesCount: 2,
      usedFallback: false,
      promptInjectionDetected: false,
      sessionSummary: 'Chegou bem e registrou a saída na Rede Neural.',
      criticalRisk: false,
      criticalAlert: null,
      createdNodes: [],
      upsertedEdges: [],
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
      expect(replySpy).toHaveBeenCalledTimes(1);
    });
    expect(
      screen.getByText(/Chegou bem e registrou a saída na Rede Neural/i)
    ).toBeInTheDocument();
  });
});
