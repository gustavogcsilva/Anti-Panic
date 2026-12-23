import { jsPDF } from 'jspdf';
import { MUSCLE_LABELS_PT } from '../components/vision/MuscleBodyMap';
import type { ChatReportData, NeuralNode, VisionAnalysisPayload } from '../types';
import { saveOrSharePdfDocument } from './capacitorBridge';

type RgbColor = [number, number, number];

export interface PdfWorkoutPhotoRecord {
  title: string;
  muscles: string[];
  purpose: string;
  anxietyBenefit: string;
  calories: string;
  date?: string;
}

export interface PdfBookPhotoRecord {
  title: string;
  basicSummary: string;
  opinionsAndReflections: string;
  date?: string;
}

export interface PdfScheduledRoutineRecord {
  titulo: string;
  frequencia: string;
  horario: string;
  categoria: string;
  ativa: boolean;
}

export interface PdfNeuralReportContext {
  totalNodes: number;
  totalEdges: number;
  confirmedRoutinesCount?: number;
  topLocations?: string[];
  biaCrossHighlights?: string[];
  anxietyScore?: number;
  anxietyLevel?: 'baixo' | 'moderado' | 'alto';
  preventiveInsight?: string;
  workoutPhotoRecords?: PdfWorkoutPhotoRecord[];
  bookPhotoRecords?: PdfBookPhotoRecord[];
  scheduledRoutines?: PdfScheduledRoutineRecord[];
}

export function extractVisionPdfRecords(nodes: NeuralNode[]): {
  workoutPhotoRecords: PdfWorkoutPhotoRecord[];
  bookPhotoRecords: PdfBookPhotoRecord[];
} {
  const workoutPhotoRecords: PdfWorkoutPhotoRecord[] = [];
  const bookPhotoRecords: PdfBookPhotoRecord[] = [];

  for (const node of nodes) {
    const meta = (node.metadata ?? {}) as Record<string, unknown>;
    const vision = meta.visionAnalysis as VisionAnalysisPayload | undefined;
    if (!vision || typeof vision !== 'object') continue;
    const dateLabel = new Date(node.createdAt).toLocaleDateString('pt-BR');

    if (vision.mode === 'workout') {
      const muscles = (vision.targetMuscles ?? vision.primaryMuscles ?? []).map(
        (m) => MUSCLE_LABELS_PT[m] ?? m
      );
      workoutPhotoRecords.push({
        title: vision.title || node.label,
        muscles,
        purpose: vision.purpose,
        anxietyBenefit: vision.anxietyBenefit,
        calories: vision.estimatedCaloriesRange,
        date: dateLabel,
      });
    } else if (vision.mode === 'book') {
      bookPhotoRecords.push({
        title: vision.title || node.label,
        basicSummary: vision.basicSummary,
        opinionsAndReflections: vision.opinionsAndReflections,
        date: dateLabel,
      });
    }
  }

  return { workoutPhotoRecords, bookPhotoRecords };
}

/**
 * Desenha o símbolo oficial do Respira (rede neural + sopro de ar) vetorialmente no cabeçalho do PDF.
 */
function drawRespiraPdfLogo(doc: jsPDF, x: number, y: number, sizeMm: number): void {
  const s = sizeMm / 64;
  // Base azul-índigo arredondada com borda ciano suave
  doc.setFillColor(30, 58, 138);
  doc.setDrawColor(125, 211, 252);
  doc.setLineWidth(0.35);
  doc.roundedRect(x, y, sizeMm, sizeMm, 3.2, 3.2, 'FD');

  // Sinapses da rede neural
  doc.setDrawColor(125, 211, 252);
  doc.setLineWidth(0.35);
  doc.line(x + 18 * s, y + 22 * s, x + 33 * s, y + 17 * s);
  doc.line(x + 33 * s, y + 17 * s, x + 46 * s, y + 25 * s);
  doc.line(x + 18 * s, y + 22 * s, x + 29 * s, y + 45 * s);
  doc.line(x + 33 * s, y + 17 * s, x + 29 * s, y + 45 * s);
  doc.line(x + 46 * s, y + 25 * s, x + 29 * s, y + 45 * s);

  // Fluxo contínuo de ar / sopro
  doc.setDrawColor(224, 242, 254);
  doc.setLineWidth(0.7);
  doc.line(x + 11 * s, y + 36 * s, x + 26 * s, y + 27 * s);
  doc.line(x + 26 * s, y + 27 * s, x + 41 * s, y + 37 * s);
  doc.line(x + 41 * s, y + 37 * s, x + 53 * s, y + 29 * s);

  // Onda secundária turquesa
  doc.setDrawColor(45, 212, 191);
  doc.setLineWidth(0.5);
  doc.line(x + 15 * s, y + 43 * s, x + 32 * s, y + 36 * s);
  doc.line(x + 32 * s, y + 36 * s, x + 52 * s, y + 39 * s);

  // Nós luminosos
  doc.setFillColor(56, 189, 248);
  doc.circle(x + 18 * s, y + 22 * s, 3.3 * s, 'F');
  doc.setFillColor(255, 255, 255);
  doc.circle(x + 33 * s, y + 17 * s, 3.8 * s, 'F');
  doc.setFillColor(45, 212, 191);
  doc.circle(x + 46 * s, y + 25 * s, 3.5 * s, 'F');
  doc.setFillColor(56, 189, 248);
  doc.circle(x + 29 * s, y + 45 * s, 3.2 * s, 'F');
}

/**
 * Gera e inicia o download do Relatório Profissional de Conversas, Rede Neural 3D e Gatilhos em PDF
 * do Respira, com ícone oficial no cabeçalho, quebra de linha automática e paginação limpa.
 */
export function generateAndDownloadChatReportPdf(
  report: ChatReportData,
  neuralContext?: PdfNeuralReportContext | null
): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 15;
  const contentWidth = pageWidth - marginX * 2;
  const topMarginY = 16;
  const bottomLimitY = pageHeight - 20;
  let cursorY = topMarginY;

  const ensureSpace = (neededMm: number) => {
    if (cursorY + neededMm > bottomLimitY) {
      doc.addPage();
      cursorY = topMarginY;
    }
  };

  /**
   * Quebra um texto respeitando parágrafos (\n) e largura útil exata em mm,
   * exigindo que fonte e tamanho já estejam aplicados antes da chamada.
   */
  const splitParagraphs = (text: string, maxWidthMm: number): string[] => {
    const clean = (text || '').replace(/\r\n/g, '\n').trim();
    if (!clean) return ['—'];

    const paragraphs = clean.split('\n');
    const result: string[] = [];

    for (const para of paragraphs) {
      const trimmed = para.trim();
      if (!trimmed) {
        result.push('');
        continue;
      }
      const wrapped = doc.splitTextToSize(trimmed, maxWidthMm) as string[];
      result.push(...wrapped);
    }

    return result.length > 0 ? result : ['—'];
  };

  /**
   * Desenha um título de seção com barra inferior estilizada.
   */
  const drawSectionHeading = (title: string) => {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    const headingLines = doc.splitTextToSize(title, contentWidth) as string[];
    const headingLineH = 5.2;

    for (const line of headingLines) {
      doc.text(line, marginX, cursorY);
      cursorY += headingLineH;
    }

    doc.setDrawColor(20, 184, 166);
    doc.setLineWidth(0.5);
    doc.line(marginX, cursorY - 2.5, marginX + Math.min(78, contentWidth), cursorY - 2.5);
    cursorY += 3.5;
  };

  /**
   * Desenha um card/retângulo informativo (Resumo, Visão, Observação, Aviso) com:
   * - fonte/tamanho definidos ANTES de splitTextToSize (sem erros de medição);
   * - quebra de linha automática com margem de segurança;
   * - paginação limpa: se o bloco não couber na página atual, avança de página;
   *   se ainda assim exceder a altura de uma página inteira, divide o card em fatias
   *   fechadas com "(continuação)" no topo da página seguinte, impedindo qualquer
   *   corte, sobreposição ou transbordamento.
   */
  const drawCardBox = (options: {
    title: string;
    body: string;
    fillColor: RgbColor;
    borderColor: RgbColor;
    accentColor: RgbColor;
    titleColor: RgbColor;
    bodyColor: RgbColor;
    bodyFontStyle?: 'normal' | 'italic' | 'bold';
    bodyFontSize?: number;
  }) => {
    const {
      title,
      body,
      fillColor,
      borderColor,
      accentColor,
      titleColor,
      bodyColor,
      bodyFontStyle = 'normal',
      bodyFontSize = 9,
    } = options;

    const padLeft = 7;
    const padRight = 5.5;
    const padTop = 5.2;
    const padBottom = 5.5;
    const innerWidth = contentWidth - padLeft - padRight;

    const titleFontSize = 9.5;
    const titleLineH = titleFontSize * 0.3528 * 1.42; // ~4.76mm
    const bodyLineH = bodyFontSize * 0.3528 * 1.48; // ~4.70mm para 9pt
    const gapTitleBody = 2.4;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(titleFontSize);
    const titleLines = splitParagraphs(title, innerWidth);

    doc.setFont('helvetica', bodyFontStyle);
    doc.setFontSize(bodyFontSize);
    const allBodyLines = splitParagraphs(body, innerWidth);

    const calcTotalHeight = (tLines: string[], bLines: string[]) =>
      padTop + tLines.length * titleLineH + gapTitleBody + bLines.length * bodyLineH + padBottom;

    const fullBoxHeight = calcTotalHeight(titleLines, allBodyLines);
    const maxSinglePageHeight = bottomLimitY - topMarginY;

    // Se o card inteiro cabe em uma página, mas não no espaço restante, pula para a próxima página
    if (fullBoxHeight <= maxSinglePageHeight && cursorY + fullBoxHeight > bottomLimitY) {
      doc.addPage();
      cursorY = topMarginY;
    }

    // Divide o corpo em fatias que cabem perfeitamente na página atual
    let lineIdx = 0;
    let chunkIndex = 0;

    while (lineIdx < allBodyLines.length || chunkIndex === 0) {
      const currentTitle = chunkIndex === 0 ? title : `${title} (continuação)`;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(titleFontSize);
      const currentTitleLines = splitParagraphs(currentTitle, innerWidth);

      const overhead =
        padTop + currentTitleLines.length * titleLineH + gapTitleBody + padBottom;
      let availableForBody = bottomLimitY - cursorY - overhead;

      // Se não couber nem 2 linhas na página atual, abre nova página antes de começar a fatia
      if (availableForBody < bodyLineH * 2) {
        doc.addPage();
        cursorY = topMarginY;
        availableForBody = bottomLimitY - cursorY - overhead;
      }

      const maxLinesInChunk = Math.max(1, Math.floor(availableForBody / bodyLineH));
      const chunkLines = allBodyLines.slice(lineIdx, lineIdx + maxLinesInChunk);
      lineIdx += chunkLines.length;

      const boxHeight = calcTotalHeight(currentTitleLines, chunkLines);

      // Fundo + borda externa
      doc.setFillColor(...fillColor);
      doc.setDrawColor(...borderColor);
      doc.setLineWidth(0.35);
      doc.roundedRect(marginX, cursorY, contentWidth, boxHeight, 2.2, 2.2, 'FD');

      // Faixa lateral de destaque
      doc.setFillColor(...accentColor);
      doc.roundedRect(marginX, cursorY, 2.3, boxHeight, 1, 1, 'F');

      // Renderiza título respeitando baseline exata
      let textY = cursorY + padTop + titleFontSize * 0.3528 * 0.9;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(titleFontSize);
      doc.setTextColor(...titleColor);
      for (const line of currentTitleLines) {
        doc.text(line, marginX + padLeft, textY);
        textY += titleLineH;
      }

      textY += gapTitleBody - 0.6;

      // Renderiza corpo linha a linha dentro da caixa
      doc.setFont('helvetica', bodyFontStyle);
      doc.setFontSize(bodyFontSize);
      doc.setTextColor(...bodyColor);
      for (const line of chunkLines) {
        if (line.length > 0) {
          doc.text(line, marginX + padLeft, textY);
        }
        textY += bodyLineH;
      }

      cursorY += boxHeight + 5.5;
      chunkIndex += 1;

      if (lineIdx >= allBodyLines.length) {
        break;
      }
    }
  };

  // =========================================================================
  // CABEÇALHO EXECUTIVO COM ÍCONE OFICIAL DO RESPIRA E ALTURA DINÂMICA
  // =========================================================================
  const emittedAt = new Date(report.generatedAt).toLocaleString('pt-BR');
  const periodText = report.periodLabel || 'Todos os dias registrados';

  const logoSizeMm = 14;
  const textStartX = marginX + 6 + logoSizeMm + 4.5;
  const headerInnerWidth = contentWidth - (logoSizeMm + 16.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  const headerTitleLines = splitParagraphs(
    'Respira — Relatório de Acompanhamento Emocional',
    headerInnerWidth
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.1);
  const headerMetaLines = splitParagraphs(
    `Usuário(a): ${report.userName}  •  Assistente: ${report.friendName}\nPeríodo do Relatório: ${periodText}`,
    headerInnerWidth
  );

  const headerHeight = Math.max(
    logoSizeMm + 12,
    6 +
      headerTitleLines.length * 6 +
      2 +
      headerMetaLines.length * 4.7 +
      5.5 +
      5
  );

  doc.setFillColor(15, 23, 42); // azul-índigo profundo oficial
  doc.roundedRect(marginX, cursorY, contentWidth, headerHeight, 3, 3, 'F');
  // Faixa superior ciano-turquesa
  doc.setFillColor(14, 165, 233);
  doc.roundedRect(marginX, cursorY, contentWidth, 2.2, 1.5, 1.5, 'F');

  // Ícone vetorial oficial do Respira no cabeçalho
  drawRespiraPdfLogo(doc, marginX + 5.5, cursorY + (headerHeight - logoSizeMm) / 2 + 0.6, logoSizeMm);

  let headerY = cursorY + 10;
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  for (const line of headerTitleLines) {
    doc.text(line, textStartX, headerY);
    headerY += 6;
  }

  headerY += 1.2;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.1);
  doc.setTextColor(224, 242, 254);
  for (const line of headerMetaLines) {
    doc.text(line, textStartX, headerY);
    headerY += 4.7;
  }

  doc.setFontSize(8.2);
  doc.setTextColor(153, 246, 228);
  doc.text(`Emitido em: ${emittedAt}`, textStartX, headerY + 1);

  cursorY += headerHeight + 6;

  // =========================================================================
  // 4 CARDS DE INDICADORES (KPI)
  // =========================================================================
  const kpiGap = 3.5;
  const kpiWidth = (contentWidth - kpiGap * 3) / 4;
  const kpiHeight = 19;
  const kpis = [
    { label: 'Total de Mensagens', value: String(report.totalMessages) },
    { label: 'Desabafos em Áudio', value: String(report.totalAudioMessages) },
    { label: 'Relatos em Crise', value: String(report.totalCrisisMessages) },
    { label: 'Botão de Pânico', value: String(report.totalPanicActivations) },
  ];

  kpis.forEach((kpi, index) => {
    const x = marginX + index * (kpiWidth + kpiGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, cursorY, kpiWidth, kpiHeight, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.5);
    doc.setTextColor(15, 118, 110);
    doc.text(kpi.value, x + kpiWidth / 2, cursorY + 8.8, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(71, 85, 105);
    doc.text(kpi.label, x + kpiWidth / 2, cursorY + 15, { align: 'center' });
  });

  cursorY += kpiHeight + 7;

  // =========================================================================
  // BLOCO EXECUTIVO: RESUMO E VISÃO GERAL (100% CONTIDO NO QUADRO)
  // =========================================================================
  const topTriggersBrief =
    report.topTriggers.length > 0
      ? `Principais fatores observados: ${report.topTriggers
          .slice(0, 3)
          .map((t) => `${t.label} (${t.occurrences} dia(s))`)
          .join('; ')}.`
      : 'Nenhum gatilho recorrente dominante foi registrado no período selecionado.';

  drawCardBox({
    title: 'Resumo e Visão Geral do Período',
    body: `${report.overallConclusion}\n\n${topTriggersBrief}`,
    fillColor: [240, 253, 250],
    borderColor: [94, 234, 212],
    accentColor: [13, 148, 136],
    titleColor: [17, 94, 89],
    bodyColor: [19, 78, 74],
    bodyFontStyle: 'normal',
    bodyFontSize: 8.9,
  });

  // =========================================================================
  // RESUMO EXECUTIVO DA REDE NEURAL 3D, ROTINAS, LOCAIS & CRUZAMENTO COM A BIA
  // =========================================================================
  if (neuralContext) {
    const neuralLines: string[] = [
      `Rede Neural 3D: ${neuralContext.totalNodes} nó(s) e ${neuralContext.totalEdges} conexão(ões) mapeada(s).`,
    ];
    if (typeof neuralContext.confirmedRoutinesCount === 'number') {
      neuralLines.push(
        `Rotinas/hábitos confirmados: ${neuralContext.confirmedRoutinesCount} registro(s).`
      );
    }
    if (typeof neuralContext.anxietyScore === 'number' && neuralContext.anxietyLevel) {
      neuralLines.push(
        `Índice atual de ansiedade/tensão: ${neuralContext.anxietyScore}/100 (nível ${neuralContext.anxietyLevel}).`
      );
    }
    if (neuralContext.topLocations && neuralContext.topLocations.length > 0) {
      neuralLines.push(
        `Locais de check-in registrados: ${neuralContext.topLocations.slice(0, 5).join(', ')}.`
      );
    }
    if (neuralContext.biaCrossHighlights && neuralContext.biaCrossHighlights.length > 0) {
      neuralLines.push(
        `Cruzamentos com conversas da Bia: ${neuralContext.biaCrossHighlights
          .slice(0, 3)
          .join(' | ')}.`
      );
    }
    if (neuralContext.preventiveInsight) {
      neuralLines.push(`Insight preventivo: ${neuralContext.preventiveInsight}`);
    }

    drawCardBox({
      title: 'Rede Neural 3D, Locais, Rotinas & Cruzamento com a Bia',
      body: neuralLines.join('\n'),
      fillColor: [240, 249, 255],
      borderColor: [125, 211, 252],
      accentColor: [14, 165, 233],
      titleColor: [3, 105, 161],
      bodyColor: [15, 23, 42],
      bodyFontStyle: 'normal',
      bodyFontSize: 8.8,
    });

    // Rotinas Diárias, Semanais e Mensais cadastradas
    if (neuralContext.scheduledRoutines && neuralContext.scheduledRoutines.length > 0) {
      const routineLines = neuralContext.scheduledRoutines.slice(0, 12).map((r) => {
        const freqPt =
          r.frequencia === 'monthly'
            ? 'Mensal'
            : r.frequencia === 'weekly'
              ? 'Semanal'
              : 'Diária';
        return `• ${r.titulo} [${freqPt} • ${r.horario} • ${r.categoria}]${
          r.ativa ? '' : ' (Pausada)'
        }`;
      });
      drawCardBox({
        title: 'Rotinas Programadas (Diária, Semanal e Mensal)',
        body: routineLines.join('\n'),
        fillColor: [240, 253, 244],
        borderColor: [134, 239, 172],
        accentColor: [16, 185, 129],
        titleColor: [6, 95, 70],
        bodyColor: [15, 23, 42],
        bodyFontSize: 8.6,
      });
    }

    // Registros de Treino analisados por Foto (Músculos, Propósito, Calorias e Benefício na Ansiedade)
    if (neuralContext.workoutPhotoRecords && neuralContext.workoutPhotoRecords.length > 0) {
      const workoutLines = neuralContext.workoutPhotoRecords.slice(0, 6).map((w) =>
        [
          `• ${w.title}${w.date ? ` (${w.date})` : ''}`,
          `  Músculos trabalhados: ${w.muscles.join(', ') || 'Corpo todo'}`,
          `  Para que serve: ${w.purpose}`,
          `  Calorias estimadas: ${w.calories}`,
          `  Benefício na ansiedade: ${w.anxietyBenefit}`,
        ].join('\n')
      );
      drawCardBox({
        title: 'Treinos & Exercícios Analisados por Foto (Mapa Muscular)',
        body: workoutLines.join('\n\n'),
        fillColor: [236, 254, 255],
        borderColor: [103, 232, 249],
        accentColor: [6, 182, 212],
        titleColor: [14, 116, 144],
        bodyColor: [15, 23, 42],
        bodyFontSize: 8.5,
      });
    }

    // Registros de Leitura analisados por Foto
    if (neuralContext.bookPhotoRecords && neuralContext.bookPhotoRecords.length > 0) {
      const bookLines = neuralContext.bookPhotoRecords.slice(0, 6).map((b) =>
        [
          `• ${b.title}${b.date ? ` (${b.date})` : ''}`,
          `  Resumo: ${b.basicSummary}`,
          `  Reflexões & bem-estar: ${b.opinionsAndReflections}`,
        ].join('\n')
      );
      drawCardBox({
        title: 'Leituras & Livros Analisados por Foto',
        body: bookLines.join('\n\n'),
        fillColor: [245, 243, 255],
        borderColor: [196, 181, 253],
        accentColor: [139, 92, 246],
        titleColor: [91, 33, 182],
        bodyColor: [15, 23, 42],
        bodyFontSize: 8.5,
      });
    }
  }

  // =========================================================================
  // SEÇÃO 1: HISTÓRICO CRONOLÓGICO E OBSERVAÇÕES DIÁRIAS
  // =========================================================================
  drawSectionHeading('1. Histórico Cronológico de Conversas e Resumo por Data');

  if (report.days.length === 0) {
    drawCardBox({
      title: 'Sem registros no período selecionado',
      body: `Nenhuma conversa foi encontrada para o filtro "${periodText}". Tente ampliar o intervalo de datas ou selecionar "Todos os dias".`,
      fillColor: [248, 250, 252],
      borderColor: [203, 213, 225],
      accentColor: [100, 116, 139],
      titleColor: [51, 65, 85],
      bodyColor: [71, 85, 105],
    });
  }

  for (const day of report.days) {
    ensureSpace(22);

    // Faixa de data do dia
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, cursorY, contentWidth, 8.8, 1.8, 1.8, 'FD');

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.4);
    const crisisLabel =
      day.crisisCount > 0 ? `   •   ${day.crisisCount} relato(s) durante Modo Crise` : '';
    doc.text(`Data: ${day.date}${crisisLabel}`, marginX + 4, cursorY + 5.9);
    cursorY += 12.8;

    // Mensagens do dia com quebra de linha segura
    for (const msg of day.messages) {
      const isUser = msg.remetente === 'USER';
      const senderLabel = isUser ? 'Você' : report.friendName;
      const typeTag =
        msg.tipo === 'AUDIO'
          ? ` [Áudio${msg.audioDuration ? ` ${msg.audioDuration}s` : ''}]`
          : '';
      const crisisTag = msg.criseRelacionada && isUser ? ' [Modo Crise]' : '';
      const headerPrefix = `[${msg.horario}] ${senderLabel}${typeTag}${crisisTag}: `;
      const fullLine = `${headerPrefix}${msg.conteudoTexto}`;

      doc.setFont('helvetica', isUser ? 'bold' : 'normal');
      doc.setFontSize(8.7);
      doc.setTextColor(isUser ? 15 : 51, isUser ? 118 : 65, isUser ? 110 : 85);

      const wrappedLines = splitParagraphs(fullLine, contentWidth - 6);
      const lineStep = 4.35;

      for (const line of wrappedLines) {
        ensureSpace(lineStep + 2);
        if (line.length > 0) {
          doc.text(line, marginX + 3, cursorY);
        }
        cursorY += lineStep;
      }
      cursorY += 1.6;
    }

    cursorY += 1.5;

    // Quadro de Resumo / Observação Diária de Gatilhos (100% ajustado)
    drawCardBox({
      title: `Resumo e Observação do Dia — ${day.date}`,
      body: day.dailySynthesis,
      fillColor: [255, 251, 235],
      borderColor: [252, 211, 77],
      accentColor: [217, 119, 6],
      titleColor: [146, 64, 14],
      bodyColor: [120, 53, 15],
      bodyFontStyle: 'normal',
      bodyFontSize: 8.8,
    });
  }

  // =========================================================================
  // SEÇÃO 2: VISÃO DE PADRÕES E FATORES DESENCADEANTES
  // =========================================================================
  drawSectionHeading('2. Visão de Padrões e Fatores Desencadeantes');

  if (report.topTriggers.length > 0) {
    for (const trigger of report.topTriggers) {
      drawCardBox({
        title: `Gatilho identificado (${trigger.occurrences} dia(s)): ${trigger.label}`,
        body: `Recomendação de apoio: ${trigger.recommendation}`,
        fillColor: [248, 250, 252],
        borderColor: [203, 213, 225],
        accentColor: [15, 118, 110],
        titleColor: [15, 118, 110],
        bodyColor: [51, 65, 85],
        bodyFontStyle: 'normal',
        bodyFontSize: 8.8,
      });
    }
  } else {
    drawCardBox({
      title: 'Visão de Gatilhos',
      body: 'Ainda não há gatilhos recorrentes suficientes registrados neste período para destacar padrões predominantes.',
      fillColor: [248, 250, 252],
      borderColor: [203, 213, 225],
      accentColor: [100, 116, 139],
      titleColor: [51, 65, 85],
      bodyColor: [71, 85, 105],
      bodyFontStyle: 'normal',
      bodyFontSize: 8.8,
    });
  }

  // =========================================================================
  // SEÇÃO 3: SUGESTÕES PRÁTICAS DE REGULAÇÃO
  // =========================================================================
  if (report.practicalSuggestions) {
    drawSectionHeading('3. Plano Prático de Acolhimento e Descompressão');

    const planSummary = [
      `• Filmes leves: ${report.practicalSuggestions.filmes.join(' | ')}`,
      `• Livros acolhedores: ${report.practicalSuggestions.livros.join(' | ')}`,
      `• Músicas e sons: ${report.practicalSuggestions.musicas.join(' | ')}`,
      `• Exercícios: ${report.practicalSuggestions.exercicios.join(' | ')}`,
      `• Caminhadas: ${report.practicalSuggestions.caminhadas.join(' | ')}`,
    ].join('\n');

    drawCardBox({
      title: 'Sugestões Personalizadas (Filmes, Livros, Músicas, Exercícios e Caminhadas)',
      body: planSummary,
      fillColor: [248, 250, 252],
      borderColor: [203, 213, 225],
      accentColor: [71, 85, 105],
      titleColor: [30, 41, 59],
      bodyColor: [51, 65, 85],
      bodyFontStyle: 'normal',
      bodyFontSize: 8.5,
    });
  }

  // =========================================================================
  // CAIXA DE OBSERVAÇÃO ÉTICA / AVISO IMPORTANTE
  // =========================================================================
  drawCardBox({
    title: 'Observação Importante / Aviso Ético',
    body: report.disclaimer,
    fillColor: [241, 245, 249],
    borderColor: [148, 163, 184],
    accentColor: [100, 116, 139],
    titleColor: [51, 65, 85],
    bodyColor: [71, 85, 105],
    bodyFontStyle: 'italic',
    bodyFontSize: 8.4,
  });

  // =========================================================================
  // RODAPÉ PROFISSIONAL COM NUMERAÇÃO EM TODAS AS PÁGINAS
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(100, 116, 139);
    const footerLeft = `Respira Emocional — Documento confidencial de apoio emocional (${periodText})`;
    const truncatedFooter =
      footerLeft.length > 92 ? `${footerLeft.slice(0, 89)}...` : footerLeft;
    doc.text(truncatedFooter, marginX, pageHeight - 8);
    doc.text(`Página ${page} de ${totalPages}`, pageWidth - marginX, pageHeight - 8, {
      align: 'right',
    });
  }

  const fileDate = report.generatedAt.slice(0, 10);
  const fileName = `relatorio-respira-${fileDate}.pdf`;
  saveOrSharePdfDocument(doc, fileName);
  return fileName;
}

export type ScopedReportType = 'geral' | 'treinos' | 'neural' | 'diario' | 'mensal';

export interface ScopedReportSection {
  title: string;
  body: string;
  tone?: 'sky' | 'emerald' | 'indigo' | 'amber' | 'slate';
}

export interface ScopedPdfReportInput {
  scope: ScopedReportType;
  userName: string;
  friendName: string;
  periodLabel: string;
  generatedAt?: string;
  kpis: Array<{ label: string; value: string }>;
  sections: ScopedReportSection[];
}

/**
 * Gera e baixa um relatório PDF estritamente direcionado ao escopo escolhido
 * (Treinos, Nós/Rede Neural, Geral, Diário ou Mensal), sempre com o ícone oficial do Respira.
 */
export function generateScopedReportPdf(input: ScopedPdfReportInput): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 15;
  const contentWidth = pageWidth - marginX * 2;
  const topMarginY = 16;
  const bottomLimitY = pageHeight - 20;
  let cursorY = topMarginY;

  const generatedIso = input.generatedAt ?? new Date().toISOString();
  const emittedAt = new Date(generatedIso).toLocaleString('pt-BR');

  const scopeTitles: Record<ScopedReportType, string> = {
    geral: 'Respira — Relatório Geral de Bem-Estar',
    treinos: 'Respira — Relatório de Treinos da Academia',
    neural: 'Respira — Relatório de Nós (Rede Neural 3D)',
    diario: 'Respira — Relatório Diário',
    mensal: 'Respira — Relatório Mensal',
  };

  const splitText = (text: string, maxWidthMm: number): string[] => {
    const clean = (text || '').replace(/\r\n/g, '\n').trim();
    if (!clean) return ['—'];
    const out: string[] = [];
    for (const para of clean.split('\n')) {
      const t = para.trim();
      if (!t) {
        out.push('');
      } else {
        out.push(...(doc.splitTextToSize(t, maxWidthMm) as string[]));
      }
    }
    return out.length > 0 ? out : ['—'];
  };

  // Cabeçalho com ícone vetorial oficial do Respira
  const logoSizeMm = 14;
  const textStartX = marginX + 6 + logoSizeMm + 4.5;
  const headerInnerWidth = contentWidth - (logoSizeMm + 16.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  const titleLines = splitText(scopeTitles[input.scope], headerInnerWidth);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const metaLines = splitText(
    `Usuário(a): ${input.userName}  •  Escopo: ${input.periodLabel}`,
    headerInnerWidth
  );
  const headerHeight = Math.max(
    logoSizeMm + 12,
    8 + titleLines.length * 5.8 + metaLines.length * 4.6 + 7
  );

  doc.setFillColor(15, 23, 42);
  doc.roundedRect(marginX, cursorY, contentWidth, headerHeight, 3, 3, 'F');
  doc.setFillColor(14, 165, 233);
  doc.roundedRect(marginX, cursorY, contentWidth, 2.2, 1.5, 1.5, 'F');
  drawRespiraPdfLogo(
    doc,
    marginX + 5.5,
    cursorY + (headerHeight - logoSizeMm) / 2 + 0.6,
    logoSizeMm
  );

  let hy = cursorY + 9.5;
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  for (const line of titleLines) {
    doc.text(line, textStartX, hy);
    hy += 5.8;
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(224, 242, 254);
  for (const line of metaLines) {
    doc.text(line, textStartX, hy);
    hy += 4.6;
  }
  doc.setFontSize(8);
  doc.setTextColor(153, 246, 228);
  doc.text(`Emitido em: ${emittedAt}`, textStartX, hy + 0.8);
  cursorY += headerHeight + 6;

  // KPIs do escopo
  const kpis = input.kpis.slice(0, 4);
  if (kpis.length > 0) {
    const kpiGap = 3.5;
    const kpiWidth = (contentWidth - kpiGap * (kpis.length - 1)) / kpis.length;
    const kpiHeight = 18;
    kpis.forEach((kpi, idx) => {
      const x = marginX + idx * (kpiWidth + kpiGap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.3);
      doc.roundedRect(x, cursorY, kpiWidth, kpiHeight, 2, 2, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.5);
      doc.setTextColor(15, 23, 42);
      doc.text(kpi.value, x + kpiWidth / 2, cursorY + 8.4, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.3);
      doc.setTextColor(71, 85, 105);
      doc.text(kpi.label, x + kpiWidth / 2, cursorY + 14.2, { align: 'center' });
    });
    cursorY += kpiHeight + 6.5;
  }

  // Seções exclusivas do escopo (com quebra de linha e paginação automática)
  const palette: Record<
    NonNullable<ScopedReportSection['tone']>,
    { fill: RgbColor; border: RgbColor; accent: RgbColor; title: RgbColor }
  > = {
    sky: {
      fill: [240, 249, 255],
      border: [125, 211, 252],
      accent: [14, 165, 233],
      title: [3, 105, 161],
    },
    emerald: {
      fill: [236, 253, 245],
      border: [110, 231, 183],
      accent: [16, 185, 129],
      title: [6, 95, 70],
    },
    indigo: {
      fill: [238, 242, 255],
      border: [165, 180, 252],
      accent: [79, 70, 229],
      title: [49, 46, 129],
    },
    amber: {
      fill: [255, 251, 235],
      border: [252, 211, 77],
      accent: [245, 158, 11],
      title: [146, 64, 14],
    },
    slate: {
      fill: [248, 250, 252],
      border: [203, 213, 225],
      accent: [100, 116, 139],
      title: [51, 65, 85],
    },
  };

  for (const sec of input.sections) {
    const colors = palette[sec.tone ?? 'sky'];
    const padLeft = 7;
    const padRight = 5.5;
    const padTop = 5;
    const padBottom = 5;
    const innerWidth = contentWidth - padLeft - padRight;
    const titleLineH = 4.7;
    const bodyLineH = 4.6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    const bLines = splitText(sec.body, innerWidth);

    let idx = 0;
    let chunk = 0;
    while (idx < bLines.length || chunk === 0) {
      const chunkTitle = chunk === 0 ? sec.title : `${sec.title} (continuação)`;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      const ctLines = splitText(chunkTitle, innerWidth);
      const overhead = padTop + ctLines.length * titleLineH + 2 + padBottom;
      let avail = bottomLimitY - cursorY - overhead;
      if (avail < bodyLineH * 2) {
        doc.addPage();
        cursorY = topMarginY;
        avail = bottomLimitY - cursorY - overhead;
      }
      const maxLines = Math.max(1, Math.floor(avail / bodyLineH));
      const slice = bLines.slice(idx, idx + maxLines);
      idx += slice.length;
      const boxH = padTop + ctLines.length * titleLineH + 2 + slice.length * bodyLineH + padBottom;

      doc.setFillColor(...colors.fill);
      doc.setDrawColor(...colors.border);
      doc.setLineWidth(0.35);
      doc.roundedRect(marginX, cursorY, contentWidth, boxH, 2.2, 2.2, 'FD');
      doc.setFillColor(...colors.accent);
      doc.roundedRect(marginX, cursorY, 2.3, boxH, 1, 1, 'F');

      let ty = cursorY + padTop + 3.1;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...colors.title);
      for (const l of ctLines) {
        doc.text(l, marginX + padLeft, ty);
        ty += titleLineH;
      }
      ty += 1.4;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(30, 41, 59);
      for (const l of slice) {
        if (l) doc.text(l, marginX + padLeft, ty);
        ty += bodyLineH;
      }

      cursorY += boxH + 5;
      chunk += 1;
      if (idx >= bLines.length) break;
    }
  }

  // Rodapé numerado
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Respira — ${scopeTitles[input.scope]} (${input.periodLabel})`.slice(0, 92),
      marginX,
      pageHeight - 8
    );
    doc.text(`Página ${p} de ${totalPages}`, pageWidth - marginX, pageHeight - 8, {
      align: 'right',
    });
  }

  const fileDate = generatedIso.slice(0, 10);
  const fileName = `relatorio-respira-${input.scope}-${fileDate}.pdf`;
  saveOrSharePdfDocument(doc, fileName);
  return fileName;
}
