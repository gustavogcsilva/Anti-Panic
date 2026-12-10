import {
  AlertTriangle,
  ArrowDown,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudOff,
  Eye,
  EyeOff,
  FileDown,
  HeartHandshake,
  Loader2,
  Lock,
  LockOpen,
  Music2,
  Pencil,
  Search,
  Send,
  Sparkles,
  Trash2,
  Wifi,
  Wind,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import {
  getChatLockConfig,
  isChatSessionUnlocked,
  setChatSessionUnlocked,
  verifyChatLockPassword,
  type ChatLockConfig,
} from '../../services/chatLockStore';
import {
  buildOfflineFriendReply,
  buildOfflineOnDemandSuggestion,
  buildOfflineReportFromMessages,
  clearOfflineOutbox,
  enqueueOfflineMessage,
  getCachedMessages,
  getOfflineOutbox,
  saveCachedMessages,
} from '../../services/chatOfflineStore';
import {
  extractVisionPdfRecords,
  generateAndDownloadChatReportPdf,
  type PdfNeuralReportContext,
} from '../../services/pdfReportGenerator';
import { extractNodeLocation } from '../neural/neuralGraphUtils';
import { computeAnxietyIndex } from '../../utils/anxietyIndex';
import { recordBiaVent, shouldTrackAsVent } from '../../utils/biaFollowUp';
import type { ChatMessage, OnDemandSuggestionType } from '../../types';
import { ThemeToggleButton } from '../theme/ThemeToggleButton';
import { AudioMessageBubble } from './AudioMessageBubble';
import { AudioRecorderBar } from './AudioRecorderBar';
import { ChatLockSettingsCard } from './ChatLockSettingsCard';

interface FriendChatPanelProps {
  /** Indica se o chat foi aberto pelo Pop-up imediato do Botão de Pânico */
  isCrisisPopup?: boolean;
  /** Callback para fechar o modal quando usado como pop-up */
  onClose?: () => void;
}

const SUGGESTED_FRIEND_NAMES = ['Léo', 'Bia', 'Rafa', 'Nina', 'Dani', 'Caio'];

const QUICK_STARTER_PROMPTS = [
  'Estou sentindo muita ansiedade agora',
  'Quero desabafar sobre o meu dia',
  'Quero gritar e extravasar toda essa tensão',
  'Estou sobrecarregado(a) no trabalho e dormindo mal',
];

const ON_DEMAND_OPTIONS: Array<{
  type: OnDemandSuggestionType;
  label: string;
  loadingLabel: string;
}> = [
  { type: 'exercise', label: 'Exercício', loadingLabel: 'Gerando exercício...' },
  { type: 'book', label: 'Recomendação de livro', loadingLabel: 'Buscando livro...' },
  { type: 'music', label: 'Recomendação de música', loadingLabel: 'Buscando música...' },
];

function normalizeForSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatDayDividerLabel(isoDate: string): string {
  const todayIso = new Date().toISOString().slice(0, 10);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayIso = yesterday.toISOString().slice(0, 10);

  const [y, m, d] = isoDate.split('-');
  const brDate = `${d}/${m}/${y}`;

  if (isoDate === todayIso) return `Hoje • ${brDate}`;
  if (isoDate === yesterdayIso) return `Ontem • ${brDate}`;
  return brDate;
}

function formatMessageDateTime(iso: string): string {
  const date = new Date(iso);
  const dayMonth = date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
  });
  const time = date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${dayMonth} • ${time}`;
}

export function FriendChatPanel({
  isCrisisPopup = false,
  onClose,
}: FriendChatPanelProps) {
  const { user, updateLocalPreferences } = useAuth();
  const userId = user?.id ?? 'anonymous';
  const firstName = user?.nome?.split(' ')[0] ?? 'você';

  const [friendName, setFriendName] = useState<string>(
    user?.preferences?.nomeAmigo?.trim() || 'Amigo'
  );
  const [isEditingName, setIsEditingName] = useState(false);
  const [draftFriendName, setDraftFriendName] = useState(friendName);
  const [isSavingName, setIsSavingName] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [loadingSuggestionType, setLoadingSuggestionType] =
    useState<OnDemandSuggestionType | null>(null);
  const [requestedSuggestionsByMsgId, setRequestedSuggestionsByMsgId] = useState<
    Record<string, OnDemandSuggestionType[]>
  >({});
  const [isClearingHistory, setIsClearingHistory] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [pdfFilterMode, setPdfFilterMode] = useState<'all' | 'range'>('all');
  const [pdfStartDate, setPdfStartDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [pdfEndDate, setPdfEndDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [isOnline, setIsOnline] = useState<boolean>(() => navigator.onLine);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [tokenWarning, setTokenWarning] = useState<string | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  // Busca por palavra-chave na conversa
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);

  // Botão flutuante "Ir para o final da conversa"
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);

  // Acesso opcional por senha às conversas (com senha / sem senha)
  const [chatLockConfig, setChatLockConfig] = useState<ChatLockConfig>(() =>
    getChatLockConfig(userId)
  );
  const [isChatUnlocked, setIsChatUnlocked] = useState<boolean>(() =>
    isChatSessionUnlocked(userId)
  );
  const [unlockInput, setUnlockInput] = useState('');
  const [showUnlockPassword, setShowUnlockPassword] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [isVerifyingUnlock, setIsVerifyingUnlock] = useState(false);
  const [isLockSettingsOpen, setIsLockSettingsOpen] = useState(false);

  useEffect(() => {
    const cfg = getChatLockConfig(userId);
    setChatLockConfig(cfg);
    setIsChatUnlocked(isChatSessionUnlocked(userId));
  }, [userId]);

  const handleUnlockChat = async (event: FormEvent) => {
    event.preventDefault();
    if (!unlockInput.trim()) {
      setUnlockError('Digite a senha para acessar suas conversas.');
      return;
    }
    setIsVerifyingUnlock(true);
    setUnlockError(null);
    try {
      const ok = await verifyChatLockPassword(userId, unlockInput);
      if (!ok) {
        setUnlockError('Senha incorreta. Tente novamente.');
        return;
      }
      setChatSessionUnlocked(userId, true);
      setIsChatUnlocked(true);
      setUnlockInput('');
    } finally {
      setIsVerifyingUnlock(false);
    }
  };

  const handleLockChatNow = () => {
    setChatSessionUnlocked(userId, false);
    setIsChatUnlocked(false);
    setIsLockSettingsOpen(false);
    setUnlockInput('');
    setUnlockError(null);
  };

  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const messageNodeRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    window.requestAnimationFrame(() => {
      const container = messagesContainerRef.current;
      if (container) {
        container.scrollTo({
          top: container.scrollHeight,
          behavior,
        });
      }
      messagesEndRef.current?.scrollIntoView({ behavior, block: 'end' });
      setShowScrollToBottom(false);
    });
  }, []);

  const handleMessagesScroll = useCallback(() => {
    const container = messagesContainerRef.current;
    if (!container) return;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    setShowScrollToBottom(distanceFromBottom > 90);
  }, []);

  // Resultados da busca por palavra-chave
  const trimmedSearch = searchQuery.trim();
  const matchedMessageIds = useMemo(() => {
    if (!trimmedSearch) return [];
    const normalizedNeedle = normalizeForSearch(trimmedSearch);
    return messages
      .filter((msg) =>
        normalizeForSearch(msg.conteudoTexto || '').includes(normalizedNeedle)
      )
      .map((msg) => msg.id);
  }, [messages, trimmedSearch]);

  const activeMatchedMessageId =
    matchedMessageIds.length > 0
      ? matchedMessageIds[activeMatchIndex % matchedMessageIds.length]
      : null;

  useEffect(() => {
    setActiveMatchIndex(0);
  }, [trimmedSearch]);

  useEffect(() => {
    if (!activeMatchedMessageId) return;
    const node = messageNodeRefs.current[activeMatchedMessageId];
    node?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeMatchedMessageId, activeMatchIndex]);

  useEffect(() => {
    if (isSearchOpen) {
      window.requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [isSearchOpen]);

  const navigateSearchMatch = (direction: 'prev' | 'next') => {
    if (matchedMessageIds.length === 0) return;
    setActiveMatchIndex((prev) => {
      if (direction === 'next') {
        return (prev + 1) % matchedMessageIds.length;
      }
      return (prev - 1 + matchedMessageIds.length) % matchedMessageIds.length;
    });
  };

  const renderHighlightedText = (text: string, isUser: boolean): ReactNode => {
    if (!trimmedSearch) return text;

    const regex = new RegExp(`(${escapeRegExp(trimmedSearch)})`, 'gi');
    const parts = text.split(regex);
    if (parts.length === 1) return text;

    return parts.map((part, idx) =>
      idx % 2 === 1 ? (
        <mark
          key={idx}
          className={`rounded px-0.5 font-semibold ${
            isUser
              ? 'bg-amber-300 text-slate-900'
              : 'bg-amber-200 text-slate-900'
          }`}
        >
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  useEffect(() => {
    if (user?.preferences?.nomeAmigo) {
      setFriendName(user.preferences.nomeAmigo);
      setDraftFriendName(user.preferences.nomeAmigo);
    }
  }, [user?.preferences?.nomeAmigo]);

  // Monitora conectividade online/offline
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Carrega histórico persistido no PostgreSQL (GET /api/chat/history) ou IndexedDB offline
  const loadConversation = useCallback(async () => {
    setIsLoadingHistory(true);
    setErrorBanner(null);

    const cached = await getCachedMessages(userId);
    if (cached.length > 0) {
      setMessages(cached);
    }

    if (!navigator.onLine) {
      if (cached.length === 0) {
        const offlineOpening: ChatMessage = {
          id: `offline-welcome-${Date.now()}`,
          remetente: 'FRIEND',
          tipo: 'TEXT',
          conteudoTexto: `Oi, ${firstName}! Mesmo sem internet agora, estou aqui com você. O que você está sentindo nesse momento? Vamos conversar.`,
          criseRelacionada: isCrisisPopup,
          criadoEm: new Date().toISOString(),
        };
        setMessages([offlineOpening]);
        await saveCachedMessages(userId, [offlineOpening]);
      }
      setIsLoadingHistory(false);
      return;
    }

    try {
      const historyResp = await api.getChatHistory({ crisis: isCrisisPopup });
      let nextMessages = historyResp.messages;
      setFriendName(historyResp.friendName || 'Amigo');
      setDraftFriendName(historyResp.friendName || 'Amigo');
      setTokenWarning(historyResp.tokenWarning ?? null);

      if (isCrisisPopup) {
        try {
          const welcomeResp = await api.createCrisisWelcome();
          const alreadyExists = nextMessages.some((m) => m.id === welcomeResp.message.id);
          if (!alreadyExists) {
            nextMessages = [...nextMessages, welcomeResp.message];
          }
        } catch {
          // Mantém histórico já carregado
        }
      }

      setMessages(nextMessages);
      await saveCachedMessages(userId, nextMessages);
    } catch {
      if (cached.length === 0) {
        const fallbackOpening: ChatMessage = {
          id: `local-welcome-${Date.now()}`,
          remetente: 'FRIEND',
          tipo: 'TEXT',
          conteudoTexto: `Oi, ${firstName}! Estou aqui com você. O que você está sentindo agora? Vamos conversar.`,
          criseRelacionada: isCrisisPopup,
          criadoEm: new Date().toISOString(),
        };
        setMessages([fallbackOpening]);
      }
    } finally {
      setIsLoadingHistory(false);
    }
  }, [firstName, isCrisisPopup, userId]);

  useEffect(() => {
    void loadConversation();
  }, [loadConversation]);

  // Scroll automático quando novas mensagens chegam (exceto se o usuário estiver buscando)
  useEffect(() => {
    if (messages.length > 0 && !trimmedSearch) {
      scrollToBottom('smooth');
    }
  }, [messages.length, scrollToBottom, trimmedSearch]);

  const handleClearHistory = async () => {
    if (isClearingHistory) return;
    const confirmed = window.confirm(
      'Deseja apagar toda a conversa e começar um assunto completamente novo do zero?'
    );
    if (!confirmed) return;

    setIsClearingHistory(true);
    setErrorBanner(null);

    try {
      await clearOfflineOutbox(userId);
      if (navigator.onLine) {
        await api.clearChatHistory();
      }
      setMessages([]);
      setRequestedSuggestionsByMsgId({});
      setTokenWarning(null);
      setSearchQuery('');
      await saveCachedMessages(userId, []);
      setStatusToast('Conversa apagada! Pode começar um novo assunto do zero.');
      window.setTimeout(() => setStatusToast(null), 3500);
    } catch {
      setErrorBanner('Não foi possível apagar a conversa agora. Tente novamente.');
    } finally {
      setIsClearingHistory(false);
    }
  };

  // Sincroniza fila offline (IndexedDB outbox) automaticamente quando a internet volta
  useEffect(() => {
    if (!isOnline) return;

    let cancelled = false;
    const syncPending = async () => {
      const outbox = await getOfflineOutbox(userId);
      if (outbox.length === 0 || cancelled) return;

      try {
        await api.syncOfflineChat(
          outbox.map((item) => ({
            tipo: item.tipo,
            conteudoTexto: item.conteudoTexto,
            audioUrl: item.audioUrl,
            audioDuration: item.audioDuration,
            criseRelacionada: item.criseRelacionada,
          }))
        );
        await clearOfflineOutbox(userId);
        const refreshed = await api.getChatHistory();
        if (!cancelled) {
          setMessages(refreshed.messages);
          await saveCachedMessages(userId, refreshed.messages);
          setStatusToast('Mensagens offline sincronizadas com sucesso!');
          window.setTimeout(() => setStatusToast(null), 3500);
        }
      } catch {
        // Tentará novamente na próxima reconexão
      }
    };

    void syncPending();
    return () => {
      cancelled = true;
    };
  }, [isOnline, userId]);

  const handleSaveFriendName = async (event?: FormEvent) => {
    event?.preventDefault();
    const cleaned = draftFriendName.trim();
    if (cleaned.length < 2) {
      setErrorBanner('Escolha um nome com pelo menos 2 letras para seu amigo(a).');
      return;
    }

    setIsSavingName(true);
    setErrorBanner(null);

    try {
      setFriendName(cleaned);
      setIsEditingName(false);

      if (navigator.onLine) {
        const { preferences } = await api.updateFriendName(cleaned);
        updateLocalPreferences(preferences);
      } else if (user?.preferences) {
        updateLocalPreferences({
          ...user.preferences,
          nomeAmigo: cleaned,
        });
      }

      setStatusToast(`Agora você está conversando com ${cleaned}!`);
      window.setTimeout(() => setStatusToast(null), 3000);
    } catch {
      setErrorBanner('Não foi possível salvar o nome agora, mas já atualizamos na conversa.');
    } finally {
      setIsSavingName(false);
    }
  };

  const dispatchMessage = async (params: {
    tipo: 'TEXT' | 'AUDIO';
    conteudoTexto: string;
    audioUrl?: string | null;
    audioDuration?: number | null;
  }) => {
    const { tipo, conteudoTexto, audioUrl, audioDuration } = params;
    setErrorBanner(null);
    setIsSending(true);

    const optimisticUserMsg: ChatMessage = {
      id: `local-user-${Date.now()}`,
      remetente: 'USER',
      tipo,
      conteudoTexto:
        conteudoTexto ||
        (tipo === 'AUDIO' ? '[Mensagem de voz enviada — desabafo em áudio]' : ''),
      audioUrl: audioUrl ?? null,
      audioDuration: audioDuration ?? null,
      criseRelacionada: isCrisisPopup,
      criadoEm: new Date().toISOString(),
      pendingSync: !navigator.onLine,
    };

    const withOptimistic = [...messages, optimisticUserMsg];
    setMessages(withOptimistic);
    scrollToBottom();

    // Registra o tema do desabafo para retorno acolhedor da Bia após 2h/3h (se não estiver pausado)
    if (shouldTrackAsVent(optimisticUserMsg.conteudoTexto, isCrisisPopup)) {
      recordBiaVent(userId, optimisticUserMsg.conteudoTexto, optimisticUserMsg.criadoEm);
    }

    if (!navigator.onLine) {
      await enqueueOfflineMessage({
        localId: optimisticUserMsg.id,
        userId,
        tipo,
        conteudoTexto: optimisticUserMsg.conteudoTexto,
        audioUrl: audioUrl ?? null,
        audioDuration: audioDuration ?? null,
        criseRelacionada: isCrisisPopup,
        criadoEm: optimisticUserMsg.criadoEm,
      });

      const offlineReply: ChatMessage = {
        id: `local-friend-${Date.now() + 1}`,
        remetente: 'FRIEND',
        tipo: 'TEXT',
        conteudoTexto: buildOfflineFriendReply({
          firstName,
          friendName,
          userText: optimisticUserMsg.conteudoTexto,
          tipo,
        }),
        criseRelacionada: isCrisisPopup,
        criadoEm: new Date().toISOString(),
      };

      const updatedOffline = [...withOptimistic, offlineReply];
      setMessages(updatedOffline);
      await saveCachedMessages(userId, updatedOffline);
      setIsSending(false);
      scrollToBottom();
      return;
    }

    try {
      const response = await api.sendChatMessage({
        tipo,
        conteudoTexto: optimisticUserMsg.conteudoTexto,
        audioUrl: audioUrl ?? null,
        audioDuration: audioDuration ?? null,
        criseRelacionada: isCrisisPopup,
      });

      const updatedOnline = [
        ...messages,
        response.userMessage,
        response.friendMessage,
      ];
      setMessages(updatedOnline);
      setTokenWarning(response.tokenWarning ?? null);
      await saveCachedMessages(userId, updatedOnline);
      window.dispatchEvent(new Event('respira:neural-updated'));
      scrollToBottom();
    } catch {
      await enqueueOfflineMessage({
        localId: optimisticUserMsg.id,
        userId,
        tipo,
        conteudoTexto: optimisticUserMsg.conteudoTexto,
        audioUrl: audioUrl ?? null,
        audioDuration: audioDuration ?? null,
        criseRelacionada: isCrisisPopup,
        criadoEm: optimisticUserMsg.criadoEm,
      });

      const fallbackReply: ChatMessage = {
        id: `local-friend-${Date.now() + 1}`,
        remetente: 'FRIEND',
        tipo: 'TEXT',
        conteudoTexto: buildOfflineFriendReply({
          firstName,
          friendName,
          userText: optimisticUserMsg.conteudoTexto,
          tipo,
        }),
        criseRelacionada: isCrisisPopup,
        criadoEm: new Date().toISOString(),
      };

      const updatedFallback = [
        ...messages,
        { ...optimisticUserMsg, pendingSync: true },
        fallbackReply,
      ];
      setMessages(updatedFallback);
      await saveCachedMessages(userId, updatedFallback);
      scrollToBottom();
    } finally {
      setIsSending(false);
    }
  };

  /**
   * Dispara sob demanda APENAS a sugestão clicada pelo usuário (Exercício, Livro ou Música),
   * economizando tokens nas respostas principais do bot.
   */
  const handleRequestOnDemandSuggestion = async (
    anchorMessageId: string,
    type: OnDemandSuggestionType
  ) => {
    if (isSending || loadingSuggestionType) return;

    setLoadingSuggestionType(type);
    setErrorBanner(null);

    try {
      if (!navigator.onLine) {
        const offlineSuggestion: ChatMessage = {
          id: `local-suggestion-${type}-${Date.now()}`,
          remetente: 'FRIEND',
          tipo: 'TEXT',
          conteudoTexto: buildOfflineOnDemandSuggestion(type, firstName),
          criseRelacionada: isCrisisPopup,
          criadoEm: new Date().toISOString(),
        };
        const updated = [...messages, offlineSuggestion];
        setMessages(updated);
        await saveCachedMessages(userId, updated);
      } else {
        const resp = await api.requestChatSuggestion(type);
        const updated = [...messages, resp.friendMessage];
        setMessages(updated);
        setTokenWarning(resp.tokenWarning ?? null);
        await saveCachedMessages(userId, updated);
      }

      setRequestedSuggestionsByMsgId((prev) => ({
        ...prev,
        [anchorMessageId]: Array.from(new Set([...(prev[anchorMessageId] ?? []), type])),
      }));
      scrollToBottom();
    } catch {
      const fallbackSuggestion: ChatMessage = {
        id: `local-suggestion-${type}-${Date.now()}`,
        remetente: 'FRIEND',
        tipo: 'TEXT',
        conteudoTexto: buildOfflineOnDemandSuggestion(type, firstName),
        criseRelacionada: isCrisisPopup,
        criadoEm: new Date().toISOString(),
      };
      const updated = [...messages, fallbackSuggestion];
      setMessages(updated);
      await saveCachedMessages(userId, updated);
      scrollToBottom();
    } finally {
      setLoadingSuggestionType(null);
    }
  };

  const handleSendText = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isSending) return;
    setInputText('');
    await dispatchMessage({
      tipo: 'TEXT',
      conteudoTexto: trimmed,
    });
  };

  const handleQuickPrompt = async (promptText: string) => {
    if (isSending) return;
    await dispatchMessage({
      tipo: 'TEXT',
      conteudoTexto: promptText,
    });
  };

  const handleSendAudio = async (payload: {
    audioDataUrl: string;
    durationSeconds: number;
    transcription: string;
  }) => {
    await dispatchMessage({
      tipo: 'AUDIO',
      conteudoTexto:
        payload.transcription || '[Mensagem de voz enviada — desabafo em áudio]',
      audioUrl: payload.audioDataUrl,
      audioDuration: payload.durationSeconds,
    });
  };

  const applyQuickPdfRange = (daysBack: number) => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - daysBack);
    setPdfFilterMode('range');
    setPdfStartDate(start.toISOString().slice(0, 10));
    setPdfEndDate(end.toISOString().slice(0, 10));
  };

  const handleDownloadPdfReport = async () => {
    if (isGeneratingPdf) return;

    if (pdfFilterMode === 'range' && pdfStartDate && pdfEndDate && pdfStartDate > pdfEndDate) {
      setErrorBanner('A data inicial não pode ser maior que a data final.');
      return;
    }

    const filter =
      pdfFilterMode === 'range'
        ? {
            startDate: pdfStartDate || undefined,
            endDate: pdfEndDate || undefined,
          }
        : undefined;

    setIsGeneratingPdf(true);
    setErrorBanner(null);

    try {
      if (navigator.onLine) {
        const [{ report }, neuralGraph, routinesData] = await Promise.all([
          api.getChatReportData(filter),
          api.getNeuralGraph({ limit: 100 }).catch(() => null),
          api.getRoutineItems().catch(() => null),
        ]);
        const neuralNodes = neuralGraph?.nodes ?? [];
        const visionRecords = extractVisionPdfRecords(neuralNodes);
        const scheduledRoutines = (routinesData?.routines ?? []).map((r) => ({
          titulo: r.titulo,
          frequencia: r.frequencia ?? 'daily',
          horario: r.horario,
          categoria: String(r.categoria),
          ativa: r.ativa,
        }));
        const anxiety = computeAnxietyIndex({ nodes: neuralNodes, messages });
        const topLocations = Array.from(
          new Set(
            neuralNodes
              .map((n) => extractNodeLocation(n)?.name)
              .filter((name): name is string => Boolean(name))
          )
        );
        const biaCrossHighlights = neuralNodes
          .filter((n) => {
            const meta = (n.metadata ?? {}) as Record<string, unknown>;
            return meta.source === 'agent_conversation' || meta.source === 'chat_session';
          })
          .slice(-3)
          .map((n) => n.label);
        const neuralContext: PdfNeuralReportContext | null = neuralGraph
          ? {
              totalNodes: neuralNodes.length,
              totalEdges: neuralGraph.edges.length,
              confirmedRoutinesCount: neuralNodes.filter((n) => n.type === 'HABIT').length,
              topLocations,
              biaCrossHighlights,
              anxietyScore: anxiety.score,
              anxietyLevel: anxiety.level,
              preventiveInsight: anxiety.preventiveInsight,
              workoutPhotoRecords: visionRecords.workoutPhotoRecords,
              bookPhotoRecords: visionRecords.bookPhotoRecords,
              scheduledRoutines,
            }
          : null;
        generateAndDownloadChatReportPdf(report, neuralContext);
      } else {
        const offlineReport = buildOfflineReportFromMessages({
          userName: user?.nome ?? firstName,
          friendName,
          messages,
          startDate: filter?.startDate,
          endDate: filter?.endDate,
        });
        const anxiety = computeAnxietyIndex({ messages });
        generateAndDownloadChatReportPdf(offlineReport, {
          totalNodes: 0,
          totalEdges: 0,
          anxietyScore: anxiety.score,
          anxietyLevel: anxiety.level,
          preventiveInsight: anxiety.preventiveInsight,
        });
      }
      setIsPdfModalOpen(false);
      setStatusToast('Relatório em PDF gerado com sucesso!');
      window.setTimeout(() => setStatusToast(null), 3500);
    } catch {
      const offlineReport = buildOfflineReportFromMessages({
        userName: user?.nome ?? firstName,
        friendName,
        messages,
        startDate: filter?.startDate,
        endDate: filter?.endDate,
      });
      generateAndDownloadChatReportPdf(offlineReport);
      setIsPdfModalOpen(false);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // Identifica a última mensagem enviada pelo bot para exibir as ações sob demanda
  const lastFriendMessageId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].remetente === 'FRIEND') {
        return messages[i].id;
      }
    }
    return null;
  }, [messages]);

  // Monitora índice de ansiedade nas conversas com a Bia e dispara popup preventivo em índice alto
  useEffect(() => {
    if (messages.length === 0) return;
    const assessment = computeAnxietyIndex({ messages });
    if (assessment.shouldTriggerPopup && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('respira:anxiety-alert', { detail: assessment })
      );
    }
  }, [messages]);

  // Se a proteção por senha estiver ativada e a sessão ainda não foi desbloqueada,
  // exige a digitação da senha antes de exibir qualquer conversa.
  if (chatLockConfig.enabled && !isChatUnlocked) {
    return (
      <div className="flex h-full min-h-0 w-full flex-col overflow-hidden rounded-3xl border border-calm-100 bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-calm-100 bg-gradient-to-r from-calm-700 to-calm-600 px-4 py-3 text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">Conversas protegidas</h2>
              <p className="text-xs text-calm-100">
                Acesso com senha ativado
              </p>
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar janela de conversa"
              className="rounded-xl bg-white/15 p-2 text-white transition hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </header>

        <div className="flex flex-1 flex-col items-center justify-center bg-gradient-to-b from-calm-50/60 via-white to-calm-50/40 px-6 py-8">
          <form
            onSubmit={(e) => void handleUnlockChat(e)}
            className="w-full max-w-sm space-y-4 rounded-3xl border border-calm-100 bg-white p-6 text-center shadow-lg"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-calm-100 text-calm-700">
              <Lock className="h-6 w-6" />
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-800">
                Digite sua senha para abrir o chat
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Suas conversas com {friendName} estão protegidas. Informe a senha cadastrada
                para continuar.
              </p>
            </div>

            <div className="relative">
              <input
                type={showUnlockPassword ? 'text' : 'password'}
                value={unlockInput}
                onChange={(e) => {
                  setUnlockInput(e.target.value);
                  setUnlockError(null);
                }}
                autoFocus
                placeholder="Digite a senha do chat..."
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/80 py-2.5 pl-4 pr-10 text-sm text-slate-800 outline-none focus:border-calm-500 focus:bg-white focus:ring-2 focus:ring-calm-200"
              />
              <button
                type="button"
                onClick={() => setShowUnlockPassword((v) => !v)}
                aria-label={showUnlockPassword ? 'Ocultar senha' : 'Mostrar senha'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showUnlockPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>

            {unlockError && (
              <p role="alert" className="text-xs font-medium text-rose-600">
                {unlockError}
              </p>
            )}

            <button
              type="submit"
              disabled={isVerifyingUnlock}
              className="w-full rounded-2xl bg-calm-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-calm-700 disabled:opacity-50"
            >
              {isVerifyingUnlock ? 'Verificando...' : 'Desbloquear conversas'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden rounded-3xl border border-calm-100 bg-white shadow-2xl">
      {/* Cabeçalho do Amigo */}
      <header className="border-b border-calm-100 bg-gradient-to-r from-calm-700 to-calm-600 px-4 py-3 text-white">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-white shadow-inner sm:h-11 sm:w-11">
              <HeartHandshake className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="truncate text-base font-bold tracking-tight">
                  {friendName}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setDraftFriendName(friendName);
                    setIsEditingName((prev) => !prev);
                  }}
                  title="Escolher ou editar o nome do seu amigo(a)"
                  aria-label="Editar nome do amigo"
                  className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2 py-0.5 text-[11px] font-medium text-calm-50 transition hover:bg-white/25"
                >
                  <Pencil className="h-3 w-3" />
                  <span className="hidden xs:inline">Mudar nome</span>
                </button>
              </div>

              <div className="mt-0.5 flex items-center gap-2 text-xs text-calm-100">
                {isOnline ? (
                  <span className="inline-flex items-center gap-1">
                    <Wifi className="h-3 w-3 text-emerald-300" />
                    Aqui com você • escuta acolhedora
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-200">
                    <CloudOff className="h-3 w-3" />
                    Modo Offline • salvando no celular
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Botão de Proteção por Senha (Com senha / Sem senha) */}
            <button
              type="button"
              onClick={() => setIsLockSettingsOpen(true)}
              title={
                chatLockConfig.enabled
                  ? 'Acesso com senha ativo — clique para gerenciar ou bloquear'
                  : 'Configurar acesso por senha às conversas'
              }
              aria-label="Configurar proteção por senha das conversas"
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                chatLockConfig.enabled
                  ? 'bg-emerald-400/25 text-emerald-100 hover:bg-emerald-400/35'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              {chatLockConfig.enabled ? (
                <Lock className="h-4 w-4" />
              ) : (
                <LockOpen className="h-4 w-4" />
              )}
              <span className="hidden lg:inline">
                {chatLockConfig.enabled ? 'Com senha' : 'Sem senha'}
              </span>
            </button>

            {/* Botão de Busca por Palavra-Chave */}
            <button
              type="button"
              onClick={() => {
                setIsSearchOpen((prev) => {
                  const next = !prev;
                  if (!next) setSearchQuery('');
                  return next;
                });
              }}
              title="Buscar palavra-chave na conversa"
              aria-label="Buscar na conversa"
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                isSearchOpen
                  ? 'bg-white text-calm-800 shadow-sm'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              <Search className="h-4 w-4" />
              <span className="hidden lg:inline">Buscar</span>
            </button>

            {isCrisisPopup && <ThemeToggleButton variant="headerDark" showLabel={false} />}

            <button
              type="button"
              onClick={() => void handleClearHistory()}
              disabled={isClearingHistory}
              title="Apagar conversa e começar um novo assunto do zero"
              aria-label="Apagar conversa"
              className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-2.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-500/80 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
              <span className="hidden md:inline">Apagar</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPdfModalOpen(true)}
              disabled={isGeneratingPdf}
              title="Filtrar por data e baixar Relatório de Conversas em PDF"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-2.5 py-2 text-xs font-semibold text-white transition hover:bg-white/25 disabled:opacity-50 sm:px-3"
            >
              <FileDown className="h-4 w-4" />
              <span className="hidden sm:inline">
                {isGeneratingPdf ? 'Gerando PDF...' : 'Relatório PDF'}
              </span>
              <span className="sm:hidden">PDF</span>
            </button>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                title="Voltar"
                aria-label="Fechar janela de conversa"
                className="rounded-xl bg-white/15 p-2 text-white transition hover:bg-white/25"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>

        {/* Painel expansível para personalizar o nome do amigo */}
        {isEditingName && (
          <form
            onSubmit={(e) => void handleSaveFriendName(e)}
            className="mt-3 rounded-2xl bg-calm-800/80 p-3 text-xs backdrop-blur"
          >
            <p className="mb-2 font-medium text-calm-100">
              Como você quer chamar seu amigo(a) de conversa?
            </p>
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              {SUGGESTED_FRIEND_NAMES.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setDraftFriendName(suggestion)}
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                    draftFriendName === suggestion
                      ? 'bg-white text-calm-800'
                      : 'bg-white/15 text-calm-50 hover:bg-white/25'
                  }`}
                >
                  {suggestion}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={60}
                value={draftFriendName}
                onChange={(e) => setDraftFriendName(e.target.value)}
                placeholder="Digite o nome do seu amigo(a)..."
                className="flex-1 rounded-xl border border-white/20 bg-white px-3 py-1.5 text-sm font-semibold text-slate-800 outline-none"
              />
              <button
                type="submit"
                disabled={isSavingName}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
              >
                <Check className="h-3.5 w-3.5" />
                Salvar
              </button>
            </div>
          </form>
        )}
      </header>

      {/* Barra de Busca por Palavra-Chave na Conversa */}
      {isSearchOpen && (
        <div className="flex flex-wrap items-center gap-2 border-b border-calm-100 bg-calm-50/90 px-3 py-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  navigateSearchMatch(e.shiftKey ? 'prev' : 'next');
                }
              }}
              placeholder="Buscar palavra-chave na conversa (ex: trabalho, sono, crise)..."
              className="w-full rounded-xl border border-calm-200 bg-white py-1.5 pl-8 pr-7 text-xs text-slate-800 outline-none focus:border-calm-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpar busca"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {trimmedSearch && (
            <div className="flex items-center gap-1">
              <span className="rounded-lg bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 border border-slate-200">
                {matchedMessageIds.length > 0
                  ? `${(activeMatchIndex % matchedMessageIds.length) + 1} de ${matchedMessageIds.length}`
                  : '0 resultados'}
              </span>
              <button
                type="button"
                disabled={matchedMessageIds.length === 0}
                onClick={() => navigateSearchMatch('prev')}
                title="Resultado anterior"
                aria-label="Resultado anterior"
                className="rounded-lg border border-calm-200 bg-white p-1 text-calm-800 transition hover:bg-calm-100 disabled:opacity-40"
              >
                <ChevronUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={matchedMessageIds.length === 0}
                onClick={() => navigateSearchMatch('next')}
                title="Próximo resultado"
                aria-label="Próximo resultado"
                className="rounded-lg border border-calm-200 bg-white p-1 text-calm-800 transition hover:bg-calm-100 disabled:opacity-40"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Notificações rápidas e Aviso Discreto de Tokens */}
      {tokenWarning && (
        <div
          role="status"
          className="flex items-center justify-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-800"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{tokenWarning}</span>
        </div>
      )}

      {statusToast && (
        <div className="bg-emerald-50 px-4 py-2 text-center text-xs font-semibold text-emerald-800">
          {statusToast}
        </div>
      )}

      {errorBanner && (
        <div className="bg-rose-50 px-4 py-2 text-center text-xs font-medium text-rose-700">
          {errorBanner}
        </div>
      )}

      {/* Área de Mensagens + Botão Flutuante "Ir para o final" */}
      <div className="relative flex-1 min-h-0">
        <div
          ref={messagesContainerRef}
          onScroll={handleMessagesScroll}
          className="h-full space-y-3.5 overflow-y-auto bg-gradient-to-b from-calm-50/60 via-white to-calm-50/40 px-4 py-4"
        >
          {isLoadingHistory ? (
            <div className="flex h-40 items-center justify-center text-xs text-slate-500">
              Preparando espaço de conversa com {friendName}...
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center gap-2 px-6 text-center text-xs text-slate-500">
              <HeartHandshake className="h-8 w-8 text-calm-500" />
              <p className="font-semibold text-slate-700">
                Nova conversa com {friendName}
              </p>
              <p>
                Escreva abaixo ou grave um áudio no microfone para começar um novo assunto do zero.
              </p>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isUser = msg.remetente === 'USER';
              const currentDayIso = msg.criadoEm.slice(0, 10);
              const prevDayIso = idx > 0 ? messages[idx - 1].criadoEm.slice(0, 10) : null;
              const showDayDivider = currentDayIso !== prevDayIso;
              const dateTimeLabel = formatMessageDateTime(msg.criadoEm);
              const isActiveSearchHit = activeMatchedMessageId === msg.id;
              const isAnySearchHit =
                Boolean(trimmedSearch) && matchedMessageIds.includes(msg.id);
              const isLatestFriendReply =
                !isUser && msg.id === lastFriendMessageId && !isSending;
              const requestedForThis = requestedSuggestionsByMsgId[msg.id] ?? [];

              return (
                <div key={msg.id}>
                  {/* Separador claro de Data */}
                  {showDayDivider && (
                    <div className="my-2 flex justify-center">
                      <span className="rounded-full border border-calm-100 bg-white/95 px-3 py-0.5 text-[11px] font-semibold text-slate-500 shadow-xs">
                        {formatDayDividerLabel(currentDayIso)}
                      </span>
                    </div>
                  )}

                  <div
                    ref={(el) => {
                      messageNodeRefs.current[msg.id] = el;
                    }}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm shadow-sm transition sm:max-w-[78%] ${
                        isUser
                          ? 'rounded-br-sm bg-calm-600 text-white'
                          : 'rounded-bl-sm border border-calm-100 bg-white text-slate-800'
                      } ${
                        isActiveSearchHit
                          ? 'ring-2 ring-amber-400 ring-offset-2'
                          : isAnySearchHit
                            ? 'ring-1 ring-amber-300'
                            : ''
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between gap-3">
                        <p
                          className={`text-[11px] font-bold ${
                            isUser ? 'text-calm-100' : 'text-calm-700'
                          }`}
                        >
                          {isUser ? 'Você' : friendName}
                        </p>
                        {msg.criseRelacionada && isUser && (
                          <span className="rounded-full bg-rose-500/25 px-2 py-0.5 text-[10px] font-semibold text-white">
                            Modo Crise
                          </span>
                        )}
                      </div>

                      {msg.tipo === 'AUDIO' ? (
                        <AudioMessageBubble
                          audioUrl={msg.audioUrl}
                          audioDuration={msg.audioDuration}
                          transcriptionText={msg.conteudoTexto}
                          isUser={isUser}
                        />
                      ) : (
                        <p className="whitespace-pre-wrap leading-relaxed">
                          {renderHighlightedText(msg.conteudoTexto, isUser)}
                        </p>
                      )}

                      <div
                        className={`mt-1.5 flex items-center justify-end gap-1.5 text-[10px] ${
                          isUser ? 'text-calm-100' : 'text-slate-400'
                        }`}
                      >
                        <span>{dateTimeLabel}</span>
                        {msg.pendingSync && (
                          <span
                            title="Salvo offline — será sincronizado quando a conexão voltar"
                            className="inline-flex items-center gap-0.5 text-amber-200"
                          >
                            <Clock className="h-3 w-3" />
                            offline
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Opções sob demanda após a resposta do bot (economia de tokens) */}
                    {isLatestFriendReply && (
                      <div className="mt-2 flex max-w-[92%] flex-wrap items-center gap-1.5 sm:max-w-[82%]">
                        <span className="w-full text-[11px] font-medium text-slate-500">
                          Quer complementar agora? Escolha sob demanda:
                        </span>
                        {ON_DEMAND_OPTIONS.map((option) => {
                          const isLoadingThis = loadingSuggestionType === option.type;
                          const alreadyRequested = requestedForThis.includes(option.type);
                          const Icon =
                            option.type === 'exercise'
                              ? Wind
                              : option.type === 'book'
                                ? BookOpen
                                : Music2;

                          return (
                            <button
                              key={option.type}
                              type="button"
                              disabled={Boolean(loadingSuggestionType) || alreadyRequested}
                              onClick={() =>
                                void handleRequestOnDemandSuggestion(msg.id, option.type)
                              }
                              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                                alreadyRequested
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : 'border-calm-200 bg-white text-calm-800 shadow-xs hover:border-calm-400 hover:bg-calm-50 disabled:opacity-50'
                              }`}
                            >
                              {isLoadingThis ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : alreadyRequested ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Icon className="h-3.5 w-3.5 text-calm-600" />
                              )}
                              <span>
                                {isLoadingThis ? option.loadingLabel : option.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {isSending && (
            <div className="flex items-start">
              <div className="rounded-2xl rounded-bl-sm border border-calm-100 bg-white px-4 py-2.5 text-xs font-medium text-calm-700 shadow-sm">
                {friendName} está te ouvindo e escrevendo...
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Botão flutuante "Ir para o final da conversa" */}
        {showScrollToBottom && (
          <button
            type="button"
            onClick={() => scrollToBottom('smooth')}
            aria-label="Ir para o final da conversa"
            className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-calm-200 bg-calm-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-calm-900/20 transition hover:bg-calm-700 active:scale-95"
          >
            <ArrowDown className="h-3.5 w-3.5" />
            <span>Ir para o final</span>
          </button>
        )}
      </div>

      {/* Sugestões rápidas de desabafo / acolhimento */}
      <div className="border-t border-calm-100 bg-calm-50/60 px-3 py-2">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-calm-700">
            <Sparkles className="h-3 w-3" />
            Desabafo rápido:
          </span>
          {QUICK_STARTER_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isSending}
              onClick={() => void handleQuickPrompt(prompt)}
              className="shrink-0 rounded-full border border-calm-200 bg-white px-3 py-1 text-xs font-medium text-calm-800 transition hover:bg-calm-100 disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Barra de digitação + Gravação de Áudio estilo WhatsApp */}
      <footer className="border-t border-calm-100 bg-white p-3">
        <form onSubmit={(e) => void handleSendText(e)} className="flex items-center gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={`Converse com ${friendName} ou grave um áudio no microfone...`}
            maxLength={2000}
            className="flex-1 rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-2.5 text-sm text-slate-800 outline-none transition focus:border-calm-500 focus:bg-white focus:ring-2 focus:ring-calm-200"
          />

          {inputText.trim().length > 0 ? (
            <button
              type="submit"
              disabled={isSending}
              aria-label="Enviar mensagem de texto"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-calm-600 text-white shadow-md shadow-calm-600/20 transition hover:bg-calm-700 active:scale-95 disabled:opacity-50"
            >
              <Send className="h-5 w-5" />
            </button>
          ) : (
            <AudioRecorderBar
              disabled={isSending}
              onSendAudio={handleSendAudio}
              onError={(msg) => setErrorBanner(msg)}
            />
          )}
        </form>
      </footer>

      {/* Modal de Configuração de Acesso por Senha (Com senha / Sem senha) */}
      {isLockSettingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Configurar acesso por senha às conversas"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl border border-calm-200 bg-white p-5 text-slate-800 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Lock className="h-5 w-5 text-calm-700" />
                <h3 className="text-base font-bold text-slate-800">
                  Acesso às Conversas
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsLockSettingsOpen(false)}
                aria-label="Fechar configurações de senha"
                className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 mb-3.5 text-xs leading-relaxed text-slate-600">
              Escolha se deseja abrir as conversas diretamente (<strong>sem senha</strong>) ou
              exigir uma senha antes de exibir o histórico (<strong>com senha</strong>).
            </p>

            <ChatLockSettingsCard
              userId={userId}
              onConfigChange={(nextConfig) => {
                setChatLockConfig(nextConfig);
                if (!nextConfig.enabled) {
                  setIsChatUnlocked(true);
                }
              }}
            />

            {chatLockConfig.enabled && (
              <div className="mt-4 border-t border-slate-100 pt-3 flex items-center justify-between">
                <span className="text-xs text-slate-500">
                  Quer ocultar o chat agora mesmo?
                </span>
                <button
                  type="button"
                  onClick={handleLockChatNow}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-900"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Bloquear agora
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal de Filtro por Data para Exportação do Relatório PDF */}
      {isPdfModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Configurar filtro do Relatório em PDF"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl border border-calm-200 bg-white p-5 text-slate-800 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-calm-700" />
                <h3 className="text-base font-bold text-slate-800">
                  Gerar Relatório em PDF
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsPdfModalOpen(false)}
                aria-label="Fechar filtro de PDF"
                className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <p className="text-xs text-slate-600">
                Escolha o período de conversas e observações que deseja incluir no relatório:
              </p>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPdfFilterMode('all')}
                  className={`rounded-2xl border px-3 py-2.5 text-xs font-semibold transition ${
                    pdfFilterMode === 'all'
                      ? 'border-calm-600 bg-calm-600 text-white shadow-sm'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-calm-50'
                  }`}
                >
                  Todos os dias
                </button>
                <button
                  type="button"
                  onClick={() => setPdfFilterMode('range')}
                  className={`rounded-2xl border px-3 py-2.5 text-xs font-semibold transition ${
                    pdfFilterMode === 'range'
                      ? 'border-calm-600 bg-calm-600 text-white shadow-sm'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-calm-50'
                  }`}
                >
                  Filtrar por data
                </button>
              </div>

              {pdfFilterMode === 'range' && (
                <div className="space-y-3 rounded-2xl border border-calm-100 bg-calm-50/50 p-3.5">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => applyQuickPdfRange(0)}
                      className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-calm-800 shadow-sm hover:bg-calm-100"
                    >
                      Hoje
                    </button>
                    <button
                      type="button"
                      onClick={() => applyQuickPdfRange(7)}
                      className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-calm-800 shadow-sm hover:bg-calm-100"
                    >
                      Últimos 7 dias
                    </button>
                    <button
                      type="button"
                      onClick={() => applyQuickPdfRange(30)}
                      className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-calm-800 shadow-sm hover:bg-calm-100"
                    >
                      Últimos 30 dias
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Data inicial
                      </label>
                      <input
                        type="date"
                        value={pdfStartDate}
                        max={new Date().toISOString().slice(0, 10)}
                        onChange={(e) => setPdfStartDate(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-calm-500"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Data final
                      </label>
                      <input
                        type="date"
                        value={pdfEndDate}
                        max={new Date().toISOString().slice(0, 10)}
                        onChange={(e) => setPdfEndDate(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-calm-500"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsPdfModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isGeneratingPdf}
                onClick={() => void handleDownloadPdfReport()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-calm-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-calm-700 disabled:opacity-50"
              >
                <FileDown className="h-4 w-4" />
                {isGeneratingPdf ? 'Gerando PDF...' : 'Gerar e Baixar PDF'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
