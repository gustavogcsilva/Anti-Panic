import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import {
  formatNodeDateTime,
  toMinimalDisplayDescription,
} from '../components/neural/neuralGraphUtils';
import { NeuralNetwork3D } from '../components/neural/NeuralNetwork3D';
import type { NeuralGraphResponse } from '../types';
import {
  buildNativeMapUrl,
  detectMapPlatform,
  NATIVE_MAPS_LIMITATION_NOTICE,
} from '../utils/nativeMaps';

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
  });
});
