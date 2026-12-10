import {
  Brain,
  Calendar,
  CalendarDays,
  Dumbbell,
  FileDown,
  FileText,
  Loader2,
} from 'lucide-react';
import { useState } from 'react';
import { api } from '../../services/api';
import {
  generateAndDownloadChatReportPdf,
  type PdfNeuralReportContext,
} from '../../services/pdfReportGenerator';
import type { ChatReportData, NeuralNode } from '../../types';
import { computeAnxietyIndex } from '../../utils/anxietyIndex';
import { analyzeWorkoutInput, isGymWorkoutNode } from '../../utils/workoutAnalyzer';
import { extractNodeLocation, isNodePending } from '../neural/neuralGraphUtils';

export type ReportSubgroupId = 'geral' | 'treinos' | 'neural' | 'diario' | 'mensal';

interface ReportsCenterPanelProps {
  userName: string;
  friendName: string;
}

function getTodayIsoDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function getCurrentMonthIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function buildFallbackBaseReport(
  userName: string,
  friendName: string,
  periodLabel: string,
  overallConclusion: string
): ChatReportData {
  return {
    generatedAt: new Date().toISOString(),
    periodLabel,
    userName,
    friendName,
    totalMessages: 0,
    totalAudioMessages: 0,
    totalCrisisMessages: 0,
    totalPanicActivations: 0,
    topTriggers: [],
    practicalSuggestions: {
      filmes: [],
      livros: [],
      musicas: [],
      exercicios: ['Respiração 4-7-8 (2 minutos)'],
      caminhadas: ['Caminhada leve ao ar livre'],
    },
    overallConclusion,
    disclaimer:
      'Relatório de apoio emocional do Respira. Não substitui avaliação ou acompanhamento profissional.',
    days: [],
  };
}

export function ReportsCenterPanel({ userName, friendName }: ReportsCenterPanelProps) {
  const [selectedDay, setSelectedDay] = useState(getTodayIsoDate());
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthIso());
  const [busySubgroup, setBusySubgroup] = useState<ReportSubgroupId | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleDownloadSubgroup = async (subgroup: ReportSubgroupId) => {
    if (busySubgroup) return;
    setBusySubgroup(subgroup);
    setStatusMessage(null);

    try {
      let filter: { startDate?: string; endDate?: string } | undefined;
      let periodLabel = 'Todos os dias registrados';

      if (subgroup === 'diario' && selectedDay) {
        filter = { startDate: selectedDay, endDate: selectedDay };
        periodLabel = `Relatório Diário — ${selectedDay.split('-').reverse().join('/')}`;
      } else if (subgroup === 'mensal' && /^\d{4}-\d{2}$/.test(selectedMonth)) {
        const [y, m] = selectedMonth.split('-').map(Number);
        const lastDay = new Date(y, m, 0).getDate();
        filter = {
          startDate: `${selectedMonth}-01`,
          endDate: `${selectedMonth}-${String(lastDay).padStart(2, '0')}`,
        };
        periodLabel = `Relatório Mensal — ${String(m).padStart(2, '0')}/${y}`;
      } else if (subgroup === 'treinos') {
        periodLabel = 'Relatório de Treinos da Academia';
      } else if (subgroup === 'neural') {
        periodLabel = 'Relatório da Rede Neural 3D';
      } else {
        periodLabel = 'Relatório Geral Consolidado';
      }

      const [chatRes, graphRes] = await Promise.all([
        api.getChatReportData(filter).catch(() => null),
        api.getNeuralGraph({ limit: 200 }).catch(() => null),
      ]);

      const allNodes: NeuralNode[] = graphRes?.nodes ?? [];
      let scopedNodes = allNodes;

      if (subgroup === 'treinos') {
        scopedNodes = allNodes.filter((n) => isGymWorkoutNode(n));
      } else if (subgroup === 'diario' && selectedDay) {
        scopedNodes = allNodes.filter((n) => n.createdAt.slice(0, 10) === selectedDay);
      } else if (subgroup === 'mensal' && selectedMonth) {
        scopedNodes = allNodes.filter((n) => n.createdAt.slice(0, 7) === selectedMonth);
      }

      const anxiety = computeAnxietyIndex({ nodes: scopedNodes });
      const topLocations = Array.from(
        new Set(
          scopedNodes
            .map((n) => extractNodeLocation(n)?.name)
            .filter((name): name is string => Boolean(name))
        )
      );
      const biaHighlights = scopedNodes
        .filter((n) => {
          const meta = (n.metadata ?? {}) as Record<string, unknown>;
          return meta.source === 'agent_conversation' || meta.source === 'chat_session';
        })
        .slice(-4)
        .map((n) => n.label);

      const confirmedCount = scopedNodes.filter((n) => !isNodePending(n)).length;

      let customConclusion =
        chatRes?.report.overallConclusion ??
        'Visão consolidada do seu acompanhamento emocional, rotinas e prevenção de ansiedade no Respira.';

      if (subgroup === 'treinos') {
        const workoutSummaries = scopedNodes.slice(0, 5).map((n) => {
          const analyzed = analyzeWorkoutInput({
            text: `${n.label} ${n.description ?? ''}`,
          });
          return `${n.label} (${n.createdAt.slice(0, 10)} • ${analyzed.calorieRange} • Músculos: ${analyzed.muscles.join(', ')})`;
        });
        customConclusion =
          workoutSummaries.length > 0
            ? `Treinos registrados no período (${scopedNodes.length}): ${workoutSummaries.join('; ')}. Benefício geral: liberação de endorfina e redução do estresse acumulado.`
            : 'Nenhum treino de academia registrado ainda. Anexe uma foto de treino na aba Treinos da Academia para enriquecer este relatório.';
      } else if (subgroup === 'neural') {
        customConclusion = `Mapa da Rede Neural 3D: ${scopedNodes.length} nó(s) mapeado(s), ${confirmedCount} confirmado(s) com selo verde e ${graphRes?.edges.length ?? 0} conexão(ões) sináptica(s).`;
      }

      const reportToExport: ChatReportData = chatRes?.report
        ? {
            ...chatRes.report,
            periodLabel,
            overallConclusion: customConclusion,
          }
        : buildFallbackBaseReport(userName, friendName, periodLabel, customConclusion);

      const neuralContext: PdfNeuralReportContext = {
        totalNodes: scopedNodes.length,
        totalEdges: graphRes?.edges.length ?? 0,
        confirmedRoutinesCount: confirmedCount,
        topLocations,
        biaCrossHighlights: biaHighlights,
        anxietyScore: anxiety.score,
        anxietyLevel: anxiety.level,
        preventiveInsight: anxiety.preventiveInsight,
      };

      const fileName = generateAndDownloadChatReportPdf(reportToExport, neuralContext);
      setStatusMessage(`PDF "${fileName}" gerado com o ícone oficial do Respira!`);
    } catch {
      setStatusMessage('Não foi possível gerar o relatório agora. Tente novamente.');
    } finally {
      setBusySubgroup(null);
    }
  };

  const subgroups: Array<{
    id: ReportSubgroupId;
    title: string;
    description: string;
    icon: typeof FileText;
    accent: string;
  }> = [
    {
      id: 'geral',
      title: 'Relatório Geral',
      description: 'Visão consolidada de bem-estar, rotinas, índice de ansiedade e insights.',
      icon: FileText,
      accent: 'text-sky-600 bg-sky-50 border-sky-200',
    },
    {
      id: 'treinos',
      title: 'Relatório de Treinos',
      description: 'Histórico de treinos anexados, exercícios, músculos, calorias e alívio na ansiedade.',
      icon: Dumbbell,
      accent: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    },
    {
      id: 'neural',
      title: 'Relatórios da Rede Neural',
      description: 'Nós, conexões, selos de confirmação, locais exatos e cruzamentos com a Bia.',
      icon: Brain,
      accent: 'text-indigo-700 bg-indigo-50 border-indigo-200',
    },
    {
      id: 'diario',
      title: 'Relatório Diário',
      description: 'Resumo detalhado dos eventos, treinos e reflexões do dia selecionado.',
      icon: Calendar,
      accent: 'text-cyan-700 bg-cyan-50 border-cyan-200',
    },
    {
      id: 'mensal',
      title: 'Relatório Mensal',
      description: 'Evolução consolidada de todo o mês selecionado para acompanhamento contínuo.',
      icon: CalendarDays,
      accent: 'text-teal-700 bg-teal-50 border-teal-200',
    },
  ];

  return (
    <div data-testid="reports-center-panel" className="space-y-4">
      <div className="rounded-2xl border border-calm-200 bg-calm-50/70 p-4 text-xs text-slate-700">
        Todos os relatórios incluem o <strong>ícone oficial do Respira</strong> no cabeçalho,
        quebra de linha limpa e download direto em PDF.
      </div>

      {statusMessage && (
        <p
          role="status"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800"
        >
          {statusMessage}
        </p>
      )}

      <div className="grid gap-3.5 sm:grid-cols-2">
        {subgroups.map((item) => {
          const Icon = item.icon;
          const isBusy = busySubgroup === item.id;
          return (
            <div
              key={item.id}
              data-testid={`report-subgroup-${item.id}`}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${item.accent}`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <h3 className="text-sm font-bold text-slate-800">{item.title}</h3>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.description}</p>

                {item.id === 'diario' && (
                  <input
                    type="date"
                    value={selectedDay}
                    onChange={(e) => setSelectedDay(e.target.value)}
                    aria-label="Escolher dia do relatório diário"
                    className="mt-2.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800"
                  />
                )}
                {item.id === 'mensal' && (
                  <input
                    type="month"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    aria-label="Escolher mês do relatório mensal"
                    className="mt-2.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800"
                  />
                )}
              </div>

              <button
                type="button"
                disabled={Boolean(busySubgroup)}
                onClick={() => void handleDownloadSubgroup(item.id)}
                data-testid={`download-report-${item.id}`}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-calm-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-calm-700 disabled:opacity-50"
              >
                {isBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileDown className="h-4 w-4" />
                )}
                <span>{isBusy ? 'Gerando PDF...' : 'Baixar PDF'}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
