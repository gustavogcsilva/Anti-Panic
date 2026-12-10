import { Prisma, PrismaClient } from '@prisma/client';
import { AppError } from '../utils/appError';

export interface TrustedContact {
  id: string;
  nome: string;
  telefone: string;
  parentesco?: string;
  mensagemWhatsapp?: string;
}

export interface UpsertPreferencesInput {
  nomeAmigo?: string;
  estiloAgente?: 'acolhedor' | 'pratico' | 'reflexivo';
  temaNoturno?: boolean;
  generosMusicais: string[];
  artistasPreferidos: string[];
  modoAleatorio: boolean;
  contatoEmergenciaNome?: string | null;
  contatoEmergenciaTelefone?: string | null;
  contatosConfianca?: TrustedContact[];
}

function sanitizeFriendName(raw?: string | null): string {
  if (!raw) return 'Amigo';
  const cleaned = raw
    .replace(/[<>"'`\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
  return cleaned.length >= 2 ? cleaned : 'Amigo';
}

export function normalizeTrustedContacts(
  raw: unknown,
  legacyName?: string | null,
  legacyPhone?: string | null
): TrustedContact[] {
  const list: TrustedContact[] = [];

  if (Array.isArray(raw)) {
    for (let i = 0; i < raw.length && list.length < 15; i += 1) {
      const item = raw[i] as Record<string, unknown> | null;
      if (!item || typeof item !== 'object') continue;
      const nome = String(item.nome ?? '').trim().slice(0, 120);
      const telefone = String(item.telefone ?? '')
        .replace(/[^\d+]/g, '')
        .trim()
        .slice(0, 32);
      if (!nome || !telefone) continue;

      const id =
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim().slice(0, 64)
          : `contact-${i + 1}`;
      const parentesco =
        typeof item.parentesco === 'string' && item.parentesco.trim()
          ? item.parentesco.trim().slice(0, 60)
          : undefined;
      const mensagemWhatsapp =
        typeof item.mensagemWhatsapp === 'string' && item.mensagemWhatsapp.trim()
          ? item.mensagemWhatsapp.trim().slice(0, 300)
          : undefined;

      list.push({
        id,
        nome,
        telefone,
        ...(parentesco ? { parentesco } : {}),
        ...(mensagemWhatsapp ? { mensagemWhatsapp } : {}),
      });
    }
  }

  // Retrocompatibilidade: se ainda não houver lista mas existir contato único legado
  if (list.length === 0 && legacyPhone && legacyPhone.replace(/[^\d+]/g, '').trim()) {
    list.push({
      id: 'legacy-primary',
      nome: legacyName?.trim() || 'Contato de Confiança',
      telefone: legacyPhone.replace(/[^\d+]/g, '').trim(),
    });
  }

  return list;
}

export class PreferencesService {
  constructor(private readonly prisma: PrismaClient) {}

  public async getPreferences(userId: string) {
    const preferences = await this.prisma.userPreferences.findUnique({
      where: { userId },
    });

    if (!preferences) {
      return {
        nomeAmigo: 'Amigo',
        estiloAgente: 'acolhedor',
        temaNoturno: false,
        generosMusicais: [],
        artistasPreferidos: [],
        modoAleatorio: false,
        contatoEmergenciaNome: null,
        contatoEmergenciaTelefone: null,
        contatosConfianca: [] as TrustedContact[],
        hasPreferences: false,
      };
    }

    const contatosConfianca = normalizeTrustedContacts(
      preferences.contatosConfianca,
      preferences.contatoEmergenciaNome,
      preferences.contatoEmergenciaTelefone
    );

    return {
      id: preferences.id,
      nomeAmigo: preferences.nomeAmigo || 'Amigo',
      estiloAgente: preferences.estiloAgente || 'acolhedor',
      temaNoturno: Boolean(preferences.temaNoturno),
      generosMusicais: preferences.generosMusicais,
      artistasPreferidos: preferences.artistasPreferidos,
      modoAleatorio: preferences.modoAleatorio,
      contatoEmergenciaNome:
        contatosConfianca[0]?.nome ?? preferences.contatoEmergenciaNome,
      contatoEmergenciaTelefone:
        contatosConfianca[0]?.telefone ?? preferences.contatoEmergenciaTelefone,
      contatosConfianca,
      hasPreferences:
        preferences.modoAleatorio ||
        preferences.generosMusicais.length > 0 ||
        preferences.artistasPreferidos.length > 0,
    };
  }

  public async upsertPreferences(userId: string, input: UpsertPreferencesInput) {
    const generosMusicais = Array.from(
      new Set(
        input.generosMusicais
          .map((item) => item.trim())
          .filter((item) => item.length > 0)
      )
    ).slice(0, 10);

    const artistasPreferidos = Array.from(
      new Set(
        input.artistasPreferidos
          .map((item) => item.trim())
          .filter((item) => item.length > 0)
      )
    ).slice(0, 10);

    if (
      !input.modoAleatorio &&
      generosMusicais.length === 0 &&
      artistasPreferidos.length === 0
    ) {
      throw new AppError(
        'Escolha pelo menos um gênero musical, um artista preferido ou ative o Modo Aleatório.',
        400
      );
    }

    const nomeAmigo = sanitizeFriendName(input.nomeAmigo);
    const contatosConfianca = normalizeTrustedContacts(
      input.contatosConfianca,
      input.contatoEmergenciaNome,
      input.contatoEmergenciaTelefone
    );

    const contatoEmergenciaNome =
      contatosConfianca[0]?.nome ?? (input.contatoEmergenciaNome?.trim() || null);
    const contatoEmergenciaTelefone =
      contatosConfianca[0]?.telefone ??
      (input.contatoEmergenciaTelefone?.replace(/[^\d+]/g, '').trim() || null);

    const jsonContacts = contatosConfianca as unknown as Prisma.InputJsonValue;

    const saved = await this.prisma.userPreferences.upsert({
      where: { userId },
      create: {
        userId,
        nomeAmigo,
        estiloAgente: input.estiloAgente ?? 'acolhedor',
        temaNoturno: Boolean(input.temaNoturno),
        generosMusicais,
        artistasPreferidos,
        modoAleatorio: input.modoAleatorio,
        contatoEmergenciaNome,
        contatoEmergenciaTelefone,
        contatosConfianca: jsonContacts,
      },
      update: {
        ...(input.nomeAmigo !== undefined ? { nomeAmigo } : {}),
        ...(input.estiloAgente !== undefined ? { estiloAgente: input.estiloAgente } : {}),
        ...(input.temaNoturno !== undefined ? { temaNoturno: input.temaNoturno } : {}),
        generosMusicais,
        artistasPreferidos,
        modoAleatorio: input.modoAleatorio,
        contatoEmergenciaNome,
        contatoEmergenciaTelefone,
        ...(input.contatosConfianca !== undefined
          ? { contatosConfianca: jsonContacts }
          : {}),
      },
    });

    const normalizedSaved = normalizeTrustedContacts(
      saved.contatosConfianca,
      saved.contatoEmergenciaNome,
      saved.contatoEmergenciaTelefone
    );

    return {
      id: saved.id,
      nomeAmigo: saved.nomeAmigo || 'Amigo',
      estiloAgente: saved.estiloAgente || 'acolhedor',
      temaNoturno: Boolean(saved.temaNoturno),
      generosMusicais: saved.generosMusicais,
      artistasPreferidos: saved.artistasPreferidos,
      modoAleatorio: saved.modoAleatorio,
      contatoEmergenciaNome: saved.contatoEmergenciaNome,
      contatoEmergenciaTelefone: saved.contatoEmergenciaTelefone,
      contatosConfianca: normalizedSaved,
      hasPreferences: true,
    };
  }

  public async updateFriendName(userId: string, rawName: string) {
    const nomeAmigo = sanitizeFriendName(rawName);

    const saved = await this.prisma.userPreferences.upsert({
      where: { userId },
      create: {
        userId,
        nomeAmigo,
        generosMusicais: [],
        artistasPreferidos: [],
        modoAleatorio: true,
      },
      update: {
        nomeAmigo,
      },
    });

    const contatosConfianca = normalizeTrustedContacts(
      saved.contatosConfianca,
      saved.contatoEmergenciaNome,
      saved.contatoEmergenciaTelefone
    );

    return {
      id: saved.id,
      nomeAmigo: saved.nomeAmigo,
      temaNoturno: Boolean(saved.temaNoturno),
      generosMusicais: saved.generosMusicais,
      artistasPreferidos: saved.artistasPreferidos,
      modoAleatorio: saved.modoAleatorio,
      contatoEmergenciaNome: saved.contatoEmergenciaNome,
      contatoEmergenciaTelefone: saved.contatoEmergenciaTelefone,
      contatosConfianca,
      hasPreferences:
        saved.modoAleatorio ||
        saved.generosMusicais.length > 0 ||
        saved.artistasPreferidos.length > 0,
    };
  }

  public async updateTheme(userId: string, temaNoturno: boolean) {
    const saved = await this.prisma.userPreferences.upsert({
      where: { userId },
      create: {
        userId,
        nomeAmigo: 'Amigo',
        temaNoturno,
        generosMusicais: [],
        artistasPreferidos: [],
        modoAleatorio: true,
      },
      update: {
        temaNoturno,
      },
    });

    const contatosConfianca = normalizeTrustedContacts(
      saved.contatosConfianca,
      saved.contatoEmergenciaNome,
      saved.contatoEmergenciaTelefone
    );

    return {
      id: saved.id,
      nomeAmigo: saved.nomeAmigo,
      temaNoturno: Boolean(saved.temaNoturno),
      generosMusicais: saved.generosMusicais,
      artistasPreferidos: saved.artistasPreferidos,
      modoAleatorio: saved.modoAleatorio,
      contatoEmergenciaNome: saved.contatoEmergenciaNome,
      contatoEmergenciaTelefone: saved.contatoEmergenciaTelefone,
      contatosConfianca,
      hasPreferences:
        saved.modoAleatorio ||
        saved.generosMusicais.length > 0 ||
        saved.artistasPreferidos.length > 0,
    };
  }
}
