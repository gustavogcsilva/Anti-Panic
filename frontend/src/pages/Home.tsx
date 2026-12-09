import { Brain, MessageCircleHeart, RefreshCw, Volume2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { TrustedContactsCard } from '../components/contacts/TrustedContactsCard';
import { EmotionalInsightsPanel } from '../components/insights/EmotionalInsightsPanel';
import { AppHeader } from '../components/layout/AppHeader';
import { RelaxingMusicPlayer } from '../components/music/RelaxingMusicPlayer';
import { CrisisOverlay } from '../components/panic/CrisisOverlay';
import { useAuth } from '../contexts/AuthContext';
import { usePanicMode } from '../hooks/usePanicMode';
import { API_BASE_URL, api } from '../services/api';
import { getCachedMessages, saveCachedMessages } from '../services/chatOfflineStore';
import type { ChatMessage, TrustedContact } from '../types';

export function Home() {
  const { user, token } = useAuth();
  const userId = user?.id ?? 'anonymous';

  const {
    isCrisisActive,
    isSyncingAudio,
    isOnline,
    activatePanicMode,
    deactivatePanicMode,
    syncOfflineTracks,
  } = usePanicMode({
    apiBaseUrl: API_BASE_URL,
    authToken: token,
  });

  const friendName = user?.preferences?.nomeAmigo?.trim() || 'Amigo';

  const trustedContacts: TrustedContact[] = useMemo(() => {
    const prefs = user?.preferences;
    if (prefs?.contatosConfianca && prefs.contatosConfianca.length > 0) {
      return prefs.contatosConfianca;
    }
    if (prefs?.contatoEmergenciaTelefone) {
      return [
        {
          id: 'legacy-primary',
          nome: prefs.contatoEmergenciaNome || 'Contato de Confiança',
          telefone: prefs.contatoEmergenciaTelefone,
        },
      ];
    }
    return [];
  }, [user?.preferences]);

  const [historyMessages, setHistoryMessages] = useState<ChatMessage[]>([]);
  const [isLoadingInsights, setIsLoadingInsights] = useState(true);

  useEffect(() => {
    let active = true;
    const loadInsightsHistory = async () => {
      setIsLoadingInsights(true);
      const cached = await getCachedMessages(userId);
      if (active && cached.length > 0) {
        setHistoryMessages(cached);
      }

      if (navigator.onLine) {
        try {
          const resp = await api.getChatHistory();
          if (active) {
            setHistoryMessages(resp.messages);
            await saveCachedMessages(userId, resp.messages);
          }
        } catch {
          // Mantém cache local se offline ou em cold start
        }
      }

      if (active) {
        setIsLoadingInsights(false);
      }
    };

    void loadInsightsHistory();
    return () => {
      active = false;
    };
  }, [userId]);

  return (
    <div className="flex min-h-screen flex-col justify-between bg-gradient-to-b from-calm-50 via-white to-calm-100/70">
      {/* Menu Fixo no Topo */}
      <AppHeader />

      {/* Conteúdo Principal */}
      <main className="mx-auto my-6 flex w-full max-w-lg flex-col items-center space-y-6 px-4 text-center sm:px-5">
        <div className="flex flex-col items-center">
          <p className="mb-7 max-w-xs text-sm leading-relaxed text-slate-600">
            Sentindo a ansiedade subir? Toque no botão abaixo para ativar música acolhedora,
            vibração calma, respiração guiada e conversa imediata com{' '}
            <strong className="text-calm-800">{friendName}</strong>.
          </p>

          <div className="relative flex items-center justify-center">
            <span className="pointer-events-none absolute h-60 w-60 animate-breathe-soft rounded-full bg-calm-300/35" />
            <span className="pointer-events-none absolute h-52 w-52 rounded-full bg-calm-400/25" />

            <button
              type="button"
              onClick={() => void activatePanicMode()}
              className="relative z-10 flex h-44 w-44 flex-col items-center justify-center rounded-full bg-gradient-to-br from-calm-500 to-calm-700 text-white shadow-2xl shadow-calm-700/35 transition active:scale-95 hover:from-calm-600 hover:to-calm-800 focus:outline-none focus:ring-4 focus:ring-calm-300 sm:h-48 sm:w-48"
            >
              <Volume2 className="mb-2 h-9 w-9 sm:h-10 sm:w-10" />
              <span className="text-lg font-bold tracking-wide sm:text-xl">PRECISO DE</span>
              <span className="text-xl font-extrabold tracking-wider sm:text-2xl">CALMA</span>
            </button>
          </div>
        </div>

        {/* Player de Música Relaxante */}
        <div className="w-full pt-2">
          <div className="mb-2 flex items-center justify-between px-1">
            <h2 className="text-xs font-bold uppercase tracking-wider text-calm-700">
              Música Relaxante &amp; Offline
            </h2>
            {isOnline && (
              <button
                type="button"
                disabled={isSyncingAudio}
                onClick={() => void syncOfflineTracks()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-calm-700 hover:underline disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncingAudio ? 'animate-spin' : ''}`} />
                Renovar playlist
              </button>
            )}
          </div>

          <RelaxingMusicPlayer variant="full" />
        </div>

        {/* Card de Acesso Rápido ao Companheiro de Conversa */}
        <div className="w-full">
          <Link
            to="/chat"
            className="flex items-center justify-between gap-3 rounded-2xl border border-calm-200 bg-white/95 p-4 text-left shadow-sm transition hover:border-calm-400 hover:shadow-md"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-calm-100 text-calm-700">
                <MessageCircleHeart className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-800">
                  Conversar com {friendName}
                </p>
                <p className="text-xs text-slate-500">
                  Desabafe por texto ou áudio, busque mensagens e gere seu relatório em PDF
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-xl bg-calm-50 px-3 py-1.5 text-xs font-semibold text-calm-700">
              Abrir chat
            </span>
          </Link>
        </div>

        {/* Card de Acesso Rápido à Rede Neural 3D, Rotinas e Mapas */}
        <div className="w-full">
          <Link
            to="/neural"
            className="flex items-center justify-between gap-3 rounded-2xl border border-calm-200 bg-white/95 p-4 text-left shadow-sm transition hover:border-calm-400 hover:shadow-md"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-teal-400">
                <Brain className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-800">
                  Rede Neural 3D &amp; Rotinas
                </p>
                <p className="text-xs text-slate-500">
                  Visualize nós com data/hora, confirme rotinas e abra locais no mapa nativo
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-xl bg-calm-50 px-3 py-1.5 text-xs font-semibold text-calm-700">
              Explorar
            </span>
          </Link>
        </div>

        {/* Rede de Apoio: Múltiplos Contatos de Confiança (Ligação, SMS, WhatsApp) */}
        <div className="w-full">
          <TrustedContactsCard contacts={trustedContacts} />
        </div>

        {/* Mini Dashboard de Picos + Mini Calendário Emocional com Prefixos */}
        <EmotionalInsightsPanel
          messages={historyMessages}
          isLoading={isLoadingInsights}
        />
      </main>

      <footer className="mx-auto mt-4 w-full max-w-lg px-4 pb-6 text-center text-xs text-slate-500">
        Em caso de emergência emocional, você também pode ligar gratuitamente para o{' '}
        <a href="tel:188" className="font-semibold text-calm-700 underline">
          CVV (188)
        </a>{' '}
        a qualquer hora.
      </footer>

      {isCrisisActive && (
        <CrisisOverlay
          friendName={friendName}
          emergencyContactName={user?.preferences?.contatoEmergenciaNome}
          emergencyContactPhone={user?.preferences?.contatoEmergenciaTelefone}
          trustedContacts={trustedContacts}
          onStop={deactivatePanicMode}
        />
      )}
    </div>
  );
}
