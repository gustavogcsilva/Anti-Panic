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
  generateScopedReportPdf,
  type ScopedPdfReportInput,
  type ScopedReportType,
} from '../../services/pdfReportGenerator';
import type { ChatReportData, NeuralEdge, NeuralNode } from '../../types';
import { computeAnxietyIndex } from '../../utils/anxietyIndex';
import { analyzeWorkoutInput, isGymWorkoutNode } from '../../utils/workoutAnalyzer';
import {
  extractNodeLocation,
  formatNodeDateTime,
  isNodePending,
  NODE_CATEGORY_THEMES,
} from '../neural/neuralGraphUtils';

export type ReportSubgroupId = ScopedReportType;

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

/**
 * Monta um payload estritamente filtrado para cada subgrupo de relatório
 * (sem misturar blocos genéricos de outros módulos).
 */
export function buildScopedReportPayload(params: {
  scope: ScopedReportType;
  userName: string;
  friendName: string;
  nodes: NeuralNode[];
  edges: NeuralEdge[];
  chatReport?: ChatReportData | null;
  selectedDay?: string;
  selectedMonth?: string;
}): ScopedPdfReportInput {
  const { scope, userName, friendName, nodes, edges, chatReport, selectedDay, selectedMonth } =
    params;

  if (scope === 'treinos') {
    const workoutNodes = nodes
      .filter((n) => isGymWorkoutNode(n))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const confirmedWorkouts = workoutNodes.filter((n) => !isNodePending(n)).length;
    const allMuscles = new Set<string>();
    const workoutBlocks = workoutNodes.map((n, idx) => {
      const analysis = analyzeWorkoutInput({ text: `${n.label} ${n.description ?? ''}` });
      analysis.muscles.forEach((m) => allMuscles.add(m));
      const statusLabel = isNodePending(n) ? 'Pendente' : 'Confirmado';
      return `${idx + 1}. ${n.label} [${statusLabel}] — Data: ${formatNodeDateTime(
        n.createdAt
      )}\n   Exercícios: ${analysis.exercises.join(', ')}\n   Músculos: ${analysis.muscles.join(
        ', '
      )} | Calorias: ${analysis.calorieRange}\n   Benefício na ansiedade: ${
        analysis.anxietyBenefit
      }`;
    });

    return {
      scope: 'treinos',
      userName,
      friendName,
      periodLabel: 'Somente Treinos da Academia',
      kpis: [
        { label: 'Total de Treinos', value: String(workoutNodes.length) },
        { label: 'Confirmados', value: String(confirmedWorkouts) },
        { label: 'Grupos Musculares', value: String(allMuscles.size) },
        {
          label: 'Pendentes',
          value: String(Math.max(0, workoutNodes.length - confirmedWorkouts)),
        },
      ],
      sections: [
        {
          title: 'Histórico Exclusivo de Treinos da Academia',
          body:
            workoutBlocks.length > 0
              ? workoutBlocks.join('\n\n')
              : 'Nenhum treino de academia registrado ainda. Anexe a foto da sua ficha na aba Treinos da Academia.',
          tone: 'emerald',
        },
      ],
    };
  }

  if (scope === 'neural') {
    const confirmedNodes = nodes.filter((n) => !isNodePending(n)).length;
    const locations = Array.from(
      new Set(
        nodes
          .map((n) => extractNodeLocation(n)?.name)
          .filter((name): name is string => Boolean(name))
      )
    );
    const nodeLines = nodes.slice(-25).map((n, idx) => {
      const theme = NODE_CATEGORY_THEMES[n.type] ?? NODE_CATEGORY_THEMES.MOOD_CHECK;
      const loc = extractNodeLocation(n);
      const status = isNodePending(n) ? 'Pendente' : 'Confirmado';
      return `${idx + 1}. [${theme.label}] ${n.label} (${status}) — ${formatNodeDateTime(
        n.createdAt
      )}${loc ? ` • Local: ${loc.name}` : ''}`;
    });

    return {
      scope: 'neural',
      userName,
      friendName,
      periodLabel: 'Estrutura e Histórico da Rede Neural 3D',
      kpis: [
        { label: 'Nós Mapeados', value: String(nodes.length) },
        { label: 'Confirmados', value: String(confirmedNodes) },
        { label: 'Conexões', value: String(edges.length) },
        { label: 'Locais de Check-in', value: String(locations.length) },
      ],
      sections: [
        {
          title: 'Nós, Categorias, Locais e Selos de Confirmação',
          body:
            nodeLines.length > 0
              ? nodeLines.join('\n')
              : 'Nenhum nó registrado na Rede Neural 3D ainda.',
          tone: 'indigo',
        },
        {
          title: 'Locais de Check-in Mapeados',
          body:
            locations.length > 0
              ? locations.join(', ')
              : 'Nenhum local de check-in vinculado aos nós até o momento.',
          tone: 'sky',
        },
      ],
    };
  }

  if (scope === 'diario') {
    const day = selectedDay || getTodayIsoDate();
    const dayNodes = nodes.filter((n) => n.createdAt.slice(0, 10) === day);
    const dayWorkouts = dayNodes.filter((n) => isGymWorkoutNode(n));
    const anxiety = computeAnxietyIndex({ nodes: dayNodes });
    const formattedDay = day.split('-').reverse().join('/');

    return {
      scope: 'diario',
      userName,
      friendName,
      periodLabel: `Dia ${formattedDay}`,
      kpis: [
        { label: 'Eventos no Dia', value: String(dayNodes.length) },
        { label: 'Treinos no Dia', value: String(dayWorkouts.length) },
        { label: 'Confirmados', value: String(dayNodes.filter((n) => !isNodePending(n)).length) },
        { label: 'Índice Ansiedade', value: `${anxiety.score}/100` },
      ],
      sections: [
        {
          title: `Registros Exclusivos de ${formattedDay}`,
          body:
            dayNodes.length > 0
              ? dayNodes
                  .map(
                    (n, i) =>
                      `${i + 1}. ${formatNodeDateTime(n.createdAt)} — ${n.label} (${
                        isNodePending(n) ? 'Pendente' : 'Confirmado'
                      })`
                  )
                  .join('\n')
              : `Nenhum evento, check-in ou treino registrado especificamente em ${formattedDay}.`,
          tone: 'sky',
        },
        {
          title: 'Índice de Ansiedade & Recomendação do Dia',
          body: `Nível percebido: ${anxiety.level} (${anxiety.score}/100).\n${anxiety.preventiveInsight}`,
          tone: anxiety.level === 'alto' ? 'amber' : 'emerald',
        },
      ],
    };
  }

  if (scope === 'mensal') {
    const month = selectedMonth || getCurrentMonthIso();
    const monthNodes = nodes.filter((n) => n.createdAt.slice(0, 7) === month);
    const monthWorkouts = monthNodes.filter((n) => isGymWorkoutNode(n));
    const activeDays = new Set(monthNodes.map((n) => n.createdAt.slice(0, 10))).size;
    const [y, m] = month.split('-');
    const formattedMonth = `${m}/${y}`;

    return {
      scope: 'mensal',
      userName,
      friendName,
      periodLabel: `Mês ${formattedMonth}`,
      kpis: [
        { label: 'Registros no Mês', value: String(monthNodes.length) },
        { label: 'Dias Ativos', value: String(activeDays) },
        { label: 'Treinos no Mês', value: String(monthWorkouts.length) },
        {
          label: 'Confirmados',
          value: String(monthNodes.filter((n) => !isNodePending(n)).length),
        },
      ],
      sections: [
        {
          title: `Consolidado e Evolução de ${formattedMonth}`,
          body:
            monthNodes.length > 0
              ? `Você manteve ${activeDays} dia(s) ativo(s) em ${formattedMonth}, com ${monthNodes.length} registro(s) totais e ${monthWorkouts.length} treino(s) de academia.`
              : `Nenhum registro encontrado especificamente para o mês ${formattedMonth}.`,
          tone: 'emerald',
        },
      ],
    };
  }

  // Escopo 'geral': panorama completo da jornada
  const anxiety = computeAnxietyIndex({ nodes });
  const workouts = nodes.filter((n) => isGymWorkoutNode(n));
  const confirmed = nodes.filter((n) => !isNodePending(n)).length;

  return {
    scope: 'geral',
    userName,
    friendName,
    periodLabel: 'Panorama Geral Consolidado',
    kpis: [
      { label: 'Nós na Rede', value: String(nodes.length) },
      { label: 'Confirmados', value: String(confirmed) },
      { label: 'Treinos', value: String(workouts.length) },
      { label: 'Índice Ansiedade', value: `${anxiety.score}/100` },
    ],
    sections: [
      {
        title: 'Visão Integrada de Bem-Estar e Ansiedade',
        body: `${
          chatReport?.overallConclusion ??
          'Panorama consolidado das suas rotinas, treinos, check-ins e prevenção de crises no Respira.'
        }\n\nÍndice atual de ansiedade: ${anxiety.score}/100 (${anxiety.level}). ${
          anxiety.preventiveInsight
        }`,
        tone: 'sky',
      },
      {
        title: 'Resumo de Rotinas, Treinos e Rede Neural',
        body: `Total de ${nodes.length} nó(s) e ${edges.length} conexão(ões) mapeadas, incluindo ${workouts.length} treino(s) de academia e ${confirmed} atividade(s) confirmada(s).`,
        tone: 'emerald',
      },
    ],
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
      const [graphRes, chatRes] = await Promise.all([
        api.getNeuralGraph({ limit: 200 }).catch(() => null),
        subgroup === 'geral'
          ? api.getChatReportData().catch(() => null)
          : Promise.resolve(null),
      ]);

      const payload = buildScopedReportPayload({
        scope: subgroup,
        userName,
        friendName,
        nodes: graphRes?.nodes ?? [],
        edges: graphRes?.edges ?? [],
        chatReport: chatRes?.report ?? null,
        selectedDay,
        selectedMonth,
      });

      const fileName = generateScopedReportPdf(payload);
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
      description: 'Panorama completo de bem-estar, ansiedade, rotinas, treinos e rede neural.',
      icon: FileText,
      accent: 'text-sky-600 bg-sky-50 border-sky-200',
    },
    {
      id: 'treinos',
      title: 'Relatório de Treinos',
      description: 'Exclusivo de treinos: exercícios, músculos, calorias e alívio na ansiedade.',
      icon: Dumbbell,
      accent: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    },
    {
      id: 'neural',
      title: 'Relatórios da Rede Neural',
      description: 'Exclusivo de nós: categorias, locais de check-in, confirmações e conexões.',
      icon: Brain,
      accent: 'text-indigo-700 bg-indigo-50 border-indigo-200',
    },
    {
      id: 'diario',
      title: 'Relatório Diário',
      description: 'Filtrado estritamente para os eventos e índice do dia selecionado.',
      icon: Calendar,
      accent: 'text-cyan-700 bg-cyan-50 border-cyan-200',
    },
    {
      id: 'mensal',
      title: 'Relatório Mensal',
      description: 'Consolidado estrito de métricas, frequência e evolução do mês selecionado.',
      icon: CalendarDays,
      accent: 'text-teal-700 bg-teal-50 border-teal-200',
    },
  ];

  return (
    <div data-testid="reports-center-panel" className="space-y-4">
      <div className="rounded-2xl border border-calm-200 bg-calm-50/70 p-4 text-xs text-slate-700">
        Cada relatório contém <strong>exclusivamente os dados do seu escopo</strong>, com o{' '}
        <strong>ícone oficial do Respira</strong> no cabeçalho e download direto em PDF.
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
