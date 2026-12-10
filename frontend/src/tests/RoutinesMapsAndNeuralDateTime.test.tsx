import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AnxietyPreventionPopup } from '../components/anxiety/AnxietyPreventionPopup';
import { BiaFollowUpOverlay } from '../components/chat/BiaFollowUpOverlay';
import { BackendColdStartBanner } from '../components/common/BackendColdStartBanner';
import { SavedLocationsEditor } from '../components/location/SavedLocationsEditor';
import {
  formatNodeDateTime,
  toMinimalDisplayDescription,
} from '../components/neural/neuralGraphUtils';
import { NeuralNetwork3D } from '../components/neural/NeuralNetwork3D';
import { TimelineReviewPanel } from '../components/neural/TimelineReviewPanel';
import { AuthProvider } from '../contexts/AuthContext';
import { ThemeProvider } from '../contexts/ThemeContext';
import { Landing } from '../pages/Landing';
import { Login } from '../pages/Login';
import { Preferences } from '../pages/Preferences';
import {
  buildScopedReportPayload,
  ReportsCenterPanel,
} from '../components/reports/ReportsCenterPanel';
import {
  getSavedAmbientPreset,
  NeuralAmbientAudioEngine,
  saveAmbientPreset,
} from '../services/neuralAmbientAudio';
import {
  resolveWorkoutReferenceIso,
  WorkoutDateSelector,
} from '../components/workout/WorkoutDateSelector';
import { api } from '../services/api';
import {
  clearReverseGeocodeCache,
  reverseGeocodeNearbyPlace,
} from '../services/geolocation';
import { generateAndDownloadChatReportPdf } from '../services/pdfReportGenerator';
import type { NeuralGraphResponse } from '../types';
import { computeAnxietyIndex } from '../utils/anxietyIndex';
import {
  evaluatePendingBiaFollowUp,
  recordBiaVent,
  setBiaFollowUpPreference,
} from '../utils/biaFollowUp';
import {
  buildNativeMapUrl,
  buildNativeRouteMapUrl,
  detectMapPlatform,
  NATIVE_MAPS_LIMITATION_NOTICE,
} from '../utils/nativeMaps';
import { parseRouteExportFile } from '../utils/routeImport';

describe('Mapas Nativos (iOS Apple Maps vs Android/Desktop Google Maps)', () => {
  it('detecta iOS e gera link maps.apple.com com coordenadas e fallback por endereço', () => {
    const iosUa =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15';
    expect(detectMapPlatform(iosUa)).toBe('ios');

    const withCoords = buildNativeMapUrl({
      latitude: -8.0369,
      longitude: -34.9044,
      userAgent: iosUa,
    });
    expect(withCoords.appLabel).toBe('Apple Maps');
    expect(withCoords.url).toBe('https://maps.apple.com/?daddr=-8.0369%2C-34.9044');

    const withQuery = buildNativeMapUrl({
      query: 'Parque da Jaqueira, Recife',
      userAgent: iosUa,
    });
    expect(withQuery.url).toBe(
      'https://maps.apple.com/?q=Parque%20da%20Jaqueira%2C%20Recife'
    );
  });

  it('detecta Android/Desktop e gera link google.com/maps com coordenadas e fallback por busca', () => {
    const androidUa =
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/125.0';
    expect(detectMapPlatform(androidUa)).toBe('android');

    const withCoords = buildNativeMapUrl({
      latitude: -23.5505,
      longitude: -46.6333,
      userAgent: androidUa,
    });
    expect(withCoords.appLabel).toBe('Google Maps');
    expect(withCoords.url).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=-23.5505%2C-46.6333'
    );

    const withQuery = buildNativeMapUrl({
      query: 'Avenida Paulista, São Paulo',
      userAgent: androidUa,
    });
    expect(withQuery.url).toBe(
      'https://www.google.com/maps/search/?api=1&query=Avenida%20Paulista%2C%20S%C3%A3o%20Paulo'
    );
  });
});

describe('Rede Neural 3D: Data/Hora, Descrição Minimalista e Botão de Mapa Nativo', () => {
  it('formata data e hora no padrão pt-BR com separador claro e resume descrições longas', () => {
    const formatted = formatNodeDateTime('2026-12-09T12:02:00.000Z');
    expect(formatted).toMatch(/\d{2}\/\d{2}\/\d{4}\s•\s\d{2}:\d{2}/);

    const longText =
      'Hoje conversei longamente com o assistente virtual sobre sobrecarga de trabalho, prazos acumulados e técnicas de respiração para acalmar a mente antes de dormir.';
    const minimal = toMinimalDisplayDescription(longText, 10);
    expect(minimal.split(' ').length).toBeLessThanOrEqual(11);
    expect(minimal.endsWith('...')).toBe(true);
  });

  it('exibe data/hora, resumo minimalista e botão de abrir mapa nativo ao selecionar nó com localização', () => {
    const mockGraph: NeuralGraphResponse = {
      nodes: [
        {
          id: 'node-loc-1',
          type: 'HABIT',
          label: 'Caminhada no Parque',
          description: 'Caminhada leve concluída no parque perto de casa.',
          intensity: 8,
          createdAt: '2026-12-09T12:02:00.000Z',
          metadata: {
            minimalDescription: 'Caminhada leve concluída com respiração calma.',
            practicalInsight: 'Manter caminhadas regulares reduz a ansiedade.',
            location: {
              name: 'Parque da Jaqueira',
              addressLabel: 'Recife, PE',
              approxCoords: '-8.04°, -34.90°',
              confirmedBy: 'manual',
            },
          },
        },
      ],
      edges: [],
      meta: {
        totalNodes: 1,
        totalEdges: 0,
        lastNodeAt: '2026-12-09T12:02:00.000Z',
      },
    };

    render(
      <MemoryRouter>
        <NeuralNetwork3D
          initialData={mockGraph}
          initialViewMode="list"
          focusNodeId="node-loc-1"
        />
      </MemoryRouter>
    );

    const mapLinks = screen.getAllByTestId('open-native-map-button');
    expect(mapLinks.length).toBeGreaterThan(0);
    expect(mapLinks[0].getAttribute('href')).toContain('maps');
    expect(screen.getAllByText(NATIVE_MAPS_LIMITATION_NOTICE).length).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/Caminhada leve concluída com respiração calma\./i).length
    ).toBeGreaterThan(0);
    expect(screen.getByTestId('sync-now-button')).toBeTruthy();
  });
});

describe('Performance (Cache Espacial Nominatim) e Confirmação da Linha do Tempo', () => {
  it('reutiliza cache espacial do Nominatim para coordenadas dentro de ~65m sem repetir HTTP', async () => {
    clearReverseGeocodeCache();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        name: 'Café Central',
        type: 'cafe',
        category: 'amenity',
        address: { road: 'Rua das Flores', suburb: 'Centro', city: 'Recife' },
      }),
    });
    const originalFetch = globalThis.fetch;
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    try {
      const first = await reverseGeocodeNearbyPlace(-8.0500, -34.9000);
      // ~22 metros de distância -> deve retornar direto do cache sem novo fetch
      const second = await reverseGeocodeNearbyPlace(-8.0502, -34.9000);

      expect(first?.placeName).toBe('Café Central');
      expect(second?.placeName).toBe('Café Central');
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('confirma atividade gatilho individualmente (ex.: Caminhada) sem marcar outras pendentes e permite reabrir', async () => {
    const statusSpy = vi
      .spyOn(api, 'updateNeuralNodeStatus')
      .mockImplementation(async (nodeId, payload) => ({
        node: {
          id: nodeId,
          type: 'TRIGGER',
          label: 'Caminhada',
          description: 'Atividade concluída.',
          intensity: 6,
          createdAt: '2026-12-09T10:00:00.000Z',
          metadata:
            payload.status === 'confirmed'
              ? { status: 'confirmed', confirmedAt: '2026-12-09T16:30:00.000Z' }
              : { status: 'pending' },
        },
      }));
    const onMutated = vi.fn();

    render(
      <TimelineReviewPanel
        defaultExpanded
        nodes={[
          {
            id: 'n-leitura',
            type: 'HABIT',
            label: 'Leitura',
            description: 'Ler 15 min à noite.',
            intensity: 5,
            createdAt: '2026-12-09T12:00:00.000Z',
            metadata: { status: 'pending' },
          },
          {
            id: 'n-caminhada',
            type: 'TRIGGER',
            label: 'Caminhada',
            description: 'Caminhada leve no parque.',
            intensity: 6,
            createdAt: '2026-12-09T10:00:00.000Z',
            metadata: { status: 'pending' },
          },
        ]}
        selectedNodeId={null}
        onSelectNode={vi.fn()}
        onTimelineMutated={onMutated}
      />
    );

    const items = screen.getAllByRole('listitem');
    expect(items[0].textContent).toContain('Caminhada');
    expect(items[1].textContent).toContain('Leitura');

    // Confirma APENAS "Caminhada"
    fireEvent.click(screen.getByTestId('confirm-activity-n-caminhada'));

    await waitFor(() => {
      expect(statusSpy).toHaveBeenCalledWith(
        'n-caminhada',
        expect.objectContaining({ status: 'confirmed' })
      );
      expect(onMutated).toHaveBeenCalled();
      expect(screen.getByTestId('activity-status-n-caminhada').textContent).toBe('Confirmada');
      expect(screen.getByTestId('activity-status-n-leitura').textContent).toBe('Não confirmada');
    });

    // Reabre APENAS "Caminhada"
    fireEvent.click(screen.getByTestId('reopen-activity-n-caminhada'));

    await waitFor(() => {
      expect(statusSpy).toHaveBeenCalledWith('n-caminhada', { status: 'pending' });
      expect(screen.getByTestId('activity-status-n-caminhada').textContent).toBe(
        'Não confirmada'
      );
    });

    statusSpy.mockRestore();
  });

  it('mantém o selo "Linha do tempo confirmada" visível após recarregar (F5) quando metadata.confirmedAt está persistido', () => {
    render(
      <TimelineReviewPanel
        nodes={[
          {
            id: 'n-1',
            type: 'HABIT',
            label: 'Saída de Casa',
            description: 'Saída tranquila.',
            intensity: 6,
            createdAt: '2026-12-09T10:00:00.000Z',
            metadata: {
              status: 'confirmed',
              confirmedAt: '2026-12-09T15:10:00.000Z',
              location: { name: 'Casa', latitude: -8.05, longitude: -34.9 },
            },
          },
          {
            id: 'n-2',
            type: 'MOOD_CHECK',
            label: 'Chegada no Trabalho',
            description: 'Focado.',
            intensity: 5,
            createdAt: '2026-12-09T11:00:00.000Z',
            metadata: {
              status: 'confirmed',
              confirmedAt: '2026-12-09T15:10:00.000Z',
              location: { name: 'Trabalho', latitude: -8.07, longitude: -34.92 },
            },
          },
        ]}
        selectedNodeId={null}
        onSelectNode={vi.fn()}
        onTimelineMutated={vi.fn()}
      />
    );

    expect(screen.getByTestId('timeline-confirmed-badge')).toBeTruthy();
    const routeLink = screen.getByTestId('open-full-route-map-button');
    expect(routeLink.getAttribute('href')).toContain('origin=-8.050000%2C-34.900000');
    expect(routeLink.getAttribute('href')).toContain('destination=-8.070000%2C-34.920000');
  });
});

describe('Landing Page Azul & Rotas com Múltiplos Pontos (Google/Apple Maps + JSON/KML)', () => {
  it('renderiza a Landing Page pública com logo oficial, demo animada, caixa Respiração+PDF e vitrine interativa', () => {
    render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>
    );

    expect(screen.getByTestId('respira-landing-page')).toBeTruthy();
    expect(screen.getByTestId('landing-sticky-navbar')).toBeTruthy();
    expect(screen.getByTestId('landing-nav-home')).toBeTruthy();
    expect(screen.getByTestId('landing-nav-how-it-works')).toBeTruthy();
    expect(screen.getByTestId('live-product-demo')).toBeTruthy();
    expect(screen.getByTestId('problem-highlight-banner')).toBeTruthy();
    expect(screen.getByTestId('breathing-pdf-box')).toBeTruthy();
    expect(screen.getByTestId('interactive-feature-showcase')).toBeTruthy();
    expect(screen.getByTestId('landing-hero-register').getAttribute('href')).toBe('/register');
    expect(screen.getByTestId('landing-hero-login').getAttribute('href')).toBe('/login');
    expect(screen.getByText(/Exercícios de Respiração Guiada/i)).toBeTruthy();
    expect(screen.getByText(/Relatórios em PDF Prontos para Compartilhar/i)).toBeTruthy();

    // Testa interação dinâmica (hover/click) na vitrine e abertura do modal de ampliação
    fireEvent.mouseEnter(screen.getByTestId('showcase-tab-antipanic'));
    expect(screen.getByTestId('showcase-active-panel').textContent).toContain(
      'Botão Antipânico'
    );

    fireEvent.click(screen.getByTestId('showcase-tab-pdf'));
    expect(screen.getByTestId('showcase-active-panel').textContent).toContain(
      'Relatórios em PDF'
    );

    fireEvent.click(screen.getByTestId('showcase-zoom-button'));
    expect(screen.getByTestId('showcase-modal')).toBeTruthy();
  });

  it('gera URL de rota com origem, waypoints e destino no Google Maps (Android) e Apple Maps (iOS)', () => {
    const waypoints = [
      { latitude: -8.05, longitude: -34.9, label: 'Casa' },
      { latitude: -8.06, longitude: -34.91, label: 'Padaria' },
      { latitude: -8.07, longitude: -34.92, label: 'Trabalho' },
    ];

    const androidRoute = buildNativeRouteMapUrl(
      waypoints,
      'Mozilla/5.0 (Linux; Android 14; Pixel 8)'
    );
    expect(androidRoute.appLabel).toBe('Google Maps');
    expect(androidRoute.pointCount).toBe(3);
    expect(androidRoute.url).toContain('https://www.google.com/maps/dir/?api=1');
    expect(androidRoute.url).toContain('origin=-8.050000%2C-34.900000');
    expect(androidRoute.url).toContain('waypoints=-8.060000%2C-34.910000');
    expect(androidRoute.url).toContain('destination=-8.070000%2C-34.920000');

    const iosRoute = buildNativeRouteMapUrl(
      waypoints,
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X)'
    );
    expect(iosRoute.appLabel).toBe('Apple Maps');
    expect(iosRoute.url).toContain('https://maps.apple.com/?saddr=-8.050000%2C-34.900000');
    expect(iosRoute.url).toContain('daddr=-8.060000,-34.910000+to:-8.070000,-34.920000');
  });

  it('faz parsing de arquivos de histórico de rota em JSON (Google Timeline) e KML', () => {
    const jsonSample = JSON.stringify({
      semanticSegments: [
        {
          startTime: '2026-12-09T08:00:00Z',
          visit: {
            topCandidate: {
              semanticType: 'Casa',
              placeLocation: { latLng: '-8.0500°, -34.9000°' },
            },
          },
        },
        {
          startTime: '2026-12-09T09:00:00Z',
          timelinePath: [
            { point: '-8.0700°, -34.9200°', time: '2026-12-09T09:15:00Z' },
          ],
        },
      ],
    });
    const parsedJson = parseRouteExportFile(jsonSample, 'timeline.json');
    expect(parsedJson.format).toBe('json');
    expect(parsedJson.points.length).toBe(2);

    const kmlSample = `<?xml version="1.0" encoding="UTF-8"?>
      <kml><Document>
        <Placemark><name>Parque</name><Point><coordinates>-34.9044,-8.0369,0</coordinates></Point></Placemark>
        <Placemark><name>Escritório</name><Point><coordinates>-34.9200,-8.0700,0</coordinates></Point></Placemark>
      </Document></kml>`;
    const parsedKml = parseRouteExportFile(kmlSample, 'rota.kml');
    expect(parsedKml.format).toBe('kml');
    expect(parsedKml.points.length).toBe(2);
    expect(parsedKml.points[0].label).toBe('Parque');
    expect(parsedKml.points[0].latitude).toBeCloseTo(-8.0369, 4);
  });
});

describe('Consolidação Final: Retorno à Landing, Cruzamento Bia, PDF com Ícone e Popup Preventivo', () => {
  it('exibe botão "Voltar para a Landing Page" na tela de Login', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <Login />
        </AuthProvider>
      </MemoryRouter>
    );

    const backLink = screen.getByTestId('back-to-landing-button');
    expect(backLink.getAttribute('href')).toBe('/');
  });

  it('exibe local exato do check-in e cruzamento com conversas da Bia na Rede Neural 3D', () => {
    const graphWithCrossRef: NeuralGraphResponse = {
      nodes: [
        {
          id: 'loc-work-1',
          type: 'TRIGGER',
          label: 'Chegada no Escritório Central',
          description: 'Dia cheio de reuniões no Escritório Central.',
          intensity: 7,
          createdAt: '2026-12-09T13:00:00.000Z',
          metadata: {
            location: {
              name: 'Escritório Central',
              addressLabel: 'Av. Boa Viagem, 1200 - Recife',
              latitude: -8.1194,
              longitude: -34.8942,
              confirmedBy: 'geofence',
            },
          },
        },
        {
          id: 'bia-conv-1',
          type: 'MOOD_CHECK',
          label: 'Conversa com Bia: Pressão no Escritório Central',
          description: 'Desabafei com a Bia sobre o ritmo no Escritório Central.',
          intensity: 6,
          createdAt: '2026-12-09T14:00:00.000Z',
          metadata: {
            source: 'agent_conversation',
            practicalInsight: 'Pausas de 2 minutos após reuniões reduzem a tensão.',
          },
        },
      ],
      edges: [],
      meta: { totalNodes: 2, totalEdges: 0 },
    };

    render(
      <MemoryRouter>
        <NeuralNetwork3D
          initialData={graphWithCrossRef}
          initialViewMode="list"
          focusNodeId="loc-work-1"
        />
      </MemoryRouter>
    );

    expect(screen.getAllByText(/Local Exato do Check-in/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Av\. Boa Viagem, 1200 - Recife/i).length).toBeGreaterThan(0);
    const crossBoxes = screen.getAllByTestId('bia-cross-reference-box');
    expect(crossBoxes[0].textContent).toContain('Conversa com Bia: Pressão no Escritório Central');
  });

  it('gera PDF completo com ícone oficial do Respira e resumo da Rede Neural 3D', () => {
    const fileName = generateAndDownloadChatReportPdf(
      {
        generatedAt: '2026-12-09T18:00:00.000Z',
        periodLabel: 'Todos os dias registrados',
        userName: 'Maria Teste',
        friendName: 'Bia',
        totalMessages: 8,
        totalAudioMessages: 2,
        totalCrisisMessages: 1,
        totalPanicActivations: 1,
        topTriggers: [
          {
            label: 'Sobrecarga no trabalho',
            occurrences: 2,
            recommendation: 'Fazer pausas curtas de respiração.',
          },
        ],
        practicalSuggestions: {
          filmes: [],
          livros: [],
          musicas: [],
          exercicios: ['Respiração 4-7-8'],
          caminhadas: ['Caminhada leve de 10 min'],
        },
        overallConclusion: 'Evolução positiva com pausas guiadas.',
        disclaimer: 'Relatório de apoio emocional.',
        days: [],
      },
      {
        totalNodes: 6,
        totalEdges: 5,
        confirmedRoutinesCount: 3,
        topLocations: ['Casa', 'Escritório Central'],
        biaCrossHighlights: ['Conversa com Bia sobre sobrecarga'],
        anxietyScore: 55,
        anxietyLevel: 'moderado',
        preventiveInsight: 'Manter pausas de 2 min à tarde.',
      }
    );

    expect(fileName).toBe('relatorio-respira-2026-12-09.pdf');
  });

  it('calcula índice alto de ansiedade e dispara o popup preventivo acolhedor', () => {
    const assessment = computeAnxietyIndex({
      nodes: [
        {
          id: 'cr-1',
          type: 'CRISIS',
          label: 'Pico de ansiedade no trânsito',
          description: 'Coração acelerado e falta de ar.',
          intensity: 9,
          createdAt: new Date().toISOString(),
        },
        {
          id: 'tr-1',
          type: 'TRIGGER',
          label: 'Sobrecarga de prazos',
          description: 'Muita pressão.',
          intensity: 8,
          createdAt: new Date().toISOString(),
        },
      ],
      messages: [
        {
          id: 'm-1',
          remetente: 'USER',
          tipo: 'TEXT',
          conteudoTexto: 'Estou com muita ansiedade, coração acelerado e falta de ar.',
          criseRelacionada: true,
          criadoEm: new Date().toISOString(),
        },
      ],
    });

    expect(assessment.level).toBe('alto');
    expect(assessment.shouldTriggerPopup).toBe(true);

    render(
      <MemoryRouter>
        <AnxietyPreventionPopup forcedAssessment={assessment} />
      </MemoryRouter>
    );

    const popup = screen.getByTestId('anxiety-prevention-popup');
    expect(popup.textContent).toContain('Vamos desacelerar juntos');
    expect(popup.textContent).toContain('Respiração Guiada Rápida');
  });
});

describe('Selo Verde Verificado, Aba Treinos da Academia, Landing Treino GIF, Retorno Bia 2h/3h/Pausa, Keep-Warm e Privacidade', () => {
  it('mantém cor original do nó confirmado, exibe selo verde de verificado e filtra aba Treinos da Academia', () => {
    const graph: NeuralGraphResponse = {
      nodes: [
        {
          id: 'w-gym-1',
          type: 'HABIT',
          label: 'Treino na Academia: Supino e Remada',
          description: 'Treino concluído com calma.',
          intensity: 7,
          createdAt: '2026-12-10T10:00:00.000Z',
          metadata: { status: 'confirmed', category: 'gym_workout' },
        },
        {
          id: 't-work-1',
          type: 'TRIGGER',
          label: 'Reunião tensa no trabalho',
          description: 'Muita pressão.',
          intensity: 7,
          createdAt: '2026-12-10T11:00:00.000Z',
          metadata: { status: 'confirmed' },
        },
      ],
      edges: [],
      meta: { totalNodes: 2, totalEdges: 0 },
    };

    render(
      <MemoryRouter>
        <NeuralNetwork3D
          initialData={graph}
          initialViewMode="list"
          focusNodeId="t-work-1"
        />
      </MemoryRouter>
    );

    // Selo verde verificado aparece nos nós confirmados sem perder categoria original (Gatilho / Alerta)
    expect(screen.getAllByTestId('verified-node-badge').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Gatilho / Alerta').length).toBeGreaterThan(0);

    // Alterna para a aba exclusiva "Treinos da Academia"
    fireEvent.click(screen.getByTestId('neural-domain-tab-workouts'));
    const gymPanel = screen.getByTestId('gym-workouts-panel');
    expect(gymPanel.textContent).toContain('Treino na Academia: Supino e Remada');
    expect(gymPanel.textContent).not.toContain('Reunião tensa no trabalho');
    expect(screen.getByTestId('muscle-body-map')).toBeTruthy();
    expect(screen.getByTestId('attach-workout-photo-button')).toBeTruthy();
  });

  it('renderiza na Landing Page o exemplo de ficha anexada, animação do treino do dia e nota de privacidade de localização', () => {
    render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>
    );

    expect(screen.getByTestId('landing-workout-showcase')).toBeTruthy();
    expect(screen.getByTestId('landing-workout-sheet-example')).toBeTruthy();
    expect(screen.getByTestId('landing-workout-animated-gif')).toBeTruthy();
    expect(screen.getByTestId('landing-location-privacy-notice').textContent).toContain(
      'apenas para contexto de rotina e bem-estar'
    );
  });

  it('dispara pergunta contextual da Bia após 2h/3h do desabafo e respeita a opção de pausar lembretes', () => {
    const uid = 'user-bia-followup-test';
    const ventTime = new Date('2026-12-10T10:00:00.000Z');
    setBiaFollowUpPreference(uid, '2h');
    recordBiaVent(uid, 'sobrecarga forte no trabalho hoje', ventTime.toISOString());

    // 1h depois -> ainda não dispara
    expect(
      evaluatePendingBiaFollowUp(uid, ventTime.getTime() + 60 * 60 * 1000, 'Bia')
    ).toBeNull();

    // 2h10 depois -> dispara com o assunto do desabafo
    const pending2h = evaluatePendingBiaFollowUp(
      uid,
      ventTime.getTime() + 130 * 60 * 1000,
      'Bia'
    );
    expect(pending2h).not.toBeNull();
    expect(pending2h?.message).toContain('sobrecarga forte no trabalho hoje');

    // Com preferência 3h -> 2h10 ainda não dispara; 3h10 dispara
    setBiaFollowUpPreference(uid, '3h');
    expect(
      evaluatePendingBiaFollowUp(uid, ventTime.getTime() + 130 * 60 * 1000, 'Bia')
    ).toBeNull();
    const pending3h = evaluatePendingBiaFollowUp(
      uid,
      ventTime.getTime() + 190 * 60 * 1000,
      'Bia'
    );
    expect(pending3h?.intervalLabel).toBe('3 horas');

    // Com preferência pausada -> nunca dispara
    setBiaFollowUpPreference(uid, 'paused');
    expect(
      evaluatePendingBiaFollowUp(uid, ventTime.getTime() + 500 * 60 * 1000, 'Bia')
    ).toBeNull();

    // Renderiza card acolhedor da Bia
    render(
      <MemoryRouter>
        <AuthProvider>
          <BiaFollowUpOverlay forcedFollowUp={pending2h} forcedUserId={uid} />
        </AuthProvider>
      </MemoryRouter>
    );
    expect(screen.getByTestId('bia-followup-card').textContent).toContain(
      'sobrecarga forte no trabalho hoje'
    );
  });

  it('exibe feedback amigável de keep-warm e permite pausar ou apagar todos os dados de localização', () => {
    const onToggle = vi.fn();
    const onChangeLocations = vi.fn();

    render(
      <div>
        <BackendColdStartBanner forcedActive />
        <SavedLocationsEditor
          locationPermissionEnabled
          onTogglePermission={onToggle}
          savedLocations={[
            {
              id: 'loc-1',
              category: 'RESIDENCIA',
              name: 'Minha Casa',
              latitude: -8.05,
              longitude: -34.9,
              radiusMeters: 150,
            },
          ]}
          onChangeLocations={onChangeLocations}
        />
      </div>
    );

    expect(screen.getByTestId('backend-cold-start-banner').textContent).toContain(
      'Preparando sua rede neural...'
    );
    expect(screen.getByTestId('location-privacy-notice').textContent).toContain(
      'apenas para contexto de rotina e bem-estar'
    );

    fireEvent.click(screen.getByTestId('clear-location-data-button'));
    expect(onChangeLocations).toHaveBeenCalledWith([]);
    expect(onToggle).toHaveBeenCalledWith(false);
  });
});

describe('Menu Completo da Área Logada, 5 Subgrupos de Relatórios PDF e Data de Referência do Treino (Hoje vs Ontem)', () => {
  it('renderiza as 6 seções do Menu Logado, orientação de Locais Base e exclusão de conversas em Segurança', async () => {
    const clearSpy = vi.spyOn(api, 'clearChatHistory').mockResolvedValue({
      deletedCount: 4,
      message: 'Histórico apagado.',
    });
    const prefsSpy = vi.spyOn(api, 'getPreferences').mockResolvedValue({
      preferences: {
        nomeAmigo: 'Bia',
        estiloAgente: 'acolhedor',
        generosMusicais: ['lofi'],
        artistasPreferidos: ['Ludovico Einaudi'],
        modoAleatorio: false,
        contatoEmergenciaNome: null,
        contatoEmergenciaTelefone: null,
        contatosConfianca: [],
      },
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <ThemeProvider>
            <Preferences />
          </ThemeProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByTestId('logged-in-menu-page')).toBeTruthy();
    expect(screen.getByTestId('base-locations-guidance').textContent).toContain(
      'Cadastre sua Residência, Trabalho, Faculdade/Curso e Academia'
    );

    // Navega para Perfil
    fireEvent.click(screen.getByTestId('menu-nav-perfil'));
    expect(screen.getByTestId('section-perfil')).toBeTruthy();

    // Navega para Configurações da Conta
    fireEvent.click(screen.getByTestId('menu-nav-conta'));
    expect(screen.getByTestId('update-email-button')).toBeTruthy();
    expect(screen.getByTestId('update-password-button')).toBeTruthy();

    // Navega para Segurança & Privacidade e testa apagar histórico da Bia
    fireEvent.click(screen.getByTestId('menu-nav-seguranca'));
    fireEvent.click(screen.getByTestId('security-clear-chat-button'));
    await waitFor(() => {
      expect(clearSpy).toHaveBeenCalledTimes(1);
    });

    // Navega para Relatórios Gerados e valida todos os 5 subgrupos
    fireEvent.click(screen.getByTestId('menu-nav-relatorios'));
    expect(screen.getByTestId('report-subgroup-geral')).toBeTruthy();
    expect(screen.getByTestId('report-subgroup-treinos')).toBeTruthy();
    expect(screen.getByTestId('report-subgroup-neural')).toBeTruthy();
    expect(screen.getByTestId('report-subgroup-diario')).toBeTruthy();
    expect(screen.getByTestId('report-subgroup-mensal')).toBeTruthy();

    clearSpy.mockRestore();
    prefsSpy.mockRestore();
  });

  it('gera PDF dos subgrupos (ex.: Relatório de Treinos) com ícone do Respira', async () => {
    const graphSpy = vi.spyOn(api, 'getNeuralGraph').mockResolvedValue({
      nodes: [
        {
          id: 'w-1',
          type: 'HABIT',
          label: 'Treino Academia: Supino e Agachamento',
          description: 'Treino forte.',
          intensity: 8,
          createdAt: '2026-12-09T18:00:00.000Z',
          metadata: { status: 'confirmed', category: 'gym_workout' },
        },
      ],
      edges: [],
      meta: { totalNodes: 1, totalEdges: 0 },
    });
    const chatSpy = vi.spyOn(api, 'getChatReportData').mockRejectedValue(new Error('offline'));

    render(<ReportsCenterPanel userName="Maria" friendName="Bia" />);
    fireEvent.click(screen.getByTestId('download-report-treinos'));

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain('ícone oficial do Respira');
    });

    graphSpy.mockRestore();
    chatSpy.mockRestore();
  });

  it('resolve corretamente a data de referência do treino: Hoje vs Ontem (1 dia antes) vs Outra data', () => {
    const fixedNow = new Date('2026-12-10T15:00:00.000Z');
    const todayIso = resolveWorkoutReferenceIso('today', undefined, fixedNow);
    const yesterdayIso = resolveWorkoutReferenceIso('yesterday', undefined, fixedNow);
    const customIso = resolveWorkoutReferenceIso('custom', '2026-12-05', fixedNow);

    expect(todayIso.slice(0, 10)).toBe('2026-12-10');
    expect(yesterdayIso.slice(0, 10)).toBe('2026-12-09');
    expect(customIso.slice(0, 10)).toBe('2026-12-05');

    const onPreset = vi.fn();
    render(
      <WorkoutDateSelector
        preset="today"
        customDate="2026-12-10"
        onChangePreset={onPreset}
        onChangeCustomDate={vi.fn()}
      />
    );
    fireEvent.click(screen.getByTestId('workout-date-yesterday'));
    expect(onPreset).toHaveBeenCalledWith('yesterday');
  });
});

describe('Relatórios Estritamente Direcionados, Contato/Autoria na Landing e Seletor de Som Ambiente sem Pássaros', () => {
  it('filtra estritamente cada tipo de relatório (Treinos, Nós, Geral, Diário e Mensal) sem misturar escopos', () => {
    const sampleNodes = [
      {
        id: 'w-1',
        type: 'HABIT' as const,
        label: 'Treino Academia: Supino e Remada',
        description: 'Treino excelente.',
        intensity: 8,
        createdAt: '2026-12-09T18:00:00.000Z',
        metadata: { status: 'confirmed', category: 'gym_workout' },
      },
      {
        id: 't-1',
        type: 'TRIGGER' as const,
        label: 'Reunião tensa no escritório',
        description: 'Pressão de prazos.',
        intensity: 7,
        createdAt: '2026-12-10T10:00:00.000Z',
        metadata: {
          status: 'confirmed',
          location: { name: 'Escritório Central' },
        },
      },
      {
        id: 'm-old',
        type: 'MOOD_CHECK' as const,
        label: 'Check-in de novembro',
        description: 'Dia calmo.',
        intensity: 4,
        createdAt: '2026-11-15T09:00:00.000Z',
        metadata: { status: 'confirmed' },
      },
    ];

    const treinos = buildScopedReportPayload({
      scope: 'treinos',
      userName: 'Maria',
      friendName: 'Bia',
      nodes: sampleNodes,
      edges: [],
    });
    expect(treinos.sections[0].body).toContain('Treino Academia: Supino e Remada');
    expect(treinos.sections[0].body).not.toContain('Reunião tensa no escritório');

    const neural = buildScopedReportPayload({
      scope: 'neural',
      userName: 'Maria',
      friendName: 'Bia',
      nodes: sampleNodes,
      edges: [],
    });
    expect(neural.sections[0].body).toContain('Reunião tensa no escritório');
    expect(neural.sections[1].body).toContain('Escritório Central');

    const diario = buildScopedReportPayload({
      scope: 'diario',
      userName: 'Maria',
      friendName: 'Bia',
      nodes: sampleNodes,
      edges: [],
      selectedDay: '2026-12-10',
    });
    expect(diario.sections[0].body).toContain('Reunião tensa no escritório');
    expect(diario.sections[0].body).not.toContain('Treino Academia: Supino e Remada');

    const mensal = buildScopedReportPayload({
      scope: 'mensal',
      userName: 'Maria',
      friendName: 'Bia',
      nodes: sampleNodes,
      edges: [],
      selectedMonth: '2026-11',
    });
    expect(mensal.kpis[0].value).toBe('1');
    expect(mensal.periodLabel).toBe('Mês 11/2026');

    const geral = buildScopedReportPayload({
      scope: 'geral',
      userName: 'Maria',
      friendName: 'Bia',
      nodes: sampleNodes,
      edges: [],
    });
    expect(geral.kpis[0].value).toBe('3');
  });

  it('exibe e-mail de suporte gustavogeraldo14@gmail.com e autoria Gustavo Geraldo na Landing Page', () => {
    render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>
    );

    const emailLink = screen.getByTestId('landing-contact-email');
    expect(emailLink.getAttribute('href')).toBe('mailto:gustavogeraldo14@gmail.com');
    expect(emailLink.textContent).toContain('gustavogeraldo14@gmail.com');
    expect(screen.getByTestId('landing-author-credit').textContent).toContain(
      'Autor: Gustavo Geraldo'
    );
  });

  it('remove som de pássaros e permite alternar entre presets sonoros e Mudo com persistência', async () => {
    saveAmbientPreset('mute');
    expect(getSavedAmbientPreset()).toBe('mute');

    const engine = new NeuralAmbientAudioEngine();
    await engine.setPreset('light_rain');
    expect(getSavedAmbientPreset()).toBe('light_rain');
    expect(engine.getState().preset).toBe('light_rain');

    await engine.setPreset('mute');
    expect(getSavedAmbientPreset()).toBe('mute');
    expect(engine.getState().isMuted).toBe(true);
    engine.dispose();
  });
});
