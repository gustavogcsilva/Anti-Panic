import {
  Crosshair,
  Loader2,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import {
  requestCurrentPosition,
  searchAddressCoordinates,
  type AddressSearchCandidate,
} from '../../services/geolocation';
import type { SavedLocation } from '../../types';

interface SavedLocationsEditorProps {
  locationPermissionEnabled: boolean;
  onTogglePermission: (enabled: boolean) => void;
  savedLocations: SavedLocation[];
  onChangeLocations: (next: SavedLocation[]) => void;
  suggestedActivity?: string;
}

const RADIUS_OPTIONS = [100, 150, 200, 300];

export function SavedLocationsEditor({
  locationPermissionEnabled,
  onTogglePermission,
  savedLocations,
  onChangeLocations,
  suggestedActivity,
}: SavedLocationsEditorProps) {
  const [name, setName] = useState('');
  const [activity, setActivity] = useState(suggestedActivity ?? '');
  const [addressQuery, setAddressQuery] = useState('');
  const [addressLabel, setAddressLabel] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [radiusMeters, setRadiusMeters] = useState<number>(150);

  const [isLocating, setIsLocating] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<AddressSearchCandidate[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusIsError, setStatusIsError] = useState(false);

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
      setStatusMessage('Informe um nome para o local (ex: Academia Smart, Parque).');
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
      id: `loc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      ...(activity.trim() ? { activity: activity.trim().slice(0, 120) } : {}),
      latitude: Number(lat.toFixed(6)),
      longitude: Number(lng.toFixed(6)),
      radiusMeters,
      ...(addressLabel.trim() ? { addressLabel: addressLabel.trim().slice(0, 140) } : {}),
    };

    onChangeLocations([...savedLocations, newLoc]);
    setName('');
    setActivity('');
    setAddressQuery('');
    setAddressLabel('');
    setLatitude('');
    setLongitude('');
    setStatusMessage('Local de referência adicionado.');
    setStatusIsError(false);
  };

  const handleRemoveLocation = (id: string) => {
    onChangeLocations(savedLocations.filter((l) => l.id !== id));
  };

  return (
    <div className="space-y-3 rounded-2xl border border-navy-600/80 bg-navy-800/80 p-3.5 text-left">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-calm-300">
            <MapPin className="h-3.5 w-3.5" />
            Confirmação Automática por Local (Opcional)
          </div>
          <p className="text-xs leading-relaxed text-slate-300">
            Se permitir, o Respira confirma automaticamente quando você chegar a locais de
            bem-estar (como sua academia ou parque) e atualiza sua Rede Neural sem precisar
            marcar manualmente.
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

      <div className="flex items-center gap-1.5 rounded-xl bg-navy-900/90 px-3 py-2 text-[11px] text-slate-300">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
        <span>
          Privacidade: sua localização é usada apenas para checar proximidade dos seus locais
          salvos. Se negar a permissão, tudo continua funcionando manualmente.
        </span>
      </div>

      {locationPermissionEnabled && (
        <div className="space-y-2.5 pt-1">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nome do local (ex: Academia)"
              maxLength={100}
              className="rounded-xl border border-navy-600 bg-navy-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-400 focus:border-calm-400 focus:outline-none"
            />
            <input
              type="text"
              value={activity}
              onChange={(e) => setActivity(e.target.value)}
              placeholder="Atividade vinculada (ex: Treino)"
              maxLength={120}
              className="rounded-xl border border-navy-600 bg-navy-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-400 focus:border-calm-400 focus:outline-none"
            />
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
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-navy-500 bg-navy-700 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:bg-navy-600 disabled:opacity-50"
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
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-calm-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-calm-500 disabled:opacity-50"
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
            className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-calm-500/60 bg-calm-600/20 px-3 py-2 text-xs font-semibold text-calm-200 transition hover:bg-calm-600/35"
          >
            <Plus className="h-3.5 w-3.5" />
            Salvar local de referência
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
              {savedLocations.map((loc) => (
                <li
                  key={loc.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-navy-600 bg-navy-900 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-100">{loc.name}</p>
                    <p className="truncate text-[11px] text-slate-400">
                      {loc.activity ? `${loc.activity} • ` : ''}Raio {loc.radiusMeters}m •{' '}
                      {loc.latitude.toFixed(2)}°, {loc.longitude.toFixed(2)}°
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveLocation(loc.id)}
                    aria-label={`Remover local ${loc.name}`}
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-950/60 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
