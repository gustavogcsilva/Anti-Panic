import {
  Brain,
  HeartPulse,
  LogOut,
  MessageCircleHeart,
  SlidersHorizontal,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { RespiraLogo } from '../brand/RespiraLogo';
import { ThemeToggleButton } from '../theme/ThemeToggleButton';

export function AppHeader() {
  const { user, logout } = useAuth();
  const location = useLocation();

  const firstName = user?.nome?.split(' ')[0] ?? 'você';
  const friendName = user?.preferences?.nomeAmigo?.trim() || 'Amigo';

  const isHome = location.pathname === '/';
  const isChat = location.pathname === '/chat';
  const isNeural = location.pathname === '/neural';
  const isPrefs = location.pathname === '/preferences';

  return (
    <header className="sticky top-0 z-40 w-full border-b border-calm-100/90 bg-white/90 shadow-sm backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
        <Link to="/" className="flex min-w-0 items-center gap-2.5">
          <RespiraLogo size={34} />
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-calm-700">
              Respira
            </p>
            <h1 className="truncate text-sm font-bold text-slate-800 sm:text-base">
              Olá, {firstName}
            </h1>
          </div>
        </Link>

        <nav
          aria-label="Navegação principal"
          className="flex items-center gap-1.5 sm:gap-2"
        >
          <Link
            to="/"
            title="Início e Botão de Pânico"
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition sm:px-3 ${
              isHome
                ? 'bg-calm-600 text-white shadow-sm'
                : 'border border-calm-200 bg-white text-calm-800 hover:bg-calm-50'
            }`}
          >
            <HeartPulse className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Início</span>
          </Link>

          <Link
            to="/chat"
            title={`Conversar com ${friendName}`}
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition sm:px-3 ${
              isChat
                ? 'bg-calm-600 text-white shadow-sm'
                : 'border border-calm-200 bg-white text-calm-800 hover:bg-calm-50'
            }`}
          >
            <MessageCircleHeart className="h-4 w-4 shrink-0" />
            <span className="hidden xs:inline sm:inline">Chat</span>
          </Link>

          <Link
            to="/neural"
            title="Rede Neural 3D e Linha do Tempo"
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition sm:px-3 ${
              isNeural
                ? 'bg-calm-600 text-white shadow-sm'
                : 'border border-calm-200 bg-white text-calm-800 hover:bg-calm-50'
            }`}
          >
            <Brain className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Rede 3D</span>
          </Link>

          <Link
            to="/preferences"
            title="Preferências e Contatos de Confiança"
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition sm:px-3 ${
              isPrefs
                ? 'bg-calm-600 text-white shadow-sm'
                : 'border border-calm-200 bg-white text-calm-800 hover:bg-calm-50'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Preferências</span>
          </Link>

          <ThemeToggleButton showLabel={false} />

          <button
            type="button"
            onClick={logout}
            title="Sair da conta"
            aria-label="Sair da conta"
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 shadow-sm transition hover:bg-rose-50 hover:text-rose-600"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </nav>
      </div>
    </header>
  );
}
