import {
  Camera,
  Check,
  ContactRound,
  FileText,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  Menu,
  MessageCircleHeart,
  Music2,
  Pencil,
  Phone,
  Plus,
  Settings,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Trash2,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChatLockSettingsCard } from '../components/chat/ChatLockSettingsCard';
import { TrustedContactsCard } from '../components/contacts/TrustedContactsCard';
import { AppHeader } from '../components/layout/AppHeader';
import { SavedLocationsEditor } from '../components/location/SavedLocationsEditor';
import { ReportsCenterPanel } from '../components/reports/ReportsCenterPanel';
import { useAuth } from '../contexts/AuthContext';
import { ApiError, api } from '../services/api';
import { prefetchOfflineTracks } from '../services/audioCache';
import { compressImageFile } from '../services/imageCompression';
import type { AgentStyle, SavedLocation, TrustedContact } from '../types';
import {
  formatBrazilianPhoneInput,
  normalizeBrazilianPhoneForWhatsApp,
  pickContactFromDevice,
} from '../utils/phoneWhatsApp';

type MenuSectionId =
  | 'perfil'
  | 'conta'
  | 'preferencias'
  | 'contatos'
  | 'seguranca'
  | 'relatorios';

const MENU_SECTIONS: Array<{
  id: MenuSectionId;
  label: string;
  shortLabel: string;
  icon: typeof UserRound;
}> = [
  { id: 'perfil', label: 'Perfil', shortLabel: 'Perfil', icon: UserRound },
  { id: 'conta', label: 'Configurações da Conta', shortLabel: 'Conta', icon: Settings },
  { id: 'preferencias', label: 'Preferências & Agente (Bia)', shortLabel: 'Bia & Música', icon: Sparkles },
  { id: 'contatos', label: 'Contatos de Confiança', shortLabel: 'Contatos', icon: Users },
  { id: 'seguranca', label: 'Segurança & Privacidade', shortLabel: 'Segurança', icon: ShieldCheck },
  { id: 'relatorios', label: 'Relatórios Gerados', shortLabel: 'Relatórios', icon: FileText },
];

const AGENT_STYLES: Array<{
  id: AgentStyle;
  label: string;
  description: string;
}> = [
  {
    id: 'acolhedor',
    label: 'Mais calmo / acolhedor',
    description: 'Tom gentil, empático e tranquilo para desacelerar em momentos tensos.',
  },
  {
    id: 'pratico',
    label: 'Objetivo / prático',
    description: 'Direto ao ponto, focado em passos simples e ações rápidas de alívio.',
  },
  {
    id: 'reflexivo',
    label: 'Reflexivo',
    description: 'Ajuda você a explorar causas, gatilhos e padrões emocionais com clareza.',
  },
];

const SUGGESTED_GENRES = [
  { id: 'acoustic', label: 'Acústico' },
  { id: 'pop', label: 'Pop Alegre' },
  { id: 'indie', label: 'Indie Leve' },
  { id: 'ambient', label: 'Ambiente / Paz' },
  { id: 'lofi', label: 'Lo-Fi' },
  { id: 'jazz', label: 'Jazz Suave' },
  { id: 'classical', label: 'Clássica / Piano' },
  { id: 'folk', label: 'Folk' },
  { id: 'reggae', label: 'Reggae Positivo' },
  { id: 'electronic', label: 'Chillout' },
];

const DEFAULT_WA_MESSAGE =
  'Oi, estou passando por um momento de ansiedade agora. Você pode conversar comigo ou me ligar um minutinho?';

function calculateAgeFromBirthDate(isoDate?: string): number | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  const today = new Date();
  let age = today.getFullYear() - y;
  const monthDiff = today.getMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < d)) {
    age -= 1;
  }
  return age >= 0 && age <= 130 ? age : null;
}

function buildInitialContacts(prefs?: {
  contatosConfianca?: TrustedContact[];
  contatoEmergenciaNome?: string | null;
  contatoEmergenciaTelefone?: string | null;
} | null): TrustedContact[] {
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
}

export function Preferences() {
  const { user, token, updateLocalPreferences, updateLocalProfile, updateLocalUser } = useAuth();
  const navigate = useNavigate();

  const [activeSection, setActiveSection] = useState<MenuSectionId>('preferencias');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // 1. Perfil
  const [nomePerfil, setNomePerfil] = useState(user?.nome ?? '');
  const [dataNascimento, setDataNascimento] = useState(user?.dataNascimento ?? '');
  const [endereco, setEndereco] = useState(user?.endereco ?? '');
  const [fotoPerfil, setFotoPerfil] = useState<string | null>(user?.fotoPerfil ?? null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const profilePhotoInputRef = useRef<HTMLInputElement | null>(null);

  const computedAge = useMemo(
    () => calculateAgeFromBirthDate(dataNascimento),
    [dataNascimento]
  );

  // 2. Configurações da Conta (E-mail e Senha)
  const [emailCurrentPassword, setEmailCurrentPassword] = useState('');
  const [novoEmail, setNovoEmail] = useState(user?.email ?? '');
  const [confirmarEmail, setConfirmarEmail] = useState('');
  const [isUpdatingEmail, setIsUpdatingEmail] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmarNovaSenha, setConfirmarNovaSenha] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // 3. Preferências & Agente (Bia) + Locais Base
  const [locationPermissionEnabled, setLocationPermissionEnabled] = useState<boolean>(
    Boolean(user?.profile?.locationPermissionEnabled)
  );
  const [savedLocations, setSavedLocations] = useState<SavedLocation[]>(
    user?.profile?.savedLocations ?? []
  );
  const [isSavingLocations, setIsSavingLocations] = useState(false);
  const [locationsNotice, setLocationsNotice] = useState<string | null>(null);

  const [nomeAmigo, setNomeAmigo] = useState<string>(user?.preferences?.nomeAmigo ?? 'Bia');
  const [estiloAgente, setEstiloAgente] = useState<AgentStyle>(
    user?.preferences?.estiloAgente ?? 'acolhedor'
  );
  const [generosMusicais, setGenerosMusicais] = useState<string[]>(
    user?.preferences?.generosMusicais ?? []
  );
  const [customGenre, setCustomGenre] = useState('');
  const [artistasPreferidos, setArtistasPreferidos] = useState<string[]>(
    user?.preferences?.artistasPreferidos ?? []
  );
  const [artistInput, setArtistInput] = useState('');
  const [modoAleatorio, setModoAleatorio] = useState<boolean>(
    user?.preferences?.modoAleatorio ?? false
  );

  // 4. Contatos de Confiança
  const [contatosConfianca, setContatosConfianca] = useState<TrustedContact[]>(() =>
    buildInitialContacts(user?.preferences)
  );
  const [draftContactId, setDraftContactId] = useState<string | null>(null);
  const [draftContactNome, setDraftContactNome] = useState('');
  const [draftContactTelefone, setDraftContactTelefone] = useState('');
  const [draftContactParentesco, setDraftContactParentesco] = useState('');
  const [draftContactMensagem, setDraftContactMensagem] = useState(DEFAULT_WA_MESSAGE);
  const [contactFormError, setContactFormError] = useState<string | null>(null);
  const [contactSyncNotice, setContactSyncNotice] = useState<string | null>(null);
  const [isSyncingAgenda, setIsSyncingAgenda] = useState(false);

  // 5. Segurança: apagar histórico de conversas com a Bia
  const [isClearingChat, setIsClearingChat] = useState(false);
  const [securityFeedback, setSecurityFeedback] = useState<string | null>(null);

  const [isSavingPrefs, setIsSavingPrefs] = useState(false);
  const [prefsNotice, setPrefsNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadExisting = async () => {
      try {
        const { preferences } = await api.getPreferences();
        if (!active) return;
        setNomeAmigo(preferences.nomeAmigo || 'Bia');
        setEstiloAgente(preferences.estiloAgente || 'acolhedor');
        setGenerosMusicais(preferences.generosMusicais ?? []);
        setArtistasPreferidos(preferences.artistasPreferidos ?? []);
        setModoAleatorio(Boolean(preferences.modoAleatorio));
        setContatosConfianca(buildInitialContacts(preferences));
      } catch {
        // Mantém snapshot em memória
      }
    };
    void loadExisting();
    return () => {
      active = false;
    };
  }, []);

  const handleSelectSection = (id: MenuSectionId) => {
    setActiveSection(id);
    setMobileMenuOpen(false);
  };

  // --- Handlers de Perfil ---
  const handleProfilePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProfileError(null);
    try {
      const compressed = await compressImageFile(file);
      const dataUri = `data:${compressed.mimeType};base64,${compressed.base64}`;
      setFotoPerfil(dataUri);
    } catch {
      setProfileError('Não foi possível processar a imagem. Escolha um arquivo JPG, PNG ou WebP.');
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    setProfileError(null);
    setProfileMessage(null);
    try {
      const { user: updated } = await api.updateUserProfile({
        nome: nomePerfil.trim(),
        ...(dataNascimento ? { dataNascimento } : {}),
        endereco: endereco.trim() || null,
        fotoPerfil,
      });
      updateLocalUser(updated);
      setProfileMessage('Perfil salvo com sucesso no Neon!');
    } catch (err) {
      setProfileError(
        err instanceof ApiError ? err.message : 'Não foi possível salvar seu perfil agora.'
      );
    } finally {
      setIsSavingProfile(false);
    }
  };

  // --- Handlers de Conta (E-mail e Senha) ---
  const handleUpdateEmail = async (e: FormEvent) => {
    e.preventDefault();
    setIsUpdatingEmail(true);
    setEmailError(null);
    setEmailFeedback(null);
    try {
      const res = await api.changeAccountEmail({
        senhaAtual: emailCurrentPassword,
        novoEmail: novoEmail.trim(),
        confirmarEmail: confirmarEmail.trim(),
      });
      updateLocalUser(res.user, res.token);
      setEmailCurrentPassword('');
      setConfirmarEmail('');
      setEmailFeedback(res.message);
    } catch (err) {
      setEmailError(
        err instanceof ApiError ? err.message : 'Não foi possível atualizar o e-mail.'
      );
    } finally {
      setIsUpdatingEmail(false);
    }
  };

  const handleUpdatePassword = async (e: FormEvent) => {
    e.preventDefault();
    setIsUpdatingPassword(true);
    setPasswordError(null);
    setPasswordFeedback(null);
    try {
      const res = await api.changeAccountPassword({
        senhaAtual,
        novaSenha,
        confirmarNovaSenha,
      });
      setSenhaAtual('');
      setNovaSenha('');
      setConfirmarNovaSenha('');
      setPasswordFeedback(res.message);
    } catch (err) {
      setPasswordError(
        err instanceof ApiError ? err.message : 'Não foi possível alterar a senha.'
      );
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  // --- Handlers de Preferências, Música e Contatos ---
  const toggleGenre = (genreId: string) => {
    setError(null);
    setModoAleatorio(false);
    setGenerosMusicais((prev) =>
      prev.includes(genreId)
        ? prev.filter((item) => item !== genreId)
        : prev.length < 10
          ? [...prev, genreId]
          : prev
    );
  };

  const addCustomGenre = () => {
    const cleaned = customGenre.trim();
    if (!cleaned) return;
    setError(null);
    setModoAleatorio(false);
    if (!generosMusicais.some((g) => g.toLowerCase() === cleaned.toLowerCase())) {
      setGenerosMusicais((prev) => [...prev, cleaned].slice(0, 10));
    }
    setCustomGenre('');
  };

  const addArtist = () => {
    const cleaned = artistInput.trim();
    if (!cleaned) return;
    setError(null);
    setModoAleatorio(false);
    if (!artistasPreferidos.some((a) => a.toLowerCase() === cleaned.toLowerCase())) {
      setArtistasPreferidos((prev) => [...prev, cleaned].slice(0, 10));
    }
    setArtistInput('');
  };

  const handleArtistKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      addArtist();
    }
  };

  const handleSaveLocations = async () => {
    setIsSavingLocations(true);
    setLocationsNotice(null);
    try {
      const { profile } = await api.saveOnboarding({
        hobbiesAndInterests: user?.profile?.hobbiesAndInterests ?? [],
        currentMoment: user?.profile?.currentMoment ?? [],
        currentMomentNote: user?.profile?.currentMomentNote ?? null,
        scheduledActivities: user?.profile?.scheduledActivities ?? [],
        savedLocations,
        locationPermissionEnabled,
      });
      updateLocalProfile(profile);
      setLocationsNotice('Locais base e privacidade salvos com sucesso!');
    } catch (err) {
      setLocationsNotice(
        err instanceof ApiError ? err.message : 'Não foi possível salvar os locais agora.'
      );
    } finally {
      setIsSavingLocations(false);
    }
  };

  const handleAddOrUpdateContact = () => {
    const cleanName = draftContactNome.trim();
    const norm = normalizeBrazilianPhoneForWhatsApp(draftContactTelefone);
    if (cleanName.length < 2) {
      setContactFormError('Informe o nome do contato de confiança.');
      return;
    }
    if (!norm.isValid) {
      setContactFormError(norm.error || 'Informe um telefone válido com DDD.');
      return;
    }

    const contact: TrustedContact = {
      id: draftContactId ?? `contact-${Date.now()}`,
      nome: cleanName,
      telefone: norm.normalized,
      ...(draftContactParentesco.trim() ? { parentesco: draftContactParentesco.trim() } : {}),
      ...(draftContactMensagem.trim() ? { mensagemWhatsapp: draftContactMensagem.trim() } : {}),
    };

    setContatosConfianca((prev) => {
      if (draftContactId) {
        return prev.map((c) => (c.id === draftContactId ? contact : c));
      }
      return [...prev, contact].slice(0, 15);
    });

    setDraftContactId(null);
    setDraftContactNome('');
    setDraftContactTelefone('');
    setDraftContactParentesco('');
    setDraftContactMensagem(DEFAULT_WA_MESSAGE);
    setContactFormError(null);
  };

  const handlePickFromAgenda = async () => {
    setIsSyncingAgenda(true);
    setContactSyncNotice(null);
    setContactFormError(null);
    const result = await pickContactFromDevice();
    setIsSyncingAgenda(false);
    if (result.status === 'selected') {
      setDraftContactNome(result.nome);
      setDraftContactTelefone(formatBrazilianPhoneInput(result.telefoneDisplay));
      setContactSyncNotice(
        result.warning || `Contato "${result.nome}" importado da agenda!`
      );
    } else if (result.status === 'unsupported' || result.status === 'error') {
      setContactSyncNotice(result.message);
    }
  };

  const handleSavePreferences = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!modoAleatorio && generosMusicais.length === 0 && artistasPreferidos.length === 0) {
      setError('Escolha pelo menos um gênero musical, um artista preferido ou ative o Modo Aleatório.');
      return;
    }

    setError(null);
    setPrefsNotice(null);
    setIsSavingPrefs(true);
    try {
      const { preferences } = await api.savePreferences({
        nomeAmigo: nomeAmigo.trim() || 'Bia',
        estiloAgente,
        generosMusicais,
        artistasPreferidos,
        modoAleatorio,
        contatoEmergenciaNome: contatosConfianca[0]?.nome ?? null,
        contatoEmergenciaTelefone: contatosConfianca[0]?.telefone ?? null,
        contatosConfianca,
      });
      updateLocalPreferences(preferences);
      if (token) {
        void prefetchOfflineTracks(token);
      }
      setPrefsNotice('Preferências salvas com sucesso!');
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Não foi possível salvar suas preferências.'
      );
    } finally {
      setIsSavingPrefs(false);
    }
  };

  const handleClearBiaHistory = async () => {
    setIsClearingChat(true);
    setSecurityFeedback(null);
    try {
      await api.clearChatHistory();
      setSecurityFeedback('Histórico de conversas com a Bia apagado com sucesso.');
    } catch {
      setSecurityFeedback('Não foi possível apagar o histórico agora. Tente novamente.');
    } finally {
      setIsClearingChat(false);
    }
  };

  const activeSectionMeta =
    MENU_SECTIONS.find((s) => s.id === activeSection) ?? MENU_SECTIONS[0];

  return (
    <div
      data-testid="logged-in-menu-page"
      className="min-h-screen overflow-x-hidden bg-gradient-to-b from-calm-50 via-white to-calm-100/60 pb-12"
    >
      <AppHeader />

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-3.5 py-5 sm:px-6 lg:flex-row lg:items-start">
        {/* Mobile Menu Trigger + Pills Rápidas */}
        <div className="flex flex-col gap-2.5 lg:hidden">
          <div className="flex items-center justify-between rounded-2xl border border-calm-200 bg-white/95 px-4 py-3 shadow-sm">
            <div className="flex items-center gap-2.5">
              {fotoPerfil ? (
                <img
                  src={fotoPerfil}
                  alt="Foto de perfil"
                  className="h-9 w-9 rounded-full object-cover ring-2 ring-calm-200"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-calm-100 text-calm-700">
                  <UserRound className="h-4 w-4" />
                </div>
              )}
              <div>
                <p className="text-xs font-bold text-slate-800">{user?.nome || 'Minha Conta'}</p>
                <p className="text-[11px] text-calm-700">{activeSectionMeta.label}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              data-testid="mobile-menu-drawer-toggle"
              aria-label="Abrir menu da área logada"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-calm-200 bg-calm-50 px-3 py-1.5 text-xs font-bold text-calm-800"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              <span>Menu</span>
            </button>
          </div>

          {mobileMenuOpen && (
            <nav
              aria-label="Menu mobile da área logada"
              data-testid="mobile-menu-drawer"
              className="grid grid-cols-2 gap-2 rounded-2xl border border-calm-200 bg-white p-3 shadow-lg"
            >
              {MENU_SECTIONS.map((sec) => {
                const Icon = sec.icon;
                const active = sec.id === activeSection;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => handleSelectSection(sec.id)}
                    className={`flex min-h-[42px] items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                      active
                        ? 'bg-calm-600 text-white shadow-sm'
                        : 'bg-slate-50 text-slate-700 hover:bg-calm-50'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{sec.shortLabel}</span>
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        {/* Desktop Sidebar Fixa */}
        <aside
          aria-label="Menu da Área Logada"
          data-testid="desktop-account-sidebar"
          className="hidden w-72 shrink-0 lg:sticky lg:top-20 lg:block"
        >
          <div className="rounded-3xl border border-calm-100 bg-white/95 p-4 shadow-md shadow-calm-900/5">
            <div className="mb-4 flex items-center gap-3 border-b border-slate-100 pb-4">
              {fotoPerfil ? (
                <img
                  src={fotoPerfil}
                  alt="Foto de perfil"
                  className="h-12 w-12 rounded-full object-cover ring-2 ring-calm-200"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-calm-100 text-calm-700">
                  <UserRound className="h-6 w-6" />
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-800">
                  {user?.nome || 'Usuário Respira'}
                </p>
                <p className="truncate text-xs text-slate-500">{user?.email}</p>
              </div>
            </div>

            <nav className="space-y-1">
              {MENU_SECTIONS.map((sec) => {
                const Icon = sec.icon;
                const active = sec.id === activeSection;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    data-testid={`menu-nav-${sec.id}`}
                    onClick={() => handleSelectSection(sec.id)}
                    className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left text-xs font-bold transition ${
                      active
                        ? 'bg-calm-600 text-white shadow-sm'
                        : 'text-slate-700 hover:bg-calm-50 hover:text-calm-800'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{sec.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Conteúdo da Seção Ativa */}
        <main className="min-w-0 flex-1 space-y-5">
          {/* 1. PERFIL */}
          {activeSection === 'perfil' && (
            <section
              data-testid="section-perfil"
              className="rounded-3xl border border-calm-100 bg-white/95 p-5 shadow-md sm:p-6"
            >
              <h2 className="text-lg font-extrabold text-slate-800">Perfil</h2>
              <p className="mt-1 text-xs text-slate-500">
                Personalize seus dados básicos, data de nascimento, endereço opcional e foto de
                perfil.
              </p>

              <form onSubmit={(e) => void handleSaveProfile(e)} className="mt-5 space-y-4">
                {/* Foto de Perfil Opcional */}
                <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                  {fotoPerfil ? (
                    <img
                      src={fotoPerfil}
                      alt="Prévia da foto de perfil"
                      className="h-16 w-16 rounded-full object-cover ring-2 ring-calm-300"
                    />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-calm-100 text-calm-700">
                      <UserRound className="h-8 w-8" />
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => profilePhotoInputRef.current?.click()}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-calm-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-calm-700"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      <span>{fotoPerfil ? 'Alterar foto' : 'Enviar foto'}</span>
                    </button>
                    {fotoPerfil && (
                      <button
                        type="button"
                        onClick={() => setFotoPerfil(null)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Remover foto</span>
                      </button>
                    )}
                    <input
                      ref={profilePhotoInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handleProfilePhotoChange(e)}
                      className="hidden"
                      aria-label="Selecionar foto de perfil"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Nome completo
                    </label>
                    <input
                      type="text"
                      value={nomePerfil}
                      onChange={(e) => setNomePerfil(e.target.value)}
                      required
                      minLength={2}
                      maxLength={120}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Data de nascimento{' '}
                      {computedAge !== null && (
                        <span className="font-semibold text-calm-700">
                          ({computedAge} anos)
                        </span>
                      )}
                    </label>
                    <input
                      type="date"
                      value={dataNascimento}
                      onChange={(e) => setDataNascimento(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Endereço residencial (opcional)
                  </label>
                  <input
                    type="text"
                    value={endereco}
                    onChange={(e) => setEndereco(e.target.value)}
                    maxLength={220}
                    placeholder="Rua, bairro, cidade"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800"
                  />
                </div>

                {profileMessage && (
                  <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                    {profileMessage}
                  </p>
                )}
                {profileError && (
                  <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                    {profileError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSavingProfile}
                  data-testid="save-profile-button"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-calm-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-calm-700 disabled:opacity-60"
                >
                  <Check className="h-4 w-4" />
                  <span>{isSavingProfile ? 'Salvando...' : 'Salvar perfil'}</span>
                </button>
              </form>
            </section>
          )}

          {/* 2. CONFIGURAÇÕES DA CONTA */}
          {activeSection === 'conta' && (
            <section data-testid="section-conta" className="space-y-5">
              {/* Troca segura de E-mail */}
              <div className="rounded-3xl border border-calm-100 bg-white/95 p-5 shadow-md sm:p-6">
                <div className="flex items-center gap-2 text-calm-700">
                  <Mail className="h-5 w-5" />
                  <h2 className="text-base font-extrabold text-slate-800">Atualizar E-mail</h2>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Por segurança, confirme sua senha atual para alterar o e-mail da conta.
                </p>

                <form onSubmit={(e) => void handleUpdateEmail(e)} className="mt-4 space-y-3">
                  <input
                    type="email"
                    required
                    value={novoEmail}
                    onChange={(e) => setNovoEmail(e.target.value)}
                    placeholder="Novo e-mail"
                    aria-label="Novo e-mail"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800"
                  />
                  <input
                    type="email"
                    required
                    value={confirmarEmail}
                    onChange={(e) => setConfirmarEmail(e.target.value)}
                    placeholder="Confirmar novo e-mail"
                    aria-label="Confirmar novo e-mail"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800"
                  />
                  <input
                    type="password"
                    required
                    value={emailCurrentPassword}
                    onChange={(e) => setEmailCurrentPassword(e.target.value)}
                    placeholder="Sua senha atual"
                    aria-label="Senha atual para alterar e-mail"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800"
                  />
                  {emailFeedback && (
                    <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                      {emailFeedback}
                    </p>
                  )}
                  {emailError && (
                    <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                      {emailError}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={isUpdatingEmail}
                    data-testid="update-email-button"
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-calm-600 px-4 py-2 text-xs font-bold text-white hover:bg-calm-700 disabled:opacity-60"
                  >
                    <Mail className="h-4 w-4" />
                    <span>{isUpdatingEmail ? 'Atualizando...' : 'Atualizar e-mail'}</span>
                  </button>
                </form>
              </div>

              {/* Alteração segura de Senha */}
              <div className="rounded-3xl border border-calm-100 bg-white/95 p-5 shadow-md sm:p-6">
                <div className="flex items-center gap-2 text-calm-700">
                  <KeyRound className="h-5 w-5" />
                  <h2 className="text-base font-extrabold text-slate-800">Alterar Senha</h2>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Informe sua senha atual e escolha uma nova senha forte (mínimo 6 caracteres).
                </p>

                <form onSubmit={(e) => void handleUpdatePassword(e)} className="mt-4 space-y-3">
                  <input
                    type="password"
                    required
                    value={senhaAtual}
                    onChange={(e) => setSenhaAtual(e.target.value)}
                    placeholder="Senha atual"
                    aria-label="Senha atual"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={novaSenha}
                    onChange={(e) => setNovaSenha(e.target.value)}
                    placeholder="Nova senha"
                    aria-label="Nova senha"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmarNovaSenha}
                    onChange={(e) => setConfirmarNovaSenha(e.target.value)}
                    placeholder="Confirmar nova senha"
                    aria-label="Confirmar nova senha"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800"
                  />
                  {passwordFeedback && (
                    <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                      {passwordFeedback}
                    </p>
                  )}
                  {passwordError && (
                    <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                      {passwordError}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={isUpdatingPassword}
                    data-testid="update-password-button"
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-calm-600 px-4 py-2 text-xs font-bold text-white hover:bg-calm-700 disabled:opacity-60"
                  >
                    <Lock className="h-4 w-4" />
                    <span>{isUpdatingPassword ? 'Salvando...' : 'Alterar senha'}</span>
                  </button>
                </form>
              </div>
            </section>
          )}

          {/* 3. PREFERÊNCIAS & AGENTE (BIA) + MÚSICA + LOCAIS BASE */}
          {activeSection === 'preferencias' && (
            <section data-testid="section-preferencias" className="space-y-5">
              <form
                onSubmit={(e) => void handleSavePreferences(e)}
                className="space-y-5 rounded-3xl border border-calm-100 bg-white/95 p-5 shadow-md sm:p-6"
              >
                {/* Quem vai conversar com você (Agente) */}
                <div>
                  <div className="flex items-center gap-2 text-calm-700">
                    <MessageCircleHeart className="h-5 w-5" />
                    <h2 className="text-base font-extrabold text-slate-800">
                      Quem vai conversar com você (Agente)
                    </h2>
                  </div>
                  <div className="mt-3">
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Nome / forma de tratamento do agente
                    </label>
                    <input
                      type="text"
                      value={nomeAmigo}
                      onChange={(e) => setNomeAmigo(e.target.value)}
                      maxLength={60}
                      placeholder="Ex.: Bia, Léo, Amigo..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800"
                    />
                  </div>

                  <div className="mt-3 grid gap-2 sm:grid-cols-3">
                    {AGENT_STYLES.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setEstiloAgente(st.id)}
                        aria-pressed={estiloAgente === st.id}
                        className={`rounded-2xl border p-3 text-left transition ${
                          estiloAgente === st.id
                            ? 'border-calm-500 bg-calm-50 shadow-sm'
                            : 'border-slate-200 bg-white hover:border-calm-300'
                        }`}
                      >
                        <p className="text-xs font-extrabold text-slate-800">{st.label}</p>
                        <p className="mt-1 text-[11px] leading-snug text-slate-600">
                          {st.description}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Música & Bem-estar */}
                <div className="border-t border-slate-100 pt-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-calm-700">
                      <Music2 className="h-5 w-5" />
                      <h2 className="text-base font-extrabold text-slate-800">
                        Música &amp; Bem-estar
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setModoAleatorio((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                        modoAleatorio
                          ? 'border-calm-500 bg-calm-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      <Shuffle className="h-3.5 w-3.5" />
                      <span>Modo aleatório</span>
                    </button>
                  </div>

                  <p className="mt-1 text-xs text-slate-500">
                    Escolha gêneros musicais que fazem bem e seus cantores/artistas preferidos.
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {SUGGESTED_GENRES.map((g) => {
                      const selected = generosMusicais.includes(g.id);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => toggleGenre(g.id)}
                          className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                            selected
                              ? 'border-calm-600 bg-calm-600 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-calm-300'
                          }`}
                        >
                          {g.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3 flex gap-2">
                    <input
                      type="text"
                      value={customGenre}
                      onChange={(e) => setCustomGenre(e.target.value)}
                      placeholder="Outro gênero musical (ex.: MPB calma)"
                      className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800"
                    />
                    <button
                      type="button"
                      onClick={addCustomGenre}
                      className="inline-flex items-center gap-1 rounded-xl border border-calm-300 bg-calm-50 px-3 py-2 text-xs font-bold text-calm-800"
                    >
                      <Plus className="h-3.5 w-3.5" /> Adicionar
                    </button>
                  </div>

                  <div className="mt-4">
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Cantores / Artistas preferidos
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={artistInput}
                        onChange={(e) => setArtistInput(e.target.value)}
                        onKeyDown={handleArtistKeyDown}
                        placeholder="Ex.: Ludovico Einaudi, Coldplay, ANAVITÓRIA..."
                        className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800"
                      />
                      <button
                        type="button"
                        onClick={addArtist}
                        className="inline-flex items-center gap-1 rounded-xl border border-calm-300 bg-calm-50 px-3 py-2 text-xs font-bold text-calm-800"
                      >
                        <Plus className="h-3.5 w-3.5" /> Incluir
                      </button>
                    </div>
                    {artistasPreferidos.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {artistasPreferidos.map((artist) => (
                          <span
                            key={artist}
                            className="inline-flex items-center gap-1 rounded-full bg-calm-100 px-2.5 py-1 text-xs font-semibold text-calm-800"
                          >
                            {artist}
                            <button
                              type="button"
                              onClick={() =>
                                setArtistasPreferidos((prev) => prev.filter((a) => a !== artist))
                              }
                              aria-label={`Remover ${artist}`}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {error && (
                  <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                    {error}
                  </p>
                )}
                {prefsNotice && (
                  <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                    {prefsNotice}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={isSavingPrefs}
                    data-testid="save-preferences-button"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-calm-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-calm-700 disabled:opacity-60"
                  >
                    <Check className="h-4 w-4" />
                    <span>{isSavingPrefs ? 'Salvando...' : 'Salvar preferências'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/')}
                    className="inline-flex min-h-[44px] items-center rounded-2xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Ir para Início
                  </button>
                </div>
              </form>

              {/* Locais Base & Check-in Inteligente no App */}
              <div className="rounded-3xl border border-calm-100 bg-white/95 p-5 shadow-md sm:p-6">
                <div className="flex items-center gap-2 text-calm-700">
                  <MapPin className="h-5 w-5" />
                  <h2 className="text-base font-extrabold text-slate-800">
                    Locais Base &amp; Check-in Inteligente no App
                  </h2>
                </div>
                <p
                  data-testid="base-locations-guidance"
                  className="mt-1.5 text-xs leading-relaxed text-slate-600"
                >
                  Cadastre sua Residência, Trabalho, Faculdade/Curso e Academia. Ao detectar
                  mudanças de local ou visitas a restaurantes/parques, o Respira exibe uma
                  notificação acolhedora no próprio app para você registrar como foi na Rede Neural
                  3D.
                </p>

                <div className="mt-4">
                  <SavedLocationsEditor
                    locationPermissionEnabled={locationPermissionEnabled}
                    onTogglePermission={setLocationPermissionEnabled}
                    savedLocations={savedLocations}
                    onChangeLocations={setSavedLocations}
                  />
                </div>

                {locationsNotice && (
                  <p role="status" className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                    {locationsNotice}
                  </p>
                )}

                <button
                  type="button"
                  disabled={isSavingLocations}
                  onClick={() => void handleSaveLocations()}
                  className="mt-3 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-calm-600 px-4 py-2 text-xs font-bold text-white hover:bg-calm-700 disabled:opacity-60"
                >
                  <Check className="h-4 w-4" />
                  <span>{isSavingLocations ? 'Salvando locais...' : 'Salvar Locais Base'}</span>
                </button>
              </div>
            </section>
          )}

          {/* 4. CONTATOS DE CONFIANÇA */}
          {activeSection === 'contatos' && (
            <section
              data-testid="section-contatos"
              className="space-y-4 rounded-3xl border border-calm-100 bg-white/95 p-5 shadow-md sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-slate-800">
                    Contatos de Confiança
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Cadastre pessoas próximas para acionamento rápido em momentos de crise ou pelo
                    Botão Antipânico.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isSyncingAgenda}
                  onClick={() => void handlePickFromAgenda()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-calm-300 bg-calm-50 px-3 py-1.5 text-xs font-bold text-calm-800 hover:bg-calm-100"
                >
                  <ContactRound className="h-4 w-4" />
                  <span>Sincronizar com a agenda</span>
                </button>
              </div>

              {contactSyncNotice && (
                <p className="rounded-xl bg-sky-50 px-3 py-2 text-xs font-medium text-sky-800">
                  {contactSyncNotice}
                </p>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={draftContactNome}
                  onChange={(e) => setDraftContactNome(e.target.value)}
                  placeholder="Nome do contato"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800"
                />
                <input
                  type="tel"
                  value={draftContactTelefone}
                  onChange={(e) =>
                    setDraftContactTelefone(formatBrazilianPhoneInput(e.target.value))
                  }
                  placeholder="(DDD) 99999-9999"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800"
                />
                <input
                  type="text"
                  value={draftContactParentesco}
                  onChange={(e) => setDraftContactParentesco(e.target.value)}
                  placeholder="Parentesco / relação (ex.: Mãe, Amigo)"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800"
                />
                <input
                  type="text"
                  value={draftContactMensagem}
                  onChange={(e) => setDraftContactMensagem(e.target.value)}
                  placeholder="Mensagem rápida de apoio"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800"
                />
              </div>

              {contactFormError && (
                <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {contactFormError}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleAddOrUpdateContact}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-calm-600 px-4 py-2 text-xs font-bold text-white hover:bg-calm-700"
                >
                  <Plus className="h-4 w-4" />
                  <span>{draftContactId ? 'Atualizar contato' : 'Adicionar contato'}</span>
                </button>
                <button
                  type="button"
                  disabled={isSavingPrefs}
                  onClick={() => void handleSavePreferences()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                >
                  <Check className="h-4 w-4" />
                  <span>Salvar lista de contatos</span>
                </button>
              </div>

              {contatosConfianca.length > 0 && (
                <div className="space-y-2 border-t border-slate-100 pt-4">
                  <TrustedContactsCard contacts={contatosConfianca} />
                  <ul className="space-y-1.5">
                    {contatosConfianca.map((c) => (
                      <li
                        key={c.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <Phone className="h-3.5 w-3.5 text-calm-600" />
                          <span className="font-bold text-slate-800">{c.nome}</span>
                          {c.parentesco && (
                            <span className="text-slate-500">({c.parentesco})</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setDraftContactId(c.id);
                              setDraftContactNome(c.nome);
                              setDraftContactTelefone(formatBrazilianPhoneInput(c.telefone));
                              setDraftContactParentesco(c.parentesco ?? '');
                              setDraftContactMensagem(c.mensagemWhatsapp ?? DEFAULT_WA_MESSAGE);
                            }}
                            aria-label={`Editar ${c.nome}`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-white"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setContatosConfianca((prev) => prev.filter((item) => item.id !== c.id))
                            }
                            aria-label={`Remover ${c.nome}`}
                            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {/* 5. SEGURANÇA & PRIVACIDADE */}
          {activeSection === 'seguranca' && (
            <section data-testid="section-seguranca" className="space-y-5">
              <div className="rounded-3xl border border-calm-100 bg-white/95 p-5 shadow-md sm:p-6">
                <div className="flex items-center gap-2 text-calm-700">
                  <ShieldCheck className="h-5 w-5" />
                  <h2 className="text-base font-extrabold text-slate-800">
                    Segurança da Conta &amp; Controle das Conversas
                  </h2>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Gerencie senha, e-mail, privacidade das conversas com a Bia e dados de
                  localização em um só lugar.
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectSection('conta')}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-calm-200 bg-calm-50 px-3.5 py-2 text-xs font-bold text-calm-800 hover:bg-calm-100"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>Alterar senha ou e-mail</span>
                  </button>
                  <Link
                    to="/chat"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <MessageCircleHeart className="h-3.5 w-3.5" />
                    <span>Visualizar conversas com a Bia</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleSelectSection('relatorios')}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>Exportar histórico em PDF</span>
                  </button>
                  <button
                    type="button"
                    disabled={isClearingChat}
                    onClick={() => void handleClearBiaHistory()}
                    data-testid="security-clear-chat-button"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>
                      {isClearingChat ? 'Apagando...' : 'Apagar histórico de conversas'}
                    </span>
                  </button>
                </div>

                {securityFeedback && (
                  <p role="status" className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                    {securityFeedback}
                  </p>
                )}
              </div>

              <ChatLockSettingsCard userId={user?.id ?? 'anonymous'} />
            </section>
          )}

          {/* 6. RELATÓRIOS GERADOS (5 SUBGRUPOS COM PDF + ÍCONE OFICIAL) */}
          {activeSection === 'relatorios' && (
            <section
              data-testid="section-relatorios"
              className="rounded-3xl border border-calm-100 bg-white/95 p-5 shadow-md sm:p-6"
            >
              <div className="mb-4 flex items-center gap-2 text-calm-700">
                <FileText className="h-5 w-5" />
                <h2 className="text-base font-extrabold text-slate-800">
                  Relatórios Gerados (PDF com Ícone do Respira)
                </h2>
              </div>
              <ReportsCenterPanel
                userName={user?.nome ?? 'Usuário'}
                friendName={nomeAmigo || 'Bia'}
              />
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
