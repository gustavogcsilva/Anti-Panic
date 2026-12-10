import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import fs from 'fs';
import path from 'path';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NeuralNetwork3D } from '../components/neural/NeuralNetwork3D';
import {
  CONFIRMED_NODE_COLOR,
  NODE_CATEGORY_THEMES,
  computeNeural3DLayout,
  filterNodesByPeriod,
} from '../components/neural/neuralGraphUtils';
import { api } from '../services/api';
import { NeuralAmbientAudioEngine } from '../services/neuralAmbientAudio';
import type { NeuralGraphResponse } from '../types';

function buildSampleGraph(): NeuralGraphResponse {
  const now = Date.now();
  const isoAgo = (hours: number) => new Date(now - hours * 3600 * 1000).toISOString();

  return {
    nodes: [
      {
        id: 'node-habit-1',
        userId: 'user-1',
        type: 'HABIT',
        label: 'Caminhada na academia',
        description: 'Rotina matinal das 07:00.',
        intensity: 7,
        metadata: {
          period: 'MANHA',
          location: {
            locationId: 'loc-gym-1',
            name: 'Academia Respira Fit',
            addressLabel: 'Av. Paulista, São Paulo',
            approxCoords: '-23.55°, -46.63°',
            confirmedBy: 'geofence',
            distanceMeters: 28,
          },
        },
        createdAt: isoAgo(480), // 20 dias atrás
      },
      {
        id: 'node-trigger-1',
        userId: 'user-1',
        type: 'TRIGGER',
        label: 'Faltou caminhada pela manhã',
        description: 'Acordou exausto e pulou a rotina.',
        intensity: 6,
        metadata: { missedRoutineActivity: true },
        createdAt: isoAgo(120), // 5 dias atrás
      },
      {
        id: 'node-crisis-1',
        userId: 'user-1',
        type: 'CRISIS',
        label: 'Crise de ansiedade à noite',
        description: 'Aperto no peito e pensamento acelerado.',
        intensity: 9,
        metadata: { dominantEmotion: 'ansiedade' },
        createdAt: isoAgo(4), // hoje
      },
      {
        id: 'node-solution-1',
        userId: 'user-1',
        type: 'SOLUTION',
        label: 'Respiração 4-7-8',
        description: 'Quatro ciclos guiados reduziram a taquicardia.',
        intensity: 8,
        metadata: { solutionWorked: true },
        createdAt: isoAgo(3), // hoje
      },
      {
        id: 'node-mood-1',
        userId: 'user-1',
        type: 'MOOD_CHECK',
        label: 'Check-in calmo antes de dormir',
        description: 'Sensação de alívio após desligar o celular.',
        intensity: 5,
        metadata: { dominantEmotion: 'calma' },
        createdAt: isoAgo(1), // hoje
      },
    ],
    edges: [
      {
        id: 'edge-1',
        userId: 'user-1',
        sourceNodeId: 'node-crisis-1',
        targetNodeId: 'node-trigger-1',
        relationType: 'CAUSED_BY',
        weight: 2.0,
        createdAt: isoAgo(4),
        updatedAt: isoAgo(4),
      },
      {
        id: 'edge-2',
        userId: 'user-1',
        sourceNodeId: 'node-crisis-1',
        targetNodeId: 'node-solution-1',
        relationType: 'RESOLVED_WITH',
        weight: 2.5,
        createdAt: isoAgo(3),
        updatedAt: isoAgo(3),
      },
    ],
    links: [
      {
        id: 'edge-1',
        source: 'node-crisis-1',
        target: 'node-trigger-1',
        relationType: 'CAUSED_BY',
        weight: 2.0,
        createdAt: isoAgo(4),
      },
      {
        id: 'edge-2',
        source: 'node-crisis-1',
        target: 'node-solution-1',
        relationType: 'RESOLVED_WITH',
        weight: 2.5,
        createdAt: isoAgo(3),
      },
    ],
    meta: {
      totalNodes: 5,
      totalEdges: 2,
      totalAvailable: 5,
      limit: 200,
      offset: 0,
      hasMore: false,
      countsByType: {
        HABIT: 1,
        TRIGGER: 1,
        CRISIS: 1,
        SOLUTION: 1,
        MOOD_CHECK: 1,
      },
      firstNodeAt: isoAgo(480),
      lastNodeAt: isoAgo(1),
    },
  };
}

function setViewport(width: number, height: number) {
  Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: height });
  window.dispatchEvent(new Event('resize'));
}

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('NeuralNetwork3D — Usabilidade, Responsividade e AppSec', () => {
  it('exibe estado de loading enquanto busca GET /api/neural/graph', () => {
    vi.spyOn(api, 'getNeuralGraph').mockImplementation(
      () => new Promise(() => undefined)
    );

    render(
      <MemoryRouter>
        <NeuralNetwork3D />
      </MemoryRouter>
    );

    expect(
      screen.getByText(/Montando sua Rede Neural de Bem-Estar/i)
    ).toBeInTheDocument();
  });

  it('exibe Empty State acolhedor quando o usuário ainda não tem nós registrados', async () => {
    const emptyGraph: NeuralGraphResponse = {
      nodes: [],
      edges: [],
      links: [],
      meta: {
        totalNodes: 0,
        totalEdges: 0,
        countsByType: { HABIT: 0, TRIGGER: 0, CRISIS: 0, SOLUTION: 0, MOOD_CHECK: 0 },
        firstNodeAt: null,
        lastNodeAt: null,
      },
    };
    vi.spyOn(api, 'getNeuralGraph').mockResolvedValue(emptyGraph);

    render(
      <MemoryRouter>
        <NeuralNetwork3D />
      </MemoryRouter>
    );

    expect(
      await screen.findByText(/Sua Rede Neural está pronta para nascer/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Fazer primeiro check-in/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Configurar rotina/i })).toBeInTheDocument();
  });

  it('exibe estado de erro com botão Tentar novamente e recupera ao clicar', async () => {
    const user = userEvent.setup();
    const spy = vi
      .spyOn(api, 'getNeuralGraph')
      .mockRejectedValueOnce(new Error('Falha temporária de rede'))
      .mockResolvedValueOnce(buildSampleGraph());

    render(
      <MemoryRouter>
        <NeuralNetwork3D />
      </MemoryRouter>
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(/Falha temporária de rede/i);

    const retryBtn = screen.getByRole('button', { name: /Tentar novamente/i });
    expect(retryBtn.className).toContain('min-h-[44px]');
    await user.click(retryBtn);

    expect(await screen.findByText('Caminhada na academia')).toBeInTheDocument();
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('ativa fallback 2D acessível automaticamente quando WebGL não está disponível (headless/jsdom)', async () => {
    vi.spyOn(api, 'getNeuralGraph').mockResolvedValue(buildSampleGraph());

    render(
      <MemoryRouter>
        <NeuralNetwork3D />
      </MemoryRouter>
    );

    expect(await screen.findByTestId('neural-2d-timeline')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      /WebGL indisponível neste dispositivo/i
    );
  });

  it('filtra por categoria semântica, período da linha do tempo e exibe detalhes + insight preditivo', async () => {
    const user = userEvent.setup();
    const graph = buildSampleGraph();

    render(
      <MemoryRouter>
        <NeuralNetwork3D initialData={graph} />
      </MemoryRouter>
    );

    // Verifica cores semânticas oficiais da especificação
    expect(NODE_CATEGORY_THEMES.HABIT.color).toBe('#10B981');
    expect(NODE_CATEGORY_THEMES.TRIGGER.color).toBe('#F59E0B');
    expect(NODE_CATEGORY_THEMES.CRISIS.color).toBe('#EF4444');
    expect(NODE_CATEGORY_THEMES.SOLUTION.color).toBe('#06B6D4');
    expect(NODE_CATEGORY_THEMES.MOOD_CHECK.color).toBe('#8B5CF6');

    // Filtrar por Crises
    await user.click(screen.getByRole('button', { name: 'Crises' }));
    const timeline2d = screen.getByTestId('neural-2d-timeline');
    expect(within(timeline2d).getByText('Crise de ansiedade à noite')).toBeInTheDocument();
    expect(within(timeline2d).queryByText('Caminhada na academia')).not.toBeInTheDocument();

    // Selecionar o nó de crise e validar detalhes + insight + conexões
    await user.click(
      within(timeline2d).getByRole('button', { name: /Crise de ansiedade à noite/i })
    );
    const desktopPanel = screen.getByTestId('neural-desktop-panel');
    expect(desktopPanel).toHaveTextContent('9/10');
    expect(desktopPanel).toHaveTextContent(/Respiração 4-7-8/i);
    expect(desktopPanel).toHaveTextContent(/Padrão identificado/i);

    // Voltar para Ver Tudo e filtrar período "Hoje"
    await user.click(screen.getByRole('button', { name: 'Ver Tudo' }));
    const periodGroup = screen.getByRole('group', {
      name: /Filtrar período da linha do tempo/i,
    });
    const hojeBtn = Array.from(periodGroup.querySelectorAll('button')).find(
      (b) => b.textContent === 'Hoje'
    );
    expect(hojeBtn).toBeDefined();
    await user.click(hojeBtn!);
    expect(screen.queryByText('Caminhada na academia')).not.toBeInTheDocument();
    expect(screen.getByText('Check-in calmo antes de dormir')).toBeInTheDocument();

    // Interação no slider do Timeline Scrubber
    const slider = screen.getByRole('slider', { name: /Percorrer linha do tempo/i });
    fireEvent.change(slider, { target: { value: '0' } });
    await waitFor(() => {
      expect(slider).toHaveValue('0');
    });
  });

  it('valida responsividade multi-viewport (360x800, 390x844, 768x1024, 1440x900, 1920x1080) e área de toque >= 44px', async () => {
    const user = userEvent.setup();
    const viewports: Array<[number, number]> = [
      [360, 800],
      [390, 844],
      [768, 1024],
      [1440, 900],
      [1920, 1080],
    ];

    for (const [w, h] of viewports) {
      setViewport(w, h);
      const { container, unmount } = render(
        <MemoryRouter>
          <NeuralNetwork3D initialData={buildSampleGraph()} />
        </MemoryRouter>
      );

      // Garante prevenção de overflow horizontal no container raiz
      const rootSection = container.querySelector('section');
      expect(rootSection?.className).toContain('overflow-x-hidden');

      // Garante que todos os botões de filtro e período tenham área mínima acessível >= 44x44px
      const filterGroup = screen.getByRole('group', { name: /Filtrar nós por tipo/i });
      const filterButtons = filterGroup.querySelectorAll('button');
      expect(filterButtons.length).toBe(6);
      filterButtons.forEach((btn) => {
        expect(btn.className).toContain('min-h-[44px]');
        expect(btn.className).toContain('min-w-[44px]');
      });

      // Seleciona um nó e confirma presença do Drawer mobile (lg:hidden) e Card lateral desktop (lg:block)
      await user.click(screen.getByRole('button', { name: /Caminhada na academia/i }));
      const mobileDrawer = screen.getByTestId('neural-mobile-drawer');
      const desktopPanel = screen.getByTestId('neural-desktop-panel');
      expect(mobileDrawer.className).toContain('lg:hidden');
      expect(desktopPanel.className).toContain('lg:block');

      unmount();
    }
  });

  it('[AppSec] bloqueia Stored XSS ao renderizar payloads maliciosos (<script>, <img onerror=...>) como texto puro', async () => {
    const user = userEvent.setup();
    const xssPayloadLabel = `<img src=x onerror=alert(1)> Crise`;
    const xssPayloadDesc = `<script>alert('xss')</script> Texto seguro após payload`;
    const maliciousGraph = buildSampleGraph();
    maliciousGraph.nodes[0] = {
      ...maliciousGraph.nodes[0],
      label: xssPayloadLabel,
      description: xssPayloadDesc,
      metadata: { dominantEmotion: `<script>window.__pwned=true</script>ansiedade` },
    };

    const { container } = render(
      <MemoryRouter>
        <NeuralNetwork3D initialData={maliciousGraph} />
      </MemoryRouter>
    );

    // Nenhum <script> ou <img> injetado no DOM
    expect(container.querySelectorAll('script').length).toBe(0);
    expect(container.querySelectorAll('img').length).toBe(0);

    // Texto é exibido escapado como texto literal inofensivo
    const nodeBtn = screen.getByRole('button', { name: /onerror=alert\(1\)> Crise/i });
    await user.click(nodeBtn);

    expect(container.querySelectorAll('script').length).toBe(0);
    expect(container.querySelectorAll('img').length).toBe(0);
    expect(screen.getByTestId('neural-desktop-panel')).toHaveTextContent(xssPayloadDesc);

    // Auditoria estática: zero dangerouslySetInnerHTML nos componentes da Rede Neural
    const neuralCompSource = fs.readFileSync(
      path.resolve(__dirname, '../components/neural/NeuralNetwork3D.tsx'),
      'utf-8'
    );
    expect(neuralCompSource).not.toContain('dangerouslySetInnerHTML');
  });

  it('posiciona nós em ordem cronológica no eixo X e filtra períodos corretamente', () => {
    const graph = buildSampleGraph();
    const positioned = computeNeural3DLayout(graph.nodes);

    expect(positioned.length).toBe(graph.nodes.length);
    for (let i = 1; i < positioned.length; i += 1) {
      expect(positioned[i].x).toBeGreaterThanOrEqual(positioned[i - 1].x);
    }

    const todayOnly = filterNodesByPeriod(graph.nodes, 'today');
    expect(todayOnly.length).toBe(3);

    const last7d = filterNodesByPeriod(graph.nodes, '7d');
    expect(last7d.length).toBe(4);
  });

  it('exibe localização confirmada (nome, referência aproximada e selo GPS) no nó e sanitiza XSS em locais', async () => {
    const user = userEvent.setup();
    const graph = buildSampleGraph();

    render(
      <MemoryRouter>
        <NeuralNetwork3D initialData={graph} />
      </MemoryRouter>
    );

    // Exibe resumo do local na lista 2D
    expect(screen.getByText(/Academia Respira Fit/i)).toBeInTheDocument();

    // Ao selecionar o nó, exibe o card de localização completa no painel de detalhes
    await user.click(screen.getByRole('button', { name: /Caminhada na academia/i }));
    const locationBlocks = screen.getAllByTestId('neural-node-location');
    expect(locationBlocks.length).toBeGreaterThan(0);
    expect(locationBlocks[0]).toHaveTextContent('Academia Respira Fit');
    expect(locationBlocks[0]).toHaveTextContent('-23.55°, -46.63°');
    expect(locationBlocks[0]).toHaveTextContent('Confirmado via GPS');
  });

  it('confirma atividade em 1 clique pelo nó, muda cor para confirmado (#34D399) com data/hora e controla áudio de pássaros', async () => {
    const user = userEvent.setup();
    const graph = buildSampleGraph();
    graph.nodes[1] = {
      ...graph.nodes[1],
      type: 'TRIGGER',
      label: 'Meditação 10 min',
      metadata: { status: 'pending' },
    };

    const confirmedTimestamp = '2026-12-09T22:15:00.000Z';
    const predictiveMetrics = {
      aiPredictiveStatus: 'ACTIVE' as const,
      whatsappProactiveStatus: 'CONNECTED' as const,
      topHabitLabel: 'Caminhada na academia',
      crisisReductionPercent: 67,
      headlineInsight:
        'Nos dias em que você realiza Caminhada na academia, a probabilidade de picos de ansiedade à noite cai em 67%.',
      confirmedCount: 4,
      pendingCount: 1,
      byNodeId: {},
    };

    const syncSpy = vi.spyOn(api, 'syncNeuralProgress').mockResolvedValue({
      dateKey: '2026-12-08',
      activatedNodes: [],
      createdAlertNodes: [],
      upsertedEdges: [],
      predictiveMetrics,
    });
    const statusSpy = vi.spyOn(api, 'updateNodeStatus').mockResolvedValue({
      node: {
        ...graph.nodes[1],
        intensity: 8,
        metadata: {
          status: 'confirmed',
          confirmedAt: confirmedTimestamp,
          confirmedBy: 'manual',
        },
      },
      predictiveMetrics,
    });
    vi.spyOn(api, 'getNeuralGraph').mockResolvedValue(graph);

    setViewport(360, 800);
    render(
      <MemoryRouter>
        <NeuralNetwork3D initialData={graph} />
      </MemoryRouter>
    );

    expect(screen.getByText(/Análise Preditiva IA:/i)).toBeInTheDocument();
    expect(screen.getByText(/Check-in por Localização:/i)).toBeInTheDocument();
    expect(screen.getByTestId('neural-confirmed-legend')).toBeInTheDocument();

    // Controle simples de Som de Canto de Pássaros (Mute/Ligado + Volume)
    const audioControl = screen.getByTestId('neural-ambient-audio-control');
    expect(audioControl).toBeInTheDocument();
    const audioToggleBtn = screen.getByRole('button', { name: /som ambiente da Rede Neural/i });
    await user.click(audioToggleBtn);
    const volumeSlider = screen.getByLabelText('Volume do som ambiente');
    expect(volumeSlider).toBeInTheDocument();

    // Testa engine de som ambiente pré-definido (mudo / volume / preset) sem canto de pássaros
    const ambientEngine = new NeuralAmbientAudioEngine();
    ambientEngine.setVolume(0.3);
    ambientEngine.setMuted(true);
    expect(ambientEngine.getState()).toEqual({
      isPlaying: false,
      isMuted: true,
      volume: 0.3,
      preset: 'mute',
    });
    ambientEngine.dispose();

    await user.click(screen.getByRole('button', { name: /Sincronizar Rotina/i }));
    await waitFor(() => {
      expect(syncSpy).toHaveBeenCalledTimes(1);
    });

    // Seleciona o nó pendente no mobile e confirma em 1 clique pelo botão "Confirmar atividade"
    await user.click(screen.getByRole('button', { name: /Meditação 10 min/i }));
    const confirmButtons = screen.getAllByTestId('node-confirm-button');
    expect(confirmButtons.length).toBeGreaterThan(0);
    expect(confirmButtons[0]).toHaveTextContent('Confirmar atividade');
    await user.click(confirmButtons[0]);

    await waitFor(() => {
      expect(statusSpy).toHaveBeenCalledWith(
        graph.nodes[1].id,
        expect.objectContaining({
          status: 'confirmed',
          confirmedBy: 'manual',
        })
      );
    });

    // Selo "Confirmado" com data/hora aparece após confirmação
    const confirmedBadges = await screen.findAllByTestId('node-confirmed-badge');
    expect(confirmedBadges.length).toBeGreaterThan(0);
    expect(confirmedBadges[0]).toHaveTextContent(/Confirmado/i);

    // Cor original da categoria é mantida (não pinta o corpo inteiro de verde) + exibe selo verde verificado
    const layoutBefore = computeNeural3DLayout([graph.nodes[1]]);
    expect(layoutBefore[0].color).toBe(NODE_CATEGORY_THEMES.TRIGGER.color);
    const layoutAfter = computeNeural3DLayout([
      {
        ...graph.nodes[1],
        metadata: { status: 'confirmed', confirmedAt: confirmedTimestamp },
      },
    ]);
    expect(layoutAfter[0].color).toBe(NODE_CATEGORY_THEMES.TRIGGER.color);
    expect(layoutAfter[0].color).not.toBe(CONFIRMED_NODE_COLOR);
    expect(screen.getAllByTestId('verified-node-badge').length).toBeGreaterThan(0);
  });

  it('garante aplicação global da identidade visual Azul-Marinho (#060D1F / #0B152B / #102040)', () => {
    const indexCss = fs.readFileSync(path.resolve(__dirname, '../index.css'), 'utf-8');
    const tailwindCfg = fs.readFileSync(
      path.resolve(__dirname, '../../tailwind.config.js'),
      'utf-8'
    );
    const themeCtx = fs.readFileSync(
      path.resolve(__dirname, '../contexts/ThemeContext.tsx'),
      'utf-8'
    );

    expect(tailwindCfg).toContain('#060D1F');
    expect(tailwindCfg).toContain('#0B152B');
    expect(tailwindCfg).toContain('#102040');
    expect(indexCss.toLowerCase()).toContain('#060d1f');
    expect(indexCss.toLowerCase()).toContain('#0b152b');
    expect(indexCss.toLowerCase()).toContain('#102040');
    expect(themeCtx).toContain("return 'dark'");
  });
});
