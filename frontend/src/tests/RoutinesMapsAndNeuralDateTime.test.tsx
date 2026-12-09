import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import {
  formatNodeDateTime,
  toMinimalDisplayDescription,
} from '../components/neural/neuralGraphUtils';
import { NeuralNetwork3D } from '../components/neural/NeuralNetwork3D';
import { TimelineReviewPanel } from '../components/neural/TimelineReviewPanel';
import { Landing } from '../pages/Landing';
import { api } from '../services/api';
import {
  clearReverseGeocodeCache,
  reverseGeocodeNearbyPlace,
} from '../services/geolocation';
import type { NeuralGraphResponse } from '../types';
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

  it('ordena nós cronologicamente e chama POST /api/neural/timeline/confirm ao confirmar linha do tempo', async () => {
    const confirmSpy = vi.spyOn(api, 'confirmTimeline').mockResolvedValue({
      confirmedCount: 2,
      confirmedAt: '2026-12-09T14:30:00.000Z',
      confirmedNodeIds: ['n-older', 'n-newer'],
    });
    const onMutated = vi.fn();

    render(
      <TimelineReviewPanel
        defaultExpanded
        nodes={[
          {
            id: 'n-newer',
            type: 'MOOD_CHECK',
            label: 'Chegada no Trabalho',
            description: 'Cheguei tranquilo.',
            intensity: 5,
            createdAt: '2026-12-09T12:00:00.000Z',
            metadata: { status: 'pending' },
          },
          {
            id: 'n-older',
            type: 'HABIT',
            label: 'Saída de Casa',
            description: 'Saí no horário.',
            intensity: 6,
            createdAt: '2026-12-09T10:00:00.000Z',
            metadata: { status: 'confirmed' },
          },
        ]}
        selectedNodeId={null}
        onSelectNode={vi.fn()}
        onTimelineMutated={onMutated}
      />
    );

    const items = screen.getAllByRole('listitem');
    expect(items[0].textContent).toContain('Saída de Casa');
    expect(items[1].textContent).toContain('Chegada no Trabalho');

    fireEvent.click(screen.getByTestId('confirm-timeline-button'));

    await waitFor(() => {
      expect(confirmSpy).toHaveBeenCalledWith({ nodeIds: ['n-older', 'n-newer'] });
      expect(onMutated).toHaveBeenCalled();
      expect(screen.getByTestId('timeline-confirmed-badge')).toBeTruthy();
    });

    confirmSpy.mockRestore();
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
