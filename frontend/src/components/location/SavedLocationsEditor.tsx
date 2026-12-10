import {
  BellRing,
  Briefcase,
  Check,
  Crosshair,
  Dumbbell,
  ExternalLink,
  GraduationCap,
  Home,
  Info,
  Loader2,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import {
  isBrowserNotificationSupported,
  requestBrowserNotificationPermission,
  requestCurrentPosition,
  searchAddressCoordinates,
  type AddressSearchCandidate,
} from '../../services/geolocation';
import type { LocationCategory, SavedLocation } from '../../types';
import {
  buildNativeMapUrl,
  NATIVE_MAPS_LIMITATION_NOTICE,
} from '../../utils/nativeMaps';

interface SavedLocationsEditorProps {
  locationPermissionEnabled: boolean;
  onTogglePermission: (enabled: boolean) => void;
  savedLocations: SavedLocation[];
  onChangeLocations: (next: SavedLocation[]) => void;
  suggestedActivity?: string;
}

const RADIUS_OPTIONS = [100, 150, 200, 300];

const CATEGORY_OPTIONS: Array<{
  value: LocationCategory;
  label: string;
  defaultName: string;
  icon: typeof Home;
}> = [
  { value: 'RESIDENCIA', label: 'Residência', defaultName: 'Minha Residência', icon: Home },
  { value: 'TRABALHO', label: 'Trabalho', defaultName: 'Meu Trabalho', icon: Briefcase },
  { value: 'FACULDADE', label: 'Faculdade', defaultName: 'Faculdade / Curso', icon: GraduationCap },
  { value: 'ACADEMIA', label: 'Academia', defaultName: 'Academia', icon: Dumbbell },
  { value: 'OUTRO', label: 'Outro', defaultName: '', icon: MapPin },
];

const CATEGORY_BADGES: Record<LocationCategory, string> = {
  RESIDENCIA: 'Residência',
  TRABALHO: 'Trabalho',
  FACULDADE: 'Faculdade/Curso',
  ACADEMIA: 'Academia',
  OUTRO: 'Local de Rotina',
};

export function SavedLocationsEditor({
  locationPermissionEnabled,
  onTogglePermission,
  savedLocations,
  onChangeLocations,
  suggestedActivity,
}: SavedLocationsEditorProps) {
  const [category, setCategory] = useState<LocationCategory>('RESIDENCIA');
  const [name, setName] = useState('Minha Residência');
  const [activity, setActivity] = useState(suggestedActivity ?? '');
  const [addressQuery, setAddressQuery] = useState('');
  const [addressLabel, setAddressLabel] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [radiusMeters, setRadiusMeters] = useState<number>(150);
  const [notifStatus, setNotifStatus] = useState<string>(
    isBrowserNotificationSupported() ? Notification.permission : 'unsupported'
  );

  const [isLocating, setIsLocating] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<AddressSearchCandidate[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusIsError, setStatusIsError] = useState(false);

  const hasResidencia = savedLocations.some((l) => l.category === 'RESIDENCIA');
  const hasTrabalho = savedLocations.some((l) => l.category === 'TRABALHO');

  const handleSelectCategory = (nextCat: LocationCategory) => {
    setCategory(nextCat);
    const existing =
      nextCat === 'RESIDENCIA' || nextCat === 'TRABALHO'
        ? savedLocations.find((l) => l.category === nextCat)
        : undefined;
    if (existing) {
      setName(existing.name);
      setActivity(existing.activity ?? '');
      setLatitude(String(existing.latitude));
      setLongitude(String(existing.longitude));
      setRadiusMeters(existing.radiusMeters);
      setAddressLabel(existing.addressLabel ?? '');
    } else {
      const preset = CATEGORY_OPTIONS.find((c) => c.value === nextCat);
      setName(preset?.defaultName ?? '');
      setActivity(nextCat === 'OUTRO' ? suggestedActivity ?? '' : '');
      setLatitude('');
      setLongitude('');
      setAddressLabel('');
    }
    setStatusMessage(null);
  };

  const handleRequestGps = async () => {
    setIsLocating(true);
    setStatusMessage(null);
    setStatusIsError(false);

    const result = await requestCurrentPosition();
    setIsLocating(false);

    if (result.ok) {
      setLatitude(String(result.coords.latitude));
      setLongitude(String(result.coords.longitude));
      onTogglePermission(true);
      setStatusMessage(
        `Localização capturada (${result.coords.latitude.toFixed(4)}, ${result.coords.longitude.toFixed(4)}).`
      );
      setStatusIsError(false);
    } else {
      setStatusMessage(result.message);
      setStatusIsError(true);
    }
  };

  const handleSearchAddress = async () => {
    if (addressQuery.trim().length < 3) return;
    setIsSearching(true);
    setStatusMessage(null);
    const candidates = await searchAddressCoordinates(addressQuery);
    setSearchResults(candidates);
    setIsSearching(false);

    if (candidates.length === 0) {
      setStatusMessage(
        'Nenhum endereço encontrado. Você pode usar sua localização atual ou informar latitude/longitude.'
      );
      setStatusIsError(true);
    }
  };

  const handlePickCandidate = (candidate: AddressSearchCandidate) => {
    setLatitude(String(Number(candidate.latitude.toFixed(6))));
    setLongitude(String(Number(candidate.longitude.toFixed(6))));
    setAddressLabel(candidate.displayName);
    if (!name.trim()) {
      setName(candidate.displayName.split(',')[0].slice(0, 80));
    }
    setSearchResults([]);
    setStatusMessage('Endereço selecionado com sucesso.');
    setStatusIsError(false);
  };

  const handleAddLocation = () => {
    const cleanName = name.trim().slice(0, 100);
    const lat = Number(latitude.replace(',', '.'));
    const lng = Number(longitude.replace(',', '.'));

    if (!cleanName) {
      setStatusMessage('Informe um nome para o local (ex: Minha Residência, Trabalho, Academia).');
      setStatusIsError(true);
      return;
    }

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      setStatusMessage('Informe coordenadas válidas ou use o botão de localização atual.');
      setStatusIsError(true);
      return;
    }

    const newLoc: SavedLocation = {
      id:
        category === 'RESIDENCIA'
          ? 'loc-residencia'
          : category === 'TRABALHO'
            ? 'loc-trabalho'
            : `loc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      category,
      name: cleanName,
      ...(activity.trim() ? { activity: activity.trim().slice(0, 120) } : {}),
      latitude: Number(lat.toFixed(6)),
      longitude: Number(lng.toFixed(6)),
      radiusMeters,
      ...(addressLabel.trim() ? { addressLabel: addressLabel.trim().slice(0, 140) } : {}),
    };

    // Para RESIDENCIA e TRABALHO, substitui o registro anterior da mesma categoria (edição limpa)
    const filtered =
      category === 'RESIDENCIA' || category === 'TRABALHO'
        ? savedLocations.filter((l) => l.category !== category)
        : savedLocations;

    onChangeLocations([...filtered, newLoc]);
    setAddressQuery('');
    setStatusMessage(`${CATEGORY_BADGES[category]} salva com sucesso.`);
    setStatusIsError(false);

    if (category === 'RESIDENCIA' && !hasTrabalho) {
      handleSelectCategory('TRABALHO');
    } else if (category === 'OUTRO') {
      setName('');
      setActivity('');
      setAddressLabel('');
      setLatitude('');
      setLongitude('');
    }
  };

  const handleRemoveLocation = (id: string) => {
    onChangeLocations(savedLocations.filter((l) => l.id !== id));
  };

  const handleClearAllLocationData = () => {
    onChangeLocations([]);
    onTogglePermission(false);
    if (typeof window !== 'undefined') {
      try {
        for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
          const key = window.localStorage.key(i);
          if (key && key.startsWith('respira_route_trail_')) {
            window.localStorage.removeItem(key);
          }
        }
      } catch {
        // Ignora erro de storage
      }
    }
    setStatusMessage('Todos os dados de localização foram apagados e o monitoramento foi pausado.');
    setStatusIsError(false);
  };

  return (
    <div className="space-y-3 rounded-2xl border border-navy-600/80 bg-navy-800/80 p-3.5 text-left">
      {/* Aviso explícito de privacidade + controles rápidos de pausar/apagar */}
      <div
        data-testid="location-privacy-notice"
        className="flex flex-col gap-2 rounded-xl border border-sky-400/35 bg-sky-950/35 p-3 text-xs text-sky-100"
      >
        <div className="flex items-start gap-2">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
          <p className="leading-relaxed">
            <strong>Privacidade clara:</strong> sua localização é usada{' '}
            <strong>apenas para contexto de rotina e bem-estar</strong>. Você pode pausar o uso ou
            apagar todos os seus dados de localização a qualquer momento.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="pause-location-button"
            onClick={() => onTogglePermission(!locationPermissionEnabled)}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-900/50 px-2.5 py-1 text-[11px] font-bold text-sky-100 transition hover:bg-sky-800/70"
          >
            <span>
              {locationPermissionEnabled ? 'Pausar localização' : 'Retomar localização'}
            </span>
          </button>
          <button
            type="button"
            data-testid="clear-location-data-button"
            onClick={handleClearAllLocationData}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-rose-400/40 bg-rose-950/40 px-2.5 py-1 text-[11px] font-bold text-rose-200 transition hover:bg-rose-900/60"
          >
            <Trash2 className="h-3 w-3" />
            <span>Apagar dados de localização</span>
          </button>
        </div>
      </div>

      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-calm-300">
            <MapPin className="h-3.5 w-3.5" />
            Locais Base &amp; Check-in Inteligente no App
          </div>
          <p className="text-xs leading-relaxed text-slate-300">
            Cadastre sua <strong>Residência</strong>, <strong>Trabalho</strong>,{' '}
            <strong>Faculdade/Curso</strong> e <strong>Academia</strong>. Ao detectar mudanças de
            local ou visitas a restaurantes/parques, o Respira exibe uma notificação acolhedora no
            próprio app para você registrar como foi na Rede Neural 3D.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={locationPermissionEnabled}
          aria-label="Ativar confirmação automática por localização"
          onClick={() => onTogglePermission(!locationPermissionEnabled)}
          className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition ${
            locationPermissionEnabled
              ? 'border-calm-400 bg-calm-500'
              : 'border-navy-600 bg-navy-950'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
              locationPermissionEnabled ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* Status rápido de Residência e Trabalho */}
      <div className="flex flex-wrap gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
            hasResidencia
              ? 'border-emerald-500/50 bg-emerald-950/50 text-emerald-300'
              : 'border-navy-600 bg-navy-900 text-slate-400'
          }`}
        >
          {hasResidencia ? <Check className="h-3 w-3" /> : <Home className="h-3 w-3" />}
          Residência {hasResidencia ? 'configurada' : 'pendente'}
        </span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
            hasTrabalho
              ? 'border-cyan-500/50 bg-cyan-950/50 text-cyan-300'
              : 'border-navy-600 bg-navy-900 text-slate-400'
          }`}
        >
          {hasTrabalho ? <Check className="h-3 w-3" /> : <Briefcase className="h-3 w-3" />}
          Trabalho {hasTrabalho ? 'configurado' : 'pendente'}
        </span>
      </div>

      <div className="flex items-center gap-1.5 rounded-xl bg-navy-900/90 px-3 py-2 text-[11px] text-slate-300">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
        <span>
          Privacidade: coordenadas ficam isoladas na sua conta e só são usadas para detectar
          chegada em casa ou locais salvos. Se negar o GPS, tudo continua funcionando manualmente.
        </span>
      </div>

      {locationPermissionEnabled && (
        <div className="space-y-2.5 pt-1">
          {/* Seletor de categoria: Residência | Trabalho | Faculdade | Academia | Outro */}
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5" role="group" aria-label="Tipo de local">
            {CATEGORY_OPTIONS.map(({ value, label, icon: Icon }) => {
              const active = category === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => handleSelectCategory(value)}
                  aria-pressed={active}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                    active
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                      : 'border-navy-600 bg-navy-900 text-slate-300 hover:border-calm-400/60'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                category === 'RESIDENCIA'
                  ? 'Rótulo (ex: Minha Residência)'
                  : category === 'TRABALHO'
                    ? 'Rótulo (ex: Escritório / Trabalho)'
                    : category === 'FACULDADE'
                      ? 'Rótulo (ex: Faculdade / Curso)'
                      : category === 'ACADEMIA'
                        ? 'Rótulo (ex: Minha Academia)'
                        : 'Nome do local (ex: Parque, Clínica)'
              }
              maxLength={100}
              className="rounded-xl border border-navy-600 bg-navy-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-400 focus:border-calm-400 focus:outline-none"
            />
            {category !== 'RESIDENCIA' && category !== 'TRABALHO' ? (
              <input
                type="text"
                value={activity}
                onChange={(e) => setActivity(e.target.value)}
                placeholder="Atividade vinculada (ex: Treino, Aula)"
                maxLength={120}
                className="rounded-xl border border-navy-600 bg-navy-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-400 focus:border-calm-400 focus:outline-none"
              />
            ) : (
              isBrowserNotificationSupported() && (
                <button
                  type="button"
                  onClick={async () => {
                    const perm = await requestBrowserNotificationPermission();
                    setNotifStatus(perm);
                  }}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    notifStatus === 'granted'
                      ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-300'
                      : 'border-cyan-500/40 bg-navy-900 text-cyan-200 hover:bg-navy-800'
                  }`}
                >
                  <BellRing className="h-3.5 w-3.5 shrink-0" />
                  {notifStatus === 'granted'
                    ? 'Notificações do navegador ativas'
                    : 'Ativar alertas do navegador'}
                </button>
              )
            )}
          </div>

          {/* Buscar endereço ou pegar localização atual */}
          <div className="flex flex-wrap gap-2">
            <div className="flex flex-1 gap-1.5">
              <input
                type="text"
                value={addressQuery}
                onChange={(e) => setAddressQuery(e.target.value)}
                placeholder="Buscar endereço ou ponto de referência..."
                className="min-w-0 flex-1 rounded-xl border border-navy-600 bg-navy-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-400 focus:border-calm-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleSearchAddress()}
                disabled={isSearching || addressQuery.trim().length < 3}
                aria-label="Buscar endereço"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-navy-500 bg-navy-700 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:bg-navy-600 disabled:opacity-50"
              >
                {isSearching ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Search className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleRequestGps()}
              disabled={isLocating}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-calm-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-calm-500 disabled:opacity-50"
            >
              {isLocating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Crosshair className="h-3.5 w-3.5" />
              )}
              Usar localização atual
            </button>
          </div>

          {searchResults.length > 0 && (
            <ul className="space-y-1 rounded-xl border border-navy-600 bg-navy-950 p-2">
              {searchResults.map((cand, i) => (
                <li key={`${cand.latitude}-${cand.longitude}-${i}`}>
                  <button
                    type="button"
                    onClick={() => handlePickCandidate(cand)}
                    className="w-full rounded-lg px-2.5 py-1.5 text-left text-xs text-slate-200 transition hover:bg-navy-800"
                  >
                    {cand.displayName}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* Coordenadas + Raio */}
          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              inputMode="decimal"
              value={latitude}
              onChange={(e) => setLatitude(e.target.value)}
              placeholder="Latitude"
              aria-label="Latitude"
              className="rounded-xl border border-navy-600 bg-navy-900 px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-400 focus:border-calm-400 focus:outline-none"
            />
            <input
              type="text"
              inputMode="decimal"
              value={longitude}
              onChange={(e) => setLongitude(e.target.value)}
              placeholder="Longitude"
              aria-label="Longitude"
              className="rounded-xl border border-navy-600 bg-navy-900 px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-400 focus:border-calm-400 focus:outline-none"
            />
            <select
              value={radiusMeters}
              onChange={(e) => setRadiusMeters(Number(e.target.value))}
              aria-label="Raio de confirmação em metros"
              className="rounded-xl border border-navy-600 bg-navy-900 px-2.5 py-2 text-xs text-slate-100 focus:border-calm-400 focus:outline-none"
            >
              {RADIUS_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  Raio {r}m
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleAddLocation}
            className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-calm-500/60 bg-calm-600/20 px-3 py-2 text-xs font-semibold text-calm-200 transition hover:bg-calm-600/35"
          >
            <Plus className="h-3.5 w-3.5" />
            Salvar {CATEGORY_BADGES[category]}
          </button>

          {statusMessage && (
            <p
              className={`rounded-xl px-3 py-2 text-xs ${
                statusIsError
                  ? 'border border-amber-500/40 bg-amber-950/40 text-amber-200'
                  : 'border border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
              }`}
            >
              {statusMessage}
            </p>
          )}

          {savedLocations.length > 0 && (
            <ul className="space-y-1.5 pt-1">
              {savedLocations.map((loc) => {
                const locCat: LocationCategory = loc.category ?? 'OUTRO';
                return (
                  <li
                    key={loc.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-navy-600 bg-navy-900 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-md bg-navy-700 px-1.5 py-0.5 text-[10px] font-bold uppercase text-cyan-300">
                          {CATEGORY_BADGES[locCat]}
                        </span>
                        <p className="truncate text-xs font-semibold text-slate-100">
                          {loc.name}
                        </p>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-slate-400">
                        {loc.activity ? `${loc.activity} • ` : ''}Raio {loc.radiusMeters}m •{' '}
                        {loc.latitude.toFixed(2)}°, {loc.longitude.toFixed(2)}°
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      {(() => {
                        const mapLink = buildNativeMapUrl({
                          latitude: loc.latitude,
                          longitude: loc.longitude,
                          query: loc.addressLabel || loc.name,
                        });
                        return mapLink.url ? (
                          <a
                            href={mapLink.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`Abrir no ${mapLink.appLabel}`}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-950/50 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-900/60"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Mapa</span>
                          </a>
                        ) : null;
                      })()}
                      <button
                        type="button"
                        onClick={() => handleRemoveLocation(loc.id)}
                        aria-label={`Remover local ${loc.name}`}
                        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-950/60 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {savedLocations.length > 0 && (
            <p className="flex items-start gap-1.5 rounded-xl border border-sky-500/20 bg-navy-900/80 px-3 py-2 text-[10px] leading-snug text-slate-400">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
              <span>{NATIVE_MAPS_LIMITATION_NOTICE}</span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
