import crypto from 'crypto';
import { Prisma, PrismaClient, UserPreferences, UserProfile } from '@prisma/client';
import { ensureDatabaseSchema } from '../config/ensureSchema';
import { env } from '../config/env';
import { AppError } from '../utils/appError';
import { verifyCaptchaToken } from '../utils/captcha';
import { comparePassword, hashPassword } from '../utils/hash';
import { signAuthToken } from '../utils/jwt';
import { EmailService } from './email.service';
import { SerializedUserProfile, serializeUserProfile } from './onboarding.service';
import { normalizeTrustedContacts, TrustedContact } from './preferences.service';

export interface RegisterInput {
  nome: string;
  email: string;
  senha: string;
  dataNascimento: string;
  captchaToken: string;
}

export interface LoginInput {
  email: string;
  senha: string;
  captchaToken: string;
}

export interface ResetPasswordInput {
  token: string;
  novaSenha: string;
}

export interface SerializedUser {
  id: string;
  nome: string;
  email: string;
  dataNascimento: string;
  endereco: string | null;
  fotoPerfil: string | null;
  hasPreferences: boolean;
  onboardingCompleted: boolean;
  profile: SerializedUserProfile | null;
  preferences: {
    nomeAmigo: string;
    estiloAgente: string;
    temaNoturno: boolean;
    generosMusicais: string[];
    artistasPreferidos: string[];
    modoAleatorio: boolean;
    contatoEmergenciaNome: string | null;
    contatoEmergenciaTelefone: string | null;
    contatosConfianca: TrustedContact[];
  } | null;
}

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hora

function hashResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function hasConfiguredPreferences(prefs: UserPreferences | null): boolean {
  if (!prefs) return false;
  return (
    prefs.modoAleatorio ||
    prefs.generosMusicais.length > 0 ||
    prefs.artistasPreferidos.length > 0
  );
}

function serializeUser(user: {
  id: string;
  nome: string;
  email: string;
  dataNascimento: Date;
  endereco?: string | null;
  fotoPerfil?: string | null;
  preferences: UserPreferences | null;
  profile?: UserProfile | null;
}): SerializedUser {
  const serializedProfile = serializeUserProfile(user.profile ?? null);

  return {
    id: user.id,
    nome: user.nome,
    email: user.email,
    dataNascimento: user.dataNascimento.toISOString().slice(0, 10),
    endereco: user.endereco ?? null,
    fotoPerfil: user.fotoPerfil ?? null,
    hasPreferences: hasConfiguredPreferences(user.preferences),
    onboardingCompleted: Boolean(serializedProfile?.onboardingCompleted),
    profile: serializedProfile,
    preferences: user.preferences
      ? {
          nomeAmigo: user.preferences.nomeAmigo || 'Amigo',
          estiloAgente: user.preferences.estiloAgente || 'acolhedor',
          temaNoturno: Boolean(user.preferences.temaNoturno),
          generosMusicais: user.preferences.generosMusicais,
          artistasPreferidos: user.preferences.artistasPreferidos,
          modoAleatorio: user.preferences.modoAleatorio,
          contatoEmergenciaNome: user.preferences.contatoEmergenciaNome,
          contatoEmergenciaTelefone: user.preferences.contatoEmergenciaTelefone,
          contatosConfianca: normalizeTrustedContacts(
            user.preferences.contatosConfianca,
            user.preferences.contatoEmergenciaNome,
            user.preferences.contatoEmergenciaTelefone
          ),
        }
      : null,
  };
}

const AUTH_USER_WITH_RELATIONS_SELECT = {
  id: true,
  nome: true,
  email: true,
  senhaHash: true,
  dataNascimento: true,
  endereco: true,
  fotoPerfil: true,
  preferences: true,
  profile: true,
} satisfies Prisma.UserSelect;

export class AuthService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly emailService = new EmailService()
  ) {}

  /**
   * Executa consultas de autenticação com autorrecuperação contra P2022 (coluna pendente pós-deploy)
   * e mensagens claras caso o banco Neon esteja despertando (P1001/P1002).
   */
  private async withAuthDbGuard<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const msg = err instanceof Error ? err.message : String(err);

      if (code === 'P2022' || /column .* does not exist/i.test(msg)) {
        await ensureDatabaseSchema(this.prisma, { force: true });
        return await operation();
      }

      if (code === 'P1001' || code === 'P1002' || /Can't reach database server/i.test(msg)) {
        throw new AppError(
          'O banco de dados está despertando no momento. Aguarde alguns segundos e tente novamente.',
          503
        );
      }

      throw err;
    }
  }

  public async register(input: RegisterInput): Promise<{ token: string; user: SerializedUser }> {
    if (!verifyCaptchaToken(input.captchaToken)) {
      throw new AppError('Verificação anti-robô inválida ou expirada. Tente novamente.', 400);
    }

    const normalizedEmail = input.email.trim().toLowerCase();
    const parsedBirthDate = new Date(`${input.dataNascimento}T00:00:00.000Z`);

    if (Number.isNaN(parsedBirthDate.getTime()) || parsedBirthDate > new Date()) {
      throw new AppError('Data de nascimento inválida.', 400);
    }

    const existingUser = await this.withAuthDbGuard(() =>
      this.prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: { id: true },
      })
    );

    if (existingUser) {
      throw new AppError('Já existe uma conta cadastrada com este e-mail.', 409);
    }

    const senhaHash = await hashPassword(input.senha);

    const createdUser = await this.withAuthDbGuard(() =>
      this.prisma.user.create({
        data: {
          nome: input.nome.trim(),
          email: normalizedEmail,
          senhaHash,
          dataNascimento: parsedBirthDate,
        },
        select: AUTH_USER_WITH_RELATIONS_SELECT,
      })
    );

    const token = signAuthToken({
      sub: createdUser.id,
      email: createdUser.email,
    });

    return {
      token,
      user: serializeUser(createdUser),
    };
  }

  public async login(input: LoginInput): Promise<{ token: string; user: SerializedUser }> {
    if (!verifyCaptchaToken(input.captchaToken)) {
      throw new AppError('Verificação anti-robô inválida ou expirada. Tente novamente.', 400);
    }

    const normalizedEmail = input.email.trim().toLowerCase();

    const user = await this.withAuthDbGuard(() =>
      this.prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: AUTH_USER_WITH_RELATIONS_SELECT,
      })
    );

    if (!user) {
      throw new AppError('E-mail ou senha incorretos.', 401);
    }

    const passwordMatches = await comparePassword(input.senha, user.senhaHash);

    if (!passwordMatches) {
      throw new AppError('E-mail ou senha incorretos.', 401);
    }

    const token = signAuthToken({
      sub: user.id,
      email: user.email,
    });

    return {
      token,
      user: serializeUser(user),
    };
  }

  public async getAuthenticatedUser(userId: string): Promise<SerializedUser> {
    const user = await this.withAuthDbGuard(() =>
      this.prisma.user.findUnique({
        where: { id: userId },
        select: AUTH_USER_WITH_RELATIONS_SELECT,
      })
    );

    if (!user) {
      throw new AppError('Usuário não encontrado.', 404);
    }

    return serializeUser(user);
  }

  public async forgotPassword(email: string): Promise<void> {
    const normalizedEmail = email.trim().toLowerCase();

    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, nome: true, email: true },
    });

    // Não revela se o e-mail existe para evitar enumeração de contas
    if (!user) {
      return;
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = hashResetToken(rawToken);
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        resetToken: hashedToken,
        resetTokenExpires: expiresAt,
      },
    });

    const resetUrl = `${env.FRONTEND_URL.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(rawToken)}`;

    await this.emailService.sendPasswordResetEmail({
      to: user.email,
      nome: user.nome,
      resetUrl,
    });
  }

  public async resetPassword(input: ResetPasswordInput): Promise<void> {
    const hashedToken = hashResetToken(input.token.trim());

    const user = await this.prisma.user.findFirst({
      where: {
        resetToken: hashedToken,
        resetTokenExpires: {
          gt: new Date(),
        },
      },
      select: { id: true },
    });

    if (!user) {
      throw new AppError(
        'Link de recuperação inválido ou expirado. Solicite um novo link.',
        400
      );
    }

    const newPasswordHash = await hashPassword(input.novaSenha);

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        senhaHash: newPasswordHash,
        resetToken: null,
        resetTokenExpires: null,
      },
    });
  }

  public async updateProfile(
    userId: string,
    input: {
      nome?: string;
      dataNascimento?: string;
      endereco?: string | null;
      fotoPerfil?: string | null;
    }
  ): Promise<SerializedUser> {
    const updateData: {
      nome?: string;
      dataNascimento?: Date;
      endereco?: string | null;
      fotoPerfil?: string | null;
    } = {};

    if (input.nome !== undefined) {
      const cleanName = input.nome.replace(/[<>"'`\\]/g, '').trim().slice(0, 120);
      if (cleanName.length < 2) {
        throw new AppError('Informe um nome válido com pelo menos 2 caracteres.', 400);
      }
      updateData.nome = cleanName;
    }

    if (input.dataNascimento !== undefined) {
      const parsed = new Date(`${input.dataNascimento}T00:00:00.000Z`);
      if (Number.isNaN(parsed.getTime()) || parsed > new Date()) {
        throw new AppError('Data de nascimento inválida.', 400);
      }
      updateData.dataNascimento = parsed;
    }

    if (input.endereco !== undefined) {
      updateData.endereco = input.endereco
        ? input.endereco.replace(/[<>"'`\\]/g, '').trim().slice(0, 220) || null
        : null;
    }

    if (input.fotoPerfil !== undefined) {
      if (input.fotoPerfil === null || input.fotoPerfil === '') {
        updateData.fotoPerfil = null;
      } else {
        const isSafeImage = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(
          input.fotoPerfil
        );
        if (!isSafeImage || input.fotoPerfil.length > 420_000) {
          throw new AppError('Foto de perfil inválida ou acima do tamanho permitido.', 400);
        }
        updateData.fotoPerfil = input.fotoPerfil;
      }
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: updateData,
      include: { preferences: true, profile: true },
    });

    return serializeUser(updated);
  }

  public async changeEmail(
    userId: string,
    input: { senhaAtual: string; novoEmail: string }
  ): Promise<{ token: string; user: SerializedUser }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { preferences: true, profile: true },
    });
    if (!user) {
      throw new AppError('Usuário não encontrado.', 404);
    }

    const validPassword = await comparePassword(input.senhaAtual, user.senhaHash);
    if (!validPassword) {
      throw new AppError('Senha atual incorreta.', 401);
    }

    const normalizedEmail = input.novoEmail.trim().toLowerCase();
    if (normalizedEmail !== user.email) {
      const conflict = await this.prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: { id: true },
      });
      if (conflict && conflict.id !== userId) {
        throw new AppError('Este e-mail já está sendo utilizado por outra conta.', 409);
      }
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { email: normalizedEmail },
      include: { preferences: true, profile: true },
    });

    const token = signAuthToken({
      sub: updated.id,
      email: updated.email,
    });

    return { token, user: serializeUser(updated) };
  }

  public async changePassword(
    userId: string,
    input: { senhaAtual: string; novaSenha: string }
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, senhaHash: true },
    });
    if (!user) {
      throw new AppError('Usuário não encontrado.', 404);
    }

    const validPassword = await comparePassword(input.senhaAtual, user.senhaHash);
    if (!validPassword) {
      throw new AppError('Senha atual incorreta.', 401);
    }

    const newHash = await hashPassword(input.novaSenha);
    await this.prisma.user.update({
      where: { id: userId },
      data: { senhaHash: newHash },
    });
  }
}
