import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Eye,
  EyeOff,
  Home as HomeIcon,
  Lock,
  Mail,
  User,
  XCircle,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { HumanVerification } from '../components/auth/HumanVerification';
import { RespiraLogo } from '../components/brand/RespiraLogo';
import { useAuth } from '../contexts/AuthContext';
import { ApiError } from '../services/api';

export function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [dataNascimento, setDataNascimento] = useState('');
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaResetSignal, setCaptchaResetSignal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const hasConfirmInput = confirmarSenha.length > 0;
  const passwordsMatch = senha.length >= 6 && senha === confirmarSenha;
  const passwordsMismatch = hasConfirmInput && senha !== confirmarSenha;

  const canSubmit = Boolean(
    nome.trim().length >= 2 &&
      email.trim() &&
      passwordsMatch &&
      dataNascimento &&
      captchaToken &&
      !isSubmitting
  );

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!passwordsMatch) {
      setError('As senhas precisam coincidir e ter pelo menos 6 caracteres.');
      return;
    }
    if (!captchaToken) {
      setError('Conclua a verificação "Não sou um robô" antes de continuar.');
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      await register({
        nome,
        email,
        senha,
        confirmarSenha,
        dataNascimento,
        captchaToken,
      });
      navigate('/preferences', { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível concluir seu cadastro. Tente novamente.'
      );
      setCaptchaResetSignal((prev) => prev + 1);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full max-w-full items-center justify-center overflow-x-hidden bg-gradient-to-b from-[#060D1F] via-[#0B152B] to-[#102040] px-4 py-8">
      <div className="w-full max-w-md rounded-3xl border border-[#1E3560] bg-[#0B152B]/95 p-6 shadow-2xl backdrop-blur sm:p-7">
        <div className="mb-4 flex items-center justify-start">
          <Link
            to="/"
            data-testid="back-to-landing-button"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#1E3560] bg-[#102040] px-3 py-1.5 text-xs font-bold text-cyan-200 transition hover:border-cyan-400/60 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <HomeIcon className="h-3.5 w-3.5" />
            <span>Voltar para a Landing Page</span>
          </Link>
        </div>

        <div className="mb-6 text-center">
          <Link to="/" className="mx-auto mb-3 inline-flex justify-center">
            <RespiraLogo size={54} showHalo />
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-slate-100">
            Crie seu espaço de apoio
          </h1>
          <p className="mt-1.5 text-sm text-slate-300">
            Sua sessão ficará salva no celular para acesso imediato quando precisar.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="mb-1.5 block text-sm font-medium text-slate-200">
              Nome completo
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reg-name"
                type="text"
                required
                minLength={2}
                autoComplete="name"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Como podemos te chamar?"
                className="w-full rounded-2xl border border-[#1E3560] bg-[#102040] py-3 pl-10 pr-4 text-sm text-slate-100 placeholder:text-slate-400 outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/30"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1.5 block text-sm font-medium text-slate-200">
              E-mail
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@exemplo.com"
                className="w-full rounded-2xl border border-[#1E3560] bg-[#102040] py-3 pl-10 pr-4 text-sm text-slate-100 placeholder:text-slate-400 outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/30"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-dob" className="mb-1.5 block text-sm font-medium text-slate-200">
              Data de nascimento
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reg-dob"
                type="date"
                required
                max={new Date().toISOString().slice(0, 10)}
                value={dataNascimento}
                onChange={(e) => setDataNascimento(e.target.value)}
                className="w-full rounded-2xl border border-[#1E3560] bg-[#102040] py-3 pl-10 pr-4 text-sm text-slate-100 outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/30"
              />
            </div>
          </div>

          {/* Campo Senha com botão Mostrar/Ocultar */}
          <div>
            <label htmlFor="reg-password" className="mb-1.5 block text-sm font-medium text-slate-200">
              Senha
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="new-password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="Mínimo de 6 caracteres"
                className="w-full rounded-2xl border border-[#1E3560] bg-[#102040] py-3 pl-10 pr-12 text-sm text-slate-100 placeholder:text-slate-400 outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/30"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                className="absolute right-1 top-1/2 inline-flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 transition hover:text-cyan-300"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Campo Confirmar Senha em tempo real */}
          <div>
            <label
              htmlFor="reg-confirm-password"
              className="mb-1.5 block text-sm font-medium text-slate-200"
            >
              Confirmar Senha
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reg-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmarSenha}
                onChange={(e) => setConfirmarSenha(e.target.value)}
                placeholder="Repita sua senha"
                aria-invalid={passwordsMismatch}
                className={`w-full rounded-2xl border bg-[#102040] py-3 pl-10 pr-12 text-sm text-slate-100 placeholder:text-slate-400 outline-none transition focus:ring-2 ${
                  passwordsMismatch
                    ? 'border-rose-400 focus:border-rose-400 focus:ring-rose-500/30'
                    : passwordsMatch
                      ? 'border-emerald-400 focus:border-emerald-400 focus:ring-emerald-500/30'
                      : 'border-[#1E3560] focus:border-cyan-400 focus:ring-cyan-500/30'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={
                  showConfirmPassword
                    ? 'Ocultar confirmação de senha'
                    : 'Mostrar confirmação de senha'
                }
                className="absolute right-1 top-1/2 inline-flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 transition hover:text-cyan-300"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>

            {hasConfirmInput && (
              <p
                role="status"
                className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium ${
                  passwordsMatch ? 'text-emerald-400' : 'text-rose-300'
                }`}
              >
                {passwordsMatch ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    As senhas coincidem.
                  </>
                ) : (
                  <>
                    <XCircle className="h-3.5 w-3.5 shrink-0" />
                    As senhas não coincidem.
                  </>
                )}
              </p>
            )}
          </div>

          <HumanVerification
            onTokenChange={setCaptchaToken}
            resetSignal={captchaResetSignal}
          />

          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={!canSubmit}
            className="min-h-[48px] w-full rounded-2xl bg-cyan-600 px-4 py-3.5 text-sm font-semibold text-white shadow-md shadow-cyan-600/20 transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400 disabled:shadow-none"
          >
            {isSubmitting ? 'Criando conta...' : 'Criar conta e continuar'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-300">
          Já possui uma conta?{' '}
          <Link to="/login" className="font-semibold text-cyan-300 hover:underline">
            Fazer login
          </Link>
        </p>
      </div>
    </div>
  );
}
