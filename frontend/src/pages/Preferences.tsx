import {
  Check,
  ContactRound,
  Lock,
  Music2,
  Pencil,
  Phone,
  Plus,
  Shuffle,
  Sparkles,
  Trash2,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChatLockSettingsCard } from '../components/chat/ChatLockSettingsCard';
import { TrustedContactsCard } from '../components/contacts/TrustedContactsCard';
import { AppHeader } from '../components/layout/AppHeader';
import { SavedLocationsEditor } from '../components/location/SavedLocationsEditor';
import { useAuth } from '../contexts/AuthContext';
import { ApiError, api } from '../services/api';
import { prefetchOfflineTracks } from '../services/audioCache';
import type { SavedLocation, TrustedContact } from '../types';
import {
  formatBrazilianPhoneInput,
  normalizeBrazilianPhoneForWhatsApp,
  pickContactFromDevice,
} from '../utils/phoneWhatsApp';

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
  const { user, token, updateLocalPreferences, updateLocalProfile } = useAuth();
  const navigate = useNavigate();

  const [locationPermissionEnabled, setLocationPermissionEnabled] = useState<boolean>(
    Boolean(user?.profile?.locationPermissionEnabled)
  );
  const [savedLocations, setSavedLocations] = useState<SavedLocation[]>(
    user?.profile?.savedLocations ?? []
  );
  const [whatsappPhone, setWhatsappPhone] = useState<string>(
    user?.profile?.whatsappPhone ?? ''
  );
  const [isSavingLocations, setIsSavingLocations] = useState(false);
  const [locationsNotice, setLocationsNotice] = useState<string | null>(null);

  const [nomeAmigo, setNomeAmigo] = useState<string>(
    user?.preferences?.nomeAmigo ?? 'Amigo'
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

  // Múltiplos contatos de confiança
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

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadExisting = async () => {
      try {
        const { preferences } = await api.getPreferences();
        if (!active) return;
        setNomeAmigo(preferences.nomeAmigo || 'Amigo');
        setGenerosMusicais(preferences.generosMusicais ?? []);
        setArtistasPreferidos(preferences.artistasPreferidos ?? []);
        setModoAleatorio(Boolean(preferences.modoAleatorio));
        setContatosConfianca(buildInitialContacts(preferences));
      } catch {
        // Usa snapshot em memória se estiver sem rede
      }
    };
    void loadExisting();
    return () => {
      active = false;
    };
  }, []);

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
    const cleaned = customGenre.trim().toLowerCase();
    if (!cleaned) return;
    setError(null);
    setModoAleatorio(false);
    if (!generosMusicais.includes(cleaned) && generosMusicais.length < 10) {
      setGenerosMusicais((prev) => [...prev, cleaned]);
    }
    setCustomGenre('');
  };

  const addArtist = () => {
    const cleaned = artistInput.trim();
    if (!cleaned) return;
    setError(null);
    setModoAleatorio(false);
    if (
      !artistasPreferidos.some((a) => a.toLowerCase() === cleaned.toLowerCase()) &&
      artistasPreferidos.length < 10
    ) {
      setArtistasPreferidos((prev) => [...prev, cleaned]);
    }
    setArtistInput('');
  };

  const removeArtist = (artist: string) => {
    setArtistasPreferidos((prev) => prev.filter((item) => item !== artist));
  };

  const resetContactDraft = () => {
    setDraftContactId(null);
    setDraftContactNome('');
    setDraftContactTelefone('');
    setDraftContactParentesco('');
    setDraftContactMensagem(DEFAULT_WA_MESSAGE);
    setContactFormError(null);
    setContactSyncNotice(null);
  };

  const handleSyncFromAgenda = async () => {
    if (isSyncingAgenda) return;
    setIsSyncingAgenda(true);
    setContactFormError(null);
    setContactSyncNotice(null);

    try {
      const result = await pickContactFromDevice();
      if (result.status === 'selected') {
        if (result.nome) {
          setDraftContactNome(result.nome);
        }
        setDraftContactTelefone(result.telefoneDisplay);
        if (result.isValid) {
          setContactSyncNotice(
            `Contato importado da agenda e normalizado para WhatsApp (+${result.telefoneNormalized}). Clique em "${
              draftContactId ? 'Atualizar contato' : 'Adicionar contato'
            }" para confirmar.`
          );
        } else {
          setContactFormError(
            result.warning ||
              'Número importado está incompleto. Confira o DDD antes de adicionar.'
          );
        }
      } else if (result.status === 'unsupported') {
        setContactSyncNotice(result.message);
      } else if (result.status === 'error') {
        setContactFormError(result.message);
      }
    } finally {
      setIsSyncingAgenda(false);
    }
  };

  const handleSaveDraftContact = () => {
    setContactFormError(null);
    setContactSyncNotice(null);
    const nome = draftContactNome.trim();
    const phoneCheck = normalizeBrazilianPhoneForWhatsApp(draftContactTelefone);

    if (!nome) {
      setContactFormError('Informe o nome da pessoa de confiança.');
      return;
    }
    if (!phoneCheck.isValid) {
      setContactFormError(
        phoneCheck.error || 'Informe um número de telefone válido com DDD.'
      );
      return;
    }

    const newEntry: TrustedContact = {
      id: draftContactId || `contact-${Date.now()}`,
      nome,
      telefone: phoneCheck.normalized,
      parentesco: draftContactParentesco.trim() || undefined,
      mensagemWhatsapp: draftContactMensagem.trim() || undefined,
    };

    if (draftContactId) {
      setContatosConfianca((prev) =>
        prev.map((c) => (c.id === draftContactId ? newEntry : c))
      );
    } else {
      if (contatosConfianca.length >= 15) {
        setContactFormError('Limite máximo de 15 contatos de confiança atingido.');
        return;
      }
      setContatosConfianca((prev) => [...prev, newEntry]);
    }

    resetContactDraft();
  };

  const handleEditContact = (contact: TrustedContact) => {
    const formatted = normalizeBrazilianPhoneForWhatsApp(contact.telefone);
    setDraftContactId(contact.id);
    setDraftContactNome(contact.nome);
    setDraftContactTelefone(formatted.display || contact.telefone);
    setDraftContactParentesco(contact.parentesco ?? '');
    setDraftContactMensagem(contact.mensagemWhatsapp ?? DEFAULT_WA_MESSAGE);
    setContactFormError(null);
    setContactSyncNotice(null);
  };

  const handleRemoveContact = (id: string) => {
    setContatosConfianca((prev) => prev.filter((c) => c.id !== id));
    if (draftContactId === id) {
      resetContactDraft();
    }
  };

  const handleKeyDownAdd = (event: KeyboardEvent<HTMLInputElement>, action: () => void) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      action();
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!modoAleatorio && generosMusicais.length === 0 && artistasPreferidos.length === 0) {
      setError(
        'Escolha ao menos um gênero musical, informe um artista ou ative o Modo Aleatório.'
      );
      return;
    }

    // Se o usuário digitou um contato no formulário mas esqueceu de clicar em "Adicionar contato", inclui automaticamente
    let finalContacts = [...contatosConfianca];
    if (draftContactNome.trim() || draftContactTelefone.trim()) {
      const phoneCheck = normalizeBrazilianPhoneForWhatsApp(draftContactTelefone);
      if (draftContactNome.trim() && phoneCheck.isValid) {
        const autoEntry: TrustedContact = {
          id: draftContactId || `contact-${Date.now()}`,
          nome: draftContactNome.trim(),
          telefone: phoneCheck.normalized,
          parentesco: draftContactParentesco.trim() || undefined,
          mensagemWhatsapp: draftContactMensagem.trim() || undefined,
        };
        finalContacts = draftContactId
          ? finalContacts.map((c) => (c.id === draftContactId ? autoEntry : c))
          : [...finalContacts, autoEntry];
      } else if (draftContactTelefone.trim() && !phoneCheck.isValid) {
        setContactFormError(
          phoneCheck.error || 'Complete o número de telefone com DDD antes de salvar.'
        );
        return;
      }
    }

    setIsSaving(true);

    try {
      const { preferences } = await api.savePreferences({
        nomeAmigo: nomeAmigo.trim() || 'Amigo',
        generosMusicais,
        artistasPreferidos,
        modoAleatorio,
        contatoEmergenciaNome: finalContacts[0]?.nome ?? null,
        contatoEmergenciaTelefone: finalContacts[0]?.telefone ?? null,
        contatosConfianca: finalContacts,
      });

      updateLocalPreferences(preferences);
      void prefetchOfflineTracks(token);

      navigate('/', { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível salvar suas preferências agora.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-calm-50 via-white to-calm-100/50">
      <AppHeader />

      <div className="mx-auto max-w-xl px-4 py-6">
        <header className="mb-6 text-center">
          <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-calm-100 text-calm-700">
            <Music2 className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-800">
            Personalize seu refúgio emocional
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Olá, <span className="font-semibold text-calm-800">{user?.nome?.split(' ')[0]}</span>!
            Configure seu amigo de conversa, suas músicas acolhedoras e sua rede de contatos de
            confiança.
          </p>
        </header>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Seção 0: Nome do Amigo(a) de Conversa */}
          <section className="rounded-3xl border border-calm-100 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-slate-800">
              Quem vai conversar com você nos momentos difíceis?
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Escolha o nome do seu amigo(a) de escuta acolhedora. Você pode mudar quando quiser.
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              {['Léo', 'Bia', 'Rafa', 'Nina', 'Dani', 'Caio'].map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setNomeAmigo(suggestion)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    nomeAmigo === suggestion
                      ? 'bg-calm-600 text-white shadow-sm'
                      : 'bg-calm-50 text-calm-800 hover:bg-calm-100'
                  }`}
                >
                  {suggestion}
                </button>
              ))}
            </div>

            <div className="relative mt-3">
              <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                maxLength={60}
                value={nomeAmigo}
                onChange={(e) => setNomeAmigo(e.target.value)}
                placeholder="Digite o nome do seu amigo(a) (ex: Léo, Bia, Rafa)"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-3 text-sm text-slate-800 outline-none focus:border-calm-500 focus:bg-white"
              />
            </div>
          </section>

          {/* Card Destacado: Modo Aleatório */}
          <button
            type="button"
            onClick={() => {
              setModoAleatorio((prev) => !prev);
              setError(null);
            }}
            className={`w-full rounded-3xl border-2 p-5 text-left transition ${
              modoAleatorio
                ? 'border-calm-600 bg-calm-600 text-white shadow-lg shadow-calm-600/20'
                : 'border-calm-200 bg-white text-slate-800 hover:border-calm-400'
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div
                  className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                    modoAleatorio ? 'bg-white/20 text-white' : 'bg-calm-100 text-calm-700'
                  }`}
                >
                  <Shuffle className="h-5 w-5" />
                </div>
                <div>
                  <span className="inline-flex items-center gap-1.5 text-base font-bold">
                    Modo Aleatório
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <p
                    className={`mt-1 text-sm leading-relaxed ${
                      modoAleatorio ? 'text-calm-50' : 'text-slate-500'
                    }`}
                  >
                    Deixar o Bot escolher livremente músicas relaxantes, acolhedoras e alegres
                    para mim.
                  </p>
                </div>
              </div>

              <div
                className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                  modoAleatorio
                    ? 'border-white bg-white text-calm-700'
                    : 'border-slate-300 bg-transparent'
                }`}
              >
                {modoAleatorio && <Check className="h-4 w-4 stroke-[3]" />}
              </div>
            </div>
          </button>

          {/* Seção 1: Gêneros Musicais */}
          <section
            className={`rounded-3xl border border-calm-100 bg-white p-5 shadow-sm transition ${
              modoAleatorio ? 'opacity-60' : 'opacity-100'
            }`}
          >
            <h2 className="text-base font-semibold text-slate-800">
              1. Gêneros musicais que te fazem bem
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Toque para selecionar 2 ou 3 estilos, ou digite o seu abaixo.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              {SUGGESTED_GENRES.map((genre) => {
                const selected = generosMusicais.includes(genre.id);
                return (
                  <button
                    key={genre.id}
                    type="button"
                    onClick={() => toggleGenre(genre.id)}
                    className={`rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                      selected
                        ? 'bg-calm-600 text-white shadow-sm'
                        : 'bg-calm-50 text-calm-800 hover:bg-calm-100'
                    }`}
                  >
                    {genre.label}
                  </button>
                );
              })}

              {generosMusicais
                .filter((g) => !SUGGESTED_GENRES.some((s) => s.id === g))
                .map((custom) => (
                  <span
                    key={custom}
                    className="inline-flex items-center gap-1 rounded-full bg-calm-600 px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    {custom}
                    <button
                      type="button"
                      onClick={() => toggleGenre(custom)}
                      aria-label={`Remover ${custom}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
            </div>

            <div className="mt-4 flex gap-2">
              <input
                type="text"
                value={customGenre}
                onChange={(e) => setCustomGenre(e.target.value)}
                onKeyDown={(e) => handleKeyDownAdd(e, addCustomGenre)}
                placeholder="Outro gênero (ex: bossa nova, gospel, piano)..."
                className="flex-1 rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-calm-500 focus:bg-white"
              />
              <button
                type="button"
                onClick={addCustomGenre}
                className="inline-flex items-center gap-1 rounded-2xl bg-calm-100 px-4 py-2.5 text-sm font-semibold text-calm-800 transition hover:bg-calm-200"
              >
                <Plus className="h-4 w-4" />
                Adicionar
              </button>
            </div>
          </section>

          {/* Seção 2: Cantores ou Artistas */}
          <section
            className={`rounded-3xl border border-calm-100 bg-white p-5 shadow-sm transition ${
              modoAleatorio ? 'opacity-60' : 'opacity-100'
            }`}
          >
            <h2 className="text-base font-semibold text-slate-800">
              2. Cantores ou artistas que te acalmam
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Opcional — o Bot tentará buscar faixas relacionadas ou semelhantes.
            </p>

            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={artistInput}
                onChange={(e) => setArtistInput(e.target.value)}
                onKeyDown={(e) => handleKeyDownAdd(e, addArtist)}
                placeholder="Digite o nome de um artista e toque em +"
                className="flex-1 rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-calm-500 focus:bg-white"
              />
              <button
                type="button"
                onClick={addArtist}
                className="inline-flex items-center gap-1 rounded-2xl bg-calm-100 px-4 py-2.5 text-sm font-semibold text-calm-800 transition hover:bg-calm-200"
              >
                <Plus className="h-4 w-4" />
                Incluir
              </button>
            </div>

            {artistasPreferidos.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {artistasPreferidos.map((artist) => (
                  <span
                    key={artist}
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700"
                  >
                    {artist}
                    <button
                      type="button"
                      onClick={() => removeArtist(artist)}
                      aria-label={`Remover ${artist}`}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* Seção 3: Múltiplos Contatos de Confiança (Ligação, SMS, WhatsApp) */}
          <section className="rounded-3xl border border-calm-100 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-calm-700" />
              <h2 className="text-base font-semibold text-slate-800">
                3. Contatos de Confiança (múltiplos)
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Cadastre quantas pessoas quiser. Cada contato terá ações rápidas de{' '}
              <strong>Ligação</strong>, <strong>SMS</strong> e <strong>WhatsApp</strong> na tela
              inicial e no Modo Crise.
            </p>

            {/* Formulário de inclusão / edição */}
            <div className="mt-4 space-y-3 rounded-2xl border border-calm-100 bg-calm-50/50 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-calm-800">
                  {draftContactId ? 'Editando contato' : 'Novo contato de confiança'}
                </span>
                <button
                  type="button"
                  disabled={isSyncingAgenda}
                  onClick={() => void handleSyncFromAgenda()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-calm-300 bg-white px-3 py-1.5 text-xs font-semibold text-calm-800 shadow-xs transition hover:bg-calm-50 disabled:opacity-50"
                >
                  <ContactRound className="h-3.5 w-3.5 text-calm-600" />
                  {isSyncingAgenda ? 'Abrindo agenda...' : 'Sincronizar com a agenda'}
                </button>
              </div>

              {contactSyncNotice && (
                <div
                  role="status"
                  className="rounded-xl border border-calm-200 bg-white px-3 py-2 text-xs leading-relaxed text-calm-800"
                >
                  {contactSyncNotice}
                </div>
              )}

              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="relative">
                  <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    maxLength={120}
                    value={draftContactNome}
                    onChange={(e) => setDraftContactNome(e.target.value)}
                    placeholder="Nome (ex: Mãe, Ana, Dr. João)"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 outline-none focus:border-calm-500"
                  />
                </div>

                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="tel"
                    maxLength={20}
                    value={draftContactTelefone}
                    onChange={(e) => {
                      setContactFormError(null);
                      setDraftContactTelefone(formatBrazilianPhoneInput(e.target.value));
                    }}
                    placeholder="DDD + número (ex: (81) 98463-0516)"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 outline-none focus:border-calm-500"
                  />
                </div>
              </div>

              <input
                type="text"
                maxLength={60}
                value={draftContactParentesco}
                onChange={(e) => setDraftContactParentesco(e.target.value)}
                placeholder="Vínculo / parentesco (opcional — ex: Mãe, Melhor amiga, Terapeuta)"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-calm-500"
              />

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Mensagem de apoio padrão (SMS / WhatsApp):
                </label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={draftContactMensagem}
                  onChange={(e) => setDraftContactMensagem(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-calm-500"
                />
              </div>

              {contactFormError && (
                <p className="text-xs font-medium text-rose-600">{contactFormError}</p>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveDraftContact}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-calm-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-calm-700"
                >
                  <Plus className="h-4 w-4" />
                  {draftContactId ? 'Atualizar contato' : 'Adicionar contato'}
                </button>
                {draftContactId && (
                  <button
                    type="button"
                    onClick={resetContactDraft}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancelar edição
                  </button>
                )}
              </div>
            </div>

            {/* Lista gerenciável de contatos cadastrados */}
            {contatosConfianca.length > 0 && (
              <div className="mt-4 space-y-2.5">
                <p className="text-xs font-semibold text-slate-600">
                  Contatos cadastrados ({contatosConfianca.length}):
                </p>

                {contatosConfianca.map((contact) => (
                  <div
                    key={contact.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-800">
                        {contact.nome}{' '}
                        {contact.parentesco && (
                          <span className="ml-1 rounded-full bg-calm-100 px-2 py-0.5 text-[10px] font-semibold text-calm-800">
                            {contact.parentesco}
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">
                        {normalizeBrazilianPhoneForWhatsApp(contact.telefone).display ||
                          contact.telefone}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleEditContact(contact)}
                        title="Editar contato"
                        aria-label={`Editar ${contact.nome}`}
                        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-calm-100 hover:text-calm-800"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveContact(contact.id)}
                        title="Remover contato"
                        aria-label={`Remover ${contact.nome}`}
                        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-100 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}

                {/* Prévia interativa das ações rápidas */}
                <div className="pt-2">
                  <TrustedContactsCard
                    contacts={contatosConfianca}
                    showManageLink={false}
                  />
                </div>
              </div>
            )}
          </section>

          {/* Seção 4: Acesso Opcional por Senha às Conversas */}
          <section className="rounded-3xl border border-calm-100 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-calm-700" />
              <h2 className="text-base font-semibold text-slate-800">
                4. Acesso às Conversas (Privacidade)
              </h2>
            </div>
            <p className="mt-0.5 mb-3.5 text-xs text-slate-500">
              Escolha se deseja acessar suas conversas diretamente (<strong>sem senha</strong>)
              ou exigir uma senha antes de exibi-las (<strong>com senha</strong>).
            </p>
            <ChatLockSettingsCard userId={user?.id ?? 'anonymous'} />
          </section>

          {/* Seção 5: Geolocalização e Locais de Referência (Geofence) */}
          <section className="rounded-3xl border border-calm-100 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-base font-semibold text-slate-800">
              5. Locais de Bem-Estar e Geofence (Opcional)
            </h2>
            <SavedLocationsEditor
              locationPermissionEnabled={locationPermissionEnabled}
              onTogglePermission={setLocationPermissionEnabled}
              savedLocations={savedLocations}
              onChangeLocations={setSavedLocations}
              whatsappPhone={whatsappPhone}
              onChangeWhatsappPhone={setWhatsappPhone}
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              {locationsNotice ? (
                <p className="text-xs font-medium text-emerald-400">{locationsNotice}</p>
              ) : (
                <span />
              )}
              <button
                type="button"
                disabled={isSavingLocations}
                onClick={async () => {
                  setIsSavingLocations(true);
                  setLocationsNotice(null);
                  try {
                    const res = await api.updateOnboardingLocations({
                      locationPermissionEnabled,
                      savedLocations,
                      whatsappPhone: whatsappPhone.trim() || null,
                    });
                    updateLocalProfile(res.profile);
                    setLocationsNotice('Locais e permissão de localização salvos!');
                  } catch {
                    setLocationsNotice('Não foi possível salvar os locais agora.');
                  } finally {
                    setIsSavingLocations(false);
                  }
                }}
                className="min-h-[44px] rounded-xl bg-calm-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-calm-500 disabled:opacity-60"
              >
                {isSavingLocations ? 'Salvando locais...' : 'Salvar locais de referência'}
              </button>
            </div>
          </section>

          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isSaving}
            className="w-full rounded-2xl bg-calm-600 px-5 py-4 text-base font-semibold text-white shadow-lg shadow-calm-600/20 transition hover:bg-calm-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {isSaving
              ? 'Salvando e preparando suas músicas...'
              : 'Salvar e ir para o Botão de Pânico'}
          </button>
        </form>
      </div>
    </div>
  );
}
