import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { AuthService } from '../services/auth.service';
import { AppError } from '../utils/appError';
import { createCaptchaChallenge } from '../utils/captcha';

const authService = new AuthService(prisma);

const registerSchema = z
  .object({
    nome: z.string().trim().min(2, 'Informe seu nome completo.').max(120),
    email: z.string().trim().email('Informe um e-mail válido.').max(255),
    senha: z.string().min(6, 'A senha deve ter pelo menos 6 caracteres.').max(100),
    confirmarSenha: z.string().min(6, 'Confirme sua senha.').max(100),
    dataNascimento: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe a data de nascimento no formato AAAA-MM-DD.'),
    captchaToken: z.string().min(1, 'Complete a verificação "Não sou um robô".'),
  })
  .refine((data) => data.senha === data.confirmarSenha, {
    message: 'As senhas não coincidem.',
    path: ['confirmarSenha'],
  });

const loginSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido.'),
  senha: z.string().min(1, 'Informe sua senha.'),
  captchaToken: z.string().min(1, 'Complete a verificação anti-robô.'),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido.'),
});

const resetPasswordSchema = z.object({
  token: z.string().min(16, 'Token de recuperação inválido.'),
  novaSenha: z.string().min(6, 'A nova senha deve ter pelo menos 6 caracteres.').max(100),
});

const updateProfileSchema = z
  .object({
    nome: z.string().trim().min(2).max(120).optional(),
    dataNascimento: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use o formato AAAA-MM-DD.')
      .optional(),
    endereco: z.string().trim().max(220).nullable().optional(),
    fotoPerfil: z.string().max(420_000).nullable().optional(),
  })
  .strict();

const changeEmailSchema = z
  .object({
    senhaAtual: z.string().min(1, 'Informe sua senha atual.'),
    novoEmail: z.string().trim().email('Informe um novo e-mail válido.').max(255),
    confirmarEmail: z.string().trim().email('Confirme o novo e-mail.').max(255),
  })
  .strict()
  .refine((d) => d.novoEmail.toLowerCase() === d.confirmarEmail.toLowerCase(), {
    message: 'Os e-mails informados não coincidem.',
    path: ['confirmarEmail'],
  });

const changePasswordSchema = z
  .object({
    senhaAtual: z.string().min(1, 'Informe sua senha atual.'),
    novaSenha: z.string().min(6, 'A nova senha deve ter pelo menos 6 caracteres.').max(100),
    confirmarNovaSenha: z.string().min(6, 'Confirme a nova senha.').max(100),
  })
  .strict()
  .refine((d) => d.novaSenha === d.confirmarNovaSenha, {
    message: 'As novas senhas não coincidem.',
    path: ['confirmarNovaSenha'],
  });

export class AuthController {
  public async getCaptcha(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const challenge = createCaptchaChallenge();
      res.status(200).json(challenge);
    } catch (error) {
      next(error);
    }
  }

  public async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = registerSchema.parse(req.body);
      const result = await authService.register(parsed);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  }

  public async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = loginSchema.parse(req.body);
      const result = await authService.login(parsed);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  public async me(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }

      const user = await authService.getAuthenticatedUser(req.user.id);
      res.status(200).json({ user });
    } catch (error) {
      next(error);
    }
  }

  public async forgotPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email } = forgotPasswordSchema.parse(req.body);
      await authService.forgotPassword(email);

      res.status(200).json({
        message:
          'Se existir uma conta com este e-mail, enviaremos um link de recuperação válido por 1 hora.',
      });
    } catch (error) {
      next(error);
    }
  }

  public async resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = resetPasswordSchema.parse(req.body);
      await authService.resetPassword(parsed);

      res.status(200).json({
        message: 'Senha atualizada com sucesso! Agora você já pode fazer login.',
      });
    } catch (error) {
      next(error);
    }
  }

  public async updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }
      const parsed = updateProfileSchema.parse(req.body ?? {});
      const user = await authService.updateProfile(req.user.id, parsed);
      res.status(200).json({ user });
    } catch (error) {
      next(error);
    }
  }

  public async changeEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }
      const parsed = changeEmailSchema.parse(req.body ?? {});
      const result = await authService.changeEmail(req.user.id, {
        senhaAtual: parsed.senhaAtual,
        novoEmail: parsed.novoEmail,
      });
      res.status(200).json({
        ...result,
        message: 'E-mail atualizado com sucesso!',
      });
    } catch (error) {
      next(error);
    }
  }

  public async changePassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Usuário não autenticado.', 401);
      }
      const parsed = changePasswordSchema.parse(req.body ?? {});
      await authService.changePassword(req.user.id, {
        senhaAtual: parsed.senhaAtual,
        novaSenha: parsed.novaSenha,
      });
      res.status(200).json({
        message: 'Senha alterada com sucesso!',
      });
    } catch (error) {
      next(error);
    }
  }
}
