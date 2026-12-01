import { Eye, EyeOff, KeyRound, Lock, LockOpen } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import {
  disableChatLock,
  enableOrUpdateChatLock,
  getChatLockConfig,
  setChatSessionUnlocked,
  verifyChatLockPassword,
  type ChatLockConfig,
} from '../../services/chatLockStore';

interface ChatLockSettingsCardProps {
  userId: string;
  onConfigChange?: (config: ChatLockConfig) => void;
}

export function ChatLockSettingsCard({
  userId,
  onConfigChange,
}: ChatLockSettingsCardProps) {
  const [config, setConfig] = useState<ChatLockConfig>(() => getChatLockConfig(userId));
  const [mode, setMode] = useState<'idle' | 'enable' | 'change' | 'disable'>('idle');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const resetForm = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setError(null);
  };

  const handleSelectWithoutPassword = () => {
    setFeedback(null);
    setError(null);
    if (!config.enabled) {
      setMode('idle');
      return;
    }
    resetForm();
    setMode('disable');
  };

  const handleSelectWithPassword = () => {
    setFeedback(null);
    setError(null);
    resetForm();
    setMode(config.enabled ? 'change' : 'enable');
  };

  const handleSubmit = async () => {
    setError(null);
    setFeedback(null);
    setIsSubmitting(true);

    try {
      if (mode === 'enable') {
        if (newPassword.trim().length < 4) {
          setError('Defina uma senha com pelo menos 4 caracteres.');
          return;
        }
        if (newPassword !== confirmPassword) {
          setError('A confirmação da senha não confere.');
          return;
        }
        const next = await enableOrUpdateChatLock(userId, newPassword);
        setChatSessionUnlocked(userId, true);
        setConfig(next);
        onConfigChange?.(next);
        resetForm();
        setMode('idle');
        setFeedback('Proteção por senha ativada para suas conversas.');
        return;
      }

      if (mode === 'change') {
        const ok = await verifyChatLockPassword(userId, currentPassword);
        if (!ok) {
          setError('Senha atual incorreta.');
          return;
        }
        if (newPassword.trim().length < 4) {
          setError('A nova senha deve ter pelo menos 4 caracteres.');
          return;
        }
        if (newPassword !== confirmPassword) {
          setError('A confirmação da nova senha não confere.');
          return;
        }
        const next = await enableOrUpdateChatLock(userId, newPassword);
        setChatSessionUnlocked(userId, true);
        setConfig(next);
        onConfigChange?.(next);
        resetForm();
        setMode('idle');
        setFeedback('Senha das conversas atualizada com sucesso.');
        return;
      }

      if (mode === 'disable') {
        const ok = await verifyChatLockPassword(userId, currentPassword);
        if (!ok) {
          setError('Digite a senha atual corretamente para desativar a proteção.');
          return;
        }
        const next = disableChatLock(userId);
        setConfig(next);
        onConfigChange?.(next);
        resetForm();
        setMode('idle');
        setFeedback('Proteção desativada. O acesso às conversas agora é direto (sem senha).');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      void handleSubmit();
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleSelectWithoutPassword}
          className={`flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 text-xs font-semibold transition ${
            !config.enabled && mode !== 'enable'
              ? 'border-calm-600 bg-calm-600 text-white shadow-sm'
              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-calm-50'
          }`}
        >
          <LockOpen className="h-4 w-4" />
          Sem senha
        </button>

        <button
          type="button"
          onClick={handleSelectWithPassword}
          className={`flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 text-xs font-semibold transition ${
            config.enabled || mode === 'enable'
              ? 'border-calm-600 bg-calm-600 text-white shadow-sm'
              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-calm-50'
          }`}
        >
          <Lock className="h-4 w-4" />
          Com senha
        </button>
      </div>

      {config.enabled && mode === 'idle' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <KeyRound className="h-3.5 w-3.5" />
            Proteção por senha ativa nas conversas
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSelectWithPassword}
              className="font-semibold text-calm-700 underline hover:text-calm-900"
            >
              Alterar senha
            </button>
            <button
              type="button"
              onClick={handleSelectWithoutPassword}
              className="font-semibold text-rose-700 underline hover:text-rose-900"
            >
              Desativar
            </button>
          </div>
        </div>
      )}

      {mode !== 'idle' && (
        <div className="space-y-2.5 rounded-2xl border border-calm-100 bg-calm-50/50 p-3.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-slate-700">
              {mode === 'enable'
                ? 'Definir senha para abrir as conversas'
                : mode === 'change'
                  ? 'Alterar senha das conversas'
                  : 'Confirmar senha atual para desativar'}
            </p>
            <button
              type="button"
              onClick={() => setShowPasswords((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-calm-700 hover:underline"
            >
              {showPasswords ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" /> Ocultar
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" /> Mostrar
                </>
              )}
            </button>
          </div>

          {(mode === 'change' || mode === 'disable') && (
            <input
              type={showPasswords ? 'text' : 'password'}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Senha atual"
              autoComplete="current-password"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-calm-500"
            />
          )}

          {(mode === 'enable' || mode === 'change') && (
            <>
              <input
                type={showPasswords ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Nova senha (mín. 4 caracteres)"
                autoComplete="new-password"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-calm-500"
              />
              <input
                type={showPasswords ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Confirmar nova senha"
                autoComplete="new-password"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-calm-500"
              />
            </>
          )}

          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setMode('idle');
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void handleSubmit()}
              className="rounded-xl bg-calm-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-calm-700 disabled:opacity-50"
            >
              {mode === 'disable' ? 'Desativar senha' : 'Salvar senha'}
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <p role="status" className="text-xs font-semibold text-emerald-700">
          {feedback}
        </p>
      )}
    </div>
  );
}
