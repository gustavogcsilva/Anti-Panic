import assert from 'assert';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { app } from '../app';
import { prisma } from '../config/prisma';
import { ensureDatabaseSchema } from '../config/ensureSchema';
import { stripRepetitiveClosingQuestion } from '../services/chat.service';
import { createCaptchaChallenge } from '../utils/captcha';

function solveInternalCaptcha(): string {
  const challenge = createCaptchaChallenge();
  const match = challenge.question.match(/(\d+)\s*\+\s*(\d+)/);
  if (!match) {
    throw new Error('Falha ao extrair números do desafio captcha');
  }
  const sum = Number(match[1]) + Number(match[2]);
  return `${challenge.challengeToken}:${sum}`;
}

async function requestJson(
  baseUrl: string,
  route: string,
  options: {
    method?: string;
    token?: string;
    body?: unknown;
  } = {}
): Promise<{ status: number; data: Record<string, any> }> {
  const response = await fetch(`${baseUrl}${route}`, {
    method: options.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });

  const data = (await response.json().catch(() => ({}))) as Record<string, any>;
  return { status: response.status, data };
}

async function runSuite() {
  console.log('🧪 Iniciando Testes Automatizados de Funcionamento e Segurança (Respira PWA)...\n');

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Não foi possível iniciar servidor de testes');
  }
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const testEmails: string[] = [];

  try {
    // =========================================================================
    // 1. TESTES DE FUNCIONAMENTO
    // =========================================================================
    console.log('▶ [FUNCIONAL 1/8] Cadastro e sessão persistente com verificação anti-robô...');
    const userAEmail = `teste.funcional.${Date.now()}@respira.local`;
    testEmails.push(userAEmail);

    const regRes = await requestJson(baseUrl, '/auth/register', {
      method: 'POST',
      body: {
        nome: 'Mariana Silva',
        email: userAEmail,
        senha: 'SenhaForte123!',
        confirmarSenha: 'SenhaForte123!',
        dataNascimento: '1998-05-14',
        captchaToken: solveInternalCaptcha(),
      },
    });

    assert.strictEqual(regRes.status, 201, `Esperava 201 no cadastro, recebeu ${regRes.status}`);
    assert.ok(regRes.data.token, 'Token JWT deve ser retornado no cadastro');
    const tokenA = regRes.data.token as string;

    const meRes = await requestJson(baseUrl, '/auth/me', { token: tokenA });
    assert.strictEqual(meRes.status, 200);
    assert.strictEqual(meRes.data.user.email, userAEmail);
    console.log('  ✔ Cadastro e sessão persistente validados.');

    console.log('▶ [FUNCIONAL 2/8] Personalização do Nome do Amigo e Alternância Modo Dia/Noite...');
    const prefRes = await requestJson(baseUrl, '/preferences', {
      method: 'PUT',
      token: tokenA,
      body: {
        nomeAmigo: 'Léo',
        temaNoturno: false,
        generosMusicais: ['acoustic', 'lofi'],
        artistasPreferidos: [],
        modoAleatorio: false,
        contatoEmergenciaNome: 'Mãe',
        contatoEmergenciaTelefone: '11999999999',
      },
    });
    assert.strictEqual(prefRes.status, 200);
    assert.strictEqual(prefRes.data.preferences.nomeAmigo, 'Léo');

    const renameRes = await requestJson(baseUrl, '/preferences/friend-name', {
      method: 'PATCH',
      token: tokenA,
      body: { nomeAmigo: 'Bia' },
    });
    assert.strictEqual(renameRes.status, 200);
    assert.strictEqual(renameRes.data.preferences.nomeAmigo, 'Bia');

    const themeRes = await requestJson(baseUrl, '/preferences/theme', {
      method: 'PATCH',
      token: tokenA,
      body: { temaNoturno: true },
    });
    assert.strictEqual(themeRes.status, 200);
    assert.strictEqual(themeRes.data.preferences.temaNoturno, true);
    console.log('  ✔ Nome do amigo ("Léo" -> "Bia") e Modo Noturno (temaNoturno: true) validados.');

    console.log('▶ [FUNCIONAL 3/8] Pop-up de conversa imediata pós-Botão de Pânico...');
    const welcomeRes = await requestJson(baseUrl, '/chat/welcome', {
      method: 'POST',
      token: tokenA,
    });
    assert.strictEqual(welcomeRes.status, 201);
    assert.strictEqual(welcomeRes.data.friendName, 'Bia');
    assert.strictEqual(welcomeRes.data.message.remetente, 'FRIEND');
    assert.strictEqual(welcomeRes.data.message.criseRelacionada, true);
    console.log('  ✔ Mensagem inicial acolhedora gerada no pop-up de crise.');

    console.log('▶ [FUNCIONAL 4/8] Conversa por texto (sobrecarga + vontade de gritar/extravasar)...');
    const msgWorkRes = await requestJson(baseUrl, '/chat/message', {
      method: 'POST',
      token: tokenA,
      body: {
        tipo: 'TEXT',
        conteudoTexto:
          'Estou muito sobrecarregada no trabalho, muita cobrança do chefe e passei a noite com insônia sem conseguir dormir.',
        criseRelacionada: true,
      },
    });
    assert.strictEqual(msgWorkRes.status, 201);
    assert.strictEqual(msgWorkRes.data.friendMessage.remetente, 'FRIEND');

    const msgVentRes = await requestJson(baseUrl, '/chat/message', {
      method: 'POST',
      token: tokenA,
      body: {
        tipo: 'TEXT',
        conteudoTexto: 'Estou com muita raiva, quero gritar e extravasar toda essa pressão!',
        criseRelacionada: true,
      },
    });
    assert.strictEqual(msgVentRes.status, 201);
    assert.ok(
      msgVentRes.data.friendMessage.conteudoTexto.length > 20,
      'Amigo deve responder acolhendo a vontade de extravasar sem julgamento'
    );
    console.log('  ✔ Mensagens de texto e acolhimento para extravasar validados.');

    console.log('▶ [FUNCIONAL 5/8] Economia de tokens: opções sob demanda (Exercício, Livro e Música)...');
    const sugExercise = await requestJson(baseUrl, '/api/chat/suggestion', {
      method: 'POST',
      token: tokenA,
      body: { type: 'exercise' },
    });
    assert.strictEqual(sugExercise.status, 201);
    assert.strictEqual(sugExercise.data.suggestionType, 'exercise');
    assert.ok((sugExercise.data.friendMessage?.conteudoTexto as string)?.length > 20);

    const sugBook = await requestJson(baseUrl, '/api/chat/suggestion', {
      method: 'POST',
      token: tokenA,
      body: { type: 'book' },
    });
    assert.strictEqual(sugBook.status, 201);
    assert.strictEqual(sugBook.data.suggestionType, 'book');
    assert.ok((sugBook.data.friendMessage?.conteudoTexto as string)?.length > 20);

    const sugMusic = await requestJson(baseUrl, '/api/chat/suggestion', {
      method: 'POST',
      token: tokenA,
      body: { type: 'music' },
    });
    assert.strictEqual(sugMusic.status, 201);
    assert.strictEqual(sugMusic.data.suggestionType, 'music');
    assert.ok((sugMusic.data.friendMessage?.conteudoTexto as string)?.length > 20);

    const invalidSug = await requestJson(baseUrl, '/api/chat/suggestion', {
      method: 'POST',
      token: tokenA,
      body: { type: 'invalid-type' },
    });
    assert.strictEqual(invalidSug.status, 400);

    // Também valida persistência de múltiplos contatos de confiança
    const multiContactsRes = await requestJson(baseUrl, '/preferences', {
      method: 'PUT',
      token: tokenA,
      body: {
        nomeAmigo: 'Bia',
        generosMusicais: ['ambient', 'lofi'],
        artistasPreferidos: ['Ludovico Einaudi'],
        modoAleatorio: false,
        contatosConfianca: [
          {
            id: 'c1',
            nome: 'Mãe',
            telefone: '11999991111',
            parentesco: 'Família',
            mensagemWhatsapp: 'Oi mãe, precisa falar um minuto.',
          },
          {
            id: 'c2',
            nome: 'Ana',
            telefone: '11988882222',
            parentesco: 'Amiga',
          },
        ],
      },
    });
    assert.strictEqual(multiContactsRes.status, 200);
    assert.strictEqual(multiContactsRes.data.preferences.contatosConfianca.length, 2);
    console.log('  ✔ Sugestões sob demanda (Exercício, Livro, Música) e múltiplos contatos de confiança validados.');

    console.log('▶ [FUNCIONAL 6/8] Envio de áudio estilo WhatsApp...');
    const sampleAudioDataUri = 'data:audio/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQRChYECGFOAZwH/////////';
    const audioRes = await requestJson(baseUrl, '/chat/message', {
      method: 'POST',
      token: tokenA,
      body: {
        tipo: 'AUDIO',
        conteudoTexto: 'Desabafo em voz alta sobre ansiedade e falta de ar no peito',
        audioUrl: sampleAudioDataUri,
        audioDuration: 9,
        criseRelacionada: true,
      },
    });
    assert.strictEqual(audioRes.status, 201);
    assert.strictEqual(audioRes.data.userMessage.tipo, 'AUDIO');
    assert.strictEqual(audioRes.data.userMessage.audioDuration, 9);
    console.log('  ✔ Gravação e persistência de mensagem de áudio estilo WhatsApp validadas.');

    console.log('▶ [FUNCIONAL 7/8] Sincronização de fila offline (IndexedDB -> Backend)...');
    const syncRes = await requestJson(baseUrl, '/chat/sync', {
      method: 'POST',
      token: tokenA,
      body: {
        messages: [
          {
            tipo: 'TEXT',
            conteudoTexto: 'Mensagem escrita quando eu estava sem internet no celular.',
            criseRelacionada: false,
          },
        ],
      },
    });
    assert.strictEqual(syncRes.status, 200);
    assert.strictEqual(syncRes.data.synced.length, 1);
    console.log('  ✔ Sincronização offline concluída com sucesso.');

    console.log('▶ [FUNCIONAL 8/8] Relatório para PDF com indicação/diagnóstico de gatilhos...');
    const reportRes = await requestJson(baseUrl, '/chat/report-data', {
      token: tokenA,
    });
    assert.strictEqual(reportRes.status, 200);
    const report = reportRes.data.report;
    assert.strictEqual(report.friendName, 'Bia');
    assert.ok(report.days.length >= 1, 'Deve agrupar as conversas por data');
    assert.ok(
      report.topTriggers.length >= 2,
      'Deve identificar os gatilhos conversados (trabalho, sono, extravasar, ansiedade)'
    );
    assert.ok(
      report.days[0].dailySynthesis.includes('houve conversa sobre'),
      'Deve conter a síntese diária explicando os fatores que desencadearam a crise'
    );
    assert.ok(
      report.practicalSuggestions?.filmes?.length >= 1 &&
        report.practicalSuggestions?.livros?.length >= 1 &&
        report.practicalSuggestions?.caminhadas?.length >= 1,
      'Relatório deve incluir sugestões práticas (filmes, livros, músicas, exercícios e caminhadas)'
    );
    console.log('  ✔ Relatório estruturado com indicação de gatilhos e plano prático validado.');

    console.log('▶ [FUNCIONAL 9/10] Player por cantor (GET /api/music/random) + catálogo offline...');
    const randomMusicRes = await requestJson(
      baseUrl,
      '/api/music/random?artist=Ludovico%20Einaudi'
    );
    assert.strictEqual(randomMusicRes.status, 200);
    assert.ok(randomMusicRes.data.title && randomMusicRes.data.audioUrl);
    assert.ok(['deezer', 'itunes', 'local'].includes(randomMusicRes.data.source));

    const tracksRes = await requestJson(baseUrl, '/bot/tracks', { token: tokenA });
    assert.strictEqual(tracksRes.status, 200);
    assert.ok(Array.isArray(tracksRes.data.tracks) && tracksRes.data.tracks.length >= 6);
    console.log('  ✔ Endpoint GET /api/music/random (Deezer/iTunes/fallback) e catálogo offline validados.');

    console.log('▶ [FUNCIONAL 10/10] Persistência (/api/chat/history), tokens e reset total (DELETE /api/chat/history)...');
    const apiHistoryRes = await requestJson(baseUrl, '/api/chat/history', { token: tokenA });
    assert.strictEqual(apiHistoryRes.status, 200);
    assert.ok(apiHistoryRes.data.messages.length >= 4, 'Deve recuperar o histórico persistido em ordem cronológica');
    assert.ok(apiHistoryRes.data.tokenUsage?.dailyLimit > 0, 'Deve retornar estatística de tokens diários');

    const clearRes = await requestJson(baseUrl, '/api/chat/history', {
      method: 'DELETE',
      token: tokenA,
    });
    assert.strictEqual(clearRes.status, 200);
    assert.strictEqual(clearRes.data.cleared, true);

    const afterClearCount = await prisma.chatMessage.count({
      where: { userId: regRes.data.user.id },
    });
    assert.strictEqual(afterClearCount, 0, 'Após DELETE /api/chat/history o banco deve estar zerado para este userId');
    console.log('  ✔ Recuperação de histórico, controle de tokens e reset total validados.');

    console.log('▶ [FUNCIONAL 11/12] Rotinas: criação livre, alerta no horário e confirmação no Neon...');
    const nowRoutine = new Date();
    const hhmmNow = `${String(nowRoutine.getHours()).padStart(2, '0')}:${String(nowRoutine.getMinutes()).padStart(2, '0')}`;
    const createRoutineRes = await requestJson(baseUrl, '/api/routine/items', {
      method: 'POST',
      token: tokenA,
      body: {
        titulo: 'Pausa de respiração consciente',
        categoria: 'pausa',
        horario: hhmmNow,
        janelaMinutos: 30,
        diasSemana: [0, 1, 2, 3, 4, 5, 6],
      },
    });
    assert.strictEqual(createRoutineRes.status, 201);
    const createdRoutineId = createRoutineRes.data.routine.id as string;
    assert.ok(createdRoutineId);

    const listRoutinesRes = await requestJson(baseUrl, '/api/routine/items', { token: tokenA });
    assert.strictEqual(listRoutinesRes.status, 200);
    assert.ok(
      listRoutinesRes.data.dueRoutines.some((r: { id: string }) => r.id === createdRoutineId),
      'Rotina no horário atual deve aparecer em dueRoutines'
    );

    const confirmRoutineRes = await requestJson(
      baseUrl,
      `/api/routine/items/${createdRoutineId}/confirm`,
      {
        method: 'POST',
        token: tokenA,
        body: { status: 'CONFIRMED', nota: 'Concluída com tranquilidade' },
      }
    );
    assert.strictEqual(confirmRoutineRes.status, 201);
    assert.strictEqual(confirmRoutineRes.data.confirmation.status, 'CONFIRMED');
    assert.ok(confirmRoutineRes.data.neuralNode?.id, 'Confirmação deve criar nó na Rede Neural 3D');
    console.log('  ✔ Criação de rotina, alerta no horário e confirmação persistida validados.');

    console.log('▶ [FUNCIONAL 12/12] Nó automático do agente com descrição minimalista e insights...');
    const neuralGraphRes = await requestJson(baseUrl, '/api/neural/graph', { token: tokenA });
    assert.strictEqual(neuralGraphRes.status, 200);
    const graphNodes = neuralGraphRes.data.nodes as Array<{
      id: string;
      createdAt: string;
      description?: string;
      metadata?: Record<string, unknown>;
    }>;
    const agentNode = graphNodes.find((n) => n.metadata?.source === 'agent_chat');
    assert.ok(agentNode, 'Chamar o agente deve criar/atualizar automaticamente um nó na Rede Neural 3D');
    assert.ok(!Number.isNaN(new Date(agentNode.createdAt).getTime()), 'Nó deve conter createdAt válido');
    assert.ok(
      typeof agentNode.metadata?.minimalDescription === 'string' &&
        (agentNode.metadata.minimalDescription as string).length > 5,
      'Nó do agente deve conter descrição minimalista'
    );
    assert.ok(
      typeof agentNode.metadata?.practicalInsight === 'string' &&
        (agentNode.metadata.practicalInsight as string).length > 5,
      'Nó do agente deve conter insight prático'
    );
    console.log('  ✔ Nó automático do agente com data/hora, descrição minimalista e insights validado.');

    console.log('▶ [FUNCIONAL 13/13] Saída/Chegada de local dispara popup, edição e confirmação da linha do tempo...');
    // Cadastra Residência e Trabalho no perfil do Usuário A
    const locSetup = await requestJson(baseUrl, '/api/onboarding/locations', {
      method: 'PATCH',
      token: tokenA,
      body: {
        locationPermissionEnabled: true,
        savedLocations: [
          {
            id: 'loc-casa-e2e',
            category: 'RESIDENCIA',
            name: 'Casa Teste',
            latitude: -8.05,
            longitude: -34.9,
            radiusMeters: 150,
          },
          {
            id: 'loc-trab-e2e',
            category: 'TRABALHO',
            name: 'Escritório Teste',
            latitude: -8.07,
            longitude: -34.92,
            radiusMeters: 150,
          },
        ],
      },
    });
    assert.strictEqual(locSetup.status, 200);

    // 1. Está na Residência
    const pingHome = await requestJson(baseUrl, '/api/neural/location-ping', {
      method: 'POST',
      token: tokenA,
      body: { latitude: -8.05, longitude: -34.9, cooldownMinutes: 1 },
    });
    assert.strictEqual(pingHome.status, 200);

    // 2. Sai da Residência para ponto externo -> deve disparar popup LEFT_SAVED_LOCATION
    const pingLeftHome = await requestJson(baseUrl, '/api/neural/location-ping', {
      method: 'POST',
      token: tokenA,
      body: { latitude: -8.06, longitude: -34.91, cooldownMinutes: 1 },
    });
    assert.strictEqual(pingLeftHome.status, 200);
    assert.strictEqual(
      pingLeftHome.data.inAppPrompt?.triggerType,
      'LEFT_SAVED_LOCATION',
      'Sair de local cadastrado deve disparar popup contextual LEFT_SAVED_LOCATION'
    );

    // 3. Chega no Trabalho -> deve disparar popup SAVED_LOCATION
    const pingArriveWork = await requestJson(baseUrl, '/api/neural/location-ping', {
      method: 'POST',
      token: tokenA,
      body: { latitude: -8.07, longitude: -34.92, cooldownMinutes: 1 },
    });
    assert.strictEqual(pingArriveWork.status, 200);
    assert.strictEqual(
      pingArriveWork.data.inAppPrompt?.triggerType,
      'SAVED_LOCATION',
      'Chegar no Trabalho deve disparar popup contextual SAVED_LOCATION'
    );

    // 4. Edita e confirma a linha do tempo
    const editNodeRes = await requestJson(baseUrl, `/api/neural/nodes/${agentNode.id}`, {
      method: 'PATCH',
      token: tokenA,
      body: { label: 'Conversa revisada <script>alert(1)</script>' },
    });
    assert.strictEqual(editNodeRes.status, 200);
    assert.ok(!String(editNodeRes.data.node.label).includes('<script'));

    const confirmTimelineRes = await requestJson(baseUrl, '/api/neural/timeline/confirm', {
      method: 'POST',
      token: tokenA,
      body: { nodeIds: [agentNode.id] },
    });
    assert.strictEqual(confirmTimelineRes.status, 200);
    assert.strictEqual(confirmTimelineRes.data.confirmedCount, 1);
    assert.ok(confirmTimelineRes.data.confirmedAt, 'Deve retornar confirmedAt ISO');

    // Recarrega grafo para garantir persistência pós-F5 de status='confirmed' e confirmedAt
    const refreshedGraph = await requestJson(baseUrl, '/api/neural/graph', {
      method: 'GET',
      token: tokenA,
    });
    assert.strictEqual(refreshedGraph.status, 200);
    const confirmedNodeAfterReload = refreshedGraph.data.nodes.find(
      (n: { id: string }) => n.id === agentNode.id
    );
    assert.strictEqual(confirmedNodeAfterReload?.metadata?.status, 'confirmed');
    assert.ok(
      confirmedNodeAfterReload?.metadata?.confirmedAt,
      'metadata.confirmedAt deve persistir no PostgreSQL após recarregar'
    );

    // 5. Importação de histórico de rota (JSON/KML) para a linha do tempo
    const importRouteRes = await requestJson(baseUrl, '/api/neural/timeline/import-route', {
      method: 'POST',
      token: tokenA,
      body: {
        sourceFormat: 'json',
        points: [
          {
            latitude: -8.05,
            longitude: -34.9,
            label: 'Saída de Casa <script>x</script>',
            timestamp: '2026-12-09T11:00:00.000Z',
          },
          {
            latitude: -8.07,
            longitude: -34.92,
            label: 'Chegada no Trabalho',
            timestamp: '2026-12-09T11:30:00.000Z',
          },
        ],
      },
    });
    assert.strictEqual(importRouteRes.status, 201);
    assert.strictEqual(importRouteRes.data.importedCount, 2);
    assert.ok(!String(importRouteRes.data.createdNodes[0].label).includes('<script'));

    // 6. Valida confirmação INDIVIDUAL de atividade gatilho pendente (sem alterar outras atividades pendentes)
    const graphBeforeIndividual = await requestJson(baseUrl, '/api/neural/graph', {
      method: 'GET',
      token: tokenA,
    });
    assert.strictEqual(graphBeforeIndividual.status, 200);
    const pendingNodes = (graphBeforeIndividual.data.nodes as Array<{ id: string; type: string; label: string; metadata?: Record<string, unknown> }>).filter(
      (n) => n.metadata?.status === 'pending'
    );
    if (pendingNodes.length >= 2) {
      const targetTrigger =
        pendingNodes.find((n) => n.type === 'TRIGGER') ?? pendingNodes[0];
      const untouchedOther = pendingNodes.find((n) => n.id !== targetTrigger.id)!;

      const confirmSingleRes = await requestJson(
        baseUrl,
        `/api/neural/nodes/${targetTrigger.id}/status`,
        {
          method: 'PATCH',
          token: tokenA,
          body: { status: 'confirmed', note: 'Atividade realizada com calma.' },
        }
      );
      assert.strictEqual(confirmSingleRes.status, 200);
      assert.strictEqual(confirmSingleRes.data.node.metadata?.status, 'confirmed');
      assert.ok(confirmSingleRes.data.node.metadata?.confirmedAt);

      // Recarrega grafo (F5) e valida que apenas a atividade escolhida foi confirmada
      const graphAfterSingle = await requestJson(baseUrl, '/api/neural/graph', {
        method: 'GET',
        token: tokenA,
      });
      const confirmedOne = graphAfterSingle.data.nodes.find(
        (n: { id: string }) => n.id === targetTrigger.id
      );
      const stillPendingOne = graphAfterSingle.data.nodes.find(
        (n: { id: string }) => n.id === untouchedOther.id
      );
      assert.strictEqual(confirmedOne?.metadata?.status, 'confirmed');
      assert.strictEqual(
        stillPendingOne?.metadata?.status,
        'pending',
        'Confirmar uma atividade individualmente NÃO pode alterar outras atividades pendentes'
      );

      // Reabre individualmente e valida persistência
      const reopenRes = await requestJson(
        baseUrl,
        `/api/neural/nodes/${targetTrigger.id}/status`,
        {
          method: 'PATCH',
          token: tokenA,
          body: { status: 'pending' },
        }
      );
      assert.strictEqual(reopenRes.status, 200);
      assert.strictEqual(reopenRes.data.node.metadata?.status, 'pending');
    }

    // 7. Valida que o filtro da Bia remove perguntas repetitivas de encerramento por tempo
    const rawBiaWithClosing =
      'Que bom que você desabafou comigo, estou aqui com você. Você gostaria de continuar a conversa ou prefere dar tchau por causa do tempo?';
    const cleanedBia = stripRepetitiveClosingQuestion(rawBiaWithClosing);
    assert.ok(
      cleanedBia.includes('Que bom que você desabafou comigo'),
      'Conteúdo acolhedor da Bia deve ser preservado'
    );
    assert.ok(
      !/dar tchau|por causa do tempo/i.test(cleanedBia),
      'Pergunta repetitiva de encerramento por tempo deve ser removida'
    );
    console.log(
      '  ✔ Popup de saída/chegada, edição sanitizada, confirmação persistente, importação de rota e fluxo natural da Bia validados.'
    );

    // 8. Valida atualização segura de Perfil, Senha e E-mail (exigindo senha atual + bcrypt)
    const updateProfRes = await requestJson(baseUrl, '/auth/profile', {
      method: 'PATCH',
      token: tokenA,
      body: {
        nome: 'Ana Silva Atualizada',
        endereco: 'Rua da Calma, 100 - Recife',
      },
    });
    assert.strictEqual(updateProfRes.status, 200);
    assert.strictEqual(updateProfRes.data.user.endereco, 'Rua da Calma, 100 - Recife');

    const wrongPassChange = await requestJson(baseUrl, '/auth/account/password', {
      method: 'PATCH',
      token: tokenA,
      body: {
        senhaAtual: 'SenhaErrada999!',
        novaSenha: 'NovaSenhaForte123!',
        confirmarNovaSenha: 'NovaSenhaForte123!',
      },
    });
    assert.strictEqual(
      wrongPassChange.status,
      401,
      'Troca de senha com senha atual errada deve retornar HTTP 401'
    );

    const okPassChange = await requestJson(baseUrl, '/auth/account/password', {
      method: 'PATCH',
      token: tokenA,
      body: {
        senhaAtual: 'SenhaForte123!',
        novaSenha: 'NovaSenhaForte123!',
        confirmarNovaSenha: 'NovaSenhaForte123!',
      },
    });
    assert.strictEqual(okPassChange.status, 200);

    const wrongEmailChange = await requestJson(baseUrl, '/auth/account/email', {
      method: 'PATCH',
      token: tokenA,
      body: {
        senhaAtual: 'SenhaErrada999!',
        novoEmail: `novo.${userAEmail}`,
        confirmarEmail: `novo.${userAEmail}`,
      },
    });
    assert.strictEqual(wrongEmailChange.status, 401);

    const okEmailChange = await requestJson(baseUrl, '/auth/account/email', {
      method: 'PATCH',
      token: tokenA,
      body: {
        senhaAtual: 'NovaSenhaForte123!',
        novoEmail: `novo.${userAEmail}`,
        confirmarEmail: `novo.${userAEmail}`,
      },
    });
    assert.strictEqual(okEmailChange.status, 200);
    assert.strictEqual(okEmailChange.data.user.email, `novo.${userAEmail}`);
    testEmails.push(`novo.${userAEmail}`);

    // 9. Valida sincronização de colunas no Neon + Login completo após verificação anti-robô (sem erro P2022)
    await ensureDatabaseSchema(prisma, { force: true });
    const cols = await prisma.$queryRawUnsafe<Array<{ table_name: string; column_name: string }>>(
      `SELECT table_name::text AS table_name, column_name::text AS column_name FROM information_schema.columns WHERE table_schema = 'public' AND ((table_name = 'users' AND column_name IN ('endereco', 'foto_perfil')) OR (table_name = 'user_preferences' AND column_name = 'estilo_agente'));`
    );
    assert.strictEqual(
      cols.length,
      3,
      'Colunas users.endereco, users.foto_perfil e user_preferences.estilo_agente devem existir no PostgreSQL/Neon'
    );

    const loginAfterCaptcha = await requestJson(baseUrl, '/auth/login', {
      method: 'POST',
      body: {
        email: `novo.${userAEmail}`,
        senha: 'NovaSenhaForte123!',
        captchaToken: solveInternalCaptcha(),
      },
    });
    assert.strictEqual(
      loginAfterCaptcha.status,
      200,
      'Login após verificação anti-robô deve responder HTTP 200 sem erro P2022'
    );
    assert.ok(loginAfterCaptcha.data.token);
    assert.strictEqual(loginAfterCaptcha.data.user.endereco, 'Rua da Calma, 100 - Recife');
    console.log('  ✔ Colunas sincronizadas no Neon e login pós-captcha blindado contra P2022 validados.');

    // =========================================================================
    // 2. TESTES DE VULNERABILIDADE E SEGURANÇA
    // =========================================================================
    console.log('\n🔒 [SEGURANÇA 1/5] Bloqueio de acesso não autenticado a rotas privadas...');
    const unauthHistory = await requestJson(baseUrl, '/chat/history');
    const unauthReport = await requestJson(baseUrl, '/chat/report-data');
    const unauthRoutineItems = await requestJson(baseUrl, '/api/routine/items');
    assert.strictEqual(unauthHistory.status, 401);
    assert.strictEqual(unauthReport.status, 401);
    assert.strictEqual(unauthRoutineItems.status, 401);
    console.log('  ✔ Rotas privadas bloqueiam requisições sem JWT válido (401).');

    console.log('🔒 [SEGURANÇA 2/5] Prevenção contra IDOR (Isolamento entre usuários)...');
    const userBEmail = `teste.idor.${Date.now()}@respira.local`;
    testEmails.push(userBEmail);

    const regB = await requestJson(baseUrl, '/auth/register', {
      method: 'POST',
      body: {
        nome: 'Carlos Outro',
        email: userBEmail,
        senha: 'SenhaForte123!',
        confirmarSenha: 'SenhaForte123!',
        dataNascimento: '1995-02-10',
        captchaToken: solveInternalCaptcha(),
      },
    });
    const tokenB = regB.data.token as string;

    const reportB = await requestJson(baseUrl, '/chat/report-data', { token: tokenB });
    assert.strictEqual(reportB.status, 200);
    assert.strictEqual(
      reportB.data.report.totalMessages,
      0,
      'Usuário B NÃO pode ver nenhuma mensagem ou relatório do Usuário A (Zero IDOR)'
    );
    console.log('  ✔ Isolamento estrito de dados entre usuários confirmado (Zero IDOR).');

    console.log('🔒 [SEGURANÇA 3/5] Sanitização contra XSS no nome do amigo e entradas...');
    const xssNameRes = await requestJson(baseUrl, '/preferences/friend-name', {
      method: 'PATCH',
      token: tokenA,
      body: { nomeAmigo: '<script>alert("xss")</script>Rafa' },
    });
    assert.strictEqual(xssNameRes.status, 200);
    assert.ok(
      !xssNameRes.data.preferences.nomeAmigo.includes('<') &&
        !xssNameRes.data.preferences.nomeAmigo.includes('>'),
      'Caracteres perigosos de tags HTML devem ser removidos do nome do amigo'
    );
    console.log('  ✔ Sanitização contra injeção de tags/scripts no perfil validada.');

    console.log('🔒 [SEGURANÇA 4/5] Rejeição de payloads maliciosos ou abusivos de áudio...');
    const invalidAudioMime = await requestJson(baseUrl, '/chat/message', {
      method: 'POST',
      token: tokenA,
      body: {
        tipo: 'AUDIO',
        conteudoTexto: 'Tentativa de URI maliciosa',
        audioUrl: 'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==',
      },
    });
    assert.strictEqual(
      invalidAudioMime.status,
      400,
      'Deve rejeitar data URI que não seja audio/* (400)'
    );
    console.log('  ✔ Validação estrita de MIME Type de áudio confirmada.');

    console.log('🔒 [SEGURANÇA 5/5] Verificação de não exposição de chaves secretas no Frontend...');
    const frontendSrcDir = path.resolve(__dirname, '../../../frontend/src');
    const forbiddenSecrets = [
      'GEMINI_API_KEY',
      'OPENAI_API_KEY',
      'JWT_SECRET',
      'CAPTCHA_SECRET',
      'RESEND_API_KEY',
      'DATABASE_URL',
    ];

    function scanDir(dir: string) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          scanDir(fullPath);
        } else if (entry.isFile() && /\.(ts|tsx|js|jsx)$/.test(entry.name)) {
          const content = fs.readFileSync(fullPath, 'utf8');
          for (const secretName of forbiddenSecrets) {
            assert.ok(
              !content.includes(secretName),
              `Segredo de backend ${secretName} encontrado indevidamente em ${fullPath}`
            );
          }
        }
      }
    }

    scanDir(frontendSrcDir);
    console.log('  ✔ Nenhuma chave secreta de backend exposta no código do Frontend.');

    console.log('🔒 [SEGURANÇA 6/6] Blindagem de arquivos .env e credenciais no .gitignore...');
    const rootGitignorePath = path.resolve(__dirname, '../../../.gitignore');
    const backendGitignorePath = path.resolve(__dirname, '../../.gitignore');
    const frontendGitignorePath = path.resolve(__dirname, '../../../frontend/.gitignore');

    assert.ok(fs.existsSync(rootGitignorePath), '.gitignore na raiz deve existir');
    assert.ok(fs.existsSync(backendGitignorePath), 'backend/.gitignore deve existir');
    assert.ok(fs.existsSync(frontendGitignorePath), 'frontend/.gitignore deve existir');

    const rootGitignoreContent = fs.readFileSync(rootGitignorePath, 'utf8');
    assert.ok(
      rootGitignoreContent.includes('.env') &&
        rootGitignoreContent.includes('.env.*') &&
        rootGitignoreContent.includes('*.pem') &&
        rootGitignoreContent.includes('*.key'),
      '.gitignore deve bloquear arquivos .env, .env.*, certificados e chaves'
    );
    console.log('  ✔ Arquivos .gitignore (raiz, /backend e /frontend) auditados e blindados.');

    console.log('\n✅ TODOS OS 14 TESTES (8 FUNCIONAIS + 6 DE SEGURANÇA) PASSARAM COM SUCESSO!');
  } finally {
    if (testEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: testEmails } },
      });
    }
    server.close();
    await prisma.$disconnect();
  }
}

runSuite().catch((err) => {
  console.error('❌ Falha na suíte de testes:', err);
  process.exit(1);
});
